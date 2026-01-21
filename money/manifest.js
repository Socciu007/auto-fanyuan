const { executeAction, getCaptchacode, checkLogin, delay, replaceSpecialCharacters } = require('../utils');
const dotenv = require('dotenv');
const { BrowserWindow } = require('electron');
const path = require('path');
const { getOrderInfo } = require('./services');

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
        const orderInfo = await getOrderInfo(ebNo);

        const manifestData = {
            "shipper": order?.sea_order_contacts?.[0]?.master,
            "shipperAddress": order?.sea_order_contacts?.[0]?.address,
            "country": order?.sea_order_contacts?.[0]?.country || "CHINA", // 所在国家
            "phone": order?.sea_order_contacts?.[0]?.phone, // 联系人电话
            "consignee": order?.sea_order_contacts?.[1]?.master, // 收货人名称
            "consigneeAddress": order?.sea_order_contacts?.[1]?.address, // 收货人地址
            "consigneeCountry": order?.sea_order_contacts?.[1]?.country || "CHINA", // 收货人国家
            "consigneePhone": order?.sea_order_contacts?.[1]?.phone, // 收货人电话
            "shipName": order?.shipName, // 船公司
            "blHeader": "B/L Header", // 提单头
            "blSerialNumber": "B/L Serial Number", // 提单序号
            "blNumber": order?.blNo, // 提单号
            "shippingOrderNumber": order?.entrustNub, // 委托编号
            "notifyName": order?.sea_order_contacts?.[2]?.master, // 通知人名称
            "notifyAddress": order?.sea_order_contacts?.[2]?.address, // 通知人地址
            "notifyCountry": order?.sea_order_contacts?.[2]?.country || "CHINA", // 通知人国家
            "notifyPhone": order?.sea_order_contacts?.[2]?.phone, // 通知人电话
            "voyage": order?.voyage, // 航次,
            "dischargePort": order?.purposePortData?.code || order?.purposePortData?.nameEn, // 卸货港
            "transferPort": order?.purposePortData?.code || order?.purposePortData?.nameEn, // 中转港
            "uploadPort": order?.uploadPortsea?.code || order?.uploadPortsea?.nameEn, // 装货港
            "cdgoods": [{
                "name": order?.goods?.[0]?.name, // 货物名称
                "shantou": order?.goods?.[0]?.shantou, // 唛头
                "amount": order?.goods?.[0]?.amount, // 数量
                "weight": order?.goods?.[0]?.weight, // 重量
                "volume": order?.goods?.[0]?.volume, // 体积
                "unit": order?.goods?.[0]?.unit, // 单位
            }],
            "cdCon": order?.containner_vgms?.map((i) => ({
                "boxNub": i?.boxNub, // 箱号
                "sealNUb": i?.sealNUb, // 封号
                "cType": i?.cType === 0 ? "20GP" : i?.cType === 1 ? "40GP" : i?.cType === 2 ? "40HQ" : "45HQ", // 箱型
                "amount": i?.amount, // 数量
                "weight": i?.weight, // 重量
                "volume": i?.volume, // 体积
            }))
        }
        console.log('orderInfo', orderInfo);
        return orderInfo;
    } catch (error) {
        console.error('Error fetching manifest data:', error);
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
    // const manifestData = await getManifestData(ebNo, ladingNub);
    const manifestData = {
        "shipperName": "Shipper Name", //发货人名称 order?.sea_order_contacts?.[0]?.master
        "shipperAddress": "Shipper Address", //发货人地址
        "country": "CHINA", // 所在国家
        "phone": "1234567890", // 联系人电话
        "consigneeName": "Consignee Name", // 收货人名称
        "consigneeAddress": "Consignee Address", // 收货人地址
        "shipName": "YM COOPERATION", // 船公司
        "blNumber": "KMTCSHAP146952", // 提单号
        "shippingOrderNumber": "CWXMF260100725",
        "notifyName": "Notify Party Name", // 通知人名称
        "notifyAddress": "Notify Party Address", // 通知人地址
        "voyage": "054S", // 航次,
        "dischargePort": "SHANGHAI",
        "transferPort": "SHANGHAI",
        "uploadPort": "SHANGHAI",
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
        { type: 'input-element-in-iframe', selector: '#EMTK_BL_NO', content: manifestData?.blNumber },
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
    
      // Info number shipping order
    const inputBlNoActions = [
        { type: 'input-element-in-iframe', selector: '#emmfConsignNo', content: manifestData?.shippingOrderNumber },
        { type: 'input-element-in-iframe', selector: '#emmfBlNoPre', content: manifestData?.blNumber?.match(/[A-Za-z]+/)?.[0] },
        { type: 'input-element-in-iframe', selector: '#emmfBlNoLast', content: manifestData?.blNumber?.match(/\d+/)?.[0] },
    ]
    for (const action of inputBlNoActions) {
        await executeAction(action, 1000, window);
    }
      await delay(2000);
      
      // Info shipper
    const shipperInfoActions = [
        { type: 'input-element-in-iframe', selector: '#shipperEmcuName', content: manifestData?.shipperName },
        { type: 'input-element-in-iframe', selector: '#shipperEmcuAddress', content: manifestData?.shipperAddress },
        { type: 'input-element-in-iframe', selector: 'input[name="Contact.emcuCountryCode_label"]', content: manifestData?.country },
        { type: 'find-element-and-input-in-iframe', selector: 'input[name="Contact.emcuContactTele"]', text: '发货人信息', content: manifestData?.phone },
    ]
    for (const action of shipperInfoActions) {
        await executeAction(action, 1000, window);
      }
      
      // Info consignee
    const consigneeInfoActions = [
        { type: 'input-element-in-iframe', selector: '#consigneeEmcuName', content: manifestData?.consigneeName },
        { type: 'input-element-in-iframe', selector: '#consigneeEmcuAddress', content: manifestData?.consigneeAddress },
        { type: 'input-element-in-iframe', selector: 'input[name="Contact.emcuCountryCode_label_consignee"]', content: manifestData?.country },
        { type: 'find-element-and-input-in-iframe', selector: 'input[name="Contact.emcuContactTele"]', text: '收货人信息', content: manifestData?.phone },
    ]
    for (const action of consigneeInfoActions) {
        await executeAction(action, 1000, window);
      }
      
      // Info notify
    const notifyInfoActions = [
        { type: 'input-element-in-iframe', selector: '#notifyemcuName', content: manifestData?.notifyName },
        { type: 'input-element-in-iframe', selector: '#notifyEmcuAddress', content: manifestData?.notifyAddress },
        { type: 'input-element-in-iframe', selector: 'input[name="Contact.emcuCountryCode_label_notify"]', content: manifestData?.country },
        { type: 'find-element-and-input-in-iframe', selector: 'input[name="Contact.emcuContactTele"]', text: '通知人信息', content: manifestData?.phone },
    ]
    for (const action of notifyInfoActions) {
        await executeAction(action, 1000, window);
      }
      
      // Info vessel, voyage
    const VesselInfoActions1 = [
        { type: 'input-element-in-iframe', selector: 'input[name="Manifest.emmfVesselEn"]', content: manifestData?.shipName },
        { type: 'input-element-in-iframe', selector: 'input[name="Manifest.emmfVoyageEn"]', content: manifestData?.voyage },
        { type: 'input-element-in-iframe', selector: 'input[name="Manifest.emmfDepartureDate"]', content: "2026-01-20" },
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
      isWindowClose = true;
  } catch (error) {
    console.error('Error going to manifest:', error);
  }
}


// 
async function goToManifest2(ebNo, ladingNub) {
    let window = new BrowserWindow({
    width: 1500,
    height: 800,
    webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        nodeIntegration: false,
        contextIsolation: true
    },
  });
  const url = "http://61.181.252.146:12006/html/swpt/login";
  window.loadURL(url)

  window.on('closed', () => {
    isWindowClose = true;
    console.log('Window closed, stopping all processes');
  });
  try {
    console.log("manifest", ebNo, ladingNub, type);
  } catch (error) {
    console.error('Error in manifest:', error);
  }
}

module.exports = {
    loginAgency,
    goToManifest,
    goToManifest2,
}