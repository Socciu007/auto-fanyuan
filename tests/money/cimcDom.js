/**
 * Mini DOM gia lap de test cac script inject vao trinh duyet cua CIMC.
 * Chi ho tro phan CSS du dung trong script: #id, .class, tag, > , space, :nth-child(n).
 */
const vm = require('node:vm');

class El {
  constructor(tag, opts = {}) {
    this.tagName = tag.toUpperCase();
    this.id = opts.id || '';
    this.classes = new Set(opts.classes || []);
    this.attrs = { ...(opts.attrs || {}) };
    this.children = [];
    this.parent = null;
    this._value = opts.value !== undefined ? String(opts.value) : '';
    this._text = opts.text || '';
    this.options = [];
    this.selectedOptions = [];
    this.onClick = opts.onClick || null;
  }

  getAttribute(name) {
    return this.attrs[name] !== undefined ? this.attrs[name] : null;
  }

  setAttribute(name, value) {
    this.attrs[name] = value;
  }

  appendChild(child) {
    child.parent = this;
    this.children.push(child);
    return child;
  }

  get className() {
    return Array.from(this.classes).join(' ');
  }

  get textContent() {
    return this._text;
  }

  get value() {
    return this._value;
  }

  set value(v) {
    this._value = v === undefined || v === null ? '' : String(v);
    if (this.tagName === 'SELECT') {
      this.selectedOptions = this.options.filter((o) => o.value === this._value);
    }
  }

  dispatchEvent(ev) {
    if (ev.type === 'click' && typeof this.onClick === 'function') this.onClick();
    return true;
  }

  click() {
    return this.dispatchEvent({ type: 'click' });
  }

  scrollIntoView() {
    return undefined;
  }

  get elementChildren() {
    return this.children;
  }

  get descendants() {
    const out = [];
    for (const child of this.children) {
      out.push(child);
      // iframe co document rieng, phan tu ben trong khong thuoc document cha
      if (child.tagName === 'IFRAME') continue;
      out.push(...child.descendants);
    }
    return out;
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }

  getElementsByTagName(tag) {
    const name = String(tag).toLowerCase();
    return this.descendants.filter((el) => el.tagName.toLowerCase() === name);
  }

  querySelectorAll(selector) {
    const parts = parseSelector(selector);
    return this.descendants.filter((el) => matchFrom(el, parts, parts.length - 1));
  }
}

/** Phan tich 1 compound selector: tag#id.class[attr="value"]:nth-child(n) */
function parseCompound(str) {
  const compound = { tag: null, id: null, classes: [], attrs: [], nth: null };
  let s = String(str).trim();
  const nth = s.match(/:nth-child\((\d+)\)/);
  if (nth) {
    compound.nth = Number(nth[1]);
    s = s.replace(nth[0], '');
  }
  const attrs = s.match(/\[[^\]]+\]/g) || [];
  compound.attrs = attrs.map((raw) => {
    const m = raw.slice(1, -1).match(/^([\w-]+)\s*=\s*["']?([^"']*)["']?$/);
    return m ? { name: m[1], value: m[2] } : { name: raw.slice(1, -1), value: null };
  });
  s = s.replace(/\[[^\]]+\]/g, '');
  const id = s.match(/#([\w-]+)/);
  if (id) {
    compound.id = id[1];
    s = s.replace(id[0], '');
  }
  const classes = s.match(/\.([\w-]+)/g) || [];
  compound.classes = classes.map((c) => c.slice(1));
  s = s.replace(/\.[\w-]+/g, '');
  const tag = s.match(/^([\w-]+)/);
  if (tag) compound.tag = tag[1].toLowerCase();
  return compound;
}

/** Tach selector thanh danh sach compound kem bo to hop (bo qua dau ngoac/cau trong [attr="..."]) */
function parseSelector(selector) {
  const parts = [];
  let current = '';
  let depth = 0;
  let quote = null;

  const pushCompound = () => {
    if (!current.trim()) { current = ''; return; }
    parts.push({ compound: parseCompound(current), combinator: ' ' });
    current = '';
  };

  for (const ch of String(selector)) {
    if (quote) {
      current += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; current += ch; continue; }
    if (ch === '[') depth++;
    if (ch === ']') depth--;
    if (depth === 0 && ch === '>') {
      pushCompound();
      if (parts.length) parts[parts.length - 1].combinator = '>';
      continue;
    }
    if (depth === 0 && /\s/.test(ch)) {
      pushCompound();
      continue;
    }
    current += ch;
  }
  pushCompound();
  return parts;
}

function matchesCompound(el, compound) {
  if (compound.tag && el.tagName.toLowerCase() !== compound.tag) return false;
  if (compound.id && el.id !== compound.id) return false;
  for (const cls of compound.classes) {
    if (!el.classes.has(cls)) return false;
  }
  for (const attr of compound.attrs) {
    const value = el.getAttribute(attr.name);
    if (attr.value === null) {
      if (value === null) return false;
    } else if (String(value) !== attr.value) {
      return false;
    }
  }
  if (compound.nth) {
    const siblings = el.parent ? el.parent.elementChildren : [el];
    if (siblings.indexOf(el) + 1 !== compound.nth) return false;
  }
  return true;
}

function matchFrom(el, parts, index) {
  if (index < 0) return true;
  if (!matchesCompound(el, parts[index].compound)) return false;
  if (index === 0) return true;
  const combinator = parts[index].combinator;
  if (combinator === '>') {
    return el.parent ? matchFrom(el.parent, parts, index - 1) : false;
  }
  let ancestor = el.parent;
  while (ancestor) {
    if (matchFrom(ancestor, parts, index - 1)) return true;
    ancestor = ancestor.parent;
  }
  return false;
}

/** Tao 1 document gia lap cho script inject chay trong vm context */
function createContext(rootEl) {
  const document = {
    body: rootEl,
    getElementsByTagName: (tag) => rootEl.descendants.filter((el) => el.tagName.toLowerCase() === tag.toLowerCase()),
    querySelector: (sel) => rootEl.querySelector(sel),
    querySelectorAll: (sel) => rootEl.querySelectorAll(sel),
  };
  const context = {
    document,
    window: { document },
    console,
    setTimeout,
    clearTimeout,
    Event: class {
      constructor(type, opts = {}) {
        this.type = type;
        Object.assign(this, opts);
      }
    },
    MouseEvent: class {
      constructor(type, opts = {}) {
        this.type = type;
        Object.assign(this, opts);
      }
    },
    InputEvent: class {
      constructor(type, opts = {}) {
        this.type = type;
        Object.assign(this, opts);
      }
    },
  };
  return vm.createContext(context);
}

/** Chay 1 script inject voi document gia lap, tra ve ket qua cua script */
async function runScript(script, rootEl) {
  const context = createContext(rootEl);
  return vm.runInContext(script, context);
}

module.exports = { El, createContext, runScript };
