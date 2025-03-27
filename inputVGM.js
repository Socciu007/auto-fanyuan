const XLSX = require('xlsx');
const { executeAction, showToast } = require('./utils');

const url = "https://www.dadaex.cn/api/seaOrder/getKmtcOrder";

async function getVGMData(blNo, filePath) {
    try {
      if (!filePath) {
        const response = await fetch(`${url}?blNo=${blNo}`);
        const data = await response.json();
        // const data = {
        //   "status": 1,
        //   "message": "查询成功",
        //   "data": [
        //     {
        //       "id": 101310,
        //       "routeCode": "CVT",
        //       "sea_order": {
        //         "id": 104727,
        //         "ebNo": "FYEB074707-104727",
        //         "blNo": "KMTCSHAN590473",
        //         "shipName": "TS QINGDAO",
        //         "voyage": "25003S",
        //         "portVoyage": "25003S",
        //         "transportTerms": "1",
        //         "appointNub": null,
        //         "freightTerms": false,
        //         "startPortalias": "SHANGHAI,CHINA A",
        //         "purposePortalias": "SINGAPORE A",
        //         "uploadPortalias": "SINGAPORE A",
        //         "containner_vgms": [
        //           {
        //             "cType": 5,
        //             "boxNub": "BEAU2854855",
        //             "weight": "10320.000",
        //             "self": false,
        //             "signature": "MR MIAO",
        //             "overweight": "13150.000",
        //             "sealNUb": "CE844775",
        //             "amount": 16,
        //             "volume": "20.000"
        //           },
        //           {
        //             "cType": 5,
        //             "boxNub": "DFSU3098147",
        //             "weight": "10320.000",
        //             "self": false,
        //             "signature": "MR MIAO",
        //             "overweight": "13150.000",
        //             "sealNUb": "CE844776",
        //             "amount": 16,
        //             "volume": "20.000"
        //           }
        //         ],
        //       }
        //     }
        //   ]
        // }

        // return data;
        if (data.status === 1 && data.data.length > 0) {
        const order = data.data[0].sea_order;
        const vgmData = order.containner_vgms.map(vgm => ({
          containerNo: vgm.boxNub,
          method: "SM2",
          overweight: vgm.overweight ? parseFloat(vgm.overweight).toString() : "",
          signature: vgm.signature.toUpperCase() || "MYLAN"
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

async function checkVGMComplete(window) {
  const bkNo = await executeAction({ type: 'get-text-index', selector: 'div.rg-renderer a', index: 1}, 500, window);
  const blNo = await executeAction({ type: 'get-text-index', selector: 'div.rg-renderer a', index: 2}, 500, window);
  const isComplete = await executeAction({ type: 'get-text', selector: `div#docs00_tt_${bkNo.innerText}_${blNo.innerText} p.title.text_left`}, 500, window);
  return isComplete === 'Completed';
}

async function inputVGM(window, blNo, filePath) {
    try {
      // check if VGM is complete
      const isComplete = await checkVGMComplete(window);
      if (isComplete) {
        await showToast(window, 'VGM is complete', 'success');
        return;
      }
      
      await executeAction({ type: 'html-click-2', selector: 'a.link', text: 'Input VGM'}, 500, window);
  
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
          await executeAction(action, 500, window);
        }
      }
  
      await executeAction({ x: 716, y: 590 }, 500);
      console.log('VGM input successfully!');
      //click save button
      await executeAction({ type: 'html-click-2', selector: 'a.button.blue.lg', text: 'Save'}, 500, window);
      await executeAction({ type: 'html-click', selector: '#e-alert-set2-btn1'}, 500, window);
      await executeAction({ type: 'html-click', selector: '#e-alert-set1-btn1'}, 500, window);
      await showToast(window, 'VGM data has been input successfully!', 'success');
      
    } catch (error) {
      await showToast(window, 'Error while inputting VGM data: ' + '${error.message}', 'error');
      console.error('inputVGM error:', error);
    }
}

module.exports = {
    inputVGM
}
