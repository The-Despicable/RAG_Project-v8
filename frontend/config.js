/**
 * Frontend Configuration Management
 * Stores and loads settings from localStorage
 */

const CONFIG_KEYS = {
  BACKEND_URL: 'rag_backend_url',
  API_KEY: 'rag_api_key',
  MODEL: 'rag_model',
  RETRIEVAL_MODE: 'rag_retrieval_mode',
  CHUNK_SIZE: 'rag_chunk_size',
  DEBUG_MODE: 'rag_debug_mode',
};

const CONFIG_DEFAULTS = {
  backendUrl: 'http://localhost:11436',
  apiKey: '',
  model: 'gemma4:31b-cloud',
  retrievalMode: 'hybrid',
  chunkSize: 512,
  debugMode: false,
};

class ConfigManager {
  static loadConfig() {
    const config = { ...CONFIG_DEFAULTS };

    // Load from localStorage
    Object.entries(CONFIG_KEYS).forEach(([key, storageKey]) => {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const configKey = key.charAt(0).toLowerCase() + key.slice(1);
        try {
          config[configKey] = JSON.parse(stored);
        } catch {
          config[configKey] = stored;
        }
      }
    });

    return config;
  }

  static saveConfig(config) {
    Object.entries(CONFIG_KEYS).forEach(([key, storageKey]) => {
      const configKey = key.charAt(0).toLowerCase() + key.slice(1);
      if (config[configKey] !== undefined) {
        localStorage.setItem(storageKey, JSON.stringify(config[configKey]));
      }
    });
  }

  static clearConfig() {
    Object.values(CONFIG_KEYS).forEach(key => localStorage.removeItem(key));
  }

  static validateBackendUrl(url) {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  static isConfigured() {
    const config = this.loadConfig();
    return config.backendUrl && ConfigManager.validateBackendUrl(config.backendUrl);
  }
}

// Make globally available
window.CONFIG = ConfigManager;