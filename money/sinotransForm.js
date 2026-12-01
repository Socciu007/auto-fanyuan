const { executeAction, splitShipCode } = require('../utils');
const { shipNameMap } = require('./constants');

/**
 * Chạy 1 danh sách action của Sinotrans.
 * Các action trong utils.js đã trả về true/false (true = tìm thấy phần tử),
 * nhờ vậy có thể báo cáo chính xác ô nào không được điền.
 */
async function runActions(window, actions, delayTime = 500) {
  const failures = [];
  for (const action of actions) {
    const label = `${action.type} ${action.selector || action.text || ''}`.trim();
    try {
      const result = await executeAction(action, delayTime, window);
      if (result === false) {
        failures.push(label);
      }
    } catch (error) {
      failures.push(`${label} (${error.message})`);
    }
  }
  return { ok: failures.length === 0, failures };
}

/** Mở menu 舱单管理 > 舱单查询 */
async function openManifestQuery(window) {
  return runActions(window, [
    { type: 'html-click-3', selector: 'i.el-dialog__close.el-icon.el-icon-close', index: 1 },
    { type: 'html-click-2', selector: 'span.aside-title', text: '舱单管理' },
    { type: 'html-click-2', selector: 'span.aside-title1', text: '舱单查询' },
  ], 1000);
}

/**
 * Tìm manifest theo số bill.
 * Trả về { ok, failures, exists } - exists = true khi đã có manifest cho bill này.
 */
async function searchManifestByBlNo(window, blNo) {
  const search = await runActions(window, [
    { type: 'input-element-in-iframe', selector: '#EMTK_BL_NO', content: blNo },
    { type: 'click-in-iframe', selector: '#ext-gen115' },
  ], 1000);
  if (!search.ok) {
    return { ok: false, failures: search.failures, exists: false };
  }

  const found = await executeAction({
    type: 'search-element-in-iframe',
    selector: '.x-grid3-cell-inner.x-grid3-col-1',
    text: blNo,
  }, 1000, window);

  return { ok: true, failures: [], exists: Boolean(found) };
}

/** Bấm nút 新建 để mở form manifest */
async function openNewManifestForm(window) {
  return runActions(window, [
    { type: 'click-in-iframe', selector: '#ext-gen123' },
  ], 500);
}

/** Số 委托编号 + số bill hãng tàu (tách theo mã hãng tàu) */
async function fillHeader(window, data) {
  const { shipCode, containerNo } = splitShipCode(data?.blNumber, shipNameMap) || {};
  return runActions(window, [
    { type: 'input-element-in-iframe', selector: '#emmfConsignNo', content: data?.shippingOrderNumber || data?.blNumber },
    { type: 'input-element-in-iframe', selector: '#emmfBlNoPre', content: shipCode },
    { type: 'input-element-in-iframe', selector: '#emmfBlNoLast', content: containerNo },
  ], 500);
}

/** 发货人 / 收货人 / 通知人 */
async function fillParties(window, data) {
  const failures = [];

  const shipper = await runActions(window, [
    { type: 'input-element-in-iframe', selector: '#shipperEmcuName', content: data?.shipper },
    { type: 'input-element-in-iframe', selector: '#shipperEmcuAddress', content: data?.shipperAddress },
    { type: 'input-element-in-iframe', selector: 'input[name="Contact.emcuCountryCode_label"]', content: data?.country },
    { type: 'find-element-and-input-in-iframe', selector: 'input[name="Contact.emcuContactTele"]', text: '发货人信息', content: data?.phone },
  ], 1000);
  failures.push(...shipper.failures);

  const consignee = await runActions(window, [
    { type: 'input-element-in-iframe', selector: '#consigneeEmcuName', content: data?.consignee },
    { type: 'input-element-in-iframe', selector: '#consigneeEmcuAddress', content: data?.consigneeAddress },
    { type: 'input-element-in-iframe', selector: 'input[name="Contact.emcuCountryCode_label_consignee"]', content: data?.consigneeCountry },
    { type: 'find-element-and-input-in-iframe', selector: 'input[name="Contact.emcuContactTele"]', text: '收货人信息', content: data?.consigneePhone },
  ], 1000);
  failures.push(...consignee.failures);

  const notify = await runActions(window, [
    { type: 'input-element-in-iframe', selector: '#notifyemcuName', content: data?.notifyName },
    { type: 'input-element-in-iframe', selector: '#notifyEmcuAddress', content: data?.notifyAddress },
    { type: 'input-element-in-iframe', selector: 'input[name="Contact.emcuCountryCode_label_notify"]', content: data?.notifyCountry },
    { type: 'find-element-and-input-in-iframe', selector: 'input[name="Contact.emcuContactTele"]', text: '通知人信息', content: data?.notifyPhone },
  ], 1000);
  failures.push(...notify.failures);

  return { ok: failures.length === 0, failures };
}

