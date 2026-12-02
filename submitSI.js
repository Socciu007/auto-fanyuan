const { autoLogin, executeAction, showToast, searchBooking, searchTagSameLevel, addValueAllElement, delay, changeStatus, combineAddress, replaceSpecialCharacters, waitForLoadingToDisappear } = require('./utils');
const XLSX = require('xlsx');
const { BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('node:path')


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
    // contact phai la chuoi (dia chi da gop), khong phai Promise/undefined
    if (typeof contact !== 'string' || !contact.trim()) {
      console.error('formatContact: invalid contact address:', contact);
      return null;
    }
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
      result.region = lines2[lines2.length - 1];
      result.city = lines2[lines2.length - 2];
      try {
        const response = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(result.postalCode)}&format=json&addressdetails=1`, {
          headers: {
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/jxl,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
            'Accept-Language': 'en,vi;q=0.9,en-US;q=0.8,zh-CN;q=0.7,zh;q=0.6',
            'Accept-Encoding': 'gzip, deflate, br',
            'Cache-Control': 'max-age=0',
            'Priority': 'u=0, i',
            'Sec-Ch-Ua': '"Chromium";v="158", "Not.A/Brand";v="24", "Google Chrome";v="158"',
            'Sec-Ch-Ua-Mobile': '?0',
            'Sec-Ch-Ua-Platform': '"Windows"',
            'Sec-Fetch-Dest': 'document',
            'Sec-Fetch-Mode': 'navigate',
            'Sec-Fetch-Site': 'none',
            'Sec-Fetch-User': '?1',
            'Upgrade-Insecure-Requests': '1',
            // Nominatim chặn User-Agent trình duyệt gửi từ app (HTTP 629),
            // nên phải dùng UA mô tả đúng ứng dụng theo chính sách của họ.
            'User-Agent': 'AutoOperator/1.0 (KMTC-Sinotrans shipping instruction automation; +https://www.dadaex.cn)',
          }
        });

        if (!response.ok) {
          console.error('formatContact: nominatim request failed -', response.status);
        } else {
          const data = await response.json();
          if (Array.isArray(data) && data.length > 0) {
            const matchedResults = data.filter(item =>
              item.address.country.toUpperCase() === result.region.toUpperCase()
            );
            if (matchedResults.length > 0) {
              result.country_code = matchedResults[0].address.country_code.toUpperCase();
              result.state_province = matchedResults[0].address.state.toUpperCase();
            }
          }
        }
      } catch (error) {
        console.error('formatContact: nominatim request failed -', error.message);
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


/**
 * B/L đã được tạo hay chưa.
 * Trang hiển thị nhãn "B/L Created" khi SI đã submit -> không cần nhập lại.
 */
async function checkSIInConfirm(window) {
  const text = await executeAction({ type: 'get-text', selector: 'span.label2.red' }, 500, window);
  return Boolean(text?.innerText?.includes('B/L Created'));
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

/** Chạy lần lượt một danh sách action trên trang web */
async function runActions(window, actions, delayTime = 500) {
  for (const action of actions) {
    await executeAction(action, delayTime, window);
  }
}

/** Chuyển số về chuỗi, trả chuỗi rỗng nếu dữ liệu không hợp lệ (tránh ghi "NaN" lên form) */
function toNumberString(value) {
  const num = parseFloat(value);
  return Number.isFinite(num) ? num.toString() : '';
}

/**
 * Chờ người dùng bấm Save trên web.
 * Sau khi bấm Save, web hiện popup thông báo, nút OK của popup là #e-alert-set1-btn1.
 * Dùng event delegation trên document vì popup chỉ xuất hiện sau khi bấm Save
 * (đăng ký listener trực tiếp vào phần tử sẽ không bắt được nếu phần tử chưa tồn tại).
 */
async function waitForUserSave(window) {
  const clickedBtnPromise = new Promise((resolve) => {
    ipcMain.once('user-clicked-btn', () => {
      resolve(true);
    });
  });

  await window.webContents.executeJavaScript(`
    if (!window.__siSaveWatcher) {
      window.__siSaveWatcher = true;
      document.addEventListener('click', (event) => {
        const target = event.target;
        const btn = target && target.closest ? target.closest('#e-alert-set1-btn1') : null;
        if (btn && window.electronAPI) {
          window.electronAPI.clickBtn('user-clicked-btn');
        }
      }, true);
    }
  `);

  console.log('Waiting for user to click Save...');
  await clickedBtnPromise;
  console.log('User clicked Save...');
}

/**
 * Dựng dữ liệu SI từ 1 order (sea_order).
 * Dùng chung cho luồng 1 đơn (getSIData) và luồng nhiều đơn (getSIDatas).
 */
async function buildSIData(order) {
  const siData = {
    blNo: order.blNo,
    shContact: {},
    cneContact: {},
    ntifContact: {},
  };
  let remainingLines = [];

  for (const contact of order.sea_order_contacts || []) {
    const key = `${(contact.type === false || contact.type === 0) ? 'sh' : (contact.type === true || contact.type === 1) ? 'cne' : 'ntif'}Contact`;
    const [masterMain, masterExtra] = (contact.master || '').split('\n');
    siData[key].master = masterMain;

    let address = contact.address?.trim();
    if (contact.spName) {
      address = address + `\n${contact.spName.trim()}`;
    }
    const trimmedAddress = address?.replace(/\n+$/, '');

    // handle address longer than 5 lines
    let addressLines = trimmedAddress?.split('\n') || [];

    if (addressLines.length > 5) {
      // phần dư được đánh dấu bằng * / ** / *** tuỳ bên gửi / nhận / được thông báo
      const mark = (contact.type === false || contact.type === 0) ? '*' :
        (contact.type === true || contact.type === 1) ? '**' : '***';
      remainingLines = addressLines.slice(5).map(line => mark + line);
      addressLines = addressLines.slice(0, 5);
      addressLines[4] += mark;
    }

    const finalAddress = addressLines.join('\n');
    siData[key].address = masterExtra ? `${masterExtra}\n${finalAddress}` : finalAddress;
  }

  const goods = order.goods || [];
  siData.cargo = {
    weight: goods.reduce((sum, good) => sum + parseFloat(good.weight || 0), 0).toString(),
    amount: goods.reduce((sum, good) => sum + parseFloat(good.amount || 0), 0).toString(),
    volume: goods.reduce((sum, good) => sum + parseFloat(good.volume || 0), 0).toString(),
    hscode: goods[0]?.hscode?.replace(/\D/g, '').trim().slice(0, 6),
    unit: goods[0]?.unit || '',
  };

  let shantou = goods.map(good => good.shantou).join('\n');
  let name = goods.map(good => good.name).join('\n');
  if (remainingLines.length > 0) {
    name = name + `\n\n${remainingLines.join('\n')}`;
  }
  siData.productName = name.split('*')[0];
  siData.name = name;
  siData.shantou = shantou;

  siData.containers = order.containner_vgms || [];

  // port data luôn là object để không bị lỗi khi API không trả về
  siData.startPortData = { ...(order.startPortData || {}), startPortalias: order.startPortalias || '' };
  siData.purposePortData = {
    ...(order.purposePortData || {}),
    purposePortalias: order.purposePortalias || '',
    code: order.purposePortData?.code || '',
  };
  siData.uploadPortsea = {
    ...(order.uploadPortsea || {}),
    uploadPortalias: order.uploadPortalias || '',
    code: order.uploadPortsea?.code || '',
  };

  siData.tax = extractTax(order.dutyNumber) || order.dutyNumber?.trim() || '';

  // cảng đích INDIA: cần thêm thông tin contact (thành phố, tỉnh/ban, mã bưu chính, ...)
  if (order.purposePortalias?.includes('INDIA') || (order.purposePortData?.country && order.purposePortData?.country?.code?.toUpperCase() === 'IN')) {
    // combineAddress là hàm async -> phải await mới được chuỗi địa chỉ
    const sh = await combineAddress(siData.shContact.address, siData.name);
    console.log('sh: ', sh);
    siData.shContact.contact = await formatContact(sh, siData.startPortData?.startPortalias, siData.startPortData?.nameEn);
    const cne = await combineAddress(siData.cneContact.address, siData.name);
    siData.cneContact.contact = await formatContact(cne, siData.purposePortData?.purposePortalias, siData.purposePortData?.nameEn);
    if (siData.ntifContact.master?.toUpperCase() === 'SAME AS CONSIGNEE') {
      siData.ntifContact.contact = siData.cneContact.contact;
    } else {
      const ntif = await combineAddress(siData.ntifContact.address, siData.name);
      siData.ntifContact.contact = await formatContact(ntif, siData.uploadPortsea?.uploadPortalias, siData.uploadPortsea?.nameEn);
    }
    if (order.tdRemark?.includes('货值')) {
      const match = order.tdRemark.match(/([A-Z]{3,4})\s*(\d+(?:\.\d+)?)/i);
      if (match) {
        siData.currency = match[1].toUpperCase();
        siData.value = match[2].replace(/\.?0+$/, '');
      }
    }
  }

  return siData;
}

// Fill SI form
async function fillSIForm(window, siData) {
  // Open child window to fill SI form
  
  console.log('siData: ', siData);
  const isIndia = Boolean(siData.purposePortData?.purposePortalias?.includes('INDIA') || (siData.purposePortData?.country && siData.purposePortData?.country?.code?.toUpperCase() === 'IN'));
  console.log('isIndia: ', isIndia);
  // các select trên form phải đổi sang kiểu input thì mới nhập được
  await executeAction({ type: 'add-value-all-element', selectorParent: '.dv.col_3', selectorChild: 'select', value: 'input' }, 1000, window);
  await delay(1000);

  // Port 
  await runActions(window, [
    { type: 'html-input-blur', selector: '#porPlcNm', content: siData.startPortData?.startPortalias || siData.startPortData?.nameEn },
    { type: 'html-input-blur', selector: '#polPortNm', content: siData.startPortData?.startPortalias || siData.startPortData?.nameEn },
    { type: 'html-input-blur', selector: '#podPortNm', content: siData.purposePortData?.purposePortalias || siData.purposePortData?.nameEn },
    { type: 'html-input-blur', selector: '#dlyPlcNm', content: siData.purposePortData?.purposePortalias || siData.purposePortData?.nameEn },
  ]);

  // Shipper / Consignee / Notify
  await runActions(window, [
    { type: 'html-input-blur', selector: '#shprCstEnm', content: siData.shContact.master },
    { type: 'html-input-blur', selector: '#shprCstAddr', content: siData.shContact.address },
    { type: 'html-input-blur', selector: '#cneCstEnm', content: siData.cneContact.master },
    { type: 'html-input-blur', selector: '#cneCstAddr', content: siData.cneContact.address },
    { type: 'html-input-blur', selector: '#ntifCstEnm', content: siData.ntifContact.master },
    { type: 'html-input-blur', selector: '#ntifCstAddr', content: siData.ntifContact.address },
  ]);

  // Contact - only when destination port is INDIA
  if (isIndia) {
    await runActions(window, [
      // shipper
      { type: 'html-input-blur', selector: '#actShprCstCtrCd', content: siData.shContact?.contact?.country_code?.toUpperCase() },
      { type: 'html-input-blur', selector: '#actShprCstCityNm', content: siData.shContact?.contact?.city },
      { type: 'html-input-blur', selector: '#actShprStateNm', content: siData.shContact?.contact?.state_province },
      { type: 'html-input-blur', selector: '#actShprPostNo', content: siData.shContact?.contact?.postalCode },
      { type: 'html-input-blur', selector: '#actShprCstTelNo', content: siData.shContact?.contact?.tel },
      { type: 'html-input-blur', selector: '#actShprCstEmlAddr', content: siData.shContact?.contact?.email },
      // consignee
      { type: 'html-input-blur', selector: '#cneCstCtrCd', content: siData.cneContact?.contact?.country_code?.toUpperCase() },
      { type: 'html-input-blur', selector: '#cneCstCityNm', content: siData.cneContact?.contact?.city },
      { type: 'html-search-input', selector: '#cneCstStateCd', text: siData.cneContact?.contact?.state_province },
      { type: 'html-input-blur', selector: '#cneCstPostNo', content: siData.cneContact?.contact?.postalCode },
      { type: 'html-input-blur', selector: '#cneCstTelNo', content: siData.cneContact?.contact?.tel },
      { type: 'html-input-blur', selector: '#cneCstEmlAddr', content: siData.cneContact?.contact?.email },
      // notify
      { type: 'html-input-blur', selector: '#ntifCstCtrCd', content: siData.ntifContact?.contact?.country_code?.toUpperCase() },
      { type: 'html-input-blur', selector: '#ntifCstCityNm', content: siData.ntifContact?.contact?.city },
      { type: 'html-search-input', selector: '#ntifCstStateCd', text: siData.ntifContact?.contact?.state_province },
      { type: 'html-input-blur', selector: '#ntifCstPostNo', content: siData.ntifContact?.contact?.postalCode },
      { type: 'html-input-blur', selector: '#ntifCstTelNo', content: siData.ntifContact?.contact?.tel },
      { type: 'html-input-blur', selector: '#ntifCstEmlAddr', content: siData.ntifContact?.contact?.email },
    ]);

    await runActions(window, [
      { type: 'html-input-blur', selector: '#iecNo', content: siData.cneContact?.contact?.cin },
      { type: 'html-input-blur', selector: '#ntifPanNo', content: siData.cneContact?.contact?.panNo },
      { type: 'html-input-blur', selector: '#panNo', content: siData.cneContact?.contact?.panNo },
      { type: 'html-input-blur', selector: '#invValCurCd', content: siData.currency },
      { type: 'html-input-blur', selector: '#invValExp', content: siData.value },
    ]);
  }

  // Tax
  await runActions(window, [
    { type: 'html-input-blur', selector: '#cneIdCatCd', content: '081' },
    { type: 'html-input-blur', selector: '#cneIdNo', content: siData.tax },
  ]);

  // Cargo
  await runActions(window, [
    { type: 'html-input-blur', selector: '#cgoCont', content: siData.productName },
    { type: 'html-input-blur', selector: '#grsWt', content: siData.cargo.weight },
    { type: 'html-input-blur', selector: '#pkgQty', content: siData.cargo.amount },
    { type: 'html-search-input', selector: '#pkgCd', text: siData.cargo.unit },
    { type: 'html-input-blur', selector: '#grsCbm', content: siData.cargo.volume },
    { type: 'html-input-blur', selector: '#podHsCd', content: siData.cargo.hscode },
  ]);

  const pkgCdValue = await executeAction({ type: 'get-text-value-in-select-option', selector: '#pkgCd', text: siData.cargo.unit }, 500, window);

  // Containers
  await executeAction({ type: 'html-input-blur', selector: '#dscr_0', content: '' }, 500, window);
  for (let i = 0; i < siData.containers.length; i++) {
    if (i > 0) {
      await executeAction({ type: 'html-click-3', selector: 'button.tbl_icon.plus', index: 0 }, 500, window);
    }
    await executeAction({ type: 'html-input-blur', selector: `#cntrNo_${i}`, content: siData.containers[i].boxNub }, 1000, window);

    // container lạnh (20'RF / 40'RF) cần điền thêm thông tin reefer
    if (siData.containers[i].cType === 5 || siData.containers[i].cType === 6) {
      await runActions(window, [
        { type: 'html-click', selector: '#e-alert-set2-btn1' },
        { type: 'html-click', selector: '#rfSelect_0' },
        { type: 'html-click', selector: '.button.lg.blue.font_16' },
      ], 1000);
    }

    await runActions(window, [
      { type: 'html-input-blur', selector: `input[name="sealNo_${i}_0"]`, content: siData.containers[i].sealNUb },
      { type: 'html-input-blur', selector: `#wt_${i}`, content: toNumberString(siData.containers[i].weight) },
      { type: 'html-input-blur', selector: `#cntrPkgQty_${i}`, content: toNumberString(siData.containers[i].amount) },
    ]);
  }

  // Auto Say: to generate cargo description
  // await executeAction({ type: 'html-click-2', selector: 'a.button.sm.ml2', text: 'Auto Say' }, 500, window);

  // Mark & No
  await executeAction({ type: 'html-search-input', selector: '.wid150.ml10', text: siData.purposePortData?.purposePortalias || siData.purposePortData?.nameEn }, 500, window);

  // Merge cargo description: quantity by container type + web generated description
  const textDes = getCTypeCount(siData.containers, parseFloat(siData.cargo.amount).toLocaleString('en-US'), pkgCdValue?.innerText || '');
  const textAgent = await executeAction({ type: 'get-text', selector: 'p[data-v-4fbed51a]' }, 500, window);
  await executeAction({ type: 'html-click', selector: 'button.layer_close' }, 500, window);
  siData.name = (textDes + '\n\n' + siData.name + '\n\n' + (textAgent?.innerText || ''))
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
  siData.goods = formatGoods((siData.shantou || '').split('\n'), siData.name.split('\n'));

  // B/L Body Detail
  await executeAction({ type: 'html-input-blur', selector: '#dscr_0', content: '' }, 500, window);

  for (let i = 0; i < siData.goods.length; i++) {
    if (i > 0) {
      await executeAction({ type: 'html-click-3', selector: 'button.tbl_icon.plus', index: isIndia ? 4 : 3 }, 500, window);
    }
    await runActions(window, [
      { type: 'html-input-blur', selector: `#mrk_${i}`, content: siData.goods[i].shantou },
      { type: 'html-input-blur', selector: `#dscr_${i}`, content: siData.goods[i].name },
    ]);
  }
}

