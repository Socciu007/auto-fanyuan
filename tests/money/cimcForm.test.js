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

/** Bang tong hop "required container": co dong mau (khong co select) + dong duoc them moi */
function buildSummaryDom() {
  const root = new El('body');
  const block = new El('div', { classes: ['reqcnt_inf'] });
  const colBtn = new El('div', { classes: ['col_btn'] });
  const addBtn = new El('button');
  colBtn.appendChild(addBtn);

  const tbody = new El('tbody', { id: 'containerRows' });
  const templateRow = new El('tr');
  for (let i = 0; i < 5; i++) templateRow.appendChild(new El('td'));
  tbody.appendChild(templateRow);

  const table = new El('table');
  table.appendChild(tbody);
  block.appendChild(colBtn);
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
    const td5 = new El('td');
    const input = new El('input');
    td5.appendChild(input);
    addedRow.appendChild(td5);
    tbody.appendChild(addedRow);
  };

  return { root, getAddedRow: () => addedRow, templateRow, addBtn };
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
    await cimcForm.fillRequiredContainerRow(
      { webContents: { executeJavaScript: async (s) => { scripts.push(s); return { ok: true }; } } },
      [{ cType: '40HQ' }]
    );
    assert.equal(scripts.length, 1);
    assert.doesNotThrow(() => new Function(scripts[0]));
  }

  // Case 2: dong tong hop - phai bo qua dong mau va dien dung dong vua them
  {
    const dom = buildSummaryDom();
    const result = await cimcForm.fillRequiredContainerRow(makeWindow(dom.root), [
      { cType: '40HQ' },
      { cType: '40GP' },
    ]);
    assert.equal(result.ok, true, `expected ok, got ${JSON.stringify(result)}`);
    const row = dom.getAddedRow();
    assert.ok(row, 'a new row must be added');
    const select = row.querySelector('td:nth-child(4) select');
    assert.equal(select.value, '40HQ');
    const count = row.querySelector('td:nth-child(5) input');
    assert.equal(count.value, '2');
    // dong mau phai giu nguyen
    assert.equal(dom.templateRow.querySelector('td:nth-child(4) select'), null);
  }

  // Case 3: dong stuff - dien container vao dong vua them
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

  // Case 4: nut them tai dung san (khong them dong moi) thi dung lai dong dang co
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

    const result = await cimcForm.fillRequiredContainerRow(makeWindow(dom.root), [{ cType: '40HQ' }]);
    assert.equal(result.ok, true, `expected ok, got ${JSON.stringify(result)}`);
    assert.equal(dom.templateRow.querySelector('td:nth-child(4) select').value, '40HQ');
    assert.equal(dom.templateRow.querySelector('td:nth-child(5) input').value, '1');
  }

  console.log('All cimcForm tests passed');
})();
