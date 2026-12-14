const { app, BrowserWindow, ipcMain, clipboard, globalShortcut, screen, session, dialog } = require('electron')
const path = require('node:path')
const robot = require('robotjs');
const axios = require('axios');
const fs = require('fs');
const moment = require('moment');
let isPlaying = false;
const cron = require('node-cron');

const { cancelBooking, checkingOrder, getOrderKMTC, playAllActions, changeOrder, checkDateforBooking, sendMailOverload, getFilesKMTC, sendWechatNotification } = require('./OrderKMTC');
const { runWithConcurrency } = require('./upload/runWithConcurrency');
const { ALLOWED_MIME, ALLOWED_EXTENSIONS, mimeOf } = require('./upload/mimeTypes');
const { delay, autoLogin, searchBooking } = require('./utils');
const { inputVGM, inputVGMs } = require('./inputVGM');
const { inputSIData } = require('./submitSI');
const { loginAgency, goToManifest, goToCIMC } = require('./money/manifest');
const { getJsondata1, getKMTCNotice, autoDowloadExcel, readExcelFile } = require('./imageToText');
const { getListVessel, writeMailContentforPrice } = require('./sendMailPrice');
const { mailEquipmentFullContainer } = require('./mailEquipManagement');
const { swb } = require('./swb');
const { getBookingKMTC, getKmtcOrder, getVGMDataList, getManifestDataList, getSWBDataList } = require('./service');
const { getDateOpen } = require('./getDateOpen');
let webWindow;
let mainWindow;

// Hàm gửi log đến renderer (index.html)
function sendLogToRenderer(message, type = 'info') {
  if (mainWindow && mainWindow.webContents) {
    mainWindow.webContents.send('booking-log', { message, type, timestamp: moment().format('HH:mm:ss') });
  }
  console.log(message); // vẫn log ở dev tools
}


