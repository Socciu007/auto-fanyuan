const { executeAction, getCaptchacode, decodeCaptcha, delay, splitShipCode, capitalizeFirst } = require('../utils');
const dotenv = require('dotenv');
const { BrowserWindow, dialog } = require('electron');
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
    'POBUSHA': 'POBUSHA'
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
  const captchaCode = await getCaptchacode(base64img);
  console.log('captchaCode', captchaCode);
  await delay(1000);
  const loginActions = [
      { type: 'html-input', selector: 'input[placeholder="请输入用户名"]', content: 'SHCD_泛远操作' },
      { type: 'html-input', selector: '#password', content: 'Di2qSo&#' },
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

async function goToManifest(blNo) {
  let isWindowClose = false;
  let window = new BrowserWindow({
    width: 1200,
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

  const ebData = await getOrderInfo(blNo);
  console.log('ebData', ebData);
  // return;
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
      "phone": ebData?.cabContacts?.[2]?.phone?.replace(/[^0-9-]/g, ''), // 联系人电话
      "consignee": ebData?.cabContacts?.[0]?.master, // 收货人名称
      "consigneeAddress": ebData?.cabContacts?.[0]?.address, // 收货人地址
      "consigneeCountry": countryMap[ebData?.cabContacts?.[0]?.country] || ebData?.cabContacts?.[0]?.country, // 收货人国家
      "consigneePhone": ebData?.cabContacts?.[0]?.phone?.replace(/[^0-9-]/g, ''), // 收货人电话
      "shipName": ebData?.shipName, // 船公司
      "blNumber": ebData?.blNo || ebData?.subNumber, // 提单号
      "shippingOrderNumber": ebData?.entrustNub || ebData?.entrustNub, // 委托编号
      "notifyName": ebData?.cabContacts?.[1]?.master, // 通知人名称
      "notifyAddress": ebData?.cabContacts?.[1]?.address, // 通知人地址
      "notifyCountry": countryMap[ebData?.cabContacts?.[1]?.country] || ebData?.cabContacts?.[1]?.country, // 通知人国家
      "notifyPhone": ebData?.cabContacts?.[1]?.phone?.replace(/[^0-9-]/g, ''), // 通知人电话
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
    await delay(2500);

    await loginAgency(window);
    await delay(3000);
    const actions = [
      { type: 'html-click-3', selector: 'i.el-dialog__close.el-icon.el-icon-close', index: 1 },
      { type: 'html-click-2', selector: 'span.aside-title', text: '舱单管理' },
      { type: 'html-click-2', selector: 'span.aside-title1', text: '舱单查询' },
    ];
    for (const action of actions) {
      await executeAction(action, 1000, window);
    }
    await delay(3000);

    const actions2 = [
        { type: 'input-element-in-iframe', selector: '#EMTK_BL_NO', content: blNo },
        { type: 'click-in-iframe', selector: '#ext-gen115' },
    ]
    for (const action of actions2) {
        await executeAction(action, 1000, window);
    }
    await delay(1000);
    const checkSuccess = await executeAction({ type: 'search-element-in-iframe', selector: '.x-grid3-cell-inner.x-grid3-col-1', text: blNo }, 1000, window);
    if (checkSuccess) {
      alert('Manifest already exists');
      window.close();
      return;
    }

    const actionCreateNewManifest = [
      { type: 'click-in-iframe', selector: '#ext-gen123' },
    ]
    for (const action of actionCreateNewManifest) {
      await executeAction(action, 500, window);
    }
    
    // Info number shipping order
    const inputBlNoActions = [
      { type: 'input-element-in-iframe', selector: '#emmfConsignNo', content: manifestData?.shippingOrderNumber || manifestData?.blNumber },
      { type: 'input-element-in-iframe', selector: '#emmfBlNoPre', content: splitShipCode(manifestData?.blNumber, shipNameMap)?.shipCode },
      { type: 'input-element-in-iframe', selector: '#emmfBlNoLast', content: splitShipCode(manifestData?.blNumber, shipNameMap)?.containerNo },
    ]
    for (const action of inputBlNoActions) {
      await executeAction(action, 500, window);
    }
    await delay(1000);
      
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
      { type: 'click-element-in-iframe-and-select-option', selector: '#voyage_img', content: manifestData?.voyage, content1: manifestData?.shipName },
    ]
    for (const action of VesselInfoActions1) {
      await executeAction(action, 1000, window);
    }
    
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
      await executeAction(action, 500, window);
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
        await executeAction(action, 500, window);
      }
      await delay(1000);
    }

    // Submit manifest
    await executeAction({ type: 'click-in-iframe', selector: '#firstDiv > table > tbody > tr:nth-child(6) > td > table > tbody > tr:nth-child(2) > td:nth-child(1) > input[type=radio]' }, 500, window);
    await executeAction({ type: 'click-in-iframe', selector: '#shippingManifestBtn_save' }, 1000, window);
    // Override showMessageBox
    const originalShowMessageBox = dialog.showMessageBox;
    dialog.showMessageBox = async (...args) => {
      const options = args[1] || args[0];

      // Bắt đúng dialog "保存成功"
      // options?.message?.includes("定舱已截止") || options?.message?.includes("客户编号已存在")
      if (options?.message?.includes("保存成功") || options?.message?.includes("数据保存成功")) {
        console.log("Auto OK dialog:", options.message);
        const url = 'https://www.dadaex.cn/api/vn/yitong/submitManifest'
        const res = await axios.post(url, {
          soid: ebData?.oid,
          sobid: ebData?.sea_order?.sea_order_bind?.id,
          blNo: blNo || ebData?.blNo,
          mainBlNo: blNo || ebData?.blNo,
        });
        console.log('res: ', res);

        // giả lập click OK
        // return { response: 0, checkboxChecked: false };
        return originalShowMessageBox(...args);
      }

      // dialog khác thì để nguyên
      return originalShowMessageBox(...args);
    };
    const notiSaveSuccess = await window.webContents.executeJavaScript(`
      new Promise(async (resolve) => {
        const waitFor = (
          selector,
          root = document,
          timeout = 10000
        ) => {
          return new Promise((resolve, reject) => {
            const start = Date.now();
            const timer = setInterval(() => {
              const el = root.querySelector(selector);
              if (el) {
                clearInterval(timer);
                resolve(el);
              } else if (Date.now() - start > timeout) {
                clearInterval(timer);
                reject(new Error('Timeout'));
              }
            }, 200);
          });
        }
        try {
          const doc = document.querySelector('body > div > div > section > section > main > div.frame-common-page > div > iframe:nth-child(2)')
          const docSub = doc.contentDocument || doc.contentWindow.document;
          if (!docSub) resolve(false);
          const el = await waitFor('.x-window.x-window-plain.x-window-dlg', docSub);
          console.log('el: ', el);
          if (!el) resolve(false);
          resolve(true);
        } catch (error) {
          console.error('Error in notiSaveSuccess:', error);
          resolve(false);
        }
      });
    `);
    if (notiSaveSuccess) {
      const url = 'https://www.dadaex.cn/api/vn/yitong/submitManifest'
      const res = await axios.post(url, {
        soid: ebData?.oid,
        sobid: ebData?.sea_order?.sea_order_bind?.id,
        blNo: blNo || ebData?.blNo,
        mainBlNo: blNo || ebData?.blNo,
      });
      console.log('res: ', res);
    }
    console.log('Go to manifest successfully');
    isWindowClose = true;
    // await window.close();
  } catch (error) {
    console.error('Error going to manifest:', error);
    // window.close();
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
    { type: 'html-input', selector: '#name1', content: 'FANYUAN2023' },
    { type: 'html-input', selector: '#pwd1', content: 'SHfy2023*' },
    { type: 'html-input', selector: '#code_input', content: captchaCode?.pic_str },
    { type: 'html-click', selector: '#my_button' },
  ]
  for (const action of loginActions) {
    await executeAction(action, 1000, window);
  }
}

