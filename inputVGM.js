const XLSX = require('xlsx');
const { executeAction, showToast, delay, searchBooking, autoLogin, changeStatus, waitForLoadingToDisappear } = require('./utils');
const { BrowserWindow } = require('electron');
const path = require('node:path');

const url = "https://www.dadaex.cn/api/seaOrder/getKmtcOrder";

async function changeVgmStatus(blNo) {
  try {
    const response = await fetch(`${url}?blNo=${blNo}`);
    const data = await response.json();
    if (data.status === 1 && data.data.length > 0) {
      const vgmData = data.data[0].sea_order.containner_vgms;
      const vgmIds = vgmData.map(vgm => vgm.id);
      const payload = {
        soid: vgmData[0].soid,
        id: vgmIds
      }
      const response = await fetch('https://www.dadaex.cn/api/seaOrder/changeVgmStatus', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload),
      });
      const dataChange = await response.json();
      if (dataChange.status === 0) {
        throw new Error('Failed to change VGM status: ' + dataChange.message);
      }
      return true;
    }
    return false;
  } catch (error) {
    console.error('Error changing VGM status:', error);
    throw new Error('Failed to change VGM status');
  }
}


async function checkVGMComplete(window) {
  const bkNo = await executeAction({ type: 'get-text-index', selector: 'div.rg-renderer a', index: 1}, 500, window);
  const blNo = await executeAction({ type: 'get-text-index', selector: 'div.rg-renderer a', index: 2}, 500, window);
  console.log('bkNo: ', bkNo);
  console.log('blNo: ', blNo);
  const isComplete = await executeAction({ type: 'get-text', selector: `div#docs00_tt_${bkNo.innerText}_${blNo.innerText} p.title.text_left`}, 500, window);
  console.log('isComplete: ', isComplete);
  return isComplete.innerText === 'Completed';
}

async function getVGMData(blNo, filePath) {
    try {
      if (filePath) {
        const workbook = XLSX.readFile(filePath);
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const data = XLSX.utils.sheet_to_json(worksheet);
        
        if (data.length > 0) {
          return data.map(row => ({
            containerNo: row['Container No.'],
            method: "SM2",
            overweight: row['Weight(Kg)'],
            signature: "ETHAN"
          }));
        }
        throw new Error('File not contain VGM data');
      }
      const response = await fetch(`${url}?blNo=${blNo}`);
      const data = await response.json();
      if (data.status === 1 && data.data.length > 0) {
        const order = data.data[0].sea_order;
        const vgmData = order.containner_vgms.map(vgm => {
          if (vgm.boxNub && vgm.overweight && vgm.overweight !== '0.000' && vgm.refer === 0) {
            return {
              soid: order.id,
              id: vgm.id,
              containerNo: vgm.boxNub,
              method: "SM2",
              overweight: vgm.overweight ? parseFloat(vgm.overweight).toString() : "",
              signature: vgm.signature?.toUpperCase() || "ETHAN"
            }
          } else {
            return null;
          }
        });
        if (vgmData.some(vgm => vgm === null)) {
          return null;
        }
        return vgmData;
      }
      throw new Error('No data found');
    } catch (error) {
      console.error('Error getting VGM data:', error);
      return null;
    }
}

async function inputVGM(blNo, filePath) {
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
    await autoLogin(window, 'JASMINE');
    await delay(3000);
    await searchBooking(window, blNo);
    await waitForLoadingToDisappear(60000, window);

    // check if VGM is complete
    const isComplete = await checkVGMComplete(window);
    if (isComplete) {
      // await changeVgmStatus(blNo);
      // await changeStatus({
      //   blNo,
      //   vdstatus: 1
      // });
      await showToast(window, `${blNo}: VGM is complete`, 'success');
      await delay(2000);
      window.close();
      return;
    }

    const vgmData = await getVGMData(blNo, filePath);
    if (!vgmData) {
      await delay(2000);
      window.close();
      throw new Error('VGM data not found');
    }

    await executeAction({ type: 'html-click-2', selector: 'a.link', text: 'Input VGM'}, 1000, window);
    await waitForLoadingToDisappear(60000, window);

    for (let i = 0; i < vgmData.length; i++) {
      const inputActions = [
        { type: 'html-input', selector: `#cntr_${i}`, content: vgmData[i].containerNo, blur: true },
        { type: 'html-input', selector: `#method_${i}`, content: vgmData[i].method },
        { type: 'html-input', selector: `#wt_${i}`, content: vgmData[i].overweight },
        { type: 'html-input', selector: `#sign_${i}`, content: vgmData[i].signature },
      ];

      for (const action of inputActions) {
        await executeAction(action, 500, window);
      }
    }
    //click save button
    await executeAction({ type: 'html-click-2', selector: 'a.button.blue.lg', text: 'Save'}, 500, window);
    await executeAction({ type: 'html-click', selector: '#e-alert-set2-btn1'}, 500, window);
    await executeAction({ type: 'html-click', selector: '#e-alert-set1-btn1'}, 500, window);
    // change VGM status
    await showToast(window, 'VGM data has been input successfully!', 'success');
    // await changeVgmStatus(blNo);
    // await changeStatus({
    //   blNo,
    //   vdstatus: 1
    // });
    await delay(2000);
    window.close();
    return;
  } catch (error) {
    await showToast(window, 'Error while inputting VGM data: ' + '${error.message}', 'error');
    console.error('inputVGM error:', error);
  }
}

