const robot = require('robotjs');
const { clipboard } = require('electron');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function changeStatus(payload) {
  try {
    const response = await axios.post('https://www.dadaex.cn/api/seaOrder/changeStatus', payload);
    if (response.status === 200) {
      console.log('success:', response.data);
      return true;
    } else {
      console.error('error:', response.status);
      return false;
    }
  } catch (error) {
    console.error('Error changing status:', error);
    return false;
  }
}

async function checkLogin(window) {
  try {
    const hasJWT = await window.webContents.executeJavaScript(`
      new Promise((resolve) => {
        try {
          const accessToken = sessionStorage.getItem('access_token');
          if (accessToken) {
            // check if token is expired
            const payload = JSON.parse(atob(accessToken.split('.')[1]));
            const expTime = payload.exp * 1000; // Convert to milliseconds
            if (expTime > Date.now()) {
              resolve(true);
            } else {
              resolve(false);
            }
          } else {
            resolve(false);
          }
        } catch (err) {
          console.error('Check login error:', err);
          resolve(false);
        }
      })
    `);
    return hasJWT;
  } catch (error) {
    console.error('Check login error:', error);
    return false;
  }
}

async function autoLogin(window, name) {
  try {
    const isLoggedIn = await checkLogin(window);
    console.log('isLoggedIn: ', isLoggedIn);
    if (isLoggedIn) {
      console.log('Already logged in');
      return;
    }
    const loginActions = [
      { type: 'html-input', selector: '#id', content: "SFYC011" },
      { type: 'html-input', selector: '#pw', content: "Aa12345678" },
      { type: 'html-click', selector: 'a.button.blue.sm' },
    ];
    for (const action of loginActions) {
      await executeAction(action, 500, window);
    }

    const nameElementExists = await window.webContents.executeJavaScript(`
      new Promise((resolve) => {
        const elements = document.querySelectorAll('li p.name');
        const targetElement = Array.from(elements).find(element => 
          element.innerText.toUpperCase().trim() === '${name}'.toUpperCase().trim()
        );
        resolve(!!targetElement);
      })
    `);
    console.log('nameElementExists: ', nameElementExists);

    if (nameElementExists) {
      await executeAction({ 
        type: 'html-click-2', 
        selector: 'li p.name', 
        text: name, 
      }, 500, window);
    } else {
      console.log('Name element not found');
    }

    console.log('Login success');
  } catch (error) {
    console.error('autoLogin error:', error);
  }
}

async function searchBooking(window, blNo) {
  const searchActions = [
    { type: 'html-click', selector: 'a.on' },
    { type: 'html-input', selector: '#kind', content: "02" },
    { type: 'html-input', selector: '#keyword', content: blNo },
    { type: 'html-click', selector: 'button.blue.sh' },
    // { type: 'enter' },
  ];
  try {
    for (const action of searchActions) {
      await executeAction(action, 500, window);
    }
    console.log('Search success');
  } catch (error) {
    console.error('searchBooking error:', error);
  }
}

async function getCaptchacode(base64img) {
  try {
    const formData = new FormData();
    formData.append('user', 'nfwyst');
    formData.append('pass', 'daisikia');
    formData.append('softid', '898124');
    formData.append('codetype', '4004');
    formData.append('file_base64', base64img);
    const response = await axios.post('https://upload.chaojiying.net/Upload/Processing.php', formData);
    return response.data.pic_str;
  } catch (error) {
    console.error('Error in getCaptchacode:', error);
    return null;
  }
}

async function decodeCaptcha(user, pass, softid, codetype, base64img) {
  try {
  const formData = new FormData();
  formData.append('user', user || 'nfwyst');
  formData.append('pass', pass || 'daisikia');
  formData.append('softid', softid || '898124');
  formData.append('codetype', codetype || '4004');
  formData.append('file_base64', base64img);
    const response = await axios.post('https://upload.chaojiying.net/Upload/Processing.php', formData);
    return response.data;
  } catch (error) {
    console.error('Error in decodeCaptcha:', error);
    return null;
  }
}

async function waitForLoadingToDisappear(timeout = 60000, bookingWindow) {
  return new Promise((resolve, reject) => {
      const startTime = Date.now();
      const checkInterval = setInterval(async () => {
          try {
              const loadingCount = await bookingWindow.webContents.executeJavaScript(`
                  document.getElementsByClassName('stage').length;
              `);

              if (loadingCount === 0) {
                  clearInterval(checkInterval);
                  resolve();
                  console.log("loading disappeared");
              } else if (Date.now() - startTime > timeout) {
                  clearInterval(checkInterval);
                  reject(new Error('Timeout waiting for loading to disappear'));
              }
          } catch (error) {
              clearInterval(checkInterval);
              reject(error); // Lỗi khác
          }
      }, 500);
  });
}

