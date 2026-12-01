const assert = require('node:assert/strict');
const { El, runScript } = require('./cimcDom');

// utils.js load robotjs (native module) nen khong require duoc trong node thuong.
// Stub no bang cach nhung vao require.cache truoc khi require cimcForm.js.
const utilsPath = require.resolve('../../utils');
require.cache[utilsPath] = {
  id: utilsPath,
  filename: utilsPath,
  loaded: true,
  exports: {
    executeAction: async () => ({ ok: true, results: [] }),
    getCaptchacode: async () => null,
    decodeCaptcha: async () => null,
    delay: (ms) => new Promise((r) => setTimeout(r, ms)),
  },
};

const cimcForm = require('../../money/cimcForm');

/** Window gia lap: chay script gui sang trinh duyet tren DOM gia lap */
function makeWindow(rootEl) {
  return {
    webContents: {
      executeJavaScript: (script) => runScript(script, rootEl),
    },
  };
}

/**
 * Bang tong hop "required container": co dong mau (khong co select) + cac dong duoc them moi.
 * `markFirst` = true -> cot LC dung tru cot loai container (truong hop cot LC o truong 4).
 */
function buildSummaryDom({ markFirst = false } = {}) {
  const root = new El('body');
  const block = new El('div', { classes: ['reqcnt_inf'] });
  const colBtn = new El('div', { classes: ['col_btn'] });
  const addBtn = new El('button');
  colBtn.appendChild(addBtn);

  // nut them dong theo onclick="NewShipContainer('form0');"
  const newShipBtn = new El('a', { attrs: { onclick: "NewShipContainer('form0');" } });

  const tbody = new El('tbody', { id: 'containerRows' });
  const templateRow = new El('tr');
  for (let i = 0; i < 5; i++) templateRow.appendChild(new El('td'));
  tbody.appendChild(templateRow);

  const table = new El('table');
  table.appendChild(tbody);
  block.appendChild(colBtn);
  block.appendChild(newShipBtn);
  block.appendChild(table);
  root.appendChild(block);

  const addedRows = [];
  const clicks = { add: 0, newShip: 0 };
  const createRow = () => {
    const row = new El('tr');
    for (let i = 0; i < 3; i++) row.appendChild(new El('td'));
    const select = new El('select');
    select.options = [new El('option', { value: '20GP', text: '20GP' }), new El('option', { value: '40HQ', text: '40HQ' })];
    select.value = '20GP';
    // cot LC: FCL (整箱) = False, LCL (拼箱) = True
    const markSelect = new El('select', { attrs: { name: 'Containers[abc-123].LCL' } });
    markSelect.options = [new El('option', { value: 'False', text: '整箱' }), new El('option', { value: 'True', text: '拼箱' })];
    markSelect.value = 'False';

    const typeTd = new El('td');
    typeTd.appendChild(select);
    const countTd = new El('td');
    countTd.appendChild(new El('input'));
    const markTd = new El('td');
    markTd.appendChild(markSelect);

    if (markFirst) {
      row.appendChild(markTd);
      row.appendChild(typeTd);
      row.appendChild(countTd);
    } else {
      row.appendChild(typeTd);
      row.appendChild(countTd);
      row.appendChild(markTd);
    }

    tbody.appendChild(row);
    addedRows.push(row);
    return row;
  };
  addBtn.onClick = () => { clicks.add += 1; createRow(); };
  newShipBtn.onClick = () => { clicks.newShip += 1; createRow(); };

  return {
    root,
    addedRows,
    clicks,
    getAddedRow: () => addedRows[0] || null,
    templateRow,
    addBtn,
    newShipBtn,
  };
}

