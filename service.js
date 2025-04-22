const axios = require('axios');
const fs = require('fs');
const { processContainerTypes } = require('./OrderKMTC');

async function getBookingKMTC(status) {
    const response = await axios.get(`https://www.dadaex.cn/api/seaOrder/getKmtcOrder?status=${status}`);
    if (response.data.data.length === 0) {
        return null;
    }
    const orders = response.data.data
        .map(order => {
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
            return { ebNo, blNo, startPort, transPort, endPort, endPortPier, specialRemark, vessel, voyage, routeCode, containerInfo, cargoType };
        })
        .filter(order => {
            if (order.cargoType !== false) {
                return false;
            }
            
            const validContainerTypes = ['GP', 'HQ'];
            return order.containerInfo.containers.every(container => 
                validContainerTypes.includes(container.containerType)
            );
        });
    return orders;
}

module.exports = {
    getBookingKMTC
};