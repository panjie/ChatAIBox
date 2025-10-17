const https = require('https');

function createAzureClient(config) {
  const {
    endpoint,
    apiKey,
    deploymentName,
    apiVersion = '2023-07-01-preview'
  } = config || {};

  if (!endpoint) {
    throw new Error('Azure endpoint is required');
  }

  if (!apiKey) {
    throw new Error('Azure API key is required');
  }

  if (!deploymentName) {
    throw new Error('Azure deployment name is required');
  }

  const baseUrl = `${endpoint.replace(/\/$/, '')}/openai/deployments/${deploymentName}/chat/completions?api-version=${apiVersion}`;

  async function sendChat(messages) {
    if (!Array.isArray(messages) || messages.length === 0) {
      throw new Error('Messages array is required');
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);

    try {
      const response = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-key': apiKey
        },
        body: JSON.stringify({
          messages,
          max_tokens: 800,
          temperature: 0.7,
          top_p: 0.95
        }),
        signal: controller.signal,
        dispatcher: new https.Agent({ keepAlive: true })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Azure request failed: ${response.status} ${errorText}`);
      }

      const data = await response.json();
      return data;
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    sendChat
  };
}

module.exports = {
  createAzureClient
};
