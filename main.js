
const { app, BrowserWindow, ipcMain, clipboard, globalShortcut, screen, session } = require('electron')
const path = require('node:path')
const robot = require('robotjs');
const fetch = require('node-fetch');
const axios = require('axios');
const cron = require('node-cron');
let robotProcess = null;  // 存储子进程的引用

const moment = require('moment');
const { convertMSK } = require('./mskConverter');
const fs = require('fs');

//year index
let yearindex = [
  { x: 140, y: 425 },
  { x: 270, y: 425 },
  { x: 140, y: 450 },
  { x: 270, y: 450 },
];
//month index
let monthindex = [
  { x: 115, y: 370 },
  { x: 205, y: 370 },
  { x: 295, y: 370 },
  { x: 115, y: 400 },
  { x: 205, y: 400 },
  { x: 295, y: 400 },
  { x: 115, y: 425 },
  { x: 205, y: 425 },
  { x: 295, y: 425 },
  { x: 115, y: 450 },
  { x: 205, y: 450 },
  { x: 295, y: 450 }
];
//date index
let dateindex = [
  { type: 'click', x: 90, y: 410 },
  { type: 'click', x: 127, y: 410 },
  { type: 'click', x: 167, y: 410 },
  { type: 'click', x: 205, y: 410 },
  { type: 'click', x: 240, y: 410 },
  { type: 'click', x: 277, y: 410 },
  { type: 'click', x: 317, y: 410 },

  { type: 'click', x: 90, y: 445 },
  { type: 'click', x: 127, y: 445 },
  { type: 'click', x: 167, y: 445 },
  { type: 'click', x: 205, y: 445 },
  { type: 'click', x: 240, y: 445 },
  { type: 'click', x: 277, y: 445 },
  { type: 'click', x: 317, y: 445 },

  { type: 'click', x: 90, y: 480 },
  { type: 'click', x: 127, y: 480 },
  { type: 'click', x: 167, y: 480 },
  { type: 'click', x: 205, y: 480 },
  { type: 'click', x: 240, y: 480 },
  { type: 'click', x: 277, y: 480 },
  { type: 'click', x: 317, y: 480 },

  { type: 'click', x: 90, y: 515 },
  { type: 'click', x: 127, y: 515 },
  { type: 'click', x: 167, y: 515 },
  { type: 'click', x: 205, y: 515 },
  { type: 'click', x: 240, y: 515 },
  { type: 'click', x: 277, y: 515 },
  { type: 'click', x: 317, y: 515 },

  { type: 'click', x: 90, y: 545 },
  { type: 'click', x: 127, y: 545 },
  { type: 'click', x: 167, y: 545 },
  { type: 'click', x: 205, y: 545 },
  { type: 'click', x: 240, y: 545 },
  { type: 'click', x: 277, y: 545 },
  { type: 'click', x: 317, y: 545 },

  { type: 'click', x: 90, y: 581 },
  { type: 'click', x: 127, y: 581 },
  { type: 'click', x: 167, y: 581 },
  { type: 'click', x: 205, y: 581 },
  { type: 'click', x: 240, y: 581 },
  { type: 'click', x: 277, y: 581 },
  { type: 'click', x: 317, y: 581 },
];
let loginActions = [
  { type: 'click', x: 335, y: 261 },
  { type: 'text', content: "JANENGUYEN" },
  { type: 'click', x: 335, y: 325 },
  { type: 'text', content: "Fargo1618" },
  { type: 'click', x: 306, y: 409 },
];
let isReplaying = false;
let shouldStopReplay = false;
let webWindow;
let mainWindow;


function createWindow() {
  console.log('app start', process.versions);
  //MSK window
  webWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    x: 0,
    y: 0,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    },

  });

  //webWindow.loadURL('https://accounts.maersk.com/ocean-maeu-cn/auth/login');
  webWindow.loadURL('https://www.maersk.com.cn/book/')
  session.defaultSession.on('will-download', (event, item, webContents) => {
    console.log("Blocked a new window request.");
    event.preventDefault();
  });
  webWindow.webContents.setWindowOpenHandler(() => {
    console.log("Blocked a new window request.");
    return { action: 'deny' };
  });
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
// cron.schedule('0 9-18/2 * * *', () => {
//   mainWindow.webContents.send('auto-start');
// });
cron.schedule('0 9,11,13,15 * * *', () => {
  mainWindow.webContents.send('auto-start');
});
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

    try {
      const color = robot.getPixelColor(x, y);
      if (color === expectedButtonColor) {
        console.log('found pop up!');
        await new Promise(resolve => setTimeout(resolve, 2000));
        return true;
      }
    } catch (error) {
      console.log('Error checking pixel color:', error);
    }

    await new Promise(resolve => setTimeout(resolve, checkInterval));
  }

  console.log('Not found pop up');
  return false;
}

