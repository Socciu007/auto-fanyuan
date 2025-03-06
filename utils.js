const robot = require('robotjs');
const {clipboard} = require('electron');
const dotenv = require('dotenv');
const axios = require('axios');

dotenv.config();

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function autoLogin(window) {
    try {
      const loginActions = [
        { type: 'html-input', selector: '#id', content: process.env.ID},
        { type: 'html-input', selector: '#pw', content: process.env.PASSWORD},
        { type: 'html-click', selector: 'a.button.blue.sm'},
      ];
      for (const action of loginActions) {
        await executeAction(action, 1000, window);
      }
      console.log('Login success');
    } catch (error) {
      console.error('autoLogin error:', error);
    }
}

async function searchBooking(window, blNo) {
  const searchActions = [
    { type: 'html-input', selector: '#kind', content: "02" },
    { type: 'html-input', selector: '#keyword', content: blNo },
    { type: 'html-click', selector: 'a.button.blue.sh'},
    // { type: 'enter' },
  ];
  try {
    for (const action of searchActions) {
      await executeAction(action, 1000, window);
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
  
async function executeAction(action, delayTime, window = null) {
  switch (action.type) {
    case 'click':
        robot.moveMouse(action.x, action.y);
        robot.mouseClick();
        // console.log(`click ${action.selector} success`);
        break;
      case 'text':
        clipboard.writeText(action.content);
        if (process.platform === 'darwin') {
          robot.keyToggle('command', 'down');
          robot.keyTap('a');
          robot.keyTap('v');
          robot.keyToggle('command', 'up');
        } else {
          robot.keyToggle('control', 'down');
          robot.keyTap('a');
          robot.keyTap('v');
          robot.keyToggle('control', 'up');
        }
        console.log(`text ${action.content} success`);
        break;
      // input text
      case 'html-input':
        if (!window) {
          throw new Error('WebWindow is not created');
        }
        await window.webContents.executeJavaScript(`
          new Promise(resolve => {
          try {
            const input = document.querySelector('${action.selector}');
            if (input) {
              input.value = \`${action.content?.replace(/\\n/g, '\n')}\`;
              input.dispatchEvent(new Event('input', { bubbles: true }));

              if(${action.blur}) {
                setTimeout(() => {
                  input.dispatchEvent(new Event('blur', { bubbles: true }));
                }, 1000);
              } else {
                input.dispatchEvent(new Event('change', { bubbles: true }));
              }
              // Trigger Angular/React/Vue change detection
              const evt = new InputEvent('input', { bubbles: true, cancelable: true });
              input.dispatchEvent(evt);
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
            const input = document.querySelector('${action.selector}');
            if (input) {
              input.value = input.value ? input.value  + \`${action.content?.replace(/\\n/g, '\n')}\` : \`${action.content?.replace(/\\n/g, '\n')}\`;
              input.dispatchEvent(new Event('input', { bubbles: true }));
              input.dispatchEvent(new Event('change', { bubbles: true }));
              // Trigger Angular/React/Vue change detection
              const evt = new InputEvent('input', { bubbles: true, cancelable: true });
              input.dispatchEvent(evt);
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
            const portSelect = document.getElementById('${action.selector}');
            const selectedPort = portSelect.value;
            if (selectedPort !== '${action.content}') {
              alert('${action.field}: Selected port (' + selectedPort + ') does not match with SI data port (${action.content})');
            }
            true;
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
        await window.webContents.executeJavaScript(`
          new Promise((resolve) => {
            try {
              const element = document.querySelector('${action.selector}');
              if (element) {
                element.click();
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
        await delay(delayTime);
        break;
      // search and click with text
      case 'html-click-2':
        if (!window) {
          throw new Error('WebWindow is not created');
        }
        await window.webContents.executeJavaScript(`
          try {
            const links = Array.from(document.querySelectorAll('${action.selector}'));
            const targetLink = links.find(link => link.innerText === '${action.text}');
            if (targetLink) {
              targetLink.click();
              true;
            } else {
              throw new Error('Link not found: ${action.text}');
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
        await window.webContents.executeJavaScript(`
          new Promise((resolve) => {
            try {
              const buttons = document.querySelectorAll('${action.selector}');
              if (buttons && buttons.length > ${action.index-1}) {
                buttons[${action.index-1}].click();
                resolve(true);
              } else {
                console.error('Button not found');
                resolve(false);
              }
            } catch (err) {
              console.error('Click error:', err);
              resolve(false);
            }
          })
        `);
        await delay(delayTime);
        break;
      // get attribute
      case 'get-attribute':
        if (!window) {
          throw new Error('WebWindow is not created');
        }
        const result = await window.webContents.executeJavaScript(`
          new Promise(resolve => {
            try {
              const element = document.querySelector('${action.selector}');
              if (element) {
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
                return element.innerHTML
                  .replace(/<br\\/?>/gi, '\\n')
                  .replace(/\\s+\\n/g, '\\n')
                  .replace(/\\n\\s+/g, '\\n')
                  .trim();
              }
              return '';
            } catch (err) {
              console.error('Get text error:', err);
              return '';
            }
          })()
        `);
        return text;
      case 'get-text-2':
        if (!window) {
          throw new Error('WebWindow is not created');
        }
        const text2 = await window.webContents.executeJavaScript(`
          (async () => {
            try {
              const element = document.querySelector('${action.selector}');
              if (element) {
                return element.value
                  .replace(/\\s+\\n/g, '\\n')
                  .replace(/\\n\\s+/g, '\\n')
                  .trim();
              }
              return '';
            } catch (err) {
              console.error('Get text error:', err);
              return '';
            }
          })()
        `);
        return text2;
      // search and input
      case 'html-search-input':
        if (!window) {
          throw new Error('WebWindow is not created');
        }
        await window.webContents.executeJavaScript(`
          new Promise(resolve => {
          try {
            const select = document.querySelector('${action.selector}');
            if (select) {
              // Tìm option có value khớp sau khi bỏ dấu :
              const option = Array.from(select.options).find(opt => 
                opt.value.replace(':', '') === '${action.text}'
              );
              if (option) {
                select.value = option.value;
                select.dispatchEvent(new Event('input', { bubbles: true }));
                select.dispatchEvent(new Event('change', { bubbles: true }));
                // Trigger Angular/React/Vue change detection
                const evt = new InputEvent('input', { bubbles: true, cancelable: true });
                select.dispatchEvent(evt);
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
      case 'enter':
        robot.keyTap('enter');
        break;
      default:
        break;
    }
    await delay(delayTime);
}

module.exports = {
  autoLogin,
  executeAction,
  searchBooking,
  delay,
  getCaptchacode
}