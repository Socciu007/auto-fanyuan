const axios = require('axios');
const fs = require('fs');
const { BrowserWindow, session } = require('electron');
const path = require('node:path')
const xlsx = require('xlsx');
const { ipcMain } = require('electron');


async function getJsondata(jsonString) {
  const cleanedJsonString = jsonString.replace('```json', '').replace('```', '');
  data = cleanedJsonString;
  fs.writeFileSync('jsondata.json', data);
}

async function getImageAsBase64(url = "https://mp.weixin.qq.com/s/8zU7UBVgCGFbMB_8Stp-aQ") {
  const hiddenWindow = new BrowserWindow({
    width: 800,
    height: 600,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });
  hiddenWindow.loadURL(url);
  try {
    await new Promise(resolve => {
      hiddenWindow.webContents.once('did-finish-load', resolve);
    });
    const imageUrl = await hiddenWindow.webContents.executeJavaScript(`
        document.getElementsByClassName('rich_pages wxw-img js_insertlocalimg')[0].src
      `);
    console.log(imageUrl);
    await new Promise(resolve => setTimeout(resolve, 2000));
    const response = await axios.get(imageUrl, {
      responseType: 'arraybuffer'
    });
    const base64 = Buffer.from(response.data, 'binary').toString('base64');
    fs.writeFileSync("response.json", base64)
    return base64;
  } catch (error) {
    console.error('Error converting image to base64:', error);
    return null;
  }
}

async function geminiConvertImage(base64) {
  try {
    console.log("Converting image to JSON...");
    const response = await axios.post(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent',
      {
        "contents": [
          {
            "parts": [
              {
                "text": "Hãy phân tích bảng trong ảnh và chuyển đổi thành JSON với format như sau: {\"serviceCode\": \"KTX\", \"vesselName\": \"KMTC TOKYO\", \"voyageOut\": \"2504S\", \"shaETD\": \"2025-3-11\", \"rvETD\": \"2025-3-22\", \"eirOpenDate\": \"2025-3-10\", \"remark\": null}. Chỉ trả về JSON, không kèm text giải thích."
              },
              {
                "inlineData": {
                  "mimeType": "image/jpeg",
                  "data": base64
                }
              }
            ]
          }
        ]
      },
      {
        params: {
          key: 'AIzaSyCKqWNdYS5Fl5PRk7vAPkvh3Llt3Y2HfHM'
        },
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );
    console.log("JSON converted successfully:", response.data.candidates[0].content.parts[0].text);
    return response.data.candidates[0].content.parts[0].text;
  } catch (error) {
    console.error('Error calling Gemini API:', error.response?.data || error.message);
    throw error;
  }
}

async function autoDowloadExcel() {
  try {
    console.log("Đang mở cửa sổ KMTC Notice...");
    const KMTCNotice = new BrowserWindow({
      width: 1500,
      height: 800,
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        nodeIntegration: false,
        contextIsolation: true
      },
    });
    KMTCNotice.loadURL('https://www.ekmtc.com/index.html#/common/notice');

    // Thêm xử lý IPC để lưu nội dung
    ipcMain.handle('save-downloaded-content', async (event, content) => {
      await saveDownloadedContent(content);
    });

    session.defaultSession.on('will-download', (event, item, webContents) => {
      const downloadDir = path.join(__dirname, 'downloads');
      
      // Tạo tên file duy nhất bằng cách thêm timestamp
      const originalFilename = item.getFilename();
      const fileExtension = path.extname(originalFilename);
      const fileNameWithoutExt = path.basename(originalFilename, fileExtension);
      const timestamp = new Date().getTime();
      const uniqueFilename = `${fileNameWithoutExt}_${timestamp}${fileExtension}`;
      const filePath = path.join(downloadDir, uniqueFilename);

      if (!fs.existsSync(downloadDir)) {
        fs.mkdirSync(downloadDir);
      }

      item.setSavePath(filePath);

      item.once('done', (event, state) => {
        if (state === 'completed') {
          console.log('Download successfully:', uniqueFilename);
        } else {
          console.log(`Download failed: ${state}`);
        }
      });
    });

    await new Promise(resolve => setTimeout(resolve, 5000));
    await dowloadExcel(KMTCNotice);

    return true;
  } catch (error) {
    console.error('Error downloading KMTC notice:', error);
    return false;
  }
}

// Hàm để đọc danh sách nội dung đã tải từ file txt
async function readDownloadedContents() {
  const contentsFilePath = path.join(__dirname, 'downloaded_contents.txt');
  if (!fs.existsSync(contentsFilePath)) {
    fs.writeFileSync(contentsFilePath, '', 'utf8');
    return [];
  }
  const content = fs.readFileSync(contentsFilePath, 'utf8');
  return content.split('\n').filter(item => item.trim() !== '');
}

