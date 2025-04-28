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

async function sendVGM() {
  const blNo = document.getElementById('blNo').value;
  const file = document.getElementById('file').files[0];

  try {
    await window.electronAPI.sendVGM(blNo, file?.path);
    // const fileResult = await window.electronAPI.uploadFile(file.path);
  } catch (error) {
    alert('Error: ' + error.message);
  }
}

async function submitSI(blNo) {
  // const blNo = document.getElementById('blNo').value;
  try {
    await window.electronAPI.submitSI(blNo);
  } catch (error) {
    alert('Error: ' + error.message);
  }
}

async function manifest() {
  const blNo = document.getElementById('blNo').value;

  try {
    await window.electronAPI.manifest(blNo);
  } catch (error) {
    alert('Error: ' + error.message);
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

async function swb() {
  const blNo = document.getElementById('blNo').value;
  try {
    await window.electronAPI.swb(blNo);
  } catch (error) {
    alert('Error: ' + error.message);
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
        
        // Kiểm tra số lượng hàng sau khi render
        const rowCount = table.getElementsByTagName('tr').length;
        console.log(`Success render ${rowCount} orders`);
        
    } catch (error) {
        console.error('Error when render data:', error);
        const table = document.getElementById('bookingKMTC');
        table.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 20px; color: red;">Error when render data</td></tr>';
    }
}

async function renderSubmitSI() {
  return new Promise(async (resolve, reject) => {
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
          <td><button onclick="submitSI('${order.sea_order.blNo}')">Submit</button></td>
        `;
        table.appendChild(row);
      });
      resolve();
    } catch (error) {
      console.error('Error rendering Submit SI:', error);
      reject(error);
    }
  });
}

function reloadSubmitSI() {
  // Hiển thị trạng thái loading
  const loadingIndicator = document.getElementById('submitSILoadingIndicator');
  const reloadBtn = document.getElementById('reloadSubmitSIBtn');
  
  loadingIndicator.style.display = 'inline';
  reloadBtn.disabled = true;
  
  // Xóa dữ liệu hiện tại trong bảng
  const submitSIList = document.getElementById('submitSIList');
  submitSIList.innerHTML = '<tr><td colspan="3" style="text-align: center;">Loading data...</td></tr>';
  
  // Gọi hàm renderSubmitSI
  renderSubmitSI().finally(() => {
    // Ẩn trạng thái loading khi hoàn thành
    loadingIndicator.style.display = 'none';
    reloadBtn.disabled = false;
  });
}

// Export hàm để sử dụng trong HTML
window.renderBookingKMTC = renderBookingKMTC;
window.renderSubmitSI = renderSubmitSI;
window.reloadSubmitSI = reloadSubmitSI;
