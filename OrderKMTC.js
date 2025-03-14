const { app, BrowserWindow, ipcMain, clipboard, globalShortcut, screen, session, dialog } = require('electron')
const path = require('node:path')
const robot = require('robotjs');
const axios = require('axios');
const xlsx = require('xlsx');
const fs = require('fs');
const moment = require('moment');
const nodemailer = require('nodemailer');
const { executeAction, autoLogin, getCaptchacode, searchBooking, showToast } = require('./utils');

function portMapping(port, endPortPier) {
    const portMapping = {
        "BANGKOK": "Bangkok, Thailand (BKK)",
        "BOMBAY": "Mumbai, India (BOM)",
        "CALCUTTA": "Kolkata, India (CCU)",
        "INCHON": "Incheon, Korea",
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
        "01LINDERS": "30",
        "CARTONS": "17",
        "10UMS": "31",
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

function parseTransportTerms(value) {
    const transportTermsMap = {
        '1': { origin: '01', destination: '01' },
        '2': { origin: '01', destination: '02' },
        '3': { origin: '02', destination: '01' },
        '4': { origin: '02', destination: '02' },
        '5': { origin: '01', destination: '10' },
        '6': { origin: '02', destination: '10' },
        '7': { origin: '10', destination: '01' },
        '8': { origin: '10', destination: '02' },
        '9': { origin: '10', destination: '10' },
        '11': { origin: '01', destination: '07' },
        '12': { origin: '01', destination: 'LO' },
        '13': { origin: '10', destination: '07' },
        '14': { origin: '10', destination: 'LO' },
        '15': { origin: '05', destination: '01' },
        '16': { origin: '01', destination: '05' },
        '17': { origin: '05', destination: '02' },
        '18': { origin: 'RAMP', destination: '01' },
        '19': { origin: '06', destination: '01' },
        '20': { origin: '06', destination: 'D' },
        '21': { origin: 'LI', destination: '01' },
        '22': { origin: 'LI', destination: '10' },
        '23': { origin: '01', destination: 'SHIPSHOOK' },
        '24': { origin: '01', destination: 'RAMP' }
    };

    return transportTermsMap[value] || { origin: '01', destination: '01' };
}

function removeTrailingZeros(number) {
    if (!number) return '0';
    return parseFloat(number).toString();
}

async function getOrderKMTC(ebNo) {
    try {
        //const response = await axios.get('https://www.dadaex.cn/api/seaOrder/getKmtcOrder?status=1');
        const response = await axios.get(`https://www.dadaex.cn/api/seaOrder/getKmtcOrder?ebNo=${ebNo}`);
        if (response.data.data.length === 0) {
            return null;
        }
        const orders = response.data.data.map(order => {
            const ebNo = order.sea_order.ebNo;
            const blNo = order.sea_order.blNo;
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
            const transportTerms = parseTransportTerms(order.sea_order.transportTerms);
            const paymentType = order.sea_order.freightTerms;
            const appointNumber = order.sea_order.appointNub;
            const cargoType = order.sea_order.goods[0].cargoType; //return boolean true or false
            const amount = parseInt(order.sea_order.goods[0].amount).toString();
            const unit = order.sea_order.goods[0].unit || "PACKAGES";
            const grossWeight = removeTrailingZeros(order.sea_order.goods[0].weight);
            const measurement = removeTrailingZeros(order.sea_order.goods[0].volume);
            const name = order.sea_order.goods[0].name;
            const containerInfo = processContainerTypes(order.sea_order.containner_vgms);
            const santou = order.sea_order.goods[0].shantou;
            const routeCode = order.routeCode;
            return { ebNo, blNo, startPort, transPort, endPort, endPortPier, vessel, voyage, routeCode, shipName, consigneeName, notifierName, transportTerms, paymentType, appointNumber, cargoType, amount, unit, grossWeight, measurement, name, containerInfo, containerInfo, santou };
        });

        return orders;
    } catch (error) {
        await dialog.showMessageBox(null, {
            type: 'error',
            message: 'Error fetching order KMTC:',
            buttons: ['OK']
        });
        console.error('Error fetching order KMTC:', error);
    }
}

async function getOrderKMTCbyBLNo(blNo) {
    try {
        //const response = await axios.get('https://www.dadaex.cn/api/seaOrder/getKmtcOrder?status=1');
        const response = await axios.get(`https://www.dadaex.cn/api/seaOrder/getKmtcOrder?blNo=${blNo}`);
        if (response.data.data.length === 0) {
            return null;
        }
        const orders = response.data.data.map(order => {
            const ebNo = order.sea_order.ebNo;
            const blNo = order.sea_order.blNo;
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
            const transportTerms = parseTransportTerms(order.sea_order.transportTerms);
            const paymentType = order.sea_order.freightTerms;
            const appointNumber = order.sea_order.appointNub;
            const cargoType = order.sea_order.goods[0].cargoType; //return boolean true or false
            const amount = parseInt(order.sea_order.goods[0].amount).toString();
            const unit = order.sea_order.goods[0].unit || "PACKAGES";
            const grossWeight = removeTrailingZeros(order.sea_order.goods[0].weight);
            const measurement = removeTrailingZeros(order.sea_order.goods[0].volume);
            const name = order.sea_order.goods[0].name;
            const conAmount = order.sea_order.containner_vgms.length;
            const containerInfo = processContainerTypes(order.sea_order.containner_vgms);
            const santou = order.sea_order.goods[0].shantou;
            const routeCode = order.routeCode;

            return { ebNo, blNo, startPort, transPort, endPort, endPortPier, vessel, voyage, routeCode, shipName, consigneeName, notifierName, transportTerms, paymentType, appointNumber, cargoType, amount, unit, grossWeight, measurement, name, containerInfo, containerInfo, santou };
        });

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

    const selfContainers = [];
    const nonSelfContainers = [];

    const selfContainerCounts = {};
    const nonSelfContainerCounts = {};

    containner_vgms.forEach(container => {
        if (container.self === true) {
            selfContainers.push(container);

            if (selfContainerCounts[container.cType]) {
                selfContainerCounts[container.cType]++;
            } else {
                selfContainerCounts[container.cType] = 1;
            }
        } else {
            nonSelfContainers.push(container);

            if (nonSelfContainerCounts[container.cType]) {
                nonSelfContainerCounts[container.cType]++;
            } else {
                nonSelfContainerCounts[container.cType] = 1;
            }
        }
    });

    const result = [];
    let containerSummary = '';

    for (const [cType, count] of Object.entries(selfContainerCounts)) {
        const containerCode = containerTypeMap[cType] || 'Unknown';
        const conSize = containerCode.slice(0, 2);
        let containerType = containerCode.slice(2);

        result.push({
            conSize,
            containerType,
            quantity: count,
            selfCon: true
        });

        if (containerSummary) containerSummary += '/';
        containerSummary += `${conSize}${containerType}X${count}`;
    }

    for (const [cType, count] of Object.entries(nonSelfContainerCounts)) {
        const containerCode = containerTypeMap[cType] || 'Unknown';
        const conSize = containerCode.slice(0, 2);
        let containerType = containerCode.slice(2);
        if (containerType === "HQ") {
            containerType = "GP";
        }

        result.push({
            conSize,
            containerType,
            quantity: count,
            selfCon: false
        });

        if (containerSummary) containerSummary += '/';
        containerSummary += `${conSize}${containerType}X${count}`;
    }

    return {
        containers: result,
        summary: containerSummary
    };
}

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.

//minimize window
ipcMain.handle('minimize-window', () => {
    if (mainWindow) {
        mainWindow.minimize();
    }
});

// async function dowloadExcel() {
//     try {
//         await webWindow.webContents.executeJavaScript(`
//         (async function() {
//           const excelPost = document.querySelectorAll("a");
//           const excelLink = Array.from(excelPost).filter(a => a.textContent.includes("WK")); 

//           for (const link of excelLink) {
//             link.click();
//             await new Promise(resolve => setTimeout(resolve, 5000));
//             const links = Array.from(document.querySelectorAll("a"))
//               .filter(a => a.textContent.endsWith(".xlsx"));
//             if (links.length > 0) {
//               links[0].click();
//             }
//           } 
//         })();
//       `);
//     } catch (error) {
//         console.error('Error executing JavaScript:', error);
//     }
// }

// async function getLatestExcelFile() {
//     const downloadsDir = path.join(__dirname, 'downloads');
//     const files = fs.readdirSync(downloadsDir);
//     const excelFiles = files.filter(file => file.endsWith('.xlsx'));
//     if (excelFiles.length === 0) {
//         return null;
//     }
//     const latestFile = excelFiles
//         .map(file => ({
//             name: file,
//             time: fs.statSync(path.join(downloadsDir, file)).mtime
//         }))
//         .sort((a, b) => b.time - a.time)[0];

//     return path.join(downloadsDir, latestFile.name);
// }

// async function convertExcel() {
//     const latestFilePath = await getLatestExcelFile();

//     if (!latestFilePath) {
//         console.error('not found excel file');
//         return;
//     }

//     const workbook = xlsx.readFile(latestFilePath);
//     const sheetNames = workbook.SheetNames;
//     const firstSheetName = sheetNames[0];
//     const worksheet = workbook.Sheets[firstSheetName];
//     const jsonData = xlsx.utils.sheet_to_json(worksheet, { header: 1 });
//     const result = [];

//     for (let j = 2; j < jsonData[0].length; j++) {
//         for (let i = 4; i < jsonData.length; i++) {
//             const row = jsonData[i];
//             const shipData = row[j];
//             let parts = [];
//             if (typeof shipData === 'string') {
//                 parts = shipData.split("\n");
//             }
//             //get shipName
//             const shipName = parts[0];
//             let route = '';
//             let vessel = '';
//             let voyage = '';
//             if (typeof shipName === 'string') {
//                 const match = shipName.match(/^([A-Z0-9/]+)\s+(.+?)\s+([A-Z]*\d+[A-Z]*)$/);
//                 if (match) {
//                     route = match[1].trim();
//                     vessel = match[2].trim();
//                     voyage = match[3].trim();
//                 }
//             }

//             //get remark
//             const remark = parts[1];
//             let type = '';
//             let dateDanger = '';
//             let additionalRemark = '';
//             if (typeof remark === 'string') {
//                 if (remark.includes('非普货')) {
//                     type = 'false';

//                     const dateMatch = remark.match(/(\d+\/\d+)/);
//                     if (dateMatch) {
//                         dateDanger = dateMatch[0];
//                     }
//                 }
//                 if (remark.includes('只接非普货')) {
//                     type = 'true';
//                 }
//                 if (remark.includes('只接')) {
//                     additionalRemark = remark.match(/只接[^）]*/)?.[0] || '';
//                 }
//             }

//             //get date
//             const datedata = jsonData[3][j];
//             const date = datedata.split(" ")[1].replace(/[()]/g, '');
//             const [day, month] = date.split('/');
//             const formattedDate = new Date(2025, month - 1, day);

//             if (shipName && remark && type !== '' && vessel !== '') {
//                 result.push({ route, vessel, voyage, date, shipName, type, dateDanger, additionalRemark });
//             }
//         }
//     }
//     fs.writeFile('./data.txt', JSON.stringify(result, null, 2), (err) => {
//         if (err) {
//             console.error('Error writing to file', err);
//         } else {
//             console.log('Data written to file successfully');
//         }
//     });
//     return result;
// }

// async function convertExcel2() {
//     const latestFilePath = await getLatestExcelFile();
//     const workbook = xlsx.readFile('./downloads/WK2-WK5.xlsx');
//     const sheetNames = workbook.SheetNames;
//     let excelData = [];

//     const worksheet = workbook.Sheets[sheetNames[0]];
//     console.log(sheetNames[0]);
//     const jsonData = xlsx.utils.sheet_to_json(worksheet, { header: 1 });
//     const headers = jsonData[2];

//     jsonData.slice(3).forEach(row => {
//         for (let week = 0; week < jsonData.length / 5; week++) {
//             const routeIndex = week * 5 + 1;
//             const vesselIndex = week * 5 + 2;
//             const voyageIndex = week * 5 + 3;
//             const dateIndex = week * 5 + 4;

//             const route = row[routeIndex];
//             const vessel = row[vesselIndex];
//             const voyage = row[voyageIndex];
//             let date = row[dateIndex];
//             if (typeof date === 'number') {
//                 date = date.toString().replace('.', '/');
//             }

//             if (route && vessel && voyage && date) {
//                 const shipName = `${route} ${vessel} ${voyage}`;
//                 excelData.push({
//                     route,
//                     vessel,
//                     voyage,
//                     date,
//                     shipName,
//                     type: "false",
//                     dateDanger: date
//                 });
//             }
//         }
//     });

//     fs.writeFile('./data1.txt', JSON.stringify(excelData, null, 2), (err) => {
//         if (err) {
//             console.error('Error writing to file', err);
//         } else {
//             console.log('Data written to file successfully');
//         }
//     });
//     return excelData;
// }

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
        console.error('Error:', error.message);
        await dialog.showMessageBox(null, {
            type: 'error',
            message: 'Error while getting vessel schedule',
            buttons: ['OK']
        });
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

// async function fetchVesselSchedule(vessel, voyage) {
//     try {
//         vessel = vessel.replace(/ /g, '+');
//         const code = await axios.get(`https://api.ekmtc.com/schedule/schedule/vessel/search-vessel?vslNm=${vessel}`, {
//             headers: {
//                 'Accept': 'application/json, text/plain, */*',
//                 'Accept-Language': 'en-US,en;q=0.9',
//                 'Connection': 'keep-alive',
//                 'Origin': 'https://www.ekmtc.com',
//                 'Referer': 'https://www.ekmtc.com/',
//                 'Sec-Fetch-Dest': 'empty',
//                 'Sec-Fetch-Mode': 'cors',
//                 'Sec-Fetch-Site': 'same-site',
//                 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',
//                 'sec-ch-ua': '"Not(A:Brand";v="99", "Google Chrome";v="133", "Chromium";v="133"',
//                 'sec-ch-ua-mobile': '?0',
//                 'sec-ch-ua-platform': '"Windows"',
//                 'selected-profile': '{}',
//                 'service-ctrcd': 'CN',
//                 'service-lang': 'CHN',
//                 'service-path': '#/schedule/vessel'
//             }
//         });
//         console.log(code.data[0].cd);
//         const response = await axios.get(`https://api.ekmtc.com/schedule/schedule/vessel/search-schedule?vslNm=${vessel}&vslCd=${code.data[0].cd}&vslVoy=${voyage}`, {
//             headers: {
//                 'Accept': 'application/json, text/plain, */*',
//                 'Accept-Language': 'en-US,en;q=0.9',
//                 'Connection': 'keep-alive',
//                 'Origin': 'https://www.ekmtc.com',
//                 'Referer': 'https://www.ekmtc.com/',
//                 'Sec-Fetch-Dest': 'empty',
//                 'Sec-Fetch-Mode': 'cors',
//                 'Sec-Fetch-Site': 'same-site',
//                 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',
//                 'sec-ch-ua': '"Not(A:Brand";v="99", "Google Chrome";v="133", "Chromium";v="133"',
//                 'sec-ch-ua-mobile': '?0',
//                 'sec-ch-ua-platform': '"Windows"',
//                 'selected-profile': '{}',
//                 'service-ctrcd': 'CN',
//                 'service-lang': 'CHN',
//                 'service-path': '#/schedule/vessel'
//             }
//         });

//         const shanghaiSchedules = response.data.vesselScheduleList.filter(schedule => schedule.portNm === 'SHANGHAI');
//         const departureMonths = shanghaiSchedules.map(schedule => {
//             const apoDate = schedule.dpoDt;
//             return apoDate.substring(4, 6);
//         });

//         console.log(departureMonths[0]);
//         return departureMonths[0];
//     } catch (error) {
//         console.error('Error fetching vessel schedule:', error);
//         return null;
//     }
// }

async function checkDateforBooking(vessel, voyage, cargoType) {
    try {
        const response = await axios.get(`https://www.dadaex.cn/api/vn/kmtc/getBookingKMTC`);
        // Kiểm tra xem response.data.data có tồn tại và là một mảng không
        if (!response.data.data.data || !Array.isArray(response.data.data.data)) {
            console.error('Invalid data format received:', response.data.data.data);
        return null;
        }
        
        const data = response.data.data.data;
        const result = data.find(item => 
            item.vessel === vessel && 
            item.voyage === voyage && 
            item.additionalRemark !== "只接非普货"
        );
        console.log(result);
        return result ? result.dateNormal : null;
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

async function waitForLoadingToDisappear(timeout = 60000, bookingWindow) {
    return new Promise((resolve, reject) => {
        const startTime = Date.now();
        const checkInterval = setInterval(async () => {
            try {
                const loadingCount = await bookingWindow.webContents.executeJavaScript(`
                    document.getElementsByClassName('stage').length;
                `);

                if (loadingCount === 0) {
                    clearInterval(checkInterval);
                    resolve();
                } else if (Date.now() - startTime > timeout) {
                    clearInterval(checkInterval);
                    reject(new Error('Timeout waiting for loading to disappear'));
                    await dialog.showMessageBox(null, {
                        type: 'error',
                        message: 'Timeout waiting for loading to disappear',
                        buttons: ['OK']
                    });
                }
            } catch (error) {
                clearInterval(checkInterval);
                reject(error); // Lỗi khác
            }
        }, 500);
    });
}

async function cutText(text, maxLength = 50) {
    const cleanText = text.replace(/^#\d{10}\s+/, '');

    if (cleanText.length <= maxLength) {
        return {
            cutPart: cleanText,
            remaining: ''
        };
    }

    let cutPart = cleanText.substring(0, maxLength);
    const lastSpaceIndex = cutPart.lastIndexOf(' ');

    if (lastSpaceIndex !== -1) {
        cutPart = cutPart.substring(0, lastSpaceIndex);
        const remaining = cleanText.substring(lastSpaceIndex + 1);
        return {
            cutPart,
            remaining
        };
    }

    return {
        cutPart,
        remaining: cleanText.substring(maxLength)
    };
}

async function playAllActions(order) {
    const actionDelay = 3000;
    console.log(order.startPort, order.endPort, order.endPortPier, order.vessel, order.voyage);
    let monthBooking = null;
    if (order.endPort === "PORT KELANG") {
        monthBooking = await getMonthSchedule(order.startPort, order.endPort, order.endPortPier, order.vessel, order.voyage);
    } else {
        monthBooking = await getMonthSchedule(order.startPort, order.endPort, '', order.vessel, order.voyage);
    }

    if (monthBooking === null) {
        await dialog.showMessageBox(null, {
            type: 'error',
            message: 'Cannot find vessel schedule',
            buttons: ['OK']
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
        await waitForLoadingToDisappear(60000, bookingWindow);

        await new Promise(resolve => setTimeout(resolve, 1000));

        await autoLogin(bookingWindow);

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
        await waitForLoadingToDisappear(60000, bookingWindow);
        await new Promise(resolve => setTimeout(resolve, actionDelay));
        bookingWindow.webContents.executeJavaScript(`
        if (document.getElementsByClassName('e-alert-set1-btn1').length > 0) {
          document.getElementsByClassName('e-alert-set1-btn1')[0].click();
        } 
      `);
        //check voyage
        const currentMonth = moment().format('MM');

        if (monthBooking > currentMonth) {
            for (let i = 0; i < monthBooking - currentMonth; i++) {
                await bookingWindow.webContents.executeJavaScript(`
            document.getElementsByClassName('next')[0].click();
          `);
                await new Promise(resolve => setTimeout(resolve, actionDelay));
                await waitForLoadingToDisappear(60000, bookingWindow);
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

            await waitForLoadingToDisappear(60000, bookingWindow);

            await bookingWindow.webContents.executeJavaScript('window.scrollTo({ top: 0, behavior: "smooth" });');
            //type ship name
            await new Promise(resolve => setTimeout(resolve, actionDelay));
            console.log(order.shipName);
            const shipperParts = await cutText(order.shipName);
            console.log(shipperParts);
            await executeAction({ type: 'html-input', selector: '#shprCstEnm', content: shipperParts.cutPart }, 1000, bookingWindow);
            if (shipperParts.remaining) {
                await executeAction({ type: 'html-input', selector: '#shprCstAddr', content: shipperParts.remaining }, 1000, bookingWindow);
            }
            //type cnee name
            await new Promise(resolve => setTimeout(resolve, actionDelay));
            const consigneeParts = await cutText(order.consigneeName.replace(/\n/g, ' '));
            await executeAction({ type: 'html-input', selector: '#cneCstEnm', content: consigneeParts.cutPart }, 1000, bookingWindow);
            if (consigneeParts.remaining) {
                await executeAction({ type: 'html-input', selector: '#cneCstAddr', content: consigneeParts.remaining }, 1000, bookingWindow);
            }
            //type notifier name
            await new Promise(resolve => setTimeout(resolve, actionDelay));
            const notifierParts = await cutText(order.notifierName.replace(/\n/g, ' '));
            await executeAction({ type: 'html-input', selector: '#ntifCstEnm', content: notifierParts.cutPart }, 1000, bookingWindow);
            if (notifierParts.remaining) {
                await executeAction({ type: 'html-input', selector: '#ntifCstAddr', content: notifierParts.remaining }, 1000, bookingWindow);
            }
            await executeAction({ type: 'html-input', selector: '#cnePicNm', content: "1" }, 1000, bookingWindow);
            //type cnee name
            await executeAction({ type: 'html-input', selector: '#cnePicTelNo', content: "1" }, 1000, bookingWindow);
            //type cnee fax
            await executeAction({ type: 'html-input', selector: '#cnePicFaxNo', content: "1" }, 1000, bookingWindow);
            //type cnee email
            await executeAction({ type: 'html-input', selector: '#cnePicEmlAddr', content: "JASMINE@SFYF.CN" }, 1000, bookingWindow);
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
            await new Promise(resolve => setTimeout(resolve, actionDelay));
            await executeAction({ type: 'html-input', selector: '#polShtmCd', content: order.transportTerms.origin }, 1000, bookingWindow);
            await executeAction({ type: 'html-input', selector: '#podShtmCd', content: order.transportTerms.destination }, 1000, bookingWindow);
            if (order.paymentType === true) {
                await executeAction({ type: 'html-input', selector: '#frtPncCd', content: "C" }, 1000, bookingWindow);
                await new Promise(resolve => setTimeout(resolve, 1000));
                await executeAction({ type: 'html-input', selector: '#soNo', content: order.appointNumber }, 1000, bookingWindow);
            }
            //type amount
            await new Promise(resolve => setTimeout(resolve, actionDelay));
            await executeAction({ type: 'html-input', selector: '#pkgQty', content: order.amount }, 1000, bookingWindow);
            //select unit
            await new Promise(resolve => setTimeout(resolve, actionDelay));
            const unit = unitCode(order.unit);
            await executeAction({ type: 'html-input', selector: '#pkgCd', content: unit }, 1000, bookingWindow);
            //type gross weight
            await new Promise(resolve => setTimeout(resolve, actionDelay));
            await executeAction({ type: 'html-input', selector: '#grsWt', content: order.grossWeight }, 1000, bookingWindow);
            //type measurement
            await new Promise(resolve => setTimeout(resolve, actionDelay));
            await executeAction({ type: 'html-input', selector: '#grsCbm', content: order.measurement }, 1000, bookingWindow);
            await new Promise(resolve => setTimeout(resolve, actionDelay));
            await executeAction({ type: 'html-input', selector: '#autocomplete-form-input', content: order.name }, actionDelay, bookingWindow);
            //select quantity
            await new Promise(resolve => setTimeout(resolve, actionDelay));
            for (let i = 0; i < order.containerInfo.containers.length; i++) {
                const container = order.containerInfo.containers[i];
                //select size
                await executeAction({ type: 'html-input', selector: '#cntrSzCd_' + i, content: container.conSize }, 1000, bookingWindow);
                //select type
                await executeAction({ type: 'html-input', selector: '#cntrTypCd_' + i, content: container.containerType }, 1000, bookingWindow);
                //select self container
                await executeAction({ type: 'html-input', selector: '#cntrQty_' + i, content: container.quantity.toString() }, 1000, bookingWindow);
                if (container.selfCon === true) {
                    await executeAction({ type: 'html-click', selector: '#shprVanYn_' + i }, 1000, bookingWindow);
                }
                // choose date
                const today = moment().format('YYYY.MM.DD');
                await executeAction({ type: 'html-input', selector: '#pcupReqDt_' + i, content: today }, 1000, bookingWindow);
                //click pick up place
                await executeAction({ type: 'html-input', selector: '#pcupCyNm_' + i, content: "Changzhu Xinhuchang Intrn'l Container Co" }, 2000, bookingWindow);
                if (i < order.containerInfo.containers.length - 1) {
                    await bookingWindow.webContents.executeJavaScript(`
                        document.getElementsByClassName('tbl_icon plus')[0].click()
                    `)
                }
            }
            //write santou
            await new Promise(resolve => setTimeout(resolve, actionDelay));
            await executeAction({ type: 'html-input', selector: '#mrk_0', content: order.santou }, 1000, bookingWindow);

            //write remark
            await new Promise(resolve => setTimeout(resolve, actionDelay));
            await executeAction({ type: 'html-input', selector: '#dscr_0', content: order.name }, 1000, bookingWindow);

            //write transport
            if (order.transPort !== order.endPort) {
                await new Promise(resolve => setTimeout(resolve, actionDelay));
                await executeAction({ type: 'html-input', selector: '#docmRmk', content: "T/S + " + order.transPort }, 1000, bookingWindow);
            }
            await showToast(bookingWindow, 'Booking done', 'success');
        } else if (color === 'rgb(220, 88, 78)') {
            console.log("vessel closed");
            await showToast(bookingWindow, 'Vessel closed', 'info');
        } else {
            console.log("not found vessel");
            await showToast(bookingWindow, 'Not found vessel', 'info');
        }
    } catch (error) {
        console.error('Error in playAllActions:', error);
        await showToast(bookingWindow, 'Error while booking: ' + '${error.message}', 'error');
    } finally {
        console.log("booking done");
        //bookingWindow.close();
    }
}

async function changeOrder(blNo) {
    const orders = await getOrderKMTCbyBLNo(blNo);
    if(!orders) {
        await dialog.showMessageBox(null, {
            type: 'error',
            message: 'Cannot find order',
            buttons: ['OK']
        });
        return;
    }
    const order =
    {
        "ebNo": "FYEB075792-105898",
        "blNo": "KMTCSHAN729565",
        "startPort": "SHANGHAI",
        "transPort": "JEBEL ALI",
        "endPort": "JEDDAH",
        "endPortPier": null,
        "vessel": "ESL SHEKOU",
        "voyage": "02511W",
        "routeCode": "AIM2",
        "shipName": "GONGYI HENGYUAN INDUSTRY CO.,LTD",
        "consigneeName": "AL ITTEFAQ STEEL PRODUCTS COMPANY-MAKKAH",
        "notifierName": "AL ITTEFAQ STEEL PRODUCTS COMPANY-MAKKAH",
        "transportTerms": {
            "origin": "01",
            "destination": "01"
        },
        "paymentType": false,
        "appointNumber": "",
        "cargoType": false,
        "amount": "6",
        "unit": "PACKAGES",
        "grossWeight": "5000",
        "measurement": "13",
        "name": "CNC ROLL TURNING LATHE",
        "containerInfo": {
            "containers": [
                {
                    "conSize": "40",
                    "containerType": "GP",
                    "quantity": 1,
                    "selfCon": false
                },
                {
                    "conSize": "20",
                    "containerType": "GP",
                    "quantity": 1,
                    "selfCon": false
                }
            ],
            "summary": "20GPX1"
        },
        "santou": "N/M"
    };
    const changeWindow = new BrowserWindow({
        width: 1500,
        height: 800,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true
        },
    });
    changeWindow.loadURL('https://www.ekmtc.com/index.html#/working/progress');
    await new Promise(resolve => setTimeout(resolve, 2000));
    try {
        await waitForLoadingToDisappear(60000, changeWindow);
        await autoLogin(changeWindow);
        await new Promise(resolve => setTimeout(resolve, 5000));
        await searchBooking(changeWindow, order.blNo);
        await new Promise(resolve => setTimeout(resolve, 3000));
        const status = await changeWindow.webContents.executeJavaScript(`
            document.querySelector('span.label2').innerText
        `);
        if (status === 'Confirmc') {
            await showToast(changeWindow, 'Order already confirmed', 'info');
            return;
        } else if (status === 'Confirm') {
            const response = await dialog.showMessageBox({
                type: 'question',
                buttons: ['Yes', 'No'],
                defaultId: 1,
                title: 'Change Order',
                message: 'Would you like to change order?'
            });
            if (response.response === 0) {
                await changeWindow.webContents.executeJavaScript(`
                    document.querySelector('a[onclick*="BOOKING_EDIT"]').click();
                `);
                await waitForLoadingToDisappear(60000, changeWindow);
                await new Promise(resolve => setTimeout(resolve, 2000));
                console.log(order.shipName);
                const shipperParts = await cutText(order.shipName);
                console.log(shipperParts);
                const shpr = await changeWindow.webContents.executeJavaScript(`
                    document.getElementById('shprCstEnm').value
                    `)
                if (shpr !== shipperParts.cutPart) {
                    await executeAction({ type: 'html-input', selector: '#shprCstEnm', content: shipperParts.cutPart }, 1000, changeWindow);
                } else {
                    await showToast(changeWindow, 'Shipper name correct', 'info');
                }
                if (shipperParts.remaining) {
                    const shprAddr = await changeWindow.webContents.executeJavaScript(` 
                        document.getElementById('shprCstAddr').value
                    `)
                    if (shprAddr !== shipperParts.remaining) {
                        await executeAction({ type: 'html-input', selector: '#shprCstAddr', content: shipperParts.remaining }, 1000, changeWindow);
                    } else {
                        await showToast(changeWindow, 'Shipper address correct', 'info');
                    }
                }
                //type cnee name
                await new Promise(resolve => setTimeout(resolve, 2000));
                const consigneeParts = await cutText(order.consigneeName.replace(/\n/g, ' '));
                const cne = await changeWindow.webContents.executeJavaScript(`
                    document.getElementById('cneCstEnm').value
                `)
                if (cne !== consigneeParts.cutPart) {
                    await executeAction({ type: 'html-input', selector: '#cneCstEnm', content: consigneeParts.cutPart }, 1000, changeWindow);
                } else {
                    await showToast(changeWindow, 'Consignee name correct', 'info');
                }
                if (consigneeParts.remaining) {
                    const cneAddr = await changeWindow.webContents.executeJavaScript(`
                        document.getElementById('cneCstAddr').value
                    `)
                    if (cneAddr !== consigneeParts.remaining) {
                        await executeAction({ type: 'html-input', selector: '#cneCstAddr', content: consigneeParts.remaining }, 1000, changeWindow);
                    } else {
                        await showToast(changeWindow, 'Consignee address correct', 'info');
                    }
                }
                //type notifier name
                await new Promise(resolve => setTimeout(resolve, 2000));
                const notifierParts = await cutText(order.notifierName.replace(/\n/g, ' '));
                const notifier = await changeWindow.webContents.executeJavaScript(`
                    document.getElementById('ntifCstEnm').value
                `)
                if (notifier !== notifierParts.cutPart) {
                    await executeAction({ type: 'html-input', selector: '#ntifCstEnm', content: notifierParts.cutPart }, 1000, changeWindow);
                } else {
                    await showToast(changeWindow, 'Notifier name correct', 'info');
                }
                if (notifierParts.remaining) {
                    const notifierAddr = await changeWindow.webContents.executeJavaScript(`
                        document.getElementById('ntifCstAddr').value
                    `)
                    if (notifierAddr !== notifierParts.remaining) {
                        await executeAction({ type: 'html-input', selector: '#ntifCstAddr', content: notifierParts.remaining }, 1000, changeWindow);
                    } else {
                        await showToast(changeWindow, 'Notifier address correct', 'info');
                    }
                }

                //type location
                await new Promise(resolve => setTimeout(resolve, 2000));
                const vessel = await changeWindow.webContents.executeJavaScript(`
                    document.querySelectorAll('input')[30].value
                `);
                const voyage = await changeWindow.webContents.executeJavaScript(`
                    document.querySelectorAll('input')[31].value
                `);
                const endPort = await changeWindow.webContents.executeJavaScript(`
                    document.querySelectorAll('input')[33].value
                `);
                if (vessel === order.vessel && voyage === order.voyage && (endPort.includes(order.endPort) || endPort.includes(order.endPortPier))) {
                    await showToast(changeWindow, 'Vessel correct', 'info');
                } else {
                    await executeAction({ type: 'html-click', selector: '.search_btn01' }, 1000, changeWindow);
                    await new Promise(resolve => setTimeout(resolve, 5000));
                    await waitForLoadingToDisappear(60000, changeWindow);
                    //select port
                    await changeWindow.webContents.executeJavaScript(`
                        let startPortInput = document.querySelectorAll("#autocomplete-form-input")[1];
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
                    await new Promise(resolve => setTimeout(resolve, 3000));
                    //select end port
                    await changeWindow.webContents.executeJavaScript(`
                        let endPortInput = document.querySelectorAll("#autocomplete-form-input")[2];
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
                    await new Promise(resolve => setTimeout(resolve, 3000));
                    await changeWindow.webContents.executeJavaScript(`
                        document.querySelectorAll('a.button.blue.sh')[0].click()
                    `)
                    await waitForLoadingToDisappear(60000, changeWindow);
                    await new Promise(resolve => setTimeout(resolve, 3000));
                    await changeWindow.webContents.executeJavaScript(`
                        if (document.getElementsByClassName('e-alert-set1-btn1').length > 0) {
                        document.getElementsByClassName('e-alert-set1-btn1')[0].click();
                        } 
                    `);
                    //check voyage
                    let monthBooking = null;
                    if (order.endPort === "PORT KELANG") {
                        monthBooking = await getMonthSchedule(order.startPort, order.endPort, order.endPortPier, order.vessel, order.voyage);
                    } else {
                        monthBooking = await getMonthSchedule(order.startPort, order.endPort, '', order.vessel, order.voyage);
                    }

                    if (monthBooking === null) {
                        await dialog.showMessageBox(null, {
                            type: 'error',
                            message: 'Cannot find vessel schedule',
                            buttons: ['OK']
                        });
                        return;
                    }
                    const currentMonth = moment().format('MM');

                    if (monthBooking > currentMonth) {
                        for (let i = 0; i < monthBooking - currentMonth; i++) {
                            await changeWindow.webContents.executeJavaScript(`
                                document.getElementsByClassName('next')[0].click();
                            `);
                            await new Promise(resolve => setTimeout(resolve, 3000));
                            await waitForLoadingToDisappear(60000, changeWindow);
                        }
                    }
                    await new Promise(resolve => setTimeout(resolve, 3000));
                    //check color of vessel
                    const color = await changeWindow.webContents.executeJavaScript(`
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
                        await changeWindow.webContents.executeJavaScript(`
                        Array.from(document.querySelectorAll("a.button.blue.lg"))
                            .filter(el => el.textContent.trim() === "Booking")[0].click();
                        `)
                    }
                }
                //type amount
                await new Promise(resolve => setTimeout(resolve, 2000));
                const amount = await changeWindow.webContents.executeJavaScript(`
                    document.getElementById('pkgQty').value
                `)
                if (amount !== order.amount) {
                    await executeAction({ type: 'html-input', selector: '#pkgQty', content: order.amount }, 1000, changeWindow);
                } else {
                    await showToast(changeWindow, 'Amount correct', 'info');
                }
                //select unit
                await new Promise(resolve => setTimeout(resolve, 2000));
                console.log(order.unit);
                console.log(unitCode(order.unit));
                const unit = unitCode(order.unit);
                console.log(unit);
                const unitC = await changeWindow.webContents.executeJavaScript(`
                    document.getElementById('pkgCd').value
                `)
                if (unit !== unitC) {
                    await executeAction({ type: 'html-input', selector: '#pkgCd', content: unit }, 1000, changeWindow);
                } else {
                    await showToast(changeWindow, 'Unit correct', 'info');
                }
                //type gross weight
                await new Promise(resolve => setTimeout(resolve, 2000));
                const grossWeight = await changeWindow.webContents.executeJavaScript(`
                    document.getElementById('grsWt').value
                `)
                if (grossWeight !== order.grossWeight) {
                    await executeAction({ type: 'html-input', selector: '#grsWt', content: order.grossWeight }, 1000, changeWindow);
                } else {
                    await showToast(changeWindow, 'Gross weight correct', 'info');
                }
                //type measurement
                await new Promise(resolve => setTimeout(resolve, 2000));
                const measurement = await changeWindow.webContents.executeJavaScript(`
                    document.getElementById('grsCbm').value
                `)
                if (measurement !== order.measurement) {
                    await executeAction({ type: 'html-input', selector: '#grsCbm', content: order.measurement }, 1000, changeWindow);
                } else {
                    await showToast(changeWindow, 'Measurement correct', 'info');
                }
                await new Promise(resolve => setTimeout(resolve, 2000));
                const name = await changeWindow.webContents.executeJavaScript(`
                    document.getElementById('autocomplete-form-input').value
                `)
                if (name !== order.name) {
                    await executeAction({ type: 'html-input', selector: '#autocomplete-form-input', content: order.name }, 2000, changeWindow);
                } else {
                    await showToast(changeWindow, 'Commodity correct', 'info');
                }
                //container 
                await new Promise(resolve => setTimeout(resolve, 2000));
                for (let i = 0; i < order.containerInfo.containers.length; i++) {
                    const elementExists = await changeWindow.webContents.executeJavaScript(`
                        document.getElementById('cntrSzCd_${i}') !== null &&
                        document.getElementById('cntrTypCd_${i}') !== null &&
                        document.getElementById('cntrQty_${i}') !== null &&
                        document.getElementById('shprVanYn_${i}') !== null
                    `);

                    if (!elementExists) {
                        await changeWindow.webContents.executeJavaScript(`
                            document.getElementsByClassName('tbl_icon plus')[1].click()
                        `);
                        await new Promise(resolve => setTimeout(resolve, 1000));
                    }

                    const conSizeWeb = await changeWindow.webContents.executeJavaScript(`
                        document.getElementById('cntrSzCd_${i}').value
                    `)
                    const conTypeWeb = await changeWindow.webContents.executeJavaScript(`
                        document.getElementById('cntrTypCd_${i}').value
                    `)
                    const conQtyWeb = await changeWindow.webContents.executeJavaScript(`
                        document.getElementById('cntrQty_${i}').value
                    `)
                    const selfConWeb = await changeWindow.webContents.executeJavaScript(`
                        document.getElementById('shprVanYn_${i}').checked
                    `)
                    const matchingContainer = order.containerInfo.containers.find(container =>
                        container.conSize === conSizeWeb &&
                        container.containerType === conTypeWeb &&
                        container.quantity.toString() === conQtyWeb &&
                        container.selfCon === selfConWeb
                    );

                    if (!matchingContainer) {
                        const unmappedContainer = order.containerInfo.containers.find(container =>
                            !container.mapped
                        );

                        if (unmappedContainer) {
                            await executeAction({ type: 'html-input', selector: `#cntrSzCd_${i}`, content: unmappedContainer.conSize }, 1000, changeWindow);
                            await executeAction({ type: 'html-input', selector: `#cntrTypCd_${i}`, content: unmappedContainer.containerType }, 1000, changeWindow);
                            await executeAction({ type: 'html-input', selector: `#cntrQty_${i}`, content: unmappedContainer.quantity.toString() }, 1000, changeWindow);
                            if (unmappedContainer.selfCon !== selfConWeb) {
                                await executeAction({ type: 'html-click', selector: `#shprVanYn_${i}` }, 1000, changeWindow);
                            }
                            const today = moment().format('YYYY.MM.DD');
                            await executeAction({ type: 'html-input', selector: '#pcupReqDt_' + i, content: today }, 1000, changeWindow);
                            await executeAction({ type: 'html-input', selector: '#pcupCyNm_' + i, content: "Changzhu Xinhuchang Intrn'l Container Co" }, 2000, changeWindow);
                            unmappedContainer.mapped = true;
                        }
                    } else {
                        matchingContainer.mapped = true;
                        await showToast(changeWindow, `Container ${i + 1} correct`, 'info');
                    }
                }
                const allContainersMatched = order.containerInfo.containers.every(container => container.mapped);
                if (allContainersMatched) {
                    await showToast(changeWindow, 'All containers matched', 'success');
                } else {
                    await showToast(changeWindow, 'Some containers not matched', 'warning');
                }
                //write santou
                await new Promise(resolve => setTimeout(resolve, 2000));
                const santou = await changeWindow.webContents.executeJavaScript(`
                    document.getElementById('mrk_0').value
                `)
                if (santou !== order.santou) {
                    await executeAction({ type: 'html-input', selector: '#mrk_0', content: order.santou }, 1000, changeWindow);
                } else {
                    await showToast(changeWindow, 'Mark & No correct', 'info');
                }
                //write remark
                await new Promise(resolve => setTimeout(resolve, 2000));
                const remark = await changeWindow.webContents.executeJavaScript(`
                    document.getElementById('dscr_0').value
                `)
                if (remark !== order.name) {
                    await executeAction({ type: 'html-input', selector: '#dscr_0', content: order.name }, 1000, changeWindow);
                } else {
                    await showToast(changeWindow, 'Remark correct', 'info');
                }
                //write transport
                if (order.transPort !== order.endPort) {
                    await new Promise(resolve => setTimeout(resolve, 2000));
                    const transport = await changeWindow.webContents.executeJavaScript(`
                        document.getElementById('docmRmk').value
                    `)
                    if (transport !== "T/S " + order.transPort) {
                        await executeAction({ type: 'html-input', selector: '#docmRmk', content: "T/S " + order.transPort }, 1000, changeWindow);
                    } else {
                        await showToast(changeWindow, 'Transport correct', 'info');
                    }
                }
            }
        }
    } catch (error) {
        console.error('Error in changeOrder:', error);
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
        await waitForLoadingToDisappear(60000, cancelWindow);
        await autoLogin(cancelWindow);
        await new Promise(resolve => setTimeout(resolve, 5000));
        await searchBooking(cancelWindow, blNo);
        //click cancel
        await showToast(cancelWindow, 'Cancel booking', 'success');
    } catch (error) {
        console.error('Error in playAllActions:', error);
        await showToast(cancelWindow, 'Error while canceling booking: ' + '${error.message}', 'error');
    } finally {
        console.log("close cancel window");
    }
}

async function checkingOrder(blNo) {
    const orders = await getOrderKMTCbyBLNo(blNo);
    if (!orders) {
        await dialog.showMessageBox(null, {
            type: 'error',
            message: 'Cannot find orders',
            buttons: ['OK']
        });
        return;
    }
    const order = orders[0];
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
        await executeAction({ type: 'html-input', selector: '#billNbr', content: blNo }, 1000, checkingWindow);
        await new Promise(resolve => setTimeout(resolve, 1000));
        await executeAction({ type: 'html-click', selector: '#searchBtn' }, 1000, checkingWindow);
        await new Promise(resolve => setTimeout(resolve, 5000));
        const url = await checkingWindow.webContents.getURL();
        //check if login page
        if (url.includes('eeir.sipg.com.cn/signIn.html')) {
            await new Promise(resolve => setTimeout(resolve, 3000));
            await executeAction({ type: 'html-input', selector: 'input[name="userName"]', content: "13818787354" }, 1000, checkingWindow);
            await new Promise(resolve => setTimeout(resolve, 1000));
            await executeAction({ type: 'html-input', selector: 'input[name="Password"]', content: "Hll200112*" }, 1000, checkingWindow);
            await new Promise(resolve => setTimeout(resolve, 1000));
            const base64img = await checkingWindow.webContents.executeJavaScript(`
                document.getElementsByClassName("code-img")[0].src.split(',')[1];
            `);
            await new Promise(resolve => setTimeout(resolve, 1000));
            const code = await getCaptchacode(base64img);
            await executeAction({ type: 'html-input', selector: 'input[name="yzm"]', content: code }, 1000, checkingWindow);
            await new Promise(resolve => setTimeout(resolve, 1000));
            await executeAction({ type: 'html-click', selector: '#login' }, 1000, checkingWindow);

            await new Promise((resolve) => {
                const checkUrl = async () => {
                    const currentUrl = await checkingWindow.webContents.getURL();
                    if (currentUrl.includes('eeir.sipg.com.cn/information.html')) {
                        resolve();
                    } else {
                        setTimeout(checkUrl, 1000);
                    }
                };
                checkUrl();
            });

            await new Promise(resolve => setTimeout(resolve, 1000));
            await executeAction({ type: 'html-input', selector: '#billNbr', content: blNo }, 1000, checkingWindow);
            await new Promise(resolve => setTimeout(resolve, 1000));
            await executeAction({ type: 'html-click', selector: '#searchBtn' }, 1000, checkingWindow);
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
            await showToast(checkingWindow, 'Container found', 'success');
        } else {
            console.log("no data");
            const response = await dialog.showMessageBox({
                type: 'question',
                buttons: ['Yes', 'No'],
                defaultId: 1,
                title: 'Check Order in KMTC',
                message: 'No container data found. Would you like check order in KMTC?'
            });
            if (response.response === 0) {
                checkingWindow.loadURL('https://www.ekmtc.com/index.html#/working/progress');
                await new Promise(resolve => setTimeout(resolve, 2000));
                await waitForLoadingToDisappear(60000, checkingWindow);
                await autoLogin(checkingWindow);
                await new Promise(resolve => setTimeout(resolve, 5000));
                await searchBooking(checkingWindow, blNo);
                const bookingNo = await checkingWindow.webContents.executeJavaScript(`
                    (function() {
                        const link = document.querySelector('a[onclick*="BOOKING_EDIT"]');
                        if (!link) {
                            return '';
                        }
                        return link.textContent || '';
                    })();
                `);
                if (!bookingNo || bookingNo.trim() === '') {
                    await showToast(checkingWindow, 'Cannot find booking number', 'warning');
                    return;
                }
                const status = await checkingWindow.webContents.executeJavaScript(`
                    document.getElementsByClassName('label2 green')[0]?.textContent?.trim() || null
                `);
                if (status === 'Confirm') {
                    await showToast(checkingWindow, 'Container already confirmed', 'warning');
                    return;
                }
                console.log(bookingNo);
                if (order.routeCode === 'KCM3' || order.routeCode === 'KCM4' || order.routeCode === 'KCM' || order.routeCode === 'KMSK/S' || order.routeCode === 'FEM/S') {
                    const response = await dialog.showMessageBox({
                        type: 'question',
                        buttons: ['Yes', 'No'],
                        defaultId: 1,
                        title: 'Send Email',
                        message: 'Would you like to send email to KMTC Ms. Xia Yan?'
                    });
                    if (response.response === 0) {
                        await sendEmail(order, 'ptbinh203@gmail.com', bookingNo);
                    }
                } else if (order.routeCode === 'CKI/N' || order.routeCode === 'FEM/N' || order.routeCode === 'INS' || order.routeCode === 'ISS1' || order.routeCode === 'ISS2') {
                    console.log("Ms. Grace Li");
                    const response = await dialog.showMessageBox({
                        type: 'question',
                        buttons: ['Yes', 'No'],
                        defaultId: 1,
                        title: 'Send Email',
                        message: 'Would you like to send email to KMTC Ms. Grace Li?'
                    });
                    if (response.response === 0) {
                        await sendEmail(order, 'ptbinh203@gmail.com', bookingNo);
                    }
                } else if (order.routeCode === 'AIM2' || order.routeCode === 'AIS3' || order.routeCode === 'AIS4' || order.routeCode === 'FME' || order.routeCode === 'FME2' || order.routeCode === 'GCS') {
                    console.log("Ms. Ada Shen");
                    const response = await dialog.showMessageBox({
                        type: 'question',
                        buttons: ['Yes', 'No'],
                        defaultId: 1,
                        title: 'Send Email',
                        message: 'Would you like to send email to KMTC Ms. Ada Shen?'
                    });
                    if (response.response === 0) {
                        await sendEmail(order, 'ptbinh203@gmail.com', bookingNo);
                    }
                } else if (order.routeCode === 'CH1' || order.routeCode === 'CHINA1' || order.routeCode === 'CKI/S' || order.routeCode === 'CVI' || order.routeCode === 'EAX' || order.routeCode === 'KSH') {
                    console.log("Ms. Bonnie Zhao");
                    const response = await dialog.showMessageBox({
                        type: 'question',
                        buttons: ['Yes', 'No'],
                        defaultId: 1,
                        title: 'Send Email',
                        message: 'Would you like to send email to KMTC Ms. Bonnie Zhao?'
                    });
                    if (response.response === 0) {
                        await sendEmail(order, 'ptbinh203@gmail.com', bookingNo);
                    }
                } else if (order.routeCode === 'ANX' || order.routeCode === 'CHT' || order.routeCode === 'CVT' || order.routeCode === 'KTX' || order.routeCode === 'VTX' || order.routeCode === 'VTX3') {
                    console.log("Ms. Lydia Shen");
                    const response = await dialog.showMessageBox({
                        type: 'question',
                        buttons: ['Yes', 'No'],
                        defaultId: 1,
                        title: 'Send Email',
                        message: 'Would you like to send email to KMTC Ms. Lydia Shen?'
                    });
                    if (response.response === 0) {
                        await sendEmail(order, 'ptbinh203@gmail.com', bookingNo);
                    }
                } else if (order.routeCode === 'CJ1' || order.routeCode === 'CNS3' || order.routeCode === 'KMSK/N' || order.routeCode === 'NBS' || order.routeCode === 'NCS' || order.routeCode === 'NTP') {
                    console.log("Mr. Daniel Ji");
                    const response = await dialog.showMessageBox({
                        type: 'question',
                        buttons: ['Yes', 'No'],
                        defaultId: 1,
                        title: 'Send Email',
                        message: 'Would you like to send email to KMTC Mr. Daniel Ji?'
                    });
                    if (response.response === 0) {
                        await sendEmail(order, 'ptbinh203@gmail.com', bookingNo);
                    }
                } else {
                    await showToast(checkingWindow, 'Not found email address', 'error');
                    return;
                }
                await showToast(checkingWindow, 'Email sent successfully', 'success');

            }
        }

        await new Promise(resolve => setTimeout(resolve, 1000));
    } catch (error) {
        console.error('Error in playAllActions:', error);
    } finally {
        console.log("close checking window");
        //checkingWindow.close();
    }
}

async function sendEmail(order, recivemail, bookingNo) {
    try {
        if (order.routeCode &&
            order.vessel &&
            order.voyage &&
            order.blNo &&
            order.endPort &&
            order.containerInfo?.summary &&
            order.grossWeight &&
            bookingNo &&
            order.routeCode.trim() !== '' &&
            order.vessel.trim() !== '' &&
            order.voyage.trim() !== '' &&
            order.blNo.trim() !== '' &&
            order.endPort.trim() !== '' &&
            order.containerInfo.summary.trim() !== '' &&
            order.grossWeight.toString().trim() !== ''
        ) {
            const transport = nodemailer.createTransport({
                host: 'smtp.mxhichina.com',
                port: 465,
                secure: true,
                auth: {
                    user: 'cqb@sfyf.cn',
                    pass: 'Aa123456@#'
                }
            });
            const grossWeightText = parseInt(order.grossWeight) === 0 ? '' : ` ${order.grossWeight}kgs`;
            const mailOptions = {
                from: 'cqb@sfyf.cn',
                to: recivemail,
                subject: `IT TEST 申请放舱: ${order.routeCode} ${order.vessel} ${order.voyage} ${order.blNo} // ${bookingNo} ${order.endPort} ${order.containerInfo.summary}`,
                text: `Dear KMTC,\n\n${order.routeCode} ${order.vessel} ${order.voyage} ${order.blNo} ${order.endPort} ${order.containerInfo.summary} ${grossWeightText}\n\n以上请帮忙放舱 谢谢~`
            };
            await transport.sendMail(mailOptions);
        } else {
            await dialog.showMessageBox(null, {
                type: 'warning',
                message: 'Missing data',
                buttons: ['OK']
            });
        }
    } catch (error) {
        await dialog.showMessageBox(null, {
            type: 'error',
            message: 'Error while sending email: ' + '${error.message}',
            buttons: ['OK']
        });
        console.error('sendEmail error:', error);
    }
}

module.exports = {
    cancelBooking,
    checkingOrder,
    getOrderKMTC,
    playAllActions,
    changeOrder,
    checkDateforBooking
}