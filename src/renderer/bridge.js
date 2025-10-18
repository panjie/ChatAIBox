(function () {
  const pendingCalls = [];
  let bridge = null;
  const MAX_RETRY_ATTEMPTS = 50;
  const RETRY_INTERVAL_MS = 100;
  const CALL_TIMEOUT_MS = 5000;

  function fulfillPending() {
    if (!bridge) return;
    while (pendingCalls.length) {
      const call = pendingCalls.shift();
      if (!call || !call.active) continue;
      call.active = false;
      clearTimeout(call.timer);
      try {
        bridge[call.method](...call.args)
          .then(call.resolve)
          .catch(call.reject);
      } catch (error) {
        call.reject(error);
      }
    }
  }

  function queueCall(method, ...args) {
    return new Promise((resolve, reject) => {
      const call = {
        method,
        args,
        resolve,
        reject,
        timer: null,
        active: true
      };

      call.timer = setTimeout(() => {
        if (!call.active) return;
        call.active = false;
        const index = pendingCalls.indexOf(call);
        if (index >= 0) {
          pendingCalls.splice(index, 1);
        }
        reject(new Error('Desktop bridge unavailable.'));
      }, CALL_TIMEOUT_MS);

      pendingCalls.push(call);
      fulfillPending();
    });
  }

  function tryInitializeBridge() {
    const tauri = window.__TAURI__;
    if (!tauri || !tauri.core || typeof tauri.core.invoke !== 'function') {
      return false;
    }

    const { invoke } = tauri.core;
    bridge = {
      sendMessage(payload) {
        return invoke('ai_send_message', { payload });
      },
      showOpenDialog(options) {
        return invoke('app_show_open_dialog', { options });
      },
      testConnection(payload) {
        return invoke('ai_test_connection', { payload });
      },
      readFile(path) {
        return invoke('app_read_file', { path });
      },
      listModels(payload) {
        return invoke('ai_list_models', { payload });
      }
    };

    fulfillPending();
    return true;
  }

  window.chatAIBox = {
    sendMessage(payload) {
      if (bridge) {
        return bridge.sendMessage(payload);
      }
      return queueCall('sendMessage', payload);
    },
    showOpenDialog(options) {
      if (bridge) {
        return bridge.showOpenDialog(options);
      }
      return queueCall('showOpenDialog', options);
    },
    testConnection(payload) {
      if (bridge) {
        return bridge.testConnection(payload);
      }
      return queueCall('testConnection', payload);
    },
    readFile(path) {
      if (bridge) {
        return bridge.readFile(path);
      }
      return queueCall('readFile', path);
    },
    listModels(payload) {
      if (bridge) {
        return bridge.listModels(payload);
      }
      return queueCall('listModels', payload);
    }
  };

  if (!tryInitializeBridge()) {
    let attempts = 0;
    const retryTimer = setInterval(() => {
      attempts += 1;
      if (tryInitializeBridge() || attempts >= MAX_RETRY_ATTEMPTS) {
        clearInterval(retryTimer);
      }
    }, RETRY_INTERVAL_MS);

    window.addEventListener(
      'tauri://ready',
      () => {
        if (tryInitializeBridge()) {
          clearInterval(retryTimer);
        }
      },
      { once: true }
    );
  }
})();
