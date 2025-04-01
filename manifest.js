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
    await delay(2000);
    const captchaCode = await getCaptchacode(base64img);
    console.log('captchaCode', captchaCode);
    await delay(1000);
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
    await loginAgency(window);
    await delay(2000);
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
    const createManifestActions = [
        { type: 'click-in-iframe', selector: '.x-grid3-cell-inner.x-grid3-col-1', text: 'POS LAEMCHABANG', dblclick: true },
        { type: 'click-in-iframe', selector: '#ext-gen123' },
        
    ]
    for (const action of createManifestActions) {
        await executeAction(action, 1000, window);
    }
    const shipperInfoActions = [
        { type: 'input-element-in-iframe', selector: '#shipperEmcuName', content: '123' },
        { type: 'input-element-in-iframe', selector: '#shipperEmcuAddress', content: '123' },
        { type: 'input-element-in-iframe', selector: 'input[name="Contact.emcuCountryCode_label"]', content: 'VIET NAM' },
        // { type: 'input-element-in-iframe', selector: '#shipperEmcuCodeSelectSH', content: '9999+' },
        // { type: 'input-element-in-iframe', selector: '#shipperEmcuCodeTextareaSH', content: '9999' },
        { type: 'find-element-in-iframe', selector: 'input[name="Contact.emcuContactTele"]', text: '发货人信息', content: '123' },
        // { type: 'find-element-in-iframe', selector: 'input[name="Contact.emcuAeoCode"]', text: '发货人信息', content: '123' },
        // { type: 'find-element-in-iframe', selector: 'input[name="Contact.emcuContactFax"]', text: '发货人信息', content: '123' },
        // { type: 'find-element-in-iframe', selector: 'input[name="Contact.emcuContactEmail"]', text: '发货人信息', content: '123' },
    ]
    for (const action of shipperInfoActions) {
        await executeAction(action, 1000, window);
    }
    const consigneeInfoActions = [
        { type: 'input-element-in-iframe', selector: '#consigneeEmcuName', content: '123' },
        { type: 'input-element-in-iframe', selector: '#consigneeEmcuAddress', content: '123' },
        { type: 'input-element-in-iframe', selector: 'input[name="Contact.emcuCountryCode_label_consignee"]', content: 'VIET NAM' },
        { type: 'find-element-in-iframe', selector: 'input[name="Contact.emcuContactTele"]', text: '收货人信息', content: '123' },
    ]
    for (const action of consigneeInfoActions) {
        await executeAction(action, 1000, window);
    }
    const notifyInfoActions = [
        { type: 'input-element-in-iframe', selector: '#notifyemcuName', content: '123' },
        { type: 'input-element-in-iframe', selector: '#notifyEmcuAddress', content: '123' },
        { type: 'input-element-in-iframe', selector: 'input[name="Contact.emcuCountryCode_label_notify"]', content: 'VIET NAM' },
        { type: 'find-element-in-iframe', selector: 'input[name="Contact.emcuContactTele"]', text: '通知人信息', content: '123' },
    ]
    for (const action of notifyInfoActions) {
        await executeAction(action, 1000, window);
    }
    const VesselInfoActions = [
        { type: 'input-element-in-iframe', selector: 'input[name="Manifest.emmfVesselEn"]', content: 'POS LAEMCHABANG' },
        { type: 'input-element-in-iframe', selector: 'input[name="Manifest.emmfVoyageEn"]', content: '1017W' },
        { type: 'input-element-in-iframe', selector: 'input[name="Manifest.emmfDepartureDate"]', content: '2025-03-01' },
    ]
    for (const action of VesselInfoActions) {
        await executeAction(action, 1000, window);
    }
    // const VesselInfoActions = [
    //     { type: 'click-in-iframe', selector: '#voyage_img' },
    //     { type: 'input-element-in-iframe', selector: '#ext-comp-1116', content: '1017W' },
    //     { type: 'click-in-iframe', selector: '#ext-gen1054'},
    // ]
    // for (const action of VesselInfoActions) {
    //     await executeAction(action, 1000, window);
    // }
    // await delay(5000);
    // const VesselInfoActions2 = [
    //     { type: 'click-in-iframe', selector: '.x-grid3-cell-inner.x-grid3-col-1', text: 'POS LAEMCHABANG' , dblclick: true},
    //     { type: 'click-in-iframe', selector: '#ext-gen979'},
    // ]
    // for (const action of VesselInfoActions2) {
    //     await executeAction(action, 1000, window);
    // }

    const portInfoActions = [
        { type: 'input-element-in-iframe', selector: 'input[name="TransferPortName"]', content: 'HO CHI MINH CITY' },
        { type: 'input-element-in-iframe', selector: 'input[name="DischargePortName"]', content: 'HO CHI MINH CITY' },
        { type: 'input-element-in-iframe', selector: 'input[name="DestinalPortName"]', content: 'HO CHI MINH CITY' },
    ]
    for (const action of portInfoActions) {
        await executeAction(action, 1000, window);
    }

    const cargoInfoActions = [
        { type: 'input-element-in-iframe', selector: 'div#firstDiv textarea[name="Cargo.emcaMarks"]', content: '123' },
        { type: 'input-element-in-iframe', selector: 'div#firstDiv textarea[name="Cargo.emcaCargoDescriptionEn"]', content: '123' },
        { type: 'input-element-in-iframe', selector: 'div#firstDiv input[name="Cargo.emcaQuantity"]', content: '20' },
        { type: 'input-element-in-iframe', selector: 'div#firstDiv input[name="Cargo.emcaGrossWeight"]', content: '20' },
        { type: 'input-element-in-iframe', selector: 'div#firstDiv input[name="Cargo.emcaMeasurement"]', content: '20' },
        { type: 'input-element-in-iframe', selector: 'div#firstDiv input[name="Pkgs1Name"]', content: 'PACKAGES' },
        { type: 'input-element-in-iframe', selector: 'div#firstDiv input[name="Cargo.emcaPkgs1Description"]', content: 'PACKAGES' },
    ]
    for (const action of cargoInfoActions) {
        await executeAction(action, 1000, window);
    }
    console.log('Go to manifest successfully');
}

module.exports = {
    loginAgency,
    goToManifest,
}