// Hàm để lưu nội dung mới vào file txt
async function saveDownloadedContent(content) {
  const contentsFilePath = path.join(__dirname, 'downloaded_contents.txt');
  fs.appendFileSync(contentsFilePath, content + '\n', 'utf8');
}

async function dowloadExcel(KMTCNotice) {
  try {
    // Đọc danh sách nội dung đã tải
    const downloadedContents = await readDownloadedContents();
    
    await KMTCNotice.webContents.executeJavaScript(`
      (async function() {
        const excelPost = document.querySelectorAll("a");
        const excelLink = Array.from(excelPost).filter(a => a.textContent.includes("KMTC SHA 2025")); 
        
        for (const link of excelLink) {
          const content = link.textContent.trim();
          
          // Kiểm tra xem nội dung đã được tải chưa
          if (${JSON.stringify(downloadedContents)}.includes(content)) {
            console.log('Nội dung đã được tải trước đó:', content);
            continue;
          }
          
          link.click();
          await new Promise(resolve => setTimeout(resolve, 5000));
          const links = Array.from(document.querySelectorAll("a"))
            .filter(a => a.textContent.endsWith(".xlsx"));
          if (links.length > 0) {
            // Lưu nội dung trước khi click
            await window.electronAPI.saveDownloadedContent(content);
            links[0].click();
          }
        } 
      })();
    `);
  } catch (error) {
    console.error('Error executing JavaScript:', error);
  }
}

const downloadsDir = path.join(__dirname, 'downloads');

async function readExcelFile() {
  try {
    const excelFiles = fs.readdirSync(downloadsDir)
      .filter(file => file.endsWith('.xlsx'))
      .sort((a, b) => {
        const statA = fs.statSync(path.join(downloadsDir, a));
        const statB = fs.statSync(path.join(downloadsDir, b));
        return statB.ctime.getTime() - statA.ctime.getTime();
      });
    
    if (excelFiles.length === 0) {
      console.log('not found file excel in downloads');
      return null;
    }
    console.log('List of Excel files:', excelFiles);

    const allData = [];
    
    for (const file of excelFiles) {
      const workbook = xlsx.readFile(path.join(downloadsDir, file));
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      
      let currentRow = 6;
      
      while (true) {
        const cellValue = sheet[`B${currentRow}`]?.v;
        if (cellValue === undefined || cellValue === null) {
          break;
        }
        allData.push(cellValue);
        currentRow++;
      }
    }
    
    console.log("Total data read:", allData.length);
    return allData;
  } catch (error) {
    console.error('Error reading Excel file:', error);
    return null;
  }
}

async function getKMTCNotice() {
  try {
    const data = await readExcelFile();
    if (!data || data.length === 0) {
      console.error("No data to analyze");
      return null;
    }
    const changeKeywords = ['替代', '更新', '变更', '变更为', '船名航次变更为', '船名航次更新为','更改'];
    const filteredLines = data.filter(line =>
      changeKeywords.some(keyword => line.includes(keyword))
    );
    console.log("Lines with vessel name changes:", filteredLines);
    if (filteredLines.length === 0) {
      console.log("No change information found");
      return null;
    }
    console.log("Sending filtered data to Gemini API...");
    const response = await axios.post(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent',
      {
        "contents": [
          {
            "parts": [
              {
                "text": "Hãy phân tích dữ liệu trong mảng sau: " + filteredLines + ". Trả về kết quả những tàu nào bị thay đổi tên tàu và mã tàu và ngày thay đổi theo mẫu sau, chú ý chỉ viết tên tàu bằng tiếng anh và sẽ có nhiều cách viết khác nhau ví dụ 替代, 更新, 变更 ...: {\"oldVessel\":oldVessel, \"oldVoyage\": oldVoyage, \"newVessel\": newVessel, \"newVoyage\": newVoyage, \"dateChange\": DD/MM}. Chỉ trả về JSON, không kèm text giải thích."
              }
            ]
          }
        ]
      },
      {
        params: {
          key: 'AIzaSyCKqWNdYS5Fl5PRk7vAPkvh3Llt3Y2HfHM'
        },
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );
    const jsonData = response.data.candidates[0].content.parts[0].text.replace(/```json/g, '').replace(/```/g, '');
    const dataconvert = JSON.parse(jsonData);
    try {
      const res = await axios.post("http://localhost:3001/vn/changekmtc/postChangeKMTC", {
        data: dataconvert
      });
      console.log(res.data);
      return res.data;
    } catch (error) {
      console.error('Error calling localhost API:', error.message);
      return false;
    }
  } catch (error) {
    console.error('Error calling Gemini API:', error.response?.data || error.message);
    throw error;
  }
}

async function getJsondata1() {
  const base64 = await getImageAsBase64()
  const json = await geminiConvertImage(base64)
  await getJsondata(json)
}

module.exports = {
  getJsondata1,
  getKMTCNotice,
  autoDowloadExcel,
  readExcelFile
};
