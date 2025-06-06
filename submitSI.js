const { autoLogin, executeAction, showToast, searchBooking, searchTagSameLevel, addValueAllElement, delay, changeStatus } = require('./utils');
const XLSX = require('xlsx');
const { BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('node:path')

function normalizeChineseSpecialChars(str) {
  return str
     // Replace special spaces with normal space
     .replace(/[\u00A0\u1680\u180E\u2000-\u200B\u202F\u205F\u3000\uFEFF]/g, ' ')
     // Replace fullwidth colon ：→ :
     .replace(/\uFF1A/g, ':')
     // Replace fullwidth comma ，→ ,
     .replace(/\uFF0C/g, ',')
     // Replace fullwidth period 。→ .
     .replace(/\u3002/g, '.')
     // Replace fullwidth semicolon ；→ ;
     .replace(/\uFF1B/g, ';')
     // Replace fullwidth question mark ？→ ?
     .replace(/\uFF1F/g, '?')
     // Replace fullwidth exclamation mark ！→ !
     .replace(/\uFF01/g, '!')
     // Replace fullwidth parentheses （ ）→ ( )
     .replace(/\uFF08/g, '(')
     .replace(/\uFF09/g, ')')
     // Replace Chinese quotation marks “ ” « » 《 》 etc → "
     .replace(/[\u201C\u201D\u300C\u300D\u00AB\u00BB\u300E\u300F\u300A\u300B]/g, '"')
     // Replace Chinese single quotation marks ‘ ’ → '
     .replace(/[\u2018\u2019\u3008\u3009]/g, "'")
     // Normalize long dash-like characters to -
     .replace(/[\u2013\u2014\u2015]/g, '-');
}

function replaceSpecialCharacters(obj) {
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      if (typeof obj[i] === 'string') {
        obj[i] = normalizeChineseSpecialChars(obj[i]);
      } else if (typeof obj[i] === 'object' && obj[i] !== null) {
        replaceSpecialCharacters(obj[i]);
      }
    }
  } else {
    for (let key in obj) {
      if (typeof obj[key] === 'string') {
        obj[key] = normalizeChineseSpecialChars(obj[key]);
      } else if (typeof obj[key] === 'object' && obj[key] !== null) {
        replaceSpecialCharacters(obj[key]);
      }
    }
  }
  return obj;
}

function formatGoods(shantou, name) {
  let goods = [];
  if (shantou.length > name.length) {
    for (let i = 0; i < shantou.length; i++) {
      // Maximum 18 lines per shantou
      let currentShantou = shantou.slice(i * 18, (i + 1) * 18);
      
      // Maximum 16 lines for goods[0], 18 lines for other goods
      let nameLimit = i === 0 ? 16 : 18;
      let startIdx = i === 0 ? 0 : 16 + (i - 1) * 18;
      let currentName = name.slice(startIdx, startIdx + nameLimit);
      
      if (currentShantou.length > 0) {
        goods.push({
          shantou: currentShantou.join('\n'),
          name: currentName.join('\n'),
        });
      }
    }
  } else {
    let totalProcessed = 0;
    for (let i = 0; totalProcessed < name.length; i++) {
      // Maximum 18 lines per shantou
      let currentShantou = shantou.slice(i * 18, (i + 1) * 18);
      
      // Maximum 16 lines for goods[0], 18 lines for other goods
      let nameLimit = i === 0 ? 16 : 18;
      let startIdx = i === 0 ? 0 : 16 + (i - 1) * 18;
      let currentName = name.slice(startIdx, startIdx + nameLimit);
      
      if (currentName.length > 0) {
        goods.push({
          shantou: currentShantou.join('\n'),
          name: currentName.join('\n'),
        });
      }
      totalProcessed += nameLimit;
    }
  }
  return goods;
}

