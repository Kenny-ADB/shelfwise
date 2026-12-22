import test from 'node:test';
import assert from 'node:assert/strict';
import { AI_CONNECT_SCRIPT_URL, attachAiConnect, selectSiteKey } from './ai-connect.js';

const VALID_KEY = 'tpk_OnQuxDxPMIBBkeyEJfoTf2AI';

const createFakeDocument = () => {
  const appended = [];
  const listeners = new Map();
  const script = {
    dataset: {},
    addEventListener(type, handler) {
      listeners.set(type, handler);
    },
  };
  const chat = { dataset: {} };
  const document = {
    getElementById(id) {
      return id === 'ai-chat' ? chat : null;
    },
    createElement(tag) {
      assert.equal(tag, 'script');
      return script;
    },
    head: {
      appendChild(node) {
        appended.push(node);
        return node;
      },
    },
  };
  return { document, chat, script, appended, listeners };
};

const tools = {
  async listTools() {
    return [];
  },
  async callTool() {
    return '{}';
  },
};

test('selectSiteKey accepts only the declared key shape and exact config keys', () => {
  assert.equal(selectSiteKey({ siteKey: VALID_KEY }), VALID_KEY);
  assert.equal(selectSiteKey(Object.assign(Object.create(null), { siteKey: VALID_KEY })), VALID_KEY);

  for (const invalid of [
    undefined,
    null,
    [],
    {},
    { siteKey: '' },
    { siteKey: 'tpk_' },
    { siteKey: 'not-a-key' },
    { siteKey: 'tpk_bad key with spaces' },
    { siteKey: `${VALID_KEY}\n` },
    { siteKey: 'a'.repeat(80) },
    { siteKey: VALID_KEY, extra: 'not-allowed' },
    { siteKey: 42 },
  ]) {
    assert.equal(selectSiteKey(invalid), null);
  }
});

test('attachAiConnect fails closed without mutating the page when config or tools are invalid', () => {
  const fake = createFakeDocument();
  assert.deepEqual(attachAiConnect({ document: fake.document, config: { siteKey: '' }, tools }), {
    loaded: false,
    reason: 'invalid-config',
  });
  assert.equal(fake.chat.tools, undefined);
  assert.equal(fake.chat.dataset.aiConnect, undefined);
  assert.equal(fake.appended.length, 0);

  assert.deepEqual(attachAiConnect({ document: fake.document, config: { siteKey: VALID_KEY }, tools: {} }), {
    loaded: false,
    reason: 'invalid-tools',
  });
  assert.equal(fake.appended.length, 0);

  assert.deepEqual(attachAiConnect({ tools, config: { siteKey: VALID_KEY } }), {
    loaded: false,
    reason: 'invalid-document',
  });
});

test('attachAiConnect mounts the exact allowlisted script once with validated key and tools', () => {
  const fake = createFakeDocument();
  assert.deepEqual(attachAiConnect({ document: fake.document, config: { siteKey: VALID_KEY }, tools }), {
    loaded: true,
  });
  assert.equal(fake.chat.tools, tools);
  assert.equal(fake.chat.dataset.aiConnect, 'loading');
  assert.equal(fake.script.src, AI_CONNECT_SCRIPT_URL);
  assert.equal(fake.script.defer, true);
  assert.equal(fake.script.dataset.siteKey, VALID_KEY);
  assert.deepEqual(fake.appended, [fake.script]);

  fake.listeners.get('load')?.();
  assert.equal(fake.chat.dataset.aiConnect, 'loaded');

  assert.deepEqual(attachAiConnect({ document: fake.document, config: { siteKey: VALID_KEY }, tools }), {
    loaded: false,
    reason: 'already-loaded',
  });
  assert.equal(fake.appended.length, 1);
});

test('attachAiConnect records a failed script load and keeps the custom launcher hidden', () => {
  const fake = createFakeDocument();
  assert.equal(attachAiConnect({ document: fake.document, config: { siteKey: VALID_KEY }, tools }).loaded, true);
  fake.listeners.get('error')?.();
  assert.equal(fake.chat.dataset.aiConnect, 'failed');
  assert.equal(attachAiConnect({ document: fake.document, config: { siteKey: VALID_KEY }, tools }).reason, 'already-loaded');
});

test('attachAiConnect binds the custom Chat launcher and syncs its open state', () => {
  const fake = createFakeDocument();
  let chatOpen = false;
  const chatListeners = new Map();
  fake.chat.hasAttribute = (name) => name === 'open' && chatOpen;
  fake.chat.show = () => {
    chatOpen = true;
  };
  fake.chat.hide = () => {
    chatOpen = false;
  };
  fake.chat.addEventListener = (type, handler) => chatListeners.set(type, handler);

  const launcherListeners = new Map();
  const attributes = {};
  const launcher = {
    hidden: true,
    dataset: {},
    addEventListener(type, handler) {
      launcherListeners.set(type, handler);
    },
    setAttribute(name, value) {
      attributes[name] = value;
    },
  };
  const originalGetElementById = fake.document.getElementById;
  fake.document.getElementById = (id) => {
    if (id === 'chat-launcher') return launcher;
    return originalGetElementById.call(fake.document, id);
  };

  assert.equal(attachAiConnect({ document: fake.document, config: { siteKey: VALID_KEY }, tools }).loaded, true);
  assert.equal(launcher.hidden, true);

  fake.listeners.get('load')?.();
  assert.equal(launcher.hidden, false);

  launcherListeners.get('click')?.();
  assert.equal(chatOpen, true);
  assert.equal(attributes['aria-expanded'], 'true');
  chatListeners.get('aiconnect-toggle')?.({ detail: { open: true } });
  assert.equal(attributes['aria-expanded'], 'true');

  launcherListeners.get('click')?.();
  assert.equal(chatOpen, false);
  assert.equal(attributes['aria-expanded'], 'false');
  chatListeners.get('aiconnect-toggle')?.({ detail: { open: false } });
  assert.equal(attributes['aria-expanded'], 'false');
});
