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
  const sessionSettingsButtonEl = document.getElementById('session-settings-button');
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
  const deepseekBaseUrlEl = document.getElementById('deepseek-base-url');
  const deepseekApiKeyEl = document.getElementById('deepseek-api-key');
  const deepseekModelEl = document.getElementById('deepseek-model');
  const providerSections = document.querySelectorAll('[data-provider]');
  const passwordToggleButtons = Array.from(
    document.querySelectorAll('[data-password-toggle]')
  );
  const sessionSettingsDialogEl = document.getElementById('session-settings-dialog');
  const sessionTitleInputEl = document.getElementById('session-title-input');
  const sessionPromptInputEl = document.getElementById('session-prompt-input');
  const closeSessionSettingsButtonEl = document.getElementById('close-session-settings');
  const saveSessionSettingsButtonEl = document.getElementById('save-session-settings');
  const cancelSessionSettingsButtonEl = document.getElementById('cancel-session-settings');
  const sessionModelSelectEl = document.getElementById('session-model');
  const clearContextButtonEl = document.getElementById('clear-context');
  const clearConversationButtonEl = document.getElementById('clear-conversation');
  const addAttachmentButtonEl = document.getElementById('add-attachment');
  const attachmentListEl = document.getElementById('attachment-list');
  const logsButtonEl = document.getElementById('logs-button');
  const logsDialogEl = document.getElementById('logs-dialog');
  const closeLogsButtonEl = document.getElementById('close-logs');
  const clearLogsButtonEl = document.getElementById('clear-logs');
  const logEntriesEl = document.getElementById('log-entries');
  const testConnectionButtonEl = document.getElementById('test-connection');
  const testConnectionStatusEl = document.getElementById('test-connection-status');
  const fetchModelsButtonEl = document.getElementById('fetch-models');
  const modelsStatusEl = document.getElementById('models-status');

  let sessions = [];
  let activeSessionId = null;
  let settings = {
    provider: 'azure',
    azure: {
      endpoint: '',
      apiKey: '',
      deploymentName: '',
      apiVersion: '2023-07-01-preview'
    },
    deepseek: {
      baseUrl: 'https://api.deepseek.com',
      apiKey: '',
      model: 'deepseek-chat'
    }
  };
  const MODELS_STORAGE_KEY = 'chatAIBox:models';
  let logs = [];
  const LOG_HISTORY_LIMIT = 200;
  const MAX_ATTACHMENTS = 5;
  const MAX_ATTACHMENT_SIZE_BYTES = 5 * 1024 * 1024;
  let testConnectionStatusState = { type: null, key: null, details: null };
  let pendingAttachments = [];
  let modelsCache = {
    azure: [],
    deepseek: []
  };
  let modelsStatusState = { state: 'idle', count: 0, error: null };

  function formatTimestamp(isoString) {
    try {
      const date = new Date(isoString);
      if (Number.isNaN(date.getTime())) throw new Error('Invalid date');
      return `${date.toLocaleDateString()} ${date.toLocaleTimeString()}`;
    } catch (error) {
      return isoString;
    }
  }

  function formatFileSize(bytes) {
    if (!Number.isFinite(bytes)) return '0 B';
    if (bytes >= 1024 * 1024) {
      return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }
    if (bytes >= 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${bytes} B`;
  }

  function escapeHtml(value) {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderMarkdown(raw) {
    if (!raw) return '';
    const codeBlocks = [];
    let text = raw.replace(/\r\n/g, '\n');

    text = text.replace(/```([\s\S]*?)```/g, (_, code) => {
      const placeholder = `@@CODE_BLOCK_${codeBlocks.length}@@`;
      codeBlocks.push(`<pre><code>${escapeHtml(code.trim())}</code></pre>`);
      return placeholder;
    });

    let escaped = escapeHtml(text);

    escaped = escaped.replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
    );
    escaped = escaped.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    escaped = escaped.replace(/\*(.+?)\*/g, '<em>$1</em>');
    escaped = escaped.replace(/`([^`]+)`/g, '<code>$1</code>');

    escaped = escaped.replace(/^###### (.+)$/gm, '<h6>$1</h6>');
    escaped = escaped.replace(/^##### (.+)$/gm, '<h5>$1</h5>');
    escaped = escaped.replace(/^#### (.+)$/gm, '<h4>$1</h4>');
    escaped = escaped.replace(/^### (.+)$/gm, '<h3>$1</h3>');
    escaped = escaped.replace(/^## (.+)$/gm, '<h2>$1</h2>');
    escaped = escaped.replace(/^# (.+)$/gm, '<h1>$1</h1>');

    escaped = escaped.replace(
      /^\s*[-*]\s+(.*)$/gm,
      '<div class="md-list-item"><span class="md-bullet">•</span><span>$1</span></div>'
    );
    escaped = escaped.replace(/^>\s?(.*)$/gm, '<blockquote>$1</blockquote>');

    const html = escaped
      .split(/\n{2,}/)
      .map((paragraph) => {
        const trimmed = paragraph.trim();
        if (!trimmed) {
          return '';
        }
        if (
          /^<h[1-6]>/.test(trimmed) ||
          trimmed.startsWith('<blockquote>') ||
          trimmed.startsWith('<div class="md-list-item">') ||
          /^@@CODE_BLOCK_\d+@@$/.test(trimmed)
        ) {
          return trimmed;
        }
        return `<p>${trimmed.replace(/\n/g, '<br>')}</p>`;
      })
      .join('');

    return html.replace(/@@CODE_BLOCK_(\d+)@@/g, (_, index) => codeBlocks[Number(index)] || '');
  }

  function addLog(level, message, details = null) {
    const entry = {
      id: crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      level,
      message,
      details,
      timestamp: new Date().toISOString()
    };
    logs.push(entry);
    if (logs.length > LOG_HISTORY_LIMIT) {
      logs = logs.slice(-LOG_HISTORY_LIMIT);
    }
    renderLogs();
  }

  function renderLogs() {
    if (!logEntriesEl) return;
    logEntriesEl.innerHTML = '';

    if (!logs.length) {
      const empty = document.createElement('div');
      empty.className = 'log-empty';
      empty.textContent = window.i18n.t('logsEmpty');
      logEntriesEl.appendChild(empty);
      return;
    }

    logs
      .slice()
      .reverse()
      .forEach((entry) => {
        const item = document.createElement('div');
        item.className = `log-entry level-${entry.level}`;

        const header = document.createElement('div');
        header.className = 'log-entry-header';

        const levelLabel = document.createElement('span');
        levelLabel.textContent =
          entry.level === 'error'
            ? window.i18n.t('logLevelError')
            : window.i18n.t('logLevelInfo');

        const meta = document.createElement('div');
        meta.className = 'log-entry-meta';
        const timeLabel = document.createElement('span');
        timeLabel.textContent = formatTimestamp(entry.timestamp);
        meta.appendChild(timeLabel);

        header.appendChild(levelLabel);
        header.appendChild(meta);

        const message = document.createElement('div');
        message.className = 'log-entry-message';
        message.textContent = entry.message;

        item.appendChild(header);
        item.appendChild(message);

        if (entry.details) {
          const details = document.createElement('pre');
          details.className = 'log-entry-details';
          try {
            details.textContent =
              typeof entry.details === 'string'
                ? entry.details
                : JSON.stringify(entry.details, null, 2);
          } catch (error) {
            details.textContent = String(entry.details);
          }
          item.appendChild(details);
        }

        logEntriesEl.appendChild(item);
      });
  }

  function clearLogs() {
    logs = [];
    renderLogs();
  }

  function renderAttachmentList() {
    if (!attachmentListEl) return;
    attachmentListEl.innerHTML = '';

    if (!pendingAttachments.length) {
      attachmentListEl.classList.add('hidden');
      return;
    }

    attachmentListEl.classList.remove('hidden');

    const label = document.createElement('div');
    label.className = 'attachment-label';
    label.textContent = window.i18n.t('attachmentsLabel');
    attachmentListEl.appendChild(label);

    pendingAttachments.forEach((attachment) => {
      const pill = document.createElement('div');
      pill.className = 'attachment-pill';
      const nameSpan = document.createElement('span');
      nameSpan.textContent = `${attachment.name} (${formatFileSize(attachment.size)})`;
      const removeButton = document.createElement('button');
      removeButton.type = 'button';
      removeButton.dataset.attachmentId = attachment.id;
      removeButton.title = window.i18n.t('removeAttachment');
      removeButton.innerHTML = '<span class="material-symbol">close</span>';
      removeButton.addEventListener('click', () => handleRemoveAttachment(attachment.id));

      pill.appendChild(nameSpan);
      pill.appendChild(removeButton);
      attachmentListEl.appendChild(pill);
    });
  }

  function handleRemoveAttachment(attachmentId) {
    pendingAttachments = pendingAttachments.filter((item) => item.id !== attachmentId);
    renderAttachmentList();
  }

  function handleAddAttachment() {
    if (
      !window.chatAIBox ||
      typeof window.chatAIBox.showOpenDialog !== 'function' ||
      typeof window.chatAIBox.readFile !== 'function'
    ) {
      addLog('error', window.i18n.t('attachmentReadError'));
      return;
    }

    if (pendingAttachments.length >= MAX_ATTACHMENTS) {
      addLog(
        'error',
        window.i18n.t('attachmentLimitReached', { limit: MAX_ATTACHMENTS })
      );
      return;
    }

    window.chatAIBox
      .showOpenDialog({
        title: window.i18n.t('addAttachment'),
        properties: ['openFile', 'multiSelections']
      })
      .then((result) => {
        if (!result || result.canceled) return;
        const filePaths = Array.isArray(result.filePaths) ? result.filePaths : [];
        if (!filePaths.length) return;

        const availableSlots = MAX_ATTACHMENTS - pendingAttachments.length;
        const selected = filePaths.slice(0, availableSlots);
        if (!selected.length) return;

        return Promise.all(
          selected.map((filePath) =>
            window.chatAIBox
              .readFile(filePath)
              .then((file) => ({ filePath, file }))
              .catch((error) => {
                addLog(
                  'error',
                  window.i18n.t('attachmentReadError'),
                  error?.message ? { message: error.message } : error
                );
                return null;
              })
          )
        ).then((results) => {
          const added = [];
          results
            .filter(Boolean)
            .forEach(({ file }) => {
              if (!file) return;
              const size = Number(file.size) || 0;
              if (size > MAX_ATTACHMENT_SIZE_BYTES) {
                addLog('error', window.i18n.t('attachmentTooLarge'), {
                  name: file.name,
                  size
                });
                return;
              }

              const attachment = {
                id:
                  crypto?.randomUUID?.() ||
                  `${Date.now()}-${Math.random().toString(16).slice(2)}`,
                name: file.name,
                mimeType: file.mimeType || null,
                size,
                data: file.data
              };
              pendingAttachments.push(attachment);
              added.push({
                name: attachment.name,
                size: attachment.size
              });
            });

          if (added.length) {
            addLog('info', `${window.i18n.t('attachmentsLabel')}: ${added.length}`, added);
          }
          renderAttachmentList();
        });
      })
      .catch((error) => {
        addLog(
          'error',
          window.i18n.t('attachmentReadError'),
          error?.message ? { message: error.message } : error
        );
      });
  }

  function toggleLogsDialog(open) {
    if (!logsDialogEl) return;
    if (open) {
      renderLogs();
      logsDialogEl.classList.remove('hidden');
    } else {
      logsDialogEl.classList.add('hidden');
    }
  }

  function applyTestConnectionStatus() {
    if (!testConnectionStatusEl) return;
    testConnectionStatusEl.classList.remove('success', 'error');
    if (!testConnectionStatusState.key) {
      testConnectionStatusEl.textContent = '';
      return;
    }

    const text = window.i18n.t(testConnectionStatusState.key, testConnectionStatusState.details || {});
    testConnectionStatusEl.textContent = text;
    if (testConnectionStatusState.type) {
      testConnectionStatusEl.classList.add(testConnectionStatusState.type);
    }
  }

  function setTestConnectionStatus(type, key, details = null) {
    testConnectionStatusState = { type, key, details };
    applyTestConnectionStatus();
  }

  function setModelsStatus(state, payload = {}) {
    modelsStatusState = {
      state,
      count: payload.count || 0,
      error: payload.error || null
    };

    if (!modelsStatusEl) return;

    modelsStatusEl.classList.remove('success', 'error');
    let text = '';
    switch (state) {
      case 'loading':
        text = window.i18n.t('modelsStatusLoading');
        break;
      case 'success':
        modelsStatusEl.classList.add('success');
        text = window.i18n.t('modelsStatusSuccess', {
          count: modelsStatusState.count
        });
        break;
      case 'error':
        modelsStatusEl.classList.add('error');
        text = window.i18n.t('modelsStatusError', {
          error: modelsStatusState.error || 'unknown'
        });
        break;
      case 'idle':
      default:
        text = window.i18n.t('modelsStatusIdle');
        break;
    }

    modelsStatusEl.textContent = text;
  }

  function persistModels() {
    try {
      localStorage.setItem(MODELS_STORAGE_KEY, JSON.stringify(modelsCache));
    } catch (error) {
      console.error('Failed to persist models cache', error);
    }
  }

  function loadModelsFromStorage() {
    try {
      const modelsData = localStorage.getItem(MODELS_STORAGE_KEY);
      if (!modelsData) return;
      const parsed = JSON.parse(modelsData);
      if (!parsed || typeof parsed !== 'object') return;
      ['azure', 'deepseek'].forEach((provider) => {
        const list = parsed[provider];
        if (Array.isArray(list)) {
          modelsCache[provider] = list
            .filter((item) => typeof item === 'string' && item.trim().length > 0)
            .map((item) => item.trim());
        }
      });
    } catch (error) {
      console.error('Failed to load models cache', error);
    }
  }

  function getModelOptions(provider) {
    const cache = Array.isArray(modelsCache[provider]) ? modelsCache[provider] : [];
    const defaults = [];
    if (provider === 'azure' && settings.azure.deploymentName) {
      defaults.push(settings.azure.deploymentName.trim());
    }
    if (provider === 'deepseek' && settings.deepseek.model) {
      defaults.push(settings.deepseek.model.trim());
    }

    const unique = Array.from(new Set([...cache, ...defaults].filter(Boolean)));
    return unique;
  }

  function getDefaultModel(provider) {
    const options = getModelOptions(provider);
    if (options.length) return options[0];
    return provider === 'azure' ? settings.azure.deploymentName : settings.deepseek.model;
  }

  function ensureSessionModel(session) {
    if (!session) return;
    const provider = settings.provider;
    if (!session.model || !session.model.trim()) {
      const fallback = getDefaultModel(provider);
      session.model = fallback || '';
    }
  }

  function updateModelOptions() {
    if (!sessionModelSelectEl) return;
    const provider = settings.provider;
    const options = getModelOptions(provider);
    const session = getActiveSession();
    if (session) {
      ensureSessionModel(session);
      if (session.model && !options.includes(session.model)) {
        options.push(session.model);
      }
    }

    sessionModelSelectEl.innerHTML = '';

    if (!options.length) {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = window.i18n.t('noModelsAvailable');
      sessionModelSelectEl.appendChild(option);
      sessionModelSelectEl.disabled = true;
      const session = getActiveSession();
      if (session) {
        session.model = '';
        persistState();
      }
      return;
    }

    sessionModelSelectEl.disabled = false;
    options
      .filter((value) => value && value.trim())
      .sort((a, b) => a.localeCompare(b))
      .forEach((value) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = value;
        sessionModelSelectEl.appendChild(option);
      });

    if (session) {
      ensureSessionModel(session);
      const selectedValue = session.model || options[0] || '';
      sessionModelSelectEl.value = selectedValue;
      session.model = selectedValue;
      persistState();
    } else {
      sessionModelSelectEl.value = options[0] || '';
    }
  }

  function populateSessionSettingsDialog() {
    const session = getActiveSession();
    if (!session || !sessionTitleInputEl || !sessionPromptInputEl) return;
    sessionTitleInputEl.value = session.manualTitle ? session.title : '';
    sessionPromptInputEl.value = session.systemPrompt || '';
  }

  function openSessionSettingsDialog() {
    if (!sessionSettingsDialogEl) return;
    populateSessionSettingsDialog();
    sessionSettingsDialogEl.classList.remove('hidden');
    setTimeout(() => {
      sessionTitleInputEl?.focus();
    }, 0);
  }

  function closeSessionSettingsDialog() {
    if (!sessionSettingsDialogEl) return;
    sessionSettingsDialogEl.classList.add('hidden');
  }

  function saveSessionSettings() {
    const session = getActiveSession();
    if (!session) {
      closeSessionSettingsDialog();
      return;
    }

    const titleValue = sessionTitleInputEl?.value?.trim() || '';
    const promptValue = sessionPromptInputEl?.value?.trim() || '';

    if (titleValue) {
      session.title = titleValue.slice(0, 60);
      session.manualTitle = true;
    } else {
      session.manualTitle = false;
      updateSessionTitle(session, { force: true });
    }

    session.systemPrompt = promptValue;
    persistState();
    renderSessions();
    renderConversation();
    closeSessionSettingsDialog();
  }

  function loadState() {
    try {
      const sessionData = localStorage.getItem(SESSION_STORAGE_KEY);
      if (sessionData) {
        const parsed = JSON.parse(sessionData);
        if (Array.isArray(parsed) && parsed.length > 0) {
          sessions = parsed.map((session) => ({
            ...session,
            manualTitle: Boolean(session.manualTitle),
            systemPrompt: typeof session.systemPrompt === 'string' ? session.systemPrompt : '',
            model:
              typeof session.model === 'string' && session.model.trim().length
                ? session.model.trim()
                : '',
            messages: Array.isArray(session.messages)
              ? session.messages.map((message) => ({
                  ...message,
                  attachments: Array.isArray(message.attachments) ? message.attachments : []
                }))
              : []
          }));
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
        settings.deepseek = { ...settings.deepseek, ...(parsed.deepseek || {}) };
        if (!['azure', 'deepseek'].includes(settings.provider)) {
          settings.provider = 'azure';
        }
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

    loadModelsFromStorage();
    setModelsStatus(
      modelsCache[settings.provider]?.length ? 'success' : 'idle',
      modelsCache[settings.provider]?.length
        ? { count: modelsCache[settings.provider].length }
        : {}
    );

    sessions.forEach((session) => ensureSessionModel(session));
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
      messages: [],
      manualTitle: false,
      systemPrompt: '',
      model: getDefaultModel(settings.provider) || ''
    };
  }

  function ensureSession() {
    if (sessions.length === 0) {
      const session = createSession();
      ensureSessionModel(session);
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

    if (!session || (session.messages.length === 0 && !session.systemPrompt)) {
      const emptyState = document.createElement('div');
      emptyState.className = 'empty-state';
      emptyState.textContent = window.i18n.t('emptyState');
      conversationEl.appendChild(emptyState);
      sessionTitleEl.textContent = session ? session.title : window.i18n.t('welcome');
      return;
    }

    sessionTitleEl.textContent = session.title;

    if (session.systemPrompt) {
      const systemMessage = document.createElement('div');
      systemMessage.className = 'message system';

      const label = document.createElement('div');
      label.className = 'role-label';
      label.textContent = window.i18n.t('systemPrompt');

      const content = document.createElement('div');
      content.className = 'message-content';
      content.innerHTML = renderMarkdown(session.systemPrompt);

      systemMessage.appendChild(label);
      systemMessage.appendChild(content);
      conversationEl.appendChild(systemMessage);
    }

    session.messages.forEach((message) => {
      const messageEl = document.createElement('div');
      messageEl.className = `message ${message.role}`;
      const label = document.createElement('div');
      label.className = 'role-label';
      label.textContent = message.role === 'user' ? window.i18n.t('userLabel') : window.i18n.t('assistantLabel');
      const content = document.createElement('div');
      content.className = 'message-content';
      content.innerHTML = renderMarkdown(message.content || '');
      messageEl.appendChild(label);
      messageEl.appendChild(content);

      if (Array.isArray(message.attachments) && message.attachments.length) {
        const attachmentsContainer = document.createElement('div');
        attachmentsContainer.className = 'message-attachments';
        message.attachments.forEach((attachment) => {
          const item = document.createElement('div');
          item.className = 'message-attachment-item';
          const icon = document.createElement('span');
          icon.className = 'material-symbol';
          icon.textContent = 'attach_file';
          const info = document.createElement('span');
          info.textContent = `${attachment.name} (${formatFileSize(Number(attachment.size) || 0)})`;
          item.appendChild(icon);
          item.appendChild(info);
          attachmentsContainer.appendChild(item);
        });
        messageEl.appendChild(attachmentsContainer);
      }

      conversationEl.appendChild(messageEl);
    });

    conversationEl.scrollTo({ top: conversationEl.scrollHeight, behavior: 'smooth' });
  }

  function updateSessionTitle(session, { force = false } = {}) {
    if (!session) return;
    if (session.manualTitle && !force) return;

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
    const rawText = messageInputEl.value;
    const text = rawText.trim();
    const hasAttachments = pendingAttachments.length > 0;
    if (!text && !hasAttachments) return;

    const session = getActiveSession();
    if (!session) return;
    ensureSessionModel(session);

    const attachmentsMeta = pendingAttachments.map((attachment) => ({
      id: attachment.id,
      name: attachment.name,
      mimeType: attachment.mimeType,
      size: attachment.size
    }));

    const attachmentsPayload = pendingAttachments.map((attachment) => ({
      name: attachment.name,
      mimeType: attachment.mimeType,
      size: attachment.size,
      data: attachment.data
    }));

    const placeholderTemplate = window.i18n.t('attachmentMessagePlaceholder', {
      count: attachmentsMeta.length
    });
    const normalizedPlaceholder =
      attachmentsMeta.length === 1
        ? placeholderTemplate.replace('(s)', '')
        : placeholderTemplate.replace('(s)', 's');
    const messageContent = text || normalizedPlaceholder;

    const userMessage = {
      role: 'user',
      content: messageContent,
      attachments: attachmentsMeta
    };

    session.messages.push(userMessage);
    updateSessionTitle(session);
    messageInputEl.value = '';
    pendingAttachments = [];
    renderAttachmentList();
    renderSessions();
    renderConversation();
    persistState();
    messageInputEl.focus();

    sendButtonEl.disabled = true;
    const originalSendContent = sendButtonEl.innerHTML;
    sendButtonEl.innerHTML = '<span class="material-symbol">hourglass_top</span>';

    const conversationMessages = [];
    if (session.systemPrompt) {
      conversationMessages.push({
        role: 'system',
        content: session.systemPrompt
      });
    }

    session.messages.forEach((message) => {
      conversationMessages.push({
        role: message.role,
        content: message.content
      });
    });

    const provider = settings.provider;
    const providerConfig = JSON.parse(JSON.stringify(settings[provider] || {}));
    if (provider === 'azure') {
      providerConfig.deploymentName = session.model || providerConfig.deploymentName;
    } else if (provider === 'deepseek') {
      providerConfig.model = session.model || providerConfig.model;
    }

    const payload = {
      provider,
      config: providerConfig,
      messages: conversationMessages,
      attachments: attachmentsPayload
    };

    addLog(
      'info',
      window.i18n.t('logSending', { provider }),
      {
        provider,
        messageCount: conversationMessages.length,
        attachments: attachmentsPayload.length
      }
    );

    if (!window.chatAIBox || typeof window.chatAIBox.sendMessage !== 'function') {
      addLog(
        'error',
        window.i18n.t('logResponseError', {
          provider: settings.provider,
          error: 'bridge unavailable'
        })
      );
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
          addLog(
            'error',
            window.i18n.t('logResponseError', {
              provider,
              error: response.error
            }),
            response.details || null
          );
          const errorMessage = {
            role: 'assistant',
            content: `⚠️ ${response.error}`
          };
          session.messages.push(errorMessage);
        } else if (response.data?.choices?.length) {
          addLog(
            'info',
            window.i18n.t('logResponseSuccess', { provider }),
            response.data || null
          );
          const assistantReply = response.data.choices[0].message;
          session.messages.push({
            role: assistantReply.role || 'assistant',
            content: assistantReply.content || ''
          });
        } else {
          addLog(
            'error',
            window.i18n.t('logResponseError', {
              provider,
              error: 'empty response'
            })
          );
          session.messages.push({ role: 'assistant', content: 'No response received.' });
        }
      })
      .catch((error) => {
        addLog(
          'error',
          window.i18n.t('logResponseError', {
            provider,
            error: error.message || error
          }),
          error
        );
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

  function updateProviderSections(selectedProvider) {
    providerSections.forEach((element) => {
      const provider = element.getAttribute('data-provider');
      if (!provider) return;
      element.classList.toggle('hidden', provider !== selectedProvider);
    });
    updateModelOptions();
    setModelsStatus(
      modelsCache[selectedProvider]?.length ? 'success' : 'idle',
      modelsCache[selectedProvider]?.length
        ? { count: modelsCache[selectedProvider].length }
        : {}
    );
  }

  function populateSettingsForm() {
    providerSelectEl.value = settings.provider;
    azureEndpointEl.value = settings.azure.endpoint || '';
    azureKeyEl.value = settings.azure.apiKey || '';
    azureDeploymentEl.value = settings.azure.deploymentName || '';
    azureApiVersionEl.value = settings.azure.apiVersion || '2023-07-01-preview';
    deepseekBaseUrlEl.value = settings.deepseek.baseUrl || 'https://api.deepseek.com';
    deepseekApiKeyEl.value = settings.deepseek.apiKey || '';
    deepseekModelEl.value = settings.deepseek.model || 'deepseek-chat';
    updateProviderSections(settings.provider);
  }

  function readSettingsForm() {
    return {
      provider: providerSelectEl.value,
      azure: {
        endpoint: azureEndpointEl.value.trim(),
        apiKey: azureKeyEl.value.trim(),
        deploymentName: azureDeploymentEl.value.trim(),
        apiVersion: azureApiVersionEl.value.trim() || '2023-07-01-preview'
      },
      deepseek: {
        baseUrl: deepseekBaseUrlEl.value.trim() || 'https://api.deepseek.com',
        apiKey: deepseekApiKeyEl.value.trim(),
        model: deepseekModelEl.value.trim() || 'deepseek-chat'
      }
    };
  }

  function toggleSettingsDialog(open) {
    if (open) {
      populateSettingsForm();
      setTestConnectionStatus(null, null);
      settingsDialogEl.classList.remove('hidden');
    } else {
      settingsDialogEl.classList.add('hidden');
      setTestConnectionStatus(null, null);
    }
  }

  function saveSettings() {
    const formValues = readSettingsForm();
    settings.provider = formValues.provider;
    settings.azure = formValues.azure;
    settings.deepseek = formValues.deepseek;

    persistSettings();
    sessions.forEach((session) => ensureSessionModel(session));
    updateModelOptions();
    renderSessions();
    renderConversation();
    persistState();
    toggleSettingsDialog(false);
  }

  function handleTestConnection() {
    if (!testConnectionButtonEl) return;
    if (!window.chatAIBox || typeof window.chatAIBox.testConnection !== 'function') {
      addLog(
        'error',
        window.i18n.t('logTestConnectionFailure', {
          provider: settings.provider,
          error: 'bridge unavailable'
        })
      );
      setTestConnectionStatus('error', 'testConnectionFailure');
      return;
    }

    const formValues = readSettingsForm();
    const provider = formValues.provider;
    const config = formValues[provider];

    addLog('info', window.i18n.t('logTestConnectionStart', { provider }));
    setTestConnectionStatus(null, 'testingConnection');
    testConnectionButtonEl.disabled = true;

    window.chatAIBox
      .testConnection({
        provider,
        config
      })
      .then((response) => {
        if (response.error) {
          addLog(
            'error',
            window.i18n.t('logTestConnectionFailure', {
              provider,
              error: response.error
            }),
            response.details || null
          );
          setTestConnectionStatus('error', 'testConnectionFailure');
        } else {
          addLog(
            'info',
            window.i18n.t('logTestConnectionSuccess', { provider }),
            response.data || null
          );
          setTestConnectionStatus('success', 'testConnectionSuccess');
        }
      })
      .catch((error) => {
        addLog(
          'error',
          window.i18n.t('logTestConnectionFailure', {
            provider,
            error: error.message || error
          }),
          error
        );
        setTestConnectionStatus('error', 'testConnectionFailure');
      })
      .finally(() => {
        testConnectionButtonEl.disabled = false;
      });
  }

  function handleClearContext() {
    const session = getActiveSession();
    if (!session || session.messages.length === 0) return;
    session.messages = [];
    if (!session.manualTitle) {
      updateSessionTitle(session, { force: true });
    }
    persistState();
    renderSessions();
    renderConversation();
    addLog('info', window.i18n.t('logContextCleared'));
  }

  function handleClearConversation() {
    const session = getActiveSession();
    if (!session) return;
    session.messages = [];
    session.systemPrompt = '';
    session.manualTitle = false;
    session.title = window.i18n.t('newChat');
    updateSessionTitle(session, { force: true });
    session.model = getDefaultModel(settings.provider) || '';
    pendingAttachments = [];
    renderAttachmentList();
    persistState();
    renderSessions();
    renderConversation();
    updateModelOptions();
    addLog('info', window.i18n.t('logConversationCleared'));
  }

  function handleFetchModels() {
    if (!fetchModelsButtonEl) return;
    if (!window.chatAIBox || typeof window.chatAIBox.listModels !== 'function') {
      addLog('error', window.i18n.t('modelsStatusError', { error: 'bridge unavailable' }));
      return;
    }

    const formValues = readSettingsForm();
    const provider = formValues.provider;
    const config = formValues[provider];
    fetchModelsButtonEl.disabled = true;
    setModelsStatus('loading');

    window.chatAIBox
      .listModels({ provider, config })
      .then((response) => {
        if (response.error) {
          const errorMessage = response.error;
          setModelsStatus('error', { error: errorMessage });
          addLog(
            'error',
            window.i18n.t('modelsStatusError', { error: errorMessage }),
            response.details || null
          );
          return;
        }

        const models = Array.isArray(response.data?.models)
          ? response.data.models.filter((item) => typeof item === 'string' && item.trim().length > 0)
          : [];
        modelsCache[provider] = models.map((model) => model.trim());
        persistModels();
        setModelsStatus('success', { count: modelsCache[provider].length });
        addLog('info', window.i18n.t('modelsStatusSuccess', { count: modelsCache[provider].length }));
        updateModelOptions();
      })
      .catch((error) => {
        const message = error?.message || String(error);
        setModelsStatus('error', { error: message });
        addLog('error', window.i18n.t('modelsStatusError', { error: message }), error);
      })
      .finally(() => {
        fetchModelsButtonEl.disabled = false;
      });
  }

  function updatePasswordToggleLabels() {
    passwordToggleButtons.forEach((button) => {
      const targetId = button.dataset.passwordToggle;
      if (!targetId) return;
      const input = document.getElementById(targetId);
      if (!input) return;
      const isVisible = input.type === 'text';
      const titleKey = isVisible ? 'hideApiKey' : 'showApiKey';
      button.classList.toggle('active', isVisible);
      button.setAttribute('title', window.i18n.t(titleKey));
      button.setAttribute('aria-label', window.i18n.t(titleKey));
      const icon = button.querySelector('.material-symbol');
      if (icon) {
        icon.textContent = isVisible ? 'visibility_off' : 'visibility';
      }
    });
  }

  function initPasswordToggles() {
    passwordToggleButtons.forEach((button) => {
      button.addEventListener('click', () => {
        const targetId = button.dataset.passwordToggle;
        if (!targetId) return;
        const input = document.getElementById(targetId);
        if (!input) return;
        input.type = input.type === 'password' ? 'text' : 'password';
        updatePasswordToggleLabels();
      });
    });

    updatePasswordToggleLabels();
  }

  newSessionButtonEl.addEventListener('click', handleNewSession);
  sendButtonEl.addEventListener('click', handleSendMessage);
  messageInputEl.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      handleSendMessage();
    }
  });

  if (sessionSettingsButtonEl) {
    sessionSettingsButtonEl.addEventListener('click', openSessionSettingsDialog);
  }

  if (closeSessionSettingsButtonEl) {
    closeSessionSettingsButtonEl.addEventListener('click', closeSessionSettingsDialog);
  }

  if (cancelSessionSettingsButtonEl) {
    cancelSessionSettingsButtonEl.addEventListener('click', closeSessionSettingsDialog);
  }

  if (saveSessionSettingsButtonEl) {
    saveSessionSettingsButtonEl.addEventListener('click', saveSessionSettings);
  }

  if (sessionSettingsDialogEl) {
    sessionSettingsDialogEl.addEventListener('click', (event) => {
      if (event.target === sessionSettingsDialogEl) {
        closeSessionSettingsDialog();
      }
    });
  }

  if (sessionModelSelectEl) {
    sessionModelSelectEl.addEventListener('change', (event) => {
      const session = getActiveSession();
      if (!session) return;
      session.model = (event.target.value || '').trim();
      ensureSessionModel(session);
      persistState();
    });
  }

  if (clearContextButtonEl) {
    clearContextButtonEl.addEventListener('click', handleClearContext);
  }

  if (clearConversationButtonEl) {
    clearConversationButtonEl.addEventListener('click', handleClearConversation);
  }

  settingsButtonEl.addEventListener('click', () => toggleSettingsDialog(true));
  closeSettingsButtonEl.addEventListener('click', () => toggleSettingsDialog(false));
  saveSettingsButtonEl.addEventListener('click', saveSettings);
  providerSelectEl.addEventListener('change', (event) => {
    updateProviderSections(event.target.value);
    setTestConnectionStatus(null, null);
  });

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

  if (testConnectionButtonEl) {
    testConnectionButtonEl.addEventListener('click', handleTestConnection);
  }

  if (fetchModelsButtonEl) {
    fetchModelsButtonEl.addEventListener('click', handleFetchModels);
  }

  if (logsButtonEl) {
    logsButtonEl.addEventListener('click', () => toggleLogsDialog(true));
  }

  if (closeLogsButtonEl) {
    closeLogsButtonEl.addEventListener('click', () => toggleLogsDialog(false));
  }

  if (clearLogsButtonEl) {
    clearLogsButtonEl.addEventListener('click', clearLogs);
  }

  if (logsDialogEl) {
    logsDialogEl.addEventListener('click', (event) => {
      if (event.target === logsDialogEl) {
        toggleLogsDialog(false);
      }
    });
  }

  if (addAttachmentButtonEl) {
    addAttachmentButtonEl.addEventListener('click', handleAddAttachment);
  }

  window.addEventListener('chatAIBox-language-changed', () => {
    updatePasswordToggleLabels();
    renderSessions();
    renderConversation();
    renderLogs();
    applyTestConnectionStatus();
    setModelsStatus(modelsStatusState.state, {
      count: modelsStatusState.count,
      error: modelsStatusState.error
    });
    updateModelOptions();
    renderAttachmentList();
  });

  initPasswordToggles();
  renderLogs();
  loadState();
  ensureSession();
  updateModelOptions();
  renderAttachmentList();
  renderSessions();
  renderConversation();
})();
