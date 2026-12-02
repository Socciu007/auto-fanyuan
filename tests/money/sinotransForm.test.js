const assert = require('node:assert/strict');

// utils.js load robotjs (native module) nen khong require duoc trong node thuong.
// Stub no bang cach nhung vao require.cache truoc khi require sinotransForm.js.
const calls = [];
// selector sẽ trả về false (không tìm thấy phần tử) trong lúc test
let failSelector = null;
// kết quả của search-element-in-iframe
let searchFound = false;
const utilsPath = require.resolve('../../utils');
require.cache[utilsPath] = {
  id: utilsPath,
  filename: utilsPath,
  loaded: true,
  exports: {
    executeAction: async (action) => {
      calls.push(action);
      if (action.type === 'search-element-in-iframe') return searchFound;
      if (failSelector && action.selector === failSelector) return false;
      return true;
    },
    splitShipCode: (blNo) => ({ shipCode: 'SHIP', containerNo: blNo }),
    delay: (ms) => new Promise((r) => setTimeout(r, ms)),
  },
};

const sinotransForm = require('../../money/sinotransForm');

const data = {
  shippingOrderNumber: 'SO-001',
  blNumber: 'BL123456',
  shipper: 'Shipper Co',
  shipperAddress: 'Shipper Address',
  country: 'CHINA',
  phone: '13800001111',
  consignee: 'Consignee Co',
  consigneeAddress: 'Consignee Address',
  consigneeCountry: 'USA',
  consigneePhone: '0901234567',
  notifyName: 'Notify Co',
  notifyAddress: 'Notify Address',
  notifyCountry: 'JAPAN',
  notifyPhone: '0812345678',
  shipName: 'COSCO',
  voyage: 'V.001W',
  transferPort: 'CNSHA',
  uploadPort: 'VNSGN',
  goods: [{ name: 'COTTON', shantou: 'ABC', amount: '100', weight: '1500', volume: '3.5', unit: 'PKG' }],
  containers: [
    { boxNub: 'TGHU1234567', sealNUb: 'SEAL001', cType: '40HQ', amount: '100', weight: '1500', volume: '3.5' },
    { boxNub: 'TGHU7654321', sealNUb: 'SEAL002', cType: '20GP', amount: '50', weight: '500', volume: '1.5' },
  ],
};

/** Gọi 1 hàm và trả về danh sách action đã gửi đi */
async function capture(fn) {
  calls.length = 0;
  const result = await fn();
  return { result, calls: [...calls] };
}