async function executeAction(action, delayTime, window = null) {
  try {
    switch (action.type) {
    case 'click':
      robot.moveMouse(action.x, action.y);
      robot.mouseClick();
      await delay(delayTime);
      break;
    case 'text':
      clipboard.writeText(action.content);
      if (process.platform === 'darwin') {
        robot.keyToggle('command', 'down');
        robot.keyTap('v');
        robot.keyToggle('command', 'up');
      } else {
        robot.keyToggle('control', 'down');
        robot.keyTap('v');
        robot.keyToggle('control', 'up');
      }
      console.log(`text ${action.content} success`);
      break;
    case 'html-input-blur':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      await window.webContents.executeJavaScript(`
          new Promise(resolve => {
          try {
            const element = document.querySelector('${action.selector}');
            console.log(element);
            if (element) {
              element.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'center',
                inline: 'nearest'
              });

              element.value = \`${action.content?.replace(/\\n/g, '\n')}\`;
              element.dispatchEvent(new Event('input', { bubbles: true }));
              element.dispatchEvent(new Event('blur', { bubbles: true }));
              element.dispatchEvent(new Event('change', { bubbles: true }));

              // Trigger Angular/React/Vue change detection
              const evt = new InputEvent('input', { bubbles: true, cancelable: true });
              element.dispatchEvent(evt);
              // input.focus();
            }
            resolve(true);
          } catch (err) {
            console.error('Script error:', err);
            resolve(false);
          }
        })
        `, true);
      console.log(`html-input-blur ${action.content} success`);
      await delay(delayTime);
      break;
    case 'html-input-blur-2':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      await window.webContents.executeJavaScript(`
          new Promise(resolve => {
          try {
            const elements = document.querySelectorAll('${action.selector}');
            const element = elements.length === 1 ? elements[0] : elements[${action.index}];
            console.log(element);
            if (element) {
              element.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'center',
                inline: 'nearest'
              });

              element.value = \`${action.content?.replace(/\\n/g, '\n')}\`;
              element.dispatchEvent(new Event('input', { bubbles: true }));
              element.dispatchEvent(new Event('blur', { bubbles: true }));
              element.dispatchEvent(new Event('change', { bubbles: true }));
              const evt = new InputEvent('input', { bubbles: true, cancelable: true });
              element.dispatchEvent(evt);
              // input.focus();
            }
            resolve(true);
          } catch (err) {
            console.error('Script error:', err);
            resolve(false);
          }
        })
        `, true);
      console.log(`html-input-blur-2 ${action.content} success`);
      await delay(delayTime);
      break;
    case 'scroll-to-view':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      await window.webContents.executeJavaScript(`
        new Promise(resolve => {
        try {
          const element = document.querySelector('${action.selector}');
          console.log(element);
          if (element) {
            element.scrollIntoView({ 
              behavior: 'smooth', 
              block: 'center',
              inline: 'nearest'
            });
          }
            resolve(true);
        } catch (err) {
          console.error('Script error:', err);
          resolve(false);
        }
      })
      `, true);
      console.log(`html-input ${action.content} success`);
      await delay(delayTime);
      break;
    case 'html-input':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      await window.webContents.executeJavaScript(`
          new Promise(resolve => {
          try {
            const element = document.querySelector('${action.selector}');
            console.log(element);
            if (element) {
              element.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'center',
                inline: 'nearest'
              });

              element.value = \`${action.content?.replace(/\\n/g, '\n')}\`;
              element.dispatchEvent(new Event('input', { bubbles: true }));

              if(${action.blur}) {
                setTimeout(() => {
                  element.dispatchEvent(new Event('blur', { bubbles: true }));
                }, 1000);
              } else {
                element.dispatchEvent(new Event('change', { bubbles: true }));
              }
              // Trigger Angular/React/Vue change detection
              const evt = new InputEvent('input', { bubbles: true, cancelable: true });
              element.dispatchEvent(evt);
              // input.focus();
            }
              resolve(true);
          } catch (err) {
            console.error('Script error:', err);
            resolve(false);
          }
        })
        `, true);
      console.log(`html-input ${action.content} success`);
      await delay(delayTime);
      break;
    // append text
    case 'html-input-append':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      await window.webContents.executeJavaScript(`
          try {
            const element = document.querySelector('${action.selector}');
            if (element) {
              element.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'center',
                inline: 'nearest'
              });
              element.value = element.value ? element.value  + \`${action.content?.replace(/\\n/g, '\n')}\` : \`${action.content?.replace(/\\n/g, '\n')}\`;
              element.dispatchEvent(new Event('input', { bubbles: true }));
              element.dispatchEvent(new Event('change', { bubbles: true }));
              // Trigger Angular/React/Vue change detection
              const evt = new InputEvent('input', { bubbles: true, cancelable: true });
              element.dispatchEvent(evt);
            }
            true;
          } catch (err) {
            console.error('Script error:', err);
            false;
          }
        `, true);
      console.log(`html-input-append ${action.content} success`);
      await delay(delayTime);
      break;
    // compare with text
    case 'html-compare':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      await window.webContents.executeJavaScript(`
          try {
            const element = document.querySelector('${action.selector}');
            if (element) {
              element.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'center',
                inline: 'nearest'
              });
              const selectedPort = (element.value || element.textContent || '').trim();
              const content = '${action.content}'.trim();
              
              // Tạo các biến thể khác nhau của content
              const contentVariants = [
                content,                              // Nguyên bản
                content.replace(/\s*,\s*/g, ','),    // Bỏ khoảng trắng xung quanh dấu phẩy
                content.replace(/\s*,\s*/g, ', '),   // Một khoảng trắng sau dấu phẩy
                content.replace(/\s*,\s*/g, ' , '),  // Khoảng trắng trước và sau dấu phẩy
                content.replace(/\s+/g, ' '),        // Chuẩn hóa khoảng trắng
                content.replace(/\s/g, '')           // Bỏ tất cả khoảng trắng
              ];
              
              // Log các biến thể để debug
              console.log('Content variants:', contentVariants);
              console.log('Selected port:', selectedPort);
              
              // Kiểm tra xem có bất kỳ biến thể nào của content tồn tại trong selectedPort
              const isMatch = contentVariants.some(variant => 
                selectedPort.includes(variant)
              );
              
              if (!isMatch) {
                // initialize container if not exists
                let toastContainer = document.getElementById('toast-container');
                if (!toastContainer) {
                  toastContainer = document.createElement('div');
                  toastContainer.id = 'toast-container';
                  toastContainer.style.cssText = \`
                    position: fixed;
                    top: 20px;
                    right: 20px;
                    max-height: 80vh;
                    overflow-y: auto;
                    z-index: 9999;
                    scrollbar-width: thin;
                    scrollbar-color: rgba(155, 155, 155, 0.5) transparent;
                  \`;
                  document.body.appendChild(toastContainer);
                }

                // limit toast (max 5 toast)
                const MAX_TOASTS = 5;
                if (toastContainer.children.length >= MAX_TOASTS) {
                  const oldestToast = toastContainer.lastElementChild;
                  oldestToast.remove();
                }

                // create new toast
                const toast = document.createElement('div');
                toast.style.cssText = \`
                  background: #ff9800;
                  color: white;
                  padding: 15px 25px;
                  border-radius: 5px;
                  box-shadow: 0 2px 5px rgba(0,0,0,0.2);
                  margin-bottom: 10px;
                  min-width: 300px;
                  max-width: 500px;
                  word-wrap: break-word;
                  animation: slideIn 0.5s;
                  transition: all 0.3s ease;
                  cursor: pointer;
                \`;
                
                // add css animation if not exists
                if (!document.getElementById('toast-style')) {
                  const style = document.createElement('style');
                  style.id = 'toast-style';
                  style.textContent = \`
                    @keyframes slideIn {
                      from { transform: translateX(100%); opacity: 0; }
                      to { transform: translateX(0); opacity: 1; }
                    }
                    #toast-container::-webkit-scrollbar {
                      width: 5px;
                    }
                    #toast-container::-webkit-scrollbar-track {
                      background: transparent;
                    }
                    #toast-container::-webkit-scrollbar-thumb {
                      background-color: rgba(155, 155, 155, 0.5);
                      border-radius: 20px;
                    }
                  \`;
                  document.head.appendChild(style);
                }
                
                toast.textContent = '${action.field}: Selected port (' + selectedPort + ') does not match with SI data port (${action.content})';
                
                // add toast to the first of container
                toastContainer.insertBefore(toast, toastContainer.firstChild);

                let timeoutId;

                // function to remove toast
                const removeToast = () => {
                  toast.style.opacity = '0';
                  toast.style.transform = 'translateX(100%)';
                  setTimeout(() => {
                    if (toast.parentElement) {
                      toast.remove();
                      if (toastContainer.children.length === 0) {
                        toastContainer.remove();
                      }
                    }
                  }, 500);
                };

                // hover toast to stop auto remove
                toast.addEventListener('mouseenter', () => {
                  clearTimeout(timeoutId);
                  toast.style.opacity = '1';
                  toast.style.transform = 'translateX(0)';
                });

                toast.addEventListener('mouseleave', () => {
                  timeoutId = setTimeout(removeToast, 1000);
                });
                
                // auto remove toast after 5 seconds
                timeoutId = setTimeout(removeToast, 5000);
              }
              true;
            } else {
              console.log('Element not found');
              false;
            }
          } catch (err) {
            console.error('Port check error:', err);
            false;
          }
        `, true);
      await delay(delayTime);
      break;
    // click with selector
    case 'html-click':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      const resultClick = await window.webContents.executeJavaScript(`
        new Promise((resolve) => {
          try {
            console.log('action: ', '${action.selector}');
            const element = document.querySelector('${action.selector}');
            console.log('element: ', element);
            if (element) {
              element.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'center',
                inline: 'nearest'
              });
              if (${action.dblclick}) {
                element.dispatchEvent(new Event('dblclick', { bubbles: true, cancelable: true }));
              } else {
                element.click();  
              }
              resolve(true);
            } else {
              console.log('Element not found');
              resolve(false);
            }
          } catch (err) {
            console.error('Click error:', err);
            resolve(false);
          }
        })
      `);
      console.log('html-click', action.selector);
      await delay(delayTime);
      return resultClick;
    // search and click with text
    case 'html-click-2':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      await window.webContents.executeJavaScript(`
          try {
            const elements = Array.from(document.querySelectorAll('${action.selector}'));
            const targetElement = elements.find(element => element.innerText.toUpperCase().trim() === '${action.text}'.toUpperCase().trim());
            if (targetElement) {
              targetElement.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'center',
                inline: 'nearest'
              });
              if (${action.dblclick}) {
                targetElement.dispatchEvent(new Event('dblclick', { bubbles: true, cancelable: true }));
              } else {
                targetElement.click();
              }
              true;
            } else {
              throw new Error('Element not found: "${action.text}" (selector: ${action.selector})');
            }
          } catch (error) {
            console.error('Click error:', error);
            throw error;
          }
        `, true);
      await delay(delayTime);
      break;
    // click with selector
    case 'html-click-3':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      const htmlClick3Result = await window.webContents.executeJavaScript(`
          new Promise((resolve) => {
            try {
              const elements = document.querySelectorAll('${action.selector}');
              if (elements && elements.length > ${action.index - 1}) {
                elements[${action.index - 1}].scrollIntoView({ 
                  behavior: 'smooth', 
                  block: 'center',
                  inline: 'nearest'
                });
                if (${action.dblclick}) {
                  elements[${action.index - 1}].dispatchEvent(new Event('dblclick', { bubbles: true, cancelable: true }));
                } else {
                  elements[${action.index - 1}].click();
                }
                resolve(true);
              } else {
                console.error('Element not found');
                resolve(false);
              }
            } catch (err) {
              console.error('Click error:', err);
              resolve(false);
            }
          })
        `);
      await delay(delayTime);
      return htmlClick3Result;
    // get attribute
    case 'get-attribute':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      const result = await window.webContents.executeJavaScript(`
          new Promise(resolve => {
            try {
              console.log('get-attribute: ', '${action.selector}');
              const element = document.querySelector('${action.selector}');
              console.log('element: ', element);
              if (element) {
                element.scrollIntoView({ 
                  behavior: 'smooth', 
                  block: 'center',
                  inline: 'nearest'
                });
                resolve(element.getAttribute('${action.attribute}'));
              } else {
                resolve(null);
              }
            } catch (err) {
              console.error('Get attribute error:', err);
              resolve(null);
            }
          })
        `, true);
      return result;
    // get text
    case 'get-text':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      const text = await window.webContents.executeJavaScript(`
          (async () => {
            try {
              const element = document.querySelector('${action.selector}');
              if (element) {
                element.scrollIntoView({ 
                  behavior: 'smooth', 
                  block: 'center',
                  inline: 'nearest'
                });
                return {
                  innerText: element?.innerHTML
                    ?.replace(/<br\\/?>/gi, '\\n')
                    ?.replace(/\\s+\\n/g, '\\n')
                    ?.replace(/\\n\\s+/g, '\\n')
                    ?.trim(),
                  value: element?.value
                    ?.replace(/\\s+\\n/g, '\\n')
                    ?.replace(/\\n\\s+/g, '\\n')
                    ?.trim()
                };
              }
              return {
                innerText: '',
                value: ''
              };
            } catch (err) {
              console.error('Get text error:', err);
              return {
                innerText: '',
                value: ''
              };
            }
          })()
        `);
      return text;
    // get text in index
    case 'get-text-index':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      const text3 = await window.webContents.executeJavaScript(`
          (async () => {
            try {
              const element = document.querySelectorAll('${action.selector}');
              if (element && element.length > ${action.index - 1}) {
                return {
                  innerText: element[${action.index - 1}]?.innerText
                    ?.replace(/\\s+\\n/g, '\\n')
                    ?.replace(/\\n\\s+/g, '\\n')
                    ?.trim(),
                  value: element[${action.index - 1}]?.value
                    ?.replace(/\\s+\\n/g, '\\n')
                    ?.replace(/\\n\\s+/g, '\\n')
                    ?.trim()
                };
              }
              return {
                innerText: '',
                value: ''
              };
            } catch (err) {
              console.error('Get text error:', err);
              return {
                innerText: '',
                value: ''
              };
            } 
          })()
        `);
      return text3;
    // search and input
    case 'get-text-value-in-select-option':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      const textValue = await window.webContents.executeJavaScript(`
        (async () => {
          try {
            const element = document.querySelector('${action.selector}');
            const option = Array.from(element.options).find(opt => 
              opt.value.replace(':', '').toUpperCase() === '${action.text}'.toUpperCase() || opt.innerText.toUpperCase() === '${action.text}'.toUpperCase()
            );
            if (option) {
              return {
                innerText: option.innerText,
                value: option.value
              };
            } else {
              return {
                innerText: '',
                value: ''
              };
            }
          } catch (err) {
            console.error('Get text error:', err);
            return {
              innerText: '',
              value: ''
            };
          }
        })()
      `, true);
      return textValue;
    case 'search-element':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      const searchElement = await window.webContents.executeJavaScript(`
        (async () => {
          try {
            const element = document.querySelector('${action.selector}');
            if (element) {
              return true;
            } else {
              return false;
            }
          } catch (err) {
            console.error('Search element error:', err);  
            return false;
          }
        })()
      `, true);
      return searchElement;
    case 'html-search-input':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      await window.webContents.executeJavaScript(`
          new Promise(resolve => {
          try {
            const element = document.querySelector('${action.selector}');
            if (element) {
              element.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'center',
                inline: 'nearest'
              });
              // Tìm option có value khớp sau khi bỏ dấu :
              const option = Array.from(element.options).find(opt => 
                opt.value.replace(':', '').toUpperCase() === '${action.text}'.toUpperCase() || opt.innerText.toUpperCase() === '${action.text}'.toUpperCase()
              );
              if (option) {
                element.value = option.value;
                element.dispatchEvent(new Event('input', { bubbles: true }));
                element.dispatchEvent(new Event('blur', { bubbles: true }));
                element.dispatchEvent(new Event('change', { bubbles: true }));
                // Trigger Angular/React/Vue change detection
                const evt = new InputEvent('input', { bubbles: true, cancelable: true });
                element.dispatchEvent(evt);
              }
            }
            resolve(true);
          } catch (err) {
            console.error('Script error:', err);
            resolve(false);
          }
        })
        `, true);
      console.log(`html-search-input ${action.text} success`);
      await delay(delayTime);
      break;
    case 'input-element-in-iframe':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      const inputInIframeResult = await window.webContents.executeJavaScript(`
          new Promise(async (resolve) => {
            function findElementInIframe(iframe, selector) {
              try {
                const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
                return iframeDoc.querySelector(selector);
              } catch (err) {
                console.error('Error accessing iframe:', err);
                return null;
              }
            }
      
            function findElementInAllIframes(selector) {
              // Tìm trong document chính trước
              let element = document.querySelector(selector);
              if (element) return { element, iframe: null };
      
              // Tìm trong các iframe cấp 1
              const iframes = document.getElementsByTagName('iframe');
              for (const iframe of iframes) {
                const found = findElementInIframe(iframe, selector);
                // console.log('found: ', found);
                if (found) return { element: found, iframe };
      
                // Tìm trong các iframe lồng nhau (cấp 2)
                try {
                  const nestedIframes = iframe.contentDocument.getElementsByTagName('iframe');
                  for (const nestedIframe of nestedIframes) {
                    const nestedFound = findElementInIframe(nestedIframe, selector);
                    if (nestedFound) return { element: nestedFound, iframe: nestedIframe };
                  }
                } catch (err) {
                  console.error('Error accessing nested iframes:', err);
                }
              }
              return { element: null, iframe: null };
            }
      
            try {
              const { element, iframe } = findElementInAllIframes('${action.selector}');
              
              if (element) {
                // Scroll iframe vào view nếu có
                if (iframe) {
                  iframe.scrollIntoView({
                    behavior: 'auto',
                    block: 'center',
                    inline: 'nearest'
                  });
                }
      
                // Scroll element vào view và thực hiện thao tác
                element.scrollIntoView({
                  behavior: 'auto',
                  block: 'center',
                  inline: 'nearest'
                });
                console.log('input-element-in-iframe: ', element);
                // Thực hiện các thao tác với element
                element.value = ${JSON.stringify(action.content || '')};
                element.dispatchEvent(new Event('input', { bubbles: true }));
                element.dispatchEvent(new Event('blur', { bubbles: true }));
                element.dispatchEvent(new Event('change', { bubbles: true }));
                const inputEvent = new InputEvent('input', { bubbles: true, cancelable: true });
                element.dispatchEvent(inputEvent);
                
                resolve(true);
              } else {
                console.error('Element not found in any iframe');
                resolve(false);
              }
            } catch (err) {
              console.error('Script error:', err);
              resolve(false);
            }
          });
        `);
      console.log('input-element-in-iframe', action.selector);
      await delay(delayTime);
      return inputInIframeResult;
    case 'input-element-in-iframe-1':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      await window.webContents.executeJavaScript(`
          new Promise(async (resolve) => {
            function findAllElementInIframe(iframe, selector) {
              try {
                const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
                return iframeDoc.querySelectorAll(selector);
              } catch (err) {
                console.error('Error accessing iframe:', err);
                return null;
              }
            }
      
            function findElementInAllIframes(selector) {
              // Tìm trong document chính trước
              let element = document.querySelectorAll(selector);
              if (element) return { element, iframe: null };
      
              // Tìm trong các iframe cấp 1
              const iframes = document.getElementsByTagName('iframe');
              for (const iframe of iframes) {
                const found = findAllElementInIframe(iframe, selector);
                // console.log('found: ', found);
                if (found) return { element: found, iframe };
      
                // Tìm trong các iframe lồng nhau (cấp 2)
                try {
                  const nestedIframes = iframe.contentDocument.getElementsByTagName('iframe');
                  for (const nestedIframe of nestedIframes) {
                    const nestedFound = findAllElementInIframe(nestedIframe, selector);
                    if (nestedFound) return { element: nestedFound, iframe: nestedIframe };
                  }
                } catch (err) {
                  console.error('Error accessing nested iframes:', err);
                }
              }
              return { element: null, iframe: null };
            }
      
            try {
              const { element, iframe } = findElementInAllIframes('${action.selector}');
              
              if (element) {
                // Scroll iframe vào view nếu có
                if (iframe) {
                  iframe.scrollIntoView({
                    behavior: 'auto',
                    block: 'center',
                    inline: 'nearest'
                  });
                }
      
                // Scroll element vào view và thực hiện thao tác
                element[${action.index}].scrollIntoView({
                  behavior: 'auto',
                  block: 'center',
                  inline: 'nearest'
                });
                console.log('input-element-in-iframe: ', element);
                // Thực hiện các thao tác với element
                element[${action.index}].value = ${JSON.stringify(action.content || '')};
                element[${action.index}].dispatchEvent(new Event('input', { bubbles: true }));
                element[${action.index}].dispatchEvent(new Event('blur', { bubbles: true }));
                element[${action.index}].dispatchEvent(new Event('change', { bubbles: true }));
                const inputEvent = new InputEvent('input', { bubbles: true, cancelable: true });
                element[${action.index}].dispatchEvent(inputEvent);
                
                resolve(true);
              } else {
                console.error('Element not found in any iframe');
                resolve(false);
              }
            } catch (err) {
              console.error('Script error:', err);
              resolve(false);
            }
          });
        `);
      console.log('input-element-in-iframe-1', action.selector);
      await delay(delayTime);
      break;
    // Gộp nhiều thao tác form vào 1 lần executeJavaScript
    // ops: [{ op: 'input'|'select'|'click'|'wait', selector, content, within, minCount, timeout }]
    case 'form-ops-in-iframe':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      const formOpsResult = await window.webContents.executeJavaScript(`
        (async () => {
          const ops = ${JSON.stringify(action.ops || [])};
          const sleep = (ms) => new Promise(r => setTimeout(r, ms));
          const safeDoc = (iframe) => {
            try {
              return iframe.contentDocument || iframe.contentWindow?.document || null;
            } catch (e) {
              return null;
            }
          };
          // gom main document + iframe cap 1 + iframe cap 2
          const getAllDocs = () => {
            const docs = [document];
            const iframes1 = Array.from(document.getElementsByTagName('iframe'));
            for (const f1 of iframes1) {
              const d1 = safeDoc(f1);
              if (d1) {
                docs.push(d1);
                const iframes2 = Array.from(d1.getElementsByTagName('iframe'));
                for (const f2 of iframes2) {
                  const d2 = safeDoc(f2);
                  if (d2) docs.push(d2);
                }
              }
            }
            return docs;
          };
          const findEl = (selector, within) => {
            if (within) {
              for (const d of getAllDocs()) {
                const scope = d.querySelector(within);
                if (!scope) continue;
                const el = scope.querySelector(selector);
                if (el) return el;
              }
              return null;
            }
            for (const d of getAllDocs()) {
              const el = d.querySelector(selector);
              if (el) return el;
            }
            return null;
          };
          const findAll = (selector, within) => {
            const out = [];
            if (within) {
              for (const d of getAllDocs()) {
                const scope = d.querySelector(within);
                if (!scope) continue;
                out.push(...Array.from(scope.querySelectorAll(selector)));
              }
              return out;
            }
            for (const d of getAllDocs()) {
              out.push(...Array.from(d.querySelectorAll(selector)));
            }
            return out;
          };
          // tra vei radio co value khop de tick dung phuong an
          const resolveRadio = (el, want) => {
            if (String(el.value) === want) return el;
            const scope = el.form || el.ownerDocument;
            const group = Array.from(scope.querySelectorAll('input[type="radio"]'))
              .filter(r => r.name === el.name);
            return group.find(r => String(r.value) === want) || el;
          };
          const results = [];
          for (const op of ops) {
            const selector = op.selector;
            try {
              if (op.op === 'wait') {
                const timeout = op.timeout || 8000;
                const minCount = op.minCount || 1;
                const deadline = Date.now() + timeout;
                let count = 0;
                while (Date.now() < deadline) {
                  count = findAll(selector, op.within).length;
                  if (count >= minCount) break;
                  await sleep(150);
                }
                results.push({ op: 'wait', selector, ok: count >= minCount, actual: count });
                continue;
              }

              const el = findEl(selector, op.within);
              if (!el) {
                results.push({ op: op.op, selector, ok: false, error: 'not-found' });
                continue;
              }
              el.scrollIntoView({ behavior: 'auto', block: 'center', inline: 'nearest' });
              const value = (op.content === undefined || op.content === null) ? '' : String(op.content);

              if (op.op === 'input') {
                let actual = '';
                if (el.type === 'radio') {
                  const target = resolveRadio(el, value);
                  target.checked = true;
                  target.dispatchEvent(new Event('input', { bubbles: true }));
                  target.dispatchEvent(new Event('change', { bubbles: true }));
                  actual = String(target.checked);
                } else if (el.type === 'checkbox') {
                  el.checked = !(value === '0' || value === 'false' || value === '');
                  el.dispatchEvent(new Event('input', { bubbles: true }));
                  el.dispatchEvent(new Event('change', { bubbles: true }));
                  actual = String(el.checked);
                } else {
                  el.value = value;
                  el.dispatchEvent(new Event('input', { bubbles: true }));
                  el.dispatchEvent(new Event('blur', { bubbles: true }));
                  el.dispatchEvent(new Event('change', { bubbles: true }));
                  el.dispatchEvent(new InputEvent('input', { bubbles: true, cancelable: true }));
                  actual = String(el.value === undefined || el.value === null ? '' : el.value);
                }
                results.push({
                  op: 'input', selector, ok: true, actual,
                  matched: actual.trim().toLowerCase() === value.trim().toLowerCase()
                });
              } else if (op.op === 'select') {
                el.value = value;
                // neu gan value khong dung (option value khac text) thi tim theo text
                if (el.value !== value && el.options) {
                  const target = value.trim().toLowerCase();
                  const opt = Array.from(el.options).find(o =>
                    (o.textContent || '').trim().toLowerCase() === target ||
                    (o.value || '').trim().toLowerCase() === target
                  );
                  if (opt) el.value = opt.value;
                }
                el.dispatchEvent(new Event('input', { bubbles: true }));
                // phan tu khong phai select van can blur de framework nhan gia tri
                if (el.tagName !== 'SELECT') {
                  el.dispatchEvent(new Event('blur', { bubbles: true }));
                }
                el.dispatchEvent(new Event('change', { bubbles: true }));
                const actual = String(el.value === undefined || el.value === null ? '' : el.value);
                results.push({
                  op: 'select', selector, ok: true, actual,
                  matched: actual.trim().toLowerCase() === value.trim().toLowerCase()
                });
              } else if (op.op === 'click') {
                el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
                el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
                el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
                results.push({ op: 'click', selector, ok: true });
              } else {
                results.push({ op: op.op, selector, ok: false, error: 'unknown-op' });
              }
            } catch (err) {
              results.push({
                op: op.op, selector, ok: false,
                error: String(err && err.message ? err.message : err)
              });
            }
          }
          return { ok: results.every(r => r.ok), results };
        })();
      `);
      console.log('form-ops-in-iframe', (action.ops || []).length, 'ops');
      await delay(delayTime);
      return formOpsResult;
    case 'click-element-in-iframe-and-select-option':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      const selectOptionResult = await window.webContents.executeJavaScript(`
        new Promise(async (resolve) => {
          async function delay(ms) {
            return new Promise(resolve => setTimeout(resolve, ms));
          }
          const waitFor = (
            selector,
            root = document,
            timeout = 10000
          ) => {
            return new Promise((resolve, reject) => {
              const start = Date.now();
              const timer = setInterval(() => {
                const el = root.querySelector(selector);
                if (el) {
                  clearInterval(timer);
                  resolve(el);
                } else if (Date.now() - start > timeout) {
                  clearInterval(timer);
                  reject(new Error('Timeout'));
                }
              }, 200);
            });
          }

          const waitForAll = (selector, root = document, timeout = 10000) => {
            return new Promise((resolve, reject) => {
              const start = Date.now()
              const timer = setInterval(() => {
                const els = root.querySelectorAll(selector)
                if (els.length > 0) {
                  clearInterval(timer)
                  resolve(Array.from(els))
                } else if (Date.now() - start > timeout) {
                  clearInterval(timer)
                  reject(new Error('Timeout'))
                }
              }, 200)
            })
          }

          try {
            const iframeMain = await waitFor('body > div > div > section > section > main > div.frame-common-page > div > iframe:nth-child(2)');
            const docMain = await iframeMain.contentDocument || await iframeMain.contentWindow.document;
            const iframeSub = await docMain.querySelector('iframe#shipping_manifest_frame');
            const docSub = await iframeSub.contentDocument || await iframeSub.contentWindow.document;
            const element = await waitFor('${action.selector}', docSub);
            
            if (element) {
              element.scrollIntoView({
                behavior: 'auto',
                block: 'center',
                inline: 'nearest'
              })
              await element.click();
              await delay(2000);
              const searchOption = await waitFor('table > tbody > tr > td > input.x-form-text.x-form-field', docMain);
              console.log('searchOption: ', searchOption);
              // Thực hiện các thao tác với element
              searchOption.value = ${JSON.stringify(action.content || '')};
              searchOption.dispatchEvent(new Event('input', { bubbles: true }));
              searchOption.dispatchEvent(new Event('blur', { bubbles: true }));
              searchOption.dispatchEvent(new Event('change', { bubbles: true }));
              await delay(2000);
              // Add enter Press Enter
              ['keydown', 'keypress', 'keyup'].forEach(type => {
                searchOption.dispatchEvent(
                  new KeyboardEvent(type, {
                    key: 'Enter',
                    code: 'Enter',
                    keyCode: 13,
                    which: 13,
                    bubbles: true,
                    cancelable: true,
                    composed: true
                  })
                );
              });
              await delay(2000);

              const found = await waitForAll('tbody > tr > td.x-grid3-col.x-grid3-cell.x-grid3-td-1.x-selectable > div', docMain);
              console.log('found: ', found);
              if (found && found.length > 1) {
                for (const el of found) {
                  if (el.textContent.toUpperCase().includes(${JSON.stringify(action.content1.trim() || '')}.toUpperCase())) {
                    ['mousedown', 'mouseup', 'click',
                    'mousedown', 'mouseup', 'click',
                    'dblclick'
                    ].forEach(type => {
                      el.dispatchEvent(new MouseEvent(type, {
                        bubbles: true,
                        cancelable: true,
                        view: window,
                        detail: type === 'dblclick' ? 2 : 1
                      }));
                    });
                    await delay(1000);
                    el.click();
                    el.click();
                    break;
                  }
                }
              } else {
               ['mousedown', 'mouseup', 'click',
                'mousedown', 'mouseup', 'click',
                'dblclick'
                ].forEach(type => {
                  found[0].dispatchEvent(new MouseEvent(type, {
                    bubbles: true,
                    cancelable: true,
                    view: window,
                    detail: type === 'dblclick' ? 2 : 1
                  }));
                });
                found[0].click();
                found[0].click();
                await delay(1000);
              }
              resolve(true);
            } else {
              console.error('Element not found in any iframe');
              resolve(false);
            }
          } catch (err) {
            console.error('Script error:', err);
            resolve(false);
          }
        });
      `);
      console.log('click-element-in-iframe-and-select-option', action.selector);
      await delay(delayTime);
      return selectOptionResult;
    case 'click-element-in-iframe-and-select-option-2':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      const lookupResult = await window.webContents.executeJavaScript(`
        (async () => {
          const delay = (ms) => new Promise(r => setTimeout(r, ms));

          const safeDoc = (iframe) => {
            try {
              return iframe.contentDocument || iframe.contentWindow?.document || null;
            } catch (e) {
              return null;
            }
          };

          // gom tất cả document có thể truy cập: main + iframe level1 + iframe level2
          const getAllDocs = () => {
            const docs = [document];

            const iframes1 = Array.from(document.getElementsByTagName('iframe'));
            for (const f1 of iframes1) {
              const d1 = safeDoc(f1);
              if (d1) {
                docs.push(d1);

                const iframes2 = Array.from(d1.getElementsByTagName('iframe'));
                for (const f2 of iframes2) {
                  const d2 = safeDoc(f2);
                  if (d2) docs.push(d2);
                }
              }
            }
            return docs;
          };

          const findFirst = async (selector) => {
            for (const d of getAllDocs()) {
              const el = d.querySelector(selector);
              if (el) return { el, doc: d };
            }
            return { el: null, doc: null };
          };

          const findAll = async (selector) => {
            for (const d of getAllDocs()) {
              const els = d.querySelectorAll(selector);
              if (els && els.length) return { els, doc: d };
            }
            return { els: null, doc: null };
          };

          try {
            // 1) tìm input
            const { el: inputEl, doc: inputDoc } = await findFirst(${JSON.stringify(action.selector)});
            if (!inputEl) {
              console.error('Input not found:', ${JSON.stringify(action.selector)});
              return false;
            }
            inputEl.scrollIntoView({ behavior: 'auto', block: 'center', inline: 'nearest' });

            // 2) set value + trigger events
            inputEl.focus();
            inputEl.value = ${JSON.stringify(action.content || "")};

            // 3) press Enter
            ['keydown', 'keypress', 'keyup'].forEach(type => {
              inputEl.dispatchEvent(
                new KeyboardEvent(type, {
                  key: 'Enter',
                  code: 'Enter',
                  keyCode: 13,
                  which: 13,
                  bubbles: true,
                  cancelable: true,
                  composed: true
                })
              );
            });
            await delay(200);

            // 4) tìm options list - poll chờ grid render thay vì delay cố định
            const selector2 = ${JSON.stringify(action.selector2)};
            const needle = (${JSON.stringify((action.content1 || "").trim())}).toUpperCase();
            console.log('needle............: ', needle);
            let option = null;
            let fallback = null;
            const deadline = Date.now() + 8000;
            while (Date.now() < deadline) {
              let candidates = [];
              // ưu tiên tìm trong doc chứa input
              if (inputDoc) {
                candidates = Array.from(inputDoc.querySelectorAll(selector2));
              }
              // fallback: tìm mọi doc (khi dropdown render ở top doc)
              if (!candidates.length) {
                const { els } = await findAll(selector2);
                if (els && els.length) candidates = Array.from(els);
              }
              if (candidates.length) {
                const matched = candidates.find(x => (x.textContent || '').trim().toUpperCase().includes(needle));
                if (matched) {
                  option = matched;
                  break;
                }
                if (!fallback) fallback = candidates[0];
              }
              await delay(150);
            }
            if (!option) option = fallback;

            if (!option) {
              console.error('Option not found:', selector2, needle);
              return false;
            }
            console.log('option............: ', option);

            option.click();
            option.click();
            await delay(300);
            const options = {
              bubbles: true,
              cancelable: true,
              view: window,
              button: 2,
              buttons: 2,
            };

            option.dispatchEvent(new MouseEvent('pointerdown', options));
            option.dispatchEvent(new MouseEvent('mousedown', options));
            option.dispatchEvent(new MouseEvent('mouseup', options));
            option.dispatchEvent(new MouseEvent('contextmenu', options));
            return true;
          } catch (err) {
            console.error('Script error:', err);
            return false;
          }
        })();
      `);

      console.log('click-element-in-iframe-and-select-option-2', action.selector);
      await delay(delayTime);
      return lookupResult;
    case 'click-element-in-iframe-and-select-option-3':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      await window.webContents.executeJavaScript(`
        new Promise(async (resolve) => {
          async function delay(ms) {
            return new Promise(resolve => setTimeout(resolve, ms));
          }
          function findElementInIframe(iframe, selector) {
            try {
              const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
              return iframeDoc.querySelector(selector);
            } catch (err) {
              console.error('Error accessing iframe:', err);
              return null;
            }
          }

          function findAllElementInIframe(iframe, selector) {
            try {
              const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
              return iframeDoc.querySelectorAll(selector);
            } catch (err) {
              console.error('Error accessing iframe:', err);
              return null;
            }
          }
    
          function findElementInAllIframes(selector) {
            // Tìm trong document chính trước
            let element = document.querySelector(selector);
            if (element) return { element, iframe: null };
    
            // Tìm trong các iframe cấp 1
            const iframes = document.getElementsByTagName('iframe');
            for (const iframe of iframes) {
              const found = findElementInIframe(iframe, selector);
              // console.log('found: ', found);
              if (found) return { element: found, iframe };
    
              // Tìm trong các iframe lồng nhau (cấp 2)
              try {
                const nestedIframes = iframe.contentDocument.getElementsByTagName('iframe');
                for (const nestedIframe of nestedIframes) {
                  const nestedFound = findElementInIframe(nestedIframe, selector);
                  if (nestedFound) return { element: nestedFound, iframe: nestedIframe };
                }
              } catch (err) {
                console.error('Error accessing nested iframes:', err);
              }
            }
            return { element: null, iframe: null };
          }

          try {
            const { element, iframe } = findElementInAllIframes('${action.selector}');
            
            if (element) {
              // Scroll element vào view và thực hiện thao tác
              element.scrollIntoView({
                behavior: 'auto',
                block: 'center',
                inline: 'nearest'
              });

              element.value = ${JSON.stringify(action.content)};
              element.dispatchEvent(new Event('input', { bubbles: true }));
              element.dispatchEvent(new Event('change', { bubbles: true }));
              // element.dispatchEvent(new Event('blur', { bubbles: true }));
              const iep = new InputEvent('input', { bubbles: true, cancelable: true });
              element.dispatchEvent(iep);
              await delay(3000);

              const allSelectEle = document.querySelectorAll('${action.selector2}');
              if (allSelectEle && allSelectEle.length > 0) {
                const result = allSelectEle.find(el => {
                  console.log('text-----: ', el.textContent);
                  console.log('Xor-----: ', ${JSON.stringify(action.content1.trim())});
                  return el.textContent.toUpperCase().includes(${JSON.stringify(action.content1.trim() || '')}.toUpperCase())
                });
                if (result) {
                  result.scrollIntoView({
                    behavior: 'auto',
                    block: 'center',
                    inline: 'nearest'
                  });
                  ['mousedown', 'mouseup', 'click',
                  'mousedown', 'mouseup', 'click',
                  'dblclick'
                  ].forEach(type => {
                    result.dispatchEvent(new MouseEvent(type, {
                      bubbles: true,
                      cancelable: true,
                      view: window,
                      detail: type === 'dblclick' ? 2 : 1
                    }));
                  });
                };
              } else {
                // Tìm trong các iframe cấp 1
                const iframes = document.getElementsByTagName('iframe');
                for (const iframe of iframes) {
                  const found = findAllElementInIframe(iframe, '${action.selector2}');
                  if (found && found.length > 0) {
                    console.log('found: ', found);
                    for (const el of found) {
                      console.log('text-----: ', el.textContent);
                      console.log('Xor-----: ', ${JSON.stringify(action.content1.trim() || '')});
                      if (el.textContent.toUpperCase().includes(${JSON.stringify(action.content1.trim() || '')}.toUpperCase())) {
                        console.log('el: ', el);
                        el.scrollIntoView({
                          behavior: 'auto',
                          block: 'center',
                          inline: 'nearest'
                        });
                        el.focus();
                        ['mousedown', 'mouseup', 'click',
                        'mousedown', 'mouseup', 'click',
                        'dblclick'
                        ].forEach(type => {
                          el.dispatchEvent(new MouseEvent(type, {
                            bubbles: true,
                            cancelable: true,
                            view: window,
                            detail: type === 'dblclick' ? 2 : 1
                          }));
                        });
                        await delay(1000);
                        break;
                      }
                    }
                  }
                }
              }
              
              resolve(true);
            } else {
              console.error('Element not found in any iframe');
              resolve(false);
            }
          } catch (err) {
            console.error('Script error:', err);
            resolve(false);
          }
        });
      `);
      console.log('click-element-in-iframe-and-select-option-3', action.selector);
      await delay(delayTime);
      break;
    case 'click-in-iframe':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      const clickInIframeResult = await window.webContents.executeJavaScript(`
          new Promise(async (resolve) => {
            function findElementInIframe(iframe, selector) {
              try {
                const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
                if(${JSON.stringify(action.text)}) {
                  const element = iframeDoc.querySelectorAll(selector);
                  if(element && element.length > 0) {
                    for(const item of element) {
                      if(item.innerText.toUpperCase() === ${JSON.stringify(action.text)}.toUpperCase()) {
                        return item;
                      }
                    }
                  } else {
                    return null;
                  }
                } else {
                  return iframeDoc.querySelector(selector);
                }
              } catch (err) {
                console.error('Error accessing iframe:', err);
                return null;
              }
            }
      
            function findElementInAllIframes(selector) {
              // Tìm trong document chính trước
              let element = document.querySelector(selector);
              console.log('element in document main: ', element);
              if (element) {
                if(${JSON.stringify(action.text)}) {
                  if(element.innerText.toUpperCase() === ${JSON.stringify(action.text)}.toUpperCase()) {
                    return { element, iframe: null };
                  }
                }
                return { element, iframe: null };
              }
              // Tìm trong các iframe cấp 1
              const iframes = document.getElementsByTagName('iframe');
              for (const iframe of iframes) {
                const found = findElementInIframe(iframe, selector);
                if (found) return { element: found, iframe };
      
                // Tìm trong các iframe lồng nhau (cấp 2)
                try {
                  const nestedIframes = iframe.contentDocument.getElementsByTagName('iframe');
                  for (const nestedIframe of nestedIframes) {
                    const nestedFound = findElementInIframe(nestedIframe, selector);
                    if (nestedFound) return { element: nestedFound, iframe: nestedIframe };
                  }
                } catch (err) {
                  console.error('Error accessing nested iframes:', err);
                }
              }
              return { element: null, iframe: null };
            }
      
            try {
              const { element, iframe } = findElementInAllIframes('${action.selector}');
              console.log('element: ', element, iframe);
              if (element) {
                // Scroll iframe vào view nếu có
                if (iframe) {
                  iframe.scrollIntoView({
                    behavior: 'auto',
                    block: 'center',
                    inline: 'nearest'
                  });
                }
      
                // Scroll element vào view và thực hiện thao tác
                element.scrollIntoView({
                  behavior: 'auto',
                  block: 'center',
                  inline: 'nearest'
                });
                console.log('click-in-iframe: ', element, element.innerText);
                // Thực hiện các thao tác với element
                if(${action.blur}) {
                  setTimeout(() => {
                    element.dispatchEvent(new Event('blur', { bubbles: true }));
                  }, 1000);
                  element.click();
                } else if (${action.dblclick}) {
                  element.dispatchEvent(new MouseEvent('dblclick', {
                    bubbles: true,
                    cancelable: true,
                    view: window
                  }));
                } else {
                  element.click();
                }
                resolve(true);
              } else {
                console.error('Element not found in any iframe');
                resolve(false);
              }
            } catch (err) {
              console.error('Script error:', err);
              resolve(false);
            }
          });
        `);
      console.log('click-in-iframe', action.selector);
      await delay(delayTime);
      return clickInIframeResult;
    case 'add-class-in-iframe':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      await window.webContents.executeJavaScript(`
          new Promise(async (resolve) => {
          function findElementInIframe(iframe, selector, expectedText) {
            try {
              const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
              const elements = iframeDoc.querySelectorAll(selector);
              for (const el of elements) {
                if (!expectedText || el.innerText.trim().toUpperCase() === expectedText.toUpperCase()) {
                  return el;
                }
              }
            } catch (err) {
              console.error('Error accessing iframe:', err);
            }
            return null;
          }
    
          function findElementInAllIframes(selector, expectedText) {
            // Document chính
            const elements = document.querySelectorAll(selector);
            for (const el of elements) {
              if (!expectedText || el.innerText.trim().toUpperCase() === expectedText.toUpperCase()) {
                return { element: el, iframe: null };
              }
            }
    
            // Tìm trong iframe cấp 1 và nested
            const iframes = document.getElementsByTagName('iframe');
            for (const iframe of iframes) {
              let found = findElementInIframe(iframe, selector, expectedText);
              if (found) return { element: found, iframe };
    
              // Tìm iframe lồng nhau
              try {
                const nestedIframes = iframe.contentDocument.getElementsByTagName('iframe');
                for (const nested of nestedIframes) {
                  const nestedFound = findElementInIframe(nested, selector, expectedText);
                  if (nestedFound) return { element: nestedFound, iframe: nested };
                }
              } catch (err) {
                console.error('Nested iframe access error:', err);
              }
            }
    
            return { element: null, iframe: null };
          }
    
          try {
            const expectedText = ${JSON.stringify(action.text)};
            const selector = '${action.selector}';
            const { element, iframe } = findElementInAllIframes(selector, expectedText);
            console.log('Found element:', element, 'in iframe:', iframe);
    
            if (element) {
              console.log('add-class-in-iframe: ', element);
              if (iframe) {
                iframe.scrollIntoView({ behavior: 'auto', block: 'center' });
              }
              let table = element.closest('table');
              let row = table.closest('div');
      
                // Scroll element vào view và thực hiện thao tác
                row.scrollIntoView({
                  behavior: 'auto',
                  block: 'center',
                  inline: 'nearest'
                });
                row.classList.add('x-grid3-row-selected');
                // Thực hiện các thao tác với element
                // if(${action.blur}) {
                //   setTimeout(() => {
                //     row.dispatchEvent(new Event('blur', { bubbles: true }));
                //   }, 1000);
                //   row.click();
                // } else {
                //   row.click();
                // }
                resolve(true);
              } else {
                console.error('Element not found in any iframe');
                resolve(false);
              }
            } catch (err) {
              console.error('Script error:', err);
              resolve(false);
            }
          });
        `);
      console.log('add-class-in-iframe', action.selector);
      await delay(delayTime);
      break;
    case 'change-style-in-iframe':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      await window.webContents.executeJavaScript(`
          new Promise(async (resolve) => {
            function findElementInIframe(iframe, selector) {
              try {
                const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
                if(${JSON.stringify(action.text)}) {
                  const element = iframeDoc.querySelector(selector);
                  if(element && element.innerText.toUpperCase() === ${JSON.stringify(action.text)}.toUpperCase()) {
                    return element;
                  } else {
                    return null;
                  }
                } else {
                  return iframeDoc.querySelector(selector);
                }
              } catch (err) {
                console.error('Error accessing iframe:', err);
                return null;
              }
            }
      
            function findElementInAllIframes(selector) {
              // Tìm trong document chính trước
              let element = document.querySelector(selector);
              if (element) {
                if(${JSON.stringify(action.text)}) {
                  if(element.innerText.toUpperCase() === ${JSON.stringify(action.text)}.toUpperCase()) {
                    return { element, iframe: null };
                  }
                }
                return { element, iframe: null };
              }
              // Tìm trong các iframe cấp 1
              const iframes = document.getElementsByTagName('iframe');
              for (const iframe of iframes) {
                const found = findElementInIframe(iframe, selector);
                if (found) return { element: found, iframe };
      
                // Tìm trong các iframe lồng nhau (cấp 2)
                try {
                  const nestedIframes = iframe.contentDocument.getElementsByTagName('iframe');
                  for (const nestedIframe of nestedIframes) {
                    const nestedFound = findElementInIframe(nestedIframe, selector);
                    if (nestedFound) return { element: nestedFound, iframe: nestedIframe };
                  }
                } catch (err) {
                  console.error('Error accessing nested iframes:', err);
                }
              }
              return { element: null, iframe: null };
            }
      
            try {
              const { element, iframe } = findElementInAllIframes('${action.selector}');
              if (element) {
                // Scroll iframe vào view nếu có
                if (iframe) {
                  iframe.scrollIntoView({
                    behavior: 'auto',
                    block: 'center',
                    inline: 'nearest'
                  });
                }
      
                // Scroll element vào view và thực hiện thao tác
                element.scrollIntoView({
                  behavior: 'auto',
                  block: 'center',
                  inline: 'nearest'
                });
                element.style.left = '0px';
                element.style.top = '0px';
                console.log('change-style-in-iframe: ', element);
                
                resolve(true);
              } else {
                console.error('Element not found in any iframe');
                resolve(false);
              }
            } catch (err) {
              console.error('Script error:', err);
              resolve(false);
            }
          });
        `);
      console.log('click-cell-in-iframe', action.selector);
      await delay(delayTime);
      break;
    case 'find-element-and-input-in-iframe':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      const findAndInputResult = await window.webContents.executeJavaScript(`
        new Promise(async (resolve) => {
          function findElementInIframe(iframe, selector, text) {
            try {
              const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
              const fieldsets = iframeDoc.querySelectorAll('fieldset');
              for (const fieldset of fieldsets) {
                const legend = fieldset.querySelector('legend');
                if (legend && legend.innerText.includes(text)) {
                  const input = fieldset.querySelector(selector);
                  return input;
                }
              }
              return null;
            } catch (err) {
              console.error('Error accessing iframe:', err);
              return null;
            }
          }
    
          function findElementInAllIframes(selector, text) {
            // Tìm trong document chính trước
            const fieldsets = document.querySelectorAll('fieldset');
            for (const fieldset of fieldsets) {
              const legend = fieldset.querySelector('legend');
              if (legend && legend.innerText.includes(text)) {
                const input = fieldset.querySelector(selector);
                if (input) {
                  return { element: input, iframe: null };
                }
              }
            }
            // Tìm trong các iframe cấp 1
            const iframes = document.getElementsByTagName('iframe');
            for (const iframe of iframes) {
              const found = findElementInIframe(iframe, selector, text);
              if (found) return { element: found, iframe };
    
              // Tìm trong các iframe lồng nhau (cấp 2)
              try {
                const nestedIframes = iframe.contentDocument.getElementsByTagName('iframe');
                for (const nestedIframe of nestedIframes) {
                  const nestedFound = findElementInIframe(nestedIframe, selector, text);
                  if (nestedFound) return { element: nestedFound, iframe: nestedIframe };
                }
              } catch (err) {
                console.error('Error accessing nested iframes:', err);
              }
            }
            return { element: null, iframe: null };
          }
    
          try {
            const { element, iframe } = findElementInAllIframes('${action.selector}', ${JSON.stringify(action.text)});
            console.log('element: ', element);
            if (element) {
              // Scroll iframe vào view nếu có
              if (iframe) {
                iframe.scrollIntoView({
                  behavior: 'auto',
                  block: 'center',
                  inline: 'nearest'
                });
              }
    
              // Scroll element vào view và thực hiện thao tác
              element.scrollIntoView({
                behavior: 'auto',
                block: 'center',
                inline: 'nearest'
              });
              console.log('find-element-and-input-in-iframe: ', element, element.innerText);
              // Thực hiện các thao tác với element
              element.value = '${action.content || ''}';
              element.dispatchEvent(new Event('input', { bubbles: true }));
              if(${action.blur}) {
                setTimeout(() => {
                  element.dispatchEvent(new Event('blur', { bubbles: true }));
                }, 1000);
              } else {
                element.dispatchEvent(new Event('change', { bubbles: true }));
              }
              const inputEvent = new InputEvent('input', { bubbles: true, cancelable: true });
              element.dispatchEvent(inputEvent);
              
              resolve(true);
            } else {
              console.error('Element not found in any iframe');
              resolve(false);
            }
          } catch (err) {
            console.error('Script error:', err);
            resolve(false);
          }
        });
      `);
      console.log('find-element-and-input-in-iframe', action.selector);
      await delay(delayTime);
      return findAndInputResult;
    case 'find-element-same-level-and-input-in-iframe':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      const findSameLevelResult = await window.webContents.executeJavaScript(`
        new Promise(async (resolve) => {
          function findElementInIframe(iframe, selector, selector2, text) {
            try {
              const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
              return findMatchingSibling(iframeDoc, selector, selector2, text);
            } catch (err) {
              console.error('Error accessing iframe:', err);
              return null;
            }
          }
    
          function findMatchingSibling(doc, selector, selector2, text) {
            const elements = doc.querySelectorAll(selector);
            for (const el of elements) {
              const parent = el.parentElement;
              const parentParent = parent.parentElement;
              console.log('parent: ', parent, parentParent);
              if (!parentParent) {
                console.log('❌ Element has no parent:', el);
                continue;
              }
              const selector2El = parentParent.querySelector(selector2);
              console.log('🔍 Checking:', { el, selector2El });

              if (!selector2El) {
                console.log('❌ No selector2 element found:', selector2El);
                continue;
              }
    
              if (text && text.trim()) {
                if (el.innerText && el.innerText.includes(text)) {
                  console.log('✅ Found element with text match:', el);
                  return el;
                }
              } else {
                console.log('✅ Found element with text match:', el);
                return el;
              }
            }
            console.log('⚠️ No matching sibling found');
            return null;
          }
    
          function findElementInAllIframes(selector, selector2, text) {
            const element = findMatchingSibling(document, selector, selector2, text);
            console.log('el: ', element);
            if (element) return { element, iframe: null };
    
            const iframes = document.getElementsByTagName('iframe');
            for (const iframe of iframes) {
              const found = findElementInIframe(iframe, selector, selector2, text);
              if (found) return { element: found, iframe };
    
              try {
                const nestedIframes = iframe.contentDocument.getElementsByTagName('iframe');
                for (const nestedIframe of nestedIframes) {
                  const nestedFound = findElementInIframe(nestedIframe, selector, selector2, text);
                  if (nestedFound) return { element: nestedFound, iframe: nestedIframe };
                }
              } catch (err) {
                console.error('Error accessing nested iframes:', err);
              }
            }
            return { element: null, iframe: null };
          }
    
          try {
            const { element, iframe } = findElementInAllIframes(
              '${action.selector}',
              '${action.selector2}',
              ${JSON.stringify(action.text)}
            );
            console.log('element: ', element);
            if (element) {
              console.log('find-element-same-level-and-input-in-iframe: ', element);
              if (iframe) {
                iframe.scrollIntoView({ behavior: 'auto', block: 'center', inline: 'nearest' });
              }
              element.scrollIntoView({ behavior: 'auto', block: 'center', inline: 'nearest' });
              element.value = '${action.content || ''}';
              element.dispatchEvent(new Event('input', { bubbles: true }));
              element.dispatchEvent(new Event('blur', { bubbles: true }));
              element.dispatchEvent(new Event('change', { bubbles: true }));
              const inputEvent = new InputEvent('input', { bubbles: true, cancelable: true });
              element.dispatchEvent(inputEvent);
              resolve(true);
            } else {
              console.error('Element not found on same level with selector2');
              resolve(false);
            }
          } catch (err) {
            console.error('Script error:', err);
            resolve(false);
          }
        });
      `);
      console.log('find-element-same-level-and-input-in-iframe', action.selector);
      await delay(delayTime);
      return findSameLevelResult;
    case 'search-tag-same-level':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      const result2 = await window.webContents.executeJavaScript(`
        new Promise(async (resolve) => {
          const tags = document.querySelectorAll('${action.selector}');
          tags.forEach(tag => {
            if (tag.innerText.includes('${action.text}')) {
              const parentTag = tag.closest('${action.parentSelector}');
              const tagToSearch = parentTag.querySelector('${action.tagToSearch}');
              if (tagToSearch) {
                resolve(true);
              }
            }
          });
          resolve(false);
        })
      `);
      if (result2) {
        resolve(true);
        await delay(delayTime);
      } else {
        resolve(false);
        await delay(delayTime);
      }
      console.log('click-in-iframe', action.selector);
      await delay(delayTime);
      break;
    case 'add-value-all-element':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      await window.webContents.executeJavaScript(`
        new Promise(async (resolve) => {
          try {
            const elements = document.querySelectorAll('${action.selectorParent}');
            for (const element of elements) {
              setTimeout(() => {
                element.scrollIntoView({
                  behavior: 'auto',
                  block: 'center',
                  inline: 'nearest'
                });
                console.log('element: ', element);
                element.querySelector('${action.selectorChild}').value = '${action.value}';
                element.querySelector('${action.selectorChild}').dispatchEvent(new Event('input', { bubbles: true }));
                element.querySelector('${action.selectorChild}').dispatchEvent(new Event('change', { bubbles: true }));
                const inputEvent = new InputEvent('input', { bubbles: true, cancelable: true });
                element.querySelector('${action.selectorChild}').dispatchEvent(inputEvent);
              }, 1000);
            }
            resolve(true);
          } catch (err) {
            console.error('Script error:', err);
            resolve(false);
          }
        })
      `, true);
      console.log('add-value-all-element: ', action.selectorParent, action.selectorChild, action.value);
      await delay(delayTime);
      break;
    case 'search-element-in-iframe':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      const searchResult = await window.webContents.executeJavaScript(`
        (async () => {
          function findElementInIframe(iframe, selector) {
            try {
              const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
              if(${JSON.stringify(action.text)}) {
                const element = iframeDoc.querySelector(selector);
                if(element && element.innerText.toUpperCase() === ${JSON.stringify(action.text)}.toUpperCase()) {
                  return element;
                } else {
                  return null;
                }
              } else {
                return iframeDoc.querySelector(selector);
              }
            } catch (err) {
              console.error('Error accessing iframe:', err);
              return null;
            }
          }
    
          function findElementInAllIframes(selector) {
            // Tìm trong document chính trước
            let element = document.querySelector(selector);
            if (element) {
              if(${JSON.stringify(action.text)}) {
                if(element.innerText.toUpperCase() === ${JSON.stringify(action.text)}.toUpperCase()) {
                  return { element, iframe: null };
                }
              }
              return { element, iframe: null };
            }
            // Tìm trong các iframe cấp 1
            const iframes = document.getElementsByTagName('iframe');
            for (const iframe of iframes) {
              const found = findElementInIframe(iframe, selector);
              if (found) return { element: found, iframe };
    
              // Tìm trong các iframe lồng nhau (cấp 2)
              try {
                const nestedIframes = iframe.contentDocument.getElementsByTagName('iframe');
                for (const nestedIframe of nestedIframes) {
                  const nestedFound = findElementInIframe(nestedIframe, selector);
                  if (nestedFound) return { element: nestedFound, iframe: nestedIframe };
                }
              } catch (err) {
                console.error('Error accessing nested iframes:', err);
              }
            }
          }
    
          try {
            const { element, iframe } = findElementInAllIframes('${action.selector}');
            console.log('element: ', element, iframe);
            if (element) {
              // Scroll iframe vào view nếu có
              if (iframe) {
                iframe.scrollIntoView({
                  behavior: 'auto',
                  block: 'center',
                  inline: 'nearest'
                });
              }
    
              // Scroll element vào view và thực hiện thao tác
              element.scrollIntoView({
                behavior: 'auto',
                block: 'center',
                inline: 'nearest'
              });
              console.log('click-in-iframe: ', element, element.innerText);
              return true;
            } else {
              console.error('Element not found in any iframe');
              return false;
            }
          } catch (err) {
            console.error('Script error:', err);
            return false;
          }
        })()
      `, true);
      return searchResult;
    case 'dblclick-in-iframe':
      if (!window) {
        throw new Error('WebWindow is not created');
      }

      await window.webContents.executeJavaScript(`
        new Promise(async (resolve) => {
          function findElementInIframe(iframe, selector, expectedText) {
            try {
              const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
              const elements = iframeDoc.querySelectorAll(selector);
              for (const el of elements) {
                if (!expectedText || el.innerText.trim().toUpperCase() === expectedText.toUpperCase()) {
                  return el;
                }
              }
            } catch (err) {
              console.error('Error accessing iframe:', err);
            }
            return null;
          }
    
          function findElementInAllIframes(selector, expectedText) {
            // Document chính
            const elements = document.querySelectorAll(selector);
            for (const el of elements) {
              if (!expectedText || el.innerText.trim().toUpperCase() === expectedText.toUpperCase()) {
                return { element: el, iframe: null };
              }
            }
    
            // Tìm trong iframe cấp 1 và nested
            const iframes = document.getElementsByTagName('iframe');
            for (const iframe of iframes) {
              let found = findElementInIframe(iframe, selector, expectedText);
              if (found) return { element: found, iframe };
    
              // Tìm iframe lồng nhau
              try {
                const nestedIframes = iframe.contentDocument.getElementsByTagName('iframe');
                for (const nested of nestedIframes) {
                  const nestedFound = findElementInIframe(nested, selector, expectedText);
                  if (nestedFound) return { element: nestedFound, iframe: nested };
                }
              } catch (err) {
                console.error('Nested iframe access error:', err);
              }
            }
    
            return { element: null, iframe: null };
          }
    
          try {
            const expectedText = ${JSON.stringify(action.text)};
            const selector = '${action.selector}';
            const { element, iframe } = findElementInAllIframes(selector, expectedText);
            console.log('Found element:', element, 'in iframe:', iframe);
    
            if (element) {
              if (iframe) {
                iframe.scrollIntoView({ behavior: 'auto', block: 'center' });
              }
    
              element.scrollIntoView({ behavior: 'auto', block: 'center' });
              let target = element;
              const row = element.closest('.x-grid3-row') || element.parentElement?.closest('.x-grid3-row');
              if (row) target = row;
              console.log('target: ', target, element, row);
              // function dispatchAllMouseEvents(target) {
              //   const eventTypes = ['mousedown', 'mouseup', 'click', 'mousedown', 'mouseup', 'dblclick'];
              //   for (const type of eventTypes) {
              //     const event = new MouseEvent(type, {
              //       bubbles: true,
              //       cancelable: true,
              //       view: window
              //     });
              //     target.dispatchEvent(event);
              //   }
              // }
              // dispatchAllMouseEvents(target);
              target.focus();
              target.dispatchEvent(new Event('dblclick', { bubbles: true, view: window }));
    
              resolve(true);
            } else {
              console.error('Element not found in iframe');
              resolve(false);
            }
          } catch (err) {
            console.error('Execution error:', err);
            resolve(false);
          }
        });
      `);
    
      console.log('click-in-iframe', action.selector);
      await delay(delayTime);
      break;
    case 'enter':
      robot.keyTap('enter');
      break;
    case 'get-file-input':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      console.log('get-file-input: ', action.filePaths);
      const files = action.files;
      const fileArray = files.map((file) => {
        const base64 = file.base64;
        const name = file.name;
        const type = 'application/octet-stream';
        return { base64, name, type };
      });
      await window.webContents.executeJavaScript(`
        (async () => {
          try {
            const fileIframe = document.querySelector('iframe[title="DEXT5Upload Area"]');
            if (!fileIframe) return false;

            const fileIframeDocument = fileIframe.contentDocument || fileIframe.contentWindow.document;
            const fileInput = fileIframeDocument.querySelector('input[type="file"]');
            if (!fileInput) return false;
            const fileArray = ${JSON.stringify(fileArray)};
            const dt = new DataTransfer();
            for (const file of fileArray) {
              const byteString = atob(file.base64);
              const byteArray = new Uint8Array(byteString.length);
              for (let i = 0; i < byteString.length; i++) {
                byteArray[i] = byteString.charCodeAt(i);
              }
              const blob = new Blob([byteArray], { type: file.type });
              const f = new File([blob], file.name, { type: file.type });
              dt.items.add(f);
            }
            fileInput.files = dt.files;
            fileInput.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
          } catch (err) {
            console.error('Upload error:', err);
            return false;
          }
        })()
      `);
      console.log('get-file-input: ', fileArray.map(e => e.name));
      break;
    case 'get-file-input-from-url':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      console.log('get-file-input-from-url: ', action.url);
      
      try {
        const response = await axios.get(action.url, {
          responseType: 'arraybuffer'
        });

        const base64 = Buffer.from(response.data, 'binary').toString('base64');

        const fileName = action.fileName;

        const fileArray = [{
          base64: base64,
          name: fileName,
          type: 'application/octet-stream'
        }];
        
        await window.webContents.executeJavaScript(`
          (async () => {
            try {
              const fileIframe = document.querySelector('iframe[title="DEXT5Upload Area"]');
              if (!fileIframe) return false;
    
              const fileIframeDocument = fileIframe.contentDocument || fileIframe.contentWindow.document;
              const fileInput = fileIframeDocument.querySelector('input[type="file"]');
              if (!fileInput) return false;
              
              const fileArray = ${JSON.stringify(fileArray)};
              const dt = new DataTransfer();
              
              for (const file of fileArray) {
                const byteString = atob(file.base64);
                const byteArray = new Uint8Array(byteString.length);
                for (let i = 0; i < byteString.length; i++) {
                  byteArray[i] = byteString.charCodeAt(i);
                }
                const blob = new Blob([byteArray], { type: file.type });
                const f = new File([blob], file.name, { type: file.type });
                dt.items.add(f);
              }
              
              fileInput.files = dt.files;
              fileInput.dispatchEvent(new Event('change', { bubbles: true }));
              return true;
            } catch (err) {
              console.error('Upload error:', err);
              return false;
            }
          })()
        `);
        
        console.log('get-file-input-from-url: ', fileName);
      } catch (error) {
        console.error('Error downloading file from URL:', error);
      }
      break;
    case 'get-file-input-from-multiple-urls':
      if (!window) {
        throw new Error('WebWindow is not created');
      }
      console.log('get-file-input-from-multiple-urls: ', action.files);
      try {
        const fileArray = [];
        for (let i = 0; i < action.files.length; i++) {
          const url = action.files[i].link;
          const fileName = action.files[i].name;
          console.log(`Downloading file ${i + 1}/${action.files.length}: ${fileName}`);
          const response = await axios.get(url, {
            responseType: 'arraybuffer'
          });
          const base64 = Buffer.from(response.data, 'binary').toString('base64');
          fileArray.push({
            base64: base64,
            name: fileName,
            type: 'application/octet-stream'
          });
        }
        await window.webContents.executeJavaScript(`
          (async () => {
            try {
              const fileIframe = document.querySelector('iframe[title="DEXT5Upload Area"]');
              if (!fileIframe) return false;
    
              const fileIframeDocument = fileIframe.contentDocument || fileIframe.contentWindow.document;
              const fileInput = fileIframeDocument.querySelector('input[type="file"]');
              if (!fileInput) return false;
              
              const fileArray = ${JSON.stringify(fileArray)};
              const dt = new DataTransfer();
              
              for (const file of fileArray) {
                const byteString = atob(file.base64);
                const byteArray = new Uint8Array(byteString.length);
                for (let i = 0; i < byteString.length; i++) {
                  byteArray[i] = byteString.charCodeAt(i);
                }
                const blob = new Blob([byteArray], { type: file.type });
                const f = new File([blob], file.name, { type: file.type });
                dt.items.add(f);
              }
              
              fileInput.files = dt.files;
              fileInput.dispatchEvent(new Event('change', { bubbles: true }));
              return true;
            } catch (err) {
              console.error('Upload error:', err);
              return false;
            }
          })()
        `);
        console.log(`Successfully uploaded ${fileArray.length} files:`, fileArray.map(f => f.name));
      } catch (error) {
        console.error('Error downloading files from URLs:', error);
      }
      break;
    default:
      break;
    }
  } catch (error) {
    // Electron chi bao loi chung "Script failed to execute" -> log ro action nao da loi
    console.error(
      `executeAction failed: type=${action.type} selector=${action.selector || action.selectorParent || ''} text=${action.text || ''} content=${JSON.stringify(action.content ?? '')}`,
      error.message
    );
    throw error;
  }
  await delay(delayTime);
}