async function goToCIMC(blNo) {
  let isWindowClose = false;
  let window = new BrowserWindow({
    x: 0,
    y: 0,
    width: 1200,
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
  const ebData = await getOrderInfo(blNo);
  console.log('manifestData', ebData);
  if (!ebData) {
      console.log("ebData not found");
      window.close();
    return;
  }

  try {
    if (isWindowClose) return;
    const manifestData = {
      "shipper": ebData?.cabContacts?.[2]?.master,
      "shipperAddress": ebData?.cabContacts?.[2]?.address,
      "country": capitalizeFirst(countryMap[ebData?.cabContacts?.[2]?.country]) || ebData?.cabContacts?.[2]?.country, // 所在国家
      "phone": ebData?.cabContacts?.[2]?.phone?.replace(/[^0-9-]/g, ''), // 联系人电话
      "consignee": ebData?.cabContacts?.[0]?.master, // 收货人名称
      "consigneeAddress": ebData?.cabContacts?.[0]?.address, // 收货人地址
      "consigneeCountry": capitalizeFirst(countryMap[ebData?.cabContacts?.[0]?.country]) || ebData?.cabContacts?.[0]?.country, // 收货人国家
      "consigneePhone": ebData?.cabContacts?.[0]?.phone?.replace(/[^0-9-]/g, ''), // 收货人电话
      "shipName": ebData?.shipName, // 船公司
      "blNumber": ebData?.blNo || ebData?.subNumber, // 提单号
      "shippingOrderNumber": ebData?.entrustNub || ebData?.entrustNub, // 委托编号
      "notifyName": ebData?.cabContacts?.[1]?.master, // 通知人名称
      "notifyAddress": ebData?.cabContacts?.[1]?.address, // 通知人地址
      "notifyCountry": capitalizeFirst(countryMap[ebData?.cabContacts?.[1]?.country]) || ebData?.cabContacts?.[1]?.country, // 通知人国家
      "notifyPhone": ebData?.cabContacts?.[1]?.phone?.replace(/[^0-9-]/g, ''), // 通知人电话
      "voyage": ebData?.voyage?.trim(), // 航次,
      "dischargePort": ebData?.loadCode || ebData?.loadPortData?.nameEn, // 卸货港
      "transferPort": ebData?.aimPortCode || ebData?.aimPortData?.nameEn, // 中转港
      "uploadPort": ebData?.uploadCode || ebData?.uploadPortData?.nameEn, // 装货港
      "cdgoods": ebData?.cdgoods?.map((goods) => ({
        "name": goods?.name, // 货物名称
        "shantou": goods?.shantou, // 唛头
        "amount": goods?.amount, // 数量
        "weight": goods?.weight, // 重量
        "volume": goods?.volume, // 体积
        "unit": goods?.unit, // 单位
        "cargoType": goods?.cargoType, // 货物类型
        "sign": goods?.sign, // 危险品标志
        "exigencyPhone": goods?.exigencyPhone, // 紧急联系人电话
        "exigencyName": goods?.exigencyName, // 紧急联系人姓名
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
    // Login CIMC
    await delay(1000);
    await loginCIMC(window);
    await delay(1000);
    let urlAccess = window.webContents.getURL().split('?')[0].split('#')[0];
    if (urlAccess?.includes('12006/html/swpt/login')) {
      await loginCIMC(window);
      if (urlAccess?.includes('12006/html/swpt/login')) {
        await window.close();
        return;
      }
    }

    await delay(1000);
    const clickManifest = await window.webContents.executeJavaScript(`
      (() => {
        const el = document.querySelectorAll('div.header_menu.fl > ul > li:nth-child(2) > div > div:nth-child(1) > div.son_box11.fl > a.fl.menu_one.ng-binding.ng-scope')[4];
        if (!el) return false;

        el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
        return true;
      })();
    `);
    console.log('clickManifest', clickManifest);
    await delay(4000);

    const windows = BrowserWindow.getAllWindows();
    const childWindow = windows.find((w) => w.webContents.getURL().includes('ShippingAgency/Booking/SABookingQuery'));
    if (!childWindow) return;

    // Go to manifest
    const manifestActions = [
      { type: 'click-in-iframe', selector: 'button.new_booking[onclick="BookOne();"]' },
    ]
    for (const action of manifestActions) {
      await executeAction(action, 2200, childWindow);
    }

    // Info blNo manifest
    const manifestInfoActions = [
      { type: 'input-element-in-iframe', selector: '#CustomerNo', content: blNo || manifestData?.blNumber },
      { type: 'input-element-in-iframe', selector: '#CarrierBillNo', content: blNo || manifestData?.blNumber },
    ]
    for (const action of manifestInfoActions) {
      await executeAction(action, 1000, childWindow);
    }

    // Info vessel, voyage, sailing date
    const vesselInfoActions = [
      {
        type: 'click-element-in-iframe-and-select-option-2',
        selector: '#VoyageName',
        selector2: '#updateLkpList table > tbody > tr > td:nth-child(2)',
        content: manifestData?.voyage,
        content1: manifestData?.shipName
      },
    ]
    for (const action of vesselInfoActions) {
      await executeAction(action, 2000, childWindow);
    }

    // Info port
    const portInfoActions = [
      {
        type: 'click-element-in-iframe-and-select-option-2',
        selector: '#DestName_Ship',
        selector2: '#gridtable1 > tbody > tr > td:nth-child(2)',
        content: manifestData?.transferPort,
        content1: manifestData?.transferPort
      },
      {
        type: 'click-element-in-iframe-and-select-option-2',
        selector: '#PODName_Ship',
        selector2: '#gridtable1 > tbody > tr > td:nth-child(2)',
        content: manifestData?.uploadPort,
        content1: manifestData?.uploadPort
      },
      { type: 'input-element-in-iframe', selector: '#PaymentType', content: "PPD" }
    ]
    for (const action of portInfoActions) {
      await executeAction(action, 2000, childWindow);
    }
    await executeAction({
      type: 'click-element-in-iframe-and-select-option-2',
      selector: '#PayAtName',
      selector2: '#gridtable1 > tbody > tr > td:nth-child(2)',
      content: "SHANGHAI,CHINA",
      content1: "CNSHA"
    }, 1000, childWindow);
    if (blNo?.includes('KMTC')) {
      await executeAction({ type: 'input-element-in-iframe', selector: '#BillReleaseType', content: '2' }, 1000, childWindow);
    }

    // Info shipper, consignee, notify
    const shipperInfoActions = [
      { type: 'input-element-in-iframe', selector: '#Shipper', content: manifestData?.shipper },
      { type: 'input-element-in-iframe', selector: '#ShipperAddress', content: manifestData?.shipperAddress },
      {
        type: 'click-element-in-iframe-and-select-option-2',
        selector: '#ShipperCountryCodeValue',
        selector2: '#gridtable1 > tbody > tr > td:nth-child(3)',
        content: manifestData?.country,
        content1: manifestData?.country
      },
      { type: 'input-element-in-iframe', selector: '#ShipperTele', content: manifestData?.phone },
      { type: 'input-element-in-iframe', selector: '#Consignee', content: manifestData?.consignee },
      { type: 'input-element-in-iframe', selector: '#ConsigneeAddress', content: manifestData?.consigneeAddress },
      {
        type: 'click-element-in-iframe-and-select-option-2',
        selector: '#ConsigneeCountryCodeValue',
        selector2: '#gridtable1 > tbody > tr > td:nth-child(3)',
        content: manifestData?.consigneeCountry,
        content1: manifestData?.consigneeCountry
      },
      { type: 'input-element-in-iframe', selector: '#ConsigneeTele', content: manifestData?.consigneePhone },
      { type: 'input-element-in-iframe', selector: '#Notifier', content: manifestData?.notifyName },
      { type: 'input-element-in-iframe', selector: '#NotifierAddress', content: manifestData?.notifyAddress },
      {
        type: 'click-element-in-iframe-and-select-option-2',
        selector: '#NotifierCountryCodeValue',
        selector2: '#gridtable1 > tbody > tr > td:nth-child(3)',
        content: manifestData?.notifyCountry,
        content1: manifestData?.notifyCountry
      },
      { type: 'input-element-in-iframe', selector: '#NotifierTele', content: manifestData?.notifyPhone },
    ]
    for (const action of shipperInfoActions) {
      await executeAction(action, 1000, childWindow);
    }

    // Info goods
    if (manifestData.cdgoods[0].cargoType && manifestData.cdgoods[0].sign && manifestData.cdgoods[0].exigencyName && manifestData.cdgoods[0].exigencyPhone) {
      await executeAction({ type: 'html-input', selector: '#IsDangerQd', content: '1' }, 1000, childWindow);
      await executeAction({
        type: 'click-element-in-iframe-and-select-option-2',
        selector: '#DGCargoNoValue',
        selector2: '#gridtable1 > tbody > tr > td:nth-child(2)',
        content: manifestData.cdgoods[0].name.slice(-4) || '',
        content1: manifestData.cdgoods[0].name.slice(-4),
        blur: true
      }, 1000, childWindow);
      const dangerInfoActions = [
        { type: 'input-element-in-iframe', selector: '#Cargos_0__DGCargoSort', content: manifestData.cdgoods[0].sign },
        { type: 'input-element-in-iframe', selector: '#Cargos_0__DangerContactName', content: manifestData.cdgoods[0].exigencyName },
        { type: 'input-element-in-iframe', selector: '#Cargos_0__ContratTel', content: manifestData.cdgoods[0].exigencyPhone },
      ]
      for (const action of dangerInfoActions) {
        await executeAction(action, 1000, childWindow);
      }
    } else {
      await executeAction({ type: 'html-input', selector: '#IsDangerQd', content: '0' }, 1000, childWindow);
    }
    const cargoInfoActions = [
      { type: 'input-element-in-iframe', selector: '#Cargos_0__Marks', content: manifestData.cdgoods[0].shantou },
      { type: 'input-element-in-iframe', selector: '#Cargos_0__CargoDesc', content: manifestData.cdgoods[0].name },
      { type: 'input-element-in-iframe', selector: '#Cargos_0__QTY', content: Number(manifestData.cdgoods[0].amount) },
      { type: 'input-element-in-iframe', selector: '#Cargos_0__QTYUnit', content: manifestData.cdgoods[0].unit },
      { type: 'input-element-in-iframe', selector: '#Cargos_0__Weight', content: manifestData.cdgoods[0].weight },
      { type: 'input-element-in-iframe', selector: '#Cargos_0__Cube', content: manifestData.cdgoods[0].volume },
    ]
    for (const action of cargoInfoActions) {
      await executeAction(action, 1000, childWindow);
    }

    // Info container
    for (let i = 0; i < manifestData.cdCon.length; i++) {
      let containerInfoActions = [
        { type: 'html-click', selector: '.container_inf > div > button:nth-child(1)' },
        { type: 'input-element-in-iframe', selector: `#cntStuffRows > tr:nth-child(1) > td:nth-child(4) > select`, content: manifestData.cdCon[i].cType },
        { type: 'input-element-in-iframe', selector: `#cntStuffRows > tr:nth-child(1) > td:nth-child(5) > input[onblur="Trim(this);"]`, content: manifestData.cdCon[i].boxNub, index: i },
        { type: 'input-element-in-iframe', selector: `#cntStuffRows > tr:nth-child(1) > td:nth-child(6) > input[onblur="Trim(this);"]`, content: manifestData.cdCon[i].sealNUb, index: i + 1 },
        { type: 'input-element-in-iframe', selector: `#cntStuffRows > tr:nth-child(1) > td:nth-child(8) > input`, content: Number(manifestData.cdCon[i].amount) },
        { type: 'input-element-in-iframe', selector: `#cntStuffRows > tr:nth-child(1) > td:nth-child(9) > input`, content: Number(manifestData.cdCon[i].weight) },
        { type: 'input-element-in-iframe', selector: `#cntStuffRows > tr:nth-child(1) > td:nth-child(10) > input`, content: Number(manifestData.cdCon[i].volume) },
      ]
      for (const action of containerInfoActions) {
        await executeAction(action, 1000, childWindow);
      }
      await delay(1000);
    }
    const addContainerActions = [
      { type: 'html-click', selector: '.reqcnt_inf > .col_btn > button:nth-child(1)' },
      { type: 'input-element-in-iframe', selector: '#containerRows > tr:nth-child(1) >td:nth-child(4) > select', content: manifestData?.cdCon[0]?.cType },
      { type: 'input-element-in-iframe', selector: '#containerRows > tr:nth-child(1) >td:nth-child(5) > input', content: manifestData?.cdCon?.length }
    ]
    for (const action of addContainerActions) {
      await executeAction(action, 1000, childWindow);
    }
    await delay(1000);
    console.log('manifestData saved successfully');

    // Save manifest
    // const saveManifest = await executeAction({ type: 'html-click', selector: 'button[onclick="ChangeDangerEnable(this);return BeforeSaveEvents();"]' }, 1000, childWindow);
    // console.log('saveManifest', saveManifest);
    // Override showMessageBox
    const originalShowMessageBox = dialog.showMessageBox;
    dialog.showMessageBox = async (...args) => {
      const options = args[1] || args[0];

      // Bắt đúng dialog "保存成功"
      // options?.message?.includes("定舱已截止") || options?.message?.includes("客户编号已存在")
      if (options?.message?.includes("保存成功") || options?.message?.includes("数据保存成功")) {
        console.log("Auto OK dialog:", options.message);
        const url = 'https://www.dadaex.cn/api/vn/yitong/submitManifest'
        await axios.post(url, {
          soid: ebData?.oid,
          sobid: ebData?.sea_order?.sea_order_bind?.id,
          blNo: blNo || ebData?.blNo,
          mainBlNo: blNo || ebData?.blNo,
        });

        // giả lập click OK
        // return { response: 0, checkboxChecked: false };
        return originalShowMessageBox(...args);
      }

      // dialog khác thì để nguyên
      return originalShowMessageBox(...args);
    };
  } catch (error) {
    console.error('Error in manifest:', error);
  }
}

module.exports = {
  loginAgency,
  goToManifest,
  goToCIMC,
}