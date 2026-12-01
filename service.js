const axios = require('axios');
const fs = require('fs');
const moment = require('moment');
const { processContainerTypes, checkDateforBooking } = require('./OrderKMTC');

async function getListDate() {
    try {
        const response = await axios.get(`https://www.dadaex.cn/api/vn/kmtc/getBookingKMTC`);
        if (!response.data.data.data || !Array.isArray(response.data.data.data)) {
            console.error('Invalid data format received:', response.data.data.data);
            return null;
        }
        return response.data.data.data;
    } catch (error) {
        console.log(error);
        return null;
    }
}

async function getBookingKMTC(status) {
    try {
        const response = await axios.get(`https://www.dadaex.cn/api/seaOrder/getKmtcOrder?status=${status}`);
        // const response = await axios.get(`http://localhost:3001/seaOrder/getKmtcOrder?status=${status}`);
        if (!response.data.data || response.data.data.length === 0) {
            return null;
        }
        const listDate = await getListDate();

        const orders = [];
        for (const order of response.data.data) {
            // console.log(order);
            if (!order.sea_order) continue;

            const ebNo = order.sea_order.ebNo;
            const blNo = order.sea_order.blNo;
            const startPort = order.sea_order.startPortData?.nameEn;
            const endPort = order.sea_order.purposePortData?.nameEn;
            const transPort = order.sea_order.uploadPortsea?.nameEn;
            const endPortPier = order.sea_order.endPortPierData?.nameEn || null;
            let specialRemark = null;
            if (order.specialRemark) {
                try {
                    specialRemark = JSON.parse(order.specialRemark);
                } catch (e) {
                    console.error('Error parsing specialRemark:', e);
                }
            }
            const vessel = order.sea_order.shipName;
            const voyage = order.sea_order.voyage;
            const containerInfo = processContainerTypes(order.sea_order.containner_vgms);
            const routeCode = order.routeCode;
            const cargoType = order.sea_order.goods?.[0]?.cargoType;

            if (cargoType === 2) {
                continue;
            }

            const validContainerTypes = ['GP', 'HQ'];
            if (!containerInfo?.containers?.every(container =>
                validContainerTypes.includes(container?.containerType)
            )) {
                continue;
            }

            let dateBooking = null;
            if (listDate && Array.isArray(listDate)) {
                const matchingItems = listDate.filter(item => {
                    if (!item || !item.vessel || !item.voyage) return false;
                    if (vessel === "" || voyage === "") return false;
                    return item.vessel.includes(vessel) && item.voyage.includes(voyage);
                });
                const validItem = matchingItems.find(item => item.dateNormal !== null && item.dateNormal !== undefined);
                dateBooking = validItem?.dateNormal || null;
                if (cargoType === 2) {
                    dateBooking = validItem?.dateDanger || null;
                }
            }

            const today = moment();
            const datemoment = dateBooking ? moment(dateBooking, "M/D") : null;
            let status = false;
            if (datemoment && today.format("M/D") === datemoment.format("M/D")) {
                status = true;
            }

            orders.push({
                ebNo,
                blNo,
                startPort,
                transPort,
                endPort,
                endPortPier,
                specialRemark,
                vessel,
                voyage,
                routeCode,
                containerInfo,
                cargoType,
                dateBooking,
                status
            });
        }
        // console.log(orders);

        return orders;
    } catch (error) {
        console.error('Error in getBookingKMTC:', error);
        return null;
    }
}

async function getKmtcOrder() {
    const response = await axios.get(`https://www.dadaex.cn/api/seaOrder/getKmtcOrder?status=4&status=3&status=5`);
    if (response.data.data.length === 0) {
        return null;
    }
    const orders = response.data.data.filter(item => {
        if (item.sea_order.userId) {
            let goods = item.sea_order.goods
            for (let good of goods) {
                if (good.cargoType === 2) {
                    return false;
                }
            }
            let vgms = item.sea_order.containner_vgms
            for (let vgm of vgms) {
                if (!vgm.boxNub || !vgm.sealNUb || !vgm.weight || vgm.weight === '0.000' || !vgm.amount || vgm.amount === 0 || !vgm.volume || vgm.volume === '0.000') {
                    return false;
                }
            }
            let startPort = item.sea_order.startPortData
            if (!startPort.nameEn.toUpperCase().includes('SHANGHAI')) {
                return false;
            }
            if (item.sea_order.tdstatus === 1) {
                return false;
            }
            return true;
        }
        return false;
    });

    return orders;
}

async function getVGMDataList() {
    const response = await axios.get(`https://www.dadaex.cn/api/seaOrder/getKmtcOrder?status=5&status=4&status=3`);
    if (response.data.data.length === 0) {
        return null;
    }
    let data = [];
    const bookings = response.data.data;
    for (let booking of bookings) {
        const order = booking.sea_order;
        const vgms = order.containner_vgms.map(vgm => {
            if (vgm.boxNub && vgm.overweight && vgm.overweight !== '0.000' && vgm.refer === 0) {
                console.log('vgm', vgm);
                return vgm;
            } else {
                return null;
            }
        });
        // console.log('vgms', vgms);
        if (vgms.some(vgm => vgm === null)) {
            continue;
        }
        if (order.vdstatus === 1) {
            continue;
        }
        data.push(order);
    }
    console.log('data vgm:', data);
    // console.log(data);
    return data;
}