// Hàm tách mã container từ mã shipper
function splitShipCode(input, shipNameMap) {
  for (const key of Object.keys(shipNameMap)) {
    if (input.startsWith(key)) {
      return {
        shipCode: key,
        containerNo: input.slice(key.length)
      }
    }
  }
  return null;
}


// function showToast
async function showToast(window, message, type = 'error') {
  if (!window) {
    throw new Error('WebWindow is not created');
  }

  await window.webContents.executeJavaScript(`
    (function() {
      // initialize container if not exists
      let toastContainer = document.getElementById('toast-container');
      if (!toastContainer) {
        toastContainer = document.createElement('div');
        toastContainer.id = 'toast-container';
        toastContainer.style.cssText = \`
          position: fixed;
          top: 20px;
          right: 20px;
          max-height: 80vh;
          overflow-y: auto;
          z-index: 9999;
          scrollbar-width: thin;
          scrollbar-color: rgba(155, 155, 155, 0.5) transparent;
        \`;
        document.body.appendChild(toastContainer);
      }

      // limit toast (max 5 toast)
      const MAX_TOASTS = 5;
      if (toastContainer.children.length >= MAX_TOASTS) {
        const oldestToast = toastContainer.lastElementChild;
        oldestToast.remove();
      }

      // create new toast
      const toast = document.createElement('div');
      
      // set color based on type
      const bgColor = {
        success: '#4CAF50',
        error: '#ff4444',
        warning: '#ff9800',
        info: '#2196F3'
      }['${type}'] || '#ff4444';

      toast.style.cssText = \`
        background: \${bgColor};
        color: white;
        padding: 15px 25px;
        border-radius: 5px;
        box-shadow: 0 2px 5px rgba(0,0,0,0.2);
        margin-bottom: 10px;
        min-width: 300px;
        max-width: 500px;
        word-wrap: break-word;
        animation: slideIn 0.5s;
        transition: all 0.3s ease;
        cursor: pointer;
      \`;
      
      // add css animation if not exists
      if (!document.getElementById('toast-style')) {
        const style = document.createElement('style');
        style.id = 'toast-style';
        style.textContent = \`
          @keyframes slideIn {
            from { transform: translateX(100%); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
          }
          #toast-container::-webkit-scrollbar {
            width: 5px;
          }
          #toast-container::-webkit-scrollbar-track {
            background: transparent;
          }
          #toast-container::-webkit-scrollbar-thumb {
            background-color: rgba(155, 155, 155, 0.5);
            border-radius: 20px;
          }
        \`;
        document.head.appendChild(style);
      }
      
      toast.textContent = '${message}';
      
      // add toast to the first of container
      toastContainer.insertBefore(toast, toastContainer.firstChild);
      
      // variable to track timeout
      let timeoutId;
      
      // function to remove toast
      const removeToast = () => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100%)';
        setTimeout(() => {
          if (toast.parentElement) {
            toast.remove();
            if (toastContainer.children.length === 0) {
              toastContainer.remove();
            }
          }
        }, 300);
      };

      // handle hover
      toast.addEventListener('mouseenter', () => {
        clearTimeout(timeoutId);
        toast.style.opacity = '1';
        toast.style.transform = 'translateX(0)';
      });

      toast.addEventListener('mouseleave', () => {
        timeoutId = setTimeout(removeToast, 1000);
      });
      
      // set timeout
      timeoutId = setTimeout(removeToast, 5000);
    })()
  `);
}

