const { executeAction } = require('./utils');
const XLSX = require('xlsx');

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
      const url ='https://www.dadaex.cn/api/seaOrder/getKmtcOrder';
      const response = await fetch(`${url}?blNo=${blNo}`);
      const data = await response.json();
      if (data.status === 1 && data.data.length > 0) {
        const order = data.data[0].sea_order;
        let siData = {};
        for (let i = 0; i < order.sea_order_contacts.length; i++) {
          const contact = order.sea_order_contacts[i];
          const [masterMain, masterExtra] = (contact.master || '').split('\n');
          siData[`${contact.type === false ? 'sh' : contact.type === true ? 'cne' : 'ntif'}Master`] = masterMain;
          const trimmedAddress = contact.address?.replace(/\n+$/, '');
          siData[`${contact.type === false ? 'sh' : contact.type === true ? 'cne' : 'ntif'}Address`] = masterExtra ? `${masterExtra}\n${trimmedAddress}` : trimmedAddress;
        }
        // const [shMasterMain, shMasterExtra] = (order.sea_order_contacts[0].master || '').split('\n');
        // siData.shMaster = shMasterMain;
        // siData.shAddress = shMasterExtra ? `${shMasterExtra}\n${order.sea_order_contacts[0].address}` : order.sea_order_contacts[0].address;
        // const [cneMasterMain, cneMasterExtra] = (order.sea_order_contacts[1].master || '').split('\n');
        // siData.cneMaster = cneMasterMain;
        // siData.cneAddress = cneMasterExtra ? `${cneMasterExtra}\n${order.sea_order_contacts[1].address}` : order.sea_order_contacts[1].address;
        // const [ntifMasterMain, ntifMasterExtra] = (order.sea_order_contacts[2].master || '').split('\n');
        // siData.ntifMaster = ntifMasterMain;
        // siData.ntifAddress = ntifMasterExtra ? `${ntifMasterExtra}\n${order.sea_order_contacts[2].address}` : order.sea_order_contacts[2].address;
        siData.cargo = {
          weight: order.goods.reduce((sum, good) => sum + parseFloat(good.weight || 0), 0).toString(),
          amount: order.goods.reduce((sum, good) => sum + parseFloat(good.amount || 0), 0).toString(),
          volume: order.goods.reduce((sum, good) => sum + parseFloat(good.volume || 0), 0).toString(),
          hscode: order.goods[0].hscode?.slice(0, 6),
        }
        siData.goods = order.goods;
        siData.containers = order.containner_vgms;
        siData.startPortalias = order.startPortalias || '';
        siData.purposePortalias = order.purposePortalias || '';
        siData.uploadPortalias = order.uploadPortalias || '';
        return siData;
      }
    } catch (error) {
      console.error('Error getting SI data:', error);
      return null;
    }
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
      // console.log('SI data:', siData);
  
      // input Cargo Information
      const inputActions1 = [
        { type: 'html-click-2', selector: 'a', text: blNo.slice(4)},
        { type: 'html-click', selector: 'input#agreea1'},
        { type: 'html-click-2', selector: 'a.button.blue.lg', text: 'Confirm'},
        { type: 'html-compare', selector: 'porPlcNm', content: siData.startPortalias, field: 'Place of Receipt'},
        { type: 'html-compare', selector: 'polPortNm', content: siData.startPortalias, field: 'Port of Loading'},
        { type: 'html-compare', selector: 'podPortNm', content: siData.purposePortalias, field: 'Port of Discharge'},
        { type: 'html-compare', selector: 'dlyPlcNm', content: siData.purposePortalias, field: 'Place of Delivery'},
        { type: 'html-input', selector: '#shprCstEnm', content: siData.shMaster},
        { type: 'html-input', selector: '#shprCstAddr', content: siData.shAddress},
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
      for (let i = 0; i < siData.containers.length; i++) {
        const inputActions2 = [
          { type: 'html-input', selector: `#cntrNo_${i}`, content: siData.containers[i].boxNub},
          { type: 'click', x: 0, y: 0},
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
      // B/L Body Detail
      for (let i = 0; i < siData.goods.length; i++) {
        const inputActions3 = [
          { type: 'html-input', selector: `#mrk_${i}`, content: siData.goods[i].shantou},
          // { type: 'html-click', selector: `#dscr_${i}`},
          { type: 'html-input-append', selector: `#dscr_${i}`, content: siData.goods[i].name},
        ];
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
