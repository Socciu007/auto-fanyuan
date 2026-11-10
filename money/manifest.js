const { executeAction, getCaptchacode, decodeCaptcha, delay, splitShipCode } = require('../utils');
const dotenv = require('dotenv');
const { BrowserWindow, dialog } = require('electron');
const path = require('path');
const axios = require('axios');
const { getOrderInfo } = require('./services');
const countryMap = require('../mockdata/country.json');
const { containerTypeMap, shipNameMap } = require('./constants');
const { buildCimcManifestData } = require('./cimcData');
const {
  fillBookingHeader,
  selectVoyage,
  selectPorts,
  fillParties,
  fillGoods,
  fillContainers,
} = require('./cimcForm');
const { buildSinotransManifestData } = require('./sinotransData');
const sinotransForm = require('./sinotransForm');

/**
 * Load file .env.
 * dotenv.config() mac dinh chi tim trong process.cwd() - khi build ban "npm run make"
 * thu muc lam viec khong con la thu muc app nen file .env khong duoc load,
 * dang nhap CIMC se dung ngay do. Phai tu tim file theo duong dan cua app.
 */
function loadEnv() {
  const candidates = [
    path.join(__dirname, '..', '.env'), // thu muc app (app hoac app.asar) - dung khi chay app va khi da build
    process.resourcesPath ? path.join(process.resourcesPath, '.env') : null,
    path.join(process.cwd(), '.env'),
  ].filter(Boolean);

  for (const file of candidates) {
    const result = dotenv.config({ path: file });
    if (!result.error) {
      console.log('Loaded config from', file);
      return true;
    }
  }
  console.error('Could not find the .env config file, searched:', candidates.join(' | '));
  return false;
}

loadEnv();

/**
 * Bắn callback báo đã lưu manifest về API.
 */
async function postManifestCallback({ blNo, ebData, log }) {
  try {
    const res = await axios.post('https://www.dadaex.cn/api/vn/yitong/submitManifest', {
      soid: ebData?.oid,
      sobid: ebData?.sea_order?.sea_order_bind?.id,
      blNo: blNo || ebData?.blNo,
      mainBlNo: blNo || ebData?.blNo,
    });
    console.log('res: ', res);
    log?.('Manifest saved successfully, submitManifest callback sent', 'success');
    return true;
  } catch (error) {
    console.error('Error posting submitManifest:', error);
    log?.(`Manifest saved but callback failed - ${error.message}`, 'error');
    return false;
  }
}

/**
 * Tạo hàm chạy từng bước của luồng manifest, gom lỗi để báo cáo.
 * Dùng chung cho cả 2 luồng (CIMC + Sinotrans).
 * Kết quả trả về: { ok, failures, ...kết quả riêng của bước }.
 */
function createStepRunner(report, log, prefix) {
  return async function runStep(name, fn) {
    try {
      const result = await fn();
      const ok = result === false ? false : result?.ok !== false;
      const failures = result?.failures || [];
      report.steps.push({ name, ok, failures });
      if (ok) {
        console.log(`${prefix} step ${name}: OK`);
      } else {
        console.error(`${prefix} step ${name}: FAIL`, failures);
        log?.(`${prefix}: ${name} failed - ${failures.join(', ') || 'unknown error'}`, 'error');
      }
      return result && typeof result === 'object' ? { ...result, ok, failures } : { ok, failures };
    } catch (error) {
      console.error(`${prefix} step ${name}: ERROR`, error);
      report.steps.push({ name, ok: false, failures: [error.message] });
      log?.(`${prefix}: ${name} failed - ${error.message}`, 'error');
      return { ok: false, failures: [error.message] };
    }
  };
}

/**
 * Handler dùng chung cho cả 2 luồng manifest (Sinotrans + CIMC).
 * Bắt dialog native "保存成功" rồi bắn callback về API.
 * Tự khôi phục dialog.showMessageBox gốc sau khi bắn để không rò rỉ sang lần chạy sau.
 */