// Hàm tìm kiếm element trong một iframe
function findElementInIframe(iframe, selector, legendText, window) {
  try {
    const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
    const fieldsets = document.querySelectorAll('fieldset');

    fieldsets.forEach(fieldset => {
      const legend = fieldset.querySelector('legend');
      if (legend && legend.innerText.includes(legendText)) {
        const input = fieldset.querySelector(selector);
        return input;
      }
    });
  } catch (err) {
    console.error('Error accessing iframe:', err);
    return null;
  }
}

// Hàm tìm kiếm element trong tất cả các iframe trên trang, bao gồm các iframe lồng nhau
function findElementInAllIframes(selector, legendText, window) {
  const fieldsets = document.querySelectorAll('fieldset');
  fieldsets.forEach(fieldset => {
    const legend = fieldset.querySelector('legend');
    if (legend && legend.innerText.includes(legendText)) {
      const input = fieldset.querySelector(selector);
      if (input) {
        return { element: input, iframe: null };
      }
    }
  });

  const iframes = document.getElementsByTagName('iframe');
  for (const iframe of iframes) {
    const found = findElementInIframe(iframe, selector, legendText, window);
    if (found) return { element: found, iframe };

    try {
      const nestedIframes = iframe.contentDocument.getElementsByTagName('iframe');
      for (const nestedIframe of nestedIframes) {
        const nestedFound = findElementInIframe(nestedIframe, selector, legendText, window);
        if (nestedFound) return { element: nestedFound, iframe: nestedIframe };
      }
    } catch (err) {
      console.error('Error accessing nested iframes:', err);
    }
  }
  return { element: null, iframe: null };
}

