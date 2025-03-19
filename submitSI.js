const { executeAction, showToast, searchBooking, searchTagSameLevel } = require('./utils');
const XLSX = require('xlsx');

let siData = {};
let siDatas = [];
async function getSIData(blNo, filePath) {
  try {
    siData = {
      shContact: {},
      cneContact: {},
      ntifContact: {}
    };

    if (filePath) {
      const workbook = XLSX.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(worksheet);
      return data;
    }
    // const url = 'http://localhost:3001/seaOrder/getKmtcOrder';
    const url ='https://www.dadaex.cn/api/seaOrder/getKmtcOrder';
    const response = await fetch(`${url}?blNo=${blNo}`);
    const data = await response.json();
    // const data ={
    //     "status": 1,
    //     "message": "查询成功",
    //     "data": [
    //         {
    //             "id": 101310,
    //             "routeCode": "CVT",
    //             "sea_order": {
    //                 "id": 104727,
    //                 "ebNo": "FYEB074707-104727",
    //                 "blNo": "KMTCSHAN644200",
    //                 "shipName": "TS QINGDAO",
    //                 "voyage": "25003S",
    //                 "portVoyage": "25003S",
    //                 "transportTerms": "1",
    //                 "appointNub": null,
    //                 "freightTerms": false,
    //                 "startPortalias": "SHANGHAI,CHINA A",
    //                 "purposePortalias": "SINGAPORE A",
    //                 "uploadPortalias": "SINGAPORE A",
    //                 "containner_vgms": [
    //                     {
    //                         "cType": 5,
    //                         "boxNub": "DFSU1886221",
    //                         "weight": "10320.000",
    //                         "self": false,
    //                         "signature": "MR MIAO",
    //                         "overweight": "13150.000",
    //                         "sealNUb": "CE844775",
    //                         "amount": 16,
    //                         "volume": "20.000"
    //                     }
    //                 ],
    //                 "sea_order_contacts": [
    //                     {
    //                         "id": 331097,
    //                         "oid": 104727,
    //                         "cabinId": 0,
    //                         "lclid": 0,
    //                         "type": false,
    //                         "master": "SHANGHAI GOOD FORTUNE INTERNATIONAL\nLOGISTICS CO.,LTD.",
    //                         "address": "ROOM 1304-1306,BLOCK A, \nHESHENG FORTUNE SQUARE, \n839 DALIAN ROAD,SHANGHAI,CHINA\nTEL:021-61160783\n",
    //                         "firmCode": null,
    //                         "country": null,
    //                         "phone": null,
    //                         "aeo": null,
    //                         "spName": "",
    //                         "spType": null,
    //                         "spContact": null,
    //                         "qy": 0,
    //                         "createTime": "2025-01-21T03:20:11.000Z",
    //                         "updateTime": "2025-02-13T07:42:25.000Z"
    //                     },
    //                     {
    //                         "id": 331098,
    //                         "oid": 104727,
    //                         "cabinId": 0,
    //                         "lclid": 0,
    //                         "type": 2,
    //                         "master": "SAME AS CONSIGNEE\n",
    //                         "address": "\n",
    //                         "firmCode": null,
    //                         "country": null,
    //                         "phone": null,
    //                         "aeo": null,
    //                         "spName": "",
    //                         "spType": null,
    //                         "spContact": null,
    //                         "qy": 0,
    //                         "createTime": "2025-01-21T03:20:11.000Z",
    //                         "updateTime": "2025-02-13T07:42:25.000Z"
    //                     },
    //                     {
    //                         "id": 331099,
    //                         "oid": 104727,
    //                         "cabinId": 0,
    //                         "lclid": 0,
    //                         "type": true,
    //                         "master": "CONSOL LINK CO.,LTD",
    //                         "address": "1 HANDLE INTER GROUP BUILDING\nBANGNA-TRAD SOI 21 (YEAK 11) DEBARATNA ROAD,\nBANGNA NUEA,BANGNA BANGKOK \n10260 THAILAND\nTEL : 0-2393-6800 #1302 FAX : 0-2393-8485-88\nCSL'S TRADE REGISTER NO:0105549068426",
    //                         "firmCode": null,
    //                         "country": null,
    //                         "phone": null,
    //                         "aeo": null,
    //                         "spName": "",
    //                         "spType": null,
    //                         "spContact": null,
    //                         "qy": 0,
    //                         "createTime": "2025-01-21T03:20:11.000Z",
    //                         "updateTime": "2025-02-13T07:42:25.000Z"
    //                     }
    //                 ],
    //                 "goods": [
    //                     {
    //                         "id": 110548,
    //                         "oid": 104727,
    //                         "cabinId": 0,
    //                         "lclid": 0,
    //                         "shantou": "3-N-ETHYL-AMINO-PHENYL\n(BETA-SULFATOETHYL)-\nSULFONE\nBATCH NO.:20250124/\n20250204/20250205/\n20250206/20250207/\n20250213/20250214/\n20250215\nPURITY:82.24%/81.26%/\n81.15%/80.93%/81.62%/\n83.16%/82.88%/82.88%\nGROSS WT.:25.20KGS\nNET WT.:25KGS\nARCHROMA TEXTILE\nEFFECTS(THAILAND)LTD.\nLAEM CHABANG 1 UPTO 400\nabv\ndafsa\nfasdfaf\nfasdfafgrg\nhythyh\hythrtyhr\n\nythhhr",
    //                         "name": "3-N-ETHYL-AMINO-PHENYL\n(BETA-SULFATOETHYL)-SULFONE\nS.T.C 16 PALLETS=400 BAGS\nSET TEMPERATURE: 20C\nSET VENT: CLOSE\ngwergewg\nhgfh\n\nfasdfafsaf\nfsadfafa\nqewrqer\ntertet\ntyetytery\ndadas\nỷeytryr",
    //                         "description": "见备注",
    //                         "cargoType": true,
    //                         "amount": "16.000",
    //                         "unit": "PALLETS",
    //                         "weight": "10320.000",
    //                         "volume": "20.000",
    //                         "hscode": "29309090",
    //                         "dangerClass": null,
    //                         "unNub": null,
    //                         "dangerCode": null,
    //                         "dangerPoint": "0",
    //                         "packType": null,
    //                         "packDesc": null,
    //                         "packWeight": null,
    //                         "packSize": null,
    //                         "grossWeight": null,
    //                         "quarantineCode": null,
    //                         "quarantineName": null,
    //                         "sign": null,
    //                         "qy": 0,
    //                         "conid": null,
    //                         "exigencyName": null,
    //                         "exigencyPhone": null,
    //                         "exigencyEmail": null,
    //                         "exigencyFax": null,
    //                         "createTime": "2025-01-21T03:20:11.000Z",
    //                         "updateTime": "2025-02-13T07:42:25.000Z"
    //                     }
    //                 ],
    //                 "carrier": {
    //                     "id": 20,
    //                     "code": "KMTC",
    //                     "name": "高丽海运",
    //                     "nameEn": "KMTC"
    //                 },
    //                 "startPortData": {
    //                     "name": "上海",
    //                     "id": 599,
    //                     "nameEn": "SHANGHAI",
    //                     "code": "CNSHA"
    //                 },
    //                 "purposePortData": {
    //                     "name": "新加坡",
    //                     "id": 3174,
    //                     "nameEn": "SINGAPORE",
    //                     "code": "SGSIN"
    //                 },
    //                 "uploadPortsea": {
    //                     "name": "新加坡",
    //                     "id": 3174,
    //                     "nameEn": "SINGAPORE",
    //                     "code": "SGSIN"
    //                 },
    //                 "endPortPierData": {
    //                     "id": 12,
    //                     "cid": 0,
    //                     "name": "C3 LCIT",
    //                     "nameEn": "C3 LCIT",
    //                     "portId": 3174,
    //                     "status": 0,
    //                     "createTime": "2020-02-17T08:58:16.000Z",
    //                     "updateTime": "2021-07-29T03:34:52.000Z"
    //                 }
    //             }
    //         }
    //     ]
    // }
    let remainingLines = [];

    if (data.status === 1 && data.data.length > 0) {
      const order = data.data[0].sea_order;
      for (let i = 0; i < order.sea_order_contacts.length; i++) {
        const contact = order.sea_order_contacts[i];
        const [masterMain, masterExtra] = (contact.master || '').split('\n');
        siData[`${contact.type === false ? 'sh' : contact.type === true ? 'cne' : 'ntif'}Contact`].master = masterMain;
        const trimmedAddress = contact.address?.replace(/\n+$/, '');
        // siData[`${contact.type === false ? 'sh' : contact.type === true ? 'cne' : 'ntif'}Address`] = masterExtra ? `${masterExtra}\n${trimmedAddress}` : trimmedAddress;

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
        hscode: order.goods[0].hscode?.slice(0, 6),
      }
      let shantou = order.goods.map(good => good.shantou).join('\n');
      let name = order.goods.map(good => good.name).join('\n')
      if (remainingLines.length > 0) {
        name = name + `\n\n${remainingLines.join('\n')}`;
      }
      siData.name = name
      siData.shantou = shantou

      siData.containers = order.containner_vgms;
      siData.startPortData = order.startPortData || '';
      siData.startPortData.startPortalias = order.startPortalias || '';
      siData.purposePortData = order.purposePortData || '';
      siData.purposePortData.purposePortalias = order.purposePortalias || '';
      siData.uploadPortsea = order.uploadPortsea || '';
      siData.uploadPortsea.uploadPortalias = order.uploadPortalias || '';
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
      return siData;
    }
  } catch (error) {
    console.error('Error getting SI data:', error);
    return null;
  }
}

