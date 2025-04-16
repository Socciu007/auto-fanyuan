const { createEmailWindow } = require('./sendMail');
const axios = require('axios');
const { processContainerTypes, getOrderKMTCbyBLNo } = require('./OrderKMTC');
const fs = require('fs');
const moment = require('moment');

async function getConfirmOrder() {
    const response = await axios.get('https://www.dadaex.cn/api/seaOrder/getKmtcOrder?status=3');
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
        const containerInfo = processContainerTypes(order.sea_order.containner_vgms);
        const routeCode = order.routeCode;
        return { ebNo, blNo, startPort, transPort, endPort, endPortPier, specialRemark, vessel, voyage, routeCode, containerInfo };
    });
    return orders;
}



async function mailEquipmentFullContainer(blNo) {
    const orders = await getOrderKMTCbyBLNo(blNo);
    if (orders.length === 0) {
        console.log("No orders found");
        return;
    }
    const order = orders[0];
    let endPortText = order.endPort;
    if (order.endPort === 'PORT KELANG' && order.endPortPier) {
        endPortText += ` ${order.endPortPier}`;
    }
    let receiveMail = '';
    if (order.routeCode === 'KCM3' || order.routeCode === 'KCM4' || order.routeCode === 'KCM' || order.routeCode === 'KMSK/S' || order.routeCode === 'FEM/S') {
        receiveMail = 'Ms. Xia Yan';
    } else if (order.routeCode === 'CKI/N' || order.routeCode === 'FEM/N' || order.routeCode === 'INS' || order.routeCode === 'ISS1' || order.routeCode === 'ISS2') {
        receiveMail = 'Ms. Grace Li';
    } else if (order.routeCode === 'AIM2' || order.routeCode === 'AIS3' || order.routeCode === 'AIS4' || order.routeCode === 'FME' || order.routeCode === 'FME2' || order.routeCode === 'GCS') {
        receiveMail = 'Ms. Ada Shen';
    } else if (order.routeCode === 'CH1' || order.routeCode === 'CHINA1' || order.routeCode === 'CKI/S' || order.routeCode === 'CVI' || order.routeCode === 'EAX' || order.routeCode === 'KSH') {
        receiveMail = 'Ms. Bonnie Zhao';
    } else if (order.routeCode === 'ANX' || order.routeCode === 'CHT' || order.routeCode === 'CVT' || order.routeCode === 'KTX' || order.routeCode === 'VTX' || order.routeCode === 'VTX3') {
        receiveMail = 'Ms. Lydia Shen';
    } else if (order.routeCode === 'CJ1' || order.routeCode === 'CNS3' || order.routeCode === 'KMSK/N' || order.routeCode === 'NBS' || order.routeCode === 'NCS' || order.routeCode === 'NTP') {
        receiveMail = 'Mr. Daniel Ji';
    } else {
        console.log("Not found email address");
        return;
    }
    createEmailWindow({
        to: receiveMail,
        subject: `IT TEST 申请加放设备单: ${order.routeCode} ${order.vessel} ${order.voyage} ${order.blNo} ${endPortText} ${order.containerInfo.summary}`,
        text: `此票去放单显示爆仓，无法放箱，麻烦帮忙申请加放。`
    });
}

module.exports = {
    mailEquipmentFullContainer
}