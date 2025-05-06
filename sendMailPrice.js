const { createEmailWindow } = require('./sendMail');
const axios = require('axios');
const { processContainerTypes } = require('./OrderKMTC');
const { getDateSchedule } = require('./scheduleKMTC');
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

async function getKMTCOrder() {
    try {
        if (fs.existsSync('matchedOrders.json')) {
            const stats = fs.statSync('matchedOrders.json');
            const fileDate = moment(stats.mtime);
            const now = moment();

            if (fileDate.isSame(now, 'day')) {
                console.log("Read data from cache file");
                const cachedData = JSON.parse(fs.readFileSync('matchedOrders.json', 'utf8'));
                return cachedData;
            }
        }

        console.log("Call API to get new data");
        let status = [3, 4, 5, 6, 14, 15];
        let matchedOrders = [];
        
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
        
        if (fs.existsSync('matchedOrders.json')) {
            console.log("Error API, read data from cache");
            const cachedData = JSON.parse(fs.readFileSync('matchedOrders.json', 'utf8'));
            return cachedData;
        }
        return [];
    }
}

async function getListVessel(date) {
    const data = await axios.get(`http://hl3.dadaex.cn/api/vn/kmtc/getBookingKMTC?type=forecast_shipping`);
    try {
        let filteredData = data.data.data.data.filter(item => {
            if (item.etd) {
                const itemDate = moment(item.etd, 'DD/MM');
                return itemDate.isSame(date, 'day');
            }
            return false;
        });

        const uniqueData = filteredData.filter((item, index, self) =>
            index === self.findIndex((t) => (
                t.serviceCode === item.serviceCode &&
                t.sipgCode === item.sipgCode &&
                t.vessel === item.vessel &&
                t.voyageIn === item.voyageIn &&
                t.voyageOut === item.voyageOut &&
                t.eta === item.eta &&
                t.etd === item.etd
            ))
        );

        if (filteredData.length !== uniqueData.length) {
            console.log(`Remove ${filteredData.length - uniqueData.length} duplicate records`);
        }

        return uniqueData;
    } catch (parseError) {
        console.error("Error when parse JSON:", parseError);
        return [];
    }
}

async function writeMailContentforPrice(dateString) {
    const date = moment(dateString);
    const vessels = await getListVessel(date);
    let mailContent = 'Dear,\n';
    let lateETD = "";
    const AllOrders = await getKMTCOrder();
    //const AllOrders = JSON.parse(fs.readFileSync('matchedOrders.json', 'utf8'));
    for (let i = 0; i < vessels.length; i++) {
        const vessel = vessels[i];
        const orders = AllOrders.filter(order => order.vessel === vessel.vessel && order.voyage === vessel.voyageOut);
        if (orders.length !== 0) {
            if (orders[0].tetd && moment(orders[0].tetd).isAfter(date)) {
                lateETD = moment(orders[0].tetd).format("MM/DD");
            } else if (!orders[0].tetd) {
                let actualDeparture = "";
                if (orders[0].endPort === "PORT KELANG") {
                    actualDeparture = await getDateSchedule(orders[0].startPort, orders[0].endPort, orders[0].vessel, orders[0].voyage, orders[0].endPortPier, vessel.etd);
                } else {
                    actualDeparture = await getDateSchedule(orders[0].startPort, orders[0].endPort, orders[0].vessel, orders[0].voyage, '', vessel.etd);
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
                    orderType += "DG";
                } else if (order.containerInfo.containers.some(container =>
                    container.containerType === "RF"
                )) {
                    orderType += "冷箱";
                } else if (order.containerInfo.containers.some(container =>
                    container.containerType === "FR" || container.containerType === "OT" || container.containerType === "TK" || container.containerType === "HT" || container.containerType === "GD"
                )) {
                    orderType += "特种箱";
                }else if(order.containerInfo.containers.some(container =>
                    container.selfCon === true
                )) {
                    orderType += "SOC";
                }
                mailContent += `${order.blNo}\t ${order.containerInfo.summary}\t ${order.endPort}\t ${orderType}\n`;
            }
        }
    }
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