const { BrowserWindow, ipcMain, dialog, session } = require('electron')
const path = require('node:path')
const robot = require('robotjs');
const axios = require('axios');
const fs = require('fs');
const util = require('util');
const moment = require('moment-timezone');
const { executeAction, autoLogin, getCaptchacode, searchBooking, showToast } = require('./utils');
const { createEmailWindow, sendEmailfullOrder } = require('./sendMail');
const { getMonthSchedule, getSameRouteKMTC, getSEQbyUnno } = require('./scheduleKMTC');
// const { Wechatferry, WechatferrySDK } = require('@wechatferry/core');

// const wcf = new Wechatferry();
// wcf.start()

async function sendWechatNotification(message) {
    try {
        const mailTransporter = nodemailer.createTransport({
            // host: 'smtp.gmail.com',
            // port: 587,
            host: 'smtpdm.aliyun.com',
            port: 465,
            // secure: true,
            auth: {
              // user: 'gin.itfanyuan@gmail.com',
              user: 'fanyuan@email1.sfyf.cn', // user name
              pass: 'FanyuanZz123'         // password
            }
          });
          try {
            await mailTransporter.sendMail({
              from: 'Fanyuan<fanyuan@email1.sfyf.cn>',
              to: ['[EMAIL_ADDRESS]'],
              subject: `"TEST: " KMTC 自动化订舱`,
              text: message,
            })
            console.log('Email sent successfully for:', message);
        } catch (error) {
            console.error('Failed to send email:', error.message);
        }
    } catch (error) {
        console.error('Failed to send email:', error.message);
    }
}

function portMapping(port, endPortPier) {
    const portMapping = {
        "BANGKOK": "Bangkok, Thailand (BKK)",
        "BOMBAY": "Mumbai, India (BOM)",    
        "CALCUTTA": "Kolkata, India (CCU)",
        "INCHON": "Incheon, Korea",
        "LAT KRABANG": "Latkrabang, Thailand (LKB)",
        "SONEPAT": "Icd Sonipat, India (BDM)",
    };

    if (port === "PORT KELANG" && endPortPier) {
        if (endPortPier === "WEST") {
            return "Port Kelang Westport, Malaysia (PKW)"
        }
        else if (endPortPier === "NORTH") {
            return "Port Kelang Northport, Malaysia (PKG)"
        }
    }
    return portMapping[port] || port;
}

function transPortMapping(transPort) {
    const transPortMapping = {
        "SONEPAT": "SONIPAT",
        "INCHON": "INCHEON",
        "LAT KRABANG": "LATKRABANG",
        "CALCUTTA": "KOLKATA",
        "BOMBAY": "MUMBAI",
    };
    return transPortMapping[transPort] || transPort;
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
        "CASES": "18",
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
        "INTERMEDIATE BULK CONTAINER": "IB",
        "IBC": "IB",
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
        '1': { origin: 'CY', destination: 'CY' },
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

async function retryOperation(operation, maxRetries = 2, delay = 2000) {
    let lastError;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            return await operation();
        } catch (error) {
            lastError = error;
            console.log(`Retry ${attempt}/${maxRetries} failed:`, error.message);

            if (attempt < maxRetries) {
                console.log(`Waiting ${delay / 1000} seconds before retrying...`);
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }
    }
    throw lastError;
}

async function getOrderKMTC(ebNo) {
    const url = `https://www.dadaex.cn/api/seaOrder/getKmtcOrder?ebNo=${ebNo}`;
    // const url = `http://localhost:3001/seaOrder/getKmtcOrder?ebNo=${ebNo}`;
    try {
        let response;
        if (ebNo === "111") {
            response = await retryOperation(async () => {
                return await axios.get(url, {
                    timeout: 10000,
                    headers: {
                        'Accept': 'application/json',
                        'Content-Type': 'application/json'
                    }
                });
            });
        } else {
            response = await retryOperation(async () => {
                return await axios.get(url, {
                    timeout: 10000,
                    headers: {
                        'Accept': 'application/json',
                        'Content-Type': 'application/json'
                    }
                });
            });
        }

        if (!response || !response.data || !response.data.data) {
            console.log('No data returned from API');
            return [];
        }

        if (response.data.data.length === 0) {
            console.log('No orders found');
            return [];
        }

        const orders = response.data.data.map(order => {
            try {
                const ebNo = order.sea_order.ebNo;
                const blNo = order.sea_order.blNo;
                const startPort = order.sea_order.startPortData.nameEn;
                const endPort = order.sea_order.purposePortData.nameEn;
                const transPort = order.sea_order.uploadPortsea.nameEn;
                const endPortPier = order.sea_order.endPortPierData?.nameEn || null;
                let specialRemark = null;
                if (order.specialRemark) {
                    specialRemark = JSON.parse(order.specialRemark);
                }
                const vessel = order.sea_order.shipName;
                const voyage = order.sea_order.voyage;
                const contacts = order.sea_order.sea_order_contacts;
                const shipName = contacts.find(contact => contact.type === false)?.master || null;
                const consigneeName = contacts.find(contact => contact.type === true)?.master || null;
                const notifierName = contacts.find(contact => contact.type === 2)?.master || null;
                const transportTerms = parseTransportTerms(order.sea_order.transportTerms);
                const paymentType = order.sea_order.freightTerms;
                const appointNumber = order.sea_order.appointNub;
                const cargoType = order.sea_order.goods[0].cargoType;
                const amount = parseInt(order.sea_order.goods[0].amount).toString();
                const unit = order.sea_order.goods[0].unit || "PACKAGES";
                const grossWeight = removeTrailingZeros(order.sea_order.goods[0].weight);
                const measurement = removeTrailingZeros(order.sea_order.goods[0].volume);
                const name = order.sea_order.goods[0].name;
                const containerInfo = processContainerTypes(order.sea_order.containner_vgms);
                const santou = order.sea_order.goods[0].shantou;
                const routeCode = order.routeCode;

                const unNub = order.sea_order.goods[0].unNub;
                const dangerClass = order.sea_order.goods[0].dangerClass;
                const flashPoint = order.sea_order.goods[0].dangerPoint;
                const packType = order.sea_order.goods[0].packType;

                const dangerType = order.sea_order.goods[0].dangerType;
                const netWeight = order.sea_order.goods[0].netWeight;
                const psn = order.sea_order.goods[0].psn;
                const mp = order.sea_order.goods[0].mp;
                const emsF = order.sea_order.goods[0].emsF;
                const emsS = order.sea_order.goods[0].emsS;
                const outerQuantity = order.sea_order.goods[0].outerQuantity;
                const outerType = order.sea_order.goods[0].outerType;
                const innerQuantity = order.sea_order.goods[0].innerQuantity;
                const innerType = order.sea_order.goods[0].innerType;
                const technicalName = order.sea_order.goods[0].technicalName;
                const picName = order.sea_order.goods[0].picName;
                const picTel = order.sea_order.goods[0].picTel;
                const casRatio = order.sea_order.goods[0].casRatio;

                return {
                    ebNo, blNo, startPort, transPort, endPort, endPortPier, specialRemark, vessel, voyage, routeCode, shipName, consigneeName, notifierName, transportTerms, paymentType, appointNumber, cargoType, amount, unit, grossWeight, measurement, name, containerInfo, containerInfo, santou,unNub, dangerClass, flashPoint, packType, dangerType, netWeight, psn, mp, emsF, emsS, outerQuantity, innerQuantity, outerType, innerType, technicalName, picName, picTel, casRatio
                };
            } catch (error) {
                console.error('Error processing order:', error.message);
                return null;
            }
        }).filter(order => order !== null);

        return orders;
    } catch (error) {
        console.error('Error fetching KMTC data:', error.message);
        return [];
    }
}

