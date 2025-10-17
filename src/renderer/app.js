(function () {
  const SESSION_STORAGE_KEY = 'chatAIBox:sessions';
  const SETTINGS_STORAGE_KEY = 'chatAIBox:settings';
  const LANGUAGE_STORAGE_KEY = 'chatAIBox:language';

  const sessionListEl = document.getElementById('session-list');
  const conversationEl = document.getElementById('conversation');
  const sessionTitleEl = document.getElementById('session-title');
  const messageInputEl = document.getElementById('message-input');
  const sendButtonEl = document.getElementById('send-button');
  const newSessionButtonEl = document.getElementById('new-session');
  const languageSelectEl = document.getElementById('language-select');
  const settingsButtonEl = document.getElementById('settings-button');
  const settingsDialogEl = document.getElementById('settings-dialog');
  const closeSettingsButtonEl = document.getElementById('close-settings');
  const saveSettingsButtonEl = document.getElementById('save-settings');
  const providerSelectEl = document.getElementById('provider-select');

  const azureEndpointEl = document.getElementById('azure-endpoint');
  const azureKeyEl = document.getElementById('azure-key');
  const azureDeploymentEl = document.getElementById('azure-deployment');
  const azureApiVersionEl = document.getElementById('azure-api-version');

  let sessions = [];
  let activeSessionId = null;
  let settings = {
    provider: 'azure',
    azure: {
      endpoint: '',
      apiKey: '',
      deploymentName: '',
      apiVersion: '2023-07-01-preview'
    }
  };

  function loadState() {
    try {
      const sessionData = localStorage.getItem(SESSION_STORAGE_KEY);
      if (sessionData) {
        const parsed = JSON.parse(sessionData);
        if (Array.isArray(parsed) && parsed.length > 0) {
          sessions = parsed;
          activeSessionId = sessions[0].id;
        }
      }
    } catch (error) {
      console.error('Failed to load sessions', error);
    }

    try {
      const settingsData = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (settingsData) {
        const parsed = JSON.parse(settingsData);
        settings = { ...settings, ...parsed };
        settings.azure = { ...settings.azure, ...(parsed.azure || {}) };
      }
    } catch (error) {
      console.error('Failed to load settings', error);
    }

    try {
      const savedLanguage = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (savedLanguage) {
        languageSelectEl.value = savedLanguage;
        window.i18n.setLanguage(savedLanguage);
      }
    } catch (error) {
      console.error('Failed to load language preference', error);
    }
  }

  function persistState() {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessions));
  }

  function persistSettings() {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  }

  function createSession() {
    const id = (crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`);
    return {
      id,
      title: window.i18n.t('newChat'),
      messages: []
    };
  }

  function ensureSession() {
    if (sessions.length === 0) {
      const session = createSession();
      sessions.push(session);
      activeSessionId = session.id;
      persistState();
    }
  }

  function getActiveSession() {
    return sessions.find((session) => session.id === activeSessionId);
  }

  function setActiveSession(sessionId) {
    activeSessionId = sessionId;
    renderSessions();
    renderConversation();
  }

  function renderSessions() {
    sessionListEl.innerHTML = '';

    if (sessions.length === 0) {
      const emptyEl = document.createElement('div');
      emptyEl.className = 'empty-state';
      emptyEl.textContent = window.i18n.t('emptyState');
      sessionListEl.appendChild(emptyEl);
      sessionTitleEl.textContent = window.i18n.t('welcome');
      return;
    }

    sessions.forEach((session) => {
      const item = document.createElement('div');
      item.className = `session-item ${session.id === activeSessionId ? 'active' : ''}`;
      item.innerHTML = `
        <span class="session-name">${session.title}</span>
        <span class="session-meta">${session.messages.length}</span>
      `;
      item.addEventListener('click', () => setActiveSession(session.id));
      sessionListEl.appendChild(item);
    });
  }

  function renderConversation() {
    const session = getActiveSession();
    conversationEl.innerHTML = '';

    if (!session || session.messages.length === 0) {
      const emptyState = document.createElement('div');
      emptyState.className = 'empty-state';
      emptyState.textContent = window.i18n.t('emptyState');
      conversationEl.appendChild(emptyState);
      sessionTitleEl.textContent = session ? session.title : window.i18n.t('welcome');
      return;
    }

    sessionTitleEl.textContent = session.title;

    session.messages.forEach((message) => {
      const messageEl = document.createElement('div');
      messageEl.className = `message ${message.role}`;
      const label = document.createElement('div');
      label.className = 'role-label';
      label.textContent = message.role === 'user' ? window.i18n.t('userLabel') : window.i18n.t('assistantLabel');
      const content = document.createElement('div');
      content.className = 'message-content';
      content.textContent = message.content;
      messageEl.appendChild(label);
      messageEl.appendChild(content);
      conversationEl.appendChild(messageEl);
    });

    conversationEl.scrollTo({ top: conversationEl.scrollHeight, behavior: 'smooth' });
  }

  function updateSessionTitle(session) {
    const firstUserMessage = session.messages.find((msg) => msg.role === 'user');
    if (firstUserMessage) {
      const trimmed = firstUserMessage.content.trim();
      session.title = trimmed.slice(0, 28) + (trimmed.length > 28 ? '…' : '');
    } else {
      session.title = window.i18n.t('newChat');
    }
  }

  function handleNewSession() {
    const session = createSession();
    sessions.unshift(session);
    activeSessionId = session.id;
    persistState();
    renderSessions();
    renderConversation();
    messageInputEl.focus();
  }

  function handleSendMessage() {
    const text = messageInputEl.value.trim();
    if (!text) return;

    const session = getActiveSession();
    if (!session) return;

    const userMessage = { role: 'user', content: text };
    session.messages.push(userMessage);
    updateSessionTitle(session);
    messageInputEl.value = '';
    renderSessions();
    renderConversation();
    persistState();
    messageInputEl.focus();

    sendButtonEl.disabled = true;
    const originalSendContent = sendButtonEl.innerHTML;
    sendButtonEl.textContent = '...';

    const payload = {
      provider: settings.provider,
      config: settings[settings.provider],
      messages: session.messages
    };

    if (!window.chatAIBox || typeof window.chatAIBox.sendMessage !== 'function') {
      session.messages.push({
        role: 'assistant',
        content: '⚠️ Desktop bridge unavailable.'
      });
      updateSessionTitle(session);
      renderSessions();
      renderConversation();
      persistState();
      sendButtonEl.disabled = false;
      sendButtonEl.innerHTML = originalSendContent;
      window.i18n.setLanguage(window.i18n.language);
      return;
    }

    window.chatAIBox
      .sendMessage(payload)
      .then((response) => {
        if (response.error) {
          const errorMessage = {
            role: 'assistant',
            content: `⚠️ ${response.error}`
          };
          session.messages.push(errorMessage);
        } else if (response.data?.choices?.length) {
          const assistantReply = response.data.choices[0].message;
          session.messages.push({
            role: assistantReply.role || 'assistant',
            content: assistantReply.content || ''
          });
        } else {
          session.messages.push({ role: 'assistant', content: 'No response received.' });
        }
      })
      .catch((error) => {
        session.messages.push({ role: 'assistant', content: `⚠️ ${error.message}` });
      })
      .finally(() => {
        updateSessionTitle(session);
        renderSessions();
        renderConversation();
        persistState();
        sendButtonEl.disabled = false;
        sendButtonEl.innerHTML = originalSendContent;
        window.i18n.setLanguage(window.i18n.language);
      });
  }

  function populateSettingsForm() {
    providerSelectEl.value = settings.provider;
    azureEndpointEl.value = settings.azure.endpoint || '';
    azureKeyEl.value = settings.azure.apiKey || '';
    azureDeploymentEl.value = settings.azure.deploymentName || '';
    azureApiVersionEl.value = settings.azure.apiVersion || '2023-07-01-preview';
  }

  function toggleSettingsDialog(open) {
    if (open) {
      populateSettingsForm();
      settingsDialogEl.classList.remove('hidden');
    } else {
      settingsDialogEl.classList.add('hidden');
    }
  }

  function saveSettings() {
    const provider = providerSelectEl.value;
    settings.provider = provider;
    settings.azure = {
      endpoint: azureEndpointEl.value.trim(),
      apiKey: azureKeyEl.value.trim(),
      deploymentName: azureDeploymentEl.value.trim(),
      apiVersion: azureApiVersionEl.value.trim() || '2023-07-01-preview'
    };

    persistSettings();
    toggleSettingsDialog(false);
  }

  newSessionButtonEl.addEventListener('click', handleNewSession);
  sendButtonEl.addEventListener('click', handleSendMessage);
  messageInputEl.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      handleSendMessage();
    }
  });

  settingsButtonEl.addEventListener('click', () => toggleSettingsDialog(true));
  closeSettingsButtonEl.addEventListener('click', () => toggleSettingsDialog(false));
  saveSettingsButtonEl.addEventListener('click', saveSettings);

  settingsDialogEl.addEventListener('click', (event) => {
    if (event.target === settingsDialogEl) {
      toggleSettingsDialog(false);
    }
  });

  languageSelectEl.addEventListener('change', (event) => {
    const lang = event.target.value;
    window.i18n.setLanguage(lang);
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    renderSessions();
    renderConversation();
  });

  loadState();
  ensureSession();
  renderSessions();
  renderConversation();
})();
