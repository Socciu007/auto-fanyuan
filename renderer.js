async function orderKMTC(ebNo) {
  if (!ebNo) {
    alert('EB No. is required');
    return;
  }
  try { 
    const button = document.querySelector(`button[onclick="orderKMTC('${ebNo}')"]`);
    if (button) {
      console.log(button.style.backgroundColor);
      const status = button.style.backgroundColor === 'rgb(244, 67, 54)'; 
      
      if (status) {
        const confirmResult = confirm('您确定要下订单吗？');
        if (!confirmResult) {
          return;
        }
      }
      
      button.classList.add('loading');
      button.disabled = true;
      
      await window.electronAPI.orderKMTC(ebNo);

      button.classList.remove('loading');
      button.disabled = false;
      
    }
  } catch (error) {
    alert('Error: ' + error.message);

    const button = document.querySelector(`button[onclick="orderKMTC('${ebNo}')"]`);
    if (button) {
      button.classList.remove('loading');
      button.disabled = false;
    }
  }
}

async function sendMailOverload() {
  const ebNo = document.getElementById('ebNo').value;
  if (!ebNo) {
    alert('EB No. is required');
    return;
  }
  try {
    await window.electronAPI.sendMailOverload(ebNo);
  } catch (error) {
    alert('Error: ' + error.message);
  }
}

async function changeOrder() {
  const blNo = document.getElementById('blNo').value;
  if (!blNo) {
    alert('BL No. is required');
    return;
  }
  try {
    await window.electronAPI.changeOrder(blNo);
  } catch (error) {
    alert('Error: ' + error.message);
  }
}

async function checkingOrder() {
  const blNo = document.getElementById('blNo').value;
  if (!blNo) {
    alert('BL No. is required');
    return;
  }
  try {
    await window.electronAPI.checkingOrder(blNo);
  } catch (error) {
    alert('Error: ' + error.message);
  }
}

async function cancelBooking() {
  const blNo = document.getElementById('blNo').value;
  if (!blNo) {
    alert('BL No. is required');
    return;
  }
  try {
    await window.electronAPI.cancelBooking(blNo);
  } catch (error) {
    alert('Error: ' + error.message);
  }
}

async function mailEquipmentFullContainer() {
  const blNo = document.getElementById('blNo').value;
  if (!blNo) {
    alert('BL No. is required');
    return;
  }
  try {
    await window.electronAPI.mailEquipmentFullContainer(blNo);
  } catch (error) {
    alert('Error: ' + error.message);
  }
}

async function sendVGM(blNo) {
  try {
    const button = document.querySelector(`button[onclick="sendVGM('${blNo}')"]`);
    if (button) {
      console.log(button.style.backgroundColor);
      const status = button.style.backgroundColor === 'rgb(244, 67, 54)'; 
      
      if (status) {
        const confirmResult = confirm('您确定要下订单吗？');
        if (!confirmResult) {
          return;
        }
      }
      
      button.classList.add('loading');
      button.disabled = true;

      await window.electronAPI.sendVGM(blNo);
      await renderVGM();

      button.classList.remove('loading');
      button.disabled = false;
    }
  } catch (error) {
    alert('Error: ' + error.message);

    const button = document.querySelector(`button[onclick="sendVGM('${blNo}')"]`);
    if (button) {
      button.classList.remove('loading');
      button.disabled = false;
    }
  }
}

async function submitSI(blNo) {
  // const blNo = document.getElementById('blNo').value;
  try {
    const button = document.querySelector(`button[onclick="submitSI('${blNo}')"]`);
    if (button) {
      console.log(button.style.backgroundColor);
      const status = button.style.backgroundColor === 'rgb(244, 67, 54)'; 
      
      if (status) {
        const confirmResult = confirm('您确定要下订单吗？');
        if (!confirmResult) {
          return;
        }
      }
      
      button.classList.add('loading');
      button.disabled = true;

      await window.electronAPI.submitSI(blNo);
      await renderSubmitSI();
      console.log('submitSI success');

      button.classList.remove('loading');
      button.disabled = false;
    }
  } catch (error) {
    alert('Error: ' + error.message);

    const button = document.querySelector(`button[onclick="submitSI('${blNo}')"]`);
    if (button) {
      button.classList.remove('loading');
      button.disabled = false;
    }
  }
}

