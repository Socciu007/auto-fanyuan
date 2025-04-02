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
    const grossWeightText = parseInt(order.grossWeight) === 0 ? '' : `实际货重: ${order.grossWeight}kgs`;
    createEmailWindow({
        to: 'recivemail',
        subject: `申请舱位: ${order.routeCode} ${order.vessel} ${order.voyage} ${endPortText} ${order.containerInfo.summary}`,
        text: `Dear KMTC,\n\n${order.routeCode} ${order.vessel} ${order.voyage}\n\n麻烦帮忙看下这条船是否可以加放一票\n${endPortText} ${order.containerInfo.summary} ${grossWeightText}\n\n谢谢~`
    });
}

module.exports = {
    createEmailWindow,
    sendEmailfullOrder
};
