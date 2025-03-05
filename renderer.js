async function orderKMTC() {
  const ebNo = document.getElementById('ebNo').value;
  if(!ebNo) {
    alert('EB No. is required');
    return;
  }
  try {
    const orderResult = await window.electronAPI.orderKMTC(ebNo);
    if (orderResult.success) {
      alert('Order successfully!');
    } else {
      alert('Order failed!');
    }
  } catch (error) {
    alert('Error: ' + error.message);
  }
}

async function checkingOrder() {
  const blNo = document.getElementById('blNo').value;
  if(!blNo) {
    alert('BL No. is required');
    return;
  }
  try {
    const checkingResult = await window.electronAPI.checkingOrder(blNo);
    if (checkingResult.success) {
      alert('Checking successfully!');
    } else {
      alert('Checking failed!');
    }
  } catch (error) {
    alert('Error: ' + error.message);
  }
}

async function cancelBooking() {
  const blNo = document.getElementById('blNo').value;
  if(!blNo) {
    alert('BL No. is required');
    return;
  }
  try {
    await window.electronAPI.cancelBooking(blNo);
  } catch (error) {
    alert('Error: ' + error.message);
  }
}

async function sendVGM() {
  const blNo = document.getElementById('blNo').value;
  const file = document.getElementById('file').files[0];

  if(!blNo) {
    alert('BL No. is required');
    return;
  }
  
  try {
      const blNoResult = await window.electronAPI.sendVGM(blNo, file?.path);
      // const fileResult = await window.electronAPI.uploadFile(file.path);
      
      if (blNoResult.success) {
          alert('Submitted successfully!');
      } else {
          alert('Submission failed!');
      }
  } catch (error) {
      alert('Error: ' + error.message);
  }
}

async function submitSI() {
  const blNo = document.getElementById('blNo').value;
  const file = document.getElementById('file').files[0];

  if(!blNo) {
    alert('BL No. is required');
    return;
  }

  try {
      const blNoResult = await window.electronAPI.submitSI(blNo, file?.path);
      if (blNoResult.success) {
          alert('Submitted successfully!');
      } else {
          alert('Submission failed!');
      }
  } catch (error) {
      alert('Error: ' + error.message);
  }
}

async function manifest() {
  const blNo = document.getElementById('blNo').value;
  // if(!blNo) {
  //   alert('BL No. is required');
  //   return;
  // }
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
  file.dispatchEvent(new Event('change'));
  blNo.dispatchEvent(new Event('change'));
}