async function formatContact(contact, port, nameEnPort) {
  try {
    const result = {
      region: '',
      city: '',
      postalCode: '',
      state_province: '',
      country_code: '',
      tel: '',
      fax: '',
      email: '',
      panNo: '',
      cin: '',
    }
    const lines = contact.split('\n').map(line => line.trim());

    const postalCodePattern = /\b(\d{3})\s*(\d{3})[*\s]*\b/;
    const telPattern = /(?:TEL|T|PHONE|P|PH|TELEPHONE)[:\s]*([+\d\s\-()/;]+)/i;
    const faxPattern = /(?:FAX|F)[:\s]*([+\d\s\-()/;]+)/i;
    const emailPattern = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/i;
    const panNoPattern = /(?:PAN\s*(?:NO\.?|NUMBER)?)[:\s]*([A-Z]{5}\d{4}[A-Z])/i;
    const cinPattern = /(?:CIN\s*(?:NO\.?|NUMBER)?)[:\s]*([A-Z0-9]{10})/i;

    lines.forEach(line => {
      // phone
      const telMatch = line.match(telPattern);
      if (telMatch && !result.tel) {
        result.tel = telMatch[1].trim().replace(/[;.,\s]+$/, '');
      }

      // fax
      const faxMatch = line.match(faxPattern);
      if (faxMatch && !result.fax) {
        result.fax = faxMatch[1].trim().replace(/[;.,\s]+$/, '');
      }

      // email
      const emailMatch = line.match(emailPattern);
      if (emailMatch && !result.email) {
        result.email = emailMatch[0].trim().replace(/[;.,\s]+$/, '');
      }

      // postal code
      const postalMatch = line.match(postalCodePattern);
      if (postalMatch && !result.postalCode) {
        result.postalCode = postalMatch[1] + postalMatch[2];
      }

      // pan no
      const panNoMatch = line.match(panNoPattern);
      if (panNoMatch && !result.panNo) {
        result.panNo = panNoMatch[1].trim().replace(/[;.,\s]+$/, '');
      }
      const cinMatch = line.match(cinPattern);
      if (cinMatch && !result.cin) {
        result.cin = cinMatch[1].trim().replace(/[;.,\s]+$/, '');
      }
    });

    if(port) {
      const lines2 = port.split(',').map(line => line.replace(/\s+/g, ' ').trim());
      // const nominatimUrl = `https://nominatim.openstreetmap.org/search?city=${encodeURIComponent(nameEnPort)}&country=${lines2[lines2.length - 1]}&format=json&addressdetails=1`;
      const response = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(result.postalCode)}&format=json&addressdetails=1`, {
        headers: {
          // 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        }
      });
      const data = await response.json();
      result.region = lines2[lines2.length - 1];
      result.city = lines2[lines2.length - 2];
      if (data && data.length > 0) {
        const matchedResults = data.filter(item => 
          item.address.country.toUpperCase() === result.region.toUpperCase()
        );
        if (matchedResults.length > 0) {
          result.country_code = matchedResults[0].address.country_code.toUpperCase();
          result.state_province = matchedResults[0].address.state.toUpperCase();
        }
      }
    }

    // clean result
    Object.keys(result).forEach(key => {
      if (result[key]) {
        // remove special characters and extra spaces
        result[key] = result[key].replace(/\s+/g, ' ').trim();
      }
    });
    // console.log(result);

    return result;
  } catch (error) {
    console.error('Error formatting contact:', error);

  }
}

function combineAddress(mainAddress, additionalInfo) {
  try {
    // determine type from mainAddress
    let type = '';
    if (mainAddress.endsWith('**')) {
      type = '**';
    } else if (mainAddress.endsWith('***')) {
      type = '***';
    }

    // process mainAddress - remove ** or *** at the end
    const cleanMainAddress = mainAddress.replace(/\*+$/, '');

    // split additionalInfo into parts
    const sections = additionalInfo.split(/\*+/).map(part => part.trim());
    
    // get part info corresponding to type
    let specificInfo = '';
    if (type === '**' && sections[1]) {
      specificInfo = sections[1];
    } else if (type === '***' && sections[3]) {
      // get lines until the first empty line
      specificInfo = sections[3]
        .split('\n')
        .reduce((acc, line) => {
          if (line.trim() === '' || acc.done) {
            acc.done = true;
            return acc;
          }
          acc.lines.push(line);
          return acc;
        }, { lines: [], done: false })
        .lines
        .join('\n');
    }

    // combine address
    const result = [
      cleanMainAddress,
      specificInfo
    ]
      .filter(part => part)
      .join('\n');

    return result;
  } catch (error) {
    console.error('Error combining address:', error);
    return null;
  }
}

async function checkSIInConfirm(window) {
  const text = await executeAction({ type: 'get-text', selector: 'span.label2.red'}, 500, window);
  if (text.innerText.includes('B/L Created')) {
    return true;
  }
  return false;
}

function getCTypeCount(containers, amount, unit) {
  let cTypeCount = {}
  const cTypeDirt = {
    "0": `20'GP`,
    "1": `40'GP`,
    "2": `40'HC`,
    "3": `20'FR`,
    "4": `40'FR`,
    "5": `20'RF`,
    "6": `40'RF`,
    "7": `20'OT`,
    "8": `40'OT`,
    "9": `40'OH`,
    "10": `20'TK`,
    "11": `40'TK`,
    "12": `20'HT`,
    "13": `40'HT`,
    "14": `45'HQ`,
    "15": `20'GD`,
    "16": `40'GD`
  };
  for (let i = 0; i < containers.length; i++) {
    const cType = containers[i].cType;
    if (cTypeCount[cType]) {
      cTypeCount[cType]++;
    } else {
      cTypeCount[cType] = 1;
    }
  }
  let result = {}
  for (const [key, count] of Object.entries(cTypeCount)) {
    result[key] = `${count}X${cTypeDirt[key]}`;
  }
  return Object.values(result).join('\n')+ `\n${amount}${unit}`;
}

function extractTax(str) {
  const matches = str.match(/[^a-zA-Z0-9]([a-zA-Z0-9]+)$/)
  return matches ? matches[matches.length - 1].trim() : null;
}

