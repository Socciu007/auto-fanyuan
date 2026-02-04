const { executeAction, getCaptchacode, decodeCaptcha, delay, splitShipCode } = require('../utils');
const dotenv = require('dotenv');
const { BrowserWindow } = require('electron');
const path = require('path');
const { getOrderInfo } = require('./services');
const countryMap = require('../mockdata/country.json');

dotenv.config();
const containerTypeMap = {
    '0': '20GP',
    '1': '40GP',
    '2': '40HQ',
    '3': '20FR',
    '4': '40FR',
    '5': '20RF',
    '6': '40RF',
    '7': '20OT',
    '8': '40OT',
    '9': '40OH',
    '10': '20TK',
    '11': '40TK',
    '12': '20HT',
    '13': '40HT',
    '14': '45HQ',
    '15': '20GD',
    '16': '40GD'
};
const shipNameMap = {
    'SOCG': 'SOCG',
    'KMTCSHA': 'KMTCSHA',
    'SINOKOR': 'SNKO0202',
    'I23': 'I23',
    'ONEY': 'ONEY',
};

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

function extractPhoneNumber(text) {
    const match = text.match(/TEL\s*:?\s*(.+)/i)
    return match ? match[1].trim() : null
}

async function goToManifest(ebNo, blNo) {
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
  const url = "https://e-sinotrans.sinotrans.com/loginservices2/";
  window.loadURL(url)

  window.on('closed', () => {
    isWindowClose = true;
    console.log('Window closed, stopping all processes');
  });

  const ebData = await getOrderInfo(ebNo, blNo);
  console.log("ebData", ebData);
  if (!ebData) {
      console.log("ebData not found");
      window.close();
    return;
  }
  try {
    if (isWindowClose) {
      return;
    }
    const manifestData = {
      "shipper": ebData?.cabContacts?.[2]?.master,
      "shipperAddress": ebData?.cabContacts?.[2]?.address,
      "country": countryMap[ebData?.cabContacts?.[2]?.country] || ebData?.cabContacts?.[2]?.country, // 所在国家
      "phone": ebData?.cabContacts?.[2]?.phone, // 联系人电话
      "consignee": ebData?.cabContacts?.[1]?.master, // 收货人名称
      "consigneeAddress": ebData?.cabContacts?.[1]?.address, // 收货人地址
      "consigneeCountry": countryMap[ebData?.cabContacts?.[1]?.country] || ebData?.cabContacts?.[1]?.country, // 收货人国家
      "consigneePhone": ebData?.cabContacts?.[1]?.phone, // 收货人电话
      "shipName": ebData?.shipName, // 船公司
      "blNumber": ebData?.blNo || ebData?.subNumber, // 提单号
      "shippingOrderNumber": ebData?.entrustNub || ebData?.entrustNub, // 委托编号
      "notifyName": ebData?.cabContacts?.[0]?.master, // 通知人名称
      "notifyAddress": ebData?.cabContacts?.[0]?.address, // 通知人地址
      "notifyCountry": countryMap[ebData?.cabContacts?.[0]?.country] || ebData?.cabContacts?.[0]?.country, // 通知人国家
      "notifyPhone": ebData?.cabContacts?.[0]?.phone, // 通知人电话
      "voyage": ebData?.voyage?.trim(), // 航次,
      "dischargePort": ebData?.aimPortData?.code || ebData?.aimPortData?.nameEn, // 卸货港
      "transferPort": ebData?.aimPortData?.code || ebData?.aimPortData?.nameEn, // 中转港
      "uploadPort": ebData?.uploadPortData?.code || ebData?.uploadPortData?.nameEn, // 装货港
      "cdgoods": ebData?.cdgoods?.map((goods) => ({
        "name": goods?.name, // 货物名称
        "shantou": goods?.shantou, // 唛头
        "amount": goods?.amount, // 数量
        "weight": goods?.weight, // 重量
        "volume": goods?.volume, // 体积
        "unit": goods?.unit, // 单位
      })),
      "cdCon": ebData?.cdCon?.map((container) => ({
        "boxNub": container?.boxNub, // 箱号
        "sealNUb": container?.sealNUb, // 封号
        "cType": containerTypeMap[container?.cType] || null, // 箱型
        "amount": container?.amount, // 数量
        "weight": container?.weight, // 重量
        "volume": container?.volume, // 体积
      }))
    }
    console.log('manifestData', manifestData);
    await delay(3000);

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
    // return;
    await delay(3000);

    const actions2 = [
        { type: 'input-element-in-iframe', selector: '#EMTK_BL_NO', content: blNo },
        { type: 'click-in-iframe', selector: '#ext-gen115' },
    ]
    for (const action of actions2) {
        await executeAction(action, 1000, window);
    }
    await delay(2000);
    const checkSuccess = await executeAction({ type: 'search-element-in-iframe', selector: '.x-grid3-cell-inner.x-grid3-col-1', text: 'test' || blNo }, 1000, window);
    console.log('checkSuccess', checkSuccess);
      if (checkSuccess) {
        window.close();
        return;
    }

    const actionCreateNewManifest = [
      { type: 'click-in-iframe', selector: '#ext-gen123' },
    ]
    for (const action of actionCreateNewManifest) {
      await executeAction(action, 1000, window);
    }
    
    // Info number shipping order
    const inputBlNoActions = [
      { type: 'input-element-in-iframe', selector: '#emmfConsignNo', content: manifestData?.shippingOrderNumber || manifestData?.blNumber },
      { type: 'input-element-in-iframe', selector: '#emmfBlNoPre', content: splitShipCode(manifestData?.blNumber, shipNameMap)?.shipCode },
      { type: 'input-element-in-iframe', selector: '#emmfBlNoLast', content: splitShipCode(manifestData?.blNumber, shipNameMap)?.containerNo },
    ]
    for (const action of inputBlNoActions) {
      await executeAction(action, 1000, window);
    }
    await delay(2000);
      
    // Info shipper
    const shipperInfoActions = [
      { type: 'input-element-in-iframe', selector: '#shipperEmcuName', content: manifestData?.shipper },
      { type: 'input-element-in-iframe', selector: '#shipperEmcuAddress', content: manifestData?.shipperAddress },
      { type: 'input-element-in-iframe', selector: 'input[name="Contact.emcuCountryCode_label"]', content: manifestData?.country },
      { type: 'find-element-and-input-in-iframe', selector: 'input[name="Contact.emcuContactTele"]', text: '发货人信息', content: manifestData?.phone },
    ]
    for (const action of shipperInfoActions) {
      await executeAction(action, 1000, window);
    }
      
    // Info consignee
    const consigneeInfoActions = [
      { type: 'input-element-in-iframe', selector: '#consigneeEmcuName', content: manifestData?.consignee },
      { type: 'input-element-in-iframe', selector: '#consigneeEmcuAddress', content: manifestData?.consigneeAddress },
      { type: 'input-element-in-iframe', selector: 'input[name="Contact.emcuCountryCode_label_consignee"]', content: manifestData?.consigneeCountry },
      { type: 'find-element-and-input-in-iframe', selector: 'input[name="Contact.emcuContactTele"]', text: '收货人信息', content: manifestData?.consigneePhone },
    ]
    for (const action of consigneeInfoActions) {
      await executeAction(action, 1000, window);
    }
      
    // Info notify
    const notifyInfoActions = [
      { type: 'input-element-in-iframe', selector: '#notifyemcuName', content: manifestData?.notifyName },
      { type: 'input-element-in-iframe', selector: '#notifyEmcuAddress', content: manifestData?.notifyAddress },
      { type: 'input-element-in-iframe', selector: 'input[name="Contact.emcuCountryCode_label_notify"]', content: manifestData?.notifyCountry },
      { type: 'find-element-and-input-in-iframe', selector: 'input[name="Contact.emcuContactTele"]', text: '通知人信息', content: manifestData?.notifyPhone },
    ]
    for (const action of notifyInfoActions) {
      await executeAction(action, 1000, window);
    }
      
    // Info vessel, voyage
    const VesselInfoActions1 = [
      // { type: 'input-element-in-iframe', selector: 'input[name="Manifest.emmfVoyageEn"]', content: manifestData?.voyage },
      // { type: 'input-element-in-iframe', selector: 'input[name="Manifest.emmfVesselEn"]', content: manifestData?.shipName },
      { type: 'click-element-in-iframe-and-select-option', selector: '#voyage_img', content: manifestData?.voyage, content1: manifestData?.shipName },
    ]
    for (const action of VesselInfoActions1) {
      await executeAction(action, 1000, window);
    }
    await delay(2000);
    // const VesselInfoActions2 = [
    //   { type: 'dblclick-in-iframe', selector: '#ext-gen811 [class="x-grid3-cell-inner x-grid3-col-1"]', text: manifestData.shipName },
    //   { type: 'click-in-iframe', selector: '.x-btn-text', text: '选择' },
    // ]
    // for (const action of VesselInfoActions2) {
    //   await executeAction(action, 1000, window);
    // }
    
    // Info port
    const portInfoActions = [
      { type: 'input-element-in-iframe', selector: 'input[name="TransferPortName"]', content: manifestData.transferPort },
      { type: 'input-element-in-iframe', selector: 'input[name="DischargePortName"]', content: manifestData.transferPort },
      { type: 'input-element-in-iframe', selector: 'input[name="DestinalPortName"]', content: manifestData.uploadPort },
    ]
    for (const action of portInfoActions) {
      await executeAction(action, 1000, window);
    }

    // Info goods
    const cargoInfoActions = [
      { type: 'input-element-in-iframe', selector: 'div#firstDiv textarea[name="Cargo.emcaMarks"]', content: manifestData.cdgoods[0].shantou },
      { type: 'input-element-in-iframe', selector: 'div#firstDiv textarea[name="Cargo.emcaCargoDescriptionEn"]', content: manifestData.cdgoods[0].name },
      { type: 'input-element-in-iframe', selector: 'div#firstDiv input[name="Cargo.emcaQuantity"]', content: manifestData.cdgoods[0].amount },
      { type: 'input-element-in-iframe', selector: 'div#firstDiv input[name="Cargo.emcaGrossWeight"]', content: manifestData.cdgoods[0].weight },
      { type: 'input-element-in-iframe', selector: 'div#firstDiv input[name="Cargo.emcaMeasurement"]', content: manifestData.cdgoods[0].volume },
      { type: 'input-element-in-iframe', selector: 'div#firstDiv input[name="Pkgs1Name"]', content: manifestData.cdgoods[0].unit },
      // { type: 'input-element-in-iframe', selector: 'div#firstDiv input[name="Cargo.emcaPkgs1Description"]', content: manifestData.cdgoods[0].unit },
    ]
    for (const action of cargoInfoActions) {
      await executeAction(action, 1000, window);
    }
      
    // Info container
    for (let i = 0; i < manifestData.cdCon.length; i++) {
      let containerInfoActions = [
        { type: 'click-in-iframe', selector: 'input.button[value="新增"]' },
        { type: 'find-element-same-level-and-input-in-iframe', selector: 'input[name="Loading.emloCntNo"]', selector2: `input[name="Loading.emloLoadingId"][value="${-(i+1)}"]`, content: manifestData.cdCon[i].boxNub },
        { type: 'click-in-iframe', selector: '#ext-gen985' },
        { type: 'find-element-same-level-and-input-in-iframe', selector: 'input[name="Loading.emloSealNo"]', selector2: `input[name="Loading.emloLoadingId"][value="${-(i+1)}"]`, content: manifestData.cdCon[i].sealNUb },
        { type: 'find-element-same-level-and-input-in-iframe', selector: 'select[name="Loading.emloCntSize"]', selector2: `input[name="Loading.emloLoadingId"][value="${-(i+1)}"]`, content: manifestData.cdCon[i].cType },
        { type: 'find-element-same-level-and-input-in-iframe', selector: 'input[name="Loading.emloQuantity"]', selector2: `input[name="Loading.emloLoadingId"][value="${-(i+1)}"]`, content: manifestData.cdCon[i].amount },
        { type: 'find-element-same-level-and-input-in-iframe', selector: 'input[name="Loading.emloGrossWeight"]', selector2: `input[name="Loading.emloLoadingId"][value="${-(i+1)}"]`, content: manifestData.cdCon[i].weight },
        { type: 'find-element-same-level-and-input-in-iframe', selector: 'input[name="Loading.emloMeasurement"]', selector2: `input[name="Loading.emloLoadingId"][value="${-(i+1)}"]`, content: manifestData.cdCon[i].volume },
      ]
      for (const action of containerInfoActions) {
        await executeAction(action, 1000, window);
      }
      await delay(1000);
    }
    await executeAction({ type: 'click-in-iframe', selector: '#shippingManifestBtn_save' }, 1000, window);
    console.log('Go to manifest successfully');
    isWindowClose = true;
  } catch (error) {
    console.error('Error going to manifest:', error);
    window.close();
  }
}

