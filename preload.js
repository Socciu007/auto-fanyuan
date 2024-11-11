/**
 * The preload script runs before `index.html` is loaded
 * in the renderer. It has access to web APIs as well as
 * Electron's renderer process modules and some polyfilled
 * Node.js functions.
 *
 * https://www.electronjs.org/docs/latest/tutorial/sandbox
 */
//Singapore, Singapore Bangkok PAT, Thailand Ho Chi Minh City (Ho Chi Minh), Vietnam 2 weeks

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  playAllActions: (formData) => ipcRenderer.invoke('play-all-actions', formData),
  fetchPortSuggestions: (query) => ipcRenderer.invoke('fetch-port-suggestions', query),
  minimizeWindow: () => ipcRenderer.invoke('minimize-window')
});