async function getSIData(blNo) {
  try {
    let siData = {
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
        siData[`${contact.type === false ? 'sh' : contact.type === true ? 'cne' : 'ntif'}Contact`].master = masterMain;
        let address = contact.address?.trim()
        if(contact.spName) {
          address = address + `\n${contact.spName.trim()}`
        }
        const trimmedAddress = address?.replace(/\n+$/, '');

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
        siData[`${contact.type === false ? 'sh' : contact.type === true ? 'cne' : 'ntif'}Contact`].address = masterExtra ? `${masterExtra}\n${finalAddress}` : finalAddress;
      }
      
      siData.cargo = {
        weight: order.goods.reduce((sum, good) => sum + parseFloat(good.weight || 0), 0).toString(),
        amount: order.goods.reduce((sum, good) => sum + parseFloat(good.amount || 0), 0).toString(),
        volume: order.goods.reduce((sum, good) => sum + parseFloat(good.volume || 0), 0).toString(),
        hscode: order.goods[0].hscode?.replace(/\D/g, '').trim().slice(0, 6),
        unit: order.goods[0].unit,
      }
      let shantou = order.goods.map(good => good.shantou).join('\n');
      let name = order.goods.map(good => good.name).join('\n')
      if (remainingLines.length > 0) {
        name = name + `\n\n${remainingLines.join('\n')}`;
      }
      siData.productName = name.split('*')[0]
      siData.name = name
      siData.shantou = shantou

      siData.containers = order.containner_vgms;
      siData.startPortData = order.startPortData || '';
      siData.startPortData.startPortalias = order.startPortalias || '';
      siData.purposePortData = order.purposePortData || '';
      siData.purposePortData.purposePortalias = order.purposePortalias || '';
      siData.purposePortData.code = order.purposePortData?.code || '';
      siData.uploadPortsea = order.uploadPortsea || '';
      siData.uploadPortsea.uploadPortalias = order.uploadPortalias || '';
      siData.uploadPortsea.code = order.uploadPortsea?.code || '';

      siData.tax = extractTax(order.dutyNumber) || order.dutyNumber?.trim();
      if(order.purposePortalias?.includes('INDIA')) {
        const sh = combineAddress(siData.shContact.address, siData.name);
        siData.shContact.contact = await formatContact(sh, siData.startPortData?.startPortalias, siData.startPortData?.nameEn);
        const cne = combineAddress(siData.cneContact.address, siData.name);
        siData.cneContact.contact = await formatContact(cne, siData.purposePortData?.purposePortalias, siData.purposePortData?.nameEn);
        if (siData.ntifContact.master.toUpperCase() === 'SAME AS CONSIGNEE') {
          siData.ntifContact.contact = siData.cneContact.contact;
        } else {
          const ntif = combineAddress(siData.ntifContact.address, siData.name);
          siData.ntifContact.contact = await formatContact(ntif, siData.uploadPortsea?.uploadPortalias, siData.uploadPortsea?.nameEn);
        }
        if (order.tdRemark) {
          if (order.tdRemark.includes('货值')) {
            console.log('order.tdRemark: ', order.tdRemark);
            const match = order.tdRemark.match(/([A-Z]{3,4})\s*(\d+(?:\.\d+)?)/i);
            console.log('match: ', 'RMB:100'.match(/([A-Z]{3,4})\s*(\d+(?:\.\d+)?)/i));
            if (match) {
              siData.currency = match[1].toUpperCase();
              siData.value = match[2].replace(/\.?0+$/, '');
            }
          }
        }
      }
      return siData;
    }
  } catch (error) {
    console.error('Error getting SI data:', error);
    return null;
  }
}