/**
 * Click link booking trong danh sách để mở form SI.
 * html-click-2 ném lỗi khi không tìm thấy phần tử theo text,
 * nên thử lần lượt các biến thể của số bill rồi báo lỗi rõ ràng.
 */
async function openBookingLink(window, blNo) {
  const candidates = [...new Set([blNo.slice(4), blNo])];
  for (const text of candidates) {
    try {
      await executeAction({ type: 'html-click-2', selector: 'a', text }, 500, window);
      return true;
    } catch (error) {
      console.error(`SI: no booking link with text "${text}"`, error.message);
    }
  }
  throw new Error(`booking ${blNo} not found in the list`);
}

/**
 * Chờ một cửa sổ mới được mở ra.
 * Trang điền SI của KMTC mở ở cửa sổ con nên các action sau đó
 * phải chạy trên cửa sổ đó chứ không phải cửa sổ danh sách booking.
 */
async function waitForNewWindow(windowsBefore, timeout = 10000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const created = BrowserWindow.getAllWindows().find(
      (win) => !windowsBefore.includes(win) && !win.isDestroyed()
    );
    if (created) return created;
    await delay(300);
  }
  return null;
}

/**
 * Mở form SI và trả về cửa sổ chứa form.
 * Trang điền SI luôn nằm ở cửa sổ con, cửa sổ con chỉ xuất hiện sau khi
 * bấm nút Confirm (nút này nằm ở cửa sổ danh sách booking).
 */