/** Bang stuff container: 10 cot, cot 4 la select loai container */
function buildStuffDom() {
  const root = new El('body');
  const block = new El('div', { classes: ['container_inf'] });
  const btnWrap = new El('div');
  const addBtn = new El('button');
  btnWrap.appendChild(addBtn);

  const tbody = new El('tbody', { id: 'cntStuffRows' });
  const table = new El('table');
  table.appendChild(tbody);
  block.appendChild(btnWrap);
  block.appendChild(table);
  root.appendChild(block);

  let addedRow = null;
  addBtn.onClick = () => {
    addedRow = new El('tr');
    for (let i = 0; i < 3; i++) addedRow.appendChild(new El('td'));
    const select = new El('select');
    select.options = [new El('option', { value: '20GP', text: '20GP' }), new El('option', { value: '40HQ', text: '40HQ' })];
    select.value = '20GP';
    const td4 = new El('td');
    td4.appendChild(select);
    addedRow.appendChild(td4);
    // cot 5,6 la so container/seal, cot 7 khong co o nhap, cot 8,9,10 la so luong/tong/cai
    for (let idx = 5; idx <= 10; idx++) {
      const td = new El('td');
      if (idx !== 7) td.appendChild(new El('input'));
      addedRow.appendChild(td);
    }
    tbody.appendChild(addedRow);
  };

  return { root, getAddedRow: () => addedRow };
}

