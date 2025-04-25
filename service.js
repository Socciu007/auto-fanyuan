const axios = require('axios');
const fs = require('fs');
const moment = require('moment');
const { processContainerTypes, checkDateforBooking } = require('./OrderKMTC');

async function getBookingKMTC(status) {
    const response = await axios.get(`https://www.dadaex.cn/api/seaOrder/getKmtcOrder?status=${status}`);
    if (response.data.data.length === 0) {
        return null;
    }

    // Xử lý từng order một cách tuần tự
    const orders = [];
    for (const order of response.data.data) {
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
        const cargoType = order.sea_order.goods[0].cargoType;

        // Kiểm tra điều kiện filter trước khi gọi API
        if (cargoType !== false) {
            continue;
        }

        const validContainerTypes = ['GP', 'HQ'];
        if (!containerInfo.containers.every(container =>
            validContainerTypes.includes(container.containerType)
        )) {
            continue;
        }


        const dateBooking = await checkDateforBooking(vessel, voyage, cargoType);
        const today = moment()
        const datemoment = moment(dateBooking, "M/D");
        let status = false;
        if (today.isAfter(datemoment)) {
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

    return orders;
}

module.exports = {
    getBookingKMTC
};