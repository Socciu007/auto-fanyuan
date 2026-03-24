const { dialog } = require('electron');
const axios = require("axios");
const moment = require('moment');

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
        if (endPortPier === "NORTH") {
            return "Port Kelang Northport, Malaysia (PKG)"
        } else if (endPortPier === "WEST") {
            return "Port Kelang Westport, Malaysia (PKW)"
        }
    }
    return portMapping[port] || port;
}

async function getPclName(placeName, endPortPier) {
    const port = portMapping(placeName, endPortPier);
    try {
        const res = await axios.get(`https://api.ekmtc.com/common/commons/places?plcNm=${port}`, {
            headers: {
                'Accept': 'application/json, text/plain, */*',
                'Accept-Language': 'en-US,en;q=0.9,zh-CN;q=0.8,zh;q=0.7,vi;q=0.6',
                'Connection': 'keep-alive',
                'Origin': 'https://www.ekmtc.com',
                'Referer': 'https://www.ekmtc.com/',
                'Sec-Fetch-Dest': 'empty',
                'Sec-Fetch-Mode': 'cors',
                'Sec-Fetch-Site': 'same-site',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
                'sec-ch-ua': '"Chromium";v="142", "Google Chrome";v="142", "Not_A Brand";v="99"',
                'sec-ch-ua-mobile': '?0',
                'sec-ch-ua-platform': '"Windows"',
                'selected-profile': '{}',
                'service-ctrcd': 'CN',
                'service-lang': 'CHN',
                'service-path': '#/schedule/leg'
            }
        });

        if (!res.data || !res.data[0]) {
            throw new Error(`Can not get port info: ${placeName}`);
        }

        const ctrCd = res.data[0].ctrCd;
        const plcCd = res.data[0].plcCd;
        const plcEnm = res.data[0].plcEnm;
        return { ctrCd, plcCd, plcEnm };
    } catch (error) {
        console.error(`Error when get port info: ${error}`);
        throw error;
    }
}

function formTime(dateString) {
    if (moment(dateString, 'YYYYMMDD', true).isValid()) {
        const timeData = moment(dateString, 'YYYYMMDD').format('YYYY-MM-DD');
        return timeData.toString();
    }
    return null;
}

async function getKMTCSchedule(startPort, destPort, month, year, endPortPier) {
    try {
        const startPortInfo = await getPclName(startPort, endPortPier);
        if (!startPortInfo) {
            throw new Error(`Can not get port info: ${startPort}`);
        }

        const destPortInfo = await getPclName(destPort, endPortPier);
        if (!destPortInfo) {
            throw new Error(`Can not get port info: ${destPort}`);
        }

        const response = await axios.get('https://api.ekmtc.com/schedule/schedule/leg/search-schedule', {
            params: {
                startPlcCd: startPortInfo.plcCd,
                searchMonth: month,
                pointChangeYN: '',
                bound: 'O',
                filterPolCd: '',
                pointLength: '',
                startPlcName: startPortInfo.plcEnm,
                destPlcCd: destPortInfo.plcCd,
                searchYear: year,
                filterYn: 'N',
                searchYN: 'Y',
                filterPodCd: '',
                hiddestPlcCd: '',
                startCtrCd: startPortInfo.ctrCd,
                destCtrCd: destPortInfo.ctrCd,
                polTrmlStr: '',
                podTrmlStr: '',
                rteCd: '',
                filterTs: 'Y',
                filterDirect: 'Y',
                filterTranMax: '0',
                filterTranMin: '0',
                hidstartPlcCd: '',
                destPlcName: destPortInfo.plcEnm,
                main: 'N',
                legIdx: '0',
                vslType01: '01',
                vslType03: '03',
                unno: '',
                commodityCd: '',
                eiCatCd: 'O',
                calendarOrList: 'C',
                cpYn: 'N',
                promotionChk: 'N',
                vslCd: '',
                voyNo: ''
            },
            headers: {
                'Accept': 'application/json, text/plain, */*',
                'Accept-Language': 'en-US,en;q=0.9',
                'Connection': 'keep-alive',
                'Origin': 'https://www.ekmtc.com',
                'Referer': 'https://www.ekmtc.com/',
                'Sec-Fetch-Dest': 'empty',
                'Sec-Fetch-Mode': 'cors',
                'Sec-Fetch-Site': 'same-site',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
                'sec-ch-ua': '"Google Chrome";v="135", "Not-A.Brand";v="8", "Chromium";v="135"',
                'sec-ch-ua-mobile': '?0',
                'sec-ch-ua-platform': '"Windows"',
                'selected-profile': '{}',
                'service-ctrcd': 'CN',
                'service-lang': 'CHN',
                'service-path': '#/schedule/leg'
            }
        });
        const schedule = response.data.listSchedule;
        if (!schedule || schedule.length === 0) {
            throw new Error('Can not get schedule');
        }

        const scheduleList = [];
        for (const schedule of response.data.listSchedule) {
            const rteCd = schedule.rteCd;
            const vslNm = schedule.vslNm;
            const voyNo = schedule.voyNo;
            const polNm = schedule.polNm;
            const podNm = schedule.podNm;
            const etd = formTime(schedule.etd);
            const eta = formTime(schedule.eta);
            const bkgClose = schedule.bkgClose;
            scheduleList.push({ rteCd, vslNm, voyNo, polNm, podNm, etd, eta, bkgClose });
        }
        return scheduleList;
    } catch (error) {
        console.error('Eror when get schedule:', error.message);
        return null;
    }
}