// Manifest
async function manifest() {
  try {
    const button = document.querySelector(`button[onclick="manifest()"]`);
    const blNo = document.getElementById('blmNo').value;
    if (!blNo) {
      alert('B/L No. is required');
      return;
    }
    if (button) {
      console.log(button.style.backgroundColor);
      const statusButton = button.style.backgroundColor === 'rgb(244, 67, 54)'; 
      
      if (statusButton) {
        const confirmResult = confirm('您确定要下订单吗？');
        if (!confirmResult) {
          return;
        }
      }
      
      button.classList.add('loading');
      button.disabled = true;

      await window.electronAPI.manifest(blNo);
      console.log('manifest success');

      button.classList.remove('loading');
      button.disabled = false;
    }
  } catch (error) {
    alert('Error: ' + error.message);
    const button = document.querySelector(`button[onclick="manifest()"]`);
    if (button) {
      button.classList.remove('loading');
      button.disabled = false;
    }
  }
}

// CIMC
async function cimc() {
  try {
    const button = document.querySelector(`button[onclick="cimc()"]`);
    const blNo = document.getElementById('blmNo').value;
    if (!blNo) {
      alert('BL No. is required');
      return;
    }
    if (button) {
      console.log(button.style.backgroundColor);
      const statusButton = button.style.backgroundColor === 'rgb(244, 67, 54)'; 
      
      if (statusButton) {
        const confirmResult = confirm('您确定要下订单吗？');
        if (!confirmResult) {
          return;
        }
      }
      
      button.classList.add('loading');  
      button.disabled = true;

      await window.electronAPI.cimc(blNo);
      // await updateManifest(1);
      console.log('cimc success');

      button.classList.remove('loading');
      button.disabled = false;
    }
  } catch (error) {
    alert('Error: ' + error.message);
    const button = document.querySelector(`button[onclick="cimc()"]`);
    if (button) {
      button.classList.remove('loading');
      button.disabled = false;
    }
  }
}

function resetData() {
  const file = document.getElementById('file');
  file.value = '';
  const blNo = document.getElementById('blNo');
  blNo.value = '';
  const ebNo = document.getElementById('ebNo');
  ebNo.value = '';
  file.dispatchEvent(new Event('change'));
  blNo.dispatchEvent(new Event('change'));
  ebNo.dispatchEvent(new Event('change'));
}

async function swb(blNo) {
  try {
    const button = document.querySelector(`button[onclick="swb('${blNo}')"]`);
    if (button) {
      console.log(button.style.backgroundColor);
      const status = button.style.backgroundColor === 'rgb(244, 67, 54)'; 
      
      if (status) {
        const confirmResult = confirm('您确定要下订单吗？');
        if (!confirmResult) {
          return;
        }
      }
      
      button.classList.add('loading');
      button.disabled = true;

      await window.electronAPI.swb(blNo);
      await renderSWB();
      console.log('swb success');

      button.classList.remove('loading');
      button.disabled = false;
    }
  } catch (error) {
    alert('Error: ' + error.message);
    const button = document.querySelector(`button[onclick="swb('${blNo}')"]`);
    if (button) {
      button.classList.remove('loading');
      button.disabled = false;
    }
  }
}

async function sendMailPrice() {
  const scheduleTime = document.getElementById('scheduleTime').value;
  if (!scheduleTime) {
    alert('ETD is required');
    return;
  }
  try {
    await window.electronAPI.sendMailPrice(scheduleTime);
  } catch (error) {
    alert('Error: ' + error.message);
  }
}