const manifestSaveHandler = {
  context: null,
  original: null,
  override: null,
};

function installManifestSaveHandler({ blNo, ebData, log }) {
  manifestSaveHandler.context = { blNo, ebData, log };
  // đã cài rồi thì chỉ cập nhật context, tránh chồng nhiều tầng override
  if (dialog.showMessageBox === manifestSaveHandler.override) return;

  manifestSaveHandler.original = dialog.showMessageBox;
  manifestSaveHandler.override = async (...args) => {
    const options = args[1] || args[0];
    const message = options?.message || '';

    if (message.includes('保存成功') || message.includes('数据保存成功')) {
      console.log('Auto OK dialog:', message);
      // khôi phục lại dialog gốc trước khi bắn để không bắn trùng
      if (dialog.showMessageBox === manifestSaveHandler.override) {
        dialog.showMessageBox = manifestSaveHandler.original;
      }
      await postManifestCallback(manifestSaveHandler.context || {});
    }

    return manifestSaveHandler.original(...args);
  };

  dialog.showMessageBox = manifestSaveHandler.override;
}

/**
 * Theo dõi kết quả lưu manifest trên CIMC.
 * Bắt 2 kiểu thông báo:
 *  - dialog JS của trang (window.alert): chặn dialog native để renderer không bị treo,
 *    nội dung vẫn được ghi log lại.
 *  - text "保存成功" hiện trong DOM (modal tự vẽ của trang).
 * Chỉ khi thấy thông báo lưu thành công mới bắn callback API.
 */
async function watchCimcSaveSuccess(childWindow, { blNo, ebData, log, timeout = 2 * 60 * 1000, control = null }) {
  const deadline = Date.now() + timeout;
  let finished = false;

  const finish = async (message) => {
    if (finished) return;
    finished = true;
    console.log('CIMC save success:', message);
    log?.('CIMC: manifest saved successfully', 'success');
    await postManifestCallback({ blNo, ebData, log });
  };

  // dialog JS cua trang (window.alert)
  const onAlert = (event, message) => {
    const text = String(message || '');
    console.log('CIMC alert:', text);
    // chan dialog native, renderer se khong bi treo
    if (typeof event.preventDefault === 'function') event.preventDefault();
    if (text.includes('保存成功') || text.includes('数据保存成功')) {
      finish(text);
    } else {
      log?.(`CIMC: page alert - ${text}`, 'warn');
    }
  };
  childWindow.webContents.on('alert', onAlert);

  try {
    while (Date.now() < deadline && !finished) {
      if (control?.cancelled) break;
      if (childWindow.isDestroyed()) break;

      const message = await childWindow.webContents.executeJavaScript(`
        (() => {
          const KEYWORDS = ['保存成功', '数据保存成功'];
          const safeDoc = (iframe) => {
            try { return iframe.contentDocument || iframe.contentWindow?.document || null; }
            catch (e) { return null; }
          };
          const docs = [document];
          for (const f1 of Array.from(document.getElementsByTagName('iframe'))) {
            const d1 = safeDoc(f1);
            if (!d1) continue;
            docs.push(d1);
            for (const f2 of Array.from(d1.getElementsByTagName('iframe'))) {
              const d2 = safeDoc(f2);
              if (d2) docs.push(d2);
            }
          }
          for (const d of docs) {
            const els = Array.from(d.querySelectorAll('div, span, p, h1, h2, h3, td, li, .x-window, .el-message'));
            for (const el of els) {
              const text = (el.textContent || '').trim();
              if (!text || text.length > 200) continue;
              if (!KEYWORDS.some(k => text.includes(k))) continue;
              // bo qua node dang an
              if (!el.getClientRects().length) continue;
              // lay node sau cung (khong chua node con nao cung chua keyword)
              const hasChildMatch = Array.from(el.children)
                .some(c => KEYWORDS.some(k => (c.textContent || '').includes(k)));
              if (!hasChildMatch) return text;
            }
          }
          return null;
        })();
      `).catch(() => null);

      if (message) {
        await finish(message);
        break;
      }

      await delay(1000);
    }
  } finally {
    if (!childWindow.isDestroyed()) {
      childWindow.webContents.removeListener('alert', onAlert);
    }
  }

  if (!finished) {
    if (control?.cancelled) {
      console.log('CIMC: stopped watching the save result');
      return false;
    }
    console.log('CIMC: timed out waiting for the Save to be confirmed');
    log?.('CIMC: timed out waiting for Save, callback was not sent', 'error');
  }
  return finished;
}