async function getOrderKMTCbyBLNo(blNo) {
    try {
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
            let specialRemark = null;
            if (order.specialRemark) {
                specialRemark = JSON.parse(order.specialRemark);
            }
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
            selfCon: true,
            goodsInfo: containner_vgms.filter(item => item.cType === cType)
                .flatMap(item => item.goodsInfo || []),
            specialMsg: containner_vgms.find(item => item.cType === cType)?.specialMsg || null,
        });

        if (containerSummary) containerSummary += '/';
        containerSummary += `${conSize}${containerType}X${count}`;
    }

    for (const [cType, count] of Object.entries(nonSelfContainerCounts)) {
        const containerCode = containerTypeMap[cType] || 'Unknown';
        const conSize = containerCode.slice(0, 2);
        let containerType = containerCode.slice(2);
        result.push({
            conSize,
            containerType,
            quantity: count,
            selfCon: false,
            goodsInfo: containner_vgms.filter(item => item.cType == cType)
                .flatMap(item => item.goodsInfo || []),
            specialMsg: containner_vgms.find(item => item.cType === cType)?.specialMsg || null,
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

// async function getChangeKMTC(vessel, voyage) {
//     try {
//         const response = await axios.get(`http://localhost:3001/vn/changekmtc/getChangeKMTC`);
//         if (!response.data.data || !Array.isArray(response.data.data)) {
//             console.error('Invalid data format received:', response.data.data);
//             return null;
//         }
//         const data = response.data.data;
//         const result = data.find(item =>
//             item.newVessel &&
//             item.newVoyage &&
//             item.newVessel.includes(vessel) &&
//             item.newVoyage.includes(voyage)
//         );
//         return result ? { oldVessel: result.oldVessel, oldVoyage: result.oldVoyage, dateChange: result.dateChange } : null;
//     } catch (error) {
//         console.error('Error fetching change KMTC:', error);
//         return null;
//     }
// }

async function checkDateforBooking(vessel, voyage, cargoType) {
    try {
        const response = await axios.get(`https://www.dadaex.cn/api/vn/kmtc/getBookingKMTC`);
        if (!response.data.data?.data || !Array.isArray(response.data.data?.data)) {
            console.error('Invalid data format received:', response.data.data?.data);
            return null;
        }

        const data = response.data.data?.data;
        let result = data.find(item =>
            (item.vessel && vessel && voyage &&
                item.voyage &&
                item.vessel.includes(vessel) &&
                item.voyage.includes(voyage)) ||
            (item.shipName && vessel && voyage &&
                item.shipName.includes(vessel) &&
                item.shipName.includes(voyage)) &&
            item.additionalRemark !== "只接非普货"
        );

        // if (!result) {
        //     const changeResult = await getChangeKMTC(vessel, voyage);
        //     if (changeResult) {
        //         result = data.find(item =>
        //             (item.vessel &&
        //                 item.voyage &&
        //                 item.vessel.includes(changeResult.oldVessel) &&
        //                 item.voyage.includes(changeResult.oldVoyage)) ||
        //             (item.shipName &&
        //                 item.shipName.includes(changeResult.oldVessel) &&
        //                 item.shipName.includes(changeResult.oldVoyage)) &&
        //             item.additionalRemark !== "只接非普货"
        //         );
        //     }
        // }

        return result ? result.dateNormal : null;
    } catch (error) {
        console.error('Error checking date for booking:', error);
        return null;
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
                    console.log("loading disappeared");
                } else if (Date.now() - startTime > timeout) {
                    clearInterval(checkInterval);
                    reject(new Error('Timeout waiting for loading to disappear'));
                }
            } catch (error) {
                clearInterval(checkInterval);
                reject(error); // Lỗi khác
            }
        }, 500);
    });
}

async function waitUploadFile(timeout = 60000, bookingWindow) {
    return new Promise((resolve, reject) => {
        const startTime = Date.now();
        const checkInterval = setInterval(async () => {
            try {
                const isVisible = await bookingWindow.webContents.executeJavaScript(`
                    !!document.getElementById('DEXT_fiVe_UP_ly_wrapper') && document.getElementById('DEXT_fiVe_UP_ly_wrapper').style.display !== 'none'
                `);

                if (!isVisible) {
                    clearInterval(checkInterval);
                    resolve();
                    console.log("Upload dialog disappeared");
                } else if (Date.now() - startTime > timeout) {
                    clearInterval(checkInterval);
                    reject(new Error('Timeout waiting for upload dialog to disappear'));
                }
            } catch (error) {
                clearInterval(checkInterval);
                reject(error);
            }
        }, 500);
    });
}

