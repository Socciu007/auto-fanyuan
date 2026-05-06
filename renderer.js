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
    const ebNo = document.getElementById('ebNo').value;
    const blNo = document.getElementById('blNo').value;
    if (!ebNo || !blNo) {
      alert('EB No. and BL No. are required');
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

      await window.electronAPI.manifest(ebNo, blNo);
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
    const ebNo = document.getElementById('ebNo').value;
    const blNo = document.getElementById('blNo').value;
    if (!ebNo || !blNo) {
      alert('EB No. and BL No. are required');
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

      await window.electronAPI.cimc(ebNo, blNo);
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