/** Chọn tàu + chuyến */
async function fillVessel(window, data) {
  return runActions(window, [
    { type: 'click-element-in-iframe-and-select-option', selector: '#voyage_img', content: data?.voyage, content1: data?.shipName },
  ], 1000);
}

/** 中转港 / 卸货港 / 装货港 */
async function fillPorts(window, data) {
  return runActions(window, [
    { type: 'input-element-in-iframe', selector: 'input[name="TransferPortName"]', content: data?.transferPort },
    { type: 'input-element-in-iframe', selector: 'input[name="DischargePortName"]', content: data?.transferPort },
    { type: 'input-element-in-iframe', selector: 'input[name="DestinalPortName"]', content: data?.uploadPort },
  ], 1000);
}

/** Hàng hóa (form chỉ có 1 dòng hàng hóa) */
async function fillGoods(window, data) {
  const goods = data?.goods?.[0];
  if (!goods) {
    return { ok: false, failures: ['goods: no cargo information in the order'] };
  }

  const isDanger = goods.cargoType === 2 || goods.cargoType === '2';
  const actions = [];

  // Hàng hóa nguy hiểm (cargoType = 2): bật cờ nguy hiểm TRƯỚC khi điền các ô khác.
  // Click để trang tự hiện các ô chi tiết + set value "Y" (dangerCheckBoxClick, cargoChangeOfFrist),
  // gán value thủ công để chắc chắn cờ được gửi đi.
  if (isDanger) {
    actions.push(
      { type: 'click-in-iframe', selector: 'input[name="Cargo.emcaIsDangerCargoFlag"]', blur: false, dblclick: false },
      { type: 'input-element-in-iframe', selector: 'input[name="Cargo.emcaIsDangerCargoFlag"]', content: 'Y' },
    );
  }

  // Thông tin hàng hóa thường
  actions.push(
    { type: 'input-element-in-iframe', selector: 'div#firstDiv textarea[name="Cargo.emcaMarks"]', content: goods.shantou },
    { type: 'input-element-in-iframe', selector: 'div#firstDiv textarea[name="Cargo.emcaCargoDescriptionEn"]', content: goods.name },
    { type: 'input-element-in-iframe', selector: 'div#firstDiv input[name="Cargo.emcaQuantity"]', content: goods.amount },
    { type: 'input-element-in-iframe', selector: 'div#firstDiv input[name="Cargo.emcaGrossWeight"]', content: goods.weight },
    { type: 'input-element-in-iframe', selector: 'div#firstDiv input[name="Cargo.emcaMeasurement"]', content: goods.volume },
    { type: 'input-element-in-iframe', selector: 'div#firstDiv input[name="Pkgs1Name"]', content: goods.unit },
  );

  // Thông tin hàng hóa nguy hiểm
  if (isDanger) {
    actions.push(
      { type: 'input-element-in-iframe', selector: 'input[name="Cargo.emcaDangerClass"]', content: goods.dangerClass },
      { type: 'input-element-in-iframe', selector: 'input[name="Cargo.emcaDangerUnNo"]', content: goods.unNub },
      { type: 'input-element-in-iframe', selector: 'input[name="Cargo.emcaDangerFlashPoint"]', content: goods.dangerPoint },
      { type: 'input-element-in-iframe', selector: 'input[onchange*="danagerContactFaxInput"]', content: goods.exigencyFax },
      { type: 'input-element-in-iframe', selector: 'input[onchange*="danagerContactNameInput"]', content: goods.exigencyName },
      { type: 'input-element-in-iframe', selector: 'input[onchange*="danagerContactTeleInput"]', content: goods.exigencyPhone },
      { type: 'input-element-in-iframe', selector: 'input[onchange*="danagerContactEmailInput"]', content: goods.exigencyEmail },
    );
  }

  return runActions(window, actions, 500);
}

