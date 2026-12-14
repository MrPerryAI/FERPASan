// The class list path must not leak. Every name on the list is hidden in every casing, possessive,
// punctuation and Unicode variant, and in every file type. Run: node tests/roster.test.js
const path = require('node:path');
for (const f of ['names-big', 'names-data', 'engine']) require(path.join(__dirname, '..', 'js', f + '.js'));
const E = globalThis.FEngine;

let failed = 0;
function check(label, ok, detail) {
  if (!ok) { failed++; console.log('FAIL  ' + label + (detail ? '\n      ' + detail : '')); }
  else console.log('ok    ' + label);
}

// What a reader would see: no accents, no invisible characters, one case.
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ­​-‍⁠﻿]/g, '').replace(/[łŁøØđĐ]/g, (c) => ({ 'ł': 'l', 'Ł': 'L', 'ø': 'o', 'Ø': 'O', 'đ': 'd', 'Đ': 'D' }[c])).replace(/[‘’ʼ]/g, "'").replace(/[‐-–]/g, '-').replace(/[\s   ]+/g, ' ').toLowerCase();
const visible = (out, word) => new RegExp('(?<![a-z0-9])' + fold(word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![a-z0-9])').test(fold(out));

function plan(roster, extraText) {
  const found = E.detect({ paragraphs: extraText || [], tables: [] }, roster, null, { emails: false, phones: false, ids: false });
  const book = new E.AliasBook();
  return { found, plan: E.buildSanitizePlan(found.people.filter((p) => p.confidence !== 'maybe'), [], book) };
}

// ---------- part 1: text variants ----------
// first, last, optional middle. None of these are real students.
const ROSTER = [
  ['Jaxxon', 'Vandersloot'], ['Brynlee', 'Okpara'], ["Ja'Marcus", 'Tsosie'], ['Mary-Kate', "O'Brien-Reyes"],
  ['José', 'García', 'María'], ['Zoë', 'Nguyễn'], ['Renée', 'Müller'], ['Łukasz', 'Wojtyszyn'], ['Björn', 'Ødegård'],
  ['Xiomara', 'de la Cruz'], ['Chukwuemeka', 'Obi'], ['Siaosi', 'Tupou'], ['Oluwaseun', 'Adeyemi-Smith'],
  ['Emma', 'Johnson', 'Rose'], ['Nevaeh', 'Kowalczyk'], ['Mei-Ling', 'Zhuravlev'], ['D’Andre', 'Washington'],
];
const roster = ROSTER.map(([f, l, m]) => (m ? `${f} ${m} ${l}` : `${f} ${l}`)).join('\n');

const forms = (f, l, m) => [
  `${f} ${l}`, `${l}, ${f}`, f, l, `${f[0]}. ${l}`, ...(m ? [`${f} ${m} ${l}`, `${f} ${m[0]}. ${l}`, `${l}, ${f} ${m}`] : []),
];
const CONTEXTS = [
  (x) => `${x} was absent on Friday.`, (x) => `(${x})`, (x) => `"${x}"`, (x) => `Please talk to ${x}, then email home.`, (x) => `${x}: 90%`,
  (x) => `Great work, ${x}.`, (x) => `${x}—late`, (x) => `${x}/Ava`, (x) => `Re: ${x}`, (x) => `\t${x}\t88`, (x) => `${x}…`, (x) => `${x}'s essay`, (x) => `${x}’s essay`,
  (x) => `Thanks,\n${x}`, (x) => `Name: ${x}`, (x) => `${x}.`, (x) => `${x}!`, (x) => `[${x}]`, (x) => `${x}; ${x}`,
];
const TRANSFORMS = {
  'as typed': (s) => s,
  'lowercase': (s) => s.toLowerCase(),
  'ALL CAPS': (s) => s.toUpperCase(),
  'decomposed accents (NFD)': (s) => s.normalize('NFD'),
  'accents typed without': (s) => fold(s).replace(/(^|[^a-z])([a-z])/g, (m, a, b) => a + b.toUpperCase()),
  'non-breaking spaces': (s) => s.replace(/ /g, ' '),
  'curly apostrophes': (s) => s.replace(/'/g, '’'),
  'straight apostrophes': (s) => s.replace(/’/g, "'"),
  'non-breaking and en-dash hyphens': (s) => s.replace(/-/g, '‑'),
  'soft hyphen inside the name': (s) => s.replace(/(\p{L})(\p{L}{2,})/u, '$1­$2'),
  'zero-width space inside the name': (s) => s.replace(/(\p{L}{2})(\p{L}{2,})/u, '$1​$2'),
  'doubled space': (s) => s.replace(/ /g, '  '),
};

{
  const { plan: pl } = plan(roster);
  const byTransform = {};
  for (const [f, l, m] of ROSTER) {
    for (const form of forms(f, l, m)) {
      for (const ctx of CONTEXTS) {
        for (const [tname, tf] of Object.entries(TRANSFORMS)) {
          const text = ctx(tf(form));
          const out = pl.matcher.replace(text).text;
          // every word of the roster name that was written must be gone (initials are not words)
          const words = form.split(/[\s,.]+/).filter((w) => w.length > 1 && !['de', 'la'].includes(w));
          const left = words.filter((w) => visible(out, tf(w)) || visible(out, w));
          if (left.length) (byTransform[tname] = byTransform[tname] || []).push(`${JSON.stringify(text)} -> ${JSON.stringify(out)}`);
        }
      }
    }
  }
  for (const tname of Object.keys(TRANSFORMS)) check('roster names hidden: ' + tname, !byTransform[tname], (byTransform[tname] || []).slice(0, 3).join('\n      ') + (byTransform[tname] ? '\n      (' + byTransform[tname].length + ' misses)' : ''));
}

// A class list name that is also an ordinary word is replaced when capitalized (and ALL CAPS), never in lowercase running text.
{
  const { plan: pl } = plan('Hope Washington\nWill Park\nRiver Stone\nSummer Lee');
  const text = 'Hope was here. HOPE agreed. We hope so. Will Park and Will left; I will go. River Stone swam in the river. Summer Lee loves summer.';
  const out = pl.matcher.replace(text).text;
  check('word-names on the list are replaced as names only', !/\bHope\b|\bHOPE\b|Will Park|River Stone|Summer Lee/.test(out) && /We hope so/.test(out) && /I will go/.test(out) && /in the river/.test(out) && /loves summer/.test(out), out);
}

// A first name alone, a last name alone and a middle name alone all find the student.
{
  const { plan: pl } = plan('Emma Rose Johnson\nMaría José García');
  const out = pl.matcher.replace('Rose and José met Johnson and García. Emma, María.').text;
  check('first, middle and last names on their own are hidden', !/Rose|José|Johnson|García|Emma|María/.test(out), out);
}

// ---------- part 2: file formats ----------
require(path.join(__dirname, 'minidom.js')).install(globalThis);
require(path.join(__dirname, '..', 'js', 'zip.js'));
require(path.join(__dirname, '..', 'js', 'office.js'));
const O = globalThis.FOffice;
const { ZipArchive } = globalThis.FZip;

const NS_W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const NS_S = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const NS_P = 'http://schemas.openxmlformats.org/presentationml/2006/main';
const CT = '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>';

const wRuns = (...parts) => parts.map((t) => `<w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${t}</w:t></w:r>`).join('');
const aRuns = (...parts) => parts.map((t) => `<a:r><a:rPr lang="en-US"/><a:t>${t}</a:t></a:r>`).join('');

async function build(files, ext) {
  const zip = ZipArchive.fromFiles(Object.entries(files).map(([name, data]) => ({ name, data })));
  const blob = await zip.toBlob(O.TYPES[ext].mime);
  return new File([blob], 'test.' + ext);
}
async function sanitizeFile(file, rosterText) {
  const doc = await O.openFile(file);
  const found = E.detect(doc.corpus, rosterText, null, { emails: false, phones: false, ids: false });
  const pl = E.buildSanitizePlan(found.people.filter((p) => p.confidence !== 'maybe'), [], new E.AliasBook());
  const res = await O.rewrite(doc, pl.matcher, {});
  const outDoc = res.text !== undefined ? { text: res.text } : await (async () => {
    const z = await ZipArchive.read(await res.blob.arrayBuffer());
    const parts = {};
    for (const n of z.names()) parts[n] = await z.get(n).text();
    return { parts };
  })();
  return { count: res.count, outDoc, all: outDoc.text !== undefined ? outDoc.text : Object.values(outDoc.parts).join('\n') };
}
const textOf = (xml) => xml.replace(/<[^>]+>/g, '');

(async () => {
  const R = 'Jamaal Okonkwo-Reyes\nJaxxon Vandersloot\nBrynlee Okpara\nJosé García';

  // Word: a name split across runs, three ways, plus the places Word keeps text
  {
    const body = [
      `<w:p>${wRuns('Ja', 'maal')} turned in the draft.</w:p>`,
      `<w:p><w:r><w:t>Jax</w:t></w:r><w:proofErr w:type="spellStart"/><w:r><w:t>x</w:t></w:r><w:r><w:t>on</w:t></w:r><w:r><w:t xml:space="preserve"> Vander</w:t></w:r><w:r><w:t>sloot</w:t></w:r> was late.</w:p>`,
      `<w:p><w:ins w:id="1" w:author="T" w:date="2026-01-01T00:00:00Z"><w:r><w:t>Bryn</w:t></w:r></w:ins><w:r><w:t>lee</w:t></w:r><w:r><w:t>’s</w:t></w:r><w:r><w:t xml:space="preserve"> essay</w:t></w:r></w:p>`,
      `<w:p>${wRuns('JAMAAL', ' ', 'OKONKWO', '-', 'REYES')}</w:p>`,
      `<w:p>${wRuns('Jos', 'é Garc', 'ía')}</w:p>`,
      `<w:tbl><w:tr><w:tc><w:p>${wRuns('Jax', 'xon')}</w:p></w:tc><w:tc><w:p>${wRuns('88')}</w:p></w:tc></w:tr></w:tbl>`,
    ].join('');
    const wrap = (inner, root = 'document') => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:${root} xmlns:w="${NS_W}"><w:body>${inner}</w:body></w:${root}>`;
    const file = await build({
      '[Content_Types].xml': CT,
      'word/document.xml': wrap(body),
      'word/header1.xml': `<w:hdr xmlns:w="${NS_W}"><w:p>${wRuns('Class of Ja', 'maal Okonkwo-Reyes')}</w:p></w:hdr>`,
      'word/footnotes.xml': `<w:footnotes xmlns:w="${NS_W}"><w:footnote w:id="1"><w:p>${wRuns('See Bryn', 'lee Okpara')}</w:p></w:footnote></w:footnotes>`,
      'word/comments.xml': `<w:comments xmlns:w="${NS_W}"><w:comment w:id="0" w:author="Jaxxon Vandersloot"><w:p>${wRuns('Ask Jax', 'xon')}</w:p></w:comment></w:comments>`,
      'docProps/core.xml': '<?xml version="1.0"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Jaxxon Vandersloot essay</dc:title><dc:creator>Brynlee Okpara</dc:creator></cp:coreProperties>',
      'docProps/custom.xml': '<?xml version="1.0"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><property name="Student" pid="2"><vt:lpwstr>Jaxxon Vandersloot</vt:lpwstr></property></Properties>',
      'customXml/item1.xml': '<?xml version="1.0"?><data><student>Brynlee Okpara</student></data>',
    }, 'docx');
    const r = await sanitizeFile(file, R);
    const leaks = ['Jamaal', 'Okonkwo', 'Jaxxon', 'Vandersloot', 'Brynlee', 'Okpara', 'Garc'].filter((w) => visible(Object.values(r.outDoc.parts).map(textOf).join('\n') + Object.values(r.outDoc.parts).join('\n').replace(/<[^>]+>/g, ''), w));
    const bodyText = textOf(r.outDoc.parts['word/document.xml']);
    check('docx body: names split across runs are replaced', !['Jamaal', 'Jaxxon', 'Vandersloot', 'Brynlee', 'Okonkwo', 'JAMAAL', 'Garc'].some((w) => visible(bodyText, w)), bodyText);
    check('docx body: formatting runs are kept', (r.outDoc.parts['word/document.xml'].match(/<w:rPr><w:b\/><\/w:rPr>/g) || []).length >= 3);
    check('docx header, footnotes, comments and tracked insertions are replaced', !['Jamaal', 'Brynlee', 'Jaxxon', 'Okpara', 'Okonkwo'].some((w) => visible(textOf(r.outDoc.parts['word/header1.xml'] + r.outDoc.parts['word/footnotes.xml'] + r.outDoc.parts['word/comments.xml']), w)));
    check('docx comment author, document properties and custom data are replaced', !['Jaxxon', 'Vandersloot', 'Brynlee', 'Okpara'].some((w) => visible(r.outDoc.parts['word/comments.xml'] + r.outDoc.parts['docProps/core.xml'] + r.outDoc.parts['docProps/custom.xml'] + r.outDoc.parts['customXml/item1.xml'], w)),
      [r.outDoc.parts['word/comments.xml'], r.outDoc.parts['docProps/core.xml'], r.outDoc.parts['docProps/custom.xml'], r.outDoc.parts['customXml/item1.xml']].join('\n      '));
    check('docx: nothing from the class list is visible anywhere in the file', leaks.length === 0, leaks.join(', '));
    check('docx: the sanitized text re-reads as clean', (await O.openFile(new File([await (async () => { const z = ZipArchive.fromFiles(Object.entries(r.outDoc.parts).map(([name, data]) => ({ name, data }))); return z.toBlob(O.TYPES.docx.mime); })()], 'x.docx'))).corpus.paragraphs.every((p) => !/Jamaal|Jaxxon|Brynlee/.test(p)));
  }

  // PowerPoint
  {
    const slide = (inner) => `<p:sld xmlns:p="${NS_P}" xmlns:a="${NS_A}"><p:cSld><p:spTree><p:sp><p:txBody><a:p>${inner}</a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`;
    const file = await build({
      '[Content_Types].xml': CT,
      'ppt/slides/slide1.xml': slide(aRuns('Presented by Ja', 'xxon Vander', 'sloot')),
      'ppt/notesSlides/notesSlide1.xml': slide(aRuns('Remind Bryn', 'lee Okpara about the poster')),
      'ppt/comments/comment1.xml': `<p:cmLst xmlns:p="${NS_P}"><p:cm authorId="0"><p:text>José García asked</p:text></p:cm></p:cmLst>`,
    }, 'pptx');
    const r = await sanitizeFile(file, R);
    const all = Object.values(r.outDoc.parts).map(textOf).join('\n');
    check('pptx slides, notes and comments: split names and accents are replaced', !['Jaxxon', 'Vandersloot', 'Brynlee', 'Okpara', 'José', 'García'].some((w) => visible(all, w)), all);
  }

  // Excel
  {
    const sheet = `<worksheet xmlns="${NS_S}"><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><r><t>Bryn</t></r><r><t>lee Okpara</t></r></is></c><c r="C1" t="str"><v>Jaxxon Vandersloot</v></c><c r="D1" t="str"><f>"Jaxxon"&amp;" "&amp;"Vandersloot"</f><v>Jaxxon Vandersloot</v></c></row></sheetData></worksheet>`;
    const file = await build({
      '[Content_Types].xml': CT,
      'xl/workbook.xml': `<workbook xmlns="${NS_S}"><sheets><sheet name="Jaxxon Vandersloot" sheetId="1"/></sheets></workbook>`,
      'xl/sharedStrings.xml': `<sst xmlns="${NS_S}"><si><r><t>Jos</t></r><r><t>é García</t></r></si></sst>`,
      'xl/worksheets/sheet1.xml': sheet,
      'xl/comments1.xml': `<comments xmlns="${NS_S}"><authors><author>Brynlee Okpara</author></authors><commentList><comment ref="A1"><text><r><t>Jamaal Okonkwo-Reyes</t></r></text></comment></commentList></comments>`,
    }, 'xlsx');
    const r = await sanitizeFile(file, R);
    const all = Object.values(r.outDoc.parts).join('\n');
    check('xlsx shared strings, inline strings, formulas, sheet names and comments are replaced', !['Jaxxon', 'Vandersloot', 'Brynlee', 'Okpara', 'Jamaal', 'José', 'García'].some((w) => visible(all.replace(/<[^>]+>/g, ' ') + all, w)), all);
  }

  // Text, CSV and PDF text (a PDF comes out as plain text, so it goes through the same matcher)
  {
    const pdfLike = 'Student: Jamaal\nOkonkwo-Reyes\n\nJaxxon\nVandersloot wrote this.\nChukwue-\nmeka Obi was late.';
    const csv = 'Name,Score\n"Okpara, Brynlee",90\nJOSÉ GARCÍA,85\n';
    const rosterX = R + '\nChukwuemeka Obi';
    for (const [label, ext, text] of [['txt', 'txt', pdfLike], ['csv', 'csv', csv], ['pdf (as text)', 'txt', pdfLike]]) {
      const file = new File([text], 'test.' + ext);
      const r = await sanitizeFile(file, rosterX);
      check(`${label}: names on the list are replaced, even across line breaks`, !['Jamaal', 'Okonkwo', 'Jaxxon', 'Vandersloot', 'Brynlee', 'Okpara', 'José', 'García', 'Chukwuemeka', 'Chukwue', 'meka'].some((w) => visible(r.all, w)), r.all);
    }
  }

  // File names and separators: "Jaxxon_Vandersloot_Essay.docx" must not carry the name into the sanitized file's name
  {
    const { plan: pl } = plan(R);
    const name = O.outputName('Jaxxon_Vandersloot_Essay 2.docx', 'sanitized', undefined, pl.matcher);
    check('the sanitized file name does not carry the student name', !visible(name, 'Jaxxon') && !visible(name, 'Vandersloot') && /-sanitized\.docx$/.test(name), name);
    const out = pl.matcher.replace('Brynlee_Okpara_quiz1 and brynlee-okpara and BRYNLEE.OKPARA essay').text;
    check('names joined by underscores, hyphens or dots are replaced', !visible(out, 'Brynlee') && !visible(out, 'Okpara'), out);
  }

  console.log(failed ? '\n' + failed + ' FAILED' : '\nAll passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
