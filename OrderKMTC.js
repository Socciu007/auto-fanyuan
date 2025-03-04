const { app, BrowserWindow, ipcMain, clipboard, globalShortcut, screen, session, dialog } = require('electron')
const path = require('node:path')
const robot = require('robotjs');
const axios = require('axios');
const cron = require('node-cron');
const xlsx = require('xlsx');
const fs = require('fs');
const moment = require('moment');

let loginActions = [
    { type: 'click', x: 1369, y: 87 },
    { type: 'click', x: 1140, y: 174 },
    { type: 'text', content: "SFYC011" },
    { type: 'click', x: 1140, y: 202 },
    { type: 'text', content: "Aa12345678" },
    { type: 'click', x: 1280, y: 266 },
  ];

function portMapping(port, endPortPier) {
    const portMapping = {
      "BANGKOK": "Bangkok, Thailand (BKK)",
      "BOMBAY": "Mumbai, India (BOM)",
      "CALCUTTA": "Kolkata, India (CCU)",
      "INCHON": "Incheon, Korea (ICN)",
      "LAT KRABANG": "Latkrabang, Thailand (LKB)",
    };
  
    if (port === "PORT KELANG" && endPortPier) {
      if (endPortPier === "NORTH") {
        return "Port Kelang Northport, Malaysia (PKG)"
      } else if (endPortPier === "WEST") {
        return "Port Kelang Westport, Malaysia (PKW)"
      }
    }
    return portMapping[port] || port;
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
        const ebNo = order.sea_order.ebNo;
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
        const paymentType = order.sea_order.freightTerms;
        const appointNumber = order.sea_order.appointNub;
        const cargoType = order.sea_order.goods[0].cargoType; //return boolean true or false
        const amount = parseInt(order.sea_order.goods[0].amount).toString();
        const unit = order.sea_order.goods[0].unit;
        const grossWeight = order.sea_order.goods[0].weight;
        const measurement = order.sea_order.goods[0].volume;
        const name = order.sea_order.goods[0].name;
        const conAmount = order.sea_order.containner_vgms.length;
        const containerInfo = processContainerTypes(order.sea_order.containner_vgms);
        const santou = order.sea_order.goods[0].shantou;
        const routeCode = order.routeCode;
  
        return { ebNo, startPort, transPort, endPort, endPortPier, vessel, voyage, routeCode, shipName, consigneeName, notifierName, paymentType, appointNumber, cargoType, amount, unit, grossWeight, measurement, name, conAmount, containerInfo, santou };
      });
  
      // Ghi dữ liệu vào file
      fs.writeFileSync('./orders.json', JSON.stringify(orders, null, 2), 'utf8');
  
      return orders;
    } catch (error) {
      console.error('Error fetching order KMTC:', error);
    }
  }
  
  function processContainerTypes(containner_vgms) {
    const containerTypeMap = {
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
  
    // Đếm số lượng mỗi loại container
    const containerCounts = {};
    let selfCon = false;
    containner_vgms.forEach(container => {
      if (containerCounts[container.cType]) {
        containerCounts[container.cType]++;
      } else {
        containerCounts[container.cType] = 1;
      }
      if (container.self === true) {
        selfCon = true;
      }
    });
  
    // Chuyển đổi thành format mong muốn
    const result = [];
    for (const [cType, count] of Object.entries(containerCounts)) {
      const containerCode = containerTypeMap[cType] || 'Unknown';
      const conSize = containerCode.slice(0, 2);
      const containerType = containerCode.slice(2);
  
      result.push({
        conSize,
        containerType,
        quantity: count,
        selfCon: selfCon
      });
    }
  
    return result;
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
          const excelLink = Array.from(excelPost).filter(a => a.textContent.includes("WK")); 
          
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
  
  async function getVesselSchedule(actualMonth, actualYear, startPort, endPort, endArea) {
    try {
      const response = await axios.get('https://vn.dadaex.cn/api/jackapi/test', {
        params: {
          startDate: `${actualYear}-${actualMonth}-01`,
          startPort: startPort,
          startArea: startPort,
          startCtr: 'CHINA',
          endPort: endPort,
          endArea: endArea,
          endCtr: '',
          company: 'KMTC'
        }
      });
      return response.data.data;
  
    } catch (error) {
      console.error('Error:', error);
      return null;
    }
  }
  
  async function getMonthSchedule(startPort, endPort, endArea = '', vessel, voyage) {
    const moment = require('moment');
    const currentMonth = moment().month() + 1;
    for (let i = 0; i < 3; i++) {
      const month = currentMonth + i;
      const year = moment().year();
      const actualMonth = month > 12 ? month - 12 : month;
      const actualYear = month > 12 ? year + 1 : year;
      const formattedMonth = actualMonth.toString().padStart(2, '0');
      const schedule = await getVesselSchedule(
        formattedMonth,
        actualYear,
        startPort, 
        endPort, 
        endArea, 
      );
      if (schedule) {   
        const matchingVessel = schedule.find(item =>
          item.ship_name === vessel &&
          item.voyage === voyage
        );
  
        if (matchingVessel) {
          const etdMonth = moment(matchingVessel.etd).format('MM');
          console.log(etdMonth);
          return etdMonth;
        }
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  
    return null;
  }
  
  async function fetchVesselSchedule(vessel, voyage) {
    try {
      vessel = vessel.replace(/ /g, '+');
      const code = await axios.get(`https://api.ekmtc.com/schedule/schedule/vessel/search-vessel?vslNm=${vessel}`, {
        headers: {
          'Accept': 'application/json, text/plain, */*',
          'Accept-Language': 'en-US,en;q=0.9',
          'Connection': 'keep-alive',
          'Origin': 'https://www.ekmtc.com',
          'Referer': 'https://www.ekmtc.com/',
          'Sec-Fetch-Dest': 'empty',
          'Sec-Fetch-Mode': 'cors',
          'Sec-Fetch-Site': 'same-site',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',
          'sec-ch-ua': '"Not(A:Brand";v="99", "Google Chrome";v="133", "Chromium";v="133"',
          'sec-ch-ua-mobile': '?0',
          'sec-ch-ua-platform': '"Windows"',
          'selected-profile': '{}',
          'service-ctrcd': 'CN',
          'service-lang': 'CHN',
          'service-path': '#/schedule/vessel'
        }
      });
      console.log(code.data[0].cd);
      const response = await axios.get(`https://api.ekmtc.com/schedule/schedule/vessel/search-schedule?vslNm=${vessel}&vslCd=${code.data[0].cd}&vslVoy=${voyage}`, {
        headers: {
          'Accept': 'application/json, text/plain, */*',
          'Accept-Language': 'en-US,en;q=0.9',
          'Connection': 'keep-alive',
          'Origin': 'https://www.ekmtc.com',
          'Referer': 'https://www.ekmtc.com/',
          'Sec-Fetch-Dest': 'empty',
          'Sec-Fetch-Mode': 'cors',
          'Sec-Fetch-Site': 'same-site',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',
          'sec-ch-ua': '"Not(A:Brand";v="99", "Google Chrome";v="133", "Chromium";v="133"',
          'sec-ch-ua-mobile': '?0',
          'sec-ch-ua-platform': '"Windows"',
          'selected-profile': '{}',
          'service-ctrcd': 'CN',
          'service-lang': 'CHN',
          'service-path': '#/schedule/vessel'
        }
      });
  
      const shanghaiSchedules = response.data.vesselScheduleList.filter(schedule => schedule.portNm === 'SHANGHAI');
      const departureMonths = shanghaiSchedules.map(schedule => {
        const apoDate = schedule.dpoDt;
        return apoDate.substring(4, 6);
      });
  
      console.log(departureMonths[0]);
      return departureMonths[0];
    } catch (error) {
      console.error('Error fetching vessel schedule:', error);
      return null;
    }
  }
  
  async function checkDateforBooking(vessel, voyage, cargoType) {
    try {
      const response = await axios.get(`https://vn.dadaex.cn/api/binapi/get-date-kmtc`);
      const data = response.data.data;
      for (const item of data) {
        // if (item.vessel && item.vessel.includes(vessel) && item.voyage && item.voyage.includes(voyage)) {
        //   if (cargoType === true) {
        //     if (item.type === 'true') {
        //       return item.date;
        //     } else {
        //       return item.dateDanger;
        //     }
        //   } else {
        //     if (item.type === false) {
        //       return item.date;
        //     }
        //   }
        // }
        if (item.vessel && item.vessel.includes(vessel) && item.voyage && item.voyage.includes(voyage) && cargoType === false) {
          if (item.type === false) {
            return item.date;
          }
        }
      }
    } catch (error) {
      console.error('Error checking date for booking:', error);
      return null;
    }
  }
  
  async function OrderKMTC() {
    console.log("OrderKMTC");
    const orders = await getOrderKMTC();
    // const orders = [
    //   {
    //     "startPort": "SHANGHAI",
    //     "transPort": "NINGBO",
    //     "endPort": "NINGBO",
    //     "vessel": "SITC QIMING",
    //     "voyage": "2506S",
    //     "shipName": "SHANGHAI YNY INT'L TRANSPORTATION CO.,LTD.",
    //     "consigneeName": "PT.SANSAN SAUDARATEX JAYA ",
    //     "notifierName": "PT. BINTANG SAMUDERA ANGKASA",
    //     "cargoType": false,
    //     "amount": "50",
    //     "unit": "PALLETS",
    //     "grossWeight": "15000.000",
    //     "measurement": "40.000",
    //     "name": "FABRIC",
    //     "conAmount": 2,
    //     "conSize": "40",
    //     "conType": "FR",
    //     "selfCon": false,
    //     "santou": "N/M"
    //   }
    // ]
    const today = moment()
    for (const order of orders) {
      const date = await checkDateforBooking(order.vessel, order.voyage, order.cargoType);
      const datemoment = moment(date, "M/D");
      if (today.isAfter(datemoment)) {
        console.log("booking today", date);
        await playAllActions(order);
      } else {
        console.log("booking not today");
      }
    }
  }
  
  async function waitForLoadingToDisappear(callback, timeout = 20000, bookingWindow) {
    const startTime = Date.now();
    const checkInterval = setInterval(async () => {
      try {
        await new Promise(resolve => setTimeout(resolve, 1000));
        const loadingCount = await bookingWindow.webContents.executeJavaScript(`
          document.getElementsByClassName('loading_wrap').length;
        `);
        if (loadingCount === 0) {
          clearInterval(checkInterval);
          callback();
        } else if (Date.now() - startTime > timeout) {
          clearInterval(checkInterval);
          console.warn("timeout");
          callback();
        }
      } catch (error) {
        console.error('Error checking loading elements:', error);
        clearInterval(checkInterval);
        callback();
      }
    }, 500);
  }
  
  async function playAllActions(order) {
    order = {
        "ebNo": "FYEB075493-105584",
        "startPort": "SHANGHAI",
        "transPort": "HOCHIMINH",
        "endPort": "HOCHIMINH",
        "endPortPier": "CAT LAI",
        "vessel": "POS LAEMCHABANG",
        "voyage": "1018W",
        "routeCode": "VTX",
        "shipName": "ASIAN LINES SHIPPING COMPANY LIMITED",
        "consigneeName": "#0309962080\nWPC VIETNAM CO., LTD",
        "notifierName": "#0309962080\nWPC VIETNAM CO., LTD",
        "paymentType": false,
        "appointNumber": "",
        "cargoType": false,
        "amount": "53",
        "unit": "CARTONS",
        "grossWeight": "101600.000",
        "measurement": "75.000",
        "name": "CONSOL",
        "conAmount": 5,
        "containerInfo": [
          {
            "conSize": "20",
            "containerType": "GP",
            "quantity": 2,
            "selfCon": false
          },
          {
            "conSize": "40",
            "containerType": "HQ",
            "quantity": 3,
            "selfCon": false
          }
        ],
        "santou": "N/M"
      }
    const actionDelay = 3000;
    console.log(order.startPort, order.endPort, order.endPortPier, order.vessel, order.voyage);
    let monthBooking = null;
    if(order.endPort === "PORT KELANG") {
        monthBooking = await getMonthSchedule(order.startPort, order.endPort, order.endPortPier, order.vessel, order.voyage);
    } else {
        monthBooking = await getMonthSchedule(order.startPort, order.endPort, '', order.vessel, order.voyage);
    }

    if (monthBooking === null) {
      await dialog.showMessageBox({
        type: 'info',
        title: 'Message',
        message: 'Cannot find vessel schedule'
      });
      return;
    }
  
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
    //return { startPort, transPort, endPort,vessel, voyage, shipName, consigneeName, notifierName, cargoType, amount, unit, grossWeight, measurement, name, conSize, conAmount };
    try {
      await waitForLoadingToDisappear(() => {
      }, 20000, bookingWindow);
  
      await new Promise(resolve => setTimeout(resolve, 1000));
  
      for (const action of loginActions) {
        await executeAction(action, 1000);
      }
      await new Promise(resolve => setTimeout(resolve, 5000));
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
      await new Promise(resolve => setTimeout(resolve, actionDelay));
      //select end port
      await bookingWindow.webContents.executeJavaScript(`
        let endPortInput = document.querySelectorAll("#autocomplete-form-input")[1];
        endPortInput.value = "${portMapping(order.endPort, order.endPortPier)}";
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
      await new Promise(resolve => setTimeout(resolve, actionDelay));
      await bookingWindow.webContents.executeJavaScript(`
        document.querySelectorAll('a.button.blue.sh')[0].click()
      `)
      await waitForLoadingToDisappear(() => {
      }, 20000, bookingWindow);
      await new Promise(resolve => setTimeout(resolve, actionDelay));
      bookingWindow.webContents.executeJavaScript(`
        if (document.getElementsByClassName('e-alert-set1-btn1').length > 0) {
          document.getElementsByClassName('e-alert-set1-btn1')[0].click();
        } 
      `);
      bookingWindow.webContents.executeJavaScript(`
        window.scrollBy({ top: 500, behavior: 'smooth' });
      `)
      //check voyage
      const currentMonth = moment().format('MM');
  
      if (monthBooking > currentMonth) {
        for (let i = 0; i < monthBooking - currentMonth; i++) {
          await bookingWindow.webContents.executeJavaScript(`
            document.getElementsByClassName('next')[0].click();
          `);
          await new Promise(resolve => setTimeout(resolve, actionDelay));
        }
      }
      await new Promise(resolve => setTimeout(resolve, actionDelay));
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
                await new Promise(resolve => setTimeout(resolve, 3000));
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
                  return foundColor;
                }
              }
            } else {
              console.log("close");
            }
          }
          return false;
        };
        checkVessel();
      `);
      console.log(color);
      //click booking
      if (color === 'rgb(0, 131, 223)') {
        await new Promise(resolve => setTimeout(resolve, 5000));
        await bookingWindow.webContents.executeJavaScript(`
          Array.from(document.querySelectorAll("a.button.blue.lg"))
            .filter(el => el.textContent.trim() === "Booking")[0].click();
        `)
  
        await waitForLoadingToDisappear(() => {
        }, 20000, bookingWindow);
  
        await bookingWindow.webContents.executeJavaScript('window.scrollTo({ top: 0, behavior: "smooth" });');
        //type ship name
        await new Promise(resolve => setTimeout(resolve, actionDelay));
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
          cneCstEnm.value = "${order.consigneeName.replace(/\n/g, ' ')}";
        `)
        robot.keyTap('tab');
        //type notifier name
        await new Promise(resolve => setTimeout(resolve, actionDelay));
        await bookingWindow.webContents.executeJavaScript(`
          let ntifCstEnm = document.getElementById("ntifCstEnm");
          ntifCstEnm.focus();
          ntifCstEnm.value = "${order.notifierName.replace(/\n/g, ' ')}";
        `)
        robot.keyTap('tab');
        await new Promise(resolve => setTimeout(resolve, actionDelay));
        await bookingWindow.webContents.executeJavaScript(`
          let cnePicNm = document.getElementById("cnePicNm");
          cnePicNm.focus();
        `)
        await executeAction({ type: 'text', content: "1" }, 2000);
        //type cnee name
        await bookingWindow.webContents.executeJavaScript(`
          let cnePicTelNo = document.getElementById("cnePicTelNo");
          cnePicTelNo.focus();
        `)
        await executeAction({ type: 'text', content: "1" }, 2000);
        //type cnee fax
        await bookingWindow.webContents.executeJavaScript(`
          let cnePicFaxNo = document.getElementById("cnePicFaxNo");
          cnePicFaxNo.focus();
        `)
        await executeAction({ type: 'text', content: "1" }, 2000);
        //type cnee email
        await bookingWindow.webContents.executeJavaScript(`
          let cnePicEmlAddr = document.getElementById("cnePicEmlAddr");
          cnePicEmlAddr.focus();
        `)
        await executeAction({ type: 'text', content: "JASMINE@SFYF.CN" }, 2000);
        //select type danger or not
        await new Promise(resolve => setTimeout(resolve, actionDelay));
        if (order.cargoType === true) {
          await bookingWindow.webContents.executeJavaScript(`
            document.getElementById('chemicalY').click()
          `)
        } else {
          await bookingWindow.webContents.executeJavaScript(`
            document.getElementById('chemicalN').click()
          `)
        }
        if (order.paymentType === true) {
          await bookingWindow.webContents.executeJavaScript(`
            let frtPncCd = document.getElementById('frtPncCd');
            frtPncCd.value = "C";
            frtPncCd.dispatchEvent(event);
          `)
          await new Promise(resolve => setTimeout(resolve, 1000));
          await bookingWindow.webContents.executeJavaScript(`
            let soNo = document.getElementById('soNo');
            soNo.focus();
          `)
          await executeAction({ type: 'text', content: order.appointNumber }, 1000);
        }
        //type amount
        await new Promise(resolve => setTimeout(resolve, actionDelay));
        await bookingWindow.webContents.executeJavaScript(`
          let pkgQty = document.getElementById("pkgQty");
          pkgQty.focus();
        `)
        await new Promise(resolve => setTimeout(resolve, 1000));
        await executeAction({ type: 'text', content: order.amount }, 1000);
        robot.keyTap('tab');
        //select unit
        await new Promise(resolve => setTimeout(resolve, actionDelay));
        const unit = unitCode(order.unit);
        await bookingWindow.webContents.executeJavaScript(`
          let pkgCd = document.getElementById("pkgCd");
          pkgCd.value = "${unit}";
          pkgCd.dispatchEvent(event);
        `)
        //type gross weight
        await new Promise(resolve => setTimeout(resolve, actionDelay));
        await bookingWindow.webContents.executeJavaScript(`
          let grsWt = document.getElementById("grsWt");
          grsWt.focus();
        `)
        await new Promise(resolve => setTimeout(resolve, 1000));
        await executeAction({ type: 'text', content: order.grossWeight }, 1000);
        robot.keyTap('tab');
        //type measurement
        await new Promise(resolve => setTimeout(resolve, actionDelay));
        await bookingWindow.webContents.executeJavaScript(`
          let grsCbm = document.getElementById("grsCbm");
          grsCbm.focus();
        `)
        await new Promise(resolve => setTimeout(resolve, 1000));
        await executeAction({ type: 'text', content: order.measurement }, 1000);
        robot.keyTap('tab');
        await new Promise(resolve => setTimeout(resolve, actionDelay));
        await bookingWindow.webContents.executeJavaScript(`
          let commondity = document.getElementById("autocomplete-form-input");
          commondity.focus();
        `)
        await executeAction({ type: 'text', content: order.name }, actionDelay);
        robot.keyTap('enter');
  
        //select quantity
        await new Promise(resolve => setTimeout(resolve, actionDelay));
        await bookingWindow.webContents.executeJavaScript(`
          let cntrQty_0 = document.getElementById("cntrQty_0");
          cntrQty_0.focus();
        `)
        await new Promise(resolve => setTimeout(resolve, 1000));
        await executeAction({ type: 'text', content: order.conAmount.toString() }, 1000);
        robot.keyTap('tab');
        for (let i = 0; i < order.containerInfo.length; i++) {
          const container = order.containerInfo[i];
          //select size
          await new Promise(resolve => setTimeout(resolve, actionDelay));
          await bookingWindow.webContents.executeJavaScript(`
              let cntrSzCd_0 = document.getElementById("cntrSzCd_0");
              cntrSzCd_0.value = "${container.conSize}";
              cntrSzCd_0.dispatchEvent(event);
          `)
          //select type
          await new Promise(resolve => setTimeout(resolve, actionDelay));
          await bookingWindow.webContents.executeJavaScript(`
              let cntrTypCd_0 = document.getElementById("cntrTypCd_0");
              cntrTypCd_0.value = "${container.containerType}";
              cntrTypCd_0.dispatchEvent(event);
          `)
          //select self container
          await new Promise(resolve => setTimeout(resolve, actionDelay));
          if (container.selfCon === true) {
            await bookingWindow.webContents.executeJavaScript(`
                  document.getElementById('shprVanYn_0').click()
              `)
          }
          if (i < order.containerInfo.length - 1) {
            await bookingWindow.webContents.executeJavaScript(`
              document.getElementsByClassName('tbl_icon plus')[0].click()
            `)
          }
        }
  
        // choose date
        await new Promise(resolve => setTimeout(resolve, actionDelay));
        await bookingWindow.webContents.executeJavaScript(`
          document.getElementById('pcupReqDt_0').focus();
        `);
        const today = moment().format('YYYYMMDD');
        await new Promise(resolve => setTimeout(resolve, actionDelay));
        await executeAction({ type: 'text', content: today }, 1000);
        robot.keyTap('tab');
  
        //click pick up place
        await new Promise(resolve => setTimeout(resolve, actionDelay));
        await bookingWindow.webContents.executeJavaScript(`
          document.getElementById('pcupCyNm_0').click()
        `)
        await new Promise(resolve => setTimeout(resolve, actionDelay));
        await executeAction({ type: 'click', x: 1068, y: 504 }, 1000);
  
        //write santou
        await new Promise(resolve => setTimeout(resolve, actionDelay));
        await bookingWindow.webContents.executeJavaScript(`
          document.getElementById('mrk_0').focus();
        `)
        await executeAction({ type: 'text', content: order.santou }, 1000);
        robot.keyTap('tab');
  
        //write remark
        await new Promise(resolve => setTimeout(resolve, actionDelay));
        await bookingWindow.webContents.executeJavaScript(`
          document.getElementById('dscr_0').value = "";
          document.getElementById('dscr_0').focus();
        `)
        await executeAction({ type: 'text', content: order.name }, 1000);
        robot.keyTap('tab');
  
        //write transport
        if (order.transPort !== order.endPort) {
          await new Promise(resolve => setTimeout(resolve, actionDelay));
          await bookingWindow.webContents.executeJavaScript(`
            document.getElementById('docmRmk').focus();
          `)
          await executeAction({ type: 'text', content: "T/S + " + order.transPort }, 1000);
          robot.keyTap('tab');
        }
  
      } else if (color === 'rgb(220, 88, 78)') {
        console.log("vessel closed");
      } else {
        console.log("not found vessel");
      }
    } catch (error) {
      console.error('Error in playAllActions:', error);
    } finally {
      await new Promise(resolve => setTimeout(resolve, 15000));
      console.log("close booking window");
      //bookingWindow.close();
    }
  }
  
  async function cancelBooking(blNo) {
    const cancelWindow = new BrowserWindow({
      width: 1500,
      height: 800,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      },
      x: 0,
      y: 0
    });
    cancelWindow.loadURL('https://www.ekmtc.com/index.html#/working/progress');
    await new Promise(resolve => setTimeout(resolve, 2000));
    try {
      await waitForLoadingToDisappear(() => {
      }, 20000, cancelWindow);
      for (const action of loginActions.slice(1)) {
        await executeAction(action, 1000);
      }
  
      await new Promise(resolve => setTimeout(resolve, 3000));
      await cancelWindow.webContents.executeJavaScript(`
        const kind = document.getElementById('kind');
        kind.value = "02";
        const event = new Event('change');
        kind.dispatchEvent(event);
      `)
      await new Promise(resolve => setTimeout(resolve, 1000));
      await cancelWindow.webContents.executeJavaScript(`
        document.getElementById('keyword').focus();
      `)
      await executeAction({ type: 'text', content: blNo }, 1000);
  
      await new Promise(resolve => setTimeout(resolve, 1000));
      await cancelWindow.webContents.executeJavaScript(`
        document.querySelectorAll('a.button.blue.sh')[0].click()
      `)
      //click cancel
  
    } catch (error) {
      console.error('Error in playAllActions:', error);
    } finally {
      console.log("close cancel window");
      cancelWindow.close();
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
  
  
  async function checkingOrder(blNo) {
    const checkingWindow = new BrowserWindow({
      width: 1500,
      height: 800,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      },
      x: 0,
      y: 0
    });
  
    checkingWindow.loadURL('https://eeir.sipg.com.cn/information.html?v=45cf5567ba#!/container');
    await new Promise(resolve => setTimeout(resolve, 2000));
    try {
      await checkingWindow.webContents.executeJavaScript(`
        document.getElementById('billNbr').focus();
      `)
      await executeAction({ type: 'text', content: blNo }, 1000);
      await new Promise(resolve => setTimeout(resolve, 1000));
      await checkingWindow.webContents.executeJavaScript(`
        document.getElementById('searchBtn').click();
      `)
      await new Promise(resolve => setTimeout(resolve, 5000));
      const url = await checkingWindow.webContents.getURL();
      //check if login page
      if (url.includes('eeir.sipg.com.cn/signIn.html')) {
        await new Promise(resolve => setTimeout(resolve, 3000));
        await checkingWindow.webContents.executeJavaScript(`
          document.querySelector('input[name="userName"]').focus();
        `)
        await executeAction({ type: 'text', content: "13818787354" }, 1000);
        await new Promise(resolve => setTimeout(resolve, 1000));
        await checkingWindow.webContents.executeJavaScript(`
          document.querySelector('input[name="Password"]').focus();
        `)
        await executeAction({ type: 'text', content: "Hll200112*" }, 1000);
        await new Promise(resolve => setTimeout(resolve, 1000));
        const base64img = await checkingWindow.webContents.executeJavaScript(`
          document.getElementsByClassName("code-img")[0].src.split(',')[1];
        `);
        await new Promise(resolve => setTimeout(resolve, 5000));
        // const code = await getCaptchacode(base64img);
        // console.log(code);
        // await checkingWindow.webContents.executeJavaScript(`
        //   document.querySelector('input[name="yzm"]').focus();
        // `)
        // await executeAction({ type: 'text', content: code }, 1000);
        await new Promise(resolve => setTimeout(resolve, 1000));
        await checkingWindow.webContents.executeJavaScript(`
          document.getElementById('login').click();
        `)
        await new Promise(resolve => setTimeout(resolve, 10000));
        await checkingWindow.webContents.executeJavaScript(`
          document.getElementById('billNbr').focus();
        `)
        await executeAction({ type: 'text', content: blNo }, 1000);
        await new Promise(resolve => setTimeout(resolve, 1000));
        await checkingWindow.webContents.executeJavaScript(`
          document.getElementById('searchBtn').click();
        `)
        await new Promise(resolve => setTimeout(resolve, 5000));
      }
  
      const hasData = await checkingWindow.webContents.executeJavaScript(`
        const cells = document.querySelectorAll('#tableView-data .cell');
        const cellArray = Array.from(cells);
        const found = cellArray.some(cell => cell.textContent.trim().includes("${blNo}"));
        found;
      `)
      if (hasData) {
        console.log("has data");
      } else {
        console.log("no data");
      }
  
      await new Promise(resolve => setTimeout(resolve, 1000));
    } catch (error) {
      console.error('Error in playAllActions:', error);
    } finally {
      console.log("close checking window");
      //checkingWindow.close();
    }
  }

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

  module.exports = {
    cancelBooking,
    checkingOrder,
    getOrderKMTC,
    playAllActions
  }