/** Container - mỗi container 1 dòng, đánh số bằng Loading.emloLoadingId âm */
async function fillContainers(window, data) {
  const containers = data?.containers || [];
  if (!containers.length) {
    return { ok: false, failures: ['containers: no container information in the order'] };
  }

  const failures = [];
  for (let i = 0; i < containers.length; i++) {
    const container = containers[containers.length - 1 - i];
    const rowId = `input[name="Loading.emloLoadingId"][value="${-(i + 1)}"]`;
    const result = await runActions(window, [
      { type: 'click-in-iframe', selector: 'input.button[value="新增"]' },
      { type: 'find-element-same-level-and-input-in-iframe', selector: 'input[name="Loading.emloCntNo"]', selector2: rowId, content: container.boxNub },
      // { type: 'click-in-iframe', selector: '#ext-gen985' },
      { type: 'find-element-same-level-and-input-in-iframe', selector: 'input[name="Loading.emloSealNo"]', selector2: rowId, content: container.sealNUb },
      { type: 'find-element-same-level-and-input-in-iframe', selector: 'select[name="Loading.emloCntSize"]', selector2: rowId, content: container.cType },
      { type: 'find-element-same-level-and-input-in-iframe', selector: 'select[name="Loading.emloLclFlag"]', selector2: rowId, content: container.containerMark || 'N' },
      { type: 'find-element-same-level-and-input-in-iframe', selector: 'input[name="Loading.emloQuantity"]', selector2: rowId, content: container.amount },
      { type: 'find-element-same-level-and-input-in-iframe', selector: 'input[name="Loading.emloGrossWeight"]', selector2: rowId, content: container.weight },
      { type: 'find-element-same-level-and-input-in-iframe', selector: 'input[name="Loading.emloMeasurement"]', selector2: rowId, content: container.volume },
    ], 500);
    failures.push(...result.failures);
  }

  return { ok: failures.length === 0, failures };
}

/** Bấm radio khai báo để mở popup lưu */
async function submitManifest(window) {
  return runActions(window, [
    { type: 'click-in-iframe', selector: '#firstDiv > table > tbody > tr:nth-child(6) > td > table > tbody > tr:nth-child(2) > td:nth-child(1) > input[type=radio]' },
  ], 500);
}

// Click save button
async function clickSaveButton(window) {
  return runActions(window, [
    { type: 'click-in-iframe', selector: '#shippingManifestBtn_save' },
  ], 1000);
}

/**
 * Chờ popup lưu của Sinotrans hiện ra (popup ExtJS trong iframe form).
 * Dùng đúng đường dẫn DOM đang hoạt động, chỉ đổi cách chờ + thời gian chờ.
 */
async function waitForSaveDialog(window, { timeout = 60000 } = {}) {
  const result = await window.webContents.executeJavaScript(`
    new Promise(async (resolve) => {
      const waitFor = (selector, root = document, timeout = ${Number(timeout)}) => {
        return new Promise((resolve, reject) => {
          const start = Date.now();
          const timer = setInterval(() => {
            const el = root.querySelector(selector);
            if (el) {
              clearInterval(timer);
              resolve(el);
            } else if (Date.now() - start > timeout) {
              clearInterval(timer);
              reject(new Error('Timeout'));
            }
          }, 200);
        });
      }
      try {
        const doc = document.querySelector('body > div > div > section > section > main > div.frame-common-page > div > iframe:nth-child(2)');
        if (!doc) {
          resolve({ ok: false, message: 'form iframe not found' });
          return;
        }
        const docSub = doc.contentDocument || doc.contentWindow.document;
        if (!docSub) {
          resolve({ ok: false, message: 'form document not found' });
          return;
        }
        const el = await waitFor('.x-window.x-window-plain.x-window-dlg', docSub);
        resolve({ ok: Boolean(el), message: el ? (el.innerText || 'save dialog opened') : '' });
      } catch (error) {
        resolve({ ok: false, message: error.message });
      }
    });
  `);

  return {
    ok: Boolean(result?.ok),
    failures: result?.ok ? [] : [`save dialog not found: ${result?.message || 'unknown'}`],
    message: result?.message || '',
  };
}

module.exports = {
  openManifestQuery,
  searchManifestByBlNo,
  openNewManifestForm,
  fillHeader,
  fillParties,
  fillVessel,
  fillPorts,
  fillGoods,
  fillContainers,
  submitManifest,
  waitForSaveDialog,
};