const routeOperators = {
    'XIA_YAN': {
        routes: ['KCM3', 'KCM4', 'KCM', 'KMSK/S', 'FEM/S']
    },
    'GRACE_LI': {
        routes: ['CKI/N', 'FEM/N', 'INS', 'ISS1', 'ISS2']
    },
    'ADA_SHEN': {
        routes: ['AIM2', 'AIS3', 'AIS4', 'FME', 'FME2', 'GCS']
    },
    'BONNIE_ZHAO': {
        routes: ['CH1', 'CHINA1', 'CKI/S', 'CVI', 'EAX', 'KSH']
    },
    'LYDIA_SHEN': {
        routes: ['ANX', 'CHT', 'CVT', 'KTX', 'VTX', 'VTX3']
    }
};

function mapRouteCode(rteCd) {
    const routeMapping = {
        'CHINA1': 'CH1'
    };
    return routeMapping[rteCd] || rteCd;
}

async function getSameRouteKMTC(startPort, destPort, rteCd, endPortPier) {
    const currentDate = moment();
    const months = [];
    try {
        const mappedRteCd = mapRouteCode(rteCd);

        // let relatedRoutes = [];
        // for (const [key, value] of Object.entries(routeOperators)) {
        //     if (value.routes.includes(mappedRteCd)) {
        //         relatedRoutes = value.routes;
        //         break;
        //     }
        // }
        let relatedRoutes = [mappedRteCd];

        for (let i = 0; i < 3; i++) {
            const monthDate = moment(currentDate).add(i, 'months');
            months.push({
                month: monthDate.format('MM'),
                year: monthDate.format('YYYY')
            });
        }

        for (const monthData of months) {
            const schedules = await getKMTCSchedule(startPort, destPort, monthData.month, monthData.year, endPortPier);
            if (!Array.isArray(schedules)) {
                console.log('Can not get schedule:', schedules);
                return null;
            }
            const matchingSchedule = schedules.find(schedule =>
                relatedRoutes.some(route => route.includes(schedule.rteCd)) &&
                schedule.bkgClose === 'N'
            );

            if (matchingSchedule) {
                return {
                    ...matchingSchedule,
                    relatedRoutes: relatedRoutes
                };
            }
        }

        console.log('not found schedule');
        return null;
    } catch (error) {
        console.error('Error when get same route schedule:', error.message);
        return null;
    }
}

