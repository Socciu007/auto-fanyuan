const { executeAction } = require('../utils');
const { groupContainersByType } = require('./cimcData');

// Selector dùng chung cho các ô tra cứu (lookup popup) của CIMC
const LKP_GRID = '#gridtable1 > tbody > tr';
const LKP_GRID_CODE = `${LKP_GRID} > td:nth-child(2)`;
const LKP_GRID_COUNTRY = `${LKP_GRID} > td:nth-child(3)`;

/** Chuyển sang số, trả undefined nếu giá trị không hợp lệ */
function toNumber(value) {
  if (value === undefined || value === null || value === '') return undefined;
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
}

/** Chạy một nhóm op trong 1 lần executeJavaScript */
async function runFormOps(window, ops, delayTime = 200) {
  // bỏ qua op không có giá trị để không ghi "undefined" vào form
  const validOps = (ops || []).filter(
    (op) => !(op.op === 'input' || op.op === 'select') || op.content !== undefined
  );
  if (!validOps.length) return { ok: true, results: [] };
  const result = await executeAction({ type: 'form-ops-in-iframe', ops: validOps }, delayTime, window);
  return result || { ok: false, results: [] };
}

/** Gom danh sách op lỗi để báo cáo */
function collectFailures(result) {
  return (result?.results || [])
    .filter((r) => !r.ok)
    .map((r) => `${r.op} ${r.selector}${r.error ? ` (${r.error})` : ''}`);
}

/** Tra cứu 1 giá trị qua popup lưới của CIMC */
async function selectFromLookup(window, { selector, selector2, content, content1 }) {
  const ok = await executeAction({
    type: 'click-element-in-iframe-and-select-option-2',
    selector,
    selector2,
    content,
    content1,
  }, 300, window);
  return { ok: ok !== false, failures: ok === false ? [`lookup ${selector}`] : [] };
}

/** Bước 1: số khách hàng + số bill hãng tàu */
async function fillBookingHeader(window, data, blNo) {
  const billNo = blNo || data?.blNumber;
  const result = await runFormOps(window, [
    { op: 'input', selector: '#CustomerNo', content: billNo },
    { op: 'input', selector: '#CarrierBillNo', content: billNo },
  ]);
  return { ok: result.ok, failures: collectFailures(result) };
}

/** Bước 2: chọn tàu + chuyến */
async function selectVoyage(window, data) {
  const { ok, failures } = await selectFromLookup(window, {
    selector: '#VoyageName',
    selector2: '#updateLkpList table > tbody > tr > td:nth-child(2)',
    content: data?.voyage,
    content1: data?.shipName,
  });
  return { ok, failures };
}

/** Bước 3: cảng + điều khoản thanh toán */
async function selectPorts(window, data, blNo) {
  const failures = [];

  const dest = await selectFromLookup(window, {
    selector: '#DestName_Ship',
    selector2: LKP_GRID_CODE,
    content: data?.destPort,
    content1: data?.destPort,
  });
  failures.push(...dest.failures);

  const pod = await selectFromLookup(window, {
    selector: '#PODName_Ship',
    selector2: LKP_GRID_CODE,
    content: data?.podPort,
    content1: data?.podPort,
  });
  failures.push(...pod.failures);

  const payAt = await selectFromLookup(window, {
    selector: '#PayAtName',
    selector2: LKP_GRID_CODE,
    content: data?.payAtName,
    content1: data?.payAtCode,
  });
  failures.push(...payAt.failures);

  const ops = [{ op: 'select', selector: '#PaymentType', content: data?.paymentType }];
  if (blNo?.includes('KMTC')) {
    ops.push({ op: 'select', selector: '#BillReleaseType', content: '2' });
  }
  const formOps = await runFormOps(window, ops);
  failures.push(...collectFailures(formOps));

  return { ok: failures.length === 0, failures };
}

