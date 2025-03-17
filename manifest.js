const { executeAction, getCaptchacode, checkLogin, delay } = require('./utils');
const dotenv = require('dotenv');

dotenv.config();

async function loginAgency(window) {
    // const isLogin = await checkLogin(window);
    // if (isLogin) {
    //     console.log('Already logged in');
    //     return;
    // }
    const captchaImg = await executeAction({ type: 'get-attribute', selector: '.el-col.el-col-6 img', attribute: 'src' }, 1000, window);
    const base64img = captchaImg.split(',')[1];
    // console.log('captchaImg', captchaImg);
    const captchaCode = await getCaptchacode(base64img);
    console.log('captchaCode', captchaCode);
    await delay(3000);
    const loginActions = [
        { type: 'html-input', selector: 'input[placeholder="请输入用户名"]', content: process.env.AGENCY_ID },
        { type: 'html-input', selector: '#password', content: process.env.AGENCY_PASSWORD },
        { type: 'html-input', selector: 'input[placeholder="验证码"]', content: captchaCode },
        { type: 'html-click', selector: '.login-button' },
    ];
    for (const action of loginActions) {
        await executeAction(action, 1000, window);
    }
    console.log('Login website agency successfully');
}

async function goToManifest(window) {
    const actions = [
        { type: 'html-click-3', selector: 'i.el-dialog__close.el-icon.el-icon-close', index: 1 },
        { type: 'html-click-2', selector: 'span.aside-title', text: '舱单管理' },
        { type: 'html-click-2', selector: 'span.aside-title1', text: '舱单查询' },
    ];
    for (const action of actions) {
        await executeAction(action, 1000, window);
    }
    await delay(5000);
    const actions2 = [
        { type: 'click-in-iframe', selector: '#ext-gen379' },
        { type: 'input-element-in-iframe', selector: '#ext-comp-1098', content: '1017W' },
        { type: 'click-in-iframe', selector: '#ext-gen628' },
    ]
    for (const action of actions2) {
        await executeAction(action, 1000, window);
    }
    await delay(5000);
    const actions3 = [
        { type: 'click-in-iframe', selector: '.x-grid3-cell-inner.x-grid3-col-1', text: 'POS LAEMCHABANG', dblclick: true },
        { type: 'click-in-iframe', selector: '#ext-gen123' },
        { type: 'input-element-in-iframe', selector: '#shipperEmcuName', content: '123' },
        { type: 'input-element-in-iframe', selector: '#shipperEmcuAddress', content: '123' },
        { type: 'input-element-in-iframe', selector: 'input[name="Contact.emcuCountryCode_label"]', content: 'VIET NAM' },
        { type: 'input-element-in-iframe', selector: '#shipperEmcuCodeSelectSH', content: '9999+' },
        { type: 'input-element-in-iframe', selector: '#shipperEmcuCodeTextareaSH', content: '9999' },
        { type: 'find-element-in-iframe', selector: 'input[name="Contact.emcuContactTele"]', text: '发货人信息', content: '123' },
        { type: 'find-element-in-iframe', selector: 'input[name="Contact.emcuAeoCode"]', text: '发货人信息', content: '123' },
        { type: 'find-element-in-iframe', selector: 'input[name="Contact.emcuContactFax"]', text: '发货人信息', content: '123' },
        { type: 'find-element-in-iframe', selector: 'input[name="Contact.emcuContactEmail"]', text: '发货人信息', content: '123' },
    ]
    for (const action of actions3) {
        await executeAction(action, 1000, window);
    }
    console.log('Go to manifest successfully');
}

module.exports = {
    loginAgency,
    goToManifest,
}