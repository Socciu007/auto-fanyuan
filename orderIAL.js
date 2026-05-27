const { BrowserWindow, ipcMain, dialog, session } = require('electron');
const axios = require('axios');
const { getOrderIAL, getFilesIAL } = require('./service');
const { portMapping } = require('./portMapping');

const DEM_DET_TABLE = [
  { port: 'PORT KELANG', dem: '7', det: '10', dnd: '' },
  { port: 'PASIR GUDANG', dem: '7', det: '10', dnd: '' },
  { port: 'HONG KONG', dem: '7', det: '7', dnd: '' },
  { port: 'LAEM CHABANG', dem: '10', det: '5', dnd: '' },
  { port: 'SIHANOUKVILLE', dem: '10', det: '5', dnd: '' },
  { port: 'BANGKOK', dem: '10', det: '5', dnd: '' },
  { port: 'PHNOM PENH', dem: '14', det: '7', dnd: '' },
  { port: 'DANANG', dem: '14', det: '7', dnd: '' },
  { port: 'HAIPHONG', dem: '14', det: '7', dnd: '' },
  { port: 'HOCHIMINH', dem: '14', det: '7', dnd: '' },
  { port: 'COLOMBO', dem: '', det: '14', dnd: '' },
  { port: 'YANGON', dem: '', det: '14', dnd: '' },
  { port: 'BUSAN', dem: '14', det: '14', dnd: '' },
  { port: 'INCHON', dem: '14', det: '14', dnd: '' },
  { port: 'TOKYO', dem: '14', det: '14', dnd: '' },
  { port: 'MANILA', dem: '14', det: '7', dnd: '' },
  { port: 'CALCUTTA', dem: '', det: '14', dnd: '' },
  { port: 'COCHIN', dem: '', det: '14', dnd: '' },
  { port: 'NHAVA SHEVA', dem: '', det: '14', dnd: '' },
  { port: 'CHENNAI', dem: '', det: '14', dnd: '' },
  { port: 'VISAKHAPATNAM', dem: '', det: '14', dnd: '' },
  { port: 'MUNDRA', dem: '', det: '14', dnd: '' },
  { port: 'SINGAPORE', dem: '3', det: '3', dnd: '' },
  { port: 'MOMBASA', dem: '', det: '14', dnd: '' },
  { port: 'KARACHI', dem: '', det: '14', dnd: '' },
  { port: 'SIBU', dem: '', det: '', dnd: '14' },
  { port: 'JAKARTA', dem: '', det: '14', dnd: '' },
  { port: 'SEMARANG', dem: '', det: '14', dnd: '' },
  { port: 'SURABAYA', dem: '', det: '14', dnd: '' },
  { port: 'TAWAU', dem: '', det: '14', dnd: '' },
  { port: 'CHITTAGONG', dem: '', det: '', dnd: '14' }
];

function getDemDetByPort(portName) {
  if (!portName) return null;

  const searchName = portName.trim().toUpperCase();

  const exactMatch = DEM_DET_TABLE.find(item => item.port === searchName);
  if (exactMatch) return exactMatch;

  const partialMatch = DEM_DET_TABLE.find(item =>
    item.port.includes(searchName) || searchName.includes(item.port)
  );

  return partialMatch || null;
}

function findPortByText(portName) {
  if (!portName || !portMapping) return null;

  const searchName = portName.trim().toUpperCase();

  // Tìm kiếm trong tất cả các quốc gia và ports
  for (const nationCode in portMapping) {
    const nation = portMapping[nationCode];
    if (nation && nation.ports) {
      for (const port of nation.ports) {
        // Tìm kiếm chính xác
        if (port.text && port.text.toUpperCase() === searchName) {
          return {
            id: port.id,
            nation: port.nation
          };
        }
        // Tìm kiếm một phần (contains)
        if (port.text && (
          port.text.toUpperCase().includes(searchName) ||
          searchName.includes(port.text.toUpperCase())
        )) {
          return {
            id: port.id,
            nation: port.nation
          };
        }
      }
    }
  }

  return null;
}