/** Bước 4: người gửi / người nhận / người được thông báo */
async function fillParties(window, data) {
  const failures = [];

  for (const party of data?.parties || []) {
    const formOps = await runFormOps(window, [
      { op: 'input', selector: `#${party.role}`, content: party.name },
      { op: 'input', selector: `#${party.role}Address`, content: party.address },
      { op: 'input', selector: `#${party.role}Tele`, content: party.phone },
    ]);
    failures.push(...collectFailures(formOps));

    const country = await selectFromLookup(window, {
      selector: `#${party.role}CountryCodeValue`,
      selector2: LKP_GRID_COUNTRY,
      content: party.country,
      content1: party.country,
    });
    failures.push(...country.failures);
  }

  return { ok: failures.length === 0, failures };
}

/** Bước 5: hàng hoá + cờ hàng nguy hiểm */
async function fillGoods(window, data) {
  const failures = [];
  const goods = data?.goods?.[0];
  if (!goods) {
    return { ok: false, failures: ['goods: no cargo information in the order'] };
  }

  const isDanger = Boolean(goods.cargoType && goods.sign && goods.exigencyName && goods.exigencyPhone);

  if (isDanger) {
    // bật cờ hàng nguy hiểm trước, các trường chi tiết chỉ hiện khi cờ bật
    const flagOps = await runFormOps(window, [
      { op: 'input', selector: '#IsDangerQd', content: '1' },
    ]);
    failures.push(...collectFailures(flagOps));

    const dangerNo = String(goods.name || '').slice(-4);
    const lookup = await selectFromLookup(window, {
      selector: '#DGCargoNoValue',
      selector2: LKP_GRID_CODE,
      content: dangerNo,
      content1: dangerNo,
    });
    failures.push(...lookup.failures);

    const dangerOps = await runFormOps(window, [
      { op: 'input', selector: '#Cargos_0__DGCargoSort', content: goods.sign },
      { op: 'input', selector: '#Cargos_0__DangerContactName', content: goods.exigencyName },
      { op: 'input', selector: '#Cargos_0__ContratTel', content: goods.exigencyPhone },
    ]);
    failures.push(...collectFailures(dangerOps));
  } else {
    const normalOps = await runFormOps(window, [
      { op: 'input', selector: '#IsDangerQd', content: '0' },
    ]);
    failures.push(...collectFailures(normalOps));
  }

  const cargoOps = await runFormOps(window, [
    { op: 'input', selector: '#Cargos_0__Marks', content: goods.shantou },
    { op: 'input', selector: '#Cargos_0__CargoDesc', content: goods.name },
    { op: 'input', selector: '#Cargos_0__QTY', content: toNumber(goods.amount) },
    { op: 'input', selector: '#Cargos_0__QTYUnit', content: goods.unit },
    { op: 'input', selector: '#Cargos_0__Weight', content: toNumber(goods.weight) },
    { op: 'input', selector: '#Cargos_0__Cube', content: toNumber(goods.volume) },
  ]);
  failures.push(...collectFailures(cargoOps));

  return { ok: failures.length === 0, failures };
}

/**
 * Thêm 1 dòng container trong bảng "stuff" rồi điền vào dòng vừa thêm.
 * Tự nhận diện dòng mới bằng cách so sánh với các dòng trước khi bấm nút thêm,
 * nên hoạt động được cả khi form thêm dòng lên trên hoặc xuống dưới.
 */