(async () => {
  // Case 1: header - 3 ô số bill
  {
    const { result, calls: sent } = await capture(() => sinotransForm.fillHeader({}, data));
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(sent.length, 3);
    assert.deepEqual(
      sent.map((a) => a.selector),
      ['#emmfConsignNo', '#emmfBlNoPre', '#emmfBlNoLast']
    );
    assert.equal(sent[0].content, 'SO-001');
    assert.equal(sent[1].content, 'SHIP');
    assert.equal(sent[2].content, 'BL123456');
  }

  // Case 2: parties - 3 khối x 4 ô, dùng đúng selector cũ
  {
    const { result, calls: sent } = await capture(() => sinotransForm.fillParties({}, data));
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(sent.length, 12);
    const selectors = sent.map((a) => a.selector);
    assert.ok(selectors.includes('#shipperEmcuName'));
    assert.ok(selectors.includes('input[name="Contact.emcuCountryCode_label"]'));
    assert.ok(selectors.includes('#consigneeEmcuName'));
    assert.ok(selectors.includes('input[name="Contact.emcuCountryCode_label_consignee"]'));
    assert.ok(selectors.includes('#notifyemcuName'));
    assert.ok(selectors.includes('input[name="Contact.emcuCountryCode_label_notify"]'));
    // 3 ô điện thoại dùng find-element-and-input-in-iframe với text phân biệt
    const phones = sent.filter((a) => a.type === 'find-element-and-input-in-iframe');
    assert.equal(phones.length, 3);
    assert.deepEqual(phones.map((p) => p.text), ['发货人信息', '收货人信息', '通知人信息']);
  }

  // Case 3: thao tac that bai phai duoc bao cao lai
  {
    const ok = await capture(() => sinotransForm.fillPorts({}, data));
    assert.equal(ok.result.ok, true);

    // cho 1 selector that bai
    failSelector = 'input[name="DestinalPortName"]';
    const failed = await capture(() => sinotransForm.fillPorts({}, data));
    failSelector = null;

    assert.equal(failed.result.ok, false, 'phai bao loi khi tim khong thay phan tu');
    assert.ok(
      failed.result.failures.some((f) => f.includes('DestinalPortName')),
      `expected the failure to mention the selector, got ${JSON.stringify(failed.result.failures)}`
    );
  }

  // Case 4: hàng hóa - đơn không có hàng hóa thì báo lỗi, không đụng vào form
  {
    const { result, calls: sent } = await capture(() => sinotransForm.fillGoods({}, { goods: [] }));
    assert.equal(result.ok, false);
    assert.equal(sent.length, 0, 'khong duoc gui action khi khong co hang hoa');
    assert.ok(result.failures.some((f) => f.includes('no cargo information')));
  }

  // Case 5: hàng hóa có dữ liệu thì điền đủ 6 ô
  {
    const { result, calls: sent } = await capture(() => sinotransForm.fillGoods({}, data));
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(sent.length, 6);
    assert.equal(sent[0].selector, 'div#firstDiv textarea[name="Cargo.emcaMarks"]');
    assert.equal(sent[0].content, 'ABC');
    assert.equal(sent[1].content, 'COTTON');
  }

  // Case 5b: hàng hóa nguy hiểm (cargoType = 2) - click cờ nguy hiểm trước, rồi điền các ô
  {
    const { result, calls: sent } = await capture(() => sinotransForm.fillGoods({}, {
      goods: [{
        name: 'COTTON', shantou: 'ABC', amount: '100', weight: '1500', volume: '3.5', unit: 'PKG',
        cargoType: 2, dangerClass: '3', unNub: 'UN1234', dangerPoint: '60',
        exigencyFax: '021-8888', exigencyName: 'John Doe', exigencyPhone: '021-9999', exigencyEmail: 'jd@mail.com',
      }],
    }));
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(sent.length, 15, '1 click + 1 gán value + 6 ô hàng hóa + 7 ô chi tiết nguy hiểm');

    // cờ nguy hiểm phải được click trước mọi action khác
    assert.equal(sent[0].type, 'click-in-iframe', 'action dau phai la click co hang hoa nguy hiem');
    assert.equal(sent[0].selector, 'input[name="Cargo.emcaIsDangerCargoFlag"]');
    assert.equal(sent[1].type, 'input-element-in-iframe');
    assert.equal(sent[1].content, 'Y', 'co hang hoa nguy hiem phai co gia tri Y');

    const bySelector = (selector) => sent.find((a) => a.selector === selector);
    assert.equal(bySelector('input[name="Cargo.emcaDangerClass"]').content, '3');
    assert.equal(bySelector('input[name="Cargo.emcaDangerUnNo"]').content, 'UN1234');
    assert.equal(bySelector('input[name="Cargo.emcaDangerFlashPoint"]').content, '60');
    assert.equal(bySelector('input[onchange*="danagerContactFaxInput"]').content, '021-8888');
    assert.equal(bySelector('input[onchange*="danagerContactNameInput"]').content, 'John Doe');
    assert.equal(bySelector('input[onchange*="danagerContactTeleInput"]').content, '021-9999');
    assert.equal(bySelector('input[onchange*="danagerContactEmailInput"]').content, 'jd@mail.com');
  }

  // Case 5c: cargoType khac 2 thi khong bat co nguy hiem
  {
    const { calls: sent } = await capture(() => sinotransForm.fillGoods({}, {
      goods: [{ name: 'COTTON', cargoType: 1 }],
    }));
    assert.equal(sent.length, 6, 'khong phai bat co nguy hiem');
    assert.ok(!sent.some((a) => a.selector === 'input[name="Cargo.emcaIsDangerCargoFlag"]'));
  }

  // Case 6: container - mỗi container 1 dòng, đánh số bằng Loading.emloLoadingId âm
  // (container được điền theo thứ tự ngược: container cuối của đơn vào dòng -1)
  {
    const { result, calls: sent } = await capture(() => sinotransForm.fillContainers({}, data));
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(sent.length, 16, '2 container x 8 action');
    const rowIds = sent.filter((a) => a.selector2).map((a) => a.selector2);
    assert.equal(rowIds[0], 'input[name="Loading.emloLoadingId"][value="-1"]');
    assert.equal(rowIds[rowIds.length - 1], 'input[name="Loading.emloLoadingId"][value="-2"]');
    const boxNos = sent.filter((a) => a.selector === 'input[name="Loading.emloCntNo"]').map((a) => a.content);
    assert.deepEqual(boxNos, ['TGHU7654321', 'TGHU1234567'], 'container cuối cua don duoc nhap truoc');
  }

  // Case 6b: ô 整拼 (Loading.emloLclFlag) - Y = LCL, N = full box
  {
    const { calls: sent } = await capture(() => sinotransForm.fillContainers({}, {
      containers: [
        { boxNub: 'TGHU1111111', cType: '40HQ', containerMark: 'Y', amount: '1', weight: '10', volume: '1' },
        { boxNub: 'TGHU2222222', cType: '20GP', containerMark: 'N', amount: '1', weight: '10', volume: '1' },
      ],
    }));
    const flags = sent.filter((a) => a.selector === 'select[name="Loading.emloLclFlag"]');
    assert.equal(flags.length, 2);
    assert.deepEqual(flags.map((f) => f.content), ['N', 'Y'], 'container duoc nhap theo thu tu nguoc');
    assert.equal(flags[0].selector2, 'input[name="Loading.emloLoadingId"][value="-1"]');
    assert.equal(flags[1].selector2, 'input[name="Loading.emloLoadingId"][value="-2"]');
  }

  // Case 7: không có container thì báo lỗi
  {
    const { result, calls: sent } = await capture(() => sinotransForm.fillContainers({}, { containers: [] }));
    assert.equal(result.ok, false);
    assert.equal(sent.length, 0);
    assert.ok(result.failures.some((f) => f.includes('no container information')));
  }

  // Case 8: tìm manifest theo bill - đã tồn tại hay chưa
  {
    searchFound = true;
    const found = await sinotransForm.searchManifestByBlNo({}, 'BL123456');
    assert.equal(found.exists, true, 'phai phat hien manifest da ton tai');
    assert.equal(found.ok, true);

    searchFound = false;
    const notFound = await sinotransForm.searchManifestByBlNo({}, 'BL123456');
    assert.equal(notFound.exists, false, 'bill chua co manifest phai tra ve exists = false');
    assert.equal(notFound.ok, true);
  }

  // Case 9: chờ popup lưu - trả về ok khi trang báo đã lưu
  {
    const window = {
      webContents: {
        executeJavaScript: async () => ({ ok: true, message: '保存成功' }),
      },
    };
    const saved = await sinotransForm.waitForSaveDialog(window, { timeout: 1000 });
    assert.equal(saved.ok, true);
    assert.deepEqual(saved.failures, []);
  }

  // Case 10: chờ popup lưu - không thấy popup thì báo lỗi
  {
    const window = {
      webContents: {
        executeJavaScript: async () => ({ ok: false, message: 'form iframe not found' }),
      },
    };
    const saved = await sinotransForm.waitForSaveDialog(window, { timeout: 1000 });
    assert.equal(saved.ok, false);
    assert.ok(saved.failures.length > 0);
  }

  console.log('All sinotransForm tests passed');
})();