async function loginAgency(window, log) {
  // const isLogin = await checkLogin(window);
  // if (isLogin) {
  //     console.log('Already logged in');
  //     return;
  // }
  // thong tin dang nhap lay tu .env (AGENCY_ID / AGENCY_PASSWORD)
  const agencyId = process.env.AGENCY_ID || 'SHCD_泛远操作';
  const agencyPassword = process.env.AGENCY_PASSWORD || 'Di2qSo&#';
  if (!agencyId || !agencyPassword) {
    console.error('Missing AGENCY_ID / AGENCY_PASSWORD in .env');
    log?.('Missing the agency login credentials (AGENCY_ID / AGENCY_PASSWORD) in the config file', 'error');
    return false;
  }
  const captchaImg = await executeAction({ type: 'get-attribute', selector: '.el-col.el-col-6 img', attribute: 'src' }, 1000, window);
  const base64img = captchaImg.split(',')[1];
  // console.log('captchaImg', captchaImg);
  const captchaCode = await getCaptchacode(base64img);
  console.log('captchaCode', captchaCode);
  await delay(1000);
  const loginActions = [
    { type: 'html-input', selector: 'input[placeholder="请输入用户名"]', content: agencyId },
    { type: 'html-input', selector: '#password', content: agencyPassword },
    { type: 'html-input', selector: 'input[placeholder="验证码"]', content: captchaCode },
    { type: 'html-click', selector: '.login-button' },
  ];
  for (const action of loginActions) {
    await executeAction(action, 1000, window);
  }
  console.log('Login website agency successfully');
  return true;
}

function extractPhoneNumber(text) {
  const match = text.match(/TEL\s*:?\s*(.+)/i)
  return match ? match[1].trim() : null
}

/**
 * Luồng manifest của Sinotrans.
 * - Dữ liệu: money/sinotransData.js (hàm thuần tuý)
 * - Thao tác form: money/sinotransForm.js (mỗi phần một hàm)
 */
async function goToManifest(blNo, log) {
  let isWindowClose = false;
  const window = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    },
  });
  const url = "https://e-sinotrans.sinotrans.com/loginservices2/";
  window.loadURL(url);

  window.on('closed', () => {
    isWindowClose = true;
    console.log('Window closed, stopping all processes');
  });

  const ebData = await getOrderInfo(blNo);
  if (!ebData) {
    console.log('ebData not found');
    log?.('Sinotrans: order information not found', 'error');
    window.close();
    return;
  }

  const report = { blNo, steps: [] };
  const runStep = createStepRunner(report, log, 'Sinotrans');

  try {
    if (isWindowClose) {
      return;
    }
    const manifestData = buildSinotransManifestData(ebData);

    // Login đại lý
    await delay(2500);
    const login = await runStep('login', () => loginAgency(window, log));
    if (!login?.ok) {
      log?.('Sinotrans: login failed', 'error');
      window.close();
      return;
    }
    await delay(3000);

    // Mở màn hình 舱单查询 và tìm manifest theo số bill
    await runStep('navigate', () => sinotransForm.openManifestQuery(window));
    const search = await runStep('search', () => sinotransForm.searchManifestByBlNo(window, blNo));
    if (search?.exists) {
      log?.('Sinotrans: the manifest already exists for this bill', 'warn');
      window.close();
      return;
    }
    await runStep('create', () => sinotransForm.openNewManifestForm(window));

    // Điền thông tin manifest
    await runStep('header', () => sinotransForm.fillHeader(window, manifestData));
    await runStep('parties', () => sinotransForm.fillParties(window, manifestData));
    await runStep('vessel', () => sinotransForm.fillVessel(window, manifestData));
    await runStep('ports', () => sinotransForm.fillPorts(window, manifestData));
    await runStep('goods', () => sinotransForm.fillGoods(window, manifestData));
    await runStep('containers', () => sinotransForm.fillContainers(window, manifestData));

    // Lưu manifest và chờ popup xác nhận
    await runStep('submit', () => sinotransForm.submitManifest(window));
    installManifestSaveHandler({ blNo, ebData, log });
    const saved = await sinotransForm.waitForSaveDialog(window, { timeout: 60000 });
    if (saved.ok) {
      await postManifestCallback({ blNo, ebData, log });
    } else {
      log?.('Sinotrans: no save confirmation was detected, please check the form', 'error');
    }

    const failedSteps = report.steps.filter((step) => !step.ok);
    if (failedSteps.length) {
      log?.(
        `Sinotrans: the manifest was filled but ${failedSteps.length} step(s) failed (${failedSteps.map((step) => step.name).join(', ')})`,
        'error'
      );
    } else {
      console.log('Go to manifest successfully');
    }
  } catch (error) {
    console.error('Error going to manifest:', error);
    log?.(`Sinotrans: error - ${error.message}`, 'error');
  }
}

