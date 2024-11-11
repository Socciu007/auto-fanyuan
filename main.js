// Modules to control application life and create native browser window
const { app, BrowserWindow, ipcMain, clipboard, globalShortcut, screen } = require('electron')
const path = require('node:path')
const robot = require('robotjs');
const { fork } = require('child_process');
const { type } = require('node:os');
const fetch = require('node-fetch');
const fs = require('fs');
const axios = require('axios');
let robotProcess = null;  // 存储子进程的引用

//year index
let yearindex = [
  {x: 420, y: 420 },
  {x: 520, y: 420 },
  {x: 420, y: 440 },
  {x: 520, y: 440 },
];
//month index
let monthindex = [
  {x: 400, y: 365 },
  {x: 485, y: 365 },
  {x: 575, y: 365 },
  {x: 399, y: 391 },
  {x: 485, y: 388 },
  {x: 572, y: 390 },
  {x: 403, y: 415 },
  {x: 486, y: 415 },
  {x: 574, y: 417 },
  {x: 396, y: 439 },
  {x: 485, y: 442 },
  {x: 568, y: 442 }
];
//date index
let dateindex = [
  { type: 'click', x: 370, y: 400 },
  { type: 'click', x: 410, y: 400 },
  { type: 'click', x: 450, y: 400 },
  { type: 'click', x: 485, y: 400 },
  { type: 'click', x: 520, y: 400 },
  { type: 'click', x: 560, y: 400 },
  { type: 'click', x: 600, y: 400 },

  { type: 'click', x: 370, y: 435 },
  { type: 'click', x: 410, y: 435 },
  { type: 'click', x: 450, y: 435 },
  { type: 'click', x: 485, y: 435 },
  { type: 'click', x: 520, y: 435 },
  { type: 'click', x: 560, y: 435 },
  { type: 'click', x: 600, y: 435 },

  { type: 'click', x: 370, y: 470 },
  { type: 'click', x: 410, y: 470 },
  { type: 'click', x: 450, y: 470 },
  { type: 'click', x: 485, y: 470 },
  { type: 'click', x: 520, y: 470 },
  { type: 'click', x: 560, y: 470 },
  { type: 'click', x: 600, y: 470 },

  { type: 'click', x: 370, y: 505 },
  { type: 'click', x: 410, y: 505 },
  { type: 'click', x: 450, y: 505 },
  { type: 'click', x: 485, y: 505 },
  { type: 'click', x: 520, y: 505 },
  { type: 'click', x: 560, y: 505 },
  { type: 'click', x: 600, y: 505 },

  { type: 'click', x: 370, y: 540 },
  { type: 'click', x: 410, y: 540 },
  { type: 'click', x: 450, y: 540 },
  { type: 'click', x: 485, y: 540 },
  { type: 'click', x: 520, y: 540 },
  { type: 'click', x: 560, y: 540 },
  { type: 'click', x: 600, y: 540 },

  { type: 'click', x: 370, y: 575 },
  { type: 'click', x: 410, y: 575 },
  { type: 'click', x: 450, y: 575 },
  { type: 'click', x: 485, y: 575 },
  { type: 'click', x: 520, y: 575 },
  { type: 'click', x: 560, y: 575 },
  { type: 'click', x: 600, y: 575 },
];
let gotoBookingAction = [
  { type: 'click', x: 92, y: 93 },
  { type: 'click', x: 591, y: 87 },
  { type: 'click', x: 740, y: 430 }
];
let loginActions = [
  { type: 'click', x: 743, y: 229 },
  { type: 'text', content: "chenyujia" },
  { type: 'click', x: 765, y: 297 },
  { type: 'text', content: "ShFy2024*" },
  { type: 'click', x: 691, y: 377 },
  
];




let isReplaying = false;
let shouldStopReplay = false;
let price = '';
let webWindow;
let mainWindow;


function createWindow() {
  console.log('app start', process.versions);
  //MSK window
  webWindow = new BrowserWindow({
    width: 800,
    height: 600, // Đặt cửa sổ ở chế độ toàn màn hình
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    },
    fullscreen: true
  });
  webWindow.maximize();
  webWindow.loadURL('https://accounts.maersk.com/ocean-maeu/auth/login');
  // Create the browser window.
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,  // 推荐启用上下文隔离
      nodeIntegration: false   // 禁用节点集成
    }
  })

  // and load the index.html of the app.
  mainWindow.loadFile('index.html')

  // Open the DevTools.
  // mainWindow.webContents.openDevTools()
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  createWindow()

  globalShortcut.register('CommandOrControl+Shift+E', () => {
    if (isReplaying) {
      shouldStopReplay = true;
      console.log('stop replay');
    }
  });

  globalShortcut.register('CommandOrControl+Shift+X', () => {
    const mousePos = robot.getMousePos();
    console.log('Mouse position:', mousePos);
    // Gửi vị trí đến renderer process để hiển thị nếu cần
    BrowserWindow.getAllWindows().forEach(window => {
      window.webContents.send('mouse-position', mousePos);
    });
  });

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })

});

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit()
})

