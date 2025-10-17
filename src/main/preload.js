const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('chatAIBox', {
  sendMessage: (payload) => ipcRenderer.invoke('ai:sendMessage', payload),
  showOpenDialog: (options) => ipcRenderer.invoke('app:showOpenDialog', options)
});
