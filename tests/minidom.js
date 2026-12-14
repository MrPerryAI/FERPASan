// A very small XML DOM, just enough for js/office.js, so the Office tests run in plain node
// without installing anything. It is test scaffolding only: the page uses the browser's own DOMParser.
'use strict';

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unescapeXml = (s) => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (m, hx, dc, nm) => (hx ? String.fromCodePoint(parseInt(hx, 16)) : dc ? String.fromCodePoint(+dc) : ENT[nm] || m));
const escapeText = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escapeAttr = (s) => escapeText(s).replace(/"/g, '&quot;');

class Attr {
  constructor(name, value, ns) {
    this.name = name;
    this.value = value;
    this.namespaceURI = ns || null;
    this.localName = name.includes(':') ? name.split(':')[1] : name;
  }
}

class Node {
  constructor(type) { this.nodeType = type; this.parentNode = null; this.childNodes = []; }
}

class Text extends Node {
  constructor(data) { super(3); this.data = data; }
  get textContent() { return this.data; }
}

class Element extends Node {
  constructor(qname, ns) {
    super(1);
    this.tagName = qname;
    this.localName = qname.includes(':') ? qname.split(':')[1] : qname;
    this.namespaceURI = ns || null;
    this.attributes = [];
  }
  get children() { return this.childNodes.filter((n) => n.nodeType === 1); }
  get childElementCount() { return this.children.length; }
  get textContent() { return this.childNodes.map((n) => n.textContent).join(''); }
  set textContent(v) {
    for (const c of this.childNodes) c.parentNode = null;
    this.childNodes = [];
    if (v !== '') this.appendChild(new Text(String(v)));
  }
  getAttribute(n) { const a = this.attributes.find((x) => x.name === n); return a ? a.value : null; }
  setAttribute(n, v) { this.setAttributeNS(null, n, v); }
  setAttributeNS(ns, n, v) {
    const a = this.attributes.find((x) => x.name === n);
    if (a) a.value = String(v); else this.attributes.push(new Attr(n, String(v), ns));
  }
  appendChild(c) { c.parentNode = this; this.childNodes.push(c); return c; }
  removeChild(c) { this.childNodes = this.childNodes.filter((x) => x !== c); c.parentNode = null; return c; }
  getElementsByTagName(name) {
    const out = [];
    const walk = (el) => { for (const c of el.children) { if (name === '*' || c.tagName === name || c.localName === name) out.push(c); walk(c); } };
    walk(this);
    return out;
  }
}

class Document {
  constructor() { this.documentElement = null; }
  getElementsByTagName(name) {
    if (!this.documentElement) return [];
    const out = name === '*' || this.documentElement.tagName === name ? [this.documentElement] : [];
    return out.concat(this.documentElement.getElementsByTagName(name));
  }
  createElementNS(ns, qname) { return new Element(qname, ns); }
}

class DOMParser {
  parseFromString(str) {
    const doc = new Document();
    try {
      const stack = [];
      const scopes = [{ xml: 'http://www.w3.org/XML/1998/namespace' }];
      const re = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<!DOCTYPE[^>]*>|<\/([^\s>]+)\s*>|<([^\s/>]+)((?:\s+[^\s=]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
      let m;
      while ((m = re.exec(str))) {
        if (m[1] !== undefined || m[6] !== undefined) {
          const top = stack[stack.length - 1];
          const data = m[1] !== undefined ? m[1] : unescapeXml(m[6]);
          if (top) top.appendChild(new Text(data));
        } else if (m[2]) {
          const el = stack.pop();
          if (!el || el.tagName !== m[2]) throw new Error('mismatched tag ' + m[2]);
          scopes.pop();
        } else if (m[3]) {
          const attrs = [];
          for (const a of m[4].matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs.push([a[1], unescapeXml(a[2] !== undefined ? a[2] : a[3])]);
          const scope = { ...scopes[scopes.length - 1] };
          for (const [n, v] of attrs) { if (n === 'xmlns') scope[''] = v; else if (n.startsWith('xmlns:')) scope[n.slice(6)] = v; }
          const prefix = m[3].includes(':') ? m[3].split(':')[0] : '';
          const el = new Element(m[3], scope[prefix] || null);
          for (const [n, v] of attrs) el.attributes.push(new Attr(n, v, n.includes(':') ? scope[n.split(':')[0]] : null));
          const parent = stack[stack.length - 1];
          if (parent) parent.appendChild(el); else doc.documentElement = el;
          if (m[5]) { /* self-closing */ } else { stack.push(el); scopes.push(scope); }
        }
      }
      if (stack.length || !doc.documentElement) throw new Error('unclosed tag');
    } catch (e) {
      const bad = new Document();
      bad.documentElement = new Element('parsererror');
      return bad;
    }
    return doc;
  }
}

class XMLSerializer {
  serializeToString(doc) {
    const ser = (n) => {
      if (n.nodeType === 3) return escapeText(n.data);
      const attrs = n.attributes.map((a) => ' ' + a.name + '="' + escapeAttr(a.value) + '"').join('');
      const inner = n.childNodes.map(ser).join('');
      return inner ? '<' + n.tagName + attrs + '>' + inner + '</' + n.tagName + '>' : '<' + n.tagName + attrs + '/>';
    };
    return ser(doc.documentElement);
  }
}

function install(g) {
  g.DOMParser = DOMParser;
  g.XMLSerializer = XMLSerializer;
}

module.exports = { install, DOMParser, XMLSerializer };