function getDateCoordinates(day, month, year) {

  // Create a Date object for the first day of the month
  const firstDayOfMonth = new Date(year, month - 1, 1);
  
  // Determine the day of the week for the first day of the month (0: Sunday, 1: Monday, ..., 6: Saturday)
  const startDayOfWeek = (firstDayOfMonth.getDay() + 6) % 7; // Adjust to make Monday 0 and Sunday 6

  // Determine the position in the 7x6 grid (row and column)
  const positionInGrid = startDayOfWeek + (day - 1);
  let row = Math.floor(positionInGrid / 7);
  const column = positionInGrid % 7;
  
  // Increment row by 1 if startDayOfWeek is 0 (Sunday)
  if (startDayOfWeek === 0) {
      row += 1;
  }

  // Determine the index in the `dateindex` array
  const index = row * 7 + column;
  const coordinates = dateindex[index];
  
  // Return coordinates if they exist; otherwise, return null
  return coordinates ? { x: coordinates.x, y: coordinates.y } : null;
}


//check show pop up
async function checkShowPopUp(timeout, expectedButtonColor, x, y) {
  const startTime = Date.now();
  const checkInterval = 500; 
  console.log('Start check pop up');
  while (Date.now() - startTime < timeout) {
    if (shouldStopReplay) break;
    const color = robot.getPixelColor(x,y);
    if (color === expectedButtonColor) {
      console.log('found pop up!');
      await new Promise(resolve => setTimeout(resolve, 2000));
      return true;
    }
    await new Promise(resolve => setTimeout(resolve, checkInterval));
  }
  console.log('Not found pop up');
  return false;
}

async function navigateAndWait(url) {
  return new Promise((resolve, reject) => {
    // Đặt timeout 30 giây
    const timeout = setTimeout(() => {
      reject(new Error('Navigation timeout'));
    }, 30000);

    // Lắng nghe sự kiện load xong
    webWindow.webContents.once('did-finish-load', () => {
      clearTimeout(timeout);
      // Đợi thêm 2 giây để đảm bảo JS được thực thi
      setTimeout(resolve, 2000);
    });

    // Lắng nghe sự kiện lỗi
    webWindow.webContents.once('did-fail-load', (event, errorCode, errorDescription) => {
      clearTimeout(timeout);
      reject(new Error(`Navigation failed: ${errorDescription}`));
    });

    // Thực hiện navigate
    webWindow.loadURL(url).catch(error => {
      clearTimeout(timeout);
      reject(error);
    });
  });
}

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
ipcMain.handle('minimize-window', () => {
  if (mainWindow) {
    mainWindow.minimize();
  }
});

ipcMain.handle('fetch-port-suggestions', async (event, query) => {
  try {
    const encodedQuery = encodeURIComponent(query).replace(/%20/g, '+');
    
    const response = await fetch(
      `https://api.maersk.com/synergy/reference-data/geography/locations?cityName=${encodedQuery}&pageSize=30&sort=cityName&type=city`,
      {
        headers: {
          'accept': 'application/json',
          'consumer-key': 'Q09VmiYvj4ifBOa72Z0ekxkq9tLZCVYI',
          'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36'
        }
      }
    );
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error fetching suggestions:', error);
    return [];
  }
});
function adjustActionsY(actions, offset) {
  return actions.map(action => {
    if (action.type === 'click') {
      return { ...action, y: action.y + offset };
    }
    return action;
  });
}