async function inputSIData(blNo) {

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
  await delay(2000);
  try {
    if (isWindowClose) {
      return;
    }
    await autoLogin(window, 'MYLAN');
    await delay(3000);
    await searchBooking(window, blNo);
    await delay(1000);
    const isInConfirm = await checkSIInConfirm(window);
    if (!isInConfirm) {
      await changeStatus({
        blNo,
        tdstatus: 1
      });
      await showToast(window, `${blNo}: SI data has been saved!`, 'success');
      await delay(2000);
      window.close();
      return;
    }

    const siData = await getSIData(blNo);
    if (!siData) {
      throw new Error('SI data not found');
    }

    const gotoSIInterface = [
      { type: 'html-click-2', selector: 'a', text: blNo.slice(4)},
      { type: 'html-click', selector: 'input#agreea1'},
      { type: 'html-click-2', selector: 'a.button.blue.lg', text: 'Confirm'},
    ]
    for (const action of gotoSIInterface) {
      await executeAction(action, 500, window);
    }

    await delay(1000);
    await executeAction({ type: 'add-value-all-element', selectorParent: '.dv.col_3', selectorChild: 'select', value: 'input'}, 1000, window);
    await delay(1000);
    const inputPorts = [
      {type: 'html-input-blur', selector: '#porPlcNm', content: siData.startPortData.startPortalias || siData.startPortData.nameEn},
      {type: 'html-input-blur', selector: '#polPortNm', content: siData.startPortData.startPortalias || siData.startPortData.nameEn},
      {type: 'html-input-blur', selector: '#podPortNm', content: siData.purposePortData.purposePortalias || siData.purposePortData.nameEn},
      {type: 'html-input-blur', selector: '#dlyPlcNm', content: siData.purposePortData.purposePortalias || siData.purposePortData.nameEn},
    ]
    for (const action of inputPorts) {
      await executeAction(action, 500, window);
    }

    const inputAddress = [
      { type: 'html-input-blur', selector: '#shprCstEnm', content: siData.shContact.master},
      { type: 'html-input-blur', selector: '#shprCstAddr', content: siData.shContact.address},
      { type: 'html-input-blur', selector: '#cneCstEnm', content: siData.cneContact.master},
      { type: 'html-input-blur', selector: '#cneCstAddr', content: siData.cneContact.address},
      { type: 'html-input-blur', selector: '#ntifCstEnm', content: siData.ntifContact.master},
      { type: 'html-input-blur', selector: '#ntifCstAddr', content: siData.ntifContact.address},
    ]
    for (const action of inputAddress) {
      await executeAction(action, 500, window);
    }

    // input contact information if the purpose port is India
    if (siData.purposePortData?.purposePortalias?.includes('INDIA')) {
      const inputContact = [
        // shipper
        { type: 'html-input-blur', selector: '#actShprCstCtrCd', content: siData.shContact?.contact?.country_code?.toUpperCase()},
        { type: 'html-input-blur', selector: '#actShprCstCityNm', content: siData.shContact?.contact?.city},
        { type: 'html-input-blur', selector: '#actShprStateNm', content: siData.shContact?.contact?.state_province},
        { type: 'html-input-blur', selector: '#actShprPostNo', content: siData.shContact?.contact?.postalCode},
        { type: 'html-input-blur', selector: '#actShprCstTelNo', content: siData.shContact?.contact?.tel},
        { type: 'html-input-blur', selector: '#actShprCstEmlAddr', content: siData.shContact?.contact?.email},
        // consignee
        { type: 'html-input-blur', selector: '#cneCstCtrCd', content: siData.cneContact?.contact?.country_code?.toUpperCase()},
        { type: 'html-input-blur', selector: '#cneCstCityNm', content: siData.cneContact?.contact?.city},
        { type: 'html-search-input', selector: '#cneCstStateCd', text: siData.cneContact?.contact?.state_province},
        { type: 'html-input-blur', selector: '#cneCstPostNo', content: siData.cneContact?.contact?.postalCode},
        { type: 'html-input-blur', selector: '#cneCstTelNo', content: siData.cneContact?.contact?.tel},
        { type: 'html-input-blur', selector: '#cneCstEmlAddr', content: siData.cneContact?.contact?.email},
        //notify
        { type: 'html-input-blur', selector: '#ntifCstCtrCd', content: siData.ntifContact?.contact?.country_code?.toUpperCase()},
        { type: 'html-input-blur', selector: '#ntifCstCityNm', content: siData.ntifContact?.contact?.city},
        { type: 'html-search-input', selector: '#ntifCstStateCd', text: siData.ntifContact?.contact?.state_province},
        { type: 'html-input-blur', selector: '#ntifCstPostNo', content: siData.ntifContact?.contact?.postalCode},
        { type: 'html-input-blur', selector: '#ntifCstTelNo', content: siData.ntifContact?.contact?.tel},
        { type: 'html-input-blur', selector: '#ntifCstEmlAddr', content: siData.ntifContact?.contact?.email},
      ]
      for (const action of inputContact) {
        await executeAction(action, 500, window);
      }
      const inputIndia = [
        { type: 'html-input-blur', selector: '#iecNo', content: siData.cneContact?.contact?.cin},
        { type: 'html-input-blur', selector: '#ntifPanNo', content: siData.cneContact?.contact?.panNo},
        { type: 'html-input-blur', selector: '#panNo', content: siData.cneContact?.contact?.panNo},
        { type: 'html-input-blur', selector: '#invValCurCd', content: siData.currency},
        { type: 'html-input-blur', selector: '#invValExp', content: siData.value},
      ]
      for (const action of inputIndia) {
        await executeAction(action, 500, window);
      }
    }

    //tax
    await executeAction({ type: 'html-input-blur', selector: '#cneIdCatCd', content: "081"}, 500, window);
    await executeAction({ type: 'html-input-blur', selector: '#cneIdNo', content: siData.tax}, 500, window);
    
    // input cargo information
    const inputCargo = [
      { type: 'html-input-blur', selector: '#cgoCont', content: siData.productName},
      { type: 'html-input-blur', selector: '#grsWt', content: siData.cargo.weight},
      { type: 'html-input-blur', selector: '#pkgQty', content: siData.cargo.amount},
      { type: 'html-search-input', selector: '#pkgCd', text: siData.cargo.unit},
      { type: 'html-input-blur', selector: '#grsCbm', content: siData.cargo.volume},
      { type: 'html-input-blur', selector: '#podHsCd', content: siData.cargo.hscode},
    ];
    for (const action of inputCargo) {
      await executeAction(action, 500, window);
    }

    const pkgCdValue = await executeAction({ type: 'get-text-value-in-select-option', selector: '#pkgCd', text: siData.cargo.unit}, 500, window);

    // input containers
    await executeAction({ type: 'html-input-blur', selector: `#dscr_0`, content: ''}, 500, window);
    for (let i = 0; i < siData.containers.length; i++) {
      if (i > 0) {
        await executeAction({ type: 'html-click-3', selector: 'button.tbl_icon.plus', index: siData.purposePortData?.purposePortalias?.includes('INDIA') ? 2 : 1}, 500, window);
      }
      await executeAction({ type: 'html-input-blur', selector: `#cntrNo_${i}`, content: siData.containers[i].boxNub}, 1000, window);
      if (siData.containers[i].cType === 5 || siData.containers[i].cType === 6) {
        const selectRFInfo = [
          { type: 'html-click', selector: 'a#e-alert-set2-btn1'},
          { type: 'html-click', selector: '#rfSelect_0'},
          { type: 'html-click', selector: '.button.lg.blue.font_16'},
        ];
        for (const action of selectRFInfo) {
          await executeAction(action, 1000, window);
        }
      }
      
      const inputContainer = [
        { type: 'html-input-blur', selector: `input[name="sealNo_${i}_0"]`, content: siData.containers[i].sealNUb},
        { type: 'html-input-blur', selector: `#wt_${i}`, content: parseFloat(siData.containers[i].weight).toString()},
        { type: 'html-input-blur', selector: `#cntrPkgQty_${i}`, content: parseFloat(siData.containers[i].amount).toString()},
      ]
      for (const action of inputContainer) {
        await executeAction(action, 500, window);
      }
    }
    // click Auto Say button
    await executeAction({ type: 'html-click-2', selector: 'a.button.sm.ml2', text: 'Auto Say'}, 500, window);

    // Mark & No
    await executeAction({ type: 'html-search-input', selector: '.wid150.ml10', text: siData.purposePortData.purposePortalias || siData.purposePortData.nameEn}, 500, window);

    // process siData.goods
    const textDes = getCTypeCount(siData.containers, parseFloat(siData.cargo.amount).toLocaleString('en-US'), pkgCdValue.innerText);
    const textAgent = await executeAction({ type: 'get-text', selector: 'p[data-v-4fbed51a]'}, 500, window);
    await executeAction({ type: 'html-click', selector: 'button.layer_close'}, 500, window);
    siData.name = (textDes + '\n\n' + siData.name + '\n\n' + textAgent.innerText)
      .split('\n')
      .filter((line, index, arr) => arr.indexOf(line) === index || line.trim() === '')
      .reduce((acc, line) => {
        if (line.trim() === '' && acc[acc.length - 1] === '') {
          return acc;
        }
        acc.push(line.trim());
        return acc;
      }, [])
      .join('\n')
      .replace(/\n{2,}/g, '\n\n')
      .replace(/\n+$/, '');
    siData.goods = formatGoods(siData.shantou.split('\n'), siData.name.split('\n'));

    // B/L Body Detail
    await executeAction({ type: 'html-input-blur', selector: `#dscr_0`, content: ''}, 500, window);

    for (let i = 0; i < siData.goods.length; i++) {
      const inputActions3 = [
        { type: 'html-input-blur', selector: `#mrk_${i}`, content: siData.goods[i].shantou},
        { type: 'html-input-blur', selector: `#dscr_${i}`, content: siData.goods[i].name},
      ];
      if (i > 0 ) {
        await executeAction({ type: 'html-click-3', selector: 'button.tbl_icon.plus', index: siData.purposePortData?.purposePortalias?.includes('INDIA') ? 4 : 3}, 500, window);
      }
      for (const action of inputActions3) {
        await executeAction(action, 500, window);
      }
    }

    const confirmSave = await dialog.showMessageBox(window, {
      type: 'question',
      buttons: ['Yes', 'No'],
      defaultId: 1,
      title: 'Confirm Submit',
      message: 'Are you sure to submit SI data?',
      modal: true
    });
    console.log('confirmSave: ', confirmSave);
    if (confirmSave.response === 1) {
      await showToast(window, `${blNo}: The SI data has been cancelled!`, 'warning');
      // wait for user to click Save
      const clickedBtnPromise = new Promise((resolve) => {
        ipcMain.once('user-clicked-btn', () => {
          resolve(true);
        });
      });
    
      await window.webContents.executeJavaScript(`
        const targetBtn = document.querySelector('#e-alert-set1-btn1');
        if (targetBtn) {
          targetBtn.addEventListener('click', () => {
            window.electronAPI.clickBtn('user-clicked-btn');
          });
        }
      `);
    
      console.log('Waiting for user to click Save...');
      await clickedBtnPromise;
      console.log('User clicked Save...');
      await changeStatus({
        blNo,
        tdstatus: 1
      });
      await showToast(window, `${blNo}: SI data has been saved!`, 'success');
      await delay(2000);
      window.close();
      return;
    }

    // save
    await executeAction({ type: 'html-click-2', selector: '.button.blue.lg.ml5', text: 'Save'}, 500, window);
    await executeAction({ type: 'html-click', selector: '#e-alert-set2-btn1'}, 500, window);
    await executeAction({ type: 'html-click', selector: '#e-alert-set1-btn1'}, 500, window);
    await executeAction({ type: 'html-click', selector: '#e-alert-set1-btn1'}, 500, window);
    await changeStatus({
      blNo,
      tdstatus: 1
    });
    await showToast(window, `${blNo}: SI data has been saved!`, 'success');
    await delay(2000);
    window.close();
    return;
  } catch (error) {
    await showToast(window, 'Error while inputting SI data: ' + `${error.message}`, 'error');
    console.error('inputSIData error:', error);
  }
}