async function renderBookingKMTC() {
    try {
      const table = document.getElementById('bookingKMTC');
      table.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 20px;">Loading data...</td></tr>';
      
      const orders = await window.electronAPI.getBookingKMTC(1);
      
      if (!orders || orders.length === 0) {
          table.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 20px;">No data</td></tr>';
          return;
      }
      
      table.innerHTML = '';
      orders.forEach(order => {
          const row = document.createElement('tr');
          row.innerHTML = `
              <td>${order.ebNo}</td>
              <td>${order.startPort}</td>
              <td>${order.endPort}</td>
              <td>${order.vessel}</td>
              <td>${order.voyage}</td>
              <td>${order.dateBooking || 'Not found'}</td>
              <td>
                <button onclick="orderKMTC('${order.ebNo}')" style="
                  background-color: ${order.status ? '#4CAF50' : '#f44336'};
                  border: none;
                  color: white;
                  padding: 8px 16px;
                  text-align: center;
                  text-decoration: none;
                  display: inline-block;
                  font-size: 14px;
                  margin: 4px 2px;
                  cursor: pointer;
                  border-radius: 4px;
                  transition: all 0.3s ease;
                  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                "onmouseover="this.style.backgroundColor='${order.status ? '#4CAF50' : '#f44336'}'; this.style.transform='translateY(-1px)'; this.style.boxShadow='0 4px 8px rgba(0,0,0,0.2)'" 
                onmouseout="this.style.backgroundColor='${order.status ? '#4CAF50' : '#f44336'}'; this.style.transform='translateY(0)'; this.style.boxShadow='0 2px 4px rgba(0,0,0,0.1)'">订单</button>
              </td>
          `;
          table.appendChild(row);
      });
      
      const rowCount = table.getElementsByTagName('tr').length;
      console.log(`Success render ${rowCount} orders`);
    } catch (error) {
      console.error('Error when render data:', error);
      const table = document.getElementById('bookingKMTC');
      table.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 20px; color: red;">Error when render data</td></tr>';
    }
}

async function renderSubmitSI() {
  try {
    const table = document.getElementById('submitSIList');
    table.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 20px;">Loading data...</td></tr>';
    const orders = await window.electronAPI.getKmtcOrder();
    console.log(orders);
    if (!orders || orders?.length === 0) {
      table.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 20px;">No data</td></tr>';
      return;
    }
    table.innerHTML = '';
    orders.forEach(order => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${order.sea_order.ebNo}</td>
        <td>${order.sea_order.blNo}</td>
        <td>
          <button onclick="submitSI('${order.sea_order.blNo}')">
            提交
          </button>
        </td>
      `;
      table.appendChild(row);
    });
  } catch (error) {
    console.error('Error rendering Submit SI:', error);
    const table = document.getElementById('submitSIList');
    table.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 20px; color: red;">Error when render data</td></tr>';
  }
}

async function renderVGM() {
  try {
    const table = document.getElementById('vgmList');
    table.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 20px;">Loading data...</td></tr>';
    const orders = await window.electronAPI.getVGMDataList();
    if (!orders || orders?.length === 0) {
      table.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 20px;">No data</td></tr>';
      return;
    }
    table.innerHTML = '';
    orders.forEach(order => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${order.ebNo}</td>
        <td>${order.blNo}</td>
        <td>
          <button onclick="sendVGM('${order.blNo}')">
            提交
          </button>
        </td>
      `;
      table.appendChild(row);
    });
  } catch (error) {
    console.error('Error rendering VGM:', error);
    const table = document.getElementById('vgmList');
    table.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 20px; color: red;">Error when render data</td></tr>';
  }
}

