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
            console.log(order);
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

            const today = moment("2026-01-27");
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
        console.log(orders);

        return orders;
    } catch (error) {
        console.error('Error in getBookingKMTC:', error);
        return null;
    }
}

async function getKmtcOrder() {
    const response = await axios.get(`https://www.dadaex.cn/api/seaOrder/getKmtcOrder?status=5`);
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
    const response = await axios.get(`https://www.dadaex.cn/api/seaOrder/getKmtcOrder?status=5`);
    if (response.data.data.length === 0) {
        return null;
    }
    let data = [];
    const bookings = response.data.data;
    for (let booking of bookings) {
        const order = booking.sea_order;
        const vgms = order.containner_vgms.map(vgm => {
            if (vgm.boxNub && vgm.overweight && vgm.overweight !== '0.000' && vgm.refer === 0) {
                return vgm;
            } else {
                return null;
            }
        });
        if (vgms.some(vgm => vgm === null)) {
            continue;
        }
        if (order.vdstatus === 1) {
            continue;
        }
        data.push(order);
    }
    // console.log(data);
    return data;
}

async function getManifestDataList() {
    const response = await axios.get(`https://www.dadaex.cn/api/seaOrder/getKmtcOrder?status=5`);
    if (response.data.data.length === 0) {
        return null;
    }
    let data = [];
    const bookings = response.data.data;
    for (let booking of bookings) {
        const order = booking.sea_order;
        if (order.shipAgency !== '132210843') {
            continue;
        }
        if (order.cdstatus === 1 || order.status === 1) {
            continue;
        }
        if (!order.shipName || !order.voyage) {
            continue;
        }
        if (!order.cabContacts || order.cabContacts.map(contact => {
            if (!contact.master || !contact.address || !contact.phone) {
                return false;
            }
            return true;
        }).includes(false)) {
            continue;
        }
        if (!order.cdgoods || order.cdgoods.map(good => {
            if (!good.amount || !good.name || !good.weight || !good.unit || !good.volume) {
                return false;
            }
            return true;
        }).includes(false)) {
            continue;
        }
        if (!order.loadPortData || !order.loadPortData.nameEn) {
            continue;
        }
        if (!order.aimPortData || !order.aimPortData.nameEn) {
            continue;
        }
        if (!order.uploadPortData || !order.uploadPortData.nameEn) {
            continue;
        }
        if (!order.cdCon || order.cdCon.map(container => {
            if (!container.boxNub || !container.sealNUb || !container.weight || container.weight === '0.000' || !container.amount || container.amount === 0 || !container.volume || container.volume === '0.000') {
                return false;
            }
            return true;
        }).includes(false)) {
            continue;
        }
        if (order.blNo && order.blNo !== '') {
            data.push({
                ebNo: order.ebNo,
                ladingNub: order.blNo
            });
        }
        const ladingNubData = await axios.get(`https://www.dadaex.cn/api/vn/seaOrder/getLadingNub?ebNo=${order.ebNo}`);
        const ladingNubs = ladingNubData.data.data.ladingNub;
        if (ladingNubs) {
            const ladingNubArray = JSON.parse(ladingNubs);
            for (let ladingNub of ladingNubArray) {
                data.push({
                    ebNo: order.ebNo,
                    ladingNub: ladingNub
                });
            }
        }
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

module.exports = {
    getBookingKMTC,
    getKmtcOrder,
    getVGMDataList,
    getManifestDataList,
    getSWBDataList
};