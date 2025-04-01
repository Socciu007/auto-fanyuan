const axios = require('axios');
const fs = require('fs');
const { BrowserWindow } = require('electron');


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

  async function getJsondata1() {
    const base64 = await getImageAsBase64()
    const json = await geminiConvertImage(base64)
    await getJsondata(json)
  }
  
  module.exports = {
    getJsondata1
  };
  