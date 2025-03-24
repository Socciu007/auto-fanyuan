const { app, BrowserWindow, ipcMain, clipboard, globalShortcut, screen, session, dialog } = require('electron')
const path = require('node:path')
const robot = require('robotjs');
const axios = require('axios');
const fs = require('fs');
const moment = require('moment');
let isPlaying = false;
const cron = require('node-cron');

const { cancelBooking, checkingOrder, getOrderKMTC, playAllActions, changeOrder, checkDateforBooking, changeOrderStatus } = require('./OrderKMTC');
const { delay, autoLogin, searchBooking } = require('./utils');
const { inputVGM } = require('./inputVGM');
const { inputSIData } = require('./submitSI');
const { loginAgency, goToManifest } = require('./manifest');
// const { getJsondata1 } = require('./imageToText');

let webWindow;
let mainWindow;


function createWindow() {
  console.log('app start', process.versions);
  //MSK window
  // webWindow = new BrowserWindow({
  //   width: 1500,
  //   height: 800,
  //   webPreferences: {
  //     preload: path.join(__dirname, 'preload.js'),
  //     nodeIntegration: false,
  //     contextIsolation: true
  //   },
  // });

  // // 加载URL
  // webWindow.loadURL('https://www.ekmtc.com/index.html#/common/notice')
  // //webWindow.loadURL('https://www.ekmtc.com/index.html#/schedule/leg')
  // // 阻止下载新窗口
  // session.defaultSession.on('will-download', (event, item, webContents) => {
  //   const downloadDir = path.join(__dirname, 'downloads');
  //   const filePath = path.join(downloadDir, item.getFilename());

  //   if (!fs.existsSync(downloadDir)) {
  //     fs.mkdirSync(downloadDir);
  //   }

  //   if (fs.existsSync(filePath)) {
  //     console.log(`File ${item.getFilename()} already exists. Download canceled.`);
  //     item.cancel();
  //     return;
  //   }

  //   item.setSavePath(filePath);

  //   item.once('done', async (event, state) => {
  //     if (state === 'completed') {
  //       console.log('Download successfully');
  //       const lastedName = path.basename(filePath);
  //       let data;
  //       if (lastedName.includes("-")) {
  //         data = await convertExcel2();
  //       } else {
  //         data = await convertExcel();
  //       }
  //       try {
  //         await axios.post('https://vn.dadaex.cn/api/binapi/open-date-kmtc', data);
  //       } catch (error) {
  //         console.error('Error in send data to server:', error.response.data);
  //       }
  //     } else {
  //       console.log(`Download failed: ${state}`);
  //     }
  //   });
  // });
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

async function createWebWindow(url) {
  webWindow = new BrowserWindow({
    width: 1500,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    },
  });
  webWindow.loadURL(url)

  webWindow.on('closed', () => {
    webWindow = null;
  });

  return webWindow;
}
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
  globalShortcut.register('CommandOrControl+Shift+Q', () => {
    const mousePos = robot.getMousePos();
    console.log('Mouse position:', mousePos);
    BrowserWindow.getAllWindows().forEach(window => {
      window.webContents.send('mouse-position', mousePos);
    });
  });
  globalShortcut.register('CommandOrControl+Shift+F', async () => {
    //await getJsondata1();
    //await changeOrderStatus("FYAD000001-57735", "系统已自动订舱", true);
    //cancelBooking("KMTCSHAN634218");
    //checkingOrder("KMTCSHAN634218");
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



// cron.schedule('*/5 * * * *', () => {
//   AutoOrder();
// });

let isAutoOrder = false;

async function AutoOrder() {
  if(isAutoOrder) {
    // console.log("AutoOrder already running");
    return;
  }
  isAutoOrder = true;
  try {
    console.log("AutoOrder");
    const orders = await getOrderKMTC("111");
    fs.writeFileSync('orders.json', JSON.stringify(orders, null, 2));
    if(!orders) {
      console.log("No order found");
      return;
    }
    for (const order of orders) {
      console.log("\n"+order.ebNo);
      if(order.cargoType !== false){
        console.log("Container type is not allowed. Cannot place order.");
        continue;
      }
      if(order.startPort === null || order.startPort === undefined || order.startPort === '') {
        console.log("No start port data");
        continue;
      }
      if(order.endPort === null || order.endPort === undefined || order.endPort === '') {
        console.log("No end port data");
        continue;
      }
      if(order.vessel === null || order.vessel === undefined || order.vessel === '') {
        console.log("No vessel data");
        continue;
      }
      if(order.voyage === null || order.voyage === undefined || order.voyage === '') {
        console.log("No voyage data");
        continue;
      }
      const hasInvalidContainerType = order.containerInfo.containers.some(container => 
        container.containerType !== "GP" && container.containerType !== "HC"
    );
    if (hasInvalidContainerType) {
        console.log("Container type is not allowed. Cannot place order.");
        continue; 
    }
      const today = moment()
      //const today = moment("2025-03-18");
      const date = await checkDateforBooking(order.vessel, order.voyage, order.cargoType);
      const datemoment = moment(date, "M/D");
      if (today.isAfter(datemoment)) {
        console.log("booking today", today.format("YYYY-MM-DD")+ " " + datemoment.format("YYYY-MM-DD"));
        await playAllActions(order);
      } else {
        console.log("Not open booking", date);
        continue;
      }
      //await playAllActions(order);
    }
  } catch (error) {
    console.error('Error in order-kmtc:', error);
  } finally {
    isAutoOrder = false;
    console.log("AutoOrder done \n");
  }
}

ipcMain.handle('order-kmtc', async (event, ebNo) => {
  try {
    console.log("order-kmtc", ebNo);
    const orders = await getOrderKMTC(ebNo);
    fs.writeFileSync('orders.json', JSON.stringify(orders, null, 2));
    if(!orders) {
      console.log("No order found");
      return;
    }
    for (const order of orders) {
      console.log(order.ebNo);
      if(order.cargoType !== false){
        console.log("Container type is not allowed. Cannot place order.");
        continue;
      }
      if(order.startPort === null || order.startPort === undefined || order.startPort === '') {
        console.log("No start port data");
        continue;
      }
      if(order.endPort === null || order.endPort === undefined || order.endPort === '') {
        console.log("No end port data");
        continue;
      }
      if(order.vessel === null || order.vessel === undefined || order.vessel === '') {
        console.log("No vessel data");
        continue;
      }
      if(order.voyage === null || order.voyage === undefined || order.voyage === '') {
        console.log("No voyage data");
        continue;
      }
      const hasInvalidContainerType = order.containerInfo.containers.some(container => 
        container.containerType !== "GP" && container.containerType !== "HC"
    );
    if (hasInvalidContainerType) {
        console.log("Container type is not allowed. Cannot place order.");
        continue; 
    }
      const today = moment()
      //const today = moment("2025-03-18");
      const date = await checkDateforBooking(order.vessel, order.voyage, order.cargoType);
      const datemoment = moment(date, "M/D");
      if (today.isAfter(datemoment)) {
        console.log("booking today", today.format("YYYY-MM-DD")+ " " + datemoment.format("YYYY-MM-DD"));
        //await playAllActions(order);
      } else {
        console.log("Not open booking", date);
        continue;
      }
      //await playAllActions(order);
    }
  } catch (error) {
    console.error('Error in order-kmtc:', error);
  }
});

ipcMain.handle('change-order', async (event, blNo) => {
  try {
    await changeOrder(blNo);
  } catch (error) {
    console.error('Error in change-order:', error);
  }
});

ipcMain.handle('cancel-booking', async (event, blNo, ebNo) => {
  try {
    await cancelBooking(blNo);
  } catch (error) {
    console.error('Error in cancel-booking:', error);
  }
});

ipcMain.handle('checking-order', async (event, blNo) => {
  try {
    await checkingOrder(blNo);
  } catch (error) {
    console.error('Error in checking-order:', error);
  }
});

ipcMain.handle('send-vgm', async (event, blNo, filePath) => {
  try {
    const url = "https://www.ekmtc.com/index.html#/working/progress";
    const window = await createWebWindow(url);

    await delay(3000);
    await autoLogin(window);
    await delay(3000);
    await searchBooking(window, blNo);
    await delay(3000);
    await inputVGM(window, blNo, filePath);

    await delay(2000);

    await new Promise(resolve => {
      window.webContents.once('did-finish-load', resolve);
    });
  } catch (error) {
    console.error('Error in send-vgm:', error);
  }

});

ipcMain.handle('submit-si', async (event, blNo, filePath) => {
  try {
    const url = "https://www.ekmtc.com/index.html#/working/progress";
    const window = await createWebWindow(url);

    await delay(3000);
    await autoLogin(window);
    // await delay(3000);
    // await searchBooking(window, blNo);
    await delay(3000);
    await inputSIData(window, blNo);

    await delay(2000);

    await new Promise(resolve => {
      window.webContents.once('did-finish-load', resolve);
    });
  } catch (error) {
    console.error('Error in submit-si:', error);
  }
});

ipcMain.handle('manifest', async (event, blNo) => {
  const url = "https://e-sinotrans.sinotrans.com/loginservices2/";
  const window = await createWebWindow(url);

  await delay(3000);
  await loginAgency(window);
  await delay(3000);
  await goToManifest(window);

  await new Promise(resolve => {
    window.webContents.once('did-finish-load', resolve);
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});