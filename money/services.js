const axios = require('axios');

// Get information of order for manifest feature
const getOrderInfo = async (ebNo) => {
  try {
    const response = await axios.get(`https://www.dadaex.cn/api/seaOrder/detailurlcomp?ebId=${ebNo}&type=1`);
    return response.data;
  } catch (error) {
    console.error('Error fetching order:', error);
    return null;
  }
}

module.exports = {
  getOrderInfo
}