function createWindow() {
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

  // Open devtools when press CommandOrControl+Shift+I
  globalShortcut.register('CommandOrControl+Shift+I', () => {
    mainWindow.webContents.openDevTools();
  });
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
    await getFilesKMTC(57742);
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

// cron.schedule('*/10 * * * *', async () => {
//   console.log('Start run input vgm every 10 minutes');
//   await inputVGMs();
// });

let isBookingTaskRunning = false;

// Hàm kiểm tra đơn hàng hợp lệ để đặt
function isValidOrderForBooking(order) {
  console.log("order", order);
  if (!order.startPort || !order.endPort || !order.vessel || !order.voyage) {
    return { valid: false, reason: 'Missing required data' };
  }
  if (order.specialRemark && order.specialRemark.some(item => item.includes("船公司系统显示爆仓"))) {
    return { valid: false, reason: 'Full booking' };
  }
  const hasInvalidContainerType = order.containerInfo?.containers?.some(container =>
    container.containerType !== "GP" && container.containerType !== "HQ"
  );
  if (hasInvalidContainerType) {
    return { valid: false, reason: 'Invalid container type' };
  }
  return { valid: true };
}

// Hàm kiểm tra đơn hàng có dateBooking = ngày mai
function isOrderForTomorrow(order) {
  if (!order.dateBooking) return false;
  const tomorrow = moment().add(1, 'day').startOf('day');
  const dateBooking = moment(order.dateBooking, "M/D").year(moment().year());
  return dateBooking.isSame(tomorrow, 'day');
}

// // 6h chiều hằng ngày: Log ra đơn hàng sẽ được đặt vào ngày hôm sau
// cron.schedule('30 16 * * *', async () => {
//   try {
//     console.log(`\n${'='.repeat(60)}`);
//     console.log(`[${moment().format('YYYY-MM-DD HH:mm:ss')}] 📋 Checking orders for TOMORROW booking...`);
//     console.log(`${'='.repeat(60)}`);

//     const orders = await getBookingKMTC(1);

//     if (!orders || orders.length === 0) {
//       console.log('❌ No orders found');
//       return;
//     }

//     // Lọc đơn hàng có dateBooking = ngày mai
//     const tomorrowOrders = orders.filter(order => isOrderForTomorrow(order));

//     if (tomorrowOrders.length === 0) {
//       console.log('📭 No orders scheduled for tomorrow');
//       return;
//     }

//     console.log(`\n📦 Found ${tomorrowOrders.length} orders for tomorrow (${moment().add(1, 'day').format('DD/MM/YYYY')}):\n`);
//     let ebNo = '';
//     tomorrowOrders.forEach((order, index) => {
//       ebNo += order.ebNo + ',';
//     });
//     ebNo = ebNo.slice(0, -1);
//     await sendWechatNotification("Order KMTC ready to book tomorrow: " + ebNo);
//     tomorrowOrders.forEach((order, index) => {
//       const validation = isValidOrderForBooking(order);
//       console.log(`${index + 1}. EB No: ${order.ebNo}`);
//       console.log(`   - BL No: ${order.blNo || 'N/A'}`);
//       console.log(`   - Route: ${order.startPort} ${order.transPort || 'Direct'} ${order.endPort}`);
//       console.log(`   - Vessel/Voyage: ${order.vessel} / ${order.voyage}`);
//       console.log(`   - Date Booking: ${order.dateBooking}`);
//       console.log(`   - Containers: ${order.containerInfo?.summary || 'N/A'}`);
//       if (!validation.valid) {
//         console.log(`   - Warning: ${validation.reason}`);
//         sendWechatNotification(order.ebNo + " 订舱失败: " + validation.reason);
//       }
      
//       console.log('');
//     });

//     const validOrders = tomorrowOrders.filter(order => isValidOrderForBooking(order).valid);
//     console.log(`${'='.repeat(60)}`);
//     console.log(` Summary: ${validOrders.length}/${tomorrowOrders.length} orders ready for booking at 8:00 AM tomorrow`);
//     console.log(`${'='.repeat(60)}\n`);

//   } catch (error) {
//     console.error('Error in 6PM preview cron job:', error);
//   }
// });

// Đặt hàng: 8 lần/ngày theo giờ Việt Nam
// (7:23, 7:40, 8:23, 8:40, 9:23, 9:40, 10:23, 10:40)
// cron.schedule('40,10 * * * *', async () => {
cron.schedule('23,40 7-10 * * *', async () => {
  if (isBookingTaskRunning) {
    sendLogToRenderer('⚠️ Booking task is already running, skipping...', 'warn');
    return;
  }

  try {
    isBookingTaskRunning = true;
    sendLogToRenderer(`\n${'='.repeat(60)}`, 'info');
    sendLogToRenderer(`🔔 [${moment().format('HH:mm:ss')}] ⏰ Cron job started - Running booking process...`, 'success');
    sendLogToRenderer(`\n${'='.repeat(60)}`, 'info');

    const orders = await getBookingKMTC(1);

    if (!orders || orders.length === 0) {
      sendLogToRenderer('No orders found for booking', 'error');
      return;
    }
    console.log('orders:', orders);

    const readyOrders = orders.filter(order => order.status === true);

    if (readyOrders.length === 0) {
      sendLogToRenderer('No orders ready for booking today', 'warn');
      await sendWechatNotification("No orders ready for booking today");
      return;
    }
    console.log("readyOrders", readyOrders);

    sendLogToRenderer(`Found ${readyOrders.length} orders ready for booking`, 'success');
    let ebNo = '';
    for (const order of readyOrders) {
      ebNo += order.ebNo + ',';
    }
    ebNo = ebNo.slice(0, -1);
    await sendWechatNotification("Order KMTC ready to book: " + ebNo);

    const results = await Promise.all(readyOrders.map(async (order) => {
      try {
        sendLogToRenderer(`🚀 Processing order: ${order.ebNo}`, 'info');

        const orderDetail = await getOrderKMTC(order.ebNo);

        if (!orderDetail || orderDetail.length === 0) {
          sendLogToRenderer(`⚠️ Skipped ${order.ebNo}: No order detail`, 'warn');
          return { success: false };
        }

        const validation = isValidOrderForBooking(orderDetail[0]);
        if (!validation.valid) {
          sendLogToRenderer(`⚠️ Skipped ${order.ebNo}: ${validation.reason}`, 'warn');
          return { success: false };
        }

        await playAllActions(orderDetail[0]);
        sendLogToRenderer(`🎉 Booking completed: ${order.ebNo}`, 'success');
        return { success: true };

      } catch (orderError) {
        sendLogToRenderer(`❌ Error ${order.ebNo}: ${orderError.message}`, 'error');
        return { success: false };
      }
    }));

    const successCount = results.filter(r => r.success).length;
    const failCount = results.filter(r => !r.success).length;

    sendLogToRenderer(`\n${'='.repeat(60)}`, 'info');
    sendLogToRenderer(`📊 [${moment().format('HH:mm:ss')}] Booking Summary: ${successCount} success, ${failCount} failed`, 'info');
    sendLogToRenderer('🏁 Cron job finished', 'success');
    sendLogToRenderer(`\n${'='.repeat(60)}`, 'info');

  } catch (error) {
    sendLogToRenderer(`💥 Error in booking cron job: ${error.message}`, 'error');
  } finally {
    isBookingTaskRunning = false;
  }
}, { timezone: 'Asia/Ho_Chi_Minh' });
// // 2 tiếng 1 lần
// cron.schedule('0 */2 * * *', async () => {
//   console.log("Start run submit si every 2 hours");
//   const orders = await getKmtcOrder();
//   if (orders.length === 0) {
//     console.log("No orders to submit SI");
//     return;
//   }
//   for (const order of orders) {
//     console.log("blNo", order.sea_order.blNo.trim());
//     await inputSIData(order.sea_order.blNo.trim());
//   }
// });

ipcMain.handle('order-kmtc', async (event, ebNo) => {
  try {
    const orders = await getOrderKMTC(ebNo);
    if (!orders) {
      console.log("No order found");
      return;
    }
    for (const order of orders) {
      // if (order.cargoType !== false) {
      //   console.log("Container type is not allowed. Cannot place order.");
      //   continue;
      // }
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

ipcMain.handle('send-vgm', async (event, blNo) => {
  try {
    await inputVGM(blNo.trim());
  } catch (error) {
    console.error('Error in send-vgm:', error);
  }

});

ipcMain.handle('submit-si', async (event, blNo) => {
  try {
    await inputSIData(blNo.trim());
  } catch (error) {
    console.error('Error in submit-si:', error);
  }
});

ipcMain.handle('manifest', async (event, blNo) => {
  console.log("manifest", blNo);
  try {
    await goToManifest(blNo, sendLogToRenderer);
  } catch (error) {
    console.error('Error in manifest:', error);
  }
});

ipcMain.handle('cimc', async (event, blNo) => {
  console.log("cimc", blNo);
  try {
    await goToCIMC(blNo, sendLogToRenderer);
  } catch (error) {
    console.error('Error in cimc:', error);
  }
});

ipcMain.handle('swb', async (event, blNo) => {
  try {
    await swb(blNo);
  } catch (error) {
    console.error('Error in swb:', error);
  }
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
    // console.log('orders:', orders);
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

ipcMain.handle('get-vgm-data-list', async (event) => {
  try {
    const orders = await getVGMDataList();
    return orders;
  } catch (error) {
    console.error('Error getting VGM data:', error);
    throw error;
  }
});

ipcMain.handle('get-manifest-data-list', async (event, page, limit) => {
  try {
    const orders = await getManifestDataList(page, limit);
    console.log('orders', orders);
    return orders;
  } catch (error) {
    console.error('Error getting manifest data:', error);
    throw error;
  }
});

ipcMain.handle('get-swb-data-list', async (event) => {
  try {
    const orders = await getSWBDataList();
    return orders;
  } catch (error) {
    console.error('Error getting SWB data:', error);
    throw error;
  }
});

ipcMain.handle('order-ial', async (event, ebNo) => {
  try {
    const { bookingOrder } = require('./orderIAL');
    await bookingOrder(ebNo);
  } catch (error) {
    console.error('Error in order-ial:', error);
  }
});

ipcMain.handle('get-booking-ial', async (event, status) => {
  try {
    const { getBookingIal } = require('./service');
    const orders = await getBookingIal(status);
    return orders;
  } catch (error) {
    console.error('Error getting booking IAL:', error);
    throw error;
  }
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

const crypto = require('node:crypto');

function sanitizeFilename(name) {
  // Strip CR/LF and quote characters that would break the multipart header.
  // Replace runs of stripped chars with a single underscore so the result is human-readable.
  return String(name).replace(/[\r\n"]/g, '_');
}

// Hand-rolled multipart/form-data body so we don't add a new dep.
function buildMultipart(fieldName, filename, mime, content, extraFields = {}) {
  const boundary = `----FormBoundary${crypto.randomBytes(8).toString('hex')}`;

  // Text parts first (extra fields), then the file part.
  let prefix = Buffer.alloc(0);
  for (const [key, value] of Object.entries(extraFields)) {
    prefix = Buffer.concat([prefix, Buffer.from(
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="${key}"\r\n\r\n` +
      `${value}\r\n`
    )]);
  }

  const head = Buffer.from(
    `--${boundary}\r\n` +
    `Content-Disposition: form-data; name="${fieldName}"; filename="${sanitizeFilename(filename)}"\r\n` +
    `Content-Type: ${mime}\r\n\r\n`
  );
  const body = Buffer.concat([prefix, head, content, Buffer.from(`\r\n--${boundary}--\r\n`)]);
  return { body, contentType: `multipart/form-data; boundary=${boundary}` };
}

async function uploadOneFile(file) {
  if (!file.mime || !ALLOWED_MIME.has(file.mime)) {
    return { rowId: file.rowId, fileName: file.name, status: 0, message: 'Invalid file type' };
  }
  let buffer;
  try {
    buffer = await fs.promises.readFile(file.path);
  } catch (err) {
    if (err.code === 'EACCES') return { rowId: file.rowId, fileName: file.name, status: 0, message: 'Cannot read file' };
    return { rowId: file.rowId, fileName: file.name, status: 0, message: err.message || 'File read error' };
  }
  const { body, contentType } = buildMultipart('file', file.name, file.mime, buffer);
  const URL_OCR = 'http://localhost:3000/moneyapi/ocr/image';
  const URL_AI = 'http://localhost:3000/moneyapi/ai';
  const URL_FILE = 'http://localhost:3001/vn/file';
  try {
    const res = await axios.post(URL_OCR, body, {
      headers: { 'Content-Type': contentType, 'Content-Length': body.length },
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
      timeout: 60000,
      validateStatus: () => true,
      transformRequest: [(data) => data],
    });
    if (res.data.status === 1) {
      const resAi = await axios.post(URL_AI, { "prompt": `${res.data.data.text}. Hãy lấy thông tin số B\\L No và trả về dạng {blNo: string}.` });
      console.log("resAi", resAi.data);
      if (resAi.data.status === 1) {
        // const url = 'https://www.dadaex.cn/api/vn/file'
        const { body, contentType } = buildMultipart('file', file.name, file.mime, buffer, {
          blNo: sanitizeFilename(resAi.data.data.blNo),
        });
        const resFile = await axios.post(URL_FILE, body, {
          headers: { 'Content-Type': contentType, 'Content-Length': body.length },
          maxBodyLength: Infinity,
          maxContentLength: Infinity,
          timeout: 60000,
          validateStatus: () => true,
          transformRequest: [(data) => data],
        });
        console.log("resFile", resFile.data);
        return { rowId: file.rowId, fileName: file.name, status: 1, message: 'OK', blNo: resAi.data.data.blNo };
      }
      return { rowId: file.rowId, fileName: file.name, status: 0, message: 'No blNo found' };
    }
    return { rowId: file.rowId, fileName: file.name, status: res.data.status, message: res.data.message };
  } catch (err) {
    if (err.code === 'ENOTFOUND' || err.code === 'ECONNABORTED' || err.code === 'ECONNREFUSED' || err.message?.includes('Network Error')) {
      return { rowId: file.rowId, fileName: file.name, status: 0, message: 'Network error' };
    }
    return { rowId: file.rowId, fileName: file.name, status: 0, message: err.message || 'Unknown error' };
  }
}

ipcMain.handle('upload-files', async (event, files) => {
  const tasks = files.map(f => () => uploadOneFile(f));
  return runWithConcurrency(tasks, 2);
});

ipcMain.handle('choose-files', async () => {
  const win = BrowserWindow.getFocusedWindow() || mainWindow || null;
  const result = await dialog.showOpenDialog(win, {
    title: 'Choose files',
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Files', extensions: ALLOWED_EXTENSIONS },
    ],
  });
  if (result.canceled || !result.filePaths?.length) return { files: [] };
  const files = await Promise.all(result.filePaths.map(async (p) => {
    let stat;
    try {
      stat = await fs.promises.stat(p);
    } catch (err) {
      return { path: p, name: path.basename(p), size: 0, mime: mimeOf(p), error: err.code || 'STAT_FAILED' };
    }
    return { path: p, name: path.basename(p), size: stat.size, mime: mimeOf(p) };
  }));
  return { files };
});