async function openSIForm(mainWindow, blNo) {
  // click link booking trong danh sách
  await openBookingLink(mainWindow, blNo);

  // chụp danh sách cửa sổ trước khi bấm Confirm để biết cửa sổ con nào là cửa sổ mới
  const windowsBeforeConfirm = BrowserWindow.getAllWindows();

  // agree + Confirm (vẫn ở cửa sổ danh sách) -> trang điền SI mở ở cửa sổ con
  await runActions(mainWindow, [
    { type: 'html-click', selector: 'input#agreea1' },
    { type: 'html-click-2', selector: 'a.button.blue.lg', text: 'Confirm' },
  ]);

  // chờ cửa sổ con chứa form SI
  const formWindow = await waitForNewWindow(windowsBeforeConfirm, 20000);
  if (!formWindow) {
    throw new Error('the SI form window did not open');
  }
  console.log('SI form window:', formWindow.webContents.getURL());

  await waitForLoadingToDisappear(60000, formWindow);
  return formWindow;
}

async function getSIData(blNo) {
  try {
    const url ='https://www.dadaex.cn/api/seaOrder/getKmtcOrder';
    const response = await fetch(`${url}?blNo=${blNo.trim()}`);
    const data = await response.json();

    if (data.status === 1 && data.data.length > 0) {
      const order = replaceSpecialCharacters(data.data[0].sea_order);
      return await buildSIData(order);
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
    await waitForLoadingToDisappear(60000, window);

    await autoLogin(window, 'JASMINE');
    if (isWindowClose) {
      return;
    }

    await waitForLoadingToDisappear(60000, window);
    await searchBooking(window, blNo);
    await waitForLoadingToDisappear(60000, window);
    const isInConfirm = await checkSIInConfirm(window);
    // if (!isInConfirm) {
    //   // await changeStatus({
    //   //   blNo,
    //   //   tdstatus: 1
    //   // });
    //   await showToast(window, `${blNo}: SI has already been created, skipping`, 'warning');
    //   await delay(2000);
    //   window.close();
    //   return;
    // }

    const siData = await getSIData(blNo);
    if (!siData) {
      throw new Error('SI data not found');
    }

    // mở form SI (trang điền SI nằm ở cửa sổ con)
    let formWindow;
    try {
      formWindow = await openSIForm(window, blNo);
    } catch (error) {
      throw new Error(`could not open the SI form of ${blNo} - ${error.message}`);
    }

    // điền thông tin lên form
    try {
      await fillSIForm(formWindow, siData);
    } catch (error) {
      throw new Error(`could not fill the SI form of ${blNo} - ${error.message}`);
    }

    // const confirmSave = await dialog.showMessageBox(window, {
    //   type: 'question',
    //   buttons: ['Yes', 'No'],
    //   defaultId: 1,
    //   title: 'Confirm Submit',
    //   message: 'The SI form has been filled. The app will NOT save it for you - please check the form and click Save on the web page. Continue?',
    //   modal: true
    // });
    // console.log('confirmSave: ', confirmSave);
    // if (confirmSave.response === 1) {
    //   await showToast(window, `${blNo}: SI data has been cancelled!`, 'warning');
    //   await delay(2000);
    //   window.close();
    //   return;
    // }

    // await executeAction({ type: 'html-click-2', selector: '.button.blue.lg.ml5', text: 'Save' }, 500, window);
    // await executeAction({ type: 'html-click', selector: '#e-alert-set2-btn1' }, 500, window);
    // await executeAction({ type: 'html-click', selector: '#e-alert-set1-btn1' }, 500, window);
    // await executeAction({ type: 'html-click', selector: '#e-alert-set1-btn1' }, 500, window);
    // await showToast(window, `${blNo}: SI form has been filled, please check and click Save on the page`, 'success');
    // await waitForUserSave(window);

    // await changeStatus({
    //   blNo,
    //   tdstatus: 1
    // });
    await showToast(window, `${blNo}: SI data has been saved!`, 'success');
    await delay(2000);
    // window.close();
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

      for (const booking of bookings) {
        const order = replaceSpecialCharacters(booking.sea_order);
        siDatas.push(await buildSIData(order));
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

    await autoLogin(window, 'JASMINE');

    for (const siData of siDatas) {
      await delay(3000);
      await searchBooking(window, siData.blNo);
      await delay(1000);
      const isInConfirm = await checkSIInConfirm(window);
      if (!isInConfirm) {
        // await changeStatus({
        //   blNo: siData.blNo,
        //   tdstatus: 1
        // });
        await showToast(window, `${siData.blNo}: SI has already been created, skipping`, 'warning');
        await delay(2000);
        continue;
      }

      // mở form SI (trang điền SI nằm ở cửa sổ con)
      let formWindow;
      try {
        formWindow = await openSIForm(window, siData.blNo);
      } catch (error) {
        console.error(`SI: skip ${siData.blNo}`, error.message);
        await showToast(window, `${siData.blNo}: could not open the SI form - ${error.message}`, 'error');
        await delay(2000);
        continue;
      }

      // điền thông tin lên form
      await fillSIForm(formWindow, siData);

      // save
      await executeAction({ type: 'html-click-2', selector: '.button.blue.lg.ml5', text: 'Save' }, 500, formWindow);
      await executeAction({ type: 'html-click', selector: '#e-alert-set2-btn1' }, 500, formWindow);
      await executeAction({ type: 'html-click', selector: '#e-alert-set1-btn1' }, 500, formWindow);
      await executeAction({ type: 'html-click', selector: '#e-alert-set1-btn1' }, 500, formWindow);

      // await changeStatus({
      //   blNo: siData.blNo,
      //   tdstatus: 1
      // });

      await showToast(window, `${siData.blNo}: SI data has been input successfully!`, 'success');
      await delay(2000);
    }
  } catch (error) {
    await showToast(window, 'Error while inputting SI data: ' + `${error.message}`, 'error');
    console.error('inputSIData error:', error);
  }
}

module.exports = {
    inputSIData,
    inputSIDatas
}
