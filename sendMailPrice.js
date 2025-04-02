const { BrowserWindow, ipcMain, dialog } = require('electron')
const { createEmailWindow } = require('./sendMail');
const axios = require('axios');
const { processContainerTypes, getVesselSchedule } = require('./OrderKMTC');
const fs = require('fs');
const moment = require('moment');

function isValidOrder(order) {
    return (
        order.sea_order &&
        order.sea_order.ebNo &&
        order.sea_order.blNo &&
        order.sea_order.startPortData?.nameEn &&
        order.sea_order.purposePortData?.nameEn &&
        order.sea_order.uploadPortsea?.nameEn &&
        order.routeCode &&
        order.sea_order.shipName &&
        order.sea_order.voyage &&
        order.sea_order.containner_vgms?.length > 0
    );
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
                const etdMonth = moment(matchingVessel.etd).format('MM/DD');
                console.log(etdMonth);
                return etdMonth;
            }
        }
        await new Promise(resolve => setTimeout(resolve, 1000));
    }

    return null;
}


async function getKMTCOrder() {
    let status = [3, 4, 5, 6, 14, 15];
    let matchedOrders = [];
    try {
        for (let i = 0; i < status.length; i++) {
            console.log("status: ", status[i]);
            const response = await axios.get(`https://www.dadaex.cn/api/seaOrder/getKmtcOrder?status=${status[i]}`);
            if (response.data.data.length !== 0) {
                const orders = response.data.data
                    .filter(order => isValidOrder(order))
                    .map(order => ({
                        ebNo: order.sea_order.ebNo,
                        blNo: order.sea_order.blNo,
                        startPort: order.sea_order.startPortData.nameEn,
                        endPort: order.sea_order.purposePortData.nameEn,
                        endPortPier: order.sea_order.endPortPier,
                        transPort: order.sea_order.uploadPortsea.nameEn,
                        routeCode: order.routeCode,
                        vessel: order.sea_order.shipName,
                        voyage: order.sea_order.voyage,
                        cargoType: order.sea_order.goods[0].cargoType,
                        containerInfo: processContainerTypes(order.sea_order.containner_vgms),
                        tetd: order.sea_order.tetd
                    }));
                matchedOrders.push(...orders);
            }
        }
        fs.writeFileSync('matchedOrders.json', JSON.stringify(matchedOrders, null, 2));
        return matchedOrders;
    } catch (error) {
        console.error('Error fetching order KMTC:', error.message);
        return [];
    }
}

async function getListVessel(date) {
    const data = fs.readFileSync('ETDschedule.json', 'utf8');
    try {
        const jsonData = JSON.parse(data);

        const filteredData = jsonData.data.data.filter(item => {
            if (item.etd) {
                const itemDate = moment(item.etd, 'DD/MM');
                return itemDate.isSame(date, 'day');
            }
            return false;
        });
        return filteredData;
    } catch (parseError) {
        console.error("Lỗi khi phân tích JSON:", parseError);
    }
}

async function writeMailContentforPrice() {
    const date = moment("22/03/2025", "DD/MM/YYYY");
    const vessels = await getListVessel(date);
    let mailContent = 'Dear,\n';
    let lateETD = "";
    //const AllOrders = await getKMTCOrder();
    const AllOrders = JSON.parse(fs.readFileSync('matchedOrders.json', 'utf8'));
    for (let i = 0; i < vessels.length; i++) {
        const vessel = vessels[i];
        const orders = AllOrders.filter(order => order.vessel === vessel.vessel && order.voyage === vessel.voyageOut);
        if (orders.length !== 0) {
            if (orders[0].tetd && moment(orders[0].tetd).isAfter(date)) {
                lateETD = moment(orders[0].tetd).format("MM/DD");
            } else if (!orders[0].tetd) {
                let actualDeparture = "";
                if (orders[0].endPort === "PORT KELANG") {
                    actualDeparture = await getMonthSchedule(orders[0].startPort, orders[0].endPort, orders[0].endPortPier, orders[0].vessel, orders[0].voyage);
                } else {
                    actualDeparture = await getMonthSchedule(orders[0].startPort, orders[0].endPort, '', orders[0].vessel, orders[0].voyage);
                }
                if (moment(actualDeparture, "MM/DD").isAfter(date)) {
                    lateETD = actualDeparture;
                }
            } else {
                lateETD = "";
            }
            if (lateETD !== "") {
                mailContent += `\nETD: ${moment(vessel.etd, "DD/MM").format("MM/DD")}\t ${vessel.serviceCode}\t ${vessel.vessel}\t ${vessel.voyageOut} \t (预计晚到${lateETD})\n`;
            } else {
                mailContent += `\nETD: ${moment(vessel.etd, "DD/MM").format("MM/DD")}\t ${vessel.serviceCode}\t ${vessel.vessel}\t ${vessel.voyageOut}\n`;
            }
            for (let j = 0; j < orders.length; j++) {
                const order = orders[j];
                let orderType = "";
                if (order.cargoType === 2) {
                    orderType = "DG";
                } else if (order.containerInfo.containers.some(container =>
                    container.containerType === "RF"
                )) {
                    orderType = "冷箱";
                } else if (order.containerInfo.containers.some(container =>
                    container.containerType === "FR" || container.containerType === "OT" || container.containerType === "TK" || container.containerType === "HT" || container.containerType === "GD"
                )) {
                    orderType = "特种箱";
                }
                mailContent += `${order.blNo}\t ${order.containerInfo.summary}\t ${order.endPort}\t ${orderType}\n`;
            }
        }
    }
    console.log("mailContent: ", mailContent);
    createEmailWindow({
        to: 'recivemail',
        subject: `KMTC 申请价格 ${date.format("MM/DD")}`,
        text: mailContent
    });
}

module.exports = {
    writeMailContentforPrice,
    getListVessel
}