// Get data to manifest
async function getManifestDataList(page = 1, limit = 10) {
    const res = await axios.get(`https://www.dadaex.cn/api/vn/insight/manifests?page=${page}&limit=${limit}`);
    if (res.data.data.length === 0 || res.data.status !== 1) {
        return null;
    }
    let data = [];
    for (let o of res.data.data) {
        data.push({
            ebNo: o.oid,
            blNo: o.blNo,
            status: o.cdstatus,
            sobid: o?.sea_order?.sea_order_bind?.id || null,
        });
    }

    return data;
}

async function getSWBDataList() {
    const response = await axios.get(`https://www.dadaex.cn/api/seaOrder/getKmtcOrder?status=5`);
    if (response.data.data.length === 0) {
        return null;
    }
    const data = [];
    const bookings = response.data.data;
    for (let booking of bookings) {
        const order = booking.sea_order;
        if (order.blNo && order.blNo !== '') {
            data.push({
                ebNo: order.ebNo,
                blNo: order.blNo
            });
        }
    }
    return data;
}

function removeTrailingZeros(number) {
    if (!number) return '0';
    return parseFloat(number).toString();
}

function processContainerTypes1(containner_vgms) {
    const containerTypeMap = {
        '0': '20GP',
        '1': '40GP',
        '2': '40HQ',
        '3': '20FR',
        '4': '40FR',
        '5': '20RF',
        '6': '40RF',
        '7': '20FO',
        '8': '40FO',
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


function parseTransportTerms(value) {
    const transportTermsMap = {
        '1': { origin: 'LINER', destination: 'LINER' },
        '2': { origin: 'LINER', destination: 'CFS' },
        '3': { origin: 'CFS', destination: 'LINER' },
        '4': { origin: 'CFS', destination: 'CFS' },
        '5': { origin: 'LINER', destination: 'DR' },
        '6': { origin: 'CFS', destination: 'DR' },
        '7': { origin: 'DR', destination: 'LINER' },
        '8': { origin: 'DR', destination: 'CFS' },
        '9': { origin: 'DR', destination: 'DR' },
        '10': { origin: 'LINER', destination: 'RAMP' },
        '11': { origin: 'LINER', destination: 'FO' },
        '12': { origin: 'LINER', destination: 'LO' },
        '13': { origin: 'DR', destination: 'FO' },
        '14': { origin: 'DR', destination: 'LO' },
        '15': { origin: 'TACKLE', destination: 'LINER' },
        '16': { origin: 'LINER', destination: 'TACKLE' },
        '17': { origin: 'TACKLE', destination: 'CFS' },
        '18': { origin: 'RAMP', destination: 'LINER' },
        '19': { origin: 'FI', destination: 'LINER' },
        '20': { origin: 'FI', destination: 'D' },
        '21': { origin: 'LI', destination: 'LINER' },
        '22': { origin: 'LI', destination: 'DR' },
        '23': { origin: 'LINER', destination: 'SHIPSHOOK' },
        '24': { origin: 'LINER', destination: 'RAMP' }
    };

    return transportTermsMap[value] || { origin: 'LINER', destination: 'LINER' };
}

async function getBookingIal() {
    try {
        const response = await axios.get('https://www.dadaex.cn/api/seaOrder/getIalOrder?status=1');
        // const response = await axios.get('http://localhost:3001/seaOrder/getKmtcOrder?status=1');
        // console.log('response:', response.data);
        if (!response.data.data || response.data.data.length === 0) {
            return null;
        }
        const orders = [];
        for (const order of response.data.data) {
            if (!order.sea_order) continue;

            const ebNo = order.sea_order.ebNo;
            const blNo = order.sea_order.blNo;
            const startPort = order.sea_order.startPortData?.nameEn;
            const endPort = order.sea_order.purposePortData?.nameEn;
            const transPort = order.sea_order.uploadPortsea?.nameEn;
            const endPortPier = order.sea_order.endPortPierData?.nameEn || null;
            let specialRemark = null;
            if (order.specialRemark) {
                try {
                    specialRemark = JSON.parse(order.specialRemark);
                } catch (e) {
                    console.error('Error parsing specialRemark:', e);
                }
            }
            const vessel = order.sea_order.shipName;
            const voyage = order.sea_order.voyage;
            const containerInfo = processContainerTypes1(order.sea_order.containner_vgms);
            const routeCode = order.routeCode;
            const cargoType = order.sea_order.goods?.[0]?.cargoType;
            orders.push({
                ebNo,
                blNo,
                startPort,
                transPort,
                endPort,
                endPortPier,
                specialRemark,
                vessel,
                voyage,
                routeCode,
                containerInfo,
                cargoType,
            });
        }
        // console.log(orders);

        return orders;
    } catch (error) {
        console.error('Error in getBookingIal:', error);
        return null;
    }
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

async function getOrderIAL(ebNo) {
    const url = `https://www.dadaex.cn/api/seaOrder/getIalOrder?ebNo=${ebNo}`;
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
                const paymentType = order.sea_order.freightTerms;
                const appointNumber = order.sea_order.appointNub;
                const cargoType = order.sea_order.goods[0].cargoType;
                const amount = parseInt(order.sea_order.goods[0].amount).toString();
                const unit = order.sea_order.goods[0].unit || "PACKAGES";
                const grossWeight = removeTrailingZeros(order.sea_order.goods[0].weight);
                const measurement = removeTrailingZeros(order.sea_order.goods[0].volume);
                const name = order.sea_order.goods[0].name;
                const containerInfo = processContainerTypes1(order.sea_order.containner_vgms);
                const santou = order.sea_order.goods[0].shantou;
                const routeCode = order.routeCode;
                const hscode = order.sea_order.goods[0].hscode;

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
                const transportTerms = parseTransportTerms(order.sea_order.transportTerms);
                const origin = transportTerms.origin;
                const destination = transportTerms.destination;
                const type = order.sea_order.type;
                const mblfyeb = order.mblfyeb;
                const description = order.sea_order.goods[0].description;

                return {
                    ebNo, blNo, startPort, transPort, endPort, endPortPier, specialRemark, vessel, voyage, routeCode, shipName, consigneeName, notifierName, paymentType, appointNumber, cargoType, amount, unit, grossWeight, measurement, name, containerInfo, santou, hscode,
                    unNub, dangerClass, flashPoint, packType,
                    dangerType, netWeight, psn, mp, emsF, emsS, outerQuantity, innerQuantity, outerType, innerType, technicalName, picName, picTel, casRatio, origin, destination, type, mblfyeb, description
                };
            } catch (error) {
                console.error('Error processing order:', error.message);
                return null;
            }
        }).filter(order => order !== null);

        return orders;
    } catch (error) {
        console.error('Error fetching IAL data:', error.message);
        return [];
    }
}

