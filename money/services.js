const axios = require('axios');

// Get information of order for manifest feature
const getOrderInfo = async (oid, blNo) => {
  try {
    const res = await axios.get(`https://www.dadaex.cn/api/vn/insight/manifest?id=${oid}&blNo=${blNo}`);
    if (res.data.status !== 1) {
      return null;
    }
    return res.data.data;
  } catch (error) {
    console.error('Error fetching order:', error);
    return null;
  }
}

// Get manifest list
const getManifestList = async () => {
  try {
    const response = await axios.get(`https://www.dadaex.cn/api/vn/insight/manifests`);
    return response.data;
  } catch (error) {
    console.error('Error fetching manifest list:', error);
    return null;
  }
}

module.exports = {
  getOrderInfo,
  getManifestList
}