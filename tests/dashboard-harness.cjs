const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const source = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map(match => match[1]).filter(text => text.trim()).join('\n');

function loadDashboard(overrides = {}) {
  const elements = new Map();
  const document = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, { innerHTML: '', textContent: '', value: '0' });
      return elements.get(id);
    },
    querySelectorAll: () => [],
  };
  const context = vm.createContext({ console, document, setTimeout, clearTimeout, AbortController, URL, window: { addEventListener() {} }, ...overrides });
  // Only startup is skipped. Tests execute the actual application functions.
  vm.runInContext(source.replace(/\bsetup\(\);\s*$/, ''), context, { filename: 'index.html:inline-script' });
  return { context, elements, run: expression => vm.runInContext(expression, context) };
}

module.exports = { loadDashboard, html, source, root };
