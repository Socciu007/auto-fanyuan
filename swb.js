const { searchBooking, executeAction, showToast, delay, autoLogin } = require('./utils');
const { BrowserWindow } = require('electron');
const path = require('path');

async function swb(blNo) {
    let isWindowClose = false;
    let window = new BrowserWindow({
        width: 1500,
        height: 800,
        webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        nodeIntegration: false,
        contextIsolation: true
        },
    });
    const url = "https://www.ekmtc.com/index.html#/working/progress";
    window.loadURL(url)

    window.on('closed', () => {
        isWindowClose = true;
        console.log('Window closed, stopping all processes');
    });
    try {
        if (isWindowClose) {
        return;
        }
        await autoLogin(window);
        await searchBooking(window, blNo);
        await delay(1000);

        const isIssued = await executeAction({ type: 'search-element', selector: '.button.sm.request' }, 500, window);
        if (!isIssued) {
            await showToast(window, 'SWB is issued', 'complete');
            return;
        }

        await executeAction({ type: 'html-click', selector: '.button.sm.request' }, 1000, window);
        await executeAction({ type: 'html-click', selector: 'input[id="$$-check-bar-cell0-697"]' }, 500, window);
        await executeAction({ type: 'html-click-2', selector: '.button.blue.lg.mr5', text: 'B/L Issue' }, 1500, window);
        const res = await fetch(`https://www.dadaex.cn/api/seaOrder/getKmtcOrder?blNo=${blNo.trim()}`)
        const data = await res.json();
        const order = data.data[0].sea_order;
        console.log(order.putType);
        if (order.putType === 2) {
            await executeAction({ type: 'html-click', selector: 'input[id="reqBizCatCd_2"]' }, 500, window);
        } else if (order.putType === 1) {
            await executeAction({ type: 'html-click', selector: 'input[id="reqBizCatCd_0"]' }, 500, window);
        } else if (order.putType === 3) {
            await executeAction({ type: 'html-click', selector: 'input[id="reqBizCatCd_1"]' }, 500, window);
        } else {
            await showToast(window, 'SWB is not issued', 'error');
            return;
        }
    } catch (error) {
        console.error(error);
    }
}

module.exports = {
    swb,
}
