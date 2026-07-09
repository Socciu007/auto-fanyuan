/**
 * The preload script runs before `index.html` is loaded
 * in the renderer. It has access to web APIs as well as
 * Electron's renderer process modules and some polyfilled
 * Node.js functions.
 *
 * https://www.electronjs.org/docs/latest/tutorial/sandbox
 */


const { contextBridge, ipcRenderer } = require('electron');
const { ALLOWED_MIME } = require('./upload/mimeTypes');

contextBridge.exposeInMainWorld('electronAPI', {
  orderKMTC: (ebNo) => ipcRenderer.invoke('order-kmtc', ebNo),
  sendMailOverload: (ebNo) => ipcRenderer.invoke('send-mail-overload', ebNo),
  minimizeWindow: () => ipcRenderer.invoke('minimize-window'),
  onAutoStart: (callback) => ipcRenderer.on('auto-start', (_event) => callback()),
  sendVGM: (blNo) => ipcRenderer.invoke('send-vgm', blNo),
  manifest: (blNo) => ipcRenderer.invoke('manifest', blNo),
  cimc: (blNo) => ipcRenderer.invoke('cimc', blNo),
  submitSI: (blNo) => ipcRenderer.invoke('submit-si', blNo),
  cancelBooking: (blNo) => ipcRenderer.invoke('cancel-booking', blNo),
  checkingOrder: (blNo) => ipcRenderer.invoke('checking-order', blNo),
  changeOrder: (blNo) => ipcRenderer.invoke('change-order', blNo),
  mailEquipmentFullContainer: (blNo) => ipcRenderer.invoke('mail-equipment-full-container', blNo),
  sendEmail: (data) => ipcRenderer.send('send-email', data),
  receiveEmailStatus: (callback) => {
      ipcRenderer.on('email-sent', (event, message) => callback(message));
      ipcRenderer.on('email-error', (event, message) => callback(message));
  },
  setEmailData: (callback) => ipcRenderer.on('set-email-data', (event, data) => callback(data)),
  swb: (blNo) => ipcRenderer.invoke('swb', blNo),
  sendMailPrice: (scheduleTime) => ipcRenderer.invoke('send-mail-price', scheduleTime),
  saveDownloadedContent: (content) => ipcRenderer.invoke('save-downloaded-content', content),
  getBookingKMTC: (status) => ipcRenderer.invoke('get-booking-kmtc', status),
  getKmtcOrder: () => ipcRenderer.invoke('get-kmtc-order'),
  getVGMDataList: () => ipcRenderer.invoke('get-vgm-data-list'),
  getManifestDataList: (page, limit) => ipcRenderer.invoke('get-manifest-data-list', page, limit),
  getSWBDataList: () => ipcRenderer.invoke('get-swb-data-list'),
  clickBtn: (channel, data) => ipcRenderer.send(channel, data),
  orderIAL: (ebNo) => ipcRenderer.invoke('order-ial', ebNo),
  getBookingIAL: (status) => ipcRenderer.invoke('get-booking-ial', status),
  uploadFiles: (files) => ipcRenderer.invoke('upload-files', files),
  chooseFiles: () => ipcRenderer.invoke('choose-files'),
  getAllowedMime: () => Array.from(ALLOWED_MIME),
});