async function cutText(text, maxLength = 50) {
    const removeNewLine = text.replace(/\n/g, '').replace(/\s+/g, ' ');
    const cleanText = removeNewLine.replace(/^#\d{10}\s+/, '');

    if (cleanText.length <= maxLength) {
        return {
            cutPart: cleanText,
            remaining: ''
        };
    }

    let cutPart = cleanText.substring(0, maxLength);
    const lastSpaceIndex = Math.max(
        cutPart.lastIndexOf(' '),
        cutPart.lastIndexOf('\n')
    );

    if (lastSpaceIndex !== -1) {
        cutPart = cleanText.substring(0, lastSpaceIndex);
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

async function changeOrderStatus(ebNo, remarkSpe, status) {
    try {
        let requestBody = {
            ebNo: ebNo,
            remarkSpe: remarkSpe
        };
        if (status) {
            requestBody.status = "2";
            requestBody.dcstatus = "1";
        }
        const response = await axios.post('https://www.dadaex.cn/api/seaOrder/changeStatus', requestBody);
        if (response.status === 200) {
            console.log('success:', response.data);
            return true;
        } else {
            console.error('error:', response.status);
            return false;
        }
    } catch (error) {
        console.error('error:', error);
        return false;
    }
}

async function getFilesKMTC(orderNo) {
    try {
        const response = await axios.get(`https://www.dadaex.cn/api/seaOrder/getSimpleFile?oid=${orderNo}`);
        // const response = await axios.get(`http://localhost:3001/seaOrder/getSimpleFile?oid=${orderNo}`);
        const files = response.data.data.map(file => ({
            name: file.name,
            fileType: file.fileType,
            type: 'application/octet-stream',
            link: "https://www.dadaex.cn/api" + file.link
        }));
        return files;
    } catch (error) {
        console.error('Error fetching files KMTC:', error);
        return null;
    }
}

async function changeBlNo(ebNo, blNo) {
    try {
        const response = await axios.post('https://www.dadaex.cn/api/seaOrder/updateBlNo', {
            ebNo: ebNo,
            blNo: blNo
        });
        if (response.status === 200) {
            console.log('success:', response.data);
            return true;
        } else {
            console.error('error:', response.status);
            return false;
        }
    } catch (error) {
        console.error('error:', error);
        return false;
    }
}

function converPackType(packType) {
    const mapping = {
        "3": "III",
        "2": "II",
        "1": "I",
        "0": "-",
    };
    return mapping[packType] || null;
}

function convertInnerType(innerType) {
    const mapping = {
        "BATTERIES": "BATT",
        "DEFECTIVE BATTERIES": "DFC BATT",
        "DISPOSAL BATTERIES": "DIS BATT",
        "DAMAGED BATTERIES": "DMG BATT",
        "FIBRE": "FBR",
        "FIBREBOARD BOXES": "FBR BOX",
        "FIBREBOARD RECEPTACLES": "FBR RCP",
        "FIBREBOARD SHEETS": "FBR SHT",
        "FIBREBOARD TRAYS": "FBR TRAY",
        "FIBREBOARD TUBES": "FBR TUB",
        "FLEXIBLE PACKAGINGS": "FLX PKG",
        "GLASS": "GLS",
        "METAL": "MET",
        "METAL RECEPTACLES": "MET RCP",
        "METAL TUBES": "MET TUB",
        "PAPER": "PAP",
        "PAPER BAGS": "PAP BAG",
        "PAPER RECEPTACLES": "PAP RCP",
        "PAPER SHEETS": "PAP SHT",
        "PLASTICS": "PLS",
        "PLASTICS BAGS": "PLS BAG",
        "PLASTICS BOXES": "PLS BOX",
        "PLASTICS FILM LINING": "PLS FLM",
        "PLASTICS RECEPTACLES": "PLS RCP",
        "PLASTICS SHEETS": "PLS SHT",
        "PLASTICS TRAYS": "PLS TRAY",
        "PLASTICS TUBES": "PLS TUB",
        "RECYCLING BATTERIES": "RCY BATT",
        "REELS": "REEL",
        "RUBBER BAGS": "RUB BAG",
        "RUBBER LINED": "RUB LND",
        "RUBBER RECEPTACLES": "RUB RCP",
        "STEELS": "STL",
        "TEXTILE BAGS": "TXT BAG",
        "TEXTILE, PLASTIC COATED BAGS": "TXT CBAG",
        "TEXTILE LINED": "TXT LND",
        "TEXTILE SHEETS": "TXT SHT",
        "USED BATTERIES": "USED BATT",
        "WOOD BOXES": "WD BOX",
        "WOOD RECEPTACLES": "WD RCP",
        "WOOD TRAYS": "WD TRAY",
        "WATER-RESISTANT BAGS": "WTR BAG",
        "WATER-RESISTANT COATING": "WTR COAT",
        "WOVEN BAGS": "WVN BAG",
        "WOVEN RECEPTACLES": "WVN RCP",
        "-": "-"
    };
    return mapping[innerType.toUpperCase()] || innerType;
}

async function uploadFile(order, bookingWindow) {
    if (order.files.length > 0) {
        await executeAction({ type: 'html-click', selector: '.button.sm.gray.file' }, 500, bookingWindow);
        await executeAction({ type: 'get-file-input-from-multiple-urls', files: order.files }, 500, bookingWindow);
        console.log(order.files, "files");
        await waitUploadFile(60000, bookingWindow);
        for (let i = 0; i < order.files.length; i++) {
            await bookingWindow.webContents.executeJavaScript(`
            (async () => {
                const fileIframe = document.querySelector('iframe[title="DEXT5Upload Area"]');
                const fileIframeDocument = fileIframe.contentDocument || fileIframe.contentWindow.document;
                const select = fileIframeDocument.querySelectorAll('select[style="width: 99%; height: 15px;"]')[${i}];
                if(${order.files[i].fileType.id} === 1) {
                    select.value = "01";
                    select.dispatchEvent(new Event('input', { bubbles: true }));
                    select.dispatchEvent(new Event('blur', { bubbles: true }));
                    select.dispatchEvent(new Event('change', { bubbles: true }));
                    const evt = new InputEvent('input', { bubbles: true, cancelable: true });
                    select.dispatchEvent(evt);
                    select.click();
                }
            })()
            `);
        }
        await executeAction({ type: 'html-click', selector: '.layer_close' }, 500, bookingWindow);
    }
}

async function isInputDisabled(selector, window) {
    const element = await window.webContents.executeJavaScript(`
        if(document.querySelector('${selector}')) {
            document.querySelector('${selector}').disabled
        }
    `);
    console.log(element, "element");
    return element;
}

async function bookingSpecial(order, bookingWindow, actionDelay) {
    for (let i = 0; i < order.containerInfo.containers.length; i++) {
        const container = order.containerInfo.containers[i];
        if (container.containerType === "RF") {
            await executeAction({ type: 'html-input-blur', selector: '#rfSetupTmpr_' + i, content: container.specialMsg.match(/\d+/g)[0] }, 500, bookingWindow);
            await executeAction({ type: 'html-input-blur-2', selector: 'select[class=temperature]', index: i, content: "C" }, 500, bookingWindow);
        }
    }
}

async function bookingDangerous(order, bookingWindow, actionDelay) {
    if (order.dangerType === 0 || order.dangerType === 1) {
        await executeAction({ type: 'html-input-blur', selector: '#cgoTypCd_0', content: "01" }, 500, bookingWindow);
        await bookingWindow.webContents.executeJavaScript(`
            var alertbutton1 = document.querySelector('#e-alert-set1-btn1');
            if (alertbutton1 && alertbutton1.textContent.trim() === 'Ok') {
                alertbutton1.click();
            }
        `);
        await new Promise(resolve => setTimeout(resolve, actionDelay));
        const imdgSeq = await getSEQbyUnno(order.unNub, order.dangerClass, order.packType, order.psn);
        await executeAction({ type: 'html-click', selector: '#imdunNo_1_0' }, 500, bookingWindow);
        await executeAction({ type: 'html-input-blur', selector: '#unno', content: order.unNub }, 500, bookingWindow);
        await bookingWindow.webContents.executeJavaScript(`
            document.querySelectorAll(".button.blue.sh")[1].click()
        `);
        await new Promise(resolve => setTimeout(resolve, 1000));
        await executeAction({ type: 'html-input-blur-2', selector: 'select[name=mplt]', index: parseInt(imdgSeq) - 1, content: order.mp === true ? "Y" : "N" }, 200, bookingWindow);
        if (order.mp === true) {
            await executeAction({ type: 'html-input-blur-2', selector: 'input[name=tchlNm]', index: parseInt(imdgSeq) - 1, content: order.technicalName }, 500, bookingWindow);
        }
        await bookingWindow.webContents.executeJavaScript(`
            document.querySelectorAll(".button.blue.sm")[${parseInt(imdgSeq)}].click()
        `);
        await new Promise(resolve => setTimeout(resolve, 1000));
        if (await isInputDisabled('#imdgGrpCd_1_0', bookingWindow) === false) {
            await executeAction({ type: 'html-input-blur', selector: '#imdgGrpCd_1_0', content: "19" }, 1000, bookingWindow);
        }
        await executeAction({ type: 'html-input-blur', selector: '#dgRsdCd_1_0', content: "01" }, 1000, bookingWindow);
        if (order.flashPoint && order.flashPoint !== "0" && order.flashPoint !== "NO") {
            await executeAction({ type: 'html-input-blur', selector: '#flsTmpr_1_0', content: order.flashPoint }, 200, bookingWindow);
        }
        await executeAction({ type: 'html-input-blur', selector: '#grsWt_1_0', content: removeTrailingZeros(order.grossWeight) }, 200, bookingWindow);
        await executeAction({ type: 'html-input-blur', selector: '#netWt_1_0', content: removeTrailingZeros(order.netWeight) }, 200, bookingWindow);
        if (await isInputDisabled('#emsFeCd_1_0', bookingWindow) === false) {
            await executeAction({ type: 'html-input-blur', selector: '#emsFeCd_1_0', content: order.emsF }, 200, bookingWindow);
        }
        if (await isInputDisabled('#emsSeCd_1_0', bookingWindow) === false) {
            await executeAction({ type: 'html-input-blur', selector: '#emsSeCd_1_0', content: order.emsS }, 200, bookingWindow);
        }
        await executeAction({ type: 'html-input-blur', selector: '#dgPkgQty_1_0', content: order.outerQuantity }, 200, bookingWindow);
        await executeAction({ type: 'html-input-blur', selector: '#dgMatlCd_1_0', content: order.outerType }, 500, bookingWindow);
        if (order.outerType.includes("4G")) {
            await executeAction({ type: 'html-input-blur', selector: '#isdDgPkgQty_1_0', content: order.innerQuantity }, 200, bookingWindow);
            await executeAction({ type: 'html-input-blur', selector: '#dgCatCd_1_0', content: convertInnerType(order.innerType.trim()) }, 500, bookingWindow);
        } else {
            await executeAction({ type: 'html-input-blur', selector: '#dgCatCd_1_0', content: "-" }, 200, bookingWindow);
            await executeAction({ type: 'html-input-blur', selector: '#isdDgPkgQty_1_0', content: "0" }, 500, bookingWindow);
        }
        await executeAction({ type: 'html-input-blur', selector: '#emrPicNm_1_0', content: order.picName }, 200, bookingWindow);
        await executeAction({ type: 'html-input-blur', selector: '#emrTelNo_1_0', content: order.picTel }, 200, bookingWindow);
        for (let i = 0; i < order.casRatio.length; i++) {
            await executeAction({ type: 'html-input-blur', selector: '#casNo_0_' + i, content: order.casRatio[i].casNo }, 200, bookingWindow);
            await executeAction({ type: 'html-input-blur', selector: '#rto_0_' + i, content: order.casRatio[i].ratio.toString() }, 200, bookingWindow);
            if (i < order.casRatio.length - 1) {
                await bookingWindow.webContents.executeJavaScript(`
                    document.getElementsByClassName('tbl_icon plus')[2].click()
                `)
            }
        }
    } else if (order.dangerType === 2 || order.dangerType === 3) {
        let index = 2;
        let index2 = 1;
        for (let k = 0; k < order.containerInfo.containers.length; k++) {
            await executeAction({ type: 'html-input-blur', selector: '#cgoTypCd_' + k, content: "01" }, 500, bookingWindow);
            await bookingWindow.webContents.executeJavaScript(`
                var alertbutton1 = document.querySelector('#e-alert-set1-btn1');
                if (alertbutton1 && alertbutton1.textContent.trim() === 'Ok') {
                    alertbutton1.click();
                }
            `);
            await new Promise(resolve => setTimeout(resolve, actionDelay));
            for (let i = 0; i < order.containerInfo.containers[k].goodsInfo.length; i++) {
                const goodsInfo = order.containerInfo.containers[k].goodsInfo[i];
                console.log(goodsInfo, "goodsInfo");
                const imdgSeq = await getSEQbyUnno(goodsInfo.unNub, goodsInfo.dangerClass, converPackType(goodsInfo.packType), goodsInfo.psn);
                console.log(imdgSeq, "imdgSeq");
                await executeAction({ type: 'html-click', selector: '#imdunNo_' + (k + 1) + '_' + i }, 500, bookingWindow);
                await executeAction({ type: 'html-input-blur', selector: '#unno', content: goodsInfo.unNub }, 500, bookingWindow);
                await bookingWindow.webContents.executeJavaScript(`
                    document.querySelectorAll(".button.blue.sh")[1].click()
                `);
                await new Promise(resolve => setTimeout(resolve, 1000));
                await executeAction({ type: 'html-input-blur-2', selector: 'select[name=mplt]', index: parseInt(imdgSeq) - 1, content: goodsInfo.mp === true ? "Y" : "N" }, 200, bookingWindow);
                if (goodsInfo.mp == true) {
                    await executeAction({ type: 'html-input-blur-2', selector: 'input[name=tchlNm]', index: parseInt(imdgSeq) - 1, content: goodsInfo.technicalName }, 500, bookingWindow);
                }
                await bookingWindow.webContents.executeJavaScript(`
                    document.querySelectorAll(".button.blue.sm")[${parseInt(imdgSeq)}].click()
                `);
                await new Promise(resolve => setTimeout(resolve, 1000));
                if (await isInputDisabled('#imdgGrpCd_' + (k + 1) + '_' + i, bookingWindow) === false) {
                    await executeAction({ type: 'html-input-blur', selector: '#imdgGrpCd_' + (k + 1) + '_' + i, content: "19" }, 1000, bookingWindow);
                }
                await executeAction({ type: 'html-input-blur', selector: '#dgRsdCd_' + (k + 1) + '_' + i, content: "01" }, 1000, bookingWindow);
                if (goodsInfo.dangerPoint && goodsInfo.dangerPoint !== "0" && goodsInfo.dangerPoint !== "NO") {
                    await executeAction({ type: 'html-input-blur', selector: '#flsTmpr_' + (k + 1) + '_' + i, content: goodsInfo.dangerPoint }, 200, bookingWindow);
                }

                await executeAction({ type: 'html-input-blur', selector: '#grsWt_' + (k + 1) + '_' + i, content: removeTrailingZeros(goodsInfo.grossWeight) }, 200, bookingWindow);
                await executeAction({ type: 'html-input-blur', selector: '#netWt_' + (k + 1) + '_' + i, content: removeTrailingZeros(goodsInfo.netWeight) }, 200, bookingWindow);
                if (await isInputDisabled('#emsFeCd_' + (k + 1) + '_' + i, bookingWindow) === false) {
                    await executeAction({ type: 'html-input-blur', selector: '#emsFeCd_' + (k + 1) + '_' + i, content: goodsInfo.emsF }, 200, bookingWindow);
                }
                if (await isInputDisabled('#emsSeCd_' + (k + 1) + '_' + i, bookingWindow) === false) {
                    await executeAction({ type: 'html-input-blur', selector: '#emsSeCd_' + (k + 1) + '_' + i, content: goodsInfo.emsS }, 200, bookingWindow);
                }
                await executeAction({ type: 'html-input-blur', selector: '#dgPkgQty_' + (k + 1) + '_' + i, content: goodsInfo.outerQuantity }, 200, bookingWindow);
                await executeAction({ type: 'html-input-blur', selector: '#dgMatlCd_' + (k + 1) + '_' + i, content: goodsInfo.outerType }, 500, bookingWindow);
                if (goodsInfo.outerType.includes("4G")) {
                    await executeAction({ type: 'html-input-blur', selector: '#isdDgPkgQty_' + (k + 1) + '_' + i, content: goodsInfo.innerQuantity }, 200, bookingWindow);
                    await executeAction({ type: 'html-input-blur', selector: '#dgCatCd_' + (k + 1) + '_' + i, content: convertInnerType(goodsInfo.innerType) }, 500, bookingWindow);
                } else {
                    await executeAction({ type: 'html-input-blur', selector: '#dgCatCd_' + (k + 1) + '_' + i, content: "-" }, 200, bookingWindow);
                    await executeAction({ type: 'html-input-blur', selector: '#isdDgPkgQty_' + (k + 1) + '_' + i, content: "0" }, 500, bookingWindow);
                }
                await executeAction({ type: 'html-input-blur', selector: '#emrPicNm_' + (k + 1) + '_' + i, content: goodsInfo.picName }, 200, bookingWindow);
                await executeAction({ type: 'html-input-blur', selector: '#emrTelCtrNo_' + (k + 1) + '_' + i, content: "86" }, 200, bookingWindow);
                await executeAction({ type: 'html-input-blur', selector: '#emrTelNo_' + (k + 1) + '_' + i, content: goodsInfo.picTel }, 200, bookingWindow);
                for (let j = 0; j < goodsInfo.casRatio.length; j++) {
                    await executeAction({ type: 'html-input-blur-2', selector: '#casNo_' + i + '_' + j, index: k, content: goodsInfo.casRatio[j].casNo }, 200, bookingWindow);
                    await executeAction({ type: 'html-input-blur-2', selector: '#rto_' + i + '_' + j, index: k, content: goodsInfo.casRatio[j].ratio.toString() }, 200, bookingWindow);
                    if (j < goodsInfo.casRatio.length - 1) {
                        await bookingWindow.webContents.executeJavaScript(`
                            document.getElementsByClassName('tbl_icon plus')[${index}].click()
                        `)
                    }
                }
                index += 1;
                if (i < order.containerInfo.containers[k].goodsInfo.length - 1) {
                    await bookingWindow.webContents.executeJavaScript(`
                        document.getElementsByClassName('tbl_icon plus')[${index2}].click()
                    `)
                }
            }
            index += 1;
            index2 += order.containerInfo.containers[k].goodsInfo.length + 1;
        }
    }
    // await uploadFile(order, bookingWindow);
}

async function actionBooking(order, bookingWindow, actionDelay) {
    await new Promise(resolve => setTimeout(resolve, 100));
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
    await executeAction({ type: 'html-input-blur', selector: '#shprCstEnm', content: shipperParts.cutPart }, 500, bookingWindow);
    if (shipperParts.remaining) {
        await executeAction({ type: 'html-input-blur', selector: '#shprCstAddr', content: shipperParts.remaining }, 500, bookingWindow);
    }
    //type cnee name
    await new Promise(resolve => setTimeout(resolve, actionDelay));
    const consigneeParts = await cutText(order.consigneeName.replace(/\n/g, ' '));
    await executeAction({ type: 'html-input-blur', selector: '#cneCstEnm', content: consigneeParts.cutPart }, 500, bookingWindow);
    if (consigneeParts.remaining) {
        await executeAction({ type: 'html-input-blur', selector: '#cneCstAddr', content: consigneeParts.remaining }, 500, bookingWindow);
    }
    //type notifier name
    await new Promise(resolve => setTimeout(resolve, actionDelay));
    if (order.notifierName.includes('SAME AS CONSIGNEE')) {
        await executeAction({ type: 'html-click', selector: '#cneeCopy' }, 500, bookingWindow);
    } else {
        const notifierParts = await cutText(order.notifierName.replace(/\n/g, ' '));
        await executeAction({ type: 'html-input-blur', selector: '#ntifCstEnm', content: notifierParts.cutPart }, 500, bookingWindow);
        if (notifierParts.remaining) {
            await executeAction({ type: 'html-input-blur', selector: '#ntifCstAddr', content: notifierParts.remaining }, 500, bookingWindow);
        }
    }
    await executeAction({ type: 'html-input-blur', selector: '#cnePicNm', content: "1" }, 100, bookingWindow);
    //type cnee name
    await executeAction({ type: 'html-input-blur', selector: '#cnePicTelNo', content: "1" }, 100, bookingWindow);
    //type cnee fax
    await executeAction({ type: 'html-input-blur', selector: '#cnePicFaxNo', content: "1" }, 100, bookingWindow);
    //type cnee email
    await executeAction({ type: 'html-input-blur', selector: '#cnePicEmlAddr', content: "NORA@SFYF.CN" }, 0, bookingWindow);
    //select type chemical or not
    if (order.cargoType === true || (order.cargoType === 2 && (order.dangerType === 1 || order.dangerType === 2))) {
        await bookingWindow.webContents.executeJavaScript(`
            document.getElementById('chemicalY').click()
        `)
    } else {
        await bookingWindow.webContents.executeJavaScript(`
            document.getElementById('chemicalN').click()
        `)
    }
    if (order.transportTerms.origin !== "01" && order.transportTerms.destination !== "01") {
        await executeAction({ type: 'html-input-blur', selector: '#polShtmCd', content: order.transportTerms.origin }, 100, bookingWindow);
        await executeAction({ type: 'html-input-blur', selector: '#podShtmCd', content: order.transportTerms.destination }, 100, bookingWindow);
    }
    if (order.paymentType === true) {
        await executeAction({ type: 'html-input-blur', selector: '#frtPncCd', content: "C" }, 500, bookingWindow);
        await new Promise(resolve => setTimeout(resolve, 1000));
        await executeAction({ type: 'html-input-blur', selector: '#soNo', content: order.appointNumber }, 100, bookingWindow);
    }
    //type amount
    await new Promise(resolve => setTimeout(resolve, actionDelay));
    await executeAction({ type: 'html-input-blur', selector: '#pkgQty', content: order.amount }, 100, bookingWindow);
    //select 
    await new Promise(resolve => setTimeout(resolve, actionDelay));
    const unit = unitCode(order.unit);
    await executeAction({ type: 'html-input-blur', selector: '#pkgCd', content: unit }, 100, bookingWindow);
    //type gross weight
    await new Promise(resolve => setTimeout(resolve, 1000));
    await executeAction({ type: 'html-input-blur', selector: '#grsWt', content: order.grossWeight }, 100, bookingWindow);
    //type measurement
    await new Promise(resolve => setTimeout(resolve, 1000));
    await executeAction({ type: 'html-input-blur', selector: '#grsCbm', content: order.measurement }, 100, bookingWindow);
    //type commodity
    await new Promise(resolve => setTimeout(resolve, actionDelay));
    const commodity = order.name.split('**')[0];
    // .replace(/\(([\s\S]*?)\)/g, (match, inside) => {
    //     if (inside.includes('HS')) {
    //         return '(' + inside.replace(/HS[:：]\d+/g, '').split(/,|\n/).map(x => x.trim()).filter(x => x).join('/') + ')';
    //     }
    //     return match;
    // })
    // .split('\n')
    // .map(x => x.trim()
    //     .replace(/\s*HS(\s*CODE)?\s*[:：]?\s*[\d\.]+/i, '')
    // )
    // .filter(x => x && !/^(HS CODE|HS|HS NO)[:：]/i.test(x))
    // .join('\n');
    await executeAction({
        type: 'html-input-blur', selector: '#autocomplete-form-input', content: commodity
            .replace(/\s+/g, ' ')
    }, 1000, bookingWindow);
    await bookingWindow.webContents.executeJavaScript(`
    document.querySelectorAll('.list-group-item.list-group-item-action')?.[document.querySelectorAll('.list-group-item.list-group-item-action').length - 1]?.click();
    `)
    //select container
    await new Promise(resolve => setTimeout(resolve, 100));
    for (let i = 0; i < order.containerInfo.containers.length; i++) {
        const container = order.containerInfo.containers[i];
        //select size
        await executeAction({ type: 'html-input-blur', selector: '#cntrSzCd_' + i, content: container.conSize }, 100, bookingWindow);
        //select type
        const containerType = container.containerType === 'HQ' ? 'HC' : container.containerType;
        await executeAction({ type: 'html-input-blur', selector: '#cntrTypCd_' + i, content: containerType }, 100, bookingWindow);
        //select self container
        await executeAction({ type: 'html-input-blur', selector: '#cntrQty_' + i, content: container.quantity.toString() }, 500, bookingWindow);
        if (container.selfCon === true) {
            await executeAction({ type: 'html-click', selector: '#shprVanYn_' + i }, 500, bookingWindow);
        }
        // choose date
        const today = moment().format('YYYY.MM.DD');
        await executeAction({ type: 'html-input-blur', selector: '#pcupReqDt_' + i, content: today }, 500, bookingWindow);
        //click pick up place
        await executeAction({ type: 'html-click', selector: '#pcupCyNm_' + i }, 500, bookingWindow);
        await bookingWindow.webContents.executeJavaScript(`
    try {
        if (window.app) {
            window.app.$emit('selectFunc', {
            plcCd: "SHA",
            plcEnm: "SHANGHAI,CHINA",
            cyCd: "CXIC",
            cyNm: "Changzhu Xinhuchang Intrn'l Container Co", 
            rstChk: "0"
            });
            setTimeout(() => {
            window.app.$emit('close');
            }, 500);
        }
    } catch (error) {
        console.error('Error:', error);
    }
  `);
        // await executeAction({ type: 'click', x: 925, y: 505 }, 1000, bookingWindow);
        if (i < order.containerInfo.containers.length - 1) {
            await bookingWindow.webContents.executeJavaScript(`
          document.getElementsByClassName('tbl_icon plus')[0].click()
      `)
        }
    }
    if (order.cargoType === 2) {
        await bookingDangerous(order, bookingWindow, actionDelay);
    }

    //write santou
    await new Promise(resolve => setTimeout(resolve, actionDelay));
    await executeAction({ type: 'html-input-blur', selector: '#mrk_0', content: order.santou }, 500, bookingWindow);

    //write remark
    await new Promise(resolve => setTimeout(resolve, actionDelay));
    await executeAction({ type: 'html-input-blur', selector: '#dscr_0', content: commodity }, 500, bookingWindow);
}

async function confirmBooking(isWindowClosed, order, bookingWindow) {
    const now = moment().tz('Asia/Ho_Chi_Minh');
    if (now.hour() < 8) {
        const target = moment().tz('Asia/Ho_Chi_Minh').hour(8).minute(0).second(2);
        const msToWait = target.diff(now);
        console.log(`waiting for 8am... (${msToWait / 1000} seconds)`);
        const showCountdown = () => {
            if (isWindowClosed || bookingWindow.isDestroyed()) {
                clearInterval(countdownInterval);
                return;
            }
            const remaining = moment.duration(target.diff(moment().tz('Asia/Ho_Chi_Minh')));
            const hours = String(remaining.hours()).padStart(2, '0');
            const minutes = String(remaining.minutes()).padStart(2, '0');
            const seconds = String(remaining.seconds()).padStart(2, '0');
            const countdownText = `${hours}:${minutes}:${seconds}`;
            bookingWindow.webContents.executeJavaScript(`
              (function() {
                  let countdownContainer = document.getElementById('countdown-container');
                  if (!countdownContainer) {
                      countdownContainer = document.createElement('div');
                      countdownContainer.id = 'countdown-container';
                      countdownContainer.style.cssText = \`
                          position: fixed;
                          top: 20px;
                          right: 20px;
                          z-index: 9999;
                      \`;
                      document.body.appendChild(countdownContainer);
                  }
                  let countdown = document.getElementById('countdown-timer');
                  if (!countdown) {
                      countdown = document.createElement('div');
                      countdown.id = 'countdown-timer';
                      countdown.style.cssText = \`
                          background: #4CAF50;
                          color: white;
                          padding: 15px 25px;
                          border-radius: 5px;
                          box-shadow: 0 2px 5px rgba(0,0,0,0.2);
                          font-size: 24px;
                          font-family: 'Courier New', monospace;
                          min-width: 200px;
                          text-align: center;
                          animation: slideIn 0.5s;
                          transition: all 0.3s ease;
                          font-weight: bold;
                      \`;
                      countdownContainer.appendChild(countdown);
                      if (!document.getElementById('countdown-style')) {
                          const style = document.createElement('style');
                          style.id = 'countdown-style';
                          style.textContent = \`
                              @keyframes slideIn {
                                  from { transform: translateX(100%); opacity: 0; }
                                  to { transform: translateX(0); opacity: 1; }
                              }
                          \`;
                          document.head.appendChild(style);
                      }
                  }
                  countdown.textContent = '${countdownText}';
              })()
            `).catch(error => {
                if (!isWindowClosed) {
                    console.error('Error updating countdown:', error);
                }
            });
        };
        const countdownInterval = setInterval(showCountdown, 1000);
        showCountdown();
        try {
            const abortController = new AbortController();
            const { signal } = abortController;
            const cleanup = () => {
                abortController.abort();
                clearInterval(countdownInterval);
            };
            bookingWindow.on('closed', cleanup);
            await new Promise((resolve, reject) => {
                const timeoutId = setTimeout(() => {
                    resolve();
                }, msToWait);
                signal.addEventListener('abort', () => {
                    clearTimeout(timeoutId);
                    reject(new Error('Window closed'));
                });
                const checkInterval = setInterval(() => {
                    if (isWindowClosed || bookingWindow.isDestroyed()) {
                        clearInterval(checkInterval);
                        abortController.abort();
                    }
                }, 1000);
            });
            // Xóa event listener
            bookingWindow.removeListener('closed', cleanup);
            if (isWindowClosed) return;
            clearInterval(countdownInterval);
            await bookingWindow.webContents.executeJavaScript(`
              const countdown1 = document.getElementById('countdown-container');
              if (countdown1) {
                  countdown1.remove();
              }
          `);
            console.log("It's 8 AM, starting booking process..." + order.ebNo);
            await bookingWindow.webContents.executeJavaScript(`
                document.getElementsByClassName('button blue lg mr5')[1].click();
            `);
            await waitForLoadingToDisappear(60000, bookingWindow);
            await executeAction({ type: 'html-click', selector: '#e-alert-set2-btn1' }, 1000, bookingWindow);
            await waitForLoadingToDisappear(60000, bookingWindow);
            await executeAction({ type: 'html-click', selector: '#e-alert-set2-btn1' }, 1000, bookingWindow);
            await waitForLoadingToDisappear(60000, bookingWindow);
            await executeAction({ type: 'html-click', selector: '#e-alert-set1-btn1' }, 1000, bookingWindow);
            await waitForLoadingToDisappear(60000, bookingWindow);
            await new Promise(resolve => setTimeout(resolve, 2000));
            const blNo = await bookingWindow.webContents.executeJavaScript(`
                document.querySelector('#srList')?.value || null
            `);
            if (blNo) {
                await changeOrderStatus(order.ebNo, "系统已自动订舱", true);
                await new Promise(resolve => setTimeout(resolve, 2000));
                await changeBlNo(order.ebNo, "KMTC" + blNo);
            } else {
                await sendWechatNotification(order.ebNo + " 订舱失败");
                return;
            }
            bookingWindow.show();
            bookingWindow.focus();
            await showToast(bookingWindow, 'Booking done', 'success');
            await sendWechatNotification(order.ebNo + " 订舱完成");
            await new Promise(resolve => setTimeout(resolve, 5000));
            bookingWindow.webContents.removeAllListeners();
            bookingWindow.close();
        } catch (error) {
            if (!isWindowClosed) {
                clearInterval(countdownInterval);
                await bookingWindow.webContents.executeJavaScript(`
                  const countdownC = document.getElementById('countdown-container');
                  if (countdownC) {
                      countdownC.remove();
                  }
              `);
                console.error("Error in delayed booking:", error);
                await showToast(bookingWindow, 'Error in delayed booking', 'error');
            }
        }
    } else {
        if (isWindowClosed) return;
        console.log("starting booking process...");
        await bookingWindow.webContents.executeJavaScript(`
            document.getElementsByClassName('button blue lg mr5')[1].click();
        `);
        await waitForLoadingToDisappear(60000, bookingWindow);
        await executeAction({ type: 'html-click', selector: '#e-alert-set2-btn1' }, 1000, bookingWindow);
        await waitForLoadingToDisappear(60000, bookingWindow);
        await executeAction({ type: 'html-click', selector: '#e-alert-set2-btn1' }, 1000, bookingWindow);
        await waitForLoadingToDisappear(60000, bookingWindow);
        await executeAction({ type: 'html-click', selector: '#e-alert-set1-btn1' }, 1000, bookingWindow);
        await waitForLoadingToDisappear(60000, bookingWindow);
        await new Promise(resolve => setTimeout(resolve, 2000));
        const blNo = await bookingWindow.webContents.executeJavaScript(`
            document.querySelector('#srList')?.value || null
        `);
        if (blNo) {
            await changeOrderStatus(order.ebNo, "系统已自动订舱", true);
            await new Promise(resolve => setTimeout(resolve, 2000));
            await changeBlNo(order.ebNo, "KMTC" + blNo);
        }
        bookingWindow.show();
        bookingWindow.focus();
        await showToast(bookingWindow, 'Booking done', 'success');
        await sendWechatNotification(order.ebNo + " 订舱完成");
        await new Promise(resolve => setTimeout(resolve, 5000));
        bookingWindow.webContents.removeAllListeners();
        // bookingWindow.close();
    }
}

async function playAllActions(order) {
    if (order.cargoType === 2) {
        order.files = await getFilesKMTC(order.ebNo.split('-')[1]);
        if (!order.files) {
            await dialog.showMessageBox(null, {
                type: 'error',
                message: 'Can not get files',
                buttons: ['OK']
            });
            return;
        }
        console.log(order.files)
    }

    const actionDelay = 500;
    console.log('Info order:', order.startPort, order.endPort, order.endPortPier, order.vessel, order.voyage, order.containerInfo.containers);
    let monthBooking = null;
    let isWindowClosed = false;

    if (order.endPort === "PORT KELANG") {
        monthBooking = await getMonthSchedule(order.startPort, order.endPort, order.vessel, order.voyage, order.endPortPier);
    } else {
        monthBooking = await getMonthSchedule(order.startPort, order.endPort, order.vessel, order.voyage, '');
    }
    console.log('monthBooking:', monthBooking);

    if (monthBooking === null) {
        return;
    }
    const bookingWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            // session: session.fromPartition('incognito') 
        },
        x: 0,
        y: 0
    });

    bookingWindow.on('closed', () => {
        isWindowClosed = true;
        console.log('Window closed, stopping all processes');
    });

    bookingWindow.loadURL('https://www.ekmtc.com/index.html#/schedule/leg');
    await new Promise(resolve => setTimeout(resolve, 2000));

    try {
        if (isWindowClosed) return;

        await waitForLoadingToDisappear(60000, bookingWindow);
        if (isWindowClosed) return;

        await new Promise(resolve => setTimeout(resolve, 1000));
        if (isWindowClosed) return;

        await autoLogin(bookingWindow, 'JASMINE');
        if (isWindowClosed) return;

        await waitForLoadingToDisappear(60000, bookingWindow);
        if (isWindowClosed) return;

        //select port
        await bookingWindow.webContents.executeJavaScript(`
        let startPortInput = document.querySelectorAll("#autocomplete-form-input")[0];
        startPortInput.value = "${order.startPort}";
        console.log("${order.startPort}");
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
        await waitForLoadingToDisappear(60000, bookingWindow);
        await new Promise(resolve => setTimeout(resolve, actionDelay));
        //select end port
        await bookingWindow.webContents.executeJavaScript(`
          let endPortInput = document.querySelectorAll("#autocomplete-form-input")[1];
          endPortInput.value = "${portMapping(order.endPort, order.endPortPier)}";
          console.log("${portMapping(order.endPort, order.endPortPier)}");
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
        await waitForLoadingToDisappear(60000, bookingWindow);
        //select vessel
        await new Promise(resolve => setTimeout(resolve, actionDelay));
        await bookingWindow.webContents.executeJavaScript(`
          document.querySelectorAll('a.button.blue.sh')[0].click()
        `)
        await waitForLoadingToDisappear(60000, bookingWindow);
        await new Promise(resolve => setTimeout(resolve, actionDelay));
        await bookingWindow.webContents.executeJavaScript(`
            if (document.getElementsByClassName('e-alert-set1-btn1').length > 0) {
            document.getElementsByClassName('e-alert-set1-btn1')[0].click();
            } 
        `);
        await bookingWindow.webContents.executeJavaScript(`
          const alertbutton = document.querySelector('#e-alert-set1-btn1');
          if (alertbutton && alertbutton.textContent.trim() === 'Ok') {
              alertbutton.click();
          }
        `);
        //check voyage
        const currentDate = moment().startOf('month');
        const bookingDate = moment(`${monthBooking.year}-${monthBooking.month}-01`, 'YYYY-MM-DD');
        const monthsDiff = bookingDate.diff(currentDate, 'months');
        if (monthsDiff > 0) {
            for (let i = 0; i < monthsDiff; i++) {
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
            return 'rgb(220, 88, 78)';
            };
            checkVessel();
        `);
        console.log('color:', color);
        if (color === 'rgb(0, 131, 223)') {
            await actionBooking(order, bookingWindow, actionDelay);
            //write transport
            if (order.transPort !== order.endPort) {
                await new Promise(resolve => setTimeout(resolve, actionDelay));
                await executeAction({ type: 'html-input-blur', selector: '#docmRmk', content: "T/S " + transPortMapping(order.transPort) }, 500, bookingWindow);
            }
            await confirmBooking(isWindowClosed, order, bookingWindow);

        } else if (color === 'rgb(220, 88, 78)') {
            console.log("vessel closed");
            await showToast(bookingWindow, 'Vessel closed', 'info');
            console.log(order.specialRemark);
            console.log(order.routeCode);
            let sameRoute = null;
            if (order.endPort === "PORT KELANG") {
                console.log("get same route" + order.routeCode);
                sameRoute = await getSameRouteKMTC(order.startPort, order.endPort, order.routeCode, order.endPortPier);
                console.log(sameRoute);
            } else {
                sameRoute = await getSameRouteKMTC(order.startPort, order.endPort, order.routeCode, '');
            }
            console.log(sameRoute);
            const overloadDate = moment(sameRoute.etd, 'YYYY-MM-DD').startOf('month');
            const bookingDateForOverload = moment(`${monthBooking.year}-${monthBooking.month}-01`, 'YYYY-MM-DD');
            const monthsDiffOverload = overloadDate.diff(bookingDateForOverload, 'months');
            //order.specialRemark !== null && order.specialRemark !== undefined && order.specialRemark.includes("爆仓")
            if (true) {
                if (monthsDiffOverload > 0) {
                    for (let i = 0; i < monthsDiffOverload; i++) {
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
                let linksVessel = document.querySelectorAll('a');
                let foundColor2 = null;
                async function checkVessel() {
                  for (let i = 0; i < linksVessel.length; i++) {
                    if (linksVessel[i].textContent.trim() === "${sameRoute.vslNm}") {
                      foundColor2 = window.getComputedStyle(linksVessel[i]).color;
                      if (foundColor2 === 'rgb(0, 131, 223)') {
                        linksVessel[i].click();
                        await new Promise(resolve => setTimeout(resolve, 3000));
                        const vesselName = Array.from(document.querySelectorAll('a.td_underline'))
                          .filter(el => el.innerText.includes('${sameRoute.vslNm}'))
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
                        console.log('${sameRoute.voyNo}');
                        if (visibleElements[0].innerText.includes('${sameRoute.voyNo}')) {
                          console.log("found vessel");
                          return foundColor2;
                        }
                      }
                    } else {
                      console.log("close");
                    }
                  }
                  return 'rgb(220, 88, 78)';
                };
                checkVessel();
              `);
                console.log(color);
                if (color === 'rgb(0, 131, 223)') {
                    await actionBooking(order, bookingWindow, actionDelay);
                    //write transport
                    if (order.transPort !== order.endPort) {
                        await new Promise(resolve => setTimeout(resolve, actionDelay));
                        await executeAction({ type: 'html-input-blur', selector: '#docmRmk', content: "T/S " + transPortMapping(order.transPort) + "\n请帮忙配 " + order.vessel + " " + order.voyage + " 谢谢~" }, 100, bookingWindow);
                    } else {
                        await new Promise(resolve => setTimeout(resolve, actionDelay));
                        await executeAction({ type: 'html-input-blur', selector: '#docmRmk', content: "请帮忙配 " + order.vessel + " " + order.voyage + " 谢谢~" }, 100, bookingWindow);
                    }
                    if (isWindowClosed) return;
                    await confirmBooking(isWindowClosed, order, bookingWindow);
                }
            }
        } else {
            console.log("not found vessel");
        }
    } catch (error) {
        if (!isWindowClosed) {
            console.error('Error in playAllActions:', error);
            await showToast(bookingWindow, 'Error while booking: ' + error.message, 'error');
        }
    } finally {
        console.log('done');
    }
}

