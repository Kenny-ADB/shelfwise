export const AI_CONNECT_SCRIPT_URL = 'https://cdn.jsdelivr.net/npm/@tensorpass/aiconnect-elements@0.1/dist/aiconnect-elements.js';

const SITE_KEY_PATTERN = /^tpk_[A-Za-z0-9]{16,64}$/;
const CONFIG_KEYS = Object.freeze(['siteKey']);

const isPlainRecord = (value) => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const setLauncherVisible = (launcher, visible) => {
  if (!launcher) return;
  launcher.hidden = !visible;
};

const bindLauncher = (document, chat) => {
  if (typeof document.getElementById !== 'function') return null;
  const launcher = document.getElementById('chat-launcher');
  if (!launcher || !launcher.dataset || typeof launcher.addEventListener !== 'function') return null;
  if (launcher.dataset.chatBound === 'true') return launcher;
  launcher.dataset.chatBound = 'true';

  launcher.addEventListener('click', () => {
    if (typeof chat.show !== 'function' || typeof chat.hide !== 'function') return;
    const isOpen = typeof chat.hasAttribute === 'function' && chat.hasAttribute('open');
    if (isOpen) chat.hide();
    else chat.show();
    if (typeof launcher.setAttribute === 'function') {
      launcher.setAttribute('aria-expanded', String(!isOpen));
    }
  });

  if (typeof chat.addEventListener === 'function') {
    chat.addEventListener('aiconnect-toggle', (event) => {
      if (typeof launcher.setAttribute === 'function') {
        launcher.setAttribute('aria-expanded', String(Boolean(event?.detail?.open)));
      }
    });
  }

  return launcher;
};

export function selectSiteKey(config) {
  if (!isPlainRecord(config)) return null;
  const keys = Object.keys(config);
  if (keys.length !== CONFIG_KEYS.length) return null;
  if (!CONFIG_KEYS.every((key) => keys.includes(key))) return null;
  if (typeof config.siteKey !== 'string') return null;
  return SITE_KEY_PATTERN.test(config.siteKey) ? config.siteKey : null;
}

export function attachAiConnect({ document, config, tools } = {}) {
  if (!document || typeof document.getElementById !== 'function') return { loaded: false, reason: 'invalid-document' };
  if (!tools || typeof tools.listTools !== 'function' || typeof tools.callTool !== 'function') {
    return { loaded: false, reason: 'invalid-tools' };
  }

  const siteKey = selectSiteKey(config);
  if (siteKey === null) return { loaded: false, reason: 'invalid-config' };

  const chat = document.getElementById('ai-chat');
  if (!chat || !chat.dataset) return { loaded: false, reason: 'missing-chat' };
  if (chat.dataset.aiConnect) {
    const existingLauncher = typeof document.getElementById === 'function' ? document.getElementById('chat-launcher') : null;
    if (chat.dataset.aiConnect === 'loaded') setLauncherVisible(existingLauncher, true);
    return { loaded: false, reason: 'already-loaded' };
  }
  if (!document.head || typeof document.head.appendChild !== 'function' || typeof document.createElement !== 'function') {
    return { loaded: false, reason: 'invalid-document' };
  }

  chat.tools = tools;
  chat.dataset.aiConnect = 'loading';
  const launcher = bindLauncher(document, chat);

  const script = document.createElement('script');
  script.src = AI_CONNECT_SCRIPT_URL;
  script.defer = true;
  script.dataset.siteKey = siteKey;
  script.addEventListener('load', () => {
    chat.dataset.aiConnect = 'loaded';
    setLauncherVisible(launcher, true);
  });
  script.addEventListener('error', () => {
    chat.dataset.aiConnect = 'failed';
    setLauncherVisible(launcher, false);
  });
  document.head.appendChild(script);

  return { loaded: true };
}
