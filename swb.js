const { searchBooking, executeAction, showToast, delay } = require('./utils');

async function swb(window, blNo) {
    await searchBooking(window, blNo);
    await delay(1000);

    const isIssued = await executeAction({ type: 'search-element', selector: '.button.sm.request' }, 500, window);
    if (!isIssued) {
        await showToast(window, 'SWB is not issued', 'error');
        return;
    }

    await executeAction({ type: 'html-click', selector: '.button.sm.request' }, 1000, window);
    await executeAction({ type: 'html-click', selector: 'input[id="$$-check-bar-cell0-697"]' }, 500, window);
    await executeAction({ type: 'html-click-2', selector: '.button.blue.lg.mr5', text: 'B/L Issue' }, 1500, window);
    const res = await fetch(`https://www.dadaex.cn/api/seaOrder/getKmtcOrder?blNo=${blNo.trim()}`)
    const data = await res.json();
    const order = data.data[0].sea_order;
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
}

module.exports = {
    swb,
}
