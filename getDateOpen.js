const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');
const axios = require('axios');

async function getDateOpen() {
    const latestFilePath = "./downloads/WK19.xlsx";
  
    if (!latestFilePath) {
      console.error('not found excel file');
      return;
    }
  
    const workbook = xlsx.readFile(latestFilePath);
    const sheetNames = workbook.SheetNames;
    const firstSheetName = sheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    const jsonData = xlsx.utils.sheet_to_json(worksheet, { header: 1 });
    console.log(jsonData);
    const result = [];
  
    for (let j = 2; j < jsonData[0].length; j++) {
      for (let i = 4; i < jsonData.length; i++) {
        const row = jsonData[i];
        const shipData = row[j];
        let parts = [];
        if (typeof shipData === 'string') {
          parts = shipData.split("\n");
        }
        //get shipName
        const shipName = parts[0];
        let route = '';
        let vessel = '';
        let voyage = '';
        if (typeof shipName === 'string') {
          const match = shipName.match(/^([A-Z0-9/]+)\s+(.+?)\s+([A-Z]*\d+[A-Z]*)$/);
          if (match) {
            route = match[1].trim();
            vessel = match[2].trim();
            voyage = match[3].trim();
          }
        }
  
        //get remark
        const remark = parts[1];
        let type = '';
        let dateDanger = '';
        if (typeof remark === 'string') {
          if (remark.includes('非普货')) {
            type = 'false';
  
            const dateMatch = remark.match(/(\d+\/\d+)/);
            if (dateMatch) {
              dateDanger = dateMatch[0];
            }
          }
          if (remark.includes('只接非普货')) {
            type = 'true';
          }
        }
  
        //get date
        const datedata = jsonData[3][j];
        const date = datedata.split(" ")[1].replace(/[()]/g, '');

        if (shipName && remark && type !== '' && vessel !== '') {
          result.push({ route, vessel, voyage, date, shipName, type, dateDanger });
        }
      }
    }

    fs.writeFile('./data.txt', JSON.stringify(result, null, 2), (err) => {
      if (err) {
        console.error('Error writing to file', err);
      } else {
        console.log('Data written to file successfully');
      }
    });
    return result;
  }
  
module.exports = {
    getDateOpen
}
