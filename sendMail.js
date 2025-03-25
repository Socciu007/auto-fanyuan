const { BrowserWindow, ipcMain } = require('electron');
const nodemailer = require('nodemailer');
let emailWindow = null;

function createEmailWindow(emailData) {
    if (emailWindow) {
        emailWindow.focus();
        return;
    }

    emailWindow = new BrowserWindow({
        width: 600,
        height: 400,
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

module.exports = {
    createEmailWindow
};