// Login CIMC
async function loginCIMC(window, log) {
  // đọc captcha, thử lại tối đa 3 lần nếu ảnh lỗi hoặc OCR không ra kết quả
  let captchaCode = null;
  for (let attempt = 0; attempt < 3 && !captchaCode?.pic_str; attempt++) {
    const base64img = await window.webContents.executeJavaScript(`
      new Promise(resolve => {
        try {
          const element = document.querySelector('#verifyCanvas');
          console.log('elementTest: ', element);
          const captchaImg = element.toDataURL();
          resolve(captchaImg?.split(',')[1]);
        } catch (error) {
          console.error('Error in get captcha img:', error);
          resolve(null);
        }
      })
    `);
    if (!base64img) continue;
    captchaCode = await decodeCaptcha('nfwyst', 'daisikia', '898124', '1004', base64img);
  }
  if (!captchaCode?.pic_str) {
    console.error('Could not read the CIMC captcha');
    return false;
  }
  console.log('captchaCode', captchaCode?.pic_str);
  const cimcAccount = process.env.CIMC_ACCOUNT || 'FANYUAN2023';
  const cimcPassword = process.env.CIMC_PASSWORD || 'SHfy2023*';
  if (!cimcAccount || !cimcPassword) {
    console.error('Missing CIMC_ACCOUNT / CIMC_PASSWORD in .env');
    log?.('Missing the CIMC login credentials (CIMC_ACCOUNT / CIMC_PASSWORD) in the config file', 'error');
    return false;
  }
  const loginActions = [
    { type: 'html-input', selector: '#name1', content: cimcAccount },
    { type: 'html-input', selector: '#pwd1', content: cimcPassword },
    { type: 'html-input', selector: '#code_input', content: captchaCode?.pic_str },
    { type: 'html-click', selector: '#my_button' },
  ]
  for (const action of loginActions) {
    await executeAction(action, 1000, window);
  }
  return true;
}

const CIMC_LOGIN_PATH = '12006/html/swpt/login';
const CIMC_BOOKING_URL = 'ShippingAgency/Booking/SABookingQuery';

/** URL hiện tại của cửa sổ CIMC, bỏ query/hash */
function getCimcUrl(window) {
  try {
    return (window.webContents.getURL() || '').split('?')[0].split('#')[0];
  } catch (error) {
    return '';
  }
}

function isCimcLoginPage(window) {
  return getCimcUrl(window).includes(CIMC_LOGIN_PATH);
}