async function addAndFillStuffRow(window, container) {
  return window.webContents.executeJavaScript(`
    (async () => {
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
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
      const findEl = (selector) => {
        for (const d of getAllDocs()) {
          const el = d.querySelector(selector);
          if (el) return el;
        }
        return null;
      };
      const getRows = () => {
        const table = findEl('#cntStuffRows');
        if (!table) return [];
        const direct = Array.from(table.children).filter(el => el.tagName === 'TR');
        return direct.length ? direct : Array.from(table.querySelectorAll('tr'));
      };
      // ô chọn loại container: ưu tiên select ở cột 4, sau đó mới tìm select/input bất kỳ trong dòng
      const findTypeEl = (row) =>
        row.querySelector('td:nth-child(4) select') ||
        row.querySelector('td:nth-child(4) input') ||
        row.querySelector('select') ||
        null;
      const setValue = (el, value) => {
        if (!el) return false;
        const val = String(value === undefined || value === null ? '' : value);
        if (el.tagName === 'SELECT') {
          el.value = val;
          if (el.value !== val && el.options) {
            const target = val.trim().toLowerCase();
            const opt = Array.from(el.options).find(o =>
              (o.textContent || '').trim().toLowerCase() === target ||
              (o.value || '').trim().toLowerCase() === target
            );
            if (opt) el.value = opt.value;
          }
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        } else {
          el.value = val;
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('blur', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        }
        return true;
      };

      try {
        const addBtn = findEl('.container_inf > div > button:nth-child(1)');
        if (!addBtn) return { ok: false, error: 'add-button-not-found' };

        const rowsBefore = getRows();
        addBtn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
        addBtn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
        addBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));

        // cho them 1 dong moi vao bang
        const deadline = Date.now() + 8000;
        while (Date.now() < deadline && getRows().length <= rowsBefore.length) {
          await sleep(150);
        }

        const rows = getRows();
        // uu tien dong moi nhat (khac voi cac dong truoc do), fallback dong dang trong
        let target = rows.find(row => !rowsBefore.includes(row));
        if (!target) {
          const isEmpty = (row) => {
            const input = row.querySelector('td:nth-child(5) > input');
            return !!input && !String(input.value || '').trim();
          };
          target = rows.find(isEmpty) || rows[rows.length - 1];
        }
        if (!target) return { ok: false, error: 'stuff-row-not-found' };

        // moi truong co nhieu cach: dung selector cu the truoc, khong tim thay moi fallback
        const fields = [
          { name: 'container type', el: findTypeEl(target), value: ${JSON.stringify(container.cType)} },
          { name: 'box number', el: target.querySelector('td:nth-child(5) input'), value: ${JSON.stringify(container.boxNub)} },
          { name: 'seal number', el: target.querySelector('td:nth-child(6) input'), value: ${JSON.stringify(container.sealNUb)} },
          { name: 'quantity', el: target.querySelector('td:nth-child(8) input'), value: ${JSON.stringify(container.amount)} },
          { name: 'weight', el: target.querySelector('td:nth-child(9) input'), value: ${JSON.stringify(container.weight)} },
          { name: 'volume', el: target.querySelector('td:nth-child(10) input'), value: ${JSON.stringify(container.volume)} },
        ];
        const missing = [];
        for (const field of fields) {
          if (!field.el) { missing.push(field.name); continue; }
          setValue(field.el, field.value);
        }

        return {
          ok: missing.length === 0,
          error: missing.length ? \`missing fields: \${missing.join(', ')}\` : undefined,
          rowCount: rows.length,
        };
      } catch (err) {
        return { ok: false, error: String(err && err.message ? err.message : err) };
      }
    })();
  `);
}

/**
 * Điền các dòng tổng hợp "required container" (bảng #containerRows).
 * Mỗi nhóm container cùng loại + cùng containerMark chiếm 1 dòng:
 * loại container + số lượng của nhóm + LC (True = 拼箱, False = 整箱).
 * Dòng đầu dùng nút thêm mặc định của bảng, các dòng sau dùng
 * [onclick="NewShipContainer('form0');"] để thêm dòng mới.
 * Không hardcode `tr:nth-child(1)` vì bảng có dòng mẫu ở trên,
 * tự nhận diện dòng vừa thêm (khác các dòng trước) rồi mới tìm ô chọn/ô nhập.
 */