async function inputElementInIframe(selector, content, legendText, window) {
  const { element, iframe } = findElementInAllIframes(selector, legendText);

  if (element) {
    if (iframe) {
      iframe.scrollIntoView({
        behavior: 'auto',
        block: 'center',
        inline: 'nearest'
      });
    }

    element.scrollIntoView({
      behavior: 'auto',
      block: 'center',
      inline: 'nearest'
    });

    element.value = content;
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));

    if (blur) {
      element.dispatchEvent(new Event('blur', { bubbles: true }));
    }
    const inputEvent = new InputEvent('input', { bubbles: true, cancelable: true });
    element.dispatchEvent(inputEvent);

    console.log('Element found and value set:', element);
    return true;
  } else {
    console.error('Element not found in any iframe');
    return false;
  }
}

async function searchTagSameLevel(selector, parentSelector, selectorToSearch, legendText, window) {
  if (!window) {
    throw new Error('WebWindow is not created');
  }
  const result = await window.webContents.executeJavaScript(`
    new Promise(async (resolve) => {
      const tags = document.querySelectorAll('${selector}');
      tags.forEach(tag => {
        if (tag.innerText.includes('${legendText}')) {
          const parentTag = tag.closest('${parentSelector}');
          const tagToSearch = parentTag.querySelector('${selectorToSearch}');
          if (tagToSearch) {
            resolve(true);
          }
        }
      });
      resolve(false);
    })
  `);
  return result;
}