/** Selector menu 舱单管理 (manifest) trên thanh header của CIMC */
const CIMC_MENU_SELECTOR =
  'div.header_menu.fl > ul > li:nth-child(2) > div > div:nth-child(1) > div.son_box11.fl > a.fl.menu_one.ng-binding.ng-scope';
/** Selector nút tạo booking mới trong tab booking */
const CIMC_NEW_BOOKING_SELECTOR = 'button.new_booking[onclick="BookOne();"]';
/** Selector nút Save của form booking CIMC */
const CIMC_SAVE_SELECTOR = 'button[onclick="ChangeDangerEnable(this);return BeforeSaveEvents();"]';

/**
 * Bấm nút Save trong form booking.
 * Nút nằm trong iframe nên phải tự tìm trong document chính + 2 tầng iframe.
 */
async function clickCimcSaveButton(childWindow, selector) {
  return childWindow.webContents.executeJavaScript(`
    (() => {
      const safeDoc = (iframe) => {
        try { return iframe.contentDocument || iframe.contentWindow?.document || null; }
        catch (e) { return null; }
      };
      const getAllDocs = () => {
        const docs = [document];
        for (const f1 of Array.from(document.getElementsByTagName('iframe'))) {
          const d1 = safeDoc(f1);
          if (!d1) continue;
          docs.push(d1);
          for (const f2 of Array.from(d1.getElementsByTagName('iframe'))) {
            const d2 = safeDoc(f2);
            if (d2) docs.push(d2);
          }
        }
        return docs;
      };
      const sel = ${JSON.stringify(selector)};
      for (const d of getAllDocs()) {
        const el = d.querySelector(sel);
        if (!el) continue;
        el.scrollIntoView({ behavior: 'auto', block: 'center', inline: 'nearest' });
        el.click();
        return true;
      }
      return false;
    })();
  `).catch(() => false);
}

/** Chờ nút Save xuất hiện rồi bấm, trả về true nếu bấm được */
async function saveCimcManifest(childWindow, log) {
  const ready = await waitForElementInWindow(childWindow, CIMC_SAVE_SELECTOR, { timeout: 30000 });
  if (!ready) {
    console.error('CIMC: save button not found');
    log?.('CIMC: could not find the Save button', 'error');
    return false;
  }

  const clicked = await clickCimcSaveButton(childWindow, CIMC_SAVE_SELECTOR);
  console.log('clickSave', clicked);
  if (!clicked) {
    console.error('CIMC: could not click the save button');
    log?.('CIMC: could not click the Save button', 'error');
  }
  return clicked;
}

/**
 * Chờ cho trang load xong (webContents did-finish-load).
 * Trả về true nếu load xong trong thời gian chờ.
 */
function waitForPageLoad(window, timeout = 30000) {
  return new Promise((resolve) => {
    if (!window || window.isDestroyed()) return resolve(false);
    const wc = window.webContents;
    if (!wc || wc.isLoading() === false) return resolve(true);

    let timer = null;
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      if (timer) clearTimeout(timer);
      wc.removeListener('did-finish-load', onLoad);
      resolve(ok);
    };
    const onLoad = () => finish(true);

    timer = setTimeout(() => finish(false), timeout);
    wc.on('did-finish-load', onLoad);
  });
}

/**
 * Chờ một phần tử xuất hiện trong window (document chính + 2 tầng iframe).
 * - index: lấy phần tử tại vị trí đó trong danh sách (dùng khi selector trả về nhiều phần tử)
 * - minCount: số phần tử tối thiểu cần có (dùng khi chỉ cần biết đã render)
 */