(async () => {
  // Case 1: script sinh ra phai parse duoc nhu JS binh thuong
  {
    const scripts = [];
    await cimcForm.fillRequiredContainerRows(
      { webContents: { executeJavaScript: async (s) => { scripts.push(s); return { ok: true }; } } },
      [{ cType: '40HQ', count: 1 }]
    );
    assert.equal(scripts.length, 1);
    assert.doesNotThrow(() => new Function(scripts[0]));
  }

  // Case 2: dong tong hop theo nhom cType + containerMark
  // - cung loai + cung containerMark -> 1 dong, so luong = so container cua nhom
  // - o LC nhan "True" (拼箱) hoac "False" (整箱)
  {
    const dom = buildSummaryDom();
    const result = await cimcForm.fillRequiredContainerRows(makeWindow(dom.root), [
      { cType: '40HQ', count: 2, lc: 'True' },
      { cType: '20GP', count: 1, lc: 'False' },
    ]);
    assert.equal(result.ok, true, `expected ok, got ${JSON.stringify(result)}`);
    assert.equal(dom.addedRows.length, 2, 'moi nhom phai la 1 dong rieng');
    assert.equal(dom.addedRows[0].querySelector('td:nth-child(4) select').value, '40HQ');
    assert.equal(dom.addedRows[0].querySelector('td:nth-child(5) input').value, '2');
    assert.equal(dom.addedRows[1].querySelector('td:nth-child(4) select').value, '20GP');
    assert.equal(dom.addedRows[1].querySelector('td:nth-child(5) input').value, '1');
    // o LC
    assert.equal(dom.addedRows[0].querySelector('td:nth-child(6) select').value, 'True');
    assert.equal(dom.addedRows[1].querySelector('td:nth-child(6) select').value, 'False');
    // dong mau phai giu nguyen
    assert.equal(dom.templateRow.querySelector('td:nth-child(4) select'), null);
  }

  // Case 3: dong thu 2 phai them bang nut NewShipContainer, khong ghi de dong truoc
  {
    const dom = buildSummaryDom();
    await cimcForm.fillRequiredContainerRows(makeWindow(dom.root), [
      { cType: '40HQ', count: 3, lc: 'False' },
      { cType: '20GP', count: 2, lc: 'True' },
    ]);
    assert.equal(dom.clicks.add, 1, 'dong dau dung nut them mac dinh');
    assert.equal(dom.clicks.newShip, 1, 'dong thu 2 dung nut NewShipContainer');
    assert.equal(dom.addedRows[0].querySelector('td:nth-child(5) input').value, '3');
    assert.equal(dom.addedRows[1].querySelector('td:nth-child(5) input').value, '2');
    assert.equal(dom.addedRows[0].querySelector('td:nth-child(6) select').value, 'False');
    assert.equal(dom.addedRows[1].querySelector('td:nth-child(6) select').value, 'True');
  }

  // Case 4: dong stuff - dien container vao dong vua them
  {
    const dom = buildStuffDom();
    const result = await cimcForm.fillContainers(makeWindow(dom.root), {
      containers: [
        { boxNub: 'TGHU1234567', sealNUb: 'SEAL001', cType: '40HQ', amount: '100', weight: '1500', volume: '3.5' },
      ],
    });
    // khong co bang tong hop trong DOM nay nen chi kiem tra phan stuff
    const row = dom.getAddedRow();
    assert.ok(row, 'a new stuff row must be added');
    assert.equal(row.querySelector('td:nth-child(4) select').value, '40HQ');
    assert.equal(row.querySelector('td:nth-child(5) input').value, 'TGHU1234567');
    assert.equal(row.querySelector('td:nth-child(6) input').value, 'SEAL001');
    assert.equal(row.querySelector('td:nth-child(8) input').value, '100');
    assert.equal(row.querySelector('td:nth-child(9) input').value, '1500');
    assert.equal(row.querySelector('td:nth-child(10) input').value, '3.5');
    assert.ok(
      result.failures.some((f) => f.includes('required container row failed')),
      `expected the summary row failure, got ${JSON.stringify(result.failures)}`
    );
  }

  // Case 5: nut them tai dung san (khong them dong moi) thi dung lai dong dang co
  {
    const dom = buildSummaryDom();
    // dong duoc dung san, nut them khong tao dong moi
    dom.addBtn.onClick = null;
    dom.templateRow.children.length = 0;
    for (let i = 0; i < 3; i++) dom.templateRow.appendChild(new El('td'));
    const select = new El('select');
    select.options = [new El('option', { value: '20GP', text: '20GP' }), new El('option', { value: '40HQ', text: '40HQ' })];
    select.value = '20GP';
    const td4 = new El('td');
    td4.appendChild(select);
    dom.templateRow.appendChild(td4);
    const td5 = new El('td');
    td5.appendChild(new El('input'));
    dom.templateRow.appendChild(td5);
    const td6 = new El('td');
    // o LC co ten kieu cu (".LC") van phai tim thay
    const markSelect = new El('select', { attrs: { name: 'Containers[abc-123].LC' } });
    markSelect.options = [new El('option', { value: 'False', text: '整箱' }), new El('option', { value: 'True', text: '拼箱' })];
    markSelect.value = 'False';
    td6.appendChild(markSelect);
    dom.templateRow.appendChild(td6);

    const result = await cimcForm.fillRequiredContainerRows(makeWindow(dom.root), [{ cType: '40HQ', count: 1, lc: 'True' }]);
    assert.equal(result.ok, true, `expected ok, got ${JSON.stringify(result)}`);
    assert.equal(dom.templateRow.querySelector('td:nth-child(4) select').value, '40HQ');
    assert.equal(dom.templateRow.querySelector('td:nth-child(5) input').value, '1');
    assert.equal(dom.templateRow.querySelector('td:nth-child(6) select').value, 'True');
  }

  // Case 6: cot LC dung tru cot loai container - khong duoc nham loai container voi LC
  {
    const dom = buildSummaryDom({ markFirst: true });
    const result = await cimcForm.fillRequiredContainerRows(makeWindow(dom.root), [
      { cType: '40HQ', count: 2, lc: 'True' },
    ]);
    assert.equal(result.ok, true, `expected ok, got ${JSON.stringify(result)}`);
    const row = dom.addedRows[0];
    assert.equal(row.querySelector('td:nth-child(4) select').value, 'True', 'cot 4 la LC');
    assert.equal(row.querySelector('td:nth-child(5) select').value, '40HQ', 'cot 5 la loai container');
    assert.equal(row.querySelector('td:nth-child(6) input').value, '2', 'cot 6 la so luong');
  }

  console.log('All cimcForm tests passed');
})();