async function addValueAllElement(selectorParent, selectorChild, value, window, delayTime = 1000) {
  if (!window) {
    throw new Error('WebWindow is not created');
  }
  window.webContents.executeJavaScript(`
    new Promise(async (resolve) => {
      const elements = document.querySelectorAll('${selectorParent}');
      for (const element of elements) {
        element.querySelector('${selectorChild}').value = '${value}';
        element.querySelector('${selectorChild}').dispatchEvent(new Event('input', { bubbles: true }));
        element.querySelector('${selectorChild}').dispatchEvent(new Event('change', { bubbles: true }));
        const inputEvent = new InputEvent('input', { bubbles: true, cancelable: true });
        element.querySelector('${selectorChild}').dispatchEvent(inputEvent);
        resolve(true);
      }
    })
  `, true);
  await delay(delayTime);
}

function normalizeChineseSpecialChars(str) {
  return str
     // Replace special spaces with normal space
     .replace(/[\u00A0\u1680\u180E\u2000-\u200B\u202F\u205F\u3000\uFEFF]/g, ' ')
     // Replace fullwidth colon ：→ :
     .replace(/\uFF1A/g, ':')
     // Replace fullwidth comma ，→ ,
     .replace(/\uFF0C/g, ',')
     // Replace fullwidth period 。→ .
     .replace(/\u3002/g, '.')
     // Replace fullwidth semicolon ；→ ;
     .replace(/\uFF1B/g, ';')
     // Replace fullwidth question mark ？→ ?
     .replace(/\uFF1F/g, '?')
     // Replace fullwidth exclamation mark ！→ !
     .replace(/\uFF01/g, '!')
     // Replace fullwidth parentheses （ ）→ ( )
     .replace(/\uFF08/g, '(')
     .replace(/\uFF09/g, ')')
     // Replace Chinese quotation marks “ ” « » 《 》 etc → "
     .replace(/[\u201C\u201D\u300C\u300D\u00AB\u00BB\u300E\u300F\u300A\u300B]/g, '"')
     // Replace Chinese single quotation marks ‘ ’ → '
     .replace(/[\u2018\u2019\u3008\u3009]/g, "'")
     // Normalize long dash-like characters to -
     .replace(/[\u2013\u2014\u2015]/g, '-');
}