async function renderManifest(page = 1, limit = 10) {
  try {
    const table = document.getElementById('manifestList');
    table.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 20px;">Loading data...</td></tr>';
    const orders = await window.electronAPI.getManifestDataList(page, limit);
    if (!orders || orders?.length === 0) {
      table.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 20px;">No data</td></tr>';
      return;
    }
    table.innerHTML = '';
    orders.forEach((order, index) => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${order.ebNo}</td>
        <td>${order.blNo}</td>
        <td>${order.status === 3 ? '发送失败' : 
        order.status === 1 ? '已发送' : 
        order.status === 2 ? '发送成功' : '未发送'}</td>
        <td>
          <button onclick="manifest('${order.ebNo}', '${order.blNo}', '${order.sobid}')">
            提交
          </button>
        </td>
        <td>
          <button onclick="cimc('${order.ebNo}', '${order.blNo}', '${order.sobid}')">
            CIMC
          </button>
        </td>
      `;
      table.appendChild(row);
    });
  } catch (error) {
    console.error('Error rendering Manifest:', error);
    const table = document.getElementById('manifestList');
    table.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 20px; color: red;">Error when render data</td></tr>';
  }
}

// const renderPaginationManifest = async (currentPage = 1) => {
//   const totalPages = 10
//   const container = document.getElementById("paginationManifest")
//   container.innerHTML = ""

//   // Prev
//   const prev = document.createElement("button")
//   prev.innerText = "←"
//   prev.disabled = currentPage === 1
//   prev.onclick = () => {
//     currentPage--
//     updateManifest(currentPage)
//   }
//   container.appendChild(prev)

//   // Pages
//   for (let i = 1; i <= totalPages; i++) {
//     const btn = document.createElement("button")
//     btn.innerText = i
//     if (i === currentPage) btn.classList.add("active")

//     btn.onclick = () => {
//       currentPage = i
//       updateManifest(currentPage)
//     }

//     container.appendChild(btn)
//   }

//   // Next
//   const next = document.createElement("button")
//   next.innerText = "→"
//   next.disabled = currentPage === totalPages
//   next.onclick = () => {
//     currentPage++
//     updateManifest(currentPage)
//   }
//   container.appendChild(next)
// }

async function updateManifest(currentPage = 1) {
  await renderManifest(currentPage, 10);
  // await renderPaginationManifest(currentPage);
}

async function searchEbNo() {
  const ebNo = document.getElementById('ebNo').value.trim();
  const select = document.getElementById('ladingNub');

  // Reset select options
  select.innerHTML = '<option value=""></option>';

  if (!ebNo) {
      alert('Please enter EB No to search.');
      return;
  }

  try {
      const response = await fetch(`http://localhost:3001/vn/seaOrder/getLadingNub?ebNo=${ebNo}`);
      console.log(response);
      if (!response.ok) throw new Error('API error');

      const results = await response.json();
      const dataArray = JSON.parse(results.data.ladingNub);
      let data = [];
      data.push({
        id: results.data.blNo,
        text: results.data.blNo
      });
      data.push(
        ...dataArray.map(item => ({
        id: item,
        text: item
      })));
      console.log(data);

      if (data.length === 0) {
        const opt = document.createElement('option');
        opt.text = 'No result found';
        opt.disabled = true;
        select.appendChild(opt);
      } else {
        select.innerHTML = '<option value="">-- Select --</option>';
        data.forEach(item => {
            const opt = document.createElement('option');
            opt.value = item.id;
            opt.text = item.text;
            select.appendChild(opt);
        });
      }
  } catch (error) {
      console.error('Search error:', error);
      alert('Failed to fetch EB results.');
  }
}

async function renderSWB() {
  try {
    const table = document.getElementById('swbList');
    table.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 20px;">Loading data...</td></tr>';
    const orders = await window.electronAPI.getSWBDataList();
    if (!orders || orders?.length === 0) {
      table.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 20px;">No data</td></tr>';
      return;
    }
    table.innerHTML = '';
    orders.forEach(order => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${order.ebNo}</td>
        <td>${order.blNo}</td>
        <td>
          <button onclick="swb('${order.blNo}')">
            提交
          </button>
        </td>
      `;
      table.appendChild(row);
    });
  } catch (error) {
    console.error('Error rendering SWB:', error);
    const table = document.getElementById('swbList');
    table.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 20px; color: red;">Error when render data</td></tr>';
  }
}

async function orderIAL(ebNo) {
  if (!ebNo) {
    alert('EB No. is required');
    return;
  }
  try {
    const button = document.querySelector(`button[onclick="orderIAL('${ebNo}')"]`);
    if (button) {
      button.classList.add('loading');
      button.disabled = true;

      await window.electronAPI.orderIAL(ebNo);

      button.classList.remove('loading');
      button.disabled = false;
    }
  } catch (error) {
    alert('Error: ' + error.message);
    const button = document.querySelector(`button[onclick="orderIAL('${ebNo}')"]`);
    if (button) {
      button.classList.remove('loading');
      button.disabled = false;
    }
  }
}

async function renderBookingIAL() {
  try {
    const table = document.getElementById('bookingIAL');
    table.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 20px;">Loading data...</td></tr>';
    
    const orders = await window.electronAPI.getBookingIAL(1);
    
    if (!orders || orders.length === 0) {
        table.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 20px;">No data</td></tr>';
        return;
    }
    
    table.innerHTML = '';
    orders.forEach(order => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${order.ebNo}</td>
            <td>${order.startPort}</td>
            <td>${order.endPort}</td>
            <td>${order.vessel}</td>
            <td>${order.voyage}</td>
            <td>
              <button onclick="orderIAL('${order.ebNo}')" style="
                background-color: #4CAF50;
                border: none;
                color: white;
                padding: 8px 16px;
                text-align: center;
                text-decoration: none;
                display: inline-block;
                font-size: 14px;
                margin: 4px 2px;
                cursor: pointer;
                border-radius: 4px;
              ">订单</button>
            </td>
        `;
        table.appendChild(row);
    });
  } catch (error) {
    console.error('Error when render IAL data:', error);
    const table = document.getElementById('bookingIAL');
    table.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 20px; color: red;">Error when render data</td></tr>';
  }
}

