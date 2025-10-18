const translations = {
  en: {
    newChat: 'New Chat',
    send: 'Send',
    welcome: 'Welcome to ChatAIBox',
    settings: 'Settings',
    save: 'Save',
    aiProvider: 'AI Provider',
    azureEndpoint: 'Azure Endpoint',
    azureApiKey: 'Azure API Key',
    azureDeployment: 'Deployment Name',
    azureApiVersion: 'API Version',
    deepseekBaseUrl: 'API Base URL',
    deepseekApiKey: 'API Key',
    deepseekModel: 'Model ID',
    emptyState: 'Start a conversation to see messages here.',
    messagePlaceholder: 'Type a message...',
    userLabel: 'You',
    assistantLabel: 'AI',
    renameSession: 'Rename conversation',
    renameSessionPrompt: 'Enter a new name for this conversation',
    showApiKey: 'Show API key',
    hideApiKey: 'Hide API key',
    logs: 'Logs',
    logsEmpty: 'No log entries yet.',
    clearLogs: 'Clear logs',
    close: 'Close',
    testConnection: 'Test connection',
    testingConnection: 'Testing…',
    testConnectionSuccess: 'Connection successful.',
    testConnectionFailure: 'Connection failed.',
    logLevelInfo: 'Info',
    logLevelError: 'Error',
    logSending: 'Sending message via {provider}.',
    logResponseSuccess: 'Received response from {provider}.',
    logResponseError: 'Error from {provider}: {error}.',
    logTestConnectionStart: 'Testing connection for {provider}.',
    logTestConnectionSuccess: 'Test for {provider} succeeded.',
    logTestConnectionFailure: 'Test for {provider} failed: {error}.',
    systemPrompt: 'System Prompt',
    systemPromptDescription: 'Customize how the assistant behaves at the start of this conversation.',
    systemPromptPlaceholder: 'e.g. You are a helpful assistant who answers in Chinese.',
    cancel: 'Cancel',
    addAttachment: 'Add attachment',
    removeAttachment: 'Remove',
    attachmentsLabel: 'Attachments',
    attachmentTooLarge: 'Attachment exceeds the 5 MB limit.',
    attachmentReadError: 'Failed to read attachment.',
    attachmentLimitReached: 'You can attach up to {limit} files per message.',
    attachmentMessagePlaceholder: 'Shared {count} attachment(s).',
    sessionSettings: 'Session Settings',
    conversationTitle: 'Conversation Title',
    conversationTitlePlaceholder: 'Enter a custom name',
    saveChanges: 'Save changes',
    conversationModel: 'Conversation Model',
    clearContext: 'Clear context',
    clearConversation: 'Clear conversation',
    fetchModels: 'Fetch models',
    modelsStatusIdle: 'Models not loaded.',
    modelsStatusLoading: 'Fetching models…',
    modelsStatusSuccess: 'Loaded {count} model(s).',
    modelsStatusError: 'Failed to fetch models: {error}.',
    noModelsAvailable: 'No models available',
    logContextCleared: 'Cleared conversation context.',
    logConversationCleared: 'Cleared conversation content.'
  },
  zh: {
    newChat: '新建会话',
    send: '发送',
    welcome: '欢迎使用 ChatAIBox',
    settings: '设置',
    save: '保存',
    aiProvider: 'AI 服务商',
    azureEndpoint: 'Azure Endpoint 地址',
    azureApiKey: 'Azure API Key',
    azureDeployment: '模型部署名称',
    azureApiVersion: 'API 版本',
    deepseekBaseUrl: 'API 基础地址',
    deepseekApiKey: 'API Key',
    deepseekModel: '模型名称',
    emptyState: '开始聊天，消息会显示在这里。',
    messagePlaceholder: '请输入消息...',
    userLabel: '我',
    assistantLabel: '助手',
    renameSession: '重命名会话',
    renameSessionPrompt: '请输入新的会话名称',
    showApiKey: '显示 API Key',
    hideApiKey: '隐藏 API Key',
    logs: '日志',
    logsEmpty: '暂无日志记录。',
    clearLogs: '清空日志',
    close: '关闭',
    testConnection: '测试连接',
    testingConnection: '正在测试…',
    testConnectionSuccess: '连接成功。',
    testConnectionFailure: '连接失败。',
    logLevelInfo: '信息',
    logLevelError: '错误',
    logSending: '正在通过 {provider} 发送消息。',
    logResponseSuccess: '已收到来自 {provider} 的响应。',
    logResponseError: '来自 {provider} 的错误：{error}。',
    logTestConnectionStart: '正在测试 {provider} 连接。',
    logTestConnectionSuccess: '{provider} 连接测试成功。',
    logTestConnectionFailure: '{provider} 连接测试失败：{error}。',
    systemPrompt: '系统提示词',
    systemPromptDescription: '为当前会话设置助手的默认行为。',
    systemPromptPlaceholder: '例如：你是一名中文助理，回答要简洁。',
    cancel: '取消',
    addAttachment: '添加附件',
    removeAttachment: '移除',
    attachmentsLabel: '附件',
    attachmentTooLarge: '附件超过 5 MB 限制。',
    attachmentReadError: '读取附件失败。',
    attachmentLimitReached: '每条消息最多可附加 {limit} 个附件。',
    attachmentMessagePlaceholder: '分享了 {count} 个附件。',
    sessionSettings: '会话设置',
    conversationTitle: '会话名称',
    conversationTitlePlaceholder: '请输入自定义名称',
    saveChanges: '保存更改',
    conversationModel: '会话模型',
    clearContext: '清除上下文',
    clearConversation: '清除会话内容',
    fetchModels: '获取模型列表',
    modelsStatusIdle: '尚未加载模型。',
    modelsStatusLoading: '正在获取模型…',
    modelsStatusSuccess: '已获取 {count} 个模型。',
    modelsStatusError: '获取模型失败：{error}。',
    noModelsAvailable: '暂无可用模型',
    logContextCleared: '已清除上下文。',
    logConversationCleared: '已清除会话内容。'
  }
};