async function getVGMDatas() {
  try {
    let vgmDatas = [];
    const response = await fetch(`${url}?status=3&status=4&status=5`);
    const data = await response.json();
    if (data.status === 1 && data.data.length > 0) {
      const bookings = data.data.filter(item => {
        if (item.sea_order.userId) {
          console.log('--------------------------------');
          console.log('item: ', item.sea_order.blNo);
          const goods = item.sea_order.goods
          for (let good of goods) {
            if (good.cargoType === 2) {
              console.log('cargoType: ', good.cargoType);
              return false;
            }
          }
          const vgms = item.sea_order.containner_vgms
          // console.log('vgms: ', vgms);
          for (const vgm of vgms) {
            // console.log('boxNub: ', vgm.boxNub);
            // console.log('sealNUb: ', vgm.sealNUb);
            // console.log('overweight: ', vgm.overweight);
            if (!vgm.boxNub || !vgm.sealNUb || !vgm.overweight || vgm.overweight === '0.000' || vgm.refer === 0) {
              console.log('vgm: ', vgm);
              return false;
            }
          }
          return true;
        }
        return false;
      });
      console.log('bookings: ', bookings);
      for (let booking of bookings) {
        let data = {}
        const order = booking.sea_order;
        data.soid = order.id;
        data.blNo = order.blNo;
        data.vgmData = order.containner_vgms.map(vgm => ({
          id: vgm.id,
          containerNo: vgm.boxNub,
          method: "SM2",
          overweight: vgm.overweight ? parseFloat(vgm.overweight).toString() : "",
          signature: vgm.signature?.toUpperCase() || "ETHAN"
        }));
        vgmDatas.push(data);
      }
      return vgmDatas;
    }
    throw new Error('No data found');
  } catch (error) {
    console.error('Error getting VGM data:', error);
    return null;
  }
}

async function inputVGMs() {

  const url = "https://www.ekmtc.com/index.html#/working/progress";
  let window = new BrowserWindow({
      width: 1500,
      height: 800,
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        nodeIntegration: false,
        contextIsolation: true
      },
    });
  window.loadURL(url)

  try {
    const datas = await getVGMDatas();
    if (!datas) {
      throw new Error('VGM data not found');
    }

    if (datas.length === 0) {
      await showToast(window, 'No VGM data to input', 'success');
      await delay(2000);
      window.close();
      return;
    }

    await autoLogin(window);
    await delay(3000);
    
    for (let data of datas) {
      const vgmData = data.vgmData;
      const blNo = data.blNo;
      await searchBooking(window, blNo);
      await delay(1000);
      // check if VGM is complete
      const isComplete = await checkVGMComplete(window);
      if (isComplete) {
        await showToast(window, `${data.blNo}: VGM is complete`, 'success');
        continue;
      }
      
      await executeAction({ type: 'html-click-2', selector: 'a.link', text: 'Input VGM'}, 1000, window);

      for (let i = 0; i < vgmData.length; i++) {
        const inputActions = [
          { type: 'html-input', selector: `#cntr_${i}`, content: vgmData[i].containerNo, blur: true },
          { type: 'html-input', selector: `#method_${i}`, content: vgmData[i].method },
          { type: 'html-input', selector: `#wt_${i}`, content: vgmData[i].overweight },
          { type: 'html-input', selector: `#sign_${i}`, content: vgmData[i].signature },
        ];

        for (const action of inputActions) {
          await executeAction(action, 500, window);
        }
      }

      // save
      await executeAction({ type: 'html-click-2', selector: 'a.button.blue.lg', text: 'Save'}, 500, window);
      await executeAction({ type: 'html-click', selector: '#e-alert-set2-btn1'}, 500, window);
      await executeAction({ type: 'html-click', selector: '#e-alert-set1-btn1'}, 500, window);
      await executeAction({ type: 'html-click', selector: '.layer_close'}, 500, window);
      await showToast(window, `${data.blNo}: VGM data has been input successfully!`, 'success');
      // await changeVgmStatus(vgmData);
      // await changeStatus({
      //   blNo,
      //   vdstatus: 1
      // });
      await delay(2000);
    }
    
    window.webContents.removeAllListeners();
    window.close();
  } catch (error) {
    await showToast(window, 'Error while inputting VGM data: ' + '${error.message}', 'error');
    console.error('inputVGM error:', error);
  }
}

module.exports = {
    inputVGM,
    inputVGMs
}
