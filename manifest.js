const { executeAction, getCaptchacode, checkLogin } = require('./utils');
// const { delay } = require('./utils');
const dotenv = require('dotenv');

dotenv.config();

async function loginAgency(window) {
    const isLogin = await checkLogin(window);
    if (isLogin) {
        console.log('Already logged in');
        return;
    }
    const captchaImg = await executeAction({ type: 'get-attribute', selector: '.el-col.el-col-6 img', attribute: 'src' }, 1000, window);
    const base64img = captchaImg.split(',')[1];
    // console.log('captchaImg', captchaImg);
    const captchaCode = await getCaptchacode(base64img);
    console.log('captchaCode', captchaCode);
    
    const loginActions = [
        { type: 'html-input', selector: 'input[placeholder="请输入用户名"]', content: process.env.AGENCY_ID },
        { type: 'html-input', selector: '#password', content: process.env.AGENCY_PASSWORD },
        { type: 'html-input', selector: 'input[placeholder="验证码"]', content: captchaCode },
        { type: 'html-click', selector: '.login-button' },
    ];
    for (const action of loginActions) {
        await executeAction(action, 1000, window);
    }
    console.log('Login website agency successfully');
}

module.exports = {
    loginAgency
}