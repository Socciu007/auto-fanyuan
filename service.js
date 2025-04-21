const axios = require('axios');
const { processContainerTypes } = require('./OrderKMTC');

async function getBookingKMTC(status) {
    const response = await axios.get(`https://www.dadaex.cn/api/seaOrder/getKmtcOrder?status=${status}`);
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
        const cargoType = order.sea_order.goods[0].cargoType;
        return { ebNo, blNo, startPort, transPort, endPort, endPortPier, specialRemark, vessel, voyage, routeCode, containerInfo, cargoType };
    });
    return orders;
}

async function renderBookingKMTC() {
    try {
        const orders = await window.electronAPI.getBookingKMTC();
        if (!orders) {
            console.log('No orders found');
            return;
        }
        const table = document.getElementById('bookingKMTC');
        table.innerHTML = '';
        orders.forEach(order => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${order.ebNo}</td>
                <td>${order.startPort}</td>
                <td>${order.transPort}</td>
                <td>${order.endPort}</td>
                <td>${order.endPortPier || ''}</td>
                <td>${order.vessel}</td>
                <td>${order.voyage}</td>
                <td>${order.containerInfo}</td>
            `;
            table.appendChild(row);
        });
    } catch (error) {
        console.error('Error rendering booking KMTC:', error);
    }
}

// Export các hàm để sử dụng trong main process
module.exports = {
    getBookingKMTC
};