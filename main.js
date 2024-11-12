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
  { type: 'click', x: 792, y: 406 }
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
    // Set timeout
    const timeout = setTimeout(() => {
      reject(new Error('Navigation timeout'));
    }, 30000);

    // Wait for the page to load
    webWindow.webContents.once('did-finish-load', () => {
      clearTimeout(timeout);
      setTimeout(resolve, 2000);
    });

    // Catch error
    webWindow.webContents.once('did-fail-load', (event, errorCode, errorDescription) => {
      clearTimeout(timeout);
      reject(new Error(`Navigation failed: ${errorDescription}`));
    });

    // Navigate to the url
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
  
  // Global configuration settings
  const CONFIG = {
    delayBetweenArrays: 5000,
    actionDelay: 2000
  };

  // Initialize date information from form data
  const [year, month, day] = formData.date.split('-').map(Number);
  const coordinates = {
    date: getDateCoordinates(day, month, year),
    year: yearindex[year - 2024],
    month: monthindex[month - 1]
  };

  // Initialize date selection actions
  const selectDate = [
    { type: 'click', x: 497, y: 325 },
    { type: 'click', x: 510, y: 368 },
    { type: 'click', x: coordinates.year.x, y: coordinates.year.y + 40 },
    { type: 'click', x: coordinates.month.x, y: coordinates.month.y + 40 },
    { type: 'click', x: coordinates.date.x, y: coordinates.date.y + 40 },
    { type: 'click', x: 457, y: 465 }
  ];

  try {
    // Perform login sequence
    for (const action of loginActions) {
      if (shouldStopReplay) break;
      await executeAction(action, CONFIG.actionDelay);
    }
    await new Promise(resolve => setTimeout(resolve, CONFIG.delayBetweenArrays));

    // Process each destination location
    for (const destination of formData.toLocations) {
      // Navigate to booking page
      await navigateAndWait('https://www.maersk.com/book/');
      
      // Check for popup and determine vertical offset
      const isIssue = await checkShowPopUp(5000, 'ffd029', 326, 45);
      const yOffset = isIssue ? 20 : -20;

      // Create location input actions with appropriate offset
      const typeLocationActions = [
        { type: 'click', x: 583, y: 566 + yOffset },
        { type: 'text', content: formData.fromLocation },
        { type: 'enter' },
        { type: 'click', x: 826, y: 577 + yOffset },
        { type: 'text', content: destination },
        { type: 'enter' }
      ];

      // Execute location input sequence
      await new Promise(resolve => setTimeout(resolve, CONFIG.delayBetweenArrays));
      for (const action of typeLocationActions) {
        if (shouldStopReplay) break;
        await executeAction(action, CONFIG.actionDelay);
      }

      // Handle booking actions based on popup state
      const isShowPopUp = await checkShowPopUp(5000, 'd3ecf9', 808, 886 + yOffset);
      const bookingActions = isShowPopUp ? dynamicBookingActions2 : dynamicBookingActions1;
      
      // Adjust booking actions Y coordinates if needed
      const adjustedBookingActions = !isIssue ? 
        adjustActionsY(bookingActions, isShowPopUp ? -50 : -40) : 
        bookingActions;

      // Execute booking action sequence
      for (const action of adjustedBookingActions) {
        if (shouldStopReplay) break;
        await executeAction(action, CONFIG.actionDelay);
      }

      // Execute date selection sequence
      for (const action of selectDate) {
        if (shouldStopReplay) break;
        await executeAction(action, CONFIG.actionDelay);
      }

      // Wait for sailing data to load and collect it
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
      
        // Store collected data for current destination
        allSailingData.push({
          fromLocation: formData.fromLocation,
          toLocation: destination,
          sailings: sailingData
        });
    }

    // Save all collected data if no stop command was issued
    if (!shouldStopReplay) {
      await priceMSKAPI(allSailingData);
    }

  } finally {
    // Reset replay flags regardless of success or failure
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

// Execute each action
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