async function getSIDatas() {
  try {
    let siDatas = [];
    const url ='https://www.dadaex.cn/api/seaOrder/getKmtcOrder';
    const response = await fetch(`${url}?status=5`);
    const data = await response.json();
    let remainingLines = [];

    if (data.status === 1 && data.data.length > 0) {
      const bookings = data.data.filter(item => {
        if (item.sea_order.userId) {
          let goods = item.sea_order.goods
          for (let good of goods) {
            if (good.cargoType === 2) {
              return false;
            }
          }
          let vgms = item.sea_order.containner_vgms
          for (let vgm of vgms) {
            if (!vgm.boxNub || !vgm.sealNUb || !vgm.weight || vgm.weight === '0.000' || !vgm.amount || vgm.amount === 0 || !vgm.volume || vgm.volume === '0.000') {
              return false;
            }
          }
          let startPort = item.sea_order.startPortData
          if (!startPort.nameEn.toUpperCase().includes('SHANGHAI')) {
            return false;
          }
          return true;
        }
        return false;
      });

      for (let booking of bookings) {
        let siData = {
          shContact: {},
          cneContact: {},
          ntifContact: {}
        };
        const order = replaceSpecialCharacters(booking.sea_order);
        for (let i = 0; i < order.sea_order_contacts.length; i++) {
          siData.blNo = order.blNo;
          const contact = order.sea_order_contacts[i];
          const [masterMain, masterExtra] = (contact.master || '').split('\n');
          siData[`${contact.type === false ? 'sh' : contact.type === true ? 'cne' : 'ntif'}Contact`].master = masterMain;
          let address = contact.address?.trim()
          if(contact.spName) {
            address = address + `\n${contact.spName.trim()}`
          }
          const trimmedAddress = address?.replace(/\n+$/, '');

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
          siData[`${contact.type === false ? 'sh' : contact.type === true ? 'cne' : 'ntif'}Contact`].address = masterExtra ? `${masterExtra}\n${finalAddress}` : finalAddress;
        }
      
        siData.cargo = {
          weight: order.goods.reduce((sum, good) => sum + parseFloat(good.weight || 0), 0).toString(),
          amount: order.goods.reduce((sum, good) => sum + parseFloat(good.amount || 0), 0).toString(),
          volume: order.goods.reduce((sum, good) => sum + parseFloat(good.volume || 0), 0).toString(),
          hscode: order.goods[0].hscode?.replace(/\D/g, '').trim().slice(0, 6),
          unit: order.goods[0].unit.trim(),
        }
        let shantou = order.goods.map(good => good.shantou).join('\n');
        let name = order.goods.map(good => good.name).join('\n')
        if (remainingLines.length > 0) {
          name = name + `\n\n${remainingLines.join('\n')}`;
        }
        siData.productName = name.split('*')[0]
        siData.name = name
        siData.shantou = shantou

        siData.containers = order.containner_vgms;
        siData.startPortData = order.startPortData || '';
        siData.startPortData.startPortalias = order.startPortalias || '';
        siData.purposePortData = order.purposePortData || '';
        siData.purposePortData.purposePortalias = order.purposePortalias || '';
        siData.purposePortData.code = order.purposePortData?.code || '';
        siData.uploadPortsea = order.uploadPortsea || '';
        siData.uploadPortsea.uploadPortalias = order.uploadPortalias || '';
        siData.uploadPortsea.code = order.uploadPortsea?.code || '';

        siData.tax = extractTax(order.dutyNumber) || '';
        if(order.purposePortalias.includes('INDIA')) {
          const sh = combineAddress(siData.shContact.address, siData.name);
          siData.shContact.contact = await formatContact(sh, siData.startPortData?.startPortalias, siData.startPortData?.nameEn);
          const cne = combineAddress(siData.cneContact.address, siData.name);
          siData.cneContact.contact = await formatContact(cne, siData.purposePortData?.purposePortalias, siData.purposePortData?.nameEn);
          if (siData.ntifContact.master.toUpperCase() === 'SAME AS CONSIGNEE') {
            siData.ntifContact.contact = siData.cneContact.contact;
          } else {
            const ntif = combineAddress(siData.ntifContact.address, siData.name);
            siData.ntifContact.contact = await formatContact(ntif, siData.uploadPortsea?.uploadPortalias, siData.uploadPortsea?.nameEn);
          }
          if (order.tdRemark) {
            if (order.tdRemark.includes('货值')) {
              const match = order.tdRemark.match(/([A-Z]{3,4})\s*(\d+(?:\.\d+)?)/i);
              if (match) {
                siData.currency = match[1].toUpperCase();
                siData.value = match[2].replace(/\.?0+$/, '');
              }
            }
          }
        }
        siDatas.push(siData);
      }
    }
    return siDatas;
  } catch (error) {
    console.error('Error getting SI data:', error);
    return null;
  }
}

