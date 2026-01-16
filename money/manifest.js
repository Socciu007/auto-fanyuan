const { executeAction, getCaptchacode, checkLogin, delay, replaceSpecialCharacters } = require('../utils');
const dotenv = require('dotenv');
const { BrowserWindow } = require('electron');
const path = require('path');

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

function extractPhoneNumber(text) {
    const match = text.match(/TEL\s*:?\s*(.+)/i)
    return match ? match[1].trim() : null
}

async function getManifestData(ebNo, ladingNub) {
    try {
        let manifestData = {};
        
        // const url ='https://www.dadaex.cn/api/seaOrder/getKmtcOrder';
        const url = 'http://localhost:3001/vn/seaOrder/getManifest';
        const response = await fetch(`${url}?ebNo=${ebNo.trim()}&ladingNub=${ladingNub.trim()}`);
        let data = await response.json();
        data = data.data;
        manifestData.shipName = data.shipName;
        manifestData.voyage = data.voyage;
        data.cabContacts.map(item=>{
            item.phone = extractPhoneNumber(item.phone);
          if(item.type === false){
            manifestData.shContact = item;
          } else if(item.type === true){
            manifestData.cneContact = item;
          } else {
            manifestData.ntifContact = item;
          }
        })
        manifestData.loadPortData = data.loadPortData;
        manifestData.aimPortData = data.aimPortData;
        manifestData.uploadPortData = data.uploadPortData;
        manifestData.cdgoods = data.cdgoods;
        manifestData.cdgoods.map(item=>{
            item.weight = parseFloat(item.weight || 0).toFixed(0);
            item.volume = parseFloat(item.volume || 0).toFixed(0);
            item.amount = parseFloat(item.amount || 0).toFixed(0);
            return item;
        })

        const cTypeDirt = {
            '0': '20GP',
            '1': '40GP',
            '2': '40HC',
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
        
        manifestData.cdCon = data.cdCon.map(item=>{
            item.cType = cTypeDirt[item.cType];
            return item;
        });
        
        return manifestData;
    } catch (error) {
    console.error('Error getting SI data:', error);
    return null;
    }
}

async function goToManifest(ebNo, ladingNub) {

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
  try {
    if (isWindowClose) {
      return;
    }
    //   const manifestData = await getManifestData(ebNo, ladingNub);
    const manifestData = {
        "shipperName": "Shipper Name", //发货人名称
        "shipperAddress": "Shipper Address", //发货人地址
        "country": "CHINA", // 所在国家
        "phone": "1234567890", // 联系人电话
        "consigneeName": "Consignee Name", // 收货人名称
        "consigneeAddress": "Consignee Address", // 收货人地址
        "shipName": "Shipping Line", // 船公司
        "blHeader": "B/L Header", // 提单头
        "blSerialNumber": "B/L Serial Number", // 提单序号
        "blNumber": "B/L Number", // 提单号
        "entrustNumber": "Entrust Number", // 委托编号
        "notifyName": "Notify Party Name", // 通知人名称
        "notifyAddress": "Notify Party Address", // 通知人地址
        "voyage": "T2701", // 航次,
        "loadPortData": {
            "nameEn": "Shanghai", // 装货港
            "nameCn": "上海", // 装货港
        },
        "aimPortData": {
            "nameEn": "Shanghai", // 卸货港
        },
        "uploadPortData": {
            "nameEn": "Shanghai", // 卸货港
            "nameCn": "上海", // 卸货港
        },
        "cdgoods": [{
            "name": "Goods Name", // 货物名称
            "shantou": "Shantou", // 唛头
            "amount": "100", // 数量
            "weight": "100", // 重量
            "volume": "100", // 体积
            "unit": "COLLI", // 单位
        }],
        "cdCon": [{
            "boxNub": "1234567890", // 箱号
            "sealNUb": "1234567890", // 封号
            "cType": "20GP", // 箱型
            "amount": "100", // 数量
            "weight": "100", // 重量
            "volume": "100", // 体积
        }]
    }
    console.log('manifestData', manifestData);
    await delay(3000);

    await loginAgency(window);
    // console.log('ladingNub', ladingNub.slice(0, 7), ladingNub.slice(7));
    // return;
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
        { type: 'input-element-in-iframe', selector: '#EMTK_BL_NO', content: ladingNub },
        { type: 'click-in-iframe', selector: '#ext-gen115' },
    ]
    for (const action of actions2) {
        await executeAction(action, 1000, window);
    }
    await delay(2000);
    const checkSuccess = await executeAction({ type: 'search-element-in-iframe', selector: '.x-grid3-cell-inner.x-grid3-col-1', text: ladingNub }, 1000, window);
    console.log('checkSuccess', checkSuccess);
    if (checkSuccess) {
        return;
    }

    const actionCreateNewManifest = [
        { type: 'click-in-iframe', selector: '#ext-gen123' },
    ]
    for (const action of actionCreateNewManifest) {
        await executeAction(action, 1000, window);
    }
    const inputBlNoActions = [
        { type: 'input-element-in-iframe', selector: '#emmfConsignNo', content: ladingNub },
        { type: 'input-element-in-iframe', selector: '#emmfBlNoPre', content: ladingNub.slice(0, 7) },
        { type: 'input-element-in-iframe', selector: '#emmfBlNoLast', content: ladingNub.slice(7) },
    ]
    for (const action of inputBlNoActions) {
        await executeAction(action, 1000, window);
    }
    await delay(2000);
    const shipperInfoActions = [
        { type: 'input-element-in-iframe', selector: '#shipperEmcuName', content: manifestData?.shipperName },
        { type: 'input-element-in-iframe', selector: '#shipperEmcuAddress', content: manifestData?.shipperAddress },
        { type: 'input-element-in-iframe', selector: 'input[name="Contact.emcuCountryCode_label"]', content: manifestData?.country },
        { type: 'find-element-and-input-in-iframe', selector: 'input[name="Contact.emcuContactTele"]', text: '发货人信息', content: manifestData?.phone },
    ]
    for (const action of shipperInfoActions) {
        await executeAction(action, 1000, window);
    }
    const consigneeInfoActions = [
        { type: 'input-element-in-iframe', selector: '#consigneeEmcuName', content: manifestData?.consigneeName },
        { type: 'input-element-in-iframe', selector: '#consigneeEmcuAddress', content: manifestData?.consigneeAddress },
        { type: 'input-element-in-iframe', selector: 'input[name="Contact.emcuCountryCode_label_consignee"]', content: manifestData?.country },
        { type: 'find-element-and-input-in-iframe', selector: 'input[name="Contact.emcuContactTele"]', text: '收货人信息', content: manifestData?.phone },
    ]
    for (const action of consigneeInfoActions) {
        await executeAction(action, 1000, window);
    }
    const notifyInfoActions = [
        { type: 'input-element-in-iframe', selector: '#notifyemcuName', content: manifestData?.notifyName },
        { type: 'input-element-in-iframe', selector: '#notifyEmcuAddress', content: manifestData?.notifyAddress },
        { type: 'input-element-in-iframe', selector: 'input[name="Contact.emcuCountryCode_label_notify"]', content: manifestData?.country },
        { type: 'find-element-and-input-in-iframe', selector: 'input[name="Contact.emcuContactTele"]', text: '通知人信息', content: manifestData?.phone },
    ]
    for (const action of notifyInfoActions) {
        await executeAction(action, 1000, window);
    }
    const VesselInfoActions1 = [
        // { type: 'input-element-in-iframe', selector: 'input[name="Manifest.emmfVesselEn"]', content: manifestData.shipName },
        { type: 'input-element-in-iframe', selector: 'input[name="Manifest.emmfVoyageEn"]', content: manifestData?.voyage },
        // { type: 'input-element-in-iframe', selector: 'input[name="Manifest.emmfDepartureDate"]', content: manifestData.sailingDate },
    ]
    for (const action of VesselInfoActions1) {
        await executeAction(action, 1000, window);
    }
    await delay(2000);
    const VesselInfoActions2 = [
        { type: 'dblclick-in-iframe', selector: '#ext-gen811 [class="x-grid3-cell-inner x-grid3-col-1"]', text: manifestData.shipName },
        { type: 'click-in-iframe', selector: '.x-btn-text', text: '选择' },
    ]
    for (const action of VesselInfoActions2) {
        await executeAction(action, 1000, window);
    }
    
    const portInfoActions = [
        { type: 'input-element-in-iframe', selector: 'input[name="TransferPortName"]', content: manifestData.loadPortData.nameEn },
        { type: 'input-element-in-iframe', selector: 'input[name="DischargePortName"]', content: manifestData.aimPortData.nameEn },
        { type: 'input-element-in-iframe', selector: 'input[name="DestinalPortName"]', content: manifestData.uploadPortData.nameEn },
    ]
    for (const action of portInfoActions) {
        await executeAction(action, 1000, window);
    }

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
    for (let i = 0; i < manifestData.cdCon.length; i++) {
        let containerInfoActions = [
            { type: 'click-in-iframe', selector: 'input.button[value="新增"]' },
            { type: 'find-element-same-level-and-input-in-iframe', selector: 'input[name="Loading.emloCntNo"]', selector2: `input[name="Loading.emloLoadingId"][value="${-(i+1)}"]`, content: manifestData.cdCon[i].boxNub },
            {type: 'click-in-iframe', selector: '#ext-gen985'},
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
    console.log('Go to manifest successfully');
  } catch (error) {
    console.error('Error going to manifest:', error);
  }
}

module.exports = {
    loginAgency,
    goToManifest,
}