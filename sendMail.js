const { BrowserWindow, ipcMain } = require('electron');
const nodemailer = require('nodemailer');
let emailWindow = null;

function createEmailWindow(emailData) {
    if (emailWindow) {
        emailWindow.focus();
        return;
    }

    emailWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        webPreferences: {
            preload: __dirname + '/preload.js'
        }
    });

    emailWindow.loadFile('sendMail.html');

    emailWindow.webContents.once('did-finish-load', () => {
        emailWindow.webContents.send('set-email-data', emailData);
    });

    emailWindow.on('closed', () => {
        emailWindow = null;
    });
}

ipcMain.on('send-email', async (event, emailData) => {
    const transport = nodemailer.createTransport({
        host: 'smtp.mxhichina.com',
        port: 465,
        secure: true,
        auth: {
            user: 'cqb@sfyf.cn',
            pass: 'Aa123456@#'
        }
    });
    try {
        const mailOptions = {
            from: 'cqb@sfyf.cn',
            to: emailData.to,
            subject: emailData.subject,
            text: emailData.text
        };
        await transport.sendMail(mailOptions);
        event.reply('email-sent', 'Email sent successfully!');
    } catch (error) {
        event.reply('email-error', 'Error sending email: ' + error.message);
    }
});

async function sendEmailfullOrder(order) {
    let endPortText = order.endPort;
    if (order.endPort === 'PORT KELANG' && order.endPortPier) {
        endPortText += ` ${order.endPortPier}`;
    }
    let receiveMail = '';
    if (order.routeCode === 'KCM3' || order.routeCode === 'KCM4' || order.routeCode === 'KCM' || order.routeCode === 'KMSK/S' || order.routeCode === 'FEM/S') {
        receiveMail = 'Ms. Xia Yan';
    } else if (order.routeCode === 'CKI/N' || order.routeCode === 'FEM/N' || order.routeCode === 'INS' || order.routeCode === 'ISS1' || order.routeCode === 'ISS2') {
        receiveMail = 'Ms. Grace Li';
    } else if (order.routeCode === 'AIM2' || order.routeCode === 'AIS3' || order.routeCode === 'AIS4' || order.routeCode === 'FME' || order.routeCode === 'FME2' || order.routeCode === 'GCS') {
        receiveMail = 'Ms. Ada Shen';
    } else if (order.routeCode === 'CH1' || order.routeCode === 'CHINA1' || order.routeCode === 'CKI/S' || order.routeCode === 'CVI' || order.routeCode === 'EAX' || order.routeCode === 'KSH') {
        receiveMail = 'Ms. Bonnie Zhao';
    } else if (order.routeCode === 'ANX' || order.routeCode === 'CHT' || order.routeCode === 'CVT' || order.routeCode === 'KTX' || order.routeCode === 'VTX' || order.routeCode === 'VTX3') {
        receiveMail = 'Ms. Lydia Shen';
    } else if (order.routeCode === 'CJ1' || order.routeCode === 'CNS3' || order.routeCode === 'KMSK/N' || order.routeCode === 'NBS' || order.routeCode === 'NCS' || order.routeCode === 'NTP') {
        receiveMail = 'Mr. Daniel Ji';
    } else {
        console.log("Not found email address");
        return;
    }
    const grossWeightText = parseInt(order.grossWeight) === 0 ? '' : `实际货重: ${order.grossWeight}kgs`;
    createEmailWindow({
        to: receiveMail,
        subject: `申请舱位: ${order.routeCode} ${order.vessel} ${order.voyage} ${endPortText} ${order.containerInfo.summary}`,
        text: `Dear KMTC,\n\n${order.routeCode} ${order.vessel} ${order.voyage}\n\n麻烦帮忙看下这条船是否可以加放一票\n${endPortText} ${order.containerInfo.summary} ${grossWeightText}\n\n谢谢~`
    });
}

module.exports = {
    createEmailWindow,
    sendEmailfullOrder
};