async function waitForElementInWindow(window, selector, { timeout = 30000, minCount = 1, index = null } = {}) {
  const check = index !== null
    ? `return docs.some(d => !!d.querySelectorAll(sel)[${index}]);`
    : `let count = 0; for (const d of docs) count += d.querySelectorAll(sel).length; return count >= ${minCount};`;

  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (!window || window.isDestroyed()) return false;

    const found = await window.webContents.executeJavaScript(`
      (() => {
        const safeDoc = (iframe) => {
          try { return iframe.contentDocument || iframe.contentWindow?.document || null; }
          catch (e) { return null; }
        };
        const docs = [document];
        for (const f1 of Array.from(document.getElementsByTagName('iframe'))) {
          const d1 = safeDoc(f1);
          if (!d1) continue;
          docs.push(d1);
          for (const f2 of Array.from(d1.getElementsByTagName('iframe'))) {
            const d2 = safeDoc(f2);
            if (d2) docs.push(d2);
          }
        }
        const sel = ${JSON.stringify(selector)};
        ${check}
      })();
    `).catch(() => false);

    if (found) return true;
    if (window.isDestroyed()) return false;
    await delay(300);
  }
  return false;
}

/** Mở tab booking CIMC rồi bấm nút tạo booking mới */
async function openCimcBookingForm(window, log) {
  const windowsBefore = BrowserWindow.getAllWindows();

  // chờ trang CIMC load xong trước khi tìm menu (SPA render menu khá lâu)
  await waitForPageLoad(window, 30000);

  // chờ menu 舱单管理 render ra mới bấm
  const menuReady = await waitForElementInWindow(window, CIMC_MENU_SELECTOR, { timeout: 30000, index: 4 });
  if (!menuReady) {
    console.error('CIMC: manifest menu (舱单管理) not found');
    log?.('CIMC: could not find the 舱单管理 menu', 'error');
    return null;
  }

  const clickManifest = await window.webContents.executeJavaScript(`
    (() => {
      const el = document.querySelectorAll(${JSON.stringify(CIMC_MENU_SELECTOR)})[4];
      if (!el) return false;

      el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
      return true;
    })();
  `);
  console.log('clickManifest', clickManifest);
  if (!clickManifest) {
    console.error('CIMC: could not click the manifest menu (舱单管理)');
    log?.('CIMC: could not click the 舱单管理 menu', 'error');
    return null;
  }

  // chờ cửa sổ booking mở ra
  const deadline = Date.now() + 20000;
  let childWindow = null;
  while (Date.now() < deadline) {
    const all = BrowserWindow.getAllWindows();
    // ưu tiên cửa sổ vừa mới mở, không trùng cửa sổ của lần chạy trước
    childWindow = all.find((w) => !windowsBefore.includes(w) && w.webContents.getURL().includes(CIMC_BOOKING_URL));
    if (!childWindow) {
      childWindow = all.find((w) => w !== window && w.webContents.getURL().includes(CIMC_BOOKING_URL));
    }
    if (childWindow) break;
    await delay(300);
  }

  if (!childWindow) {
    console.error('CIMC: booking window not found');
    log?.('CIMC: could not open the booking window', 'error');
    return null;
  }

  // chờ tab booking load xong và nút tạo booking mới xuất hiện
  await waitForPageLoad(childWindow, 30000);
  const newBookingReady = await waitForElementInWindow(childWindow, CIMC_NEW_BOOKING_SELECTOR, { timeout: 30000 });
  if (!newBookingReady) {
    console.error('CIMC: new booking button not found');
    log?.('CIMC: could not find the "new booking" button', 'error');
    return null;
  }

  // bấm nút tạo booking mới
  await executeAction({ type: 'click-in-iframe', selector: CIMC_NEW_BOOKING_SELECTOR }, 2200, childWindow);

  // chờ form booking render ra (ô số khách hàng là ô đầu tiên sẽ được điền)
  const formReady = await waitForElementInWindow(childWindow, '#CustomerNo', { timeout: 30000 });
  if (!formReady) {
    console.error('CIMC: booking form did not render');
    log?.('CIMC: booking form did not load, please try again', 'error');
    return null;
  }

  return childWindow;
}

