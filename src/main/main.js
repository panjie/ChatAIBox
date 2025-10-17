const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const { createAzureClient } = require('./services/azureClient');

const createWindow = () => {
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

  if (process.env.ELECTRON_START_URL) {
    mainWindow.webContents.openDevTools();
  }
};

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

ipcMain.handle('ai:sendMessage', async (event, payload) => {
  const { provider, config, messages } = payload;

  if (!provider) {
    return { error: 'Provider not specified' };
  }

  try {
    if (provider === 'azure') {
      const client = createAzureClient(config);
      const response = await client.sendChat(messages);
      return { data: response };
    }

    return { error: `Unsupported provider: ${provider}` };
  } catch (error) {
    console.error('AI request failed', error);
    return {
      error: error?.message || 'Unknown error',
      details: error?.response?.data || null
    };
  }
});

ipcMain.handle('app:showOpenDialog', async (_, options) => {
  const result = await dialog.showOpenDialog(options);
  return result;
});
