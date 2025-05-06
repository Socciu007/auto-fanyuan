const { app, BrowserWindow, ipcMain, clipboard, globalShortcut, screen, session, dialog } = require('electron')
const path = require('node:path')
const robot = require('robotjs');
const axios = require('axios');
const fs = require('fs');
const moment = require('moment');
let isPlaying = false;
const cron = require('node-cron');

const { cancelBooking, checkingOrder, getOrderKMTC, playAllActions, changeOrder, checkDateforBooking, sendMailOverload } = require('./OrderKMTC');
const { delay, autoLogin, searchBooking } = require('./utils');
const { inputVGM, inputVGMs } = require('./inputVGM');
const { inputSIData } = require('./submitSI');
const { loginAgency, goToManifest } = require('./manifest');
const { getJsondata1, getKMTCNotice, autoDowloadExcel, readExcelFile } = require('./imageToText');
const { getListVessel, writeMailContentforPrice } = require('./sendMailPrice');
const { mailEquipmentFullContainer } = require('./mailEquipManagement');
const { swb } = require('./swb');
const { getBookingKMTC, getKmtcOrder } = require('./service');
const { getDateOpen } = require('./getDateOpen');

let webWindow;
let mainWindow;


function createWindow() {
  console.log('app start', process.versions);
  // Create the browser window.
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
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
    //const monthSchedule = await getMonthSchedule("SHANGHAI", "HOCHIMINH", "KMTC SHANGHAI", "2501S");
    // await autoDowloadExcel();
    // await getKMTCNotice();
    //await convertExcel();
    await getDateOpen();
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



// cron.schedule('45 8 * * *', () => {
//   AutoOrder();
// });

// cron.schedule('*/5 9-18 * * *', () => {
//   const now = new Date();
//   const hour = now.getHours();
//   const minute = now.getMinutes();
//   if (
//     (hour === 9 && minute >= 5) ||
//     (hour > 9 && hour < 18) ||
//     (hour === 18 && minute === 0)
//   ) {
//     AutoOrder();
//   }
// });

// cron.schedule('*/10 * * * *', async () => {
//   console.log('Start run input vgm every 10 minutes');
//   await inputVGMs();
// });

// let isAutoOrder = false;

// async function AutoOrder() {
//   if (isAutoOrder) {
//     // console.log("AutoOrder already running");
//     return;
//   }
//   isAutoOrder = true;
//   try {
//     console.log("AutoOrder running at", moment().format("YYYY-MM-DD HH:mm:ss"));
//     const orders = await getOrderKMTC("111");
//     if (!orders) {
//       console.log("No order found");
//       return;
//     }
//     for (const order of orders) {
//       console.log("\n" + order.ebNo);
//       if (order.cargoType !== false) {
//         console.log("Container type is not allowed. Cannot place order.");
//         continue;
//       }
//       if (order.startPort === null || order.startPort === undefined || order.startPort === '') {
//         console.log("No start port data");
//         continue;
//       }
//       if (order.endPort === null || order.endPort === undefined || order.endPort === '') {
//         console.log("No end port data");
//         continue;
//       }
//       if (order.vessel === null || order.vessel === undefined || order.vessel === '') {
//         console.log("No vessel data");
//         continue;
//       }
//       if (order.voyage === null || order.voyage === undefined || order.voyage === '') {
//         console.log("No voyage data");
//         continue;
//       }
//       if (order.specialRemark !== null && order.specialRemark !== undefined && order.specialRemark.some(item => item.includes("爆仓"))) {
//         console.log("Full booking");
//         continue;
//       }
//       const hasInvalidContainerType = order.containerInfo.containers.some(container =>
//         container.containerType !== "GP" && container.containerType !== "HC"
//       );
//       if (hasInvalidContainerType) {
//         console.log("Container type is not allowed. Cannot place order.");
//         continue;
//       }
//       if (order.blNo && order.blNo !== "" && order.blNo !== null && order.blNo !== undefined) {
//         console.log("Order already has BL number. Skipping...");
//         continue;
//       }
//       const today = moment()
//       //const today = moment("2025-03-18");
//       const date = await checkDateforBooking(order.vessel, order.voyage, order.cargoType);
//       const datemoment = moment(date, "M/D");
//       if (today.isAfter(datemoment)) {
//         console.log("booking today", today.format("YYYY-MM-DD") + " " + datemoment.format("YYYY-MM-DD"));
//         await playAllActions(order);
//       } else {
//         console.log("Not open booking", date);
//         continue;
//       }
//       //await playAllActions(order);
//     }
//   } catch (error) {
//     console.error('Error in order-kmtc:', error);
//   } finally {
//     isAutoOrder = false;
//     console.log("AutoOrder done \n");
//   }
// }

ipcMain.handle('order-kmtc', async (event, ebNo) => {
  try {
    console.log("order-kmtc", ebNo);
    const orders = await getOrderKMTC(ebNo);
    if (!orders) {
      console.log("No order found");
      return;
    }
    for (const order of orders) {
      console.log(order.ebNo);
      if (order.cargoType !== false) {
        console.log("Container type is not allowed. Cannot place order.");
        continue;
      }
      if (order.startPort === null || order.startPort === undefined || order.startPort === '') {
        dialog.showMessageBox({
          title: 'Error',
          message: 'No start port data',
          buttons: ['OK']
        });
        console.log("No start port data");
        continue;
      }
      if (order.endPort === null || order.endPort === undefined || order.endPort === '') {
        dialog.showMessageBox({
          title: 'Error',
          message: 'No end port data',
          buttons: ['OK']
        });
        console.log("No end port data");
        continue;
      }
      if (order.vessel === null || order.vessel === undefined || order.vessel === '') {
        dialog.showMessageBox({
          title: 'Error',
          message: 'No vessel data',
          buttons: ['OK']
        });
        console.log("No vessel data");
        continue;
      }
      if (order.voyage === null || order.voyage === undefined || order.voyage === '') {
        dialog.showMessageBox({
          title: 'Error',
          message: 'No voyage data',
          buttons: ['OK']
        });
        console.log("No voyage data");
        continue;
      }
      if (order.specialRemark !== null && order.specialRemark !== undefined && order.specialRemark.some(item => item.includes("船公司系统显示爆仓"))) {
        console.log("Full booking");
        continue;
      }
      const hasInvalidContainerType = order.containerInfo.containers.some(container =>
        container.containerType !== "GP" && container.containerType !== "HQ"
      );
      if (hasInvalidContainerType) {
        console.log("Container type is not allowed. Cannot place order.");
        continue;
      }

      await playAllActions(order);
    }
  } catch (error) {
    console.error('Error in order-kmtc:', error);
  }
});

ipcMain.handle('send-mail-overload', async (event, ebNo) => {
  try {
    await sendMailOverload(ebNo);
  } catch (error) {
    console.error('Error in send-mail-overload:', error);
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

ipcMain.handle('mail-equipment-full-container', async (event, blNo) => {
  try {
    await mailEquipmentFullContainer(blNo);
  } catch (error) {
    console.error('Error in mail-equipment-full-container:', error);
  }
});

ipcMain.handle('send-vgm', async (event, blNo, filePath) => {
  try {
    const url = "https://www.ekmtc.com/index.html#/working/progress";
    const window = await createWebWindow(url);

    await delay(3000);
    await inputVGM(window, blNo.trim(), filePath);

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
    await inputSIData(window, blNo.trim());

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

ipcMain.handle('swb', async (event, blNo) => {
  const url = "https://www.ekmtc.com/index.html#/working/progress";
  const window = await createWebWindow(url);
  await delay(3000);
  await autoLogin(window);
  await delay(3000);
  await swb(window, blNo);

  await new Promise(resolve => {
    window.webContents.once('did-finish-load', resolve);
  });
});

ipcMain.handle('send-mail-price', async (event, scheduleTime) => {
  try {
    await writeMailContentforPrice(scheduleTime);
  } catch (error) {
    console.error('Error in send-mail-price:', error);
    throw error;
  }
});

ipcMain.handle('get-booking-kmtc', async (event, status) => {
  try {
    const orders = await getBookingKMTC(status);
    return orders;
  } catch (error) {
    console.error('Error getting booking KMTC:', error);
    throw error;
  }
});

ipcMain.handle('get-kmtc-order', async (event) => {
  try {
    const orders = await getKmtcOrder();
    return orders;
  } catch (error) {
    console.error('Error getting KMTC order:', error);
    throw error;
  }
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});