async function sendMailOverload(ebNo) {
    if (ebNo === "111") {
        await dialog.showMessageBox({
            type: 'error',
            buttons: ['OK'],
            defaultId: 1,
            title: 'Send Mail Overload',
            message: 'EB No. is required'
        });
        return;
    }
    const orders = await getOrderKMTC(ebNo);
    if (!orders) {
        return;
    }
    const order = orders[0];
    await sendEmailfullOrder(order);
}

async function changeOrder(blNo) {
    const orders = await getOrderKMTCbyBLNo(blNo);
    if (!orders) {
        return;
    }
    const order = orders[0];
    const changeWindow = new BrowserWindow({
        width: 1500,
        height: 800,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true
        },
    });
    changeWindow.loadURL('https://www.ekmtc.com/index.html#/working/progress');
    await executeAction({ type: 'check-url-load' }, 1000, changeWindow);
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
        if (status === 'Confirm') {
            await showToast(changeWindow, 'Order already confirmed', 'info');
            return;
        } else if (status === 'Unconfirmed') {
            // const response = await dialog.showMessageBox({
            //     type: 'question',
            //     buttons: ['Yes', 'No'],
            //     defaultId: 1,
            //     title: 'Change Order',
            //     message: 'Would you like to change order?'
            // });
            // if (response.response === 0) {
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
                await executeAction({ type: 'html-input-blur', selector: '#shprCstEnm', content: shipperParts.cutPart }, 500, changeWindow);
            } else {
                await showToast(changeWindow, 'Shipper name correct', 'info');
            }
            if (shipperParts.remaining) {
                const shprAddr = await changeWindow.webContents.executeJavaScript(` 
                        document.getElementById('shprCstAddr').value
                    `)
                if (shprAddr !== shipperParts.remaining) {
                    await executeAction({ type: 'html-input-blur', selector: '#shprCstAddr', content: shipperParts.remaining }, 500, changeWindow);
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
                await executeAction({ type: 'html-input-blur', selector: '#cneCstEnm', content: consigneeParts.cutPart }, 500, changeWindow);
            } else {
                await showToast(changeWindow, 'Consignee name correct', 'info');
            }
            if (consigneeParts.remaining) {
                const cneAddr = await changeWindow.webContents.executeJavaScript(`
                        document.getElementById('cneCstAddr').value
                    `)
                if (cneAddr !== consigneeParts.remaining) {
                    await executeAction({ type: 'html-input-blur', selector: '#cneCstAddr', content: consigneeParts.remaining }, 500, changeWindow);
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
                await executeAction({ type: 'html-input-blur', selector: '#ntifCstEnm', content: notifierParts.cutPart }, 500, changeWindow);
            } else {
                await showToast(changeWindow, 'Notifier name correct', 'info');
            }
            if (notifierParts.remaining) {
                const notifierAddr = await changeWindow.webContents.executeJavaScript(`
                        document.getElementById('ntifCstAddr').value
                    `)
                if (notifierAddr !== notifierParts.remaining) {
                    await executeAction({ type: 'html-input-blur', selector: '#ntifCstAddr', content: notifierParts.remaining }, 500, changeWindow);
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
                await executeAction({ type: 'html-click', selector: '.search_btn01' }, 500, changeWindow);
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
                await waitForLoadingToDisappear(60000, changeWindow);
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
                    monthBooking = await getMonthSchedule(order.startPort, order.endPort, order.vessel, order.voyage, order.endPortPier);
                } else {
                    monthBooking = await getMonthSchedule(order.startPort, order.endPort, order.vessel, order.voyage, '');
                }

                if (monthBooking === null) {
                    return;
                }
                const currentDateChange = moment().startOf('month');
                const bookingDateChange = moment(`${monthBooking.year}-${monthBooking.month}-01`, 'YYYY-MM-DD');
                const monthsDiffChange = bookingDateChange.diff(currentDateChange, 'months');

                if (monthsDiffChange > 0) {
                    for (let i = 0; i < monthsDiffChange; i++) {
                        await changeWindow.webContents.executeJavaScript(`
                                document.getElementsByClassName('next')[0].click();
                            `);
                        await new Promise(resolve => setTimeout(resolve, 3000));
                        await waitForLoadingToDisappear(60000, changeWindow);
                    }
                }
                await waitForLoadingToDisappear(60000, changeWindow);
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
                await executeAction({ type: 'html-input-blur', selector: '#pkgQty', content: order.amount }, 1000, changeWindow);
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
                await executeAction({ type: 'html-input-blur', selector: '#pkgCd', content: unit }, 1000, changeWindow);
            } else {
                await showToast(changeWindow, 'Unit correct', 'info');
            }
            //type gross weight
            await new Promise(resolve => setTimeout(resolve, 2000));
            const grossWeight = await changeWindow.webContents.executeJavaScript(`
                    document.getElementById('grsWt').value
                `)
            if (grossWeight !== order.grossWeight) {
                await executeAction({ type: 'html-input-blur', selector: '#grsWt', content: order.grossWeight }, 1000, changeWindow);
            } else {
                await showToast(changeWindow, 'Gross weight correct', 'info');
            }
            //type measurement
            await new Promise(resolve => setTimeout(resolve, 2000));
            const measurement = await changeWindow.webContents.executeJavaScript(`
                    document.getElementById('grsCbm').value
                `)
            if (measurement !== order.measurement) {
                await executeAction({ type: 'html-input-blur', selector: '#grsCbm', content: order.measurement }, 1000, changeWindow);
            } else {
                await showToast(changeWindow, 'Measurement correct', 'info');
            }
            //type commodity
            await new Promise(resolve => setTimeout(resolve, 2000));
            const name = await changeWindow.webContents.executeJavaScript(`
                    document.getElementById('autocomplete-form-input').value
                `)
            if (name !== order.name) {
                await bookingWindow.webContents.executeJavaScript(`
                    let commodity = document.getElementById("autocomplete-form-input");
                    commodity.value = "${order.name}";
                    commodity.dispatchEvent(new Event("input", { bubbles: true }));
                    setTimeout(() => {
                        let dropdownItems = document.querySelectorAll(".list-group-item.list-group-item-action");
                        let itemCount = dropdownItems.length;
    
                        if (itemCount > 0) {
                            let arrowDownTimes = itemCount;
                            for (let i = 0; i < arrowDownTimes; i++) {
                                setTimeout(() => {
                                    commodity.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
                                }, 100);
                            }
                            setTimeout(() => {
                                commodity.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
                            }, 1000);
                        }
                    }, 1000);
                `)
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
                        await executeAction({ type: 'html-input-blur', selector: `#cntrSzCd_${i}`, content: unmappedContainer.conSize }, 1000, changeWindow);
                        const containerType = unmappedContainer.containerType === 'HQ' ? 'HC' : unmappedContainer.containerType;
                        await executeAction({ type: 'html-input-blur', selector: '#cntrTypCd_' + i, content: containerType }, 1000, changeWindow);
                        await executeAction({ type: 'html-input-blur', selector: `#cntrQty_${i}`, content: unmappedContainer.quantity.toString() }, 1000, changeWindow);
                        if (unmappedContainer.selfCon !== selfConWeb) {
                            await executeAction({ type: 'html-click', selector: `#shprVanYn_${i}` }, 1000, changeWindow);
                        }
                        const today = moment().format('YYYY.MM.DD');
                        await executeAction({ type: 'html-input-blur', selector: '#pcupReqDt_' + i, content: today }, 1000, changeWindow);
                        await executeAction({ type: 'html-click', selector: '#pcupCyNm_' + i }, 1000, changeWindow);
                        await executeAction({ type: 'click', x: 925, y: 505 }, 1000, changeWindow);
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
                await executeAction({ type: 'html-input-blur', selector: '#mrk_0', content: order.santou }, 1000, changeWindow);
            } else {
                await showToast(changeWindow, 'Mark & No correct', 'info');
            }
            //write remark
            await new Promise(resolve => setTimeout(resolve, 2000));
            const remark = await changeWindow.webContents.executeJavaScript(`
                    document.getElementById('dscr_0').value
                `)
            if (remark !== order.name) {
                await executeAction({ type: 'html-input-blur', selector: '#dscr_0', content: order.name }, 1000, changeWindow);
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
                    await executeAction({ type: 'html-input-blur', selector: '#docmRmk', content: "T/S " + order.transPort }, 1000, changeWindow);
                } else {
                    await showToast(changeWindow, 'Transport correct', 'info');
                }
                // }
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
        console.log("No data");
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

        await new Promise((resolve) => {
            const checkUrl = async () => {
                const currentUrl = await checkingWindow.webContents.getURL();
                if (currentUrl.includes('eeir.sipg.com.cn/signIn.html')) {
                    resolve();
                } else {
                    const isLoaded = await checkingWindow.webContents.executeJavaScript(`
                        document.querySelector('#tableView-data') !== null || 
                        document.querySelector('.loading') === null
                    `);
                    if (isLoaded) {
                        resolve();
                    } else {
                        setTimeout(checkUrl, 500);
                    }
                }
            };
            checkUrl();
        });

        const url = await checkingWindow.webContents.getURL();
        //check if login page
        if (url.includes('eeir.sipg.com.cn/signIn.html')) {
            await new Promise(resolve => setTimeout(resolve, 1000));
            await executeAction({ type: 'html-input', selector: 'input[name="userName"]', content: "13818787354" }, 1000, checkingWindow);
            await executeAction({ type: 'html-input', selector: 'input[name="Password"]', content: "Hll200112*" }, 1000, checkingWindow);
            const base64img = await checkingWindow.webContents.executeJavaScript(`
                document.getElementsByClassName("code-img")[0].src.split(',')[1];
            `);
            await new Promise(resolve => setTimeout(resolve, 1000));
            const code = await getCaptchacode(base64img);
            await executeAction({ type: 'html-input', selector: 'input[name="yzm"]', content: code }, 1000, checkingWindow);
            // await new Promise(resolve => setTimeout(resolve, 1000));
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
            // await new Promise(resolve => setTimeout(resolve, 1000));
            await executeAction({ type: 'html-click', selector: '#searchBtn' }, 1000, checkingWindow);

            await new Promise((resolve) => {
                const checkUrl = async () => {
                    const isLoaded = await checkingWindow.webContents.executeJavaScript(`
                        document.querySelector('#tableView-data') !== null || 
                        document.querySelector('.loading') === null
                    `);
                    if (isLoaded) {
                        resolve();
                    } else {
                        setTimeout(checkUrl, 500);
                    }
                };
                checkUrl();
            });
        }

        const hasData = await checkingWindow.webContents.executeJavaScript(`
            const cells = document.querySelectorAll('#tableView-data .cell');
            const cellArray = Array.from(cells);
            const found = cellArray.some(cell => cell.textContent.trim().includes("${blNo}"+"1"));
            found;
        `)
        if (hasData) {
            console.log("has data");
            await showToast(checkingWindow, 'Container found', 'success');
        } else {
            console.log("no data");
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
            } else {
                await executeAction({ type: 'html-click', selector: '.rg-renderer a' }, 1000, checkingWindow);
                await new Promise(resolve => setTimeout(resolve, 1000));
                const nofication = await checkingWindow.webContents.executeJavaScript(`
                    document.querySelector('#docmRmk').value
                `);
                if (nofication !== '') {
                    await showToast(checkingWindow, 'Have notification', 'warning');
                    return;
                } else {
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
                }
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
            const grossWeightText = parseInt(order.grossWeight) === 0 ? '' : ` ${order.grossWeight}kgs`;
            let endPortText = order.endPort;
            if (order.endPort === 'PORT KELANG' && order.endPortPier) {
                endPortText += ` ${order.endPortPier}`;
            }
            createEmailWindow({
                to: recivemail,
                subject: `IT TEST 申请放舱: ${order.routeCode} ${order.vessel} ${order.voyage} ${order.blNo} // ${bookingNo} ${endPortText} ${order.containerInfo.summary}`,
                text: `Dear KMTC,\n\n${order.routeCode} ${order.vessel} ${order.voyage} ${order.blNo} ${endPortText} ${order.containerInfo.summary} ${grossWeightText}\n\n以上请帮忙放舱 谢谢~`
            });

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
    checkDateforBooking,
    changeOrderStatus,
    processContainerTypes,
    getOrderKMTCbyBLNo,
    sendMailOverload,
    getFilesKMTC,
    sendWechatNotification
}