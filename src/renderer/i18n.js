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
    emptyState: 'Start a conversation to see messages here.',
    messagePlaceholder: 'Type a message...',
    userLabel: 'You',
    assistantLabel: 'AI'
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
    emptyState: '开始聊天，消息会显示在这里。',
    messagePlaceholder: '请输入消息...',
    userLabel: '我',
    assistantLabel: '助手'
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
}

function t(key) {
  return translations[currentLanguage][key] || key;
}

document.addEventListener('DOMContentLoaded', () => setLanguage(currentLanguage));

window.i18n = {
  setLanguage,
  t,
  get language() {
    return currentLanguage;
  }
};
