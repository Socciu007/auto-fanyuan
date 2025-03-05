const { executeAction } = require('./utils');
const XLSX = require('xlsx');

let siData = {};
async function getSIData(blNo, filePath) {
  try {
    if (filePath) {
      const workbook = XLSX.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(worksheet);
      return data;
    }
    // const url = 'http://localhost:3001/seaOrder/getKmtcOrder';
    // const url ='https://www.dadaex.cn/api/seaOrder/getKmtcOrder';
    // const response = await fetch(`${url}?blNo=${blNo}`);
    // const data = await response.json();
    const data ={
        "status": 1,
        "message": "查询成功",
        "data": [
            {
                "id": 101310,
                "routeCode": "CVT",
                "sea_order": {
                    "id": 104727,
                    "ebNo": "FYEB074707-104727",
                    "blNo": "KMTCSHAN644200",
                    "shipName": "TS QINGDAO",
                    "voyage": "25003S",
                    "portVoyage": "25003S",
                    "transportTerms": "1",
                    "appointNub": null,
                    "freightTerms": false,
                    "startPortalias": "SHANGHAI",
                    "purposePortalias": "SINGAPORE",
                    "uploadPortalias": "SINGAPORE",
                    "containner_vgms": [
                        {
                            "cType": 5,
                            "boxNub": "DFSU1886221",
                            "weight": "10320.000",
                            "self": false,
                            "signature": "MR MIAO",
                            "overweight": "13150.000",
                            "sealNUb": "CE844775",
                            "amount": 16,
                            "volume": "20.000"
                        }
                    ],
                    "sea_order_contacts": [
                        {
                            "id": 331097,
                            "oid": 104727,
                            "cabinId": 0,
                            "lclid": 0,
                            "type": false,
                            "master": "SHANGHAI GOOD FORTUNE INTERNATIONAL\nLOGISTICS CO.,LTD.",
                            "address": "ROOM 1304-1306,BLOCK A, \nHESHENG FORTUNE SQUARE, \n839 DALIAN ROAD,SHANGHAI,CHINA\nTEL:021-61160783\n",
                            "firmCode": null,
                            "country": null,
                            "phone": null,
                            "aeo": null,
                            "spName": "",
                            "spType": null,
                            "spContact": null,
                            "qy": 0,
                            "createTime": "2025-01-21T03:20:11.000Z",
                            "updateTime": "2025-02-13T07:42:25.000Z"
                        },
                        {
                            "id": 331098,
                            "oid": 104727,
                            "cabinId": 0,
                            "lclid": 0,
                            "type": 2,
                            "master": "SAME AS CONSIGNEE\n",
                            "address": "\n",
                            "firmCode": null,
                            "country": null,
                            "phone": null,
                            "aeo": null,
                            "spName": "",
                            "spType": null,
                            "spContact": null,
                            "qy": 0,
                            "createTime": "2025-01-21T03:20:11.000Z",
                            "updateTime": "2025-02-13T07:42:25.000Z"
                        },
                        {
                            "id": 331099,
                            "oid": 104727,
                            "cabinId": 0,
                            "lclid": 0,
                            "type": true,
                            "master": "CONSOL LINK CO.,LTD",
                            "address": "1 HANDLE INTER GROUP BUILDING\nBANGNA-TRAD SOI 21 (YEAK 11) DEBARATNA ROAD,\nBANGNA NUEA,BANGNA BANGKOK \n10260 THAILAND\nTEL : 0-2393-6800 #1302 FAX : 0-2393-8485-88\nCSL'S TRADE REGISTER NO:0105549068426",
                            "firmCode": null,
                            "country": null,
                            "phone": null,
                            "aeo": null,
                            "spName": "",
                            "spType": null,
                            "spContact": null,
                            "qy": 0,
                            "createTime": "2025-01-21T03:20:11.000Z",
                            "updateTime": "2025-02-13T07:42:25.000Z"
                        }
                    ],
                    "goods": [
                        {
                            "id": 110548,
                            "oid": 104727,
                            "cabinId": 0,
                            "lclid": 0,
                            "shantou": "3-N-ETHYL-AMINO-PHENYL\n(BETA-SULFATOETHYL)-\nSULFONE\nBATCH NO.:20250124/\n20250204/20250205/\n20250206/20250207/\n20250213/20250214/\n20250215\nPURITY:82.24%/81.26%/\n81.15%/80.93%/81.62%/\n83.16%/82.88%/82.88%\nGROSS WT.:25.20KGS\nNET WT.:25KGS\nARCHROMA TEXTILE\nEFFECTS(THAILAND)LTD.\nLAEM CHABANG 1 UPTO 400\nabv\ndafsa\nfasdfaf\nfasdfafgrg\nhythyh\hythrtyhr\n\nythhhr",
                            "name": "3-N-ETHYL-AMINO-PHENYL\n(BETA-SULFATOETHYL)-SULFONE\nS.T.C 16 PALLETS=400 BAGS\nSET TEMPERATURE: 20C\nSET VENT: CLOSE\ngwergewg\nhgfh\n\nfasdfafsaf\nfsadfafa\nqewrqer\ntertet\ntyetytery\ndadas\nỷeytryr",
                            "description": "见备注",
                            "cargoType": true,
                            "amount": "16.000",
                            "unit": "PALLETS",
                            "weight": "10320.000",
                            "volume": "20.000",
                            "hscode": "29309090",
                            "dangerClass": null,
                            "unNub": null,
                            "dangerCode": null,
                            "dangerPoint": "0",
                            "packType": null,
                            "packDesc": null,
                            "packWeight": null,
                            "packSize": null,
                            "grossWeight": null,
                            "quarantineCode": null,
                            "quarantineName": null,
                            "sign": null,
                            "qy": 0,
                            "conid": null,
                            "exigencyName": null,
                            "exigencyPhone": null,
                            "exigencyEmail": null,
                            "exigencyFax": null,
                            "createTime": "2025-01-21T03:20:11.000Z",
                            "updateTime": "2025-02-13T07:42:25.000Z"
                        }
                    ],
                    "carrier": {
                        "id": 20,
                        "code": "KMTC",
                        "name": "高丽海运",
                        "nameEn": "KMTC"
                    },
                    "startPortData": {
                        "name": "上海",
                        "id": 599,
                        "nameEn": "SHANGHAI",
                        "code": "CNSHA"
                    },
                    "purposePortData": {
                        "name": "新加坡",
                        "id": 3174,
                        "nameEn": "SINGAPORE",
                        "code": "SGSIN"
                    },
                    "uploadPortsea": {
                        "name": "新加坡",
                        "id": 3174,
                        "nameEn": "SINGAPORE",
                        "code": "SGSIN"
                    },
                    "endPortPierData": {
                        "id": 12,
                        "cid": 0,
                        "name": "C3 LCIT",
                        "nameEn": "C3 LCIT",
                        "portId": 3174,
                        "status": 0,
                        "createTime": "2020-02-17T08:58:16.000Z",
                        "updateTime": "2021-07-29T03:34:52.000Z"
                    }
                }
            }
        ]
    }
    let remainingLines = [];

    if (data.status === 1 && data.data.length > 0) {
      const order = data.data[0].sea_order;
      for (let i = 0; i < order.sea_order_contacts.length; i++) {
        const contact = order.sea_order_contacts[i];
        const [masterMain, masterExtra] = (contact.master || '').split('\n');
        siData[`${contact.type === false ? 'sh' : contact.type === true ? 'cne' : 'ntif'}Master`] = masterMain;
        const trimmedAddress = contact.address?.replace(/\n+$/, '');
        // siData[`${contact.type === false ? 'sh' : contact.type === true ? 'cne' : 'ntif'}Address`] = masterExtra ? `${masterExtra}\n${trimmedAddress}` : trimmedAddress;

        // handle address longer than 5 lines
        let addressLines = trimmedAddress?.split('\n') || [];
        
        if (addressLines.length > 5) {

          remainingLines = addressLines.slice(5).map(line => {
            if (contact.type === false) { // shAddress
              return '*' + line;
            } else if (contact.type === true) { // cneAddress
              const shAddress = siData['shAddress'];
              const shAddressLines = shAddress?.split('\n') || [];
              return (shAddressLines.length > 5 ? '**' : '*') + line;
            } else { // ntifAddress
              const shAddress = siData['shAddress'];
              const cneAddress = siData['cneAddress'];
              const shAddressLines = shAddress?.split('\n') || [];
              const cneAddressLines = cneAddress?.split('\n') || [];
              
              if (shAddressLines.length > 5 && cneAddressLines.length > 5) {
                return '***' + line;
              } else if (shAddressLines.length > 5 || cneAddressLines.length > 5) {
                return '**' + line;
              } else {
                return '*' + line;
              }
            }
          });

          addressLines = addressLines.slice(0, 5);
          if (contact.type === false) { // shAddress
            addressLines[4] += '*';
          } else if (contact.type === true) { // cneAddress
            const shAddress = siData['shAddress'];
            const shAddressLines = shAddress?.split('\n') || [];
            addressLines[4] += shAddressLines.length > 5 ? '**' : '*';
          } else {
            const shAddress = siData['shAddress'];
            const cneAddress = siData['cneAddress'];
            const shAddressLines = shAddress?.split('\n') || [];
            const cneAddressLines = cneAddress?.split('\n') || [];
            
            if (shAddressLines.length > 5 && cneAddressLines.length > 5) {
              addressLines[4] += '***';
            } else if (shAddressLines.length > 5 || cneAddressLines.length > 5) {
              addressLines[4] += '**';
            } else {
              addressLines[4] += '*';
            }
          }
        }

        const finalAddress = addressLines.join('\n');
        siData[`${contact.type === false ? 'sh' : contact.type === true ? 'cne' : 'ntif'}Address`] = masterExtra ? `${masterExtra}\n${finalAddress}` : finalAddress;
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

      // let goods = [];
      // if (shantou.length > name.length) {
      //   for (let i = 0; i < shantou.length; i++) {
      //     // Maximum 18 lines per shantou
      //     let currentShantou = shantou.slice(i * 18, (i + 1) * 18);
          
      //     // Maximum 16 lines for goods[0], 18 lines for other goods
      //     let nameLimit = i === 0 ? 16 : 18;
      //     let startIdx = i === 0 ? 0 : 16 + (i - 1) * 18;
      //     let currentName = name.slice(startIdx, startIdx + nameLimit);
          
      //     if (currentShantou.length > 0) {
      //       goods.push({
      //         shantou: currentShantou.join('\n'),
      //         name: currentName.join('\n'),
      //       });
      //     }
      //   }
      // } else {
      //   let totalProcessed = 0;
      //   for (let i = 0; totalProcessed < name.length; i++) {
      //     // Maximum 18 lines per shantou
      //     let currentShantou = shantou.slice(i * 18, (i + 1) * 18);
          
      //     // Maximum 16 lines for goods[0], 18 lines for other goods
      //     let nameLimit = i === 0 ? 16 : 18;
      //     let startIdx = i === 0 ? 0 : 16 + (i - 1) * 18;
      //     let currentName = name.slice(startIdx, startIdx + nameLimit);
          
      //     if (currentName.length > 0) {
      //       goods.push({
      //         shantou: currentShantou.join('\n'),
      //         name: currentName.join('\n'),
      //       });
      //     }
      //     totalProcessed += nameLimit;
      //   }
      // }
      // siData.goods = goods;
      siData.containers = order.containner_vgms;
      siData.startPortData = order.startPortData || '';
      siData.startPortData.startPortalias = order.startPortalias || '';
      siData.purposePortData = order.purposePortData || '';
      siData.purposePortData.purposePortalias = order.purposePortalias || '';
      siData.uploadPortsea = order.uploadPortsea || '';
      siData.uploadPortsea.uploadPortalias = order.uploadPortalias || '';
      return siData;
    }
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
async function inputSIData(window, blNo, filePath) {
  try {
    const siData = await getSIData(blNo, filePath);
    if (!siData) {
      throw new Error('SI data not found');
    }
    // console.log(siData.shMaster);
    // console.log(siData.shAddress);
    // console.log(siData.cneMaster);
    // console.log(siData.cneAddress);
    // console.log(siData.ntifMaster);
    // console.log(siData.ntifAddress);
    console.log('SI data:', siData);
    // return;
    // input Cargo Information
    const inputActions1 = [
      { type: 'html-click-2', selector: 'a', text: blNo.slice(4)},
      { type: 'html-click', selector: 'input#agreea1'},
      { type: 'html-click-2', selector: 'a.button.blue.lg', text: 'Confirm'},
      // { type: 'html-compare', selector: 'porPlcNm', content: siData.startPortData.startPortalias, field: 'Place of Receipt'},
      // { type: 'html-compare', selector: 'polPortNm', content: siData.startPortData.startPortalias, field: 'Port of Loading'},
      // { type: 'html-compare', selector: 'podPortNm', content: siData.purposePortData.purposePortalias, field: 'Port of Discharge'},
      // { type: 'html-compare', selector: 'dlyPlcNm', content: siData.purposePortData.purposePortalias, field: 'Place of Delivery'},
      { type: 'html-input', selector: '#shprCstEnm', content: siData.shMaster},
      { type: 'html-input', selector: '#shprCstAddr', content: siData.shAddress, blur: true},
      { type: 'html-input', selector: '#cneCstEnm', content: siData.cneMaster},
      { type: 'html-input', selector: '#cneCstAddr', content: siData.cneAddress},
      { type: 'html-input', selector: '#ntifCstEnm', content: siData.ntifMaster},
      { type: 'html-input', selector: '#ntifCstAddr', content: siData.ntifAddress},
      { type: 'html-input', selector: '#cneIdCatCd', content: "081"},
      { type: 'html-input', selector: '#grsWt', content: siData.cargo.weight},
      { type: 'html-input', selector: '#pkgQty', content: siData.cargo.amount},
      { type: 'html-input', selector: '#grsCbm', content: siData.cargo.volume},
      { type: 'html-input', selector: '#podHsCd', content: siData.cargo.hscode},
    ];
    for (const action of inputActions1) {
      await executeAction(action, 1000, window);
    }
    // input containers
    await executeAction({ type: 'html-input', selector: `#dscr_0`, content: ''}, 1000, window);
    for (let i = 0; i < siData.containers.length; i++) {
      const inputActions2 = [
        { type: 'html-input', selector: `#cntrNo_${i}`, content: siData.containers[i].boxNub, blur: true},
        { type: 'html-input', selector: `#sealNo_${i}`, content: siData.containers[i].sealNUb},
        { type: 'html-input', selector: `#wt_${i}`, content: parseFloat(siData.containers[i].weight).toString()},
        { type: 'html-input', selector: `#cntrPkgQty_${i}`, content: parseFloat(siData.containers[i].amount).toString()},
      ];
      for (const action of inputActions2) {
        await executeAction(action, 1000, window);
      }
    }
    // click Auto Say button
    await executeAction({ type: 'html-click-2', selector: 'a.button.sm.ml2', text: 'Auto Say'}, 1000, window);

    // click Confirm button
    await executeAction({ type: 'html-search-input', selector: '.wid150.ml10', text: siData.purposePortData.code}, 1000, window);

    // process siData.goods
    const textAgent = await executeAction({ type: 'get-text', selector: 'p[data-v-4fbed51a]'}, 1000, window);
    await executeAction({ type: 'html-click', selector: 'button.layer_close'}, 1000, window);
    const textDes = await executeAction({ type: 'get-text-2', selector: '#dscr_0'}, 1000, window);
    // console.log('textAgent:', textAgent);
    // console.log('textDes:', textDes);
    siData.name = textDes + '\n\n' + siData.name + '\n\n' + textAgent;
    siData.goods = formatGoods(siData.shantou.split('\n'), siData.name.split('\n'));
    console.log('siData.goods:', siData.goods);
    // B/L Body Detail
    await executeAction({ type: 'html-input', selector: `#dscr_0`, content: ''}, 1000, window);

    for (let i = 0; i < siData.goods.length; i++) {
      const inputActions3 = [
        { type: 'html-input', selector: `#mrk_${i}`, content: siData.goods[i].shantou},
        { type: 'html-input-append', selector: `#dscr_${i}`, content: siData.goods[i].name},
      ];
      if (i > 0 ) {
        await executeAction({ type: 'html-click-3', selector: 'button.tbl_icon.plus', index: 3}, 1000, window);
      }
      for (const action of inputActions3) {
        await executeAction(action, 1000, window);
      }
    }
    console.log('Input SI data success');
    await window.webContents.executeJavaScript(`
      alert('SI data has been input successfully!');
    `);
  } catch (error) {
    await window.webContents.executeJavaScript(`
      alert('Error while inputting SI data: ' + '${error.message}');
    `);
    console.error('inputSIData error:', error);
  }
}

module.exports = {
    inputSIData
}
