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

async function getManifestData(blNo) {
    try {
        let manifestData = {
          shContact: {},
          cneContact: {},
          ntifContact: {}
        };
    
        // if (filePath) {
        //   const workbook = XLSX.readFile(filePath);
        //   const sheetName = workbook.SheetNames[0];
        //   const worksheet = workbook.Sheets[sheetName];
        //   const data = XLSX.utils.sheet_to_json(worksheet);
        //   return data;
        // }
        const url ='https://www.dadaex.cn/api/seaOrder/getKmtcOrder';
        const response = await fetch(`${url}?blNo=${blNo.trim()}`);
        const data = await response.json();
        let remainingLines = [];
    
        if (data.status === 1 && data.data.length > 0) {
          const order = replaceSpecialCharacters(data.data[0].sea_order);
          for (let i = 0; i < order.sea_order_contacts.length; i++) {
            const contact = order.sea_order_contacts[i];
            const [masterMain, masterExtra] = (contact.master || '').split('\n');
            manifestData[`${contact.type === false ? 'sh' : contact.type === true ? 'cne' : 'ntif'}Contact`].master = masterMain;
            const trimmedAddress = contact.address?.replace(/\n+$/, '');
    
            // handle address longer than 5 lines
            let addressLines = trimmedAddress?.split('\n') || [];
            
            if (addressLines.length > 5) {
              remainingLines = addressLines.slice(5).map(line => {
                if (contact.type === false) { // shAddress
                  return '*' + line;
                } else if (contact.type === true) { // cneAddress
                  return '**' + line;
                } else { // ntifAddress
                  return '***' + line;
                }
              });
    
              addressLines = addressLines.slice(0, 5);
              if (contact.type === false) { // shAddress
                addressLines[4] += '*';
              } else if (contact.type === true) { // cneAddress
                addressLines[4] += '**';
              } else {
                addressLines[4] += '***';
              }
            }
    
            const finalAddress = addressLines.join('\n');
            manifestData[`${contact.type === false ? 'sh' : contact.type === true ? 'cne' : 'ntif'}Contact`].address = masterExtra ? `${masterExtra}\n${finalAddress}` : finalAddress;
          }
          manifestData.shipName = order.shipName;
          manifestData.voyage = order.voyage;
          manifestData.tetd = order.tetd;
          
          manifestData.cargo = {
            weight: order.goods.reduce((sum, good) => sum + parseFloat(good.weight || 0), 0).toString(),
            amount: order.goods.reduce((sum, good) => sum + parseFloat(good.amount || 0), 0).toString(),
            volume: order.goods.reduce((sum, good) => sum + parseFloat(good.volume || 0), 0).toString(),
            hscode: order.goods[0].hscode?.slice(0, 6),
            unit: order.goods[0].unit,
          }
          let shantou = order.goods.map(good => good.shantou).join('\n');
          let name = order.goods.map(good => good.name).join('\n')
          if (remainingLines.length > 0) {
            name = name + `\n\n${remainingLines.join('\n')}`;
          }
          manifestData.productName = name.split('*')[0]
          manifestData.name = name
          manifestData.shantou = shantou
    
          manifestData.containers = order.containner_vgms;
          manifestData.startPortData = order.startPortData || '';
          manifestData.startPortData.startPortalias = order.startPortalias || '';
          manifestData.purposePortData = order.purposePortData || '';
          manifestData.purposePortData.purposePortalias = order.purposePortalias || '';
          manifestData.purposePortData.code = order.purposePortData?.code || '';
          manifestData.uploadPortsea = order.uploadPortsea || '';
          manifestData.uploadPortsea.uploadPortalias = order.uploadPortalias || '';
          manifestData.uploadPortsea.code = order.uploadPortsea?.code || '';
    
    
          manifestData.tax = order.dutyNumber?.trim()?.split(':')?.length > 1 ? order.dutyNumber?.trim()?.split(':')[1] : order.dutyNumber?.trim()?.split(':')[0];
          if(order.purposePortalias?.includes('INDIA')) {
            const sh = combineAddress(manifestData.shContact.address, manifestData.name);
            manifestData.shContact.contact = await formatContact(sh, manifestData.startPortData?.startPortalias, manifestData.startPortData?.nameEn);
            const cne = combineAddress(manifestData.cneContact.address, manifestData.name);
            manifestData.cneContact.contact = await formatContact(cne, manifestData.purposePortData?.purposePortalias, manifestData.purposePortData?.nameEn);
            if (manifestData.ntifContact.master.toUpperCase() === 'SAME AS CONSIGNEE') {
              manifestData.ntifContact.contact = manifestData.cneContact.contact;
            } else {
              const ntif = combineAddress(manifestData.ntifContact.address, manifestData.name);
              manifestData.ntifContact.contact = await formatContact(ntif, manifestData.uploadPortsea?.uploadPortalias, manifestData.uploadPortsea?.nameEn);
            }
            if (order.tdRemark) {
              if (order.tdRemark.includes('货值')) {
                const match = order.tdRemark.match(/([A-Z]{3,4})\s*(\d+(?:\.\d+)?)/i);
                if (match) {
                  manifestData.currency = match[1].toUpperCase();
                  manifestData.value = match[2].replace(/\.?0+$/, '');
                }
              }
            }
          }
          return manifestData;
        }
    } catch (error) {
    console.error('Error getting SI data:', error);
    return null;
    }
}