async function getMonthSchedule(startPort, destPort, vessel, voyage, endPortPier) {
    const currentDate = moment();
    const months = [];
    try {
        for (let i = 0; i < 3; i++) {
            const monthDate = moment(currentDate).add(i, 'months');
            months.push({
                month: monthDate.format('MM'),
                year: monthDate.format('YYYY')
            });
        }

        for (const monthData of months) {
            const schedules = await getKMTCSchedule(startPort, destPort, monthData.month, monthData.year, endPortPier);
            if (!Array.isArray(schedules)) {
                continue;
            }
            for (const schedule of schedules) {
                if (schedule.vslNm === vessel && schedule.voyNo === voyage) {
                    const etdMoment = moment(schedule.etd, 'YYYY-MM-DD');
                    console.log(etdMoment.format('YYYY-MM'));
                    return {
                        month: etdMoment.format('MM'),
                        year: etdMoment.format('YYYY')
                    };
                }
            }
        }
        console.log('Can not find schedule');
        // dialog.showErrorBox('Error', 'Can not find schedule');
        const { sendWechatNotification } = require('./OrderKMTC');
        await sendWechatNotification('Can not find schedule for ' + startPort + ' to ' + destPort + ' on ' + vessel + ' / ' + voyage);
        return null;
    } catch (error) {
        console.error('Error when get month schedule:', error.message);
        // dialog.showErrorBox('Error', `Error when get month schedule: ${error.message}`);
        const { sendWechatNotification } = require('./OrderKMTC');
        await sendWechatNotification('Error when get month schedule: ' + startPort + ' to ' + destPort + ' on ' + vessel + ' / ' + voyage + ' - ' + error.message);
        return null;
    }
}

async function getDateSchedule(startPort, destPort, vessel, voyage, endPortPier, etd) {
    const currentDate = moment(etd, "DD");
    const months = [];

    for (let i = 0; i < 1; i++) {
        const monthDate = moment(currentDate).add(i, 'months');
        months.push({
            month: monthDate.format('MM'),
            year: monthDate.format('YYYY')
        });
    }

    for (const monthData of months) {
        const schedules = await getKMTCSchedule(startPort, destPort, monthData.month, monthData.year, endPortPier);
        for (const schedule of schedules) {
            if (schedule.vslNm === vessel && schedule.voyNo === voyage) {
                const monthSchedule = moment(schedule.etd, 'YYYY-MM-DD').format('MM/DD');
                console.log(monthSchedule);
                return monthSchedule;
            }
        }
    }
    console.log('Can not find schedule');
    return null;
}

function convertPackGroupToValue(packGroup) {
    const mapping = {
        "III": "01",
        "II": "02",
        "I": "03",
        "-": "04",
        "---": ""
    };

    return mapping[packGroup] || null;
}

async function getSEQbyUnno(unno, imoClasCd, packGroup, dsc) {
    try {
        const response = await axios.get(`https://api.ekmtc.com/trans/trans/unno/${unno}`, {
            headers: {
                'Accept': 'application/json, text/plain, */*',
                'Accept-Language': 'en-US,en;q=0.9',
                'Origin': 'https://www.ekmtc.com',
                'Referer': 'https://www.ekmtc.com/',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36',
            }
        });
        const data = response.data;
        if (!Array.isArray(data) || data.length === 0) {
            return null;
        }
        console.log(unno, imoClasCd, packGroup, dsc, "data");
        const packGroupValue = convertPackGroupToValue(packGroup);
        const filtered = data.filter(item => item.imoClasCd === imoClasCd && item.pakgGrpCd === packGroupValue);
        if (filtered.length === 1) {
            return filtered[0].imdgSeq;
        }
        if (filtered.length > 1) {
            const sameDsc = filtered.find(item => item.dsc.trim().toUpperCase().includes(dsc.trim().toUpperCase()));
            if (sameDsc) {
                return sameDsc.imdgSeq;
            }
        }
        return null;
    } catch (error) {
        console.error('Error when get SEQ by UNNO:', error.message);
        return null;
    }
}

module.exports = {
    getKMTCSchedule,
    getMonthSchedule,
    getDateSchedule,
    getSameRouteKMTC,
    getSEQbyUnno
}