async function navigateAndWait(url, retryCount = 0) {
  return new Promise(async (resolve, reject) => {
    try {

      const handleNavigationFailure = async () => {
        if (retryCount < 1) {
          clearTimeout(timeout);
          console.log('Navigation timeout, attempting retry...');

          const currentURL = webWindow.webContents.getURL();
          if (currentURL === url) {
            console.log('Page already loaded successfully');
            resolve();
            return;
          }

          await new Promise(resolve => setTimeout(resolve, 2000));

          try {
            const result = await navigateAndWait(url, retryCount + 1);
            resolve(result);
          } catch (error) {
            reject(error);
          }
        } else {
          reject(new Error('Navigation failed after retry'));
        }
      };

      const timeout = setTimeout(() => {
        handleNavigationFailure();
      }, 30000);

      webWindow.webContents.once('did-finish-load', () => {
        clearTimeout(timeout);
        // Thêm delay ngắn để đảm bảo trang đã load hoàn toàn
        setTimeout(resolve, 2000);
      });

      webWindow.webContents.once('did-fail-load', async (event, errorCode, errorDescription) => {
        // Bỏ qua lỗi CSP từ Facebook
        if (errorCode === -501 && errorDescription.includes('ERR_BLOCKED_BY_CSP')) {
          return;
        }
        await handleNavigationFailure();
      });

      await webWindow.loadURL(url);

    } catch (error) {
      if (retryCount < 1) {
        await handleNavigationFailure();
      } else {
        reject(error);
      }
    }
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
          'consumer-key': 'uXe7bxTHLY0yY0e8jnS6kotShkLuAAqG',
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
  isReplaying = true;
  shouldStopReplay = false;
  const delayBetweenArrays = 5000;
  const actionDelay = 2000;
  const [year, month, day] = formData.date.split('-').map(Number);
  const dateCoords = getDateCoordinates(day, month, year);
  const yearCoords = yearindex[year - 2024];
  const monthCoords = monthindex[month - 1];

  let dynamicBookingActions5 = [
    { type: 'click', x: 155, y: 361 },
    { type: 'text', content: formData.cargoType },
    { type: 'click', x: 155, y: 425 },
    { type: 'click', x: 155, y: 619 },
    { type: 'text', content: '20 Dry Standard' },
    { type: 'click', x: 155, y: 704 },
    { type: 'click', x: 625, y: 642 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 1180, y: 648 },
    { type: 'click', x: 608, y: 224 },
    { type: 'click', x: 232, y: 314 },
    { type: 'text', content: '40 Dry Standard' },
    { type: 'click', x: 195, y: 402 },
    { type: 'click', x: 625, y: 337 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 584, y: 574 },
    { type: 'click', x: 193, y: 619 },
    { type: 'text', content: '40 Dry High' },
    { type: 'click', x: 200, y: 700 },
    { type: 'click', x: 619, y: 644 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 1185, y: 693 },
    { type: 'click', x: 72, y: 385 },
    { type: 'click', x: 1180, y: 740 },
    { type: 'click', x: 195, y: 143 },
    { type: 'click', x: 223, y: 185 },
    { type: 'click', x: yearCoords.x, y: yearCoords.y - 155 },
    { type: 'click', x: monthCoords.x, y: monthCoords.y - 155 },
    { type: 'click', x: dateCoords.x, y: dateCoords.y - 155 },
    { type: 'click', x: 186, y: 313 }
  ];
  let dynamicBookingActions6 = [
    { type: 'click', x: 155, y: 627 },
    { type: 'text', content: formData.cargoType },
    { type: 'click', x: 144, y: 683 },
    { type: 'click', x: 1180, y: 569 },
    { type: 'click', x: 144, y: 235 },
    { type: 'text', content: '20 Dry Standard' },
    { type: 'click', x: 179, y: 323 },
    { type: 'click', x: 625, y: 261 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 605, y: 487 },
    { type: 'click', x: 171, y: 573 },
    { type: 'text', content: '40 Dry Standard' },
    { type: 'click', x: 193, y: 661 },
    { type: 'click', x: 625, y: 230 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 1181, y: 760 },
    { type: 'click', x: 615, y: 191 },
    { type: 'click', x: 207, y: 234 },
    { type: 'text', content: '40 Dry High' },
    { type: 'click', x: 175, y: 318 },
    { type: 'click', x: 625, y: 257 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 71, y: 645 },
    { type: 'click', x: 1183, y: 760 },

    { type: 'click', x: 195, y: 399 },
    { type: 'click', x: 222, y: 442 },
    { type: 'click', x: yearCoords.x, y: yearCoords.y + 105 },
    { type: 'click', x: monthCoords.x, y: monthCoords.y + 105 },
    { type: 'click', x: dateCoords.x, y: dateCoords.y + 105 },
    { type: 'click', x: 140, y: 569 }
  ];
  let dynamicBookingActions7 = [
    { type: 'click', x: 107, y: 676 },
    { type: 'text', content: formData.cargoType },
    { type: 'click', x: 170, y: 764 },
    { type: 'click', x: 1181, y: 628 },
    { type: 'click', x: 193, y: 304 },
    { type: 'text', content: '20 Dry Standard' },
    { type: 'click', x: 216, y: 389 },
    { type: 'click', x: 472, y: 401 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 608, y: 613 },
    { type: 'click', x: 186, y: 737 },
    { type: 'text', content: '40 Dry Standard' },
    { type: 'click', x: 1184, y: 685 },
    { type: 'click', x: 218, y: 179 },
    { type: 'click', x: 456, y: 195 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 590, y: 476 },
    { type: 'click', x: 210, y: 533 },
    { type: 'text', content: '40 Dry High' },
    { type: 'click', x: 189, y: 612 },
    { type: 'click', x: 465, y: 634 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 1184, y: 690 },
    { type: 'click', x: 70, y: 374 },
    { type: 'click', x: 208, y: 775 },
    { type: 'click', x: 222, y: 470 },
    { type: 'click', x: yearCoords.x, y: yearCoords.y + 130 },
    { type: 'click', x: monthCoords.x, y: monthCoords.y + 130 },
    { type: 'click', x: dateCoords.x, y: dateCoords.y + 130 },
    { type: 'click', x: 1184, y: 752 },
    { type: 'click', x: 131, y: 298 }
  ];

  let dynamicBookingActions1 = [
    { type: 'click', x: 155, y: 340 },
    { type: 'text', content: formData.cargoType },
    { type: 'enter' },
    { type: 'click', x: 155, y: 590 },
    { type: 'text', content: '20 Dry Standard' },
    { type: 'enter' },
    //{ type: 'click', x: 470, y: 675 },
    { type: 'click', x: 634, y: 615 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 1180, y: 648 },
    //{ type: 'click', x: 608, y: 244 },
    { type: 'click', x: 613, y: 187 },
    { type: 'click', x: 140, y: 276 },
    { type: 'text', content: '40 Dry Standard' },
    { type: 'enter' },
    { type: 'click', x: 628, y: 300 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 595, y: 532 },
    { type: 'click', x: 206, y: 578 },
    { type: 'text', content: '40 Dry High' },
    { type: 'enter' },
    { type: 'click', x: 632, y: 601 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 1182, y: 675 },
    { type: 'click', x: 72, y: 346 },
    { type: 'click', x: 205, y: 746 },
    { type: 'click', x: 218, y: 439 },
    { type: 'click', x: yearCoords.x, y: yearCoords.y + 105 },
    { type: 'click', x: monthCoords.x, y: monthCoords.y + 105 },
    { type: 'click', x: dateCoords.x, y: dateCoords.y + 105 },
    { type: 'click', x: 1184, y: 752 },
    { type: 'click', x: 140, y: 270 }
  ];
  let dynamicBookingActions1_5 = [
    { type: 'click', x: 155, y: 562 },
    { type: 'text', content: formData.cargoType },
    { type: 'enter' },
    { type: 'click', x: 1180, y: 641 },
    { type: 'click', x: 192, y: 171 },
    { type: 'text', content: '20 Dry Standard' },
    { type: 'enter' },
    { type: 'click', x: 629, y: 194 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 605, y: 414 },
    { type: 'click', x: 171, y: 507 },
    { type: 'text', content: '40 Dry Standard' },
    { type: 'enter' },
    { type: 'click', x: 623, y: 530 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 1181, y: 760 },
    { type: 'click', x: 565, y: 121 },
    { type: 'click', x: 207, y: 167 },
    { type: 'text', content: '40 Dry High' },
    { type: 'enter' },
    { type: 'click', x: 620, y: 191 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 71, y: 582 },
    { type: 'click', x: 1183, y: 760 },
    { type: 'click', x: 195, y: 337 },
    { type: 'click', x: 222, y: 378 },
    { type: 'click', x: yearCoords.x, y: yearCoords.y + 40 },
    { type: 'click', x: monthCoords.x, y: monthCoords.y + 40 },
    { type: 'click', x: dateCoords.x, y: dateCoords.y + 40 },
    // { type: 'click', x: 1184, y: 752 },
    { type: 'click', x: 140, y: 500 }
  ];
  let dynamicBookingActions2 = [
    { type: 'click', x: 155, y: 588 },
    { type: 'text', content: formData.cargoType },
    { type: 'enter' },
    { type: 'click', x: 1180, y: 641 },
    { type: 'click', x: 192, y: 195 },
    { type: 'text', content: '20 Dry Standard' },
    { type: 'enter' },
    { type: 'click', x: 629, y: 220 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 605, y: 442 },
    { type: 'click', x: 171, y: 533 },
    { type: 'text', content: '40 Dry Standard' },
    { type: 'enter' },
    { type: 'click', x: 623, y: 557 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 1181, y: 760 },
    { type: 'click', x: 565, y: 146 },
    { type: 'click', x: 207, y: 192 },
    { type: 'text', content: '40 Dry High' },
    { type: 'enter' },
    { type: 'click', x: 620, y: 213 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 71, y: 602 },
    { type: 'click', x: 1183, y: 760 },
    { type: 'click', x: 195, y: 361 },
    { type: 'click', x: 222, y: 399 },
    { type: 'click', x: yearCoords.x, y: yearCoords.y + 65 },
    { type: 'click', x: monthCoords.x, y: monthCoords.y + 65 },
    { type: 'click', x: dateCoords.x, y: dateCoords.y + 65 },
    // { type: 'click', x: 1184, y: 752 },
    { type: 'click', x: 140, y: 523 }
  ];
  let dynamicBookingActions3 = [
    { type: 'click', x: 107, y: 630 },
    { type: 'text', content: formData.cargoType },
    { type: 'enter' },
    { type: 'click', x: 1181, y: 628 },
    { type: 'click', x: 193, y: 237 },
    { type: 'text', content: '20 Dry Standard' },
    { type: 'enter' },
    { type: 'click', x: 629, y: 256 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 608, y: 480 },
    { type: 'click', x: 186, y: 571 },
    { type: 'text', content: '40 Dry Standard' },
    { type: 'enter' },
    { type: 'click', x: 628, y: 600 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 1185, y: 732 },
    { type: 'click', x: 590, y: 191 },
    { type: 'click', x: 210, y: 230 },
    { type: 'text', content: '40 Dry High' },
    { type: 'enter' },
    { type: 'click', x: 634, y: 260 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 70, y: 644 },
    { type: 'click', x: 1184, y: 732 },
    { type: 'click', x: 208, y: 403 },
    { type: 'click', x: 222, y: 441 },
    { type: 'click', x: yearCoords.x, y: yearCoords.y + 105 },
    { type: 'click', x: monthCoords.x, y: monthCoords.y + 105 },
    { type: 'click', x: dateCoords.x, y: dateCoords.y + 105 },
    //{ type: 'click', x: 1184, y: 752 },
    { type: 'click', x: 131, y: 564 }
  ];

  let dynamicBookingActions4 = [
    { type: 'click', x: 107, y: 655 },
    { type: 'text', content: formData.cargoType },
    { type: 'enter' },
    { type: 'click', x: 1181, y: 628 },
    { type: 'click', x: 193, y: 263 },
    { type: 'text', content: '20 Dry Standard' },
    { type: 'enter' },
    { type: 'click', x: 629, y: 287 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 608, y: 510 },
    { type: 'click', x: 186, y: 601 },
    { type: 'text', content: '40 Dry Standard' },
    { type: 'enter' },
    { type: 'click', x: 628, y: 626 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 1185, y: 732 },
    { type: 'click', x: 590, y: 212 },
    { type: 'click', x: 210, y: 259 },
    { type: 'text', content: '40 Dry High' },
    { type: 'enter' },
    { type: 'click', x: 627, y: 284 },
    { type: 'text', content: formData.weight },
    { type: 'click', x: 72, y: 671 },
    { type: 'click', x: 1184, y: 732 },
    { type: 'click', x: 195, y: 433 },
    { type: 'click', x: 222, y: 124 },
    { type: 'click', x: yearCoords.x, y: yearCoords.y + 215 },
    { type: 'click', x: monthCoords.x, y: monthCoords.y + 215 },
    { type: 'click', x: dateCoords.x, y: dateCoords.y + 215 },
    { type: 'click', x: 141, y: 593 }
  ];

  let isFirstIteration = true;

  let allSailing = [];
  let totalSailing = [];

  try {
    // loginActions
    // for (const action of loginActions) {
    //   if (shouldStopReplay) break;
    //   await executeAction(action, actionDelay);
    // }
    await new Promise(resolve => setTimeout(resolve, delayBetweenArrays));

    for (const destination of formData.toLocations) {
      try {
        //gotoBookingAction
        await navigateAndWait('https://www.maersk.com.cn/book/');
        await new Promise(resolve => setTimeout(resolve, 5000));

        let typeLocationActions = [
          { type: 'click', x: 142, y: 578 },
          { type: 'text', content: formData.fromLocation },
          { type: 'enter' },
          { type: 'click', x: 482, y: 578 },
          { type: 'text', content: destination },
          { type: 'enter' },
          { type: 'click', x: 1182, y: 482 }
        ];
        // let typeLocationActions2 = [
        //     { type: 'click', x: 142, y: 620 },
        //     { type: 'text', content: formData.fromLocation },
        //     { type: 'enter' },
        //     { type: 'click', x: 482, y: 620 },
        //     { type: 'text', content: destination },
        //     { type: 'enter' },
        //     { type: 'click', x: 1182, y: 482 }
        //   ];
        await new Promise(resolve => setTimeout(resolve, delayBetweenArrays));
        //typeLocationActions
        for (const action of typeLocationActions) {
          if (shouldStopReplay) break;
          await executeAction(action, actionDelay);
        }
        const isShowPopUp = await checkShowPopUp(5000, 'd3ecf9', 560, 281);
        if (isShowPopUp) {
          const isShowPopUp1_5 = await checkShowPopUp(5000, 'd3ecf9', 543, 400);
          if (isShowPopUp1_5) {
            const isShowPopUp2 = await checkShowPopUp(5000, 'd3ecf9', 543, 435);
            if (isShowPopUp2) {
              const isShowPopUp3 = await checkShowPopUp(5000, 'd3ecf9', 543, 465);
              if (isShowPopUp3) {
                for (const action of dynamicBookingActions4) {
                  if (shouldStopReplay) break;
                  await executeAction(action, actionDelay);
                }
              } else {
                for (const action of dynamicBookingActions3) {
                  if (shouldStopReplay) break;
                  await executeAction(action, actionDelay);
                }
              }
            } else {
              for (const action of dynamicBookingActions2) {
                if (shouldStopReplay) break;
                await executeAction(action, actionDelay);
              }
            }
          } else {
            for (const action of dynamicBookingActions1_5) {
              if (shouldStopReplay) break;
              await executeAction(action, actionDelay);
            }
          }
        } else {
          for (const action of dynamicBookingActions1) {
            if (shouldStopReplay) break;
            await executeAction(action, actionDelay);
          }
        }
        // await new Promise(resolve => setTimeout(resolve, 3000));
        //       const routeDetails = document.querySelectorAll('[aria-controls="sailings__card__header__detailsIndex"]');
        //       Array.from(routeDetails).forEach(detail => {
        //         detail.click();
        //       });
        //       await new Promise(resolve => setTimeout(resolve, 25000));
        //,
        //transferPort: document.querySelectorAll('.route__destination__location strong')[0].textContent || 'N/A',
        await new Promise(resolve => setTimeout(resolve, 25000));
        const sailingData = await webWindow.webContents.executeJavaScript(`
(async () => {
  try {
    const priceBreakdownElements = document.getElementsByClassName('price-breakdown mds-price-breakdown');
    Array.from(priceBreakdownElements).forEach(price => {
      price.click();
    });
    await new Promise(resolve => setTimeout(resolve, 3000));

    const routeDetails = document.querySelectorAll('[aria-controls="sailings__card__header__detailsIndex"]');
    Array.from(routeDetails).forEach(detail => {
      detail.click();
    });
    await new Promise(resolve => setTimeout(resolve, 10000));

    const articles = document.querySelectorAll('article.sailings__card');
    const mcTables = document.querySelectorAll('mc-c-table');
    
    let mcTableIndex = 0; 

    return Array.from(articles).map((article, index) => {
      const articleData = {
        date: article.querySelector('h3.sailings__card__date time')?.innerText || 'N/A',
        departure: article.querySelector('.dl__item--departure dd time')?.innerText || 'N/A',
        arrival: article.querySelector('.dl__item--arrival dd time')?.innerText || 'N/A',
        gateInDeadline: article.querySelector('.dl__item--gate dd time')?.innerText || 'N/A',
        transitTime: article.querySelector('mc-c-duration-display[data-test="transit-time-day-hour"]')?.innerText || 'N/A',
        vesselVoyage: article.querySelector('.dl__item--vessel dd')?.innerText || 'N/A',
        rateType: article.querySelector('.rate-type')?.innerText || 'N/A',
        price: article.querySelector('div[data-test="sailing-price"] p')?.innerText || 'N/A',
        freetimeInfo: article.querySelector('p[data-test="isDnDFreetimePresent"]')?.innerText || 'N/A',
        extraDays: article.querySelector('mc-tag[data-test="extra-days"]')?.getAttribute('label') || 'N/A',
        bookingStatus: article.querySelector('.booking-status .status-label')?.innerText || 'N/A',
        transferPort: article.querySelector('.route__destination__location strong')?.textContent || 'N/A',
      };


      if (articleData.price === 'N/A') {
        return null;
      }

      const mcTable = mcTables[mcTableIndex];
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
      mcTableIndex++;

      return {
        ...articleData,
        priceDetails: priceDetails
      };
    }).filter(item => item !== null); 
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

        allSailing.push(enrichedData);
        totalSailing.push(enrichedData);
        if (allSailing.length > 5) {
          await priceMSKAPI(allSailing);
          allSailing.length = 0;
        }

        console.log(`Completed processing destination: ${destination}`);

      } catch (error) {
        console.error(`Error processing destination ${destination}:`, error);
        continue;
      }
    }

    if (allSailing.length > 0) {
      await priceMSKAPI(allSailing);
    }

    await new Promise(resolve => setTimeout(resolve, 10000));
    const convertedData = await convertMSK(totalSailing);
    console.log("results:", convertedData);
  } finally {
    await navigateAndWait('https://www.maersk.com.cn/book/');
    isReplaying = false;
    shouldStopReplay = false;
  }
});

// Send data to MSK API (http://192.168.1.178:8000/api/binapi/msk-prices)
async function priceMSKAPI(data) {
  try {

    const response = await axios.post('https://www.dadaex.cn/api/vn/masker/createMaskFreight', data);
    await axios.post('https://vn.dadaex.cn/api/binapi/msk-prices', data);

    console.log('Data sent successfully:', response.data);
  } catch (error) {
    console.error('Eror:', error);
  }
}

// ipcMain.handle('play-all-actions-oocl', async (event,formData) => {
//   try {
//     const actionDelay = 5000;
//     const loginActions = [
//       { type: 'click', x: 654, y: 351 },
//       { type: 'text', content: "DORIS@SFYF.CN" },
//       { type: 'enter' },
//       { type: 'click', x: 450, y: 409 },
//       { type: 'text', content: "Abc123@@" },
//       { type: 'enter' },
//       { type: 'click', x: 106, y: 131 },
//       { type: 'click', x: 122, y: 190 },
//       { type: 'click', x: 559, y: 604 },
//       { type: 'click', x: 682, y: 606 },
//       { type: 'click', x: 814, y: 607 },
//     ]
//     webWindow.loadURL('https://freightsmart.oocl.com/app/login?loginType=OOCL');
//     await new Promise(resolve => setTimeout(resolve, 4000));
//     if(webWindow.webContents.getURL() === 'https://freightsmart.oocl.com/app/login?loginType=OOCL'){
//       for (const action of loginActions) {
//         if (shouldStopReplay) break;
//         await executeAction(action, actionDelay);
//       }
//     }
//     const bookingActions = [
//       { type: 'click', x: 230, y: 462 },
//       { type: 'text', content: formData.fromLocation },
//       { type: 'click', x: 307, y: 546 },
//       { type: 'click', x: 644, y: 463 },
//       { type: 'text', content: formData.toLocation },
//       { type: 'click', x: 681, y: 532 },
//       { type: 'click', x: 721, y: 733 },
//     ]
//   } catch (err) {
//     console.error('Failed to play recorded actions:', err);
//   }
// });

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