function replaceSpecialCharacters(obj) {
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      if (typeof obj[i] === 'string') {
        obj[i] = normalizeChineseSpecialChars(obj[i]);
      } else if (typeof obj[i] === 'object' && obj[i] !== null) {
        replaceSpecialCharacters(obj[i]);
      }
    }
  } else {
    for (let key in obj) {
      if (typeof obj[key] === 'string') {
        obj[key] = normalizeChineseSpecialChars(obj[key]);
      } else if (typeof obj[key] === 'object' && obj[key] !== null) {
        replaceSpecialCharacters(obj[key]);
      }
    }
  }
  return obj;
}

async function combineAddress(mainAddress, additionalInfo) {
  try {
    // dia chi rong / khong phai chuoi -> khong gop duoc
    if (typeof mainAddress !== 'string' || !mainAddress.trim()) {
      return null;
    }
    // determine type from mainAddress
    let type = '';
    if (mainAddress.endsWith('**')) {
      type = '**';
    } else if (mainAddress.endsWith('***')) {
      type = '***';
    }

    // process mainAddress - remove ** or *** at the end
    const cleanMainAddress = mainAddress.replace(/\*+$/, '');

    // split additionalInfo into parts
    const sections = additionalInfo.split(/\*+/).map(part => part.trim());
    
    // get part info corresponding to type
    let specificInfo = '';
    if (type === '**' && sections[1]) {
      specificInfo = sections[1];
    } else if (type === '***' && sections[3]) {
      // get lines until the first empty line
      specificInfo = sections[3]
        .split('\n')
        .reduce((acc, line) => {
          if (line.trim() === '' || acc.done) {
            acc.done = true;
            return acc;
          }
          acc.lines.push(line);
          return acc;
        }, { lines: [], done: false })
        .lines
        .join('\n');
    }

    // combine address
    const result = [
      cleanMainAddress,
      specificInfo
    ]
      .filter(part => part)
      .join('\n');

    return result;
  } catch (error) {
    console.error('Error combining address:', error);
    return null;
  }
}

module.exports = {
  autoLogin,
  executeAction,
  searchBooking,
  delay,
  getCaptchacode,
  showToast,
  checkLogin,
  inputElementInIframe,
  searchTagSameLevel,
  addValueAllElement,
  changeStatus,
  replaceSpecialCharacters,
  combineAddress,
  waitForLoadingToDisappear,
  splitShipCode,
  decodeCaptcha,
}