async function fillRequiredContainerRows(window, groups) {
  const payload = JSON.stringify(
    (groups || []).map((group) => ({
      type: group?.cType ?? '',
      count: group?.count ?? 0,
      lc: group?.lc ?? (group?.containerMark === true ? 'True' : 'False'),
    }))
  );
  return window.webContents.executeJavaScript(`
    (async () => {
      const groups = ${payload};
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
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
      const findEl = (selector) => {
        for (const d of getAllDocs()) {
          const el = d.querySelector(selector);
          if (el) return el;
        }
        return null;
      };
      const getRows = () => {
        const table = findEl('#containerRows');
        if (!table) return [];
        const direct = Array.from(table.children).filter(el => el.tagName === 'TR');
        return direct.length ? direct : Array.from(table.querySelectorAll('tr'));
      };
      // o LC (FCL/LCL): select co ten ket thuc bang ".LC" hoac ".LCL", vi du Containers[xxx].LCL
      const isMarkEl = (el) => {
        const name = el.getAttribute('name') || '';
        return name.endsWith('.LCL') || name.endsWith('.LC');
      };
      const findMarkEl = (row) => {
        for (const el of Array.from(row.querySelectorAll('select'))) {
          if (isMarkEl(el)) return el;
        }
        for (const el of Array.from(row.querySelectorAll('input'))) {
          if (isMarkEl(el)) return el;
        }
        return null;
      };
      // o chon loai container: uu tien select o cot 4, sau do moi fallback
      // (bo qua o LC de khong nham nhung khac loai container)
      const findTypeEl = (row) => {
        const inCol4 = row.querySelector('td:nth-child(4) select');
        if (inCol4 && !isMarkEl(inCol4)) return inCol4;
        const inCol4Input = row.querySelector('td:nth-child(4) input');
        if (inCol4Input && !isMarkEl(inCol4Input)) return inCol4Input;
        for (const el of Array.from(row.querySelectorAll('select'))) {
          if (!isMarkEl(el)) return el;
        }
        return null;
      };
      // o so luong: uu tien input o cot 5, sau do moi fallback
      const findCountEl = (row) => {
        const inCol5 = row.querySelector('td:nth-child(5) input');
        if (inCol5 && !isMarkEl(inCol5)) return inCol5;
        const inputs = Array.from(row.querySelectorAll('input')).filter(el => !isMarkEl(el));
        if (inputs.length) return inputs[0];
        const inCol5Select = row.querySelector('td:nth-child(5) select');
        if (inCol5Select && !isMarkEl(inCol5Select)) return inCol5Select;
        for (const el of Array.from(row.querySelectorAll('select'))) {
          if (!isMarkEl(el)) return el;
        }
        return null;
      };
      const isUsable = (row) => !!findTypeEl(row) && !!findCountEl(row);
      const setValue = (el, value) => {
        if (!el) return { ok: false, actual: '' };
        const val = String(value === undefined || value === null ? '' : value);
        if (el.tagName === 'SELECT') {
          el.value = val;
          if (el.value !== val && el.options) {
            const target = val.trim().toLowerCase();
            const opt = Array.from(el.options).find(o =>
              (o.textContent || '').trim().toLowerCase() === target ||
              (o.value || '').trim().toLowerCase() === target
            );
            if (opt) el.value = opt.value;
          }
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
          const selected = el.selectedOptions && el.selectedOptions[0];
          const text = selected ? (selected.textContent || '').trim().toLowerCase() : '';
          return {
            ok: true,
            actual: String(el.value || ''),
            matched: String(el.value || '').trim().toLowerCase() === val.trim().toLowerCase() || text === val.trim().toLowerCase(),
          };
        }
        el.value = val;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('blur', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return { ok: true, actual: String(el.value || ''), matched: String(el.value || '').trim() === val.trim() };
      };
      const clickEl = (el) => {
        el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
        el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
        el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
      };
      // nut them mac dinh cua bang tong hop
      const findAddBtn = () => findEl('.reqcnt_inf > .col_btn > button:nth-child(1)');
      // nut them dong theo onclick="NewShipContainer('form0');"
      const findNewShipBtn = () => {
        for (const d of getAllDocs()) {
          for (const el of Array.from(d.querySelectorAll('[onclick]'))) {
            const attr = el.getAttribute('onclick') || '';
            if (attr.indexOf('NewShipContainer') !== -1) return el;
          }
        }
        return null;
      };

      try {
        if (!groups.length) return { ok: true, rows: [], rowCount: getRows().length };

        const errors = [];
        const filled = [];

        for (let i = 0; i < groups.length; i++) {
          const group = groups[i];
          const rowsBefore = getRows();

          // dong dau dung nut them mac dinh, cac dong sau them bang NewShipContainer
          const trigger = i === 0 ? (findAddBtn() || findNewShipBtn()) : (findNewShipBtn() || findAddBtn());
          if (!trigger) {
            errors.push('add-button-not-found');
            break;
          }
          clickEl(trigger);

          // cho dong moi render ra (dong co duoc dung de nhap gia tri)
          const deadline = Date.now() + 10000;
          let target = null;
          while (Date.now() < deadline) {
            const rows = getRows();
            // uu tien dong vua them
            target = rows.find(row => !rowsBefore.includes(row) && isUsable(row)) || null;
            if (target) break;
            // nut them tai dung dong cu -> khong can cho them la (chi ap dung cho dong dau)
            if (i === 0 && rows.length <= rowsBefore.length && rows.some(isUsable)) break;
            await sleep(150);
          }

          const rows = getRows();
          if (!target) {
            const usable = rows.filter(isUsable);
            // dong dau: dung lai dong dang co; cac dong sau bat buoc phai la dong moi
            target = i === 0 ? (usable[usable.length - 1] || null) : null;
          }
          if (!target) {
            errors.push('summary-row-not-found');
            break;
          }

          const typeEl = findTypeEl(target);
          const countEl = findCountEl(target);
          const markEl = findMarkEl(target);
          const typeResult = setValue(typeEl, group.type);
          const countResult = setValue(countEl, group.count);
          const markResult = setValue(markEl, group.lc);

          if (!typeEl) errors.push('container type control not found');
          else if (!typeResult.matched) errors.push(\`container type did not match (got "\${typeResult.actual}")\`);
          if (!countEl) errors.push('container count control not found');
          else if (!countResult.matched) errors.push(\`container count did not match (got "\${countResult.actual}")\`);
          if (!markEl) errors.push('container mark (LC) control not found');
          else if (!markResult.matched) errors.push(\`container mark did not match (got "\${markResult.actual}")\`);

          filled.push({ type: typeResult.actual, count: countResult.actual, lc: markResult.actual });
        }

        return {
          ok: errors.length === 0,
          error: errors.length ? errors.join('; ') : undefined,
          rowCount: getRows().length,
          rows: filled,
        };
      } catch (err) {
        return { ok: false, error: String(err && err.message ? err.message : err) };
      }
    })();
  `);
}

/** Bước 6: điền các container + dòng tổng hợp "required container" */
async function fillContainers(window, data) {
  const failures = [];
  const containers = data?.containers || [];
  if (!containers.length) {
    return { ok: false, failures: ['containers: no container information in the order'] };
  }

  for (const container of containers) {
    const result = await addAndFillStuffRow(window, container);
    if (!result?.ok) {
      failures.push(`container ${container.boxNub || '(no box number)'} failed - ${result?.error || 'unknown error'}`);
    }
  }

  // Gom container theo loai: cung loai -> 1 dong tong hop (type + so luong cua nhom)
  const groups = groupContainersByType(containers);
  const summary = await fillRequiredContainerRows(window, groups);
  if (!summary?.ok) {
    failures.push(`required container row failed - ${summary?.error || 'unknown error'}`);
  }

  return { ok: failures.length === 0, failures };
}

module.exports = {
  fillBookingHeader,
  selectVoyage,
  selectPorts,
  fillParties,
  fillGoods,
  fillContainers,
  fillRequiredContainerRows,
};