ipcMain.handle('play-all-actions', async (event, formData) => {
  let allSailingData = [];
  isReplaying = true;
  shouldStopReplay = false;
  const delayBetweenArrays = 5000;
  const actionDelay = 2000;
  const [year, month, day] = formData.date.split('-').map(Number);
  const dateCoords = getDateCoordinates(day, month, year);
  const yearCoords = yearindex[year - 2024];
  const monthCoords = monthindex[month - 1];
  
  const dynamicBookingActions1 = [
    { type: 'click', x: 382, y: 940 },  
    { type: 'text', content: formData.cargoType },
    { type: 'click', x: 420, y: 1025 },
    { type: 'click', x: 1910, y: 813 },
    { type: 'click', x: 410, y: 283 },
    { type: 'text', content: '20 Dry Standard'},
    { type: 'click', x: 453, y: 369 },
    { type: 'click', x: 935, y: 285 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 969, y: 500 },
    { type: 'click', x: 467, y: 622 },
    { type: 'text', content: '40 Dry Standard'},
    { type: 'click', x: 439, y: 710 },
    { type: 'click', x: 918, y: 623 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 948, y: 908 },
    { type: 'click', x: 456, y: 959 },
    { type: 'text', content: '40 Dry High'},
    { type: 'click', x: 463, y: 1041 },
    { type: 'click', x: 948, y: 960 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 1915, y: 955 },
    
    { type: 'click', x: 354, y: 421 },
    { type:'click', x: 1909, y: 1057},
    { type:'click', x: 497, y: 325},
    { type: 'click', x: 510, y: 365 },
    { type: 'click', x: yearCoords.x, y: yearCoords.y + 40},
    { type: 'click', x: monthCoords.x, y: monthCoords.y + 40},
    { type: 'click', x: dateCoords.x, y: dateCoords.y + 40},
    { type: 'click', x: 457, y: 465 }
  ];
  const dynamicBookingActions2 = [
    { type: 'click', x: 1913, y: 470 },
    { type: 'click', x: 515, y: 240 },
    { type: 'text', content: formData.cargoType },
    { type: 'click', x: 458, y: 312 },
    { type: 'click', x: 486, y: 496 },
    { type: 'text', content: '20 Dry Standard'},
    { type:'click', x: 492, y: 575},
    { type:'click', x: 930, y: 490},
    { type: 'text', content: formData.weight },
    { type:'click', x: 1032, y: 700},
    { type:'click', x: 443, y: 827},
    { type: 'text', content: '40 Dry Standard'},
    { type:'click', x: 481, y: 914},
    { type:'click', x: 926, y: 830},
    { type: 'text', content: formData.weight },
    { type:'click', x: 1909, y: 866},
    { type:'click', x: 1020, y: 186},
    { type:'click', x: 444, y: 247},
    { type: 'text', content: '40 Dry High'},
    { type:'click', x: 500, y: 330},
    { type:'click', x: 945, y: 246},
    { type: 'text', content: formData.weight },
    { type:'click', x: 353, y: 632},
    { type:'click', x: 1909, y: 1021},
    { type:'click', x: 532, y: 325},
    { type: 'click', x: 510, y: 368 },
    { type: 'click', x: yearCoords.x, y: yearCoords.y + 40},
    { type: 'click', x: monthCoords.x, y: monthCoords.y + 40},
    { type: 'click', x: dateCoords.x, y: dateCoords.y + 40},
    { type: 'click', x: 457, y: 465 }
  ];


  try {
    //await waitForChange();
    //loginActions
    for (const action of loginActions) {
      if (shouldStopReplay) break;
      await executeAction(action, actionDelay);
    }
    await new Promise(resolve => setTimeout(resolve, delayBetweenArrays));
    for (const destination of formData.toLocations){
    //  gotoBookingAction
    await navigateAndWait('https://www.maersk.com/book/');
    const isIssue = await checkShowPopUp(5000, 'ffd029', 326, 45);
    if (isIssue) {
      
    }
    const yOffset = isIssue ? 20 : 0;
    const typeLocationActions = adjustActionsY([
      { type: 'click', x: 583, y: 566 },
      { type: 'text', content: formData.fromLocation },
      { type: 'enter' },
      { type: 'click', x: 826, y: 577 },
      { type: 'text', content: destination },
      { type: 'enter' },
    ], yOffset);
    // for (const action of gotoBookingAction) {
    //   if (shouldStopReplay) break;
    //   await executeAction(action, 3000);
    // }
    
    await new Promise(resolve => setTimeout(resolve, delayBetweenArrays));
    //  typeLocationActions
    for (const action of typeLocationActions) {
      if (shouldStopReplay) break;
      await executeAction(action, actionDelay);
    }
    const isShowPopUp = await checkShowPopUp(5000, 'd3ecf9', 808, 886 + yOffset);
    if (isShowPopUp) {
      for (const action of dynamicBookingActions2) {
        if (shouldStopReplay) break;
        await executeAction(action, actionDelay);
      }
    } else {
      //const adjustedActions = adjustActionsY(dynamicBookingActions1, yOffset);
      for (const action of dynamicBookingActions1) {
        if (shouldStopReplay) break;
        await executeAction(action, actionDelay);
      }
    }
    await new Promise(resolve => setTimeout(resolve, 15000));
    const sailingData = await webWindow.webContents.executeJavaScript(`
      (async () => {
        try {
          const priceBreakdownElements = document.getElementsByClassName('price-breakdown mds-price-breakdown');
          Array.from(priceBreakdownElements).forEach(price => {
            price.click();
          });
          await new Promise(resolve => setTimeout(resolve, 5000));
          const articles = document.querySelectorAll('article.sailings__card');
          const mcTables = document.querySelectorAll('mc-c-table');
    
          return Array.from(articles).map((article, index) => {
            const articleData = {
              date: article.querySelector('h3.sailings__card__date time')?.innerText || 'N/A',
              departure: article.querySelector('.dl__item--departure dd time')?.innerText || 'N/A',
              arrival: article.querySelector('.dl__item--arrival dd time')?.innerText || 'N/A',
              gateInDeadline: article.querySelector('.dl__item--gate dd time')?.innerText || 'N/A',
              transitTime: article.querySelector('.dl__item--transit dd span')?.innerText || 'N/A',
              vesselVoyage: article.querySelector('.dl__item--vessel dd')?.innerText || 'N/A',
              rateType: article.querySelector('.rate-type')?.innerText || 'N/A',
              price: article.querySelector('div[data-test="sailing-price"] p')?.innerText || 'N/A',
              freetimeInfo: article.querySelector('p[data-test="isDnDFreetimePresent"]')?.innerText || 'N/A',
              extraDays: article.querySelector('mc-tag[data-test="extra-days"]')?.getAttribute('label') || 'N/A',
              bookingStatus: article.querySelector('.booking-status .status-label')?.innerText || 'N/A'
            };
    
            const mcTable = mcTables[index];
            const priceDetails = {
              freightCharges: [],
              originCharges: [],
              destinationCharges: []
            };
            if (mcTable && mcTable.shadowRoot) {
              const shadowRoot = mcTable.shadowRoot;
              const table = shadowRoot.querySelector('div.mds-table table');
              if (table) {
                let currentSection = 'freightCharges';
                Array.from(table.querySelectorAll('tbody tr')).forEach(row => {
                  const th = row.querySelector('th');
                  const div = row.querySelector('div.dark-subheader--chargesHeading');
                  const cells = row.querySelectorAll('td');
                  if (th) {
                    currentSection = 'freightCharges';
                  } else if (div) {
                    const sectionTitle = div.innerText.trim();
                    if (sectionTitle.includes('Origin charges')) {
                      currentSection = 'originCharges';
                    } else if (sectionTitle.includes('Destination charges')) {
                      currentSection = 'destinationCharges';
                    }
                  } else if (cells.length > 1) {
                    const rowData = {
                      chargeType: cells[0]?.innerText.trim() || 'N/A',
                      basis: cells[1]?.innerText.trim() || 'N/A',
                      quantity: cells[2]?.innerText.trim() || 'N/A',
                      currency: cells[3]?.innerText.trim() || 'N/A',
                      unitPrice: cells[4]?.innerText.trim() || 'N/A',
                      totalPrice: cells[5]?.innerText.trim() || 'N/A'
                    };
                    priceDetails[currentSection].push(rowData);
                  }
                });
              }
            }
            return {
              ...articleData,
              priceDetails: priceDetails
            };
          });
        } catch (error) {
          console.error('Error:', error);
          return [];
        }
      })();
    `);
    
      const enrichedData = {
        fromLocation: formData.fromLocation,
        toLocation: destination,
        sailings: sailingData
      };
      allSailingData.push(enrichedData);
    }
    if(!shouldStopReplay){
      await priceMSKAPI(allSailingData);
    }
    
  } finally {
    isReplaying = false;
    shouldStopReplay = false;
  }
});

async function priceMSKAPI(data){
  try {
    const response = await axios.post('http://192.168.1.178:8000/api/binapi/msk-prices', data);
    console.log('Data sent successfully:', response.data);
  } catch (error) {
    console.error('Lỗi khi lưu file:', error);
  }
}

// Hàm thực thi từng action
async function executeAction(action, delayTime) {
  robot.moveMouse(action.x, action.y);
  switch (action.type) {
    case 'click':
      robot.mouseClick();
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
      break;
    case 'enter':
      robot.keyTap('enter');
      break;
  }

  await new Promise(resolve => setTimeout(resolve, delayTime));
}


app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});