async function getSIDatas() {
  try {
    siData = {
      shContact: {},
      cneContact: {},
      ntifContact: {}
    };
    // const url = 'http://localhost:3001/seaOrder/getKmtcOrder';
    const url ='https://www.dadaex.cn/api/seaOrder/getKmtcOrder';
    const response = await fetch(`${url}?status=5`);
    const data = await response.json();
    let remainingLines = [];

    if (data.status === 1 && data.data.length > 0) {
      const orders = data.data.filter(item => {
        if (item.sea_order.userId) {
          let goods = item.sea_order.goods
          for (let good of goods) {
            if (good.cargoType !== false) {
              return false;
            }
          }
          return true;
        }
        return false;
      });

      for (let order of orders) {
        const seaOrder = order.sea_order;
        for (let i = 0; i < seaOrder.sea_order_contacts.length; i++) {
          siData.blNo = seaOrder.blNo;
          const contact = seaOrder.sea_order_contacts[i];
          const [masterMain, masterExtra] = (contact.master || '').split('\n');
          siData[`${contact.type === false ? 'sh' : contact.type === true ? 'cne' : 'ntif'}Contact`].master = masterMain;
          const trimmedAddress = contact.address?.replace(/\n+$/, '');
          // siData[`${contact.type === false ? 'sh' : contact.type === true ? 'cne' : 'ntif'}Address`] = masterExtra ? `${masterExtra}\n${trimmedAddress}` : trimmedAddress;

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
          weight: seaOrder.goods.reduce((sum, good) => sum + parseFloat(good.weight || 0), 0).toString(),
          amount: seaOrder.goods.reduce((sum, good) => sum + parseFloat(good.amount || 0), 0).toString(),
          volume: seaOrder.goods.reduce((sum, good) => sum + parseFloat(good.volume || 0), 0).toString(),
          hscode: seaOrder.goods[0].hscode?.slice(0, 6),
        }
        let shantou = seaOrder.goods.map(good => good.shantou).join('\n');
        let name = seaOrder.goods.map(good => good.name).join('\n')
        if (remainingLines.length > 0) {
          name = name + `\n\n${remainingLines.join('\n')}`;
        }
        siData.name = name
        siData.shantou = shantou

        siData.containers = seaOrder.containner_vgms;
        siData.startPortData = seaOrder.startPortData || '';
        siData.startPortData.startPortalias = seaOrder.startPortalias || '';
        siData.purposePortData = seaOrder.purposePortData || '';
        siData.purposePortData.purposePortalias = seaOrder.purposePortalias || '';
        siData.uploadPortsea = seaOrder.uploadPortsea || '';
        siData.uploadPortsea.uploadPortalias = seaOrder.uploadPortalias || '';
        if(seaOrder.purposePortalias.includes('INDIA')) {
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
          if (seaOrder.tdRemark) {
            if (seaOrder.tdRemark.includes('货值')) {
              const match = seaOrder.tdRemark.match(/([A-Z]{3,4})\s*(\d+(?:\.\d+)?)/i);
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
      tax: '',
    }
    const lines = contact.split('\n').map(line => line.trim());

    const postalCodePattern = /\b(\d{3})\s*(\d{3})[*\s]*\b/;
    const telPattern = /(?:TEL|T|PHONE|P|PH|TELEPHONE)[:\s]*([+\d\s\-()/;]+)/i;
    const faxPattern = /(?:FAX|F)[:\s]*([+\d\s\-()/;]+)/i;
    const emailPattern = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/i;
    const panNoPattern = /(?:PAN\s*(?:NO\.?|NUMBER)?)[:\s]*([A-Z]{5}\d{4}[A-Z])/i;
    const cinPattern = /(?:CIN\s*(?:NO\.?|NUMBER)?)[:\s]*([A-Z0-9]{10})/i;
    const taxPattern = /(?:GST|TAX)\s*(?:NO\.?|NUMBER)?[:\s]*([0-9A-Z]{15,})/i;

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

      // tax
      const taxMatch = line.match(taxPattern);
      if (taxMatch && !result.tax) {
        result.tax = taxMatch[1].trim().replace(/[;.,\s]+$/, '');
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

async function inputSIData(window) {
  try {
    const siDatas = await getSIDatas();
    if (!siDatas) {
      throw new Error('SI data not found');
    }
    console.log(siDatas);
    for (let siData of siDatas) {
      await searchBooking(window, siData.blNo);
      const isConfirm = await searchTagSameLevel('a', 'div.rg-renderer', 'span.label2.green', siData.blNo.slice(4), window);
      if (isConfirm) {
        await showToast(window, 'SI data has been confirmed!', 'success');
        continue;
      }
    // input Cargo Information
      const inputActions1 = [
        { type: 'html-click-2', selector: 'a', text: siData.blNo.slice(4)},
        { type: 'html-click', selector: 'input#agreea1'},
        { type: 'html-click-2', selector: 'a.button.blue.lg', text: 'Confirm'},
        // notice the difference port
        { type: 'html-compare', selector: '#porPlcNm', content: siData.startPortData.startPortalias, field: 'Place of Receipt'},
        { type: 'html-compare', selector: '#polPortNm', content: siData.startPortData.startPortalias, field: 'Port of Loading'},
        { type: 'html-compare', selector: '#podPortNm', content: siData.purposePortData.purposePortalias, field: 'Port of Discharge'},
        { type: 'html-compare', selector: '#dlyPlcNm', content: siData.purposePortData.purposePortalias, field: 'Place of Delivery'},
        // input Shipper/Consignee/Notify Information
        { type: 'html-input', selector: '#shprCstEnm', content: siData.shContact.master},
        { type: 'html-input', selector: '#shprCstAddr', content: siData.shContact.address, blur: true},
        { type: 'html-input', selector: '#cneCstEnm', content: siData.cneContact.master},
        { type: 'html-input', selector: '#cneCstAddr', content: siData.cneContact.address},
        { type: 'html-input', selector: '#ntifCstEnm', content: siData.ntifContact.master},
        { type: 'html-input', selector: '#ntifCstAddr', content: siData.ntifContact.address},
        
        // input cargo information
        { type: 'html-input', selector: '#grsWt', content: siData.cargo.weight},
        { type: 'html-input', selector: '#pkgQty', content: siData.cargo.amount},
        { type: 'html-input', selector: '#grsCbm', content: siData.cargo.volume},
        { type: 'html-input', selector: '#podHsCd', content: siData.cargo.hscode},
      ];
      for (const action of inputActions1) {
        if (action.type === 'html-compare') {
          await executeAction(action, 1000, window);
        } else {
          await executeAction(action, 500, window);
        }
      }

      if (siData.purposePortData?.purposePortalias?.includes('INDIA')) {
        const actions = [
          // shipper
          { type: 'html-input', selector: '#actShprCstCtrCd', content: siData.shContact?.contact?.country_code?.toUpperCase()},
          { type: 'html-input', selector: '#actShprCstCityNm', content: siData.shContact?.contact?.city},
          { type: 'html-input', selector: '#actShprStateNm', content: siData.shContact?.contact?.state_province},
          { type: 'html-input', selector: '#actShprPostNo', content: siData.shContact?.contact?.postalCode},
          { type: 'html-input', selector: '#actShprCstTelNo', content: siData.shContact?.contact?.tel},
          { type: 'html-input', selector: '#actShprCstFaxNo', content: siData.shContact?.contact?.fax},
          { type: 'html-input', selector: '#actShprCstEmlAddr', content: siData.shContact?.contact?.email},
          // consignee
          { type: 'html-input', selector: '#cneCstCtrCd', content: siData.cneContact?.contact?.country_code?.toUpperCase()},
          { type: 'html-input', selector: '#cneCstCityNm', content: siData.cneContact?.contact?.city},
          { type: 'html-search-input', selector: '#cneCstStateCd', text: siData.cneContact?.contact?.state_province},
          { type: 'html-input', selector: '#cneCstPostNo', content: siData.cneContact?.contact?.postalCode},
          { type: 'html-input', selector: '#cneCstTelNo', content: siData.cneContact?.contact?.tel},
          { type: 'html-input', selector: '#cneCstFaxNo', content: siData.cneContact?.contact?.fax},
          { type: 'html-input', selector: '#cneCstEmlAddr', content: siData.cneContact?.contact?.email},
          //notify
          { type: 'html-input', selector: '#ntifCstCtrCd', content: siData.ntifContact?.contact?.country_code?.toUpperCase()},
          { type: 'html-input', selector: '#ntifCstCityNm', content: siData.ntifContact?.contact?.city},
          { type: 'html-search-input', selector: '#ntifCstStateCd', text: siData.ntifContact?.contact?.state_province},
          { type: 'html-input', selector: '#ntifCstPostNo', content: siData.ntifContact?.contact?.postalCode},
          { type: 'html-input', selector: '#ntifCstTelNo', content: siData.ntifContact?.contact?.tel},
          { type: 'html-input', selector: '#ntifCstFaxNo', content: siData.ntifContact?.contact?.fax},
          { type: 'html-input', selector: '#ntifCstEmlAddr', content: siData.ntifContact?.contact?.email},
          
          // INDIA info
          { type: 'html-input', selector: '#iecNo', content: siData.cneContact?.contact?.cin},
          { type: 'html-input', selector: '#ntifPanNo', content: siData.cneContact?.contact?.panNo},
          { type: 'html-input', selector: '#panNo', content: siData.cneContact?.contact?.panNo},
          { type: 'html-input', selector: '#invValCurCd', content: siData.currency},
          { type: 'html-input', selector: '#invValExp', content: siData.value},
        ]
        for (const action of actions) {
          await executeAction(action, 500, window);
        }
      }
      //tax
      await executeAction({ type: 'html-input', selector: '#cneIdCatCd', content: "081"}, 500, window);
      if(siData.cneContact?.contact?.tax) {
        await executeAction({ type: 'html-input', selector: '#cneIdNo', content: siData.cneContact?.contact?.tax}, 500, window);
      }
      // input containers
      await executeAction({ type: 'html-input', selector: `#dscr_0`, content: ''}, 500, window);
      for (let i = 0; i < siData.containers.length; i++) {
        const inputActions2 = [
          { type: 'html-input', selector: `#cntrNo_${i}`, content: siData.containers[i].boxNub, blur: true},
          { type: 'html-click', selector: `#e-alert-set2-btn1`},
          { type: 'html-click', selector: `#rfSelect_0`},
          { type: 'html-click', selector: `.button.lg.blue.font_16`},
          { type: 'html-input', selector: `#sealNo_${i}`, content: siData.containers[i].sealNUb},
          { type: 'html-input', selector: `#wt_${i}`, content: parseFloat(siData.containers[i].weight).toString()},
          { type: 'html-input', selector: `#cntrPkgQty_${i}`, content: parseFloat(siData.containers[i].amount).toString()},
        ];
        for (const action of inputActions2) {
          await executeAction(action, 500, window);
        }
      }
      // click Auto Say button
      await executeAction({ type: 'html-click-2', selector: 'a.button.sm.ml2', text: 'Auto Say'}, 500, window);

      // click Confirm button
      await executeAction({ type: 'html-search-input', selector: '.wid150.ml10', text: siData.purposePortData.code}, 500, window);

      // process siData.goods
      const textAgent = await executeAction({ type: 'get-text', selector: 'p[data-v-4fbed51a]'}, 500, window);
      await executeAction({ type: 'html-click', selector: 'button.layer_close'}, 500, window);
      const textDes = await executeAction({ type: 'get-text-2', selector: '#dscr_0'}, 500, window);
      siData.name = (textDes + '\n\n' + siData.name + '\n\n' + textAgent)
        .split('\n')
        .filter((line, index, arr) => arr.indexOf(line) === index || line.trim() === '')
        .reduce((acc, line) => {
          if (line.trim() === '' && acc[acc.length - 1] === '') {
            return acc;
          }
          acc.push(line);
          return acc;
        }, [])
        .join('\n')
        .replace(/\n+$/, '');
      siData.goods = formatGoods(siData.shantou.split('\n'), siData.name.split('\n'));

      // B/L Body Detail
      await executeAction({ type: 'html-input', selector: `#dscr_0`, content: ''}, 500, window);

      for (let i = 0; i < siData.goods.length; i++) {
        const inputActions3 = [
          { type: 'html-input', selector: `#mrk_${i}`, content: siData.goods[i].shantou},
          { type: 'html-input', selector: `#dscr_${i}`, content: siData.goods[i].name},
        ];
        if (i > 0 ) {
          await executeAction({ type: 'html-click-3', selector: 'button.tbl_icon.plus', index: siData.purposePortData?.purposePortalias?.includes('INDIA') ? 4 : 3}, 500, window);
        }
        for (const action of inputActions3) {
          await executeAction(action, 500, window);
        }
      }
      console.log('Input SI data success');
      await showToast(window, 'SI data has been input successfully!', 'success');
    }
  } catch (error) {
    await showToast(window, 'Error while inputting SI data: ' + '${error.message}', 'error');
    console.error('inputSIData error:', error);
  }
}

module.exports = {
    inputSIData
}
