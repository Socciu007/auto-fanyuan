const { app, BrowserWindow, ipcMain, clipboard, globalShortcut, screen, session } = require('electron')
const path = require('node:path')
const robot = require('robotjs');
const axios = require('axios');
const cron = require('node-cron');
const xlsx = require('xlsx');
const fs = require('fs');

const { convertMSK } = require('./mskConverter');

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
  { type: 'click', x: 1369, y: 87 },
  { type: 'click', x: 1140, y: 174 },
  { type: 'text', content: "SFYC011" },
  { type: 'click', x: 1140, y: 202 },
  { type: 'text', content: "Aa12345678" },
  { type: 'click', x: 1280, y: 266 },
];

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

  // 加载URL
  //webWindow.loadURL('https://www.ekmtc.com/index.html#/schedule/leg')
  webWindow.loadURL('https://www.ekmtc.com/index.html#/common/notice')
  // 阻止下载新窗口
  session.defaultSession.on('will-download', (event, item, webContents) => {
    const downloadDir = path.join(__dirname, 'downloads');
    const filePath = path.join(downloadDir, item.getFilename());

    if (!fs.existsSync(downloadDir)) {
      fs.mkdirSync(downloadDir);
    }

    if (fs.existsSync(filePath)) {
      console.log(`File ${item.getFilename()} already exists. Download canceled.`);
      item.cancel();
      return;
    }

    item.setSavePath(filePath);

    item.once('done', (event, state) => {
      if (state === 'completed') {
        console.log('Download successfully');
      } else {
        console.log(`Download failed: ${state}`);
      }
    });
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

cron.schedule('0 9,11,13,15 * * *', () => {
  mainWindow.webContents.send('auto-start');
});
// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  createWindow()

  globalShortcut.register('CommandOrControl+Shift+E', () => {
    const windows = BrowserWindow.getAllWindows();
    windows.forEach(window => {
      window.close();
    });
  });

  //get mouse position when press CommandOrControl+Shift+X
  globalShortcut.register('CommandOrControl+Shift+X', () => {
    const mousePos = robot.getMousePos();
    console.log('Mouse position:', mousePos);
    BrowserWindow.getAllWindows().forEach(window => {
      window.webContents.send('mouse-position', mousePos);
    });
  });
  globalShortcut.register('CommandOrControl+Shift+F', () => {
    dowloadExcel()
    //OrderKMTC();
    //getCommodity("DISPOSABLE SYRINGE W/OUT NEEDLES\nUNDERPAD  40X40CM\nDRESSING TOWEL FOR DRESSING PACK\nWHITE STERILE FIELD 50X50CM PAPER/PE\n");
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

function getContainerSize(cType) {
  const conSizeMapping = {
    '0': '20GP',
    '1': '40GP',
    '2': '40HQ',
    '3': '20FR',
    '4': '40FR',
    '5': '20RF',
    '6': '40RF',
    '7': '20OT',
    '8': '40OT',
    '9': '40OH',
    '10': '20TK',
    '11': '40TK',
    '12': '20HT',
    '13': '40HT',
    '14': '45HQ',
    '15': '20GD',
    '16': '40GD'
  };
  return conSizeMapping[cType] || null;
}

async function getOrderKMTC() {
  try {
    const response = await axios.get('https://www.dadaex.cn/api/seaOrder/getKmtcOrder?status=1');
    const startPort = response.data.data[0].sea_order.startPortData.nameEn;
    const endPort = response.data.data[0].sea_order.purposePortData.nameEn;
    const transPort = response.data.data[0].sea_order.uploadPortsea.nameEn;
    const contacts = response.data.data[0].sea_order.sea_order_contacts;
    const shipName = contacts.find(contact => contact.type === false)?.master || null;
    const consigneeName = contacts.find(contact => contact.type === true)?.master || null;
    const notifierName = contacts.find(contact => contact.type === 2)?.master || null;
    const cargoType = response.data.data[0].sea_order.goods[0].cargoType; //return boolean true or false
    const amount = response.data.data[0].sea_order.goods[0].amount;
    const unit = response.data.data[0].sea_order.goods[0].unit;
    const grossWeight = response.data.data[0].sea_order.goods[0].weight;
    const measurement = response.data.data[0].sea_order.goods[0].volume;
    const name = response.data.data[0].sea_order.goods[0].name;
    //const commodity = response.data.data[0].sea_order.goods[0].name;
    const conSize = getContainerSize(response.data.data[0].sea_order.containner_vgms[0].cType);
    const conAmount = response.data.data[0].sea_order.containner_vgms.length;

    return { startPort, transPort, endPort, shipName, consigneeName, notifierName, cargoType, amount, unit, grossWeight, measurement, name, conSize, conAmount };
  } catch (error) {
    console.error('Error fetching order KMTC:', error);
  }
}

async function OrderKMTC() {
  const { startPort, transPort, endPort, shipName, consigneeName, notifierName, cargoType, amount, unit, grossWeight, measurement, name, conSize, conAmount } = await getOrderKMTC();
  console.log(conSize, conAmount);
}

//check color change
//检测颜色变化
async function checkShowPopUp(timeout, expectedButtonColor, x, y) {
  const startTime = Date.now();
  const checkInterval = 500;
  //check show pop up in "timeout"
  while (Date.now() - startTime < timeout) {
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
  // console.log('Not found pop up');
  return false;
}

//navigate to url
//导航到url
async function navigateAndWait(url, retryCount = 0) {
  return new Promise(async (resolve, reject) => {
    try {
      const handleNavigationFailure = async () => {
        //retry for 1 time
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
        setTimeout(resolve, 2000);
      });
      webWindow.webContents.once('did-fail-load', async (event, errorCode, errorDescription) => {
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

//minimize window
ipcMain.handle('minimize-window', () => {
  if (mainWindow) {
    mainWindow.minimize();
  }
});

async function convertExcel() {
  const workbook = xlsx.readFile('./WK7.xlsx');
  const sheetNames = workbook.SheetNames;
  const firstSheetName = sheetNames[0];
  const worksheet = workbook.Sheets[firstSheetName];
  const jsonData = xlsx.utils.sheet_to_json(worksheet, { header: 1 });
  const result = {};
  for (let i = 4; i < 14; i++) {
    const row = jsonData[i];
    for (let j = 2; j < row.length; j++) {
      const shipName = row[j];
      const date = jsonData[3][j];
      if (shipName) {
        if (!result[date]) {
          result[date] = [];
        }
        result[date].push(shipName);
      }
    }
  }
  // const prompt = `date: 30/01/2025,
  //                 cargo: 非普货` 
  // const payload = { 
  //   content: `Dựa vào kết quả json sau đây ${JSON.stringify(result)} phân tích cho tôi tàu INS PANCON GLORY 2506E, dữ liệu trả về theo format sau: ${prompt}.Chú ý chỉ cần trả về đúng format, không được nói gì thêm, cargo dịch ra tiếng anh thay vì tiếng trung.` 
  // };
  // const response = await axios.post('http://198.11.173.71/backapi/chatGpt/chatgpt16k', payload);
  // console.log(response.data.data.choices[0].message.content);
  fs.writeFile('./data.txt', JSON.stringify(result, null, 2), (err) => {
    if (err) {
      console.error('Error writing to file', err);
    } else {
      console.log('Data written to file successfully');
    }
  });
}
cron.schedule('* * * * *', () => {
  dowloadExcel();
});

async function dowloadExcel() {
  try {
    await webWindow.webContents.executeJavaScript(`
      (async function() {
        const excelPost = document.querySelectorAll("a");
        const excelLink = Array.from(excelPost).filter(a => a.textContent.includes("(上海）WK")); 
        
        for (const link of excelLink) {
          link.click();
          await new Promise(resolve => setTimeout(resolve, 5000));
          const links = Array.from(document.querySelectorAll("a"))
            .filter(a => a.textContent.endsWith(".xlsx"));
          if (links.length > 0) {
            links[0].click();
          }
        } 
      })();
    `);
  } catch (error) {
    console.error('Error executing JavaScript:', error);
  }
}

ipcMain.handle('play-all-actions', async (event, formData) => {

  await new Promise(resolve => setTimeout(resolve, 2000));

  await webWindow.webContents.executeJavaScript('window.scrollTo({ top: 0, behavior: "smooth" });');
  const actionDelay = 2000;
  // const [year, month, day] = formData.date.split('-').map(Number);
  // const dateCoords = getDateCoordinates(day, month, year);
  // const yearCoords = yearindex[year - 2024];
  // const monthCoords = monthindex[month - 1];

  for (const action of loginActions) {
    await executeAction(action, actionDelay);
  }



});

// Execute each action
//执行每个动作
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

function countRevisedETDColumns(filePath) {
  const workbook = xlsx.readFile(filePath);
  const sheetNames = workbook.SheetNames;
  let revisedETDCount = 0;

  sheetNames.forEach(sheetName => {
    const worksheet = workbook.Sheets[sheetName];
    const jsonData = xlsx.utils.sheet_to_json(worksheet, { header: 1 });

    const headers = jsonData[2];

    headers.forEach(header => {
      if (header === "REVISED ETD") {
        revisedETDCount++;
      }
    });
  });

  return revisedETDCount;
}