/** In bảng tổng kết các bước đã điền */
function printCimcSummary(report, log) {
  const failedSteps = report.steps.filter((step) => !step.ok);
  console.log('=== CIMC manifest summary ===');
  console.log('BL No:', report.blNo);
  for (const step of report.steps) {
    const detail = step.failures.length ? ` -> ${step.failures.join(' | ')}` : '';
    console.log(`  ${step.ok ? 'OK  ' : 'FAIL'} ${step.name}${detail}`);
  }
  if (failedSteps.length) {
    log?.(
      `CIMC: manifest was filled but ${failedSteps.length} step(s) failed (${failedSteps.map((s) => s.name).join(', ')}). The manifest was not saved - please check the form.`,
      'error'
    );
  } else {
    log?.('CIMC: manifest was filled completely, saving now...', 'success');
  }
  return failedSteps;
}

async function goToCIMC(blNo, log) {
  let isWindowClose = false;
  let window = new BrowserWindow({
    x: 0,
    y: 0,
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      partition: 'persist:CIMC'
    },
  });

  const url = "http://61.181.252.146:12006/html/swpt/login";
  window.loadURL(url)

  window.on('closed', () => {
    isWindowClose = true;
    console.log('Window closed, stopping all processes');
  });
  const ebData = await getOrderInfo(blNo);
  console.log('manifestData', ebData);
  if (!ebData) {
    console.log("ebData not found");
    window.close();
    return;
  }

  const report = { blNo, steps: [] };
  // chạy từng bước, lỗi của bước này không chặn các bước sau
  const runStep = createStepRunner(report, log, 'CIMC');

  try {
    if (isWindowClose) return;
    const manifestData = buildCimcManifestData(ebData);

    // Login CIMC
    await delay(1000);
    await loginCIMC(window, log);
    await delay(1000);
    if (isCimcLoginPage(window)) {
      // thử lại 1 lần (thường do sai captcha)
      await loginCIMC(window, log);
      await delay(1000);
      if (isCimcLoginPage(window)) {
        console.error('Login CIMC failed');
        log?.('CIMC: login failed', 'error');
        window.close();
        return;
      }
    }
    if (isWindowClose) return;

    // Mở form booking
    const childWindow = await openCimcBookingForm(window, log);
    if (!childWindow) return;

    // Điền thông tin manifest
    await runStep('header', () => fillBookingHeader(childWindow, manifestData, blNo));
    await runStep('voyage', () => selectVoyage(childWindow, manifestData));
    await runStep('ports', () => selectPorts(childWindow, manifestData, blNo));
    await runStep('parties', () => fillParties(childWindow, manifestData));
    await runStep('goods', () => fillGoods(childWindow, manifestData));
    await runStep('containers', () => fillContainers(childWindow, manifestData));

    const failedSteps = printCimcSummary(report, log);
    if (failedSteps.length) {
      log?.('CIMC: some steps failed, the manifest was not saved - please check the form', 'error');
      return;
    }

    // Bắt thông báo lưu thành công (dialog JS của trang + text trong DOM).
    // Phải bật trước khi bấm Save để không bỏ lỡ thông báo.
    const control = { cancelled: false };
    const saveWatcher = watchCimcSaveSuccess(childWindow, {
      blNo,
      ebData,
      log,
      timeout: 2 * 60 * 1000,
      control,
    }).catch((error) => {
      console.error('Error watching CIMC save success:', error);
      return false;
    });

    // Tự động bấm Save khi form đã điền xong
    const saveClicked = await saveCimcManifest(childWindow, log);
    if (!saveClicked) {
      control.cancelled = true;
      log?.('CIMC: could not click the Save button', 'error');
      return;
    }
    log?.('CIMC: Save button clicked, waiting for the confirmation...', 'info');

    // Chỉ bắn callback API sau khi thấy thông báo lưu thành công
    const saved = await saveWatcher;
    if (!saved) {
      log?.('CIMC: Save was clicked but no success message was detected, please check the form', 'error');
    }
  } catch (error) {
    console.error('Error in manifest:', error);
    log?.(`CIMC: error - ${error.message}`, 'error');
  }
}

module.exports = {
  loginAgency,
  goToManifest,
  goToCIMC,
  clickCimcSaveButton,
  CIMC_SAVE_SELECTOR,
}