// Login CIMC
async function loginCIMC(window) {
  const base64img = await window.webContents.executeJavaScript(`
    new Promise(resolve => {
      try {
        const element = document.querySelector('#verifyCanvas');
        console.log('elementTest: ', element);
        const captchaImg = element.toDataURL();
        console.log('captchaImg: ', captchaImg);
        resolve(captchaImg?.split(',')[1]);
      } catch (error) {
        console.error('Error in get captcha img:', error);
        resolve(null);
      }
    })
  `);
  const captchaCode = await decodeCaptcha('nfwyst', 'daisikia', '898124', '1004', base64img);
  const loginActions = [
    { type: 'html-input', selector: '#name1', content: process.env.CIMC_ACCOUNT },
    { type: 'html-input', selector: '#pwd1', content: process.env.CIMC_PASSWORD },
    { type: 'html-input', selector: '#code_input', content: captchaCode?.pic_str },
    { type: 'html-click', selector: '#my_button' },
  ]
  for (const action of loginActions) {
    await executeAction(action, 1000, window);
  }
}

// 
async function goToCIMC(ebNo, blNo) {
  let isWindowClose = false;
  let window = new BrowserWindow({
    width: 1500,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      partition: 'persist:CIMC'
    },
  });

  const url = "http://61.181.252.146:12006/html/swpt/login";
  window.loadURL(url)

  window.on('closed', () => {
    isWindowClose = true;
    console.log('Window closed, stopping all processes');
  });

  try {
    if (isWindowClose) return;
    // Login CIMC
    await delay(1000);
    await loginCIMC(window);
    await delay(2000);
    const urlAccess = window.webContents.getURL().split('?')[0].split('#')[0];
    if (urlAccess?.includes('12006/html/swpt/login')) {
      await loginCIMC(window);
    }

    await delay(1000);
    await window.webContents.executeJavaScript(`
      (() => {
        const el = document.querySelectorAll('div.header_menu.fl > ul > li:nth-child(2) > div > div:nth-child(1) > div.son_box11.fl > a.fl.menu_one.ng-binding.ng-scope')[4];
        if (!el) return false;

        el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
        return true;
      })();
    `);

    const windows = BrowserWindow.getAllWindows();
    console.log(
      windows.map((w, i) => ({
        index: i,
        id: w.id,
        title: w.getTitle(),
        url: w.webContents.getURL(),
        visible: w.isVisible(),
      }))
    );
  } catch (error) {
    console.error('Error in manifest:', error);
  }
}

module.exports = {
  loginAgency,
  goToManifest,
  goToCIMC,
}