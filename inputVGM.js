const XLSX = require('xlsx');
const { executeAction } = require('./utils');

const url = "https://www.dadaex.cn/api/seaOrder/getKmtcOrder";

async function getVGMData(blNo, filePath) {
    try {
      if (!filePath) {
        const response = await fetch(`${url}?blNo=${blNo}`);
        const data = await response.json();
        // return data;
        if (data.status === 1 && data.data.length > 0) {
        const order = data.data[0].sea_order;
        const vgmData = order.containner_vgms.map(vgm => ({
          containerNo: vgm.boxNub,
          method: "SM2",
          overweight: vgm.overweight ? parseFloat(vgm.overweight).toString() : "",
          signature: vgm.signature || "MYLAN"
        }));
        return vgmData;
      }
      throw new Error('No data found');
    }
    const workbook = XLSX.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(worksheet);
      
      if (data.length > 0) {
        return data.map(row => ({
          containerNo: row['Container No.'],
          method: "SM2",
          overweight: row['Weight(Kg)'],
          signature: "MYLAN"
        }));
      }
      throw new Error('File not contain VGM data');
    } catch (error) {
      console.error('Error getting VGM data:', error);
      return null;
    }
}

async function inputVGM(window, blNo, filePath) {
    try {
      await executeAction({ type: 'html-click-2', selector: 'a.link', text: 'Input VGM'}, 1000, window);
  
      const vgmDataList = await getVGMData(blNo, filePath);
      if (!vgmDataList) {
        throw new Error('VGM data not found');
      }
  
      for (let i = 0; i < vgmDataList.length; i++) {
        const vgmData = vgmDataList[i];
        const inputActions = [
          { type: 'html-input', selector: `#cntr_${i}`, content: vgmData.containerNo, blur: true },
          { type: 'html-input', selector: `#method_${i}`, content: vgmData.method },
          { type: 'html-input', selector: `#wt_${i}`, content: vgmData.overweight },
          { type: 'html-input', selector: `#sign_${i}`, content: vgmData.signature },
        ];
  
        for (const action of inputActions) {
          await executeAction(action, 1000, window);
        }
      }
  
      await executeAction({ x: 716, y: 590 }, 1000);
      console.log('VGM input successfully!');
      //click save button
      await window.webContents.executeJavaScript(`
        alert('VGM data has been input successfully!');
      `);
      
    } catch (error) {
      await window.webContents.executeJavaScript(`
        alert('Error while inputting VGM data: ' + '${error.message}');
      `);
      console.error('inputVGM error:', error);
    }
}

module.exports = {
    inputVGM
}
