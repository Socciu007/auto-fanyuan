async function orderKMTC() {
  const ebNo = document.getElementById('ebNo').value;
  if (!ebNo) {
    alert('EB No. is required');
    return;
  }
  try { 
    await window.electronAPI.orderKMTC(ebNo);
  } catch (error) {
    alert('Error: ' + error.message);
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

async function submitSI() {
  const blNo = document.getElementById('blNo').value;
  const file = document.getElementById('file').files[0];

  try {
    await window.electronAPI.submitSI(blNo, file?.path);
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
        const orders = await window.electronAPI.getBookingKMTC(3);
        if (!orders) {
            console.log('No orders found');
            return;
        }
        const table = document.getElementById('bookingKMTC');
        table.innerHTML = '';
        orders.forEach(order => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${order.ebNo}</td>
                <td>${order.startPort}</td>
                <td>${order.transPort}</td>
                <td>${order.endPort}</td>
                <td>${order.endPortPier || ''}</td>
                <td>${order.vessel}</td>
                <td>${order.voyage}</td>
                <td>${order.containerInfo}</td>
            `;
            table.appendChild(row);
        });
    } catch (error) {
        console.error('Error rendering booking KMTC:', error);
    }
}

async function renderSubmitSI() {
  const table = document.getElementById('submitSIList');
  table.innerHTML = '';
  const orders = await window.electronAPI.getBookingKMTC(5);
  orders.forEach(order => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${order.ebNo}</td>
      <td>${order.blNo}</td>
      <td><button onclick="submitSI(${order.blNo})">Submit</button></td>
    `;
    table.appendChild(row);
  });
}
// Export hàm để sử dụng trong HTML
window.renderBookingKMTC = renderBookingKMTC;
window.renderSubmitSI = renderSubmitSI;
