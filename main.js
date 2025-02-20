const { app, BrowserWindow, ipcMain, clipboard, globalShortcut, screen, session } = require('electron')
const path = require('node:path')
const robot = require('robotjs');
const axios = require('axios');
const cron = require('node-cron');
const xlsx = require('xlsx');
const fs = require('fs');
const moment = require('moment');
let isPlaying = false;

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
    width: 1500,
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
  webWindow.loadURL('https://www.ekmtc.com/index.html#/common/notice')
  //webWindow.loadURL('https://www.ekmtc.com/index.html#/schedule/leg')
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

    item.once('done', async (event, state) => {
      if (state === 'completed') {
        console.log('Download successfully');
        const lastedName = path.basename(filePath);
        let data;
        if (lastedName.includes("-")) {
          data = await convertExcel2();
        } else {
          data = await convertExcel();
        }
        try {
          await axios.post('http://localhost:3000/binapi/open-date-kmtc', data);
        } catch (error) {
          console.error('Error in send data to server:', error.response.data);
        }
      } else {
        console.log(`Download failed: ${state}`);
      }
    });
  });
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
  globalShortcut.register('CommandOrControl+Shift+F', async () => {
    await OrderKMTC();
    //convertExcel();
    //checkDateforBooking();
    //convertExcel2();
    //getOrderKMTC();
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

function unitCode(unit) {
  const unitMapping = {
    "BAGS": "B2",
    "BALES": "B&",
    "BARES": "B3",
    "BUNDLES": "12",
    "BOTTLES": "B0",
    "BOXES": "BM",
    "BULKS": "VO",
    "CAGES": "14",
    "CASKS": "19",
    "CANS": "15",
    "COILS": "24",
    "CRATES": "27",
    "CYLINDERS": "30",
    "CARTONS": "17",
    "DRUMS": "31",
    //"PANELS": "",
    "PACKAGES": "59",
    //"PACKS": ""
    "PALLETS": "61",
    "PIECES": "PC",
    "FRAMES": "39",
    "RACKS": "RK",
    "ROLLS": "71",
    //"ISOTANKS": "",
    //"IBC": "",
    "INTERMEDIATE BULK CONTAINER": "IB",
    "SACKS": "73",
    "SET": "ST",
    "SETS": "SY",
    "SHEETS": "75",
    "TANK": "TK",
    "UNITS": "UN",
    "WOODEN CASES": "7B",
  };
  return unitMapping[unit] || null;
}

async function getOrderKMTC() {
  try {
    const response = await axios.get('https://www.dadaex.cn/api/seaOrder/getKmtcOrder?status=1');
    const orders = response.data.data.map(order => {
      const startPort = order.sea_order.startPortData.nameEn;
      const endPort = order.sea_order.purposePortData.nameEn;
      const transPort = order.sea_order.uploadPortsea.nameEn;
      const endPortPier = order.sea_order.endPortPierData?.nameEn || null;
      const vessel = order.sea_order.shipName;
      const voyage = order.sea_order.voyage;
      const contacts = order.sea_order.sea_order_contacts;
      const shipName = contacts.find(contact => contact.type === false)?.master || null;
      const consigneeName = contacts.find(contact => contact.type === true)?.master || null;
      const notifierName = contacts.find(contact => contact.type === 2)?.master || null;
      const cargoType = order.sea_order.goods[0].cargoType; //return boolean true or false
      const amount = parseInt(order.sea_order.goods[0].amount).toString();
      const unit = order.sea_order.goods[0].unit;
      const grossWeight = order.sea_order.goods[0].weight;
      const measurement = order.sea_order.goods[0].volume;
      const name = order.sea_order.goods[0].name;
      const conAmount = order.sea_order.containner_vgms.length;
      const containerSize = getContainerSize(order.sea_order.containner_vgms[0].cType);
      const [conSize, conType] = containerSize ? [containerSize.slice(0, 2), containerSize.slice(2)] : [null, null];

      return { startPort, transPort, endPort, endPortPier, vessel, voyage, shipName, consigneeName, notifierName, cargoType, amount, unit, grossWeight, measurement, name, conAmount, conSize, conType };
    });

    // Ghi dữ liệu vào file
    fs.writeFileSync('./orders.json', JSON.stringify(orders, null, 2), 'utf8');

    return orders;
  } catch (error) {
    console.error('Error fetching order KMTC:', error);
  }
}



// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.

//minimize window
ipcMain.handle('minimize-window', () => {
  if (mainWindow) {
    mainWindow.minimize();
  }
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

async function getLatestExcelFile() {
  const downloadsDir = path.join(__dirname, 'downloads');
  const files = fs.readdirSync(downloadsDir);
  const excelFiles = files.filter(file => file.endsWith('.xlsx'));
  if (excelFiles.length === 0) {
    return null;
  }
  const latestFile = excelFiles
    .map(file => ({
      name: file,
      time: fs.statSync(path.join(downloadsDir, file)).mtime
    }))
    .sort((a, b) => b.time - a.time)[0];

  return path.join(downloadsDir, latestFile.name);
}

async function convertExcel() {
  const latestFilePath = await getLatestExcelFile();

  if (!latestFilePath) {
    console.error('not found excel file');
    return;
  }

  const workbook = xlsx.readFile(latestFilePath);
  const sheetNames = workbook.SheetNames;
  const firstSheetName = sheetNames[0];
  const worksheet = workbook.Sheets[firstSheetName];
  const jsonData = xlsx.utils.sheet_to_json(worksheet, { header: 1 });
  const result = [];

  for (let j = 2; j < jsonData[0].length; j++) {
    for (let i = 4; i < jsonData.length; i++) {
      const row = jsonData[i];
      const shipData = row[j];
      let parts = [];
      if (typeof shipData === 'string') {
        parts = shipData.split("\n");
      }
      //get shipName
      const shipName = parts[0];
      let route = '';
      let vessel = '';
      let voyage = '';
      if (typeof shipName === 'string') {
        const match = shipName.match(/^([A-Z0-9/]+)\s+(.+?)\s+([A-Z]*\d+[A-Z]*)$/);
        if (match) {
          route = match[1].trim();
          vessel = match[2].trim();
          voyage = match[3].trim();
        }
      }

      //get remark
      const remark = parts[1];
      let type = '';
      let dateDanger = '';
      let additionalRemark = '';
      if (typeof remark === 'string') {
        if (remark.includes('非普货')) {
          type = 'false';

          const dateMatch = remark.match(/(\d+\/\d+)/);
          if (dateMatch) {
            dateDanger = dateMatch[0];
          }
        }
        if (remark.includes('只接非普货')) {
          type = 'true';
        }
        if (remark.includes('只接')) {
          additionalRemark = remark.match(/只接[^）]*/)?.[0] || '';
        }
      }

      //get date
      const datedata = jsonData[3][j];
      const date = datedata.split(" ")[1].replace(/[()]/g, '');
      const [day, month] = date.split('/');
      const formattedDate = new Date(2025, month - 1, day);

      if (shipName && remark && type !== '' && vessel !== '') {
        result.push({ route, vessel, voyage, date, shipName, type, dateDanger, additionalRemark });
      }
    }
  }
  fs.writeFile('./data.txt', JSON.stringify(result, null, 2), (err) => {
    if (err) {
      console.error('Error writing to file', err);
    } else {
      console.log('Data written to file successfully');
    }
  });
  return result;
}

async function convertExcel2() {
  const latestFilePath = await getLatestExcelFile();
  const workbook = xlsx.readFile('./downloads/WK2-WK5.xlsx');
  const sheetNames = workbook.SheetNames;
  let excelData = [];

  const worksheet = workbook.Sheets[sheetNames[0]];
  console.log(sheetNames[0]);
  const jsonData = xlsx.utils.sheet_to_json(worksheet, { header: 1 });
  const headers = jsonData[2];

  jsonData.slice(3).forEach(row => {
    for (let week = 0; week < jsonData.length / 5; week++) {
      const routeIndex = week * 5 + 1;
      const vesselIndex = week * 5 + 2;
      const voyageIndex = week * 5 + 3;
      const dateIndex = week * 5 + 4;

      const route = row[routeIndex];
      const vessel = row[vesselIndex];
      const voyage = row[voyageIndex];
      let date = row[dateIndex];
      if (typeof date === 'number') {
        date = date.toString().replace('.', '/');
      }

      if (route && vessel && voyage && date) {
        const shipName = `${route} ${vessel} ${voyage}`;
        excelData.push({
          route,
          vessel,
          voyage,
          date,
          shipName,
          type: "false",
          dateDanger: date
        });
      }
    }
  });

  fs.writeFile('./data1.txt', JSON.stringify(excelData, null, 2), (err) => {
    if (err) {
      console.error('Error writing to file', err);
    } else {
      console.log('Data written to file successfully');
    }
  });
  return excelData;
}

async function checkDateforBooking(vessel, voyage, cargoType) {
  const latestFilePath = await getLatestExcelFile();
  const lastedName = path.basename(latestFilePath);
  let data;
  if (lastedName.includes("-")) {
    data = await convertExcel2();
  } else {
    data = await convertExcel();
  }
  for (const item of data) {
    if (item.vessel && item.vessel.includes(vessel) && item.voyage && item.voyage.includes(voyage)) {
      if (cargoType === true) {
        if (item.type === 'true') {
          console.log("date", item.date);
          return item.date;
        } else {
          console.log("dateDanger", item.dateDanger);
          return item.dateDanger;
        }
      } else {
        console.log("date", item.date);
        return item.date;
      }
    }
  }
}

async function OrderKMTC() {
  //const today = moment().format("M/D");
  const today = "2/18";
  const orders1 = await getOrderKMTC();
  const orders = [
    {
      "startPort": "SHANGHAI",
      "transPort": "HAIPHONG",
      "endPort": "HAIPHONG",
      "vessel": "SKY TIARA",
      "voyage": "2504S",
      "shipName": "SHANGHAI YNY INT'L TRANSPORTATION CO.,LTD.",
      "consigneeName": "PT.SANSAN SAUDARATEX JAYA ",
      "notifierName": "PT. BINTANG SAMUDERA ANGKASA",
      "cargoType": false,
      "amount": "50",
      "unit": "PALLETS",
      "grossWeight": "15000.000",
      "measurement": "40.000",
      "name": "3-N-ETHYL-AMINO-PHENYL\n(BETA-SULFATOETHYL)-SULFONE\nS.T.C 16 PALLETS=400 BAGS\nSET TEMPERATURE: 20C\nSET VENT: CLOSE\n\n*CSL'S TRADE REGISTER NO:0105549068426\n",
      "conAmount": 2,
      "conSize": "40",
      "conType": "HQ"
    },
    {
      "startPort": "SHANGHAI",
      "transPort": "HAIPHONG",
      "endPort": "HAIPHONG",
      "vessel": "SKY TIARA",
      "voyage": "2503S",
      "shipName": "SHANGHAI YNY INT'L TRANSPORTATION CO.,LTD.",
      "consigneeName": "PT.SANSAN SAUDARATEX JAYA ",
      "notifierName": "PT. BINTANG SAMUDERA ANGKASA",
      "cargoType": false,
      "amount": "50",
      "unit": "PACKAGES",
      "grossWeight": "15000.000",
      "measurement": "40.000",
      "name": "FABRIC",
      "conAmount": 2,
      "conSize": "40",
      "conType": "HQ"
    },
    {
      "startPort": "SHANGHAI",
      "transPort": "HAIPHONG",
      "endPort": "HAIPHONG",
      "vessel": "SKY TIARA",
      "voyage": "2504S",
      "shipName": "SHANGHAI YNY INT'L TRANSPORTATION CO.,LTD.",
      "consigneeName": "PT.SANSAN SAUDARATEX JAYA ",
      "notifierName": "PT. BINTANG SAMUDERA ANGKASA",
      "cargoType": true,
      "amount": "50",
      "unit": "PACKAGES",
      "grossWeight": "15000.000",
      "measurement": "40.000",
      "name": "FABRIC",
      "conAmount": 2,
      "conSize": "40",
      "conType": "HQ"
    },
    {
      "startPort": "SHANGHAI",
      "transPort": "HAIPHONG",
      "endPort": "HAIPHONG",
      "vessel": "SKY TIARA",
      "voyage": "2505S",
      "shipName": "SHANGHAI YNY INT'L TRANSPORTATION CO.,LTD.",
      "consigneeName": "PT.SANSAN SAUDARATEX JAYA ",
      "notifierName": "PT. BINTANG SAMUDERA ANGKASA",
      "cargoType": false,
      "amount": "50",
      "unit": "PACKAGES",
      "grossWeight": "15000.000",
      "measurement": "40.000",
      "name": "FABRIC",
      "conAmount": 2,
      "conSize": "40",
      "conType": "HQ"
    }
  ]
  for (const order of orders) {
    const date = await checkDateforBooking(order.vessel, order.voyage, order.cargoType);
    if (date === today) {
      console.log("booking today");
      await playAllActions(order);
    } else {
      console.log("booking not today");
    }
  }
}

async function playAllActions(order) {
  const actionDelay = 3000;

  const bookingWindow = new BrowserWindow({
    width: 1500,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    },
    x: 0,
    y: 0
  });
  bookingWindow.loadURL('https://www.ekmtc.com/index.html#/schedule/leg');
  await new Promise(resolve => setTimeout(resolve, 5000));
  //return { startPort, transPort, endPort,vessel, voyage, shipName, consigneeName, notifierName, cargoType, amount, unit, grossWeight, measurement, name, conSize, conAmount };
  try {
    for (const action of loginActions) {
      await executeAction(action, 2000);
    }
    await new Promise(resolve => setTimeout(resolve, actionDelay));
    //select port
    await bookingWindow.webContents.executeJavaScript(`
      let startPortInput = document.querySelectorAll("#autocomplete-form-input")[0];
      startPortInput.value = "${order.startPort}";
      startPortInput.dispatchEvent(new Event('input', { bubbles: true }));
      setTimeout(() => {
        let keyboardEvent = new KeyboardEvent("keydown", {
          key: "ArrowDown",
          bubbles: true,
          cancelable: true,
        });
        startPortInput.dispatchEvent(keyboardEvent);
      }, 2000);
      setTimeout(() => {
        let enterEvent = new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
        });
        startPortInput.dispatchEvent(enterEvent);
      }, 1000);
    `)
    await new Promise(resolve => setTimeout(resolve, 5000));
    //select end port
    await bookingWindow.webContents.executeJavaScript(`
      let endPortInput = document.querySelectorAll("#autocomplete-form-input")[1];
      endPortInput.value = "${order.endPort}";
      endPortInput.dispatchEvent(new Event('input', { bubbles: true }));
      setTimeout(() => {
        let keyboardEvent = new KeyboardEvent("keydown", {
          key: "ArrowDown",
          bubbles: true,
          cancelable: true,
        });
        endPortInput.dispatchEvent(keyboardEvent);
      }, 2000);
      setTimeout(() => {
        let enterEvent = new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
        });
        endPortInput.dispatchEvent(enterEvent);
      }, 1000);
    `)
    //select vessel
    await new Promise(resolve => setTimeout(resolve, 5000));
    await bookingWindow.webContents.executeJavaScript(`
      document.querySelectorAll('a.button.blue.sh')[0].click()
    `)
    await new Promise(resolve => setTimeout(resolve, 10000));
    //check voyage
    const checkVoyage = await bookingWindow.webContents.executeJavaScript(`
      Array.from(document.querySelectorAll('a.td_underline'))
        .filter(el => el.innerText.includes('${order.vessel}') && el.innerText.includes('${order.voyage}'))
        .map(el => el.innerText);
    `)
    if (checkVoyage.length === 0) {
      await bookingWindow.webContents.executeJavaScript(`
        document.getElementsByClassName('next')[0].click();
      `);
      await new Promise(resolve => setTimeout(resolve, 5000));
      const checkVoyageNext = await bookingWindow.webContents.executeJavaScript(`
        Array.from(document.querySelectorAll('a.td_underline'))
        .filter(el => el.innerText.includes('${order.vessel}') && el.innerText.includes('${order.voyage}'))
        .map(el => el.innerText);
      `);
      if (checkVoyageNext.length === 0) {
        console.log("not found vessel");
        return;
      }
    }
    await new Promise(resolve => setTimeout(resolve, 5000));
    //check color of vessel
    const color = await bookingWindow.webContents.executeJavaScript(`
      let links = document.querySelectorAll('a');
      let foundColor = null;
      async function checkVessel() {
        for (let i = 0; i < links.length; i++) {
          if (links[i].textContent.trim() === "${order.vessel}") {
            foundColor = window.getComputedStyle(links[i]).color;
            if (foundColor === 'rgb(0, 131, 223)') {
              links[i].click();
              await new Promise(resolve => setTimeout(resolve, 5000));
              const vesselName = Array.from(document.querySelectorAll('a.td_underline'))
                .filter(el => el.innerText.includes('${order.vessel}'))
              const visibleElements = vesselName.filter(el => {
                const rect = el.getBoundingClientRect();
                const style = window.getComputedStyle(el);
                return el.offsetParent !== null &&
                  rect.width > 0 && rect.height > 0 &&
                  style.display !== 'none' &&
                  style.visibility !== 'hidden' &&
                  style.opacity !== '0';
              });
              console.log(visibleElements[0].innerText);
              console.log('${order.voyage}');
              if (visibleElements[0].innerText.includes('${order.voyage}')) {
                console.log("found vessel");
                //return true;
                break;
              }
            }
          } else {
            console.log("close");
          }
        }
        return foundColor;
      };
      checkVessel();
    `);
    console.log(color);
    //click booking
    if (color === 'rgb(0, 131, 223)') {
      await new Promise(resolve => setTimeout(resolve, 10000));
      await bookingWindow.webContents.executeJavaScript(`
        Array.from(document.querySelectorAll("a.button.blue.lg"))
          .filter(el => el.textContent.trim() === "Booking")[0].click();
      `)

      await bookingWindow.webContents.executeJavaScript('window.scrollTo({ top: 0, behavior: "smooth" });');
      //type ship name
      await new Promise(resolve => setTimeout(resolve, 10000));
      await bookingWindow.webContents.executeJavaScript(`
        let shprCstEnm = document.getElementById("shprCstEnm");
        shprCstEnm.focus();
        shprCstEnm.value = "${order.shipName}";
      `)
      robot.keyTap('tab');
      //type cnee name
      await new Promise(resolve => setTimeout(resolve, actionDelay));
      await bookingWindow.webContents.executeJavaScript(`
        let cneCstEnm = document.getElementById("cneCstEnm");
        cneCstEnm.focus();
        cneCstEnm.value = "${order.consigneeName}";
      `)
      robot.keyTap('tab');
      //type notifier name
      await new Promise(resolve => setTimeout(resolve, actionDelay));
      await bookingWindow.webContents.executeJavaScript(`
        let ntifCstEnm = document.getElementById("ntifCstEnm");
        ntifCstEnm.focus();
        ntifCstEnm.value = "${order.notifierName}";
      `)
      robot.keyTap('tab');
      await new Promise(resolve => setTimeout(resolve, actionDelay));
      await bookingWindow.webContents.executeJavaScript(`
        let cnePicNm = document.getElementById("cnePicNm");
        cnePicNm.focus();
        cnePicNm.value = "1";
      `)
      robot.keyTap('tab');
      //type cnee name
      await new Promise(resolve => setTimeout(resolve, actionDelay));
      await bookingWindow.webContents.executeJavaScript(`
        let cnePicTelNo = document.getElementById("cnePicTelNo");
        cnePicTelNo.focus();
        cnePicTelNo.value = "1";
      `)
      robot.keyTap('tab');
      //type cnee fax
      await new Promise(resolve => setTimeout(resolve, actionDelay));
      await bookingWindow.webContents.executeJavaScript(`
        let cnePicFaxNo = document.getElementById("cnePicFaxNo");
        cnePicFaxNo.focus();
        cnePicFaxNo.value = "1";
      `)
      robot.keyTap('tab');
      //type cnee email
      await new Promise(resolve => setTimeout(resolve, actionDelay));
      await bookingWindow.webContents.executeJavaScript(`
        let cnePicEmlAddr = document.getElementById("cnePicEmlAddr");
        cnePicEmlAddr.focus();
      `)
      robot.typeString("JASMINE@SFYF.CN");
      robot.keyTap('tab');
      //select type danger or not
      await new Promise(resolve => setTimeout(resolve, actionDelay));
      if(order.cargoType !== true){
        await bookingWindow.webContents.executeJavaScript(`
          document.getElementById('chemicalY').click()
        `)
      }else{
        await bookingWindow.webContents.executeJavaScript(`
          document.getElementById('chemicalN').click()
        `)
      }
      //type amount
      await new Promise(resolve => setTimeout(resolve, actionDelay));
      await bookingWindow.webContents.executeJavaScript(`
        let pkgQty = document.getElementById("pkgQty");
        pkgQty.focus();
      `)
      await new Promise(resolve => setTimeout(resolve, 1000));
      robot.typeString(order.amount);
      robot.keyTap('tab');
      //select unit
      await new Promise(resolve => setTimeout(resolve, actionDelay));
      const unit = unitCode(order.unit);
      await bookingWindow.webContents.executeJavaScript(`
        let pkgCd = document.getElementById("pkgCd");
        pkgCd.value = "${unit}";
        const event = new Event('change');
        pkgCd.dispatchEvent(event);
      `)
      //type gross weight
      await new Promise(resolve => setTimeout(resolve, actionDelay));
      await bookingWindow.webContents.executeJavaScript(`
        let grsWt = document.getElementById("grsWt");
        grsWt.focus();
      `)
      await new Promise(resolve => setTimeout(resolve, 1000));
      robot.typeString(order.grossWeight);
      robot.keyTap('tab');
      //type measurement
      await new Promise(resolve => setTimeout(resolve, actionDelay));
      await bookingWindow.webContents.executeJavaScript(`
        let grsCbm = document.getElementById("grsCbm");
        grsCbm.focus();
      `)
      await new Promise(resolve => setTimeout(resolve, 1000));
      robot.typeString(order.measurement);
      robot.keyTap('tab');
      await new Promise(resolve => setTimeout(resolve, actionDelay));
      const commondity = order.name;
      console.log(commondity);
      await bookingWindow.webContents.executeJavaScript(`
        let commondity = document.getElementById("autocomplete-form-input");
        commondity.focus();
        commondity.value = "${commondity}";
      `)
      robot.keyTap('enter');
      
    } else if (color === 'rgb(220, 88, 78)') {
      console.log("vessel closed");
    } else {
      console.log("not found vessel");
    }

  } catch (error) {
    console.error('Error in playAllActions:', error);
  } finally {
    console.log("close booking window");
    await new Promise(resolve => setTimeout(resolve, 15000));
    bookingWindow.close();
  }
}

// cron.schedule('* * * * *', () => {
//   dowloadExcel();
// });


ipcMain.handle('play-all-actions', async (event) => {
  const bookingWindow = new BrowserWindow({
    width: 1500,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    },
    x: 0,
    y: 0
  });
  bookingWindow.loadURL('https://www.ekmtc.com/index.html#/schedule/leg');

  await new Promise(resolve => setTimeout(resolve, 2000));

  await bookingWindow.webContents.executeJavaScript('window.scrollTo({ top: 0, behavior: "smooth" });');
  const actionDelay = 3000;
  // const [year, month, day] = formData.date.split('-').map(Number);
  // const dateCoords = getDateCoordinates(day, month, year);
  // const yearCoords = yearindex[year - 2024];
  // const monthCoords = monthindex[month - 1];
  for (const action of loginActions) {
    await executeAction(action, actionDelay);
  }
  await new Promise(resolve => setTimeout(resolve, 2000));
  //select port
  await bookingWindow.webContents.executeJavaScript(`
    let startPortInput = document.querySelectorAll("#autocomplete-form-input")[0];
    startPortInput.value = "Shanghai, China (SHA)";
    startPortInput.dispatchEvent(new Event('input', { bubbles: true }));
    setTimeout(() => {
      let keyboardEvent = new KeyboardEvent("keydown", {
        key: "ArrowDown",
        bubbles: true,
        cancelable: true,
      });
      startPortInput.dispatchEvent(keyboardEvent);
    }, 2000);
    setTimeout(() => {
      let enterEvent = new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        cancelable: true,
      });
      startPortInput.dispatchEvent(enterEvent);
    }, 1000);
  `)
  await new Promise(resolve => setTimeout(resolve, 5000));
  //select end port
  await bookingWindow.webContents.executeJavaScript(`
    let endPortInput = document.querySelectorAll("#autocomplete-form-input")[1];
    endPortInput.value = "Haiphong, Vietnam (HPH)";
    endPortInput.dispatchEvent(new Event('input', { bubbles: true }));
    setTimeout(() => {
      let keyboardEvent = new KeyboardEvent("keydown", {
        key: "ArrowDown",
        bubbles: true,
        cancelable: true,
      });
      endPortInput.dispatchEvent(keyboardEvent);
    }, 2000);
    setTimeout(() => {
      let enterEvent = new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        cancelable: true,
      });
      endPortInput.dispatchEvent(enterEvent);
    }, 1000);
  `)
  await new Promise(resolve => setTimeout(resolve, 5000));
  await bookingWindow.webContents.executeJavaScript(`
    document.querySelectorAll('a.button.blue.sh')[0].click()
  `)
  await new Promise(resolve => setTimeout(resolve, 5000));
  const checkVessel = await bookingWindow.webContents.executeJavaScript(`
    Array.from(document.querySelectorAll('a.td_underline'))
      .filter(el => el.innerText.includes('SKY TIARA') && el.innerText.includes('2504S'))
      .map(el => el.innerText);
  `)
  if (checkVessel.length === 0) {
    await bookingWindow.webContents.executeJavaScript(`
      document.getElementsByClassName('next')[0].click();
    `);
    await new Promise(resolve => setTimeout(resolve, 5000));
    const checkVesselNext = await bookingWindow.webContents.executeJavaScript(`
      Array.from(document.querySelectorAll('a.td_underline'))
      .filter(el => el.innerText.includes('SKY TIARA') && el.innerText.includes('2504S'))
      .map(el => el.innerText);
    `);
    if (checkVesselNext.length === 0) {
      console.log("not found vessel");
    }
  }
  //check color of vessel
  const color = await bookingWindow.webContents.executeJavaScript(`
    let links = document.querySelectorAll('a');
    let foundColor = null;
    links.forEach(link => {
      if (link.textContent.trim() === "SKY TIARA") {
        foundColor = window.getComputedStyle(link).color;
        if(foundColor === 'rgb(0, 131, 223)'){
          link.click();
          setTimeout(() => {
            const vesselName = Array.from(document.querySelectorAll('a.td_underline'))
              .filter(el => el.innerText.includes('SKY TIARA') )
          const visibleElements = vesselName.filter(el => {
            const rect = el.getBoundingClientRect();
            const style = window.getComputedStyle(el);
            return el.offsetParent !== null &&
                  rect.width > 0 && rect.height > 0 &&
                  style.display !== 'none' &&
                  style.visibility !== 'hidden' &&
                  style.opacity !== '0';
          });
          if(visibleElements[0].innerText.includes('2504S')){
              return true;
            }
          }, 5000);
        } else {
          console.log("close");
        } 
      }
    });
    foundColor;
  `);
  console.log(color);
  if (color === 'rgb(0, 131, 223)') {
    await new Promise(resolve => setTimeout(resolve, 10000));
    await bookingWindow.webContents.executeJavaScript(`
      Array.from(document.querySelectorAll("a.button.blue.lg"))
        .filter(el => el.textContent.trim() === "Booking")[0].click();
    `)
  } else if (color === 'rgb(220, 88, 78)') {
    console.log("vessel closed");
  } else {
    console.log("not found vessel");
  }

  await new Promise(resolve => setTimeout(resolve, 10000));
  await bookingWindow.webContents.executeJavaScript(`
    let shprCstEnm = document.getElementById("shprCstEnm");
    shprCstEnm.focus();
    shprCstEnm.value = "1";
  `)
  robot.keyTap('tab');

  await new Promise(resolve => setTimeout(resolve, actionDelay));
  await bookingWindow.webContents.executeJavaScript(`
    let cneCstEnm = document.getElementById("cneCstEnm");
    cneCstEnm.focus();
    cneCstEnm.value = "1";
  `)
  robot.keyTap('tab');

  await new Promise(resolve => setTimeout(resolve, actionDelay));
  await bookingWindow.webContents.executeJavaScript(`
    let ntifCstEnm = document.getElementById("ntifCstEnm");
    ntifCstEnm.focus();
    ntifCstEnm.value = "1";
  `)
  robot.keyTap('tab');

  await new Promise(resolve => setTimeout(resolve, actionDelay));
  await bookingWindow.webContents.executeJavaScript(`
    let cnePicNm = document.getElementById("cnePicNm");
    cnePicNm.focus();
    cnePicNm.value = "1";
  `)
  robot.keyTap('tab');

  await new Promise(resolve => setTimeout(resolve, actionDelay));
  await bookingWindow.webContents.executeJavaScript(`
    let cnePicTelNo = document.getElementById("cnePicTelNo");
    cnePicTelNo.focus();
    cnePicTelNo.value = "1";
  `)
  robot.keyTap('tab');

  await new Promise(resolve => setTimeout(resolve, actionDelay));
  await bookingWindow.webContents.executeJavaScript(`
    let cnePicFaxNo = document.getElementById("cnePicFaxNo");
    cnePicFaxNo.focus();
    cnePicFaxNo.value = "1";
  `)
  robot.keyTap('tab');

  await new Promise(resolve => setTimeout(resolve, actionDelay));
  await bookingWindow.webContents.executeJavaScript(`
    let cnePicEmlAddr = document.getElementById("cnePicEmlAddr");
    cnePicEmlAddr.focus();
    cnePicEmlAddr.value = "JASMINE@SFYF.CN";
  `)
  robot.keyTap('tab');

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