async function getCaptchacode(base64img) {
  try {
    const formData = new FormData();
    formData.append('user', 'nfwyst');
    formData.append('pass', 'daisikia');
    formData.append('softid', '898124');
    formData.append('codetype', '1005');
    formData.append('file_base64', base64img);
    const response = await axios.post('https://upload.chaojiying.net/Upload/Processing.php', formData);
    return response.data.pic_str;
  } catch (error) {
    console.error('Error in getCaptchacode:', error);
    return null;
  }
}

async function uploadFile(files, bookingWindow) {
  try {
    const fileArray = [];
    console.log('files:', files);
    for (let i = 0; i < files.length; i++) {
      const url = files[i].link;
      const fileName = files[i].name;
      console.log(`Downloading file ${i + 1}/${files.length}: ${fileName}`);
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
    await bookingWindow.webContents.executeJavaScript(`
      (() => {
        const input = document.getElementById('dgfile_0');
        if (!input) {
          console.error('File input not found');
          return;
        }
    
        const fileArray = ${JSON.stringify(fileArray)};
        const dt = new DataTransfer();
    
        for (const file of fileArray) {
          const binary = atob(file.base64);
          const bytes = new Uint8Array(binary.length);
    
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
    
          const blob = new Blob([bytes], {
            type: file.type || 'application/octet-stream'
          });
    
          const f = new File([blob], file.name, {
            type: blob.type,
            lastModified: Date.now()
          });
    
          dt.items.add(f);
        }
    
        input.files = dt.files;
    
        // trigger event để web nhận file
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
    
        console.log('Injected files:', input.files.length);
      })();
    `);
    console.log(`Successfully uploaded ${fileArray.length} files:`, fileArray.map(f => f.name));
  } catch (error) {
    console.error('Error downloading files from URLs:', error);
  }
}

async function bookingOrder(ebNo) {
  const orders = await getOrderIAL(ebNo);
  const order = Array.isArray(orders) && orders.length > 0 ? orders[0] : orders;
  console.log('order:', JSON.stringify(order, null, 2));
  const demdet = getDemDetByPort(order.endPort);
  if (!demdet) {
    const errorMsg = `Not found demdet for: ${order.endPort}`;
    console.error(errorMsg);
    dialog.showErrorBox('Error', errorMsg);
    return;
  }

  // fix port not match
  if (order.endPort === 'HOCHIMINH') {
    order.endPort = order.endPortPier;
  }
  if (order.endPort === 'CHITTAGONG') {
    order.endPort = 'CHATTOGRAM';
  }
  if (order.endPort === 'PORT KELANG') {
    order.endPort = `${order.endPort.trim()} ${order.endPortPier}`.trim();
  }
  if (order.endPort === 'PHNOM PENH') {
    order.endPort = 'PHNOMPENH';
  }
  if (order.endPort === 'DANANG') {
    order.endPort = 'DA NANG';
  }
  if (order.endPort === 'INCHON') {
    order.endPort = 'INCHEON';
  }
  if (order.endPort === 'KARACHI') {
    order.endPort = `${order.endPort.trim()} (${order.endPortPier})`.trim();
  }

  // Tìm port từ endPort của order ngay sau khi lấy order
  const portInfo = findPortByText(order.endPort);
  if (!portInfo) {
    const errorMsg = `Not found port: ${order.endPort}`;
    console.error(errorMsg);
    dialog.showErrorBox('Error', errorMsg);
    return;
  }
  console.log('order.containerInfo.containers:', order.containerInfo.containers);
  if (order.containerInfo.containers.some(container => container.containerType === 'FR')) {
    const errorMsg = `Order ${ebNo} not support FR container`;
    console.error(errorMsg);
    dialog.showErrorBox('Error', errorMsg);
    return;
  }
  console.log(`Found port: ${order.endPort} -> ${portInfo.nation}/${portInfo.id}`);

  try {
    const bookingWindow = new BrowserWindow({
      width: 1200,
      height: 800,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        // session: session.fromPartition('incognito') 
      },
      x: 0,
      y: 0
    });
    bookingWindow.loadURL('https://ebooking.interasia.cc/Login?ReturnUrl=%2fHome%2fIndex');

    await bookingWindow.webContents.on('did-finish-load', async () => {
      console.log('did-finish-load');
      const currentURL = bookingWindow.webContents.getURL();
      console.log('url:', currentURL);
      if (currentURL.includes('Login')) {
        const base64 = await bookingWindow.webContents.executeJavaScript(`
                (async function () {
                  const img = document.getElementById('imgCaptcha');
                  if (!img.complete) {
                    await new Promise(resolve => img.onload = resolve);
                  }
                  const canvas = document.createElement("canvas");
                  canvas.width = img.naturalWidth;
                  canvas.height = img.naturalHeight;
                  const ctx = canvas.getContext("2d");
                  ctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight);
                  return canvas.toDataURL("image/png").split(",")[1];
                })()
              `);
        const captchaCode = await getCaptchacode(base64);
        await bookingWindow.webContents.executeJavaScript(`
                  document.getElementById('CusomerId').value = '185741';
                  document.getElementById('Account').value = 'FANYUAN2002';
                  document.getElementById('Password').value = 'Fy12341234567@@!';
                  document.getElementById('Captcha').value = '${captchaCode}';
              `);
        await new Promise(resolve => setTimeout(resolve, 1000));
        await bookingWindow.webContents.executeJavaScript(`
                document.getElementById('loginBtn').click();
              `);
      }

      if (currentURL.includes('https://ebooking.interasia.cc/Home/Index')) {
        // Sử dụng portInfo đã tìm được ở đầu hàm
        const sailingScheduleURL = `https://ebooking.interasia.cc/Booking/SailingSchedule?plr_nation=CN&plr=CNSHA&pod_nation=${portInfo.nation}&pod=${portInfo.id}`;
        await bookingWindow.loadURL(sailingScheduleURL);
      }
      if (currentURL.includes('https://ebooking.interasia.cc/Booking/SailingSchedule')) {
        console.log('SailingSchedule');
        await new Promise(resolve => setTimeout(resolve, 1000));
        const found = await bookingWindow.webContents.executeJavaScript(`
            (function() {
              const vessel = ${JSON.stringify(order.vessel)};
              const voyage = ${JSON.stringify(order.voyage)};
              let element = document.querySelector(\`a[data-vsl="\${vessel}"][data-voy="\${voyage}"]\`);
              console.log('element:', element);
              if (element) {
                element.click();
                return true;
              }
              // Nếu không tìm thấy, thử click nút next và tìm lại
              const nextButton = document.querySelector('span.btn-next.jq-btn-next');
              if (nextButton) {
                console.log('Element not found, clicking next button...');
                nextButton.click();
                return false; // Cần tìm lại sau khi click
              } else {
                console.error('Element not found and next button also not found');
                return false;
              }
            })();
          `);

        if (!found) {
          await new Promise(resolve => setTimeout(resolve, 1000)); // Đợi trang load
          const foundAfterRetry = await bookingWindow.webContents.executeJavaScript(`
            (function() {
              const vessel = ${JSON.stringify(order.vessel)};
              const voyage = ${JSON.stringify(order.voyage)};
              const element = document.querySelector(\`a[data-vsl="\${vessel}"][data-voy="\${voyage}"]\`);
              console.log('Retry - element:', element);
              if (element) {
                element.click();
                return true;
              } else {
                console.error('Error: Cannot find element with vessel=' + vessel + ' and voyage=' + voyage + ' after retry');
                return false;
              }
            })();
          `);

          if (!foundAfterRetry) {
            console.error(`Error: Cannot find sailing schedule element for vessel="${order.vessel}" and voyage="${order.voyage}"`);
          }
        }
        await new Promise(resolve => setTimeout(resolve, 1000));
        await bookingWindow.webContents.executeJavaScript(`
            const buttons = Array.from(document.querySelectorAll('button.swal2-confirm.swal2-styled'));
            const target = buttons.find(b => b.textContent.trim() === 'Confirm');
            target?.click();
          `)
      }
      console.log('currentURL:', currentURL.includes('https://ebooking.interasia.cc/Booking/SailingSchedule'));
      if (currentURL.includes('Booking/SO') && !currentURL.includes('Booking/SO/Edit') && !currentURL.includes('Booking/SO/Confirm')) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        if (order.type === true) {
          console.log("1111111")
          await bookingWindow.webContents.executeJavaScript(`
            document.querySelector('input[name="Shipper"]').value = "${order.mblfyeb.shipperTitle.replace(/\\n/g, ' ').replace(/\r?\n/g, ' ').trim()}";
            document.querySelector('input[name="Shipper"]').dispatchEvent(new Event('change'));
            document.querySelector('input[name="Consignee"]').value = "${order.mblfyeb.consigneeTitle.replace(/\\n/g, ' ').replace(/\r?\n/g, ' ').trim()}";
            document.querySelector('input[name="Consignee"]').dispatchEvent(new Event('change'));
            document.querySelector('select[name="PaidTerm"]').value = "P";
            document.querySelector('select[name="PaidTerm"]').dispatchEvent(new Event('change'));
          `)
        } else {
          console.log("222222")
          await bookingWindow.webContents.executeJavaScript(`
            document.querySelector('input[name="Shipper"]').value = "${order.shipName.replace(/\\n/g, ' ').replace(/\r?\n/g, ' ').trim()}";
            document.querySelector('input[name="Shipper"]').dispatchEvent(new Event('change'));
            document.querySelector('input[name="Consignee"]').value = "${order.consigneeName.replace(/\\n/g, ' ').replace(/\r?\n/g, ' ').trim()}";
            document.querySelector('input[name="Consignee"]').dispatchEvent(new Event('change'));
            document.querySelector('select[name="PaidTerm"]').value = "P";
            document.querySelector('select[name="PaidTerm"]').dispatchEvent(new Event('change'));
          `)
        }
        await bookingWindow.webContents.executeJavaScript(`
            (function() {
              const demInput = document.querySelector('input[name="CMSO_DEM_FREE_DAY"]');
              const detInput = document.querySelector('input[name="CMSO_DET_FREE_DAY"]');
              const mixInput = document.querySelector('input[name="CMSO_MIX_FREE_DAY"]');
              
              if (demInput && detInput) {
                const dem = '${demdet.dem || ''}';
                const det = '${demdet.det || ''}';
                const dnd = '${demdet.dnd || ''}';
                
                if (dem && det) {
                  demInput.value = dem;
                  detInput.value = det;
                } else if (dnd) {
                  demInput.value = dnd;
                  detInput.value = dnd;
                }
              }
              
              if (mixInput) {
                const dnd = '${demdet.dnd || ''}';
                const det = '${demdet.det || ''}';
                
                if (dnd) {
                  mixInput.value = dnd;
                } else if (det) {
                  mixInput.value = det;
                }
              }
            })();
          `)

        await bookingWindow.webContents.executeJavaScript(`
            [...document.querySelectorAll('a.model-btn.blue')]
              .find(a => a.textContent.trim() === "Create container")
              ?.click();
          `)
        await new Promise(resolve => setTimeout(resolve, 1000));
        for (let i = 0; i < order.containerInfo.containers.length; i++) {
          const container = order.containerInfo.containers[i];
          //select type
          const containerType = container.containerType === 'GP' || container.containerType === 'HQ' ? 'SD' : container.containerType;
          await bookingWindow.webContents.executeJavaScript(`
            document.querySelector('select[name="CI[${i}].CtnrType"]').value = '${containerType}';
            document.querySelector('select[name="CI[${i}].CtnrType"]').dispatchEvent(new Event('change'));
          `)
          //select size
          await bookingWindow.webContents.executeJavaScript(`
            document.querySelector('select[name="CI[${i}].CtnrSize"]').value = '${container.conSize}';
            document.querySelector('select[name="CI[${i}].CtnrSize"]').dispatchEvent(new Event('change'));
          `)
          //select height
          if (container.conSize === '40' && containerType !== 'FO' && containerType !== 'GP') {
            await bookingWindow.webContents.executeJavaScript(`
              document.querySelector('select[name="CI[${i}].CtnrHeight"]').value = '96';
              document.querySelector('select[name="CI[${i}].CtnrHeight"]').dispatchEvent(new Event('change'));
            `)
          }
          // select quantity
          await bookingWindow.webContents.executeJavaScript(`
            (() => {
              console.log('container.quantity:', ${JSON.stringify(container.quantity)});
              
              const volumeValue = ${JSON.stringify(container.quantity)};
              const volumeInput = document.querySelector('input[name="CI[${i}].CtnrVolume"]');
          
              if (volumeInput) {
                volumeInput.value = volumeValue;
                volumeInput.dispatchEvent(new Event('input', { bubbles: true }));
                volumeInput.dispatchEvent(new Event('change', { bubbles: true }));
              } else {
                console.error('CtnrVolume input not found for index ${i}');
              }
            })();
          `);
          //select self container
          if (container.selfCon === true) {
            await bookingWindow.webContents.executeJavaScript(`
              document.querySelector('select[name="CI[${i}].CtnrOwner"]').value = 'S';
              document.querySelector('select[name="CI[${i}].CtnrOwner"]').dispatchEvent(new Event('change'));
            `)
          }
          // CY- CY
          await new Promise(resolve => setTimeout(resolve, 1000));
          await bookingWindow.webContents.executeJavaScript(`
            document.querySelector('select[name="CI[${i}].PolTerm"]').value = '${order.origin}';
            document.querySelector('select[name="CI[${i}].PolTerm"]').dispatchEvent(new Event('change'));
          `)
          await bookingWindow.webContents.executeJavaScript(`
            document.querySelector('select[name="CI[${i}].PodTerm"]').value = '${order.destination}';
            document.querySelector('select[name="CI[${i}].PodTerm"]').dispatchEvent(new Event('change'));
          `)
          await bookingWindow.webContents.executeJavaScript(`
            (() => {
              console.log('order.name:', ${JSON.stringify(order.name)});
          
              let processedName = ${JSON.stringify(order.name)};
          
              if (processedName && processedName.length > 100) {
                const first100 = processedName.substring(0, 100);
                const lastNewlineIndex = first100.lastIndexOf('\\n');
                processedName =
                  lastNewlineIndex !== -1
                    ? processedName.substring(0, lastNewlineIndex)
                    : first100;
              }
          
              const commodityValue = processedName
                ? processedName.replace(/\\n/g, ' ').trim()
                : '';
          
              const commodityInput = document.querySelector(
                'input[name="CI[${i}].Commodity"]'
              );
          
              if (commodityInput) {
                commodityInput.value = commodityValue;
                commodityInput.dispatchEvent(new Event('input', { bubbles: true }));
                commodityInput.dispatchEvent(new Event('change', { bubbles: true }));
              } else {
                console.error('Commodity input not found for index ${i}');
              }
            })();
          `);
          // input gross weight
          await bookingWindow.webContents.executeJavaScript(`
            (() => {
              console.log('order.grossWeight:', ${JSON.stringify(order.grossWeight)});
          
              const grossWeightValue = ${JSON.stringify(order.grossWeight)};
              const grossWeightInput = document.querySelector(
                'input[name="CI[${i}].GrossWeight"]'
              );
          
              if (grossWeightInput && grossWeightValue != null) {
                grossWeightInput.value = grossWeightValue;
                grossWeightInput.dispatchEvent(new Event('input', { bubbles: true }));
                grossWeightInput.dispatchEvent(new Event('change', { bubbles: true }));
              } else {
                console.error('GrossWeight input not found for index ${i}');
              }
            })();
          `);
          // input HS Code
          await bookingWindow.webContents.executeJavaScript(`
            (() => {
              console.log('order.hscode:', ${JSON.stringify(order.hscode)});
          
              const hscodeValue = ${JSON.stringify(order.hscode)};
              const hscodeInput = document.querySelector(
                'input[name="CI[${i}].HsCode"]'
              );
          
              if (hscodeInput && hscodeValue !== undefined && hscodeValue !== '') {
                hscodeInput.value = hscodeValue;
                hscodeInput.dispatchEvent(new Event('input', { bubbles: true }));
                hscodeInput.dispatchEvent(new Event('change', { bubbles: true }));
              } else {
                console.warn('HsCode skipped or input not found for index ${i}');
              }
            })();
          `);

          // input description
          await bookingWindow.webContents.executeJavaScript(`
            document.querySelector('textarea[name="CI[${i}].Remark"]').value = '${order.description.replace(/\\n/g, ' ').trim()}';
            document.querySelector('textarea[name="CI[${i}].Remark"]').dispatchEvent(new Event('input', { bubbles: true }));
            document.querySelector('textarea[name="CI[${i}].Remark"]').dispatchEvent(new Event('change', { bubbles: true }));
          `)
          // input isDG
          // order.cargoType = 2;
          if (order.cargoType === 2) {
            await bookingWindow.webContents.executeJavaScript(`
              document.querySelector('select[name="CI[${i}].IsDG"]').value = 'Y';
              document.querySelector('select[name="CI[${i}].IsDG"]').dispatchEvent(new Event('change'));
            `)
            await new Promise(resolve => setTimeout(resolve, 1000));
            const files = await getFilesIAL(order)
            await uploadFile(files, bookingWindow);
          } else {
            await bookingWindow.webContents.executeJavaScript(`
              document.querySelector('select[name="CI[${i}].IsDG"]').value = 'N';
              document.querySelector('select[name="CI[${i}].IsDG"]').dispatchEvent(new Event('change'));
            `)
            await new Promise(resolve => setTimeout(resolve, 1000));
            await bookingWindow.webContents.executeJavaScript(`
              document.querySelector('select[name="CI[${i}].CommodityFile"]').value = 'N';
              document.querySelector('select[name="CI[${i}].CommodityFile"]').dispatchEvent(new Event('change'));
            `)
          }

          await bookingWindow.webContents.executeJavaScript(`
            document.querySelector('select[name="CI[${i}].FlexiBag"]').value = 'N';
            document.querySelector('select[name="CI[${i}].FlexiBag"]').dispatchEvent(new Event('change'));
          `)
          if (i < order.containerInfo.containers.length - 1) {
            await bookingWindow.webContents.executeJavaScript(`
              [...document.querySelectorAll('a.model-btn.blue')]
              .find(a => a.textContent.trim() === "Create container")
              ?.click();
            `)
          }
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
        await new Promise(resolve => setTimeout(resolve, 1000));
        await bookingWindow.webContents.executeJavaScript(`
          document.getElementById('next_button').click();
        `)
      }
      if (currentURL.includes('Booking/SO/Confirm')) {
        await bookingWindow.webContents.executeJavaScript(`
          document
            .querySelectorAll('input[type="checkbox"]')
            .forEach(cb => {
              if (!cb.checked) cb.click();
            });
        `)
        await new Promise(resolve => setTimeout(resolve, 500));
        await bookingWindow.webContents.executeJavaScript(`
          document.getElementById('Confirm').click();
        `)
      }
    });
  } catch (error) {
    console.error('Error when booking order:', error);
    throw error;
  }
  // return bookingWindow;
}

module.exports = {
  bookingOrder
};