async function executeAction(action, delayTime, window = null) {
    switch (action.type) {
        case 'html-input-blur':
            if (!window) {
                throw new Error('WebWindow is not created');
            }
            await window.webContents.executeJavaScript(`
            new Promise(resolve => {
            try {
              const element = document.querySelector('${action.selector}');
              console.log(element);
              if (element) {
                element.scrollIntoView({ 
                  behavior: 'smooth', 
                  block: 'center',
                  inline: 'nearest'
                });
  
                element.value = \`${action.content?.replace(/\\n/g, '\n')}\`;
                element.dispatchEvent(new Event('input', { bubbles: true }));
                element.dispatchEvent(new Event('blur', { bubbles: true }));
                element.dispatchEvent(new Event('change', { bubbles: true }));
  
                // Trigger Angular/React/Vue change detection
                const evt = new InputEvent('input', { bubbles: true, cancelable: true });
                element.dispatchEvent(evt);
                // input.focus();
              }
              resolve(true);
            } catch (err) {
              console.error('Script error:', err);
              resolve(false);
            }
          })
          `, true);
            console.log(`html-input-blur ${action.content} success`);
            await delay(delayTime);
            break;
        case 'html-click':
            if (!window) {
                throw new Error('WebWindow is not created');
            }
            await window.webContents.executeJavaScript(`
          new Promise((resolve) => {
            try {
              const element = document.querySelector('${action.selector}');
              console.log('element: ', element);
              if (element) {
                element.scrollIntoView({ 
                  behavior: 'smooth', 
                  block: 'center',
                  inline: 'nearest'
                });
                if (${action.dblclick}) {
                  element.dispatchEvent(new Event('dblclick', { bubbles: true, cancelable: true }));
                } else {
                  element.click();  
                }
                resolve(true);
              } else {
                console.log('Element not found');
                resolve(false);
              }
            } catch (err) {
              console.error('Click error:', err);
              resolve(false);
            }
          })
        `);
            console.log('html-click', action.selector);
            await delay(delayTime);
            break;
        default:
            break;
    }
    await delay(delayTime);
}

async function getFilesIAL(order) {
    try {
        const orderNo = order.ebNo.split('-')[1];
        const response = await axios.get(`https://www.dadaex.cn/api/seaOrder/getSimpleFile?oid=${orderNo}`);
        // const response = await axios.get(`https://www.dadaex.cn/api/seaOrder/getSimpleFile?oid=112454`);
        // const response = await axios.get(`http://localhost:3001/seaOrder/getSimpleFile?oid=${orderNo}`);
        const files = response.data.data.map(file => ({
            name: file.name,
            fileType: file.fileType,
            type: 'application/octet-stream',
            link: "https://www.dadaex.cn/api" + file.link
        }));
        return files;
    } catch (error) {
        console.error('Error fetching files IAL:', error);
        return null;
    }
}

module.exports = {
    getBookingKMTC,
    getKmtcOrder,
    getVGMDataList,
    getManifestDataList,
    getSWBDataList,
    getBookingIal,
    getOrderIAL,
    getFilesIAL
};