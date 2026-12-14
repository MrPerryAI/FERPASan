/*
 * Core logic: find names, invent code names, build find-and-replace rules, and read/write the key.
 * Pure JavaScript, no network.
 */
(function (global) {
  'use strict';

  const { DICT, PROPER_NOUNS, ACRONYMS, FIRST_NAMES, SURNAMES, WORD_SURNAMES, BIG_SURNAMES, TITLE_ABBR, HISTORIC_TITLES, COMMON_WORDS, FAMOUS, PLACES, COMMON_WORD_NAMES, NOT_NAMES, HONORIFICS, ADJECTIVES, CREATURES } = global.FNames;

  // ---------- text helpers ----------

  const APOS = /[‘’ʼ`´]/g;
  const DASH = /[‐‑‒–]/g;
  const SPACE = /[\s   ]+/g;

  function norm(s) {
    return String(s).normalize('NFC').replace(APOS, "'").replace(DASH, '-').replace(SPACE, ' ').trim().toLowerCase();
  }

  function tidy(s) {
    return String(s).normalize('NFC').replace(APOS, "'").replace(SPACE, ' ').trim();
  }

  const isUpper = (s) => s === s.toUpperCase() && s !== s.toLowerCase();
  const isCap = (s) => /^\p{Lu}/u.test(s);

  function randInt(n) {
    const a = new Uint32Array(1);
    (global.crypto || globalThis.crypto).getRandomValues(a);
    return a[0] % n;
  }
  const pick = (arr) => arr[randInt(arr.length)];

  function escapeRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // Names are matched without accents and without invisible characters, so "José" in a class list
  // matches "Jose", a decomposed "Jose\u0301" (macOS file names, PDFs), and a name with a soft hyphen or
  // zero-width space inside it (Word and web pastes).
  const DROP = /[\p{M}\u00AD\u200B-\u200D\u2060\uFEFF]/gu;
  const LETTER_FOLD = { 'ł': 'l', 'Ł': 'L', 'ø': 'o', 'Ø': 'O', 'đ': 'd', 'Đ': 'D', 'ı': 'i', 'ð': 'd', 'Ð': 'D' };
  const foldChar = (c) => LETTER_FOLD[c] || c;
  const foldPlain = (s) => (/^[\x00-\x7f]*$/.test(s) ? s : String(s).normalize('NFD').replace(DROP, '').replace(/[łŁøØđĐıðÐ]/g, foldChar));

  /** Folded copy of str plus, for each folded UTF-16 unit, where it starts and ends in the original. */
  function foldWithMap(str) {
    let out = '';
    const os = [], oe = [];
    let i = 0;
    for (const ch of str) {
      const len = ch.length;
      const base = foldPlain(ch);
      if (!base) { if (oe.length) oe[oe.length - 1] = i + len; }
      else for (let k = 0; k < base.length; k++) { out += base[k]; os.push(i); oe.push(i + len); }
      i += len;
    }
    return { s: out, os, oe };
  }

  // Turn a literal like "O'Brien  Mary-Kate" into a pattern tolerant of curly quotes,
  // non-breaking spaces, and different hyphens (all common in Word documents).
  const WRAPPED = /(?<=\p{L})[\-\u00AD\u2010\u2011][ \t]*\r?\n[ \t]*(?=\p{L})/gu; // the line wrap flexPattern allows inside a long word
  function flexPattern(literal) {
    const t = tidy(literal);
    // PDFs and printed text wrap long names at a hyphen: "Chukwue-" / "meka". Allow that inside words of 6+ letters.
    const wrap = '(?:[\\-\\u00AD\\u2010\\u2011][ \\t]*\\r?\\n[ \\t]*)?';
    const isL = (c) => /[\p{L}]/u.test(c || '');
    return t
      .split('')
      .map((ch, i) => {
        let pat;
        if (ch === ' ') pat = '[\\s\\u00A0\\u2007\\u202F]+';
        else if (ch === "'") pat = "['\\u2018\\u2019\\u02BC]";
        else if (ch === '-') pat = '[-\\u2010\\u2011\\u2012\\u2013]';
        else pat = escapeRe(ch);
        return pat + (isL(ch) && isL(t[i + 1]) && wordLen(t, i) >= 6 && posInWord(t, i) >= 3 && wordLen(t, i) - posInWord(t, i) >= 3 ? wrap : '');
      })
      .join('');
  }
  // length of the letter run around index i, and how many letters of it are at or before i
  function wordLen(t, i) { let a = i, b = i; while (a > 0 && /\p{L}/u.test(t[a - 1])) a--; while (b < t.length - 1 && /\p{L}/u.test(t[b + 1])) b++; return b - a + 1; }
  function posInWord(t, i) { let a = i; while (a > 0 && /\p{L}/u.test(t[a - 1])) a--; return i - a + 1; }

  // ---------- Matcher: one compiled regex for many find-and-replace rules ----------

  /**
   * rules: [{ find, replace, careful, meta }]
   *  - careful: only match when Capitalized or ALL CAPS (for names that are also normal words)
   */
  class Matcher {
    constructor(rules) {
      this.lookup = new Map();
      for (const r of rules) {
        if (!r.find || !tidy(r.find)) continue;
        const k = norm(foldPlain(r.find));
        if (!this.lookup.has(k)) this.lookup.set(k, r);
      }
      const finds = [...this.lookup.values()].map((r) => foldPlain(r.find)).sort((a, b) => b.length - a.length);
      this.re = finds.length
        ? new RegExp('(?<![\\p{L}\\p{M}\\p{N}@])(?:' + finds.map(flexPattern).join('|') + ')(?![\\p{L}\\p{M}\\p{N}]|@|[.+_\\-][\\p{L}\\p{N}._+\\-]*@)', 'giu')
        : null;
    }

    get size() { return this.lookup.size; }

    /** Returns non-overlapping edits [{start, end, text, rule}] in order. */
    findEdits(str) {
      const out = [];
      if (!this.re || !str) return out;
      const re = this.re;
      const f = /^[\x00-\x7f]*$/.test(str) ? null : foldWithMap(str);
      const hay = f ? f.s : str;
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(hay))) {
        const folded = m[0];
        const start = f ? f.os[m.index] : m.index;
        const end = f ? f.oe[m.index + folded.length - 1] : m.index + folded.length;
        const hit = f ? str.slice(start, end) : folded;
        const rule = this.lookup.get(norm(folded.replace(WRAPPED, '')));
        if (!rule || (rule.careful && !isCap(hit))) {
          re.lastIndex = m.index + 1;
          continue;
        }
        let text = rule.replace;
        if (hit.length > 1 && isUpper(hit) && /\p{L}{2}/u.test(hit)) text = text.toUpperCase();
        out.push({ start, end, text, rule });
      }
      return out;
    }

    replace(str) {
      const edits = this.findEdits(str);
      if (!edits.length) return { text: str, edits };
      let res = '', last = 0;
      for (const e of edits) {
        res += str.slice(last, e.start) + e.text;
        last = e.end;
      }
      return { text: res + str.slice(last), edits };
    }
  }

  // ---------- parsing a name ----------

  const SUFFIXES = new Set(['jr', 'jr.', 'sr', 'sr.', 'ii', 'iii', 'iv', 'v']);
  const PARTICLES = new Set(['de', 'del', 'della', 'der', 'la', 'le', 'van', 'von', 'da', 'di', 'du', 'dos', 'das', 'bin', 'ibn', 'al', 'el', 'st.', 'st', 'ten', 'ter']);
  const NAME_CHARS = /^[\p{L}\p{M}][\p{L}\p{M}'.\- ]*$/u;

  function cleanToken(t) {
    return t.replace(/^[^\p{L}\p{M}]+|[^\p{L}\p{M}.]+$/gu, '').replace(/\.$/, (d) => d);
  }

  /** "Johnson, Emma R." | "Emma Rose Johnson" | "Elizabeth (Liz) Smith" | "Maria de la Cruz" */
  function parseName(raw) {
    let s = tidy(raw);
    if (!s) return null;
    let nick = null;
    s = s.replace(/\(([^)]+)\)|"([^"]+)"|“([^”]+)”/g, (_, a, b, c) => {
      nick = tidy(a || b || c);
      return ' ';
    }).replace(/\s+/g, ' ').trim();

    let first, last = null, middles = [];
    if (s.includes(',')) {
      const [l, ...rest] = s.split(',');
      const restTokens = rest.join(' ').split(' ').map(cleanToken).filter(Boolean).filter((t) => !SUFFIXES.has(t.toLowerCase()));
      last = cleanToken(l.trim());
      if (!restTokens.length) return last && NAME_CHARS.test(last) ? { first: null, last, middles: [], nick: null } : null; // "Okonkwo," = last name only
      else { first = restTokens[0]; middles = restTokens.slice(1); }
    } else {
      const parts = s.split(/\t| {2,}/).map((p) => p.trim()).filter(Boolean);
      let tokens;
      if (parts.length === 2 && !parts[0].includes(' ') && !parts[1].includes(' ')) {
        // pasted from two spreadsheet columns: guess which one is the first name
        const a = FIRST_NAMES.has(parts[0].toLowerCase()), b = FIRST_NAMES.has(parts[1].toLowerCase());
        tokens = b && !a ? [parts[1], parts[0]] : parts;
      } else tokens = s.split(' ');
      tokens = tokens.map(cleanToken).filter(Boolean).filter((t) => !SUFFIXES.has(t.toLowerCase()));
      if (!tokens.length) return null;
      first = tokens[0];
      if (tokens.length > 1) {
        // gather surname particles: "Maria de la Cruz"
        let li = tokens.length - 1;
        while (li - 1 > 0 && PARTICLES.has(tokens[li - 1].toLowerCase())) li--;
        last = tokens.slice(li).join(' ');
        middles = tokens.slice(1, li);
      }
    }
    if (!first || !NAME_CHARS.test(first)) return null;
    if (last && !NAME_CHARS.test(last)) return null;
    first = first.replace(/\.$/, '');
    if (nick && !NAME_CHARS.test(nick)) nick = null;
    // A single word like "Ramirez" is a last name, not a first name.
    if (!last && isSurnameWord(first)) return { first: null, last: first, middles: [], nick: null };
    return { first, last, middles, nick };
  }

  /** True for words that are surnames and not (also) first names: "Ramirez", "Johnson", "Smith-Jones". */
  function isSurnameWord(w) {
    const l = foldPlain(String(w).toLowerCase());
    if (FIRST_NAMES.has(l)) return false;
    if (SURNAMES.has(l)) return true;
    return l.includes('-') && l.split('-').every((x) => SURNAMES.has(x));
  }

  /** The separate words of a compound last name: "Smith-Jones" -> Smith, Jones; "de la Cruz" -> Cruz. */
  function surnameParts(last) {
    const parts = String(last).split(/[\s\-]+/).filter((x) => x.length > 1 && !PARTICLES.has(x.toLowerCase()));
    return parts.length > 1 || parts[0] !== last ? parts : [];
  }

  function looksLikeName(v) {
    const s = tidy(v);
    if (s.length < 2 || s.length > 60) return false;
    if (!/^[\p{L}\p{M}][\p{L}\p{M}'.\-\s,()"“”]*$/u.test(s)) return false;
    const words = s.split(/[\s,]+/).filter(Boolean);
    if (words.length > 5) return false;
    if (words.every((w) => NOT_NAMES.has(w.toLowerCase().replace(/\.$/, '')))) return false;
    return true;
  }

  // ---------- detection ----------

  let personSeq = 0;

  class Detection {
    constructor() {
      this.people = new Map(); // key -> person
      this.contacts = new Map(); // norm value -> contact
    }

    key(p) { return norm(p.first || '') + '|' + norm(p.last || '') + '|' + (p.title ? 'adult' : ''); }

    addPerson(parsed, source, confidence, extra) {
      if (!parsed) return null;
      const p = { first: parsed.first || null, last: parsed.last || null, middles: parsed.middles || [], nick: parsed.nick || null, ...extra };
      if (!p.first && !p.last) return null;
      if (p.first && NOT_NAMES.has(p.first.toLowerCase()) && !p.last && !p.candidate) return null;
      const k = this.key(p);
      let cur = this.people.get(k);
      if (!cur) {
        cur = { id: 'p' + ++personSeq, first: p.first, last: p.last, middles: [], nick: null, title: p.title || null, loneLast: !!p.loneLast, sources: new Set(), confidence, count: 0, contexts: [], candidate: !!p.candidate };
        this.people.set(k, cur);
      }
      for (const m of p.middles) if (!cur.middles.some((x) => norm(x) === norm(m))) cur.middles.push(m);
      if (p.nick && !cur.nick) cur.nick = p.nick;
      if (!p.loneLast) cur.loneLast = false;
      if (!p.candidate) cur.candidate = false;
      cur.sources.add(source);
      const rank = { high: 3, check: 2, maybe: 1 };
      if (rank[confidence] > rank[cur.confidence]) cur.confidence = confidence;
      return cur;
    }

    addContact(kind, value, ctx) {
      const k = norm(value);
      let c = this.contacts.get(k);
      if (!c) {
        c = { id: 'c' + ++personSeq, kind, value: tidy(value), count: 0, contexts: [] };
        this.contacts.set(k, c);
      }
      c.count++;
      if (ctx && c.contexts.length < 2) c.contexts.push(ctx);
    }
  }

  const MONTHS = new Set(['may', 'june', 'april', 'august']);
  const MONTH_PREP = new Set(['in', 'on', 'of', 'since', 'until', 'by', 'during', 'next', 'last', 'this', 'early', 'late', 'mid', 'every', 'through', 'before', 'after', 'from', 'to']);
  const HONOR_RE = new RegExp('^(?:' + HONORIFICS.join('|') + ')$', 'i');
  // "New York", "Los Angeles", "San Jose", "Fort Worth": place names, not people.
  const PLACE_PREFIX = new Set(['new', 'los', 'las', 'san', 'santa', 'santo', 'st', 'saint', 'fort', 'ft', 'port', 'mount', 'mt', 'lake', 'el', 'la', 'le', 'des', 'baton', 'palo', 'grand', 'north', 'south', 'east', 'west', 'upper', 'lower']);
  // "Johnson Elementary", "Harvard University": the word before these is not a student.
  const ORG_WORDS = new Set(['elementary', 'middle', 'high', 'school', 'schools', 'university', 'college', 'academy', 'county', 'city', 'township', 'street', 'st', 'road', 'rd', 'avenue', 'ave', 'drive', 'lane', 'blvd', 'hall', 'library', 'park', 'center', 'centre', 'hospital', 'foundation', 'company', 'inc', 'corp', 'award', 'building', 'field', 'stadium', 'river', 'lake', 'island', 'mountain', 'valley', 'bridge', 'district', 'act', 'v', 'vs']);
  const WORD_RE = /[\p{L}\p{M}]+(?:['’\-][\p{L}\p{M}]+)*/gu;

  const EMAIL_RE = /[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g;
  const PHONE_RE = /(?<![\d\w])(?:\+?1[\s.\-]?)?(?:\(\d{3}\)\s?|\d{3}[\s.\-])\d{3}[\s.\-]\d{4}(?![\d\w])/g;
  const SSN_RE = /(?<![\d\w\-])\d{3}-\d{2}-\d{4}(?![\d\w\-])/g;
  const ID_RE = /(?<![\d\w\-\/.,])(?:[A-Z]{1,3}-?)?\d{6,10}(?![\d\w\-\/]|[.,]\d)/g;

  function isFirstNameWord(w) {
    const l = foldPlain(w.toLowerCase());
    if (FIRST_NAMES.has(l) || FIRST_NAMES.has(l.replace(/['’]/g, ''))) return true; // D'Andre, Ja'Marcus
    if (l.includes('-')) return l.split('-').some((x) => FIRST_NAMES.has(x)); // "Mary-Kate", "Emma-Lee"
    return false;
  }

  function contextAround(text, start, end) {
    const a = Math.max(0, start - 45), b = Math.min(text.length, end + 45);
    return { before: (a > 0 ? '…' : '') + text.slice(a, start), hit: text.slice(start, end), after: text.slice(end, b) + (b < text.length ? '…' : '') };
  }

  /** Scan an ordinary sentence/paragraph for likely names. */
  function scanProse(text, det, knownLasts) {
    const tokens = [];
    let m;
    WORD_RE.lastIndex = 0;
    while ((m = WORD_RE.exec(text))) tokens.push({ w: m[0], s: m.index, e: m.index + m[0].length });
    const base = (t) => t.w.replace(/['’]s$/i, '');
    const gap = (i) => text.slice(tokens[i - 1] ? tokens[i - 1].e : 0, tokens[i].s);
    const plainGap = (i) => /^[  ]+$/.test(gap(i));
    const isSentenceStart = (i) => i === 0 || /[.!?:;•\n"“(•\-–—]\s*$/.test(gap(i)) || /^\s*$/.test(text.slice(0, tokens[i].s));
    // A last name: capitalized, not an everyday word ("Noah Math"), and either a real surname
    // (Census list), one we've already seen, or at least not just another first name ("Emma Liam").
    const surnameOk = (t) => {
      if (!t || !isCap(t.w)) return false;
      const l = base(t).toLowerCase();
      if (NOT_NAMES.has(l)) return false;
      if (knownLasts.has(norm(base(t))) || SURNAMES.has(l)) return true;
      if (COMMON_WORDS.has(l)) return false;
      return !FIRST_NAMES.has(l) || COMMON_WORD_NAMES.has(l);
    };

    const used = new Set();
    for (let i = 0; i < tokens.length; i++) {
      if (used.has(i)) continue;
      const t = tokens[i];
      const b = base(t);

      // Mr. / Mrs. / Ms. / Dr. + Name
      if (HONOR_RE.test(t.w) && tokens[i + 1] && /^\.?\s+$/.test(gap(i + 1)) && isCap(tokens[i + 1].w)) {
        const n1 = tokens[i + 1], n2 = tokens[i + 2];
        let parsed;
        if (n2 && plainGap(i + 2) && isFirstNameWord(base(n1)) && surnameOk(n2)) { parsed = { first: base(n1), last: base(n2) }; used.add(i + 2); }
        else if (!NOT_NAMES.has(base(n1).toLowerCase())) parsed = { first: null, last: base(n1) };
        if (parsed) {
          const historic = HISTORIC_TITLES.has(t.w.toLowerCase());
          det.addPerson(parsed, 'text', historic ? 'maybe' : 'high', parsed.first ? {} : { title: t.w.replace(/\.$/, '') });
          used.add(i + 1);
          continue;
        }
      }

      // "Johnson, Emma" / "OKONKWO, Chidi R." anywhere in a line (gradebook order)
      const lfNext = tokens[i + 1];
      if (isCap(t.w) && b.length > 1 && lfNext && /^,[ \u00A0]{0,2}$/.test(gap(i + 1)) && isCap(lfNext.w) && base(lfNext).length > 1) {
        const tl = b.toLowerCase(), fl = base(lfNext).toLowerCase();
        const knownFirst = isFirstNameWord(base(lfNext));
        const lineStart = i === 0 || /[\n\t;:|\u2022]\s*$|\d[.)]\s*$/.test(gap(i));
        let after = i + 2;
        const mids = [];
        if (tokens[after] && /^[ \u00A0]+$/.test(gap(after)) && /^\p{Lu}$/u.test(tokens[after].w) && text[tokens[after].e] === '.') { mids.push(tokens[after].w + '.'); after++; }
        // What follows the first name: end of line, a score, a tab... (a list) or ordinary lowercase words (a sentence)?
        const rest = text.slice(tokens[after - 1].e).replace(/^\./, '');
        const listLike = !/^[ \u00A0]+\p{L}/u.test(rest);
        const isFirst = FIRST_NAMES.has(tl), isSur = SURNAMES.has(tl) || knownLasts.has(norm(b));
        const ok = !NOT_NAMES.has(tl) && !NOT_NAMES.has(fl) && (knownFirst ? (
          knownLasts.has(norm(b)) ||
          (isSur && !isFirst && (lineStart || listLike)) ||
          (isSur && isFirst && lineStart && listLike && !/^,/.test(rest)) || // "James, Emma" on its own line
          (!isSur && !isFirst && !COMMON_WORDS.has(tl) && !/ly$/.test(tl) && listLike) // unfamiliar surname in a list
        ) : (
          // unfamiliar first name: only in a clear list line, after a real surname ("Okonkwo, Chidi  88")
          isSur && !isFirst && lineStart && listLike && !/^,/.test(rest) && !COMMON_WORDS.has(fl) && !SURNAMES.has(fl) && !PLACES.has(tl) && !PLACES.has(fl)));
        if (ok) {
          det.addPerson({ first: base(lfNext), last: b, middles: mids }, 'text', 'high');
          for (let x = i + 1; x < after; x++) used.add(x);
          continue;
        }
      }

      if (!isCap(t.w) || !isFirstNameWord(b)) {
        // "Oluwaseun Adams": an unfamiliar first name right before a known or common last name
        const n = tokens[i + 1];
        const bl = b.toLowerCase(), nl = n ? base(n).toLowerCase() : '';
        // "Davis Smith": two real surnames in a row is a person whose first name is surname-style
        const twoSurnames = SURNAMES.has(bl) && SURNAMES.has(nl) && !WORD_SURNAMES.has(bl) && (!WORD_SURNAMES.has(nl) || BIG_SURNAMES.has(nl)) && !PLACES.has(bl) && !PLACES.has(nl);
        if (!PLACE_PREFIX.has(bl) && isCap(t.w) && !isUpper(b) && n && isCap(n.w) && plainGap(i + 1) && b.length > 1 && !NOT_NAMES.has(bl) && !COMMON_WORDS.has(bl) && (!SURNAMES.has(bl) || twoSurnames) && !NOT_NAMES.has(nl)) {
          if (knownLasts.has(norm(base(n)))) {
            det.addPerson({ first: b, last: base(n) }, 'text', 'check');
            used.add(i + 1);
          } else if (SURNAMES.has(nl) && !COMMON_WORDS.has(nl)) {
            det.addPerson({ first: b, last: base(n) }, 'text', isSentenceStart(i) ? 'maybe' : 'check');
            used.add(i + 1);
          }
        }
        // A last name on its own ("Ramirez was late", or a cell that just says "Ramirez"): offer it, unchecked.
        const prevLower = tokens[i - 1] ? tokens[i - 1].w.toLowerCase() : '';
        const nextOrg = n && plainGap(i + 1) && ORG_WORDS.has(nl);
        // Everyday-word surnames ("Smith", "Brown") only count mid-sentence and when not part of a Title Case phrase.
        const nextCap = n && plainGap(i + 1) && isCap(n.w);
        const wordOk = !WORD_SURNAMES.has(bl) || (BIG_SURNAMES.has(bl) && !isSentenceStart(i) && !nextCap);
        if (!used.has(i + 1) && isCap(t.w) && b.length > 2 && isSurnameWord(b) && !knownLasts.has(norm(b)) && wordOk &&
            !COMMON_WORDS.has(bl) && !NOT_NAMES.has(bl) && !PLACES.has(bl) && !PLACE_PREFIX.has(prevLower) && !nextOrg) {
          det.addPerson({ first: null, last: b }, 'text', 'maybe', { loneLast: true });
        }
        continue;
      }

      const l = b.toLowerCase();
      const careful = COMMON_WORD_NAMES.has(l);
      const prev = tokens[i - 1] ? tokens[i - 1].w.toLowerCase() : '';
      if (PLACE_PREFIX.has(prev) && tokens[i - 1] && isCap(tokens[i - 1].w) && plainGap(i)) continue;
      const nextChar = text.slice(t.e).match(/^\s*(\S)/);
      if (MONTHS.has(l) && (MONTH_PREP.has(prev) || (nextChar && /\d/.test(nextChar[1])))) continue;

      // Three-word famous names ("Martin Luther King") are kept whole
      if (tokens[i + 2] && plainGap(i + 1) && plainGap(i + 2) && FAMOUS.has(norm(b + ' ' + base(tokens[i + 1]) + ' ' + base(tokens[i + 2])))) {
        det.addPerson({ first: b, middles: [base(tokens[i + 1])], last: base(tokens[i + 2]) }, 'text', 'maybe');
        used.add(i + 1); used.add(i + 2);
        continue;
      }

      // Look for a last name: "Emma Johnson", "Emma R. Johnson", "Maria de la Cruz"
      let j = i + 1, last = null, middles = [];
      if (tokens[j] && /^[  ]+$/.test(gap(j)) && /^\p{Lu}$/u.test(tokens[j].w) && /^\.\s/.test(text.slice(tokens[j].e, tokens[j].e + 2))) {
        middles.push(tokens[j].w + '.');
        j++;
      }
      let k = j;
      const parts = [];
      while (tokens[k] && plainGap(k) && PARTICLES.has(tokens[k].w.toLowerCase()) && tokens[k + 1] && plainGap(k + 1)) { parts.push(tokens[k].w); k++; }
      if (parts.length && !(tokens[k] && isCap(tokens[k].w))) { k = j; parts.length = 0; }
      if (tokens[k] && (k === j ? plainGap(k) || /^\.\s+$/.test(gap(k)) && middles.length : plainGap(k)) && (parts.length ? isCap(tokens[k].w) : surnameOk(tokens[k]))) {
        last = [...parts, base(tokens[k])].join(' ');
        for (let x = i + 1; x <= k; x++) used.add(x);
        // One more name after that? "Emma Rose Johnson" (middle name) or "Maria Garcia Lopez" (two surnames)
        const n2 = tokens[k + 1];
        const l2 = n2 ? base(n2).toLowerCase() : '';
        const midFirst = FIRST_NAMES.has(base(tokens[k]).toLowerCase());
        if (!parts.length && n2 && plainGap(k + 1) && isCap(n2.w) && !NOT_NAMES.has(l2) && !COMMON_WORDS.has(l2) && (!WORD_SURNAMES.has(l2) || (midFirst && BIG_SURNAMES.has(l2))) && !ORG_WORDS.has(l2) &&
            (SURNAMES.has(l2) || knownLasts.has(norm(base(n2))))) {
          const n3 = tokens[k + 2];
          const startsNewPerson = FIRST_NAMES.has(l2) && n3 && plainGap(k + 2) && surnameOk(n3);
          if (!startsNewPerson) {
            if (midFirst) { middles.push(base(tokens[k])); last = base(n2); }
            else last = base(tokens[k]) + ' ' + base(n2);
            used.add(k + 1);
          }
        }
      }

      if (last) {
        det.addPerson({ first: b, last, middles }, 'text', 'high');
      } else if (careful || PLACES.has(l)) {
        // "Boston Tea Party", "The Great Gatsby": a capitalized neighbor means a title, not a student
        const pv = tokens[i - 1], nx = tokens[i + 1];
        const inTitle = (pv && plainGap(i) && isCap(pv.w) && !isSentenceStart(i - 1)) || (nx && plainGap(i + 1) && isCap(nx.w)) ||
          (nx && /^(?:of|and|the)$/.test(nx.w) && tokens[i + 2] && isCap(tokens[i + 2].w)); // "Bill of Rights"
        det.addPerson({ first: b, last: null }, 'text', isSentenceStart(i) || inTitle || PLACES.has(l) ? 'maybe' : 'check');
      } else {
        det.addPerson({ first: b, last: null }, 'text', 'high');
      }
    }

    // Whole paragraph is "Johnson, Emma" — classic gradebook/roster format.
    const lf = tidy(text).match(/^([\p{Lu}][\p{L}\p{M}'\-]+(?: [\p{Lu}][\p{L}\p{M}'\-]+)?),\s*([\p{Lu}][\p{L}\p{M}'\-]+)(?:\s+[\p{Lu}]\.?)?$/u);
    if (lf && isFirstNameWord(lf[2]) && !NOT_NAMES.has(lf[1].toLowerCase()) && (!FIRST_NAMES.has(lf[1].toLowerCase()) || SURNAMES.has(lf[1].toLowerCase()))) {
      const [l, f] = lf[0].split(/,\s*/);
      det.addPerson({ first: f.split(' ')[0], last: l, middles: f.split(' ').slice(1) }, 'text', 'high');
    }
  }

  // ---------- words we do not recognise ----------
  //
  // The name lists will never contain every name. So besides looking for known names, we look for
  // words that are not ordinary English, not a known place or name, and shaped like a name:
  // Capitalized or ALL CAPS anywhere, or lowercase when the position says "a person goes here".
  // Each one is offered for review. In a clear name position ("Dear Jaxxon", "Jaxxon turned in") it is
  // ticked ("check"); elsewhere it is listed unticked ("maybe").

  const STEMS = [['s', ''], ['es', ''], ['ed', ''], ['ed', 'e'], ['ing', ''], ['ing', 'e'], ['ly', ''], ['ies', 'y'], ['ied', 'y'], ['d', '']]; // keep in sync with tools/build-names.py
  const PREFIXES = ['un', 're', 'non', 'pre', 'dis', 'mis', 'over', 'under', 'out', 'anti', 'sub', 'super', 'inter', 'semi', 'co', 'de', 'en', 'im', 'in', 'ir', 'il', 'trans', 'multi', 'mid', 'post', 'self', 'counter', 'cross', 'micro', 'mini', 'bi', 'tri', 'up', 'down', 'fore'];
  const WORD_SUFFIXES = ['er', 'ers', 'est', 'ness', 'ment', 'ments', 'ful', 'less', 'able', 'ible', 'ish', 'y', 'ic', 'al', 'ally', 'ize', 'ise', 'ity', 'ous', 'ive', 'ation', 'ations', 'or', 'ors', 'ist', 'ists', 'ism', 'hood', 'ship', 'wise', 'like'];

  /** An ordinary English word, including simple plurals and -ed/-ing/-ly forms. */
  function isWord(l, depth) {
    if (DICT.has(l) || COMMON_WORDS.has(l)) return true;
    for (const [a, b] of STEMS) {
      if (l.length - a.length < 3 || !l.endsWith(a)) continue;
      const stem = l.slice(0, -a.length);
      if (DICT.has(stem + b)) return true;
      if (!depth && isWord(stem + b, 1)) return true; // "goods": good is itself built from goo + d in the compact list
      if ((a === 'ing' || a === 'ed') && /(.)\1$/.test(stem) && DICT.has(stem.slice(0, -1))) return true; // running, stopped
    }
    return false;
  }
  /** Looser: also words with a common prefix or suffix ("unprompted", "reteaching"). Used for lowercase words only. */
  function isWordLoose(l) {
    if (isWord(l)) return true;
    for (const p of PREFIXES) if (l.startsWith(p) && l.length - p.length >= 4 && isWord(l.slice(p.length))) return true;
    for (const x of WORD_SUFFIXES) if (l.endsWith(x) && l.length - x.length >= 4) { const st = l.slice(0, -x.length); if (isWord(st) || isWord(st + 'e')) return true; }
    return false;
  }

  const split2 = (s) => s.trim().split(/\s+/);
  const GREETING = new Set(split2('dear hi hello hey hiya howdy thanks thank congratulations congrats welcome goodbye bye sorry'));
  const PREV_CUE = new Set(split2('to for with from by about of and or than like near beside after before between behind except plus ask asked tell told call called email emailed meet met help helped teach taught tutor tutored mr mrs ms dr miss mx contact see saw'));
  const NEXT_WEAK = new Set(split2('was is has had did does will would can could should needs need needed may might must also always never still just not and or but then who says said asked wrote turned handed submitted missed forgot finished completed got earned received scored struggles participated improved works worked seems seemed shows showed stayed sat came left arrived'));
  const STUDENT_NOUN = new Set(split2('essay paper work homework grade grades test quiz project draft report behavior attendance mother father mom dad mum parent parents guardian iep plan assignment assignments score scores reading writing progress effort participation folder notebook desk seat locker chromebook binder lab presentation thesis conclusion answers answer'));
  const AFTER_STRONG = /^[  ]+(?:turned in|handed in|submitted|missed|forgot|finished|completed|asked|needs?|needed|earned|received|scored|struggles?|struggled|participated|improved|said|says|told|replied|explained|thinks|thought|feels|felt|wants|wanted|likes|liked|loves|knows|knew|understands|remembers|brought|brings|came|comes|goes|went|took|takes|gave|gives|tried|tries|helped|helps|missing|working|receives|gets|works|stays?|stayed|sits|sat|reads|writes|participates|continues|demonstrates|shows|showed|uses|appears|seems|enjoys|prefers|attends|attended|transferred|responds|responded|speaks|spoke|talks|talked|leaves|left|arrives|arrived|answers|answered|hands|turns|completes|has (?:missed|not|been|a|an|an IEP|met|made|shown|completed|improved|demonstrated|struggled|earned|received|achieved)|is an? (?:\d+(?:st|nd|rd|th)|\w+) grade|(?:was|is|were|are|has been|had been|will be|wasn't|isn't) (?:absent|late|tardy|sick|here|present|out|away|missing|excused|working|doing|struggling|talking|improving|a student|not)|did(?:n't| not)? (?:turn|hand|finish|complete|submit|do|bring)|got (?:a |an |the )?\d)/i;
  const LABEL_BEFORE = /(?:^|[\n\t;|])[  ]*(?:student|student name|name|child|pupil|learner|parent|guardian|mother|father|mom|dad|son|daughter|partner|partners|teammate|classmate|author|presenter|attn|attention|cc|to|from|re|regarding|contact|signed|signature|prepared by|submitted by|reported by|present|absent|tardy|attendees|attending|members|group|with)[  ]*:[  ]*$/i;
  const NOUN_BEFORE = /\b(?:my|our|his|her|their|your) (?:son|daughter|child|student|kid|boy|girl|grandson|granddaughter|nephew|niece|brother|sister|cousin|friend|classmate|partner)[ , ]*$|\b(?:student|classmate|partner|teammate|pupil|parent of|mother of|father of|guardian of|son of|daughter of)[ , ]*$/i;
  const SIGNOFF = /(?:thanks|thank you|sincerely|regards|best|cheers|respectfully|yours|warmly|love|take care|best wishes|kind regards|many thanks|thank you so much|with appreciation|gratefully)[,!.]?[  ]*$/i;
  const URLISH = /(?:https?:\/\/|www\.)\S+|[\w.%+\-]+@[\w.\-]+\.\w+|\b[\w\-]+\.(?:com|org|net|edu|gov|io|us|co)\b\S*/gi;
  const INITIAL_CAP = /^\p{Lu}/u;

  /** Strip a possessive or contraction ending: Jaxxon's -> Jaxxon, don't -> do. */
  const stripEnding = (w) => w.replace(/['’](?:s|re|ve|ll|d|m)$/i, '').replace(/n['’]t$/i, '');

  function partKnown(l) {
    return l.length < 2 || isWord(l) || FIRST_NAMES.has(l) || SURNAMES.has(l) || PLACES.has(l) || PROPER_NOUNS.has(l) || NOT_NAMES.has(l) || ACRONYMS.has(l);
  }

  // D'Andre, Ja'Marcus, O'Shea, Ta'Nya: one or two letters, an apostrophe, then more letters
  const APOS_NAME = /^\p{L}{1,2}['’]\p{L}{3,}$/u;
  const APOS_WORDS = new Set(["o'clock", "ma'am", "y'all", "ne'er", "e'er", "o'er", "d'oeuvre", "n'est"]);

  /** Is this capitalized (or ALL CAPS) token something none of our lists recognise? */
  function unknownCapitalized(core) {
    const lower = foldPlain(core).toLowerCase();
    if (/^[ivxlcdm]+$/.test(lower) && isUpper(core)) return false; // roman numerals
    if (!/['’\-]/.test(core)) return !partKnown(lower);
    const parts = lower.split(/['’\-]+/).filter(Boolean);
    // Ja'Marcus, D'Andre, O'Shea: a capital right after the apostrophe is name-shaped even if both halves are familiar
    if (APOS_NAME.test(core) && !APOS_WORDS.has(lower)) return true;
    return !parts.every(partKnown);
  }
  function unknownLower(core) {
    const lower = foldPlain(core).toLowerCase();
    if (APOS_NAME.test(lower) && !APOS_WORDS.has(lower)) return true;
    return !lower.split(/['’\-]+/).filter(Boolean).every((x) => x.length < 3 || isWordLoose(x) || NOT_NAMES.has(x) || ACRONYMS.has(x));
  }

  const DETERMINERS = new Set(split2('the a an this that these those his her their its our my your every each some any no one'));
  // Capitalized everyday words that are not names even when they stand alone in a sentence.
  const NOT_NAME_CAPS = new Set(split2('i mom dad mother father mama papa mum grandma grandpa grandmother grandfather aunt uncle god lord everyone everybody someone somebody anyone anybody nobody none all both students kids children people parents class group team most many several few'));

  /** Find unfamiliar name-shaped words in one paragraph. prevPara is the paragraph before it (for sign-offs). */
  function scanUnknown(rawText, det, prevPara) {
    const text = String(rawText).normalize('NFC').replace(URLISH, (m) => ' '.repeat(m.length));
    const tokens = [];
    let m;
    WORD_RE.lastIndex = 0;
    while ((m = WORD_RE.exec(text))) tokens.push({ w: m[0], s: m.index, e: m.index + m[0].length });
    if (!tokens.length) return;
    const lone = tokens.length === 1 && !/[\p{L}\p{N}]/u.test(text.slice(0, tokens[0].s) + text.slice(tokens[0].e));
    const afterSignoff = !!prevPara && SIGNOFF.test(String(prevPara).trim()) && String(prevPara).trim().length < 40;
    const info = tokens.map((t) => {
      const core = stripEnding(t.w);
      const lower = foldPlain(core).toLowerCase();
      const upper = isUpper(core) && core.replace(/[^\p{L}]/gu, '').length >= 3;
      const cap = INITIAL_CAP.test(core[0] || '');
      return { core, lower, upper, cap, skip: core.length < 2 || (!cap && /\p{Lu}/u.test(core.slice(1))) || (cap && isUpper(core) && !upper) };
    });
    const mixedCase = /\p{Ll}/u.test(text); // an ALL CAPS word inside ordinary text stands out; a whole line of capitals does not
    const startsSentence = tokens.map((t, i) => i === 0 || /[.!?:;\n"“(•]\s*$/.test(text.slice(tokens[i - 1].e, t.s)));
    let lastStrong = -9;
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i], { core, lower, cap, skip } = info[i];
      if (skip) continue;
      const before = text.slice(0, t.s), after = text.slice(t.e);
      const gapBefore = tokens[i - 1] ? text.slice(tokens[i - 1].e, t.s) : before;
      const prevTok = tokens[i - 1] ? tokens[i - 1].w.toLowerCase() : '';
      const nextTok = tokens[i + 1] ? tokens[i + 1].w.toLowerCase() : '';
      const plainGapBefore = /^[  ]+$/.test(gapBefore);
      const plainGapAfter = tokens[i + 1] && /^[  ]+$/.test(text.slice(t.e, tokens[i + 1].s));
      const lineStart = !/\S/.test(before.replace(/^\s*(?:\d+[.)]\s*)?/, ''));
      const sentenceStart = startsSentence[i];

      // A clear "a person goes here" position
      const possessive = /['’]s$/i.test(t.w) && STUDENT_NOUN.has(nextTok);
      const gradeLine = lineStart && /^(?:\t| {2,}|\s*[:–-]\s*\d|\s+\d)/.test(after) && !/^\s+(?:1[5-9]|20)\d\d\b/.test(after);
      const greeted = plainGapBefore && GREETING.has(prevTok);
      const cue = greeted || LABEL_BEFORE.test(before) || NOUN_BEFORE.test(before) || AFTER_STRONG.test(after) || possessive;
      const strong = cue || gradeLine || (lone && cap) || (afterSignoff && lineStart && cap) ||
        (i - lastStrong <= 3 && (prevTok === 'and' || prevTok === '&' || /^,[  ]*(?:and[  ]+)?$/.test(gapBefore)) && cap);
      const conf = strong ? 'check' : 'maybe';
      const add = (parsed, c) => det.addPerson(parsed, 'text', c || conf, { candidate: true });

      if (!cap) {
        // lowercase: not an English word (with common endings) -> maybe a name typed in lowercase
        if (core.length >= 3 && /^[\p{L}\p{M}]/u.test(core) && unknownLower(core)) { add({ first: core, last: null }); if (strong) lastStrong = i; }
        continue;
      }

      const next = tokens[i + 1], nextInfo = info[i + 1];
      const nextIsSurname = !!next && plainGapAfter && nextInfo.cap && !nextInfo.skip && ((SURNAMES.has(nextInfo.lower) && !WORD_SURNAMES.has(nextInfo.lower) && !NOT_NAMES.has(nextInfo.lower)) || unknownCapitalized(nextInfo.core));
      const prevInfo = info[i - 1];
      const lastFirst = !!prevInfo && prevInfo.cap && !prevInfo.skip && /^,[  ]{0,2}$/.test(gapBefore) && SURNAMES.has(prevInfo.lower) && !NOT_NAMES.has(prevInfo.lower) && !FIRST_NAMES.has(prevInfo.lower) && /^[  ]*(?:$|[\t\d.,;:|(\-–—]|[  ]{2,})/.test(after);

      if (unknownCapitalized(core)) {
        if (nextIsSurname) { add({ first: core, last: stripEnding(next.w) }); if (strong) lastStrong = i + 1; i++; continue; }
        if (lastFirst) { add({ first: core, last: prevInfo.core }, conf); continue; }
        add({ first: core, last: null });
        if (strong) lastStrong = i;
        continue;
      }

      // Known words and names. Known first names and surnames are handled by scanProse; here we only
      // catch the ones that carry no signal there: everyday words used as names (Storm, Bishop) and
      // first names that are also seasons or modal verbs (Summer, Will).
      const isFirst = FIRST_NAMES.has(lower);
      const wordLike = isWord(lower) || NOT_NAMES.has(lower);
      if (!wordLike) continue;
      if (PLACES.has(lower) || PROPER_NOUNS.has(lower) || ACRONYMS.has(lower) || NOT_NAMES_CAP(lower, isFirst) || (HONOR_RE.test(core) && !(cue && !(plainGapAfter && nextInfo.cap))) || NOT_NAME_CAPS.has(lower)) continue;
      if ((/ly$/.test(lower) || /[^s]s$/.test(lower)) && !isFirst) continue;
      const shouted = info[i].upper && mixedCase;
      const isolated = !sentenceStart && !(plainGapBefore && info[i - 1] && info[i - 1].cap && !startsSentence[i - 1]) && !(plainGapAfter && nextInfo.cap) && !DETERMINERS.has(prevTok);
      // a value after a comma or colon that ends the phrase: "Great thesis, Storm.", "Peer reviewer: Storm", "Group B: Storm, Ava"
      const vocative = /^[,:][  ]*$/.test(gapBefore) && /^[  ]*(?:[.!?,;()]|$)/.test(after) && i !== 0;
      if (lastFirst) { add({ first: core, last: prevInfo.core }, 'maybe'); continue; }
      if (nextIsSurname && !sentenceStartFunctionWord(lower)) { add({ first: core, last: stripEnding(next.w) }, cue ? 'check' : 'maybe'); i++; continue; }
      if (cue || (afterSignoff && lineStart) || gradeLine || isolated || vocative || shouted || (isFirst && strong)) {
        add({ first: core, last: null }, isFirst && cue ? 'check' : 'maybe');
        if (cue) lastStrong = i;
      }
    }
  }
  // NOT_NAMES holds days, months, subjects and role words. Months/seasons that are also first names are allowed through.
  const NOT_NAMES_CAP = (lower, isFirst) => NOT_NAMES.has(lower) && !isFirst;
  // Sentence openers that can precede a surname by accident ("However Martinez ...").
  const sentenceStartFunctionWord = (l) => NOT_NAMES.has(l) || /^(?:also|then|next|after|before|during|today|tomorrow|yesterday|however|therefore|finally|meanwhile|later|soon|now|please|thanks|good|great|nice|well|yes|no|okay|ok)$/.test(l);

  const HDR_FIRST = /\b(first|given|preferred|nick)\s*name\b|\bf\s*name\b|^\s*(student\s+)?(first|given|preferred)\s*$/i;
  const HDR_LAST = /\b(last|family|sur)\s*name\b|\bl\s*name\b|^\s*(student\s+)?(surname|last)\s*$/i;
  const HDR_FULL = /\b(students?|names?|learners?|pupils?|child|children|kids?|roster|parents?|guardians?|mother|father|contact|emergency)\b/i;
  // "Last_Name", "lastName", "LAST.NAME" -> "Last Name"
  const headerText = (cell) => tidy(String(cell || '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_\-./]+/g, ' '));
  const HDR_NOT = /\b(teacher|instructor|staff|course|class|school|assignment|file|user\s*name|username|login|e-?mail|id|number|#|grade|period|section|district|book|title|team|group|sheet|tab|date|score)\b/i;

  /** Spreadsheet/table: use column headers like "Student Name", "First Name", "Last Name". */
  function scanTable(rows, det) {
    for (let h = 0; h < Math.min(rows.length, 15); h++) {
      const hdr = rows[h] || [];
      let fC = -1, lC = -1;
      const fullCols = [];
      hdr.forEach((cell, c) => {
        const v = headerText(cell);
        if (!v || v.length > 40) return;
        if (HDR_FIRST.test(v)) fC = c;
        else if (HDR_LAST.test(v)) lC = c;
        else if (HDR_FULL.test(v) && !HDR_NOT.test(v)) fullCols.push(c);
      });
      if (fC < 0 && lC < 0 && !fullCols.length) continue;
      for (let r = h + 1; r < rows.length; r++) {
        const row = rows[r] || [];
        if (fC >= 0 || lC >= 0) {
          const f = fC >= 0 ? tidy(row[fC] || '') : '', l = lC >= 0 ? tidy(row[lC] || '') : '';
          if ((f && looksLikeName(f)) || (l && looksLikeName(l))) {
            const pf = f ? parseName(f) : null;
            if (pf && pf.first && pf.last && !l) det.addPerson(pf, 'column', 'high'); // a whole name typed into the first-name column
            else det.addPerson({ first: pf ? pf.first || pf.last : null, last: l || null, middles: pf ? pf.middles : [], nick: pf && pf.nick }, 'column', 'high');
          }
        }
        for (const c of fullCols) {
          const v = row[c];
          if (v && looksLikeName(v)) det.addPerson(parseName(v), 'column', 'high');
        }
      }
      return;
    }
    scanHeaderless(rows, det);
  }

  /** No headings: a column where most cells are a single surname is a last-name column. */
  function scanHeaderless(rows, det) {
    const width = rows.reduce((n, r) => Math.max(n, r ? r.length : 0), 0);
    const share = (c, test) => {
      const vals = rows.map((r) => tidy((r && r[c]) || '')).filter(Boolean);
      return vals.length >= 3 ? vals.filter(test).length / vals.length : 0;
    };
    const single = (v) => /^[\p{L}\p{M}'\-]+$/u.test(v);
    const lastCols = [], firstCols = [];
    for (let c = 0; c < width; c++) {
      if (share(c, (v) => single(v) && isSurnameWord(v) && !WORD_SURNAMES.has(v.toLowerCase())) >= 0.7) lastCols.push(c);
      else if (share(c, (v) => single(v) && FIRST_NAMES.has(v.toLowerCase())) >= 0.6) firstCols.push(c);
    }
    // A column that is mostly first names but has no last-name column beside it: every word in it is a first name.
    for (const fc of firstCols) {
      if (lastCols.some((lc) => Math.abs(lc - fc) <= 3)) continue;
      for (const r of rows) {
        const f = tidy((r && r[fc]) || '');
        if (f && single(f) && /^\p{Lu}/u.test(f) && f.length > 1 && !NOT_NAMES.has(f.toLowerCase())) det.addPerson({ first: f, last: null }, 'column', 'high');
      }
    }
    for (const lc of lastCols) {
      const fc = firstCols.filter((c) => Math.abs(c - lc) <= 3).sort((a, b) => Math.abs(a - lc) - Math.abs(b - lc))[0];
      for (const r of rows) {
        const l = tidy((r && r[lc]) || ''), f = fc === undefined ? '' : tidy((r && r[fc]) || '');
        if (!l || !single(l) || NOT_NAMES.has(l.toLowerCase())) continue;
        det.addPerson({ first: f && single(f) && !NOT_NAMES.has(f.toLowerCase()) ? f : null, last: l }, 'column', 'high');
      }
    }
  }

  function scanContacts(text, det, opts) {
    const seen = [];
    const take = (re, kind) => {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text))) {
        const s = m.index, e = s + m[0].length;
        if (seen.some(([a, b]) => s < b && e > a)) continue;
        seen.push([s, e]);
        det.addContact(kind, m[0], contextAround(text, s, e));
      }
    };
    if (opts.emails) take(EMAIL_RE, 'Email');
    if (opts.phones) take(PHONE_RE, 'Phone');
    if (opts.ids) { take(SSN_RE, 'ID'); take(ID_RE, 'ID'); }
  }

  /**
   * corpus: { paragraphs: string[], tables: string[][][] }
   * roster: string (one name per line)
   * keyBook: AliasBook loaded from an earlier key (its people count as a roster)
   */
  function detect(corpus, roster, keyBook, opts) {
    const det = new Detection();
    for (const line of (roster || '').split(/\r?\n/)) {
      if (!tidy(line) || /^(name|student|students|first|last)\b.*$/i.test(tidy(line)) && !line.includes(',')) continue;
      det.addPerson(parseName(line), 'roster', 'high');
    }
    if (keyBook) {
      for (const p of keyBook.people) {
        const hm = p.match(new RegExp('^(' + HONORIFICS.join('|') + ')\\.?\\s+(.+)$', 'i'));
        if (hm) det.addPerson({ first: null, last: hm[2] }, 'key', 'high', { title: hm[1] });
        else det.addPerson(parseName(p), 'key', 'high');
      }
    }
    for (const rows of corpus.tables) scanTable(rows, det);

    const knownLasts = new Set([...det.people.values()].filter((p) => p.last).map((p) => norm(p.last)));
    for (const para of corpus.paragraphs) scanProse(para, det, knownLasts);
    // second pass picks up "Xochitl Johnson" once Johnson is known from anywhere
    const knownLasts2 = new Set([...det.people.values()].filter((p) => p.last).map((p) => norm(p.last)));
    if (knownLasts2.size > knownLasts.size) for (const para of corpus.paragraphs) scanProse(para, det, knownLasts2);
    corpus.paragraphs.forEach((para, i) => scanUnknown(para, det, corpus.paragraphs[i - 1]));

    for (const para of corpus.paragraphs) scanContacts(para, det, opts);

    // Famous people and characters (Abraham Lincoln, Atticus Finch) found only in the text are
    // probably not students: offer them unchecked.
    for (const p of det.people.values()) {
      const full = norm([p.first, p.last].filter(Boolean).join(' '));
      const withMiddles = norm([p.first, ...p.middles, p.last].filter(Boolean).join(' '));
      if ([...p.sources].every((s) => s === 'text') && (FAMOUS.has(full) || FAMOUS.has(withMiddles) || (!p.last && FAMOUS.has(norm(p.first || ''))))) {
        p.confidence = 'maybe';
        p.famous = true;
      }
    }

    // Fold "Emma" into "Emma Johnson" when Emma is only one known person.
    const people = [...det.people.values()];
    const fulls = people.filter((p) => p.first && p.last && !p.title && !p.famous);
    // Words that are (part of) someone's last name: Garcia and Lopez for "Maria Garcia Lopez".
    const lastWordOwners = new Map();
    for (const f of people) {
      if (!f.last || f.loneLast || f.famous) continue;
      for (const w of [f.last, ...surnameParts(f.last), ...f.middles.filter(middleIsSurname)]) {
        if (!lastWordOwners.has(norm(w))) lastWordOwners.set(norm(w), new Set());
        lastWordOwners.get(norm(w)).add(f);
      }
    }
    const lastOfSomeoneElse = (w, p) => [...(lastWordOwners.get(norm(w)) || [])].some((o) => o !== p);
    // An unfamiliar word that is already part of a name found another way is not listed twice.
    const nameWords = new Set();
    for (const p of people) {
      if (p.candidate || p.loneLast) continue;
      for (const w of [p.first, p.nick, p.last, ...p.middles, ...(p.last ? surnameParts(p.last) : [])]) if (w) nameWords.add(norm(w));
    }
    const result = [];
    for (const p of people) {
      if (p.candidate && !p.last && nameWords.has(norm(p.first))) continue;
      // Stray words found in the text that are really (half of) a known person's last name
      if (!p.title && [...p.sources].every((src) => src === 'text')) {
        if (p.loneLast && lastOfSomeoneElse(p.last, p)) continue;
        if (p.loneLast && people.some((o) => o !== p && !o.loneLast && [o.first, o.nick].some((f) => f && norm(f) === norm(p.last)))) continue; // "Bao" of Bao Tran
        if (p.first && !p.last && lastOfSomeoneElse(p.first, p) && !fulls.some((f) => norm(f.first) === norm(p.first))) continue;
        if (p.first && p.last && lastOfSomeoneElse(p.first, p) && lastOfSomeoneElse(p.last, p)) continue;
        // "Emma Rose" / "Maria Garcia" when we know "Emma Rose Johnson" / "Maria Garcia Lopez"
        if (p.first && p.last && fulls.some((f) => f !== p && norm(f.first) === norm(p.first) &&
            [...surnameParts(f.last), ...f.middles].some((w) => norm(w) === norm(p.last)))) continue;
      }
      if (p.first && !p.last) {
        const owners = fulls.filter((f) => norm(f.first) === norm(p.first) || (f.nick && norm(f.nick) === norm(p.first)));
        if (owners.length) {
          for (const o of owners) {
            for (const s of p.sources) o.sources.add(s);
            const rank = { high: 3, check: 2, maybe: 1 };
            if (rank[p.confidence] > rank[o.confidence]) o.confidence = p.confidence;
          }
          continue;
        }
      }
      result.push(p);
    }

    // Count mentions and grab a little context for the review screen.
    const counter = new Matcher(result.flatMap((p) => personForms(p).map((f) => ({ ...f, replace: '', meta: p }))));
    const byFind = new Map();
    for (const p of result) for (const f of personForms(p)) {
      const k = norm(f.find);
      if (!byFind.has(k)) byFind.set(k, []);
      byFind.get(k).push(p);
    }
    for (const para of corpus.paragraphs) {
      for (const e of counter.findEdits(para)) {
        for (const p of byFind.get(norm(para.slice(e.start, e.end))) || [e.rule.meta]) {
          p.count++;
          if (p.contexts.length < 2) p.contexts.push(contextAround(para, e.start, e.end));
        }
      }
    }
    const order = { high: 0, check: 1, maybe: 2 };
    result.sort((a, b) => order[a.confidence] - order[b.confidence] || displayName(a).localeCompare(displayName(b)));
    return { people: result, contacts: [...det.contacts.values()] };
  }

  /**
   * Re-read finished output and list anything that still looks like a name.
   * aliasWords: lowercase words used in code names (never reported). declined: norm()ed names the user unticked.
   */
  function findLeftovers(corpus, aliasWords, declined) {
    const found = [];
    const d = detect(corpus, '', null, { emails: false, phones: false, ids: false });
    for (const p of d.people) {
      if (p.confidence === 'maybe' && !p.loneLast && !p.candidate) continue; // a stray last name or an unfamiliar word is worth a second look
      const words = [p.first, p.last].filter(Boolean).flatMap((x) => x.toLowerCase().match(/\p{L}+/gu) || []);
      if (words.some((w) => aliasWords.has(w))) continue;
      const n = displayName(p);
      if (declined.has(norm(n)) || found.includes(n)) continue;
      found.push(n);
    }
    return found;
  }

  // "Mrs." gets a period, "Coach" and "Principal" don't
  const titleText = (t) => (TITLE_ABBR.has(String(t).toLowerCase()) ? t + '.' : t);

  function displayName(p) {
    if (p.title && !p.first) return titleText(p.title) + ' ' + p.last;
    return [p.first, p.nick ? '(' + p.nick + ')' : null, ...(p.middles || []), p.last].filter(Boolean).join(' ');
  }

  /** A middle name that is really a family name: Cruz in "Jose Cruz Hernandez" (but not Rose in "Emma Rose Johnson"). */
  function middleIsSurname(m) {
    const l = String(m).replace(/\.$/, '').toLowerCase();
    return l.length > 2 && SURNAMES.has(l) && !COMMON_WORD_NAMES.has(l);
  }

  /** An everyday word, or a surname that is also one: matched only when capitalized. */
  function isWordLike(w) {
    const l = foldPlain(String(w).toLowerCase());
    return COMMON_WORDS.has(l) || NOT_NAMES.has(l) || WORD_SURNAMES.has(l) || COMMON_WORD_NAMES.has(l);
  }

  /** Every way a person might be written, with the token pieces each form contains. */
  function personForms(p) {
    const F = p.first, L = p.last, forms = [];
    const add = (find, kind, careful) => find && forms.push({ find, kind, careful: !!careful });
    const firsts = [F, p.nick].filter(Boolean);
    const mids = p.middles || [];
    if (L) {
      const parts = surnameParts(L); // "Smith" and "Jones" for Smith-Jones, "Cruz" for de la Cruz
      for (const f of firsts) {
        add(f + ' ' + L, 'full');
        add(L + ', ' + f, 'lastfirst');
        for (const part of parts) {
          add(f + ' ' + part, 'full');
          add(part + ', ' + f, 'lastfirst');
        }
        if (mids.length) {
          add(f + ' ' + mids.join(' ') + ' ' + L, 'full');
          add(L + ', ' + f + ' ' + mids.join(' '), 'lastfirst');
          const initials = mids.map((m) => m[0] + '.').join(' ');
          add(f + ' ' + initials + ' ' + L, 'full');
          add(L + ', ' + f + ' ' + initials, 'lastfirst');
          add(f + ' ' + initials.replace(/\./g, '') + ' ' + L, 'full');
        }
        if (f.length > 1) add(f[0] + '. ' + L, 'initlast'); // "E. Johnson"
      }
      // A last name that is also an ordinary word (Park, Long, Smith) is only matched when capitalized.
      const lastCareful = (w) => isWordLike(w);
      add(L, 'last', lastCareful(L));
      for (const part of parts) add(part, 'last', lastCareful(part));
      for (const m of mids.filter(middleIsSurname)) add(m, 'last', lastCareful(m));
    }
    // A middle name on its own ("Beth" for Mary Beth Smith) is how many students are called. Only for names we
    // were told about (class list, key, name column, typed in), not guessed from running text.
    if ([...(p.sources || [])].some((x) => x !== 'text')) for (const m of mids) if (m.replace(/\.$/, '').length > 2) add(m.replace(/\.$/, ''), 'midfirst', isWordLike(m));
    for (const f of firsts) {
      add(f, 'first', COMMON_WORD_NAMES.has(f.toLowerCase()));
      if (mids.length) add(f + ' ' + mids.join(' '), 'firstmid'); // "Emma Rose"
    }
    return forms;
  }

  // ---------- code names ----------

  class AliasBook {
    constructor() {
      this.firsts = new Map(); // norm real first -> { real, alias }
      this.lasts = new Map(); // norm real last -> { real, alias }
      this.contacts = new Map(); // norm value -> { kind, real, alias }
      this.people = []; // real full names from an imported key (used as a roster)
      this.avoid = new Set();
      this.counters = { Email: 0, Phone: 0, ID: 0 };
    }

    usedAliases() {
      return new Set([...this.firsts.values(), ...this.lasts.values()].map((v) => norm(v.alias)));
    }

    firstAlias(real) {
      const k = norm(real);
      if (this.firsts.has(k)) return this.firsts.get(k).alias;
      const used = new Set([...this.firsts.values()].map((v) => v.alias));
      const pool = ADJECTIVES.filter((a) => !used.has(a) && !this.avoid.has(a.toLowerCase()) && !FIRST_NAMES.has(a.toLowerCase()));
      let alias = pool.length ? pick(pool) : null;
      while (!alias || used.has(alias)) alias = pick(ADJECTIVES) + pick(ADJECTIVES).toLowerCase();
      this.firsts.set(k, { real: tidy(real), alias });
      return alias;
    }

    lastAlias(real) {
      const k = norm(real);
      if (this.lasts.has(k)) return this.lasts.get(k).alias;
      const used = new Set([...this.lasts.values()].map((v) => v.alias));
      const pool = CREATURES.filter((c) => !this.avoid.has(c.toLowerCase()));
      let alias;
      do alias = pick(pool) + ' ' + (10 + randInt(90)); while (used.has(alias));
      this.lasts.set(k, { real: tidy(real), alias });
      return alias;
    }

    reroll(p) {
      for (const f of [p.first, p.nick].filter(Boolean)) this.firsts.delete(norm(f));
      if (p.last) this.lasts.delete(norm(p.last));
      return this.aliasFor(p);
    }

    aliasFor(p) {
      const parts = [];
      if (p.first) {
        const a = this.firstAlias(p.first);
        if (p.nick && !this.firsts.has(norm(p.nick))) this.firsts.set(norm(p.nick), { real: p.nick, alias: a });
        parts.push(a);
      } else if (p.title) parts.push(titleText(p.title));
      if (p.last) parts.push(this.lastAlias(p.last));
      return parts.join(' ');
    }

    contactAlias(c, people) {
      const k = norm(c.value);
      if (this.contacts.has(k)) return this.contacts.get(k).alias;
      let alias;
      if (c.kind === 'Email') {
        const local = norm(c.value.split('@')[0]);
        const owner = people.find((p) => (p.first && local.includes(norm(p.first))) || (p.last && local.includes(norm(p.last).replace(/\s/g, ''))));
        alias = owner
          ? this.aliasFor(owner).toLowerCase().replace(/\./g, '').replace(/\s+(\d+)$/, '$1').replace(/\s+/g, '.') + '@example.com'
          : 'contact' + ++this.counters.Email + '@example.com';
        while ([...this.contacts.values()].some((v) => v.alias === alias)) alias = alias.replace('@', ++this.counters.Email + '@');
      } else if (c.kind === 'Phone') {
        alias = '555-555-01' + String(++this.counters.Phone).padStart(2, '0');
      } else {
        alias = 'ID-' + String(++this.counters.ID).padStart(3, '0');
      }
      this.contacts.set(k, { kind: c.kind, real: c.value, alias });
      return alias;
    }

    // ---- key file (CSV) ----

    static fromKeyRows(rows) {
      const b = new AliasBook();
      for (const r of rows) {
        const type = (r.type || '').toLowerCase();
        if (!r.real || !r.code) continue;
        if (type.startsWith('first')) b.firsts.set(norm(r.real), { real: r.real, alias: r.code });
        else if (type.startsWith('last')) b.lasts.set(norm(r.real), { real: r.real, alias: r.code });
        else if (type.startsWith('person') || type.startsWith('student')) b.people.push(r.real);
        else if (['email', 'phone', 'id'].includes(type)) {
          const kind = type === 'id' ? 'ID' : type[0].toUpperCase() + type.slice(1);
          b.contacts.set(norm(r.real), { kind, real: r.real, alias: r.code });
          const n = parseInt((r.code.match(/(\d+)(?=@|$)/) || [])[1], 10);
          if (n > (b.counters[kind] || 0)) b.counters[kind] = n;
        }
      }
      return b;
    }
  }

  /** Build the forward (hide names) matcher and the key rows from the selections. */
  function buildSanitizePlan(people, contacts, book) {
    const rules = [];
    const keyPeople = [];
    // "E. Johnson" is only safe to swap when exactly one selected person fits it
    const initCount = new Map();
    for (const p of people) for (const f of personForms(p)) if (f.kind === 'initlast') initCount.set(norm(f.find), (initCount.get(norm(f.find)) || 0) + 1);
    for (const p of people) {
      const full = book.aliasFor(p);
      keyPeople.push({ type: 'Person', real: displayName(p), code: full });
      for (const f of personForms(p)) {
        let replace;
        const fa = p.first ? book.firstAlias(p.first) : null;
        const la = p.last ? book.lastAlias(p.last) : null;
        if (f.kind === 'initlast' && initCount.get(norm(f.find)) > 1) continue;
        if (f.kind === 'full' || f.kind === 'initlast') replace = fa + ' ' + la;
        else if (f.kind === 'lastfirst') replace = la + ', ' + fa;
        else if (f.kind === 'last') replace = la;
        else replace = fa;
        rules.push({ find: f.find, replace, careful: f.careful, kind: f.kind });
      }
    }
    // Most specific first so "Emma Johnson" wins over "Emma".
    const prio = { full: 0, lastfirst: 0, initlast: 0, firstmid: 0, first: 1, last: 2, midfirst: 3 };
    rules.sort((a, b) => prio[a.kind] - prio[b.kind]);
    const keyContacts = [];
    for (const c of contacts) {
      const alias = book.contactAlias(c, people);
      rules.unshift({ find: c.value, replace: alias, careful: false, kind: 'contact' });
      keyContacts.push({ type: c.kind, real: c.value, code: alias });
    }
    const tokenRows = [];
    const usedFirst = new Set(people.flatMap((p) => [p.first, p.nick].filter(Boolean).map(norm)));
    const usedLast = new Set(people.filter((p) => p.last).map((p) => norm(p.last)));
    for (const [k, v] of book.firsts) if (usedFirst.has(k)) tokenRows.push({ type: 'First name', real: v.real, code: v.alias });
    for (const [k, v] of book.lasts) if (usedLast.has(k)) tokenRows.push({ type: 'Last name', real: v.real, code: v.alias });
    return { matcher: new Matcher(rules), keyRows: [...keyPeople, ...tokenRows, ...keyContacts] };
  }

  /** Reverse matcher: code names -> real names, from key rows. */
  function buildRestoreMatcher(rows) {
    const rules = [];
    const persons = rows.filter((r) => /^(person|student)/i.test(r.type));
    for (const r of rows) {
      if (!r.code || !r.real) continue;
      const t = r.type.toLowerCase();
      rules.push({ find: r.code, replace: r.real, careful: t.startsWith('first'), kind: t });
      if (t.startsWith('last')) rules.push({ find: r.code.replace(/\s+(\d+)$/, '$1'), replace: r.real, kind: t }); // "Unicorn45"
      if (t.startsWith('person')) {
        // "Fluffy Unicorn" (AI dropped the number) — only if unambiguous
        const short = r.code.replace(/\s+\d+$/, '');
        if (short !== r.code && persons.filter((x) => x.code.replace(/\s+\d+$/, '') === short).length === 1) rules.push({ find: short, replace: r.real, kind: t });
        const m = r.code.match(/^(\S+) (.+?) (\d+)$/);
        if (m) rules.push({ find: m[1] + ' ' + m[2] + m[3], replace: r.real, kind: t });
      }
    }
    return new Matcher(rules);
  }

  // ---------- CSV ----------

  function csvEscape(v) {
    const s = String(v == null ? '' : v);
    return /[",\r\n]/.test(s) || /^[=+\-@]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function parseCSV(text) {
    const rows = [];
    let row = [], cell = '', q = false;
    text = text.replace(/^﻿/, '');
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') q = false;
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',' || ch === '\t') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  const KEY_HEADER = ['Type', 'Real name or info', 'Code name'];

  function keyToCSV(rows) {
    const date = new Date().toLocaleString();
    const lines = [
      '# FERPA Sanitizer KEY - PRIVATE. Contains real student names. Do NOT upload this file to AI tools. Created ' + date,
      KEY_HEADER.join(','),
      ...rows.map((r) => [r.type, r.real, r.code].map(csvEscape).join(',')),
    ];
    return '﻿' + lines.join('\r\n') + '\r\n';
  }

  function parseKeyCSV(text) {
    const rows = parseCSV(text).filter((r) => r.length >= 3 && !/^#/.test(r[0]) && !/^type$/i.test(r[0].trim()));
    const out = rows.map((r) => ({ type: r[0].trim(), real: tidy(r[1]), code: tidy(r[2]) })).filter((r) => r.real && r.code);
    if (!out.length) throw new Error("That doesn't look like a FERPA Sanitizer key file.");
    return out;
  }

  global.FEngine = {
    norm, tidy, Matcher, parseName, detect, displayName, personForms, AliasBook,
    buildSanitizePlan, buildRestoreMatcher, findLeftovers, keyToCSV, parseKeyCSV, parseCSV, contextAround,
  };
})(typeof window !== 'undefined' ? window : globalThis);