let currentLanguage = 'en';

function applyTranslations(lang) {
  document
    .querySelectorAll('[data-i18n]')
    .forEach((element) => {
      const key = element.dataset.i18n;
      if (translations[lang][key]) {
        element.textContent = translations[lang][key];
      }
    });

  document
    .querySelectorAll('[data-i18n-aria-label]')
    .forEach((element) => {
      const key = element.dataset.i18nAriaLabel;
      if (translations[lang][key]) {
        element.setAttribute('aria-label', translations[lang][key]);
      }
    });

  document
    .querySelectorAll('[data-i18n-title]')
    .forEach((element) => {
      const key = element.dataset.i18nTitle;
      if (translations[lang][key]) {
        element.setAttribute('title', translations[lang][key]);
      }
    });

  document
    .querySelectorAll('[data-i18n-placeholder]')
    .forEach((element) => {
      const key = element.dataset.i18nPlaceholder;
      if (translations[lang][key]) {
        element.setAttribute('placeholder', translations[lang][key]);
      }
    });

  const messageInput = document.getElementById('message-input');
  if (messageInput) {
    messageInput.placeholder = translations[lang].messagePlaceholder;
  }
}

function setLanguage(lang) {
  if (!translations[lang]) return;
  currentLanguage = lang;
  document.documentElement.lang = lang;
  applyTranslations(lang);
  window.dispatchEvent(
    new CustomEvent('chatAIBox-language-changed', { detail: { language: currentLanguage } })
  );
}

function t(key, params = {}) {
  const template = translations[currentLanguage][key];
  if (!template) return key;
  return template.replace(/\{(\w+)\}/g, (match, p1) => {
    if (params[p1] === undefined || params[p1] === null) return match;
    return String(params[p1]);
  });
}

document.addEventListener('DOMContentLoaded', () => setLanguage(currentLanguage));

window.i18n = {
  setLanguage,
  t,
  get language() {
    return currentLanguage;
  }
};