async function goToManifest(window, blNo) {
  const manifestData = await getManifestData(blNo);
  console.log('manifestData', manifestData);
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
      { type: 'input-element-in-iframe', selector: '#ext-comp-1098', content: manifestData.voyage },
      { type: 'click-in-iframe', selector: '#ext-gen628' },
  ]
  for (const action of actions2) {
      await executeAction(action, 1000, window);
  }
  await delay(5000);
  const createManifestActions = [
      { type: 'click-in-iframe', selector: '.x-grid3-cell-inner.x-grid3-col-1', text: manifestData.shipName, dblclick: true },
      { type: 'click-in-iframe', selector: '#ext-gen123' },
      
  ]
  for (const action of createManifestActions) {
      await executeAction(action, 1000, window);
  }
  const shipperInfoActions = [
      { type: 'input-element-in-iframe', selector: '#shipperEmcuName', content: manifestData.shContact.master },
      { type: 'input-element-in-iframe', selector: '#shipperEmcuAddress', content: manifestData.shContact.address },
      { type: 'input-element-in-iframe', selector: 'input[name="Contact.emcuCountryCode_label"]', content: 'VIET NAM' },
      // { type: 'input-element-in-iframe', selector: '#shipperEmcuCodeSelectSH', content: '9999+' },
      // { type: 'input-element-in-iframe', selector: '#shipperEmcuCodeTextareaSH', content: '9999' },
      { type: 'find-element-in-iframe', selector: 'input[name="Contact.emcuContactTele"]', text: '发货人信息', content: manifestData.shContact.contact },
      // { type: 'find-element-in-iframe', selector: 'input[name="Contact.emcuAeoCode"]', text: '发货人信息', content: '123' },
      // { type: 'find-element-in-iframe', selector: 'input[name="Contact.emcuContactFax"]', text: '发货人信息', content: '123' },
      // { type: 'find-element-in-iframe', selector: 'input[name="Contact.emcuContactEmail"]', text: '发货人信息', content: '123' },
  ]
  for (const action of shipperInfoActions) {
      await executeAction(action, 1000, window);
  }
  const consigneeInfoActions = [
      { type: 'input-element-in-iframe', selector: '#consigneeEmcuName', content: manifestData.cneContact.master },
      { type: 'input-element-in-iframe', selector: '#consigneeEmcuAddress', content: manifestData.cneContact.address },
      { type: 'input-element-in-iframe', selector: 'input[name="Contact.emcuCountryCode_label_consignee"]', content: 'VIET NAM' },
      { type: 'find-element-in-iframe', selector: 'input[name="Contact.emcuContactTele"]', text: '收货人信息', content: manifestData.cneContact.contact },
  ]
  for (const action of consigneeInfoActions) {
      await executeAction(action, 1000, window);
  }
  const notifyInfoActions = [
      { type: 'input-element-in-iframe', selector: '#notifyemcuName', content: manifestData.ntifContact.master },
      { type: 'input-element-in-iframe', selector: '#notifyEmcuAddress', content: manifestData.ntifContact.address },
      { type: 'input-element-in-iframe', selector: 'input[name="Contact.emcuCountryCode_label_notify"]', content: 'VIET NAM' },
      { type: 'find-element-in-iframe', selector: 'input[name="Contact.emcuContactTele"]', text: '通知人信息', content: manifestData.ntifContact.contact },
  ]
  for (const action of notifyInfoActions) {
      await executeAction(action, 1000, window);
  }
  const VesselInfoActions = [
      { type: 'input-element-in-iframe', selector: 'input[name="Manifest.emmfVesselEn"]', content: manifestData.shipName },
      { type: 'input-element-in-iframe', selector: 'input[name="Manifest.emmfVoyageEn"]', content: manifestData.voyage },
      { type: 'input-element-in-iframe', selector: 'input[name="Manifest.emmfDepartureDate"]', content: manifestData.tetd },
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