async function inputSIDatas(window) {
  try {
    const siDatas = await getSIDatas();
    if (!siDatas) {
      throw new Error('SI data not found');
    }
    if (siDatas.length === 0) {
      await showToast(window, 'No SI data to input', 'success');
      return;
    }

    await autoLogin(window, 'MYLAN');
    for (let siData of siDatas) {
      await delay(3000);
      await searchBooking(window, siData.blNo);
      await delay(1000);
      const isInConfirm = await checkSIInConfirm(window);
      if (!isInConfirm) {
        await changeStatus({
          blNo: siData.blNo,
          tdstatus: 1
        });
        await showToast(window, `${siData.blNo}: SI data has been saved!`, 'success');
        await delay(2000);
        window.close();
        continue;
      }

      const gotoSIInterface = [
        { type: 'html-click-2', selector: 'a', text: siData.blNo.slice(4)},
        { type: 'html-click', selector: 'input#agreea1'},
        { type: 'html-click-2', selector: 'a.button.blue.lg', text: 'Confirm'},
      ]
      for (const action of gotoSIInterface) {
        await executeAction(action, 500, window);
      }

      await delay(1000);
      await executeAction({ type: 'add-value-all-element', selectorParent: '.dv.col_3', selectorChild: 'select', value: 'input'}, 1000, window);
      await delay(1000);
      const inputPorts = [
        {type: 'html-input-blur', selector: '#porPlcNm', content: siData.startPortData.startPortalias || siData.startPortData.nameEn},
        {type: 'html-input-blur', selector: '#polPortNm', content: siData.startPortData.startPortalias || siData.startPortData.nameEn},
        {type: 'html-input-blur', selector: '#podPortNm', content: siData.purposePortData.purposePortalias || siData.purposePortData.nameEn},
        {type: 'html-input-blur', selector: '#dlyPlcNm', content: siData.purposePortData.purposePortalias || siData.purposePortData.nameEn},
      ]
      for (const action of inputPorts) {
        await executeAction(action, 500, window);
      }

      const inputAddress = [
        { type: 'html-input-blur', selector: '#shprCstEnm', content: siData.shContact.master},
        { type: 'html-input-blur', selector: '#shprCstAddr', content: siData.shContact.address},
        { type: 'html-input-blur', selector: '#cneCstEnm', content: siData.cneContact.master},
        { type: 'html-input-blur', selector: '#cneCstAddr', content: siData.cneContact.address},
        { type: 'html-input-blur', selector: '#ntifCstEnm', content: siData.ntifContact.master},
        { type: 'html-input-blur', selector: '#ntifCstAddr', content: siData.ntifContact.address},
      ]
      for (const action of inputAddress) {
        await executeAction(action, 500, window);
      }

      // input contact information if the purpose port is India
      if (siData.purposePortData?.purposePortalias?.includes('INDIA')) {
        const inputContact = [
          // shipper
          { type: 'html-input-blur', selector: '#actShprCstCtrCd', content: siData.shContact?.contact?.country_code?.toUpperCase()},
          { type: 'html-input-blur', selector: '#actShprCstCityNm', content: siData.shContact?.contact?.city},
          { type: 'html-input-blur', selector: '#actShprStateNm', content: siData.shContact?.contact?.state_province},
          { type: 'html-input-blur', selector: '#actShprPostNo', content: siData.shContact?.contact?.postalCode},
          { type: 'html-input-blur', selector: '#actShprCstTelNo', content: siData.shContact?.contact?.tel},
          { type: 'html-input-blur', selector: '#actShprCstEmlAddr', content: siData.shContact?.contact?.email},
          // consignee
          { type: 'html-input-blur', selector: '#cneCstCtrCd', content: siData.cneContact?.contact?.country_code?.toUpperCase()},
          { type: 'html-input-blur', selector: '#cneCstCityNm', content: siData.cneContact?.contact?.city},
          { type: 'html-search-input', selector: '#cneCstStateCd', text: siData.cneContact?.contact?.state_province},
          { type: 'html-input-blur', selector: '#cneCstPostNo', content: siData.cneContact?.contact?.postalCode},
          { type: 'html-input-blur', selector: '#cneCstTelNo', content: siData.cneContact?.contact?.tel},
          { type: 'html-input-blur', selector: '#cneCstEmlAddr', content: siData.cneContact?.contact?.email},
          //notify
          { type: 'html-input-blur', selector: '#ntifCstCtrCd', content: siData.ntifContact?.contact?.country_code?.toUpperCase()},
          { type: 'html-input-blur', selector: '#ntifCstCityNm', content: siData.ntifContact?.contact?.city},
          { type: 'html-search-input', selector: '#ntifCstStateCd', text: siData.ntifContact?.contact?.state_province},
          { type: 'html-input-blur', selector: '#ntifCstPostNo', content: siData.ntifContact?.contact?.postalCode},
          { type: 'html-input-blur', selector: '#ntifCstTelNo', content: siData.ntifContact?.contact?.tel},
          { type: 'html-input-blur', selector: '#ntifCstEmlAddr', content: siData.ntifContact?.contact?.email},
        ]
        for (const action of inputContact) {
          await executeAction(action, 500, window);
        }
        const inputIndia = [
          { type: 'html-input', selector: '#iecNo', content: siData.cneContact?.contact?.cin},
          { type: 'html-input', selector: '#ntifPanNo', content: siData.cneContact?.contact?.panNo},
          { type: 'html-input', selector: '#panNo', content: siData.cneContact?.contact?.panNo},
          { type: 'html-input', selector: '#invValCurCd', content: siData.currency},
          { type: 'html-input', selector: '#invValExp', content: siData.value},
        ]
        for (const action of inputIndia) {
          await executeAction(action, 500, window);
        }
      }
      //tax
      await executeAction({ type: 'html-input-blur', selector: '#cneIdCatCd', content: "081"}, 500, window);
      await executeAction({ type: 'html-input-blur', selector: '#cneIdNo', content: siData.tax}, 500, window);

      // input cargo information
      const inputCargo = [
        { type: 'html-input-blur', selector: '#cgoCont', content: siData.productName},
        { type: 'html-input-blur', selector: '#grsWt', content: siData.cargo.weight},
        { type: 'html-input-blur', selector: '#pkgQty', content: siData.cargo.amount},
        { type: 'html-search-input', selector: '#pkgCd', text: siData.cargo.unit},
        { type: 'html-input-blur', selector: '#grsCbm', content: siData.cargo.volume},
        { type: 'html-input-blur', selector: '#podHsCd', content: siData.cargo.hscode, blur: true},
      ];
      for (const action of inputCargo) {
        await executeAction(action, 500, window);
      }

      const pkgCdValue = await executeAction({ type: 'get-text-value-in-select-option', selector: '#pkgCd', text: siData.cargo.unit}, 500, window);

      // input containers
      await executeAction({ type: 'html-input-blur', selector: `#dscr_0`, content: ''}, 500, window);
      for (let i = 0; i < siData.containers.length; i++) {
        if (i > 0) {
          await executeAction({ type: 'html-click-3', selector: 'button.tbl_icon.plus', index: siData.purposePortData?.purposePortalias?.includes('INDIA') ? 2 : 1}, 500, window);
        }
        await executeAction({ type: 'html-input-blur', selector: `#cntrNo_${i}`, content: siData.containers[i].boxNub, blur: true}, 1000, window);
        if (siData.containers[i].cType === 5 || siData.containers[i].cType === 6) {
          const selectRFInfo = [
            { type: 'html-click', selector: `#e-alert-set2-btn1`},
            { type: 'html-click', selector: `#rfSelect_0`},
            { type: 'html-click', selector: `.button.lg.blue.font_16`},
          ]
          for (const action of selectRFInfo) {
            await executeAction(action, 1000, window);
          }
          const inputContainer = [
            { type: 'html-input-blur', selector: `input[name="sealNo_${i}_0"]`, content: siData.containers[i].sealNUb},
            { type: 'html-input-blur', selector: `#wt_${i}`, content: parseFloat(siData.containers[i].weight).toString()},
            { type: 'html-input-blur', selector: `#cntrPkgQty_${i}`, content: parseFloat(siData.containers[i].amount).toString()},
          ]
          for (const action of inputContainer) {
            await executeAction(action, 500, window);
          }
        }
      }
      // click Auto Say button
      await executeAction({ type: 'html-click-2', selector: 'a.button.sm.ml2', text: 'Auto Say'}, 500, window);

      // Mark & No
      await executeAction({ type: 'html-search-input', selector: '.wid150.ml10', text: siData.purposePortData.purposePortalias || siData.purposePortData.nameEn}, 500, window);

      // process siData.goods
      const textDes = getCTypeCount(siData.containers, parseFloat(siData.cargo.amount).toLocaleString('en-US'), pkgCdValue.innerText);
      const textAgent = await executeAction({ type: 'get-text', selector: 'p[data-v-4fbed51a]'}, 500, window);
      await executeAction({ type: 'html-click', selector: 'button.layer_close'}, 500, window);
      siData.name = (textDes + '\n\n' + siData.name + '\n\n' + textAgent.innerText)
        .split('\n')
        .filter((line, index, arr) => arr.indexOf(line) === index || line.trim() === '')
        .reduce((acc, line) => {
          if (line.trim() === '' && acc[acc.length - 1] === '') {
            return acc;
          }
          acc.push(line.trim());
          return acc;
        }, [])
        .join('\n')
        .replace(/\n{2,}/g, '\n\n')
        .replace(/\n+$/, '');
      siData.goods = formatGoods(siData.shantou.split('\n'), siData.name.split('\n'));

      // B/L Body Detail
      await executeAction({ type: 'html-input-blur', selector: `#dscr_0`, content: ''}, 500, window);

      for (let i = 0; i < siData.goods.length; i++) {
        const inputActions3 = [
          { type: 'html-input-blur', selector: `#mrk_${i}`, content: siData.goods[i].shantou},
          { type: 'html-input-blur', selector: `#dscr_${i}`, content: siData.goods[i].name},
        ];
        if (i > 0 ) {
          await executeAction({ type: 'html-click-3', selector: 'button.tbl_icon.plus', index: siData.purposePortData?.purposePortalias?.includes('INDIA') ? 4 : 3}, 500, window);
        }
        for (const action of inputActions3) {
          await executeAction(action, 500, window);
        }
      }

      // save
      // await executeAction({ type: 'html-click-2', selector: '.button.blue.lg.ml5', text: 'Save'}, 500, window);
      // await executeAction({ type: 'html-click', selector: '#e-alert-set2-btn1'}, 500, window);
      // await executeAction({ type: 'html-click', selector: '#e-alert-set1-btn1'}, 500, window);
      // await executeAction({ type: 'html-click', selector: '#e-alert-set1-btn1'}, 500, window);

      await changeStatus({
        blNo: siData.blNo,
        tdstatus: 1
      });

      await showToast(window, 'SI data has been input successfully!', 'success');
      await delay(2000);
      window.close();
    }
  } catch (error) {
    await showToast(window, 'Error while inputting SI data: ' + '${error.message}', 'error');
    console.error('inputSIData error:', error);
  }
}

module.exports = {
    inputSIData,
    inputSIDatas
}