window.renderBookingKMTC = renderBookingKMTC;
window.renderSubmitSI = renderSubmitSI;
window.renderVGM = renderVGM;
window.updateManifest = updateManifest;
window.renderSWB = renderSWB;
window.renderBookingIAL = renderBookingIAL;
window.orderIAL = orderIAL;

// === File Upload Tab ===
const MAX_FILE_BYTES = 50 * 1024 * 1024; // 50 MB
const MAX_FILES_PER_BATCH = 10;
const fileHistory = [];
const selectedFiles = [];

let allowedMime = null;
async function loadAllowedMime() {
  if (!allowedMime) {
    try {
      allowedMime = await window.electronAPI.getAllowedMime();
    } catch (err) {
      // Fallback: use the historical list to avoid breaking on a transient preload error.
      allowedMime = [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel',
        'application/pdf',
        'image/png',
        'image/jpeg',
      ];
    }
  }
  return allowedMime;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function fmtTime(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function statusBadgeHtml(status) {
  const map = { uploading: '#3498db', success: '#27ae60', error: '#e74c3c' };
  const label = { uploading: 'Uploading', success: 'Success', error: 'Error' }[status] || status;
  return `<span style="display:inline-block;padding:2px 8px;border-radius:10px;background:${map[status] || '#999'};color:white;font-size:12px;">${label}</span>`;
}

function newId() {
  return `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function renderSelectedList() {
  const list = document.getElementById('selectedList');
  const container = document.getElementById('selectedContainer');
  const chooseBtn = document.getElementById('chooseFilesBtn');
  if (!list || !container) return;
  container.style.display = '';

  // Disable the paperclip button when the cap is reached
  if (chooseBtn) {
    const atCap = selectedFiles.length >= MAX_FILES_PER_BATCH;
    chooseBtn.disabled = atCap;
    chooseBtn.title = atCap ? `Maximum ${MAX_FILES_PER_BATCH} files selected` : 'Choose files';
    chooseBtn.setAttribute('aria-label', atCap ? `Maximum ${MAX_FILES_PER_BATCH} files selected` : 'Choose files');
  }

  // Show red warning when at cap (reuse the same atCap check)
  const capWarn = document.getElementById('selectedCapWarning');
  if (capWarn) {
    capWarn.style.display = (selectedFiles.length >= MAX_FILES_PER_BATCH) ? '' : 'none';
  }

  // Show the Clear button when more than 1 file is selected
  const clearSelectedBtn = document.getElementById('clearSelectedBtn');
  if (clearSelectedBtn) {
    clearSelectedBtn.style.display = selectedFiles.length > 1 ? '' : 'none';
  }

  if (selectedFiles.length === 0) {
    list.innerHTML = '<li style="color:#888; padding:6px 0;">No files selected</li>';
    return;
  }
  list.innerHTML = selectedFiles.map((f) => `
    <li style="display: flex; gap: 12px; padding: 6px 0; border-bottom: 1px solid #eee; align-items: center;">
      <span style="flex: 1; text-align: left;">${escapeHtml(f.name)}</span>
      <span style="width: 90px; text-align: right;">${fmtSize(f.sizeBytes)}</span>
      <button style="background: #e74c3c;" data-row-id="${escapeHtml(f.id)}" class="file-remove-btn file-remove-selected">Delete</button>
    </li>
  `).join('');
}

function renderFileHistory() {
  const tbody = document.getElementById('fileHistoryBody');
  const container = document.getElementById('historyContainer');
  if (!tbody || !container) return;
  container.style.display = '';

  // Show the Clear All button when 2+ rows are present (always evaluated, even when empty)
  const clearBtn = document.getElementById('clearHistoryBtn');
  if (clearBtn) {
    clearBtn.style.display = fileHistory.length >= 2 ? '' : 'none';
  }

  if (fileHistory.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" style="color:#888; padding:20px; text-align:center;">No data</td></tr>';
    const ind = document.getElementById('fileLoadingIndicator');
    if (ind) ind.style.display = 'none';
    return;
  }
  tbody.innerHTML = fileHistory.map((row, i) => `
    <tr>
      <td>${i + 1}</td>
      <td style="text-align:left;">${escapeHtml(row.name)}</td>
      <td>${fmtSize(row.sizeBytes)}</td>
      <td>${row.time}</td>
      <td>${statusBadgeHtml(row.status)}</td>
      <td style="text-align:left;color:#c0392b;">${escapeHtml(row.message || '')}</td>
      <td><button style="background:#e74c3c;" data-row-id="${escapeHtml(row.id)}" class="file-remove-btn file-remove-history">Delete</button></td>
    </tr>
  `).join('');
  const ind = document.getElementById('fileLoadingIndicator');
  if (ind) ind.style.display = fileHistory.some(r => r.status === 'uploading') ? 'inline' : 'none';
}

function removeSelectedFile(id) {
  const idx = selectedFiles.findIndex(f => f.id === id);
  if (idx >= 0) selectedFiles.splice(idx, 1);
  renderSelectedList();
}

function removeHistoryRow(id) {
  const idx = fileHistory.findIndex(r => r.id === id);
  if (idx >= 0) fileHistory.splice(idx, 1);
  renderFileHistory();
}

function clearHistoryAll() {
  if (fileHistory.length === 0) return;
  if (!confirm(`Clear all ${fileHistory.length} entries from history?`)) return;
  fileHistory.length = 0;
  renderFileHistory();
}

function clearSelectedAll() {
  if (selectedFiles.length === 0) return;
  selectedFiles.length = 0;
  renderSelectedList();
}

async function chooseFilesOnly() {
  if (selectedFiles.length >= MAX_FILES_PER_BATCH) {
    alert(`You can only select up to ${MAX_FILES_PER_BATCH} files. Please remove some before adding more.`);
    return;
  }
  let result;
  try {
    result = await window.electronAPI.chooseFiles();
  } catch (err) {
    alert('Error opening file dialog: ' + (err && err.message ? err.message : String(err)));
    return;
  }
  if (!result || !result.files || result.files.length === 0) return;

  const remaining = MAX_FILES_PER_BATCH - selectedFiles.length;
  let files = result.files.slice(0, remaining);
  if (result.files.length > remaining) {
    alert(`You already have ${selectedFiles.length} file(s) selected (max ${MAX_FILES_PER_BATCH}). Only the first ${remaining} were added; the rest were dropped.`);
  }

  // Detect duplicates against already-selected files (by filesystem path)
  const duplicates = files
    .filter((f) => selectedFiles.some((s) => s.path === f.path))
    .map((f) => f.name);
  if (duplicates.length > 0) {
    alert(`The following file(s) are already in your selection and will not be added again:\n- ${duplicates.join('\n- ')}`);
    files = files.filter((f) => !selectedFiles.some((s) => s.path === f.path));
  }

  // Pre-validate locally so we don't even show bad files in the Selected list.
  const allowedMimeList = await loadAllowedMime();
  for (const f of files) {
    const IMAGE_MAX = 10 * 1024 * 1024;
    const PDF_MAX = 30 * 1024 * 1024;
    let maxBytes, maxLabel;
    if (f.mime === 'image/png' || f.mime === 'image/jpeg') {
      maxBytes = IMAGE_MAX;
      maxLabel = '10 MB';
    } else if (f.mime === 'application/pdf') {
      maxBytes = PDF_MAX;
      maxLabel = '30 MB';
    } else {
      maxBytes = MAX_FILE_BYTES;
      maxLabel = '50 MB';
    }
    if (f.size > maxBytes) {
      alert(`"${f.name}" exceeds ${maxLabel} (file type: ${f.mime}) and was skipped.`);
      continue;
    }
    if (!f.mime || !allowedMimeList.includes(f.mime)) {
      alert(`"${f.name}" has an unsupported file type and was skipped.`);
      continue;
    }
    selectedFiles.push({
      id: newId(),
      name: f.name,
      sizeBytes: f.size,
      mime: f.mime,
      path: f.path,
    });
  }
  renderSelectedList();
}

async function uploadSelectedFiles() {
  if (selectedFiles.length === 0) return;

  // Snapshot the files to upload and pre-create history rows with status 'uploading'.
  const ind = document.getElementById('fileLoadingIndicator');
  if (ind) ind.style.display = 'inline';
  const uploadBtn = document.getElementById('uploadSelectedBtn');
  if (uploadBtn) uploadBtn.disabled = true;

  const snapshot = selectedFiles.slice();
  for (const f of snapshot) {
    fileHistory.push({
      id: f.id,
      name: f.name,
      sizeBytes: f.sizeBytes,
      time: fmtTime(new Date()),
      status: 'uploading',
      message: '',
    });
  }
  // Clear the Selected list immediately so the user knows the action is in flight.
  selectedFiles.length = 0;
  renderSelectedList();
  renderFileHistory();

  let ipcResults;
  try {
    ipcResults = await window.electronAPI.uploadFiles(
      snapshot.map(f => ({ rowId: f.id, path: f.path, name: f.name, size: f.sizeBytes, mime: f.mime }))
    );
  } catch (err) {
    const msg = (err && err.message) ? err.message : String(err);
    for (const f of snapshot) {
      const row = fileHistory.find(r => r.id === f.id);
      if (row && row.status === 'uploading') {
        row.status = 'error';
        row.message = `Error: ${msg}`;
      }
    }
    if (ind) ind.style.display = 'none';
    if (uploadBtn) uploadBtn.disabled = false;
    renderFileHistory();
    return;
  }

  // Reconcile by id.
  for (const r of ipcResults) {
    const row = fileHistory.find(x => x.id === r.rowId && x.status === 'uploading');
    if (!row) continue;
    row.status = r.status === 1 ? 'success' : 'error';
    row.message = r.message || '';
  }
  if (ind) ind.style.display = 'none';
  if (uploadBtn) uploadBtn.disabled = false;
  renderFileHistory();
}

// Event delegation: distinct buttons for selected-list vs history.
document.addEventListener('click', (ev) => {
  const t = ev.target;
  if (!t || !t.classList) return;
  const id = t.getAttribute && t.getAttribute('data-row-id');
  if (!id) return;
  if (t.classList.contains('file-remove-selected')) {
    removeSelectedFile(id);
  } else if (t.classList.contains('file-remove-history')) {
    removeHistoryRow(id);
  }
});

document.addEventListener('DOMContentLoaded', () => {
  renderSelectedList();
  renderFileHistory();
  loadAllowedMime();
});