// Leak validation: realistic teacher text full of names that are NOT in the built-in lists.
// Every name is invented. For each (name, text) pair we run the real pipeline (detect, default
// selection, sanitize, re-read) and sort the result into:
//   replaced  the name is gone from the output
//   flagged   still in the output, but listed under "Might be names" (unticked) or by the re-read
//   leaked    still in the output and nobody was told   <- must be zero
// Run: node tests/leak.test.js            (add --report for the per-context table, --examples for leaks)
const path = require('node:path');
for (const f of ['names-big', 'names-data', 'engine']) require(path.join(__dirname, '..', 'js', f + '.js'));
const E = globalThis.FEngine;
const N = globalThis.FNames;
const REPORT = process.argv.includes('--report');

// ---------- names ----------
// Grouped by background. Names that happen to be in the built-in lists are dropped from the
// "unknown" groups automatically, so the numbers always describe names the tool has never seen.
const UNKNOWN_GROUPS = {
  'creative US spellings': 'Jaxxon Brynlee Kaydenn Kaeden Kadyn Braxlee Paislynn Kynlee Maverlee Zayvion Aydrian Jaxtyn Nevaehlynn Kaydence Brailynn Kynzlee Joxer Jaxyn Raelynnn Zaylen Brexlyn Kamdyn Taytum Rylynn Aleenah Cashlyn Jhace Treyvon Kamryn Maddux Zykeria Jrue',
  'African': 'Oluwaseun Chidinma Nkechi Adaeze Folasade Tendai Thandiwe Lwazi Kwabena Babajide Zainabu Wanjiru Mulugeta Yohannes Chiamaka Obinna Ifeoma Nneka Tsegaye Rutendo Kagiso Sibusiso Lindiwe Chukwuemeka Ayodele Temitope Zodwa Abiodun Mbali',
  'South Asian': 'Priyanka Aarushi Vihaan Siddharth Harpreet Gurpreet Tanvi Ishaan Kavya Nandini Sukhdeep Parminder Deepika Raghav Swetha Jaspreet Manpreet Anvitha Rudransh Vedant Shreya Tejaswini Kiranjit Lakshmi Pranav Ritika Sanjana Gagandeep Dhruv Bhavna',
  'East Asian': 'Haruto Xiaoming Jiahao Minjun Hyunwoo Nguyet Quang Sakura Zhiwei Wenjie Soyeon Daichi Xiuying Thuy Kazuki Yuna Mingyu Haeun Jiayi Tuan Phuong Chengwei Dongmin Riku Hinata Yuzuki Bichngoc Zihan Seojun Eunji',
  'Arabic': 'Tariq Mustafa Rashida Khadija Ibtisam Fadumo Abdirahman Nadeem Hamdi Qasim Samiha Shaima Wafaa Marwah Yasmeen Zuhair Bashir Raniyah Jawad Nasreen Haidar Mazin Suhaib Anisa Lujain Ghazal Saajid Maysoon Idris Najwa',
  'Hispanic': 'Xiomara Itzayana Cuauhtemoc Yaretzi Nayeli Ximena Yahir Dariela Jhoselyn Quetzalli Anahi Xochilt Ezequiel Citlali Neftali Yaneth Baltazar Evelio Marisela Itzel Yarely Nahomi Brayant Ileana Odalys Yuliana Kenia Yoselin Jovanny Abimael',
  'Indigenous': 'Nizhoni Chayton Kimimela Wapi Tsula Yazhi Ahyoka Takoda Hototo Aponi Tadewi Dyami Enapay Nayati Cheyanne Nokomis Tala Ayasha Sihu Chenoa Kiona Askook Honovi Anoki Waneta Isi Yanaba Chaska Haloke Oneida',
  'Slavic': 'Bohdan Oksana Zdenek Wojciech Miroslawa Radoslav Dragana Stanislaw Yaroslav Lyubov Zbigniew Svetlana Vasyl Halyna Tomasz Zofia Dusan Katarzyna Milos Ljubica Vitaliy Iryna Borislav Kasia Przemek Vladyslav Ruzena Aleksandar Jaroslaw Nadiia',
  'Pacific Islander': 'Tavita Sione Losaline Siaosi Fetu Makana Kaimana Alapaki Tevita Manaia Sefa Talia Mele Lagi Ioane Fatafehi Penina Malakai Tupou Vaea Isileli Aperahama Ngaio Moana Kalolaine Viliami Salote Lokeni Leimomi Alofa',
  'apostrophes and hyphens': "Ja'Marcus D'Andre Mary-Kate Ja'Quan Ka'Lynn De'Shawn La'Tavia Shay-Lynn Jean-Luc Ta'Nya Ke'Andre Jo-Ellen Mar'Quis Za'Kiya Anna-Beth Ty'Rese Bo-Jackson Da'Mari Lil-Anne Rah'Keem Ni'Asia Jay-Lynn Tre'Von O'Shea",
};
// Names that are also everyday words. They are in the built-in list, and handled as "careful" names.
const WORD_NAMES = 'Hope River Faith Summer Royal King Sage Major Honor Journey Legend Justice Bishop Cash Storm Ocean Lane Bliss Grace Will Rose Joy Prince Rain Ivory Pearl Angel Destiny Heaven Cruz Harmony Reign';

const unknownOk = (w) => {
  const l = w.toLowerCase();
  return !N.FIRST_NAMES.has(l) && !N.SURNAMES.has(l) && !N.COMMON_WORDS.has(l) && !N.PLACES.has(l);
};
const GROUPS = {};
let dropped = 0;
for (const [g, s] of Object.entries(UNKNOWN_GROUPS)) {
  GROUPS[g] = s.split(/\s+/).filter((w) => (unknownOk(w) ? true : (dropped++, false)));
}
GROUPS['also everyday words'] = WORD_NAMES.split(/\s+/);

// Surnames: a few the Census list has, plus ones it does not.
const SURNAMES_UNKNOWN = 'Vandersloot Okpara Tsosie Wojtyszyn Abdelrahman Nwosu Kekoa Mahlangu Oyelaran Zhuravlev Pohlmann Seabrook Thibodeaux Kalani Ogunleye'.split(' ').filter(unknownOk);
const SURNAMES_KNOWN = ['Martinez', 'Nguyen', 'Patel', 'Washington', 'Kim'];

// ---------- contexts ----------
// {N} is the name; {S} a surname (full-name templates only).
const T = (ctx, text, o) => ({ ctx, text, ...o });
const TEMPLATES = [
  T('essay feedback', '{N} turned in a strong essay about the causes of the Civil War, but the conclusion needs work.'),
  T('essay feedback', 'Great thesis, {N}. Your second paragraph needs a transition.'),
  T('essay feedback', "{N}'s essay uses evidence well. Next time, cite the page numbers."),
  T('essay feedback', 'Feedback for {N}: your claim is clear, though the counterargument is thin.'),
  T('essay feedback', 'I liked how {N} compared the two characters in the last paragraph.'),
  T('essay feedback', '{N} was absent on the day of the peer edit, so the draft is incomplete.'),
  T('essay feedback', 'Essay 2 (Rubric: 18/20) - {N}'),
  T('gradebook', '{N}\t88\t92\t79\tB+'),
  T('gradebook', '1. {N} - 85% (late)'),
  T('gradebook', '{N} 85 90 78'),
  T('gradebook', 'Period 3: {N} missing Quiz 4'),
  T('gradebook', '{N}: 92%'),
  T('gradebook', '{S}, {N}  88  B+', { full: true }),
  T('gradebook', '{N} {S}\t88\t92', { full: true }),
  T('email', 'Dear Mr. Alvarez, I wanted to let you know that {N} has been missing homework this week.'),
  T('email', 'Hi {N},'),
  T('email', 'Dear {N},'),
  T('email', 'Thanks,\n{N}'),
  T('email', 'Hello {N}, please see me after class tomorrow.'),
  T('email', 'Please reply to {N} directly about the makeup test.'),
  T('email', 'Best regards,\n{N}\n8th Grade Science'),
  T('parent note', 'Please excuse {N} from school on Friday. We have a dentist appointment.'),
  T('parent note', '{N} was sick yesterday and could not finish the lab.'),
  T('parent note', 'My son {N} forgot his project at home.'),
  T('parent note', 'My daughter, {N}, will be picked up early today.'),
  T('parent note', 'Sincerely, the parent of {N}'),
  T('parent note', "Please send {N}'s missing work home with her."),
  T('IEP note', 'Student: {N}'),
  T('IEP note', '{N} is a 9th grade student with an IEP. {N} receives 30 minutes of reading support daily.'),
  T('IEP note', "Present at the meeting: {N}'s mother, the case manager, and the counselor."),
  T('IEP note', '{N} has met 3 of 4 goals this quarter. He needs prompting to start tasks.'),
  T('IEP note', 'Accommodations for {N}: extended time, preferential seating.'),
  T('IEP note', 'Observed {N} working with a peer during the lab. She stayed on task for 12 minutes.'),
  T('IEP note', 'Name: {N}   DOB: 03/14/2011   Grade: 7'),
  // other wording: sentences written after the detection rules, to check they are not tuned to the ones above
  T('other wording', 'Can someone remind {N} to bring a pencil tomorrow?'),
  T('other wording', 'Conference with {N}\'s dad on Tuesday at 3:30.'),
  T('other wording', '{N} said the assignment was too long and asked for more time.'),
  T('other wording', 'According to {N}, the experiment failed because the ramp was too steep.'),
  T('other wording', "I'm worried about {N}. He hasn't been himself since October."),
  T('other wording', 'Please move {N} away from the door.'),
  T('other wording', 'RE: {N} - missing lab report'),
  T('other wording', 'Received from {N} on 9/14.'),
  T('other wording', 'Author: {N}'),
  T('other wording', 'Peer reviewer: {N}'),
  T('other wording', 'Spoke with {N} after class about the late work.'),
  T('other wording', 'Detention - {N}'),
  T('other wording', 'Shoutout to {N} for helping a classmate with the lab!'),
  T('other wording', 'Is {N} here today?'),
  T('other wording', 'Reading group B: {N}, Ava, Mason'),
  T('other wording', 'Tardies this week: {N} (3), Olivia (1)'),
  T('other wording', 'The tutor met with {N} twice and thinks the reading is improving.'),
  T('other wording', 'Seating chart, row 2: Sofia, {N}, Ethan'),
  T('other wording', 'Student of the month is {N}!'),
  T('other wording', 'We paired {N} with Maria because they both like fractions.'),
  // spreadsheets: a table, plus every cell as a paragraph (what the app does for csv/xlsx)
  T('spreadsheet', null, { sheet: (n) => [['Student Name', 'Grade'], ['Emma Johnson', '90'], [n, '85'], ['Liam Davis', '77']] }),
  T('spreadsheet', null, { sheet: (n) => [['Name', 'Period', 'Grade'], ['Sofia Garcia', '2', 'A'], [n, '3', 'B'], ['Noah Brown', '3', 'C']] }),
  T('spreadsheet', null, { sheet: (n) => [['First Name', 'Quiz 1', 'Quiz 2'], ['Ava', '9', '8'], [n, '7', '10'], ['Mason', '6', '9']] }),
  T('spreadsheet', null, { sheet: (n) => [['ID', 'Student', 'Missing'], ['1001', 'Olivia', '2'], ['1002', n, '0'], ['1003', 'Ethan', '1']] }),
  T('spreadsheet', null, { sheet: (n) => [['Parent/Guardian', 'Phone'], [n, '555-555-0123']] }),
  T('spreadsheet', null, { sheet: (n) => [[n, '88', '92'], ['Maria', '90', '91'], ['Liam', '70', '71']] }),
  T('spreadsheet', null, { sheet: (n) => [['Seat', 'Notes'], ['4', 'Sits with ' + n + ' near the window'], ['5', 'Needs a reminder']] }),
];

// ---------- the pipeline ----------
const OPTS = { emails: false, phones: false, ids: false };
const visible = (out, tok, exact) => new RegExp('(?<![\\p{L}\\p{M}\\p{N}])' + tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{M}\\p{N}])', exact ? 'u' : 'iu').test(out);

/** 'replaced' | 'flagged' | 'leaked' for the given name tokens in the given text, with default selection. */
// exact: the name is also an everyday word, so "will" in lowercase is just the word and only "Will" counts
function classify(paragraphs, tables, tokens, exact) {
  const found = E.detect({ paragraphs, tables }, '', null, OPTS);
  const on = found.people.filter((p) => p.confidence !== 'maybe');
  const off = found.people.filter((p) => p.confidence === 'maybe');
  const plan = E.buildSanitizePlan(on, [], new E.AliasBook());
  const outP = paragraphs.map((t) => plan.matcher.replace(t).text);
  const outT = tables.map((rows) => rows.map((r) => r.map((c) => plan.matcher.replace(c).text)));
  const out = outP.join('\n');
  const left = tokens.filter((t) => visible(out, t, exact));
  if (!left.length) return 'replaced';
  // flagged: the name is in the "Might be names" list, or the after-check lists it
  const aliasWords = new Set();
  for (const r of plan.keyRows) for (const w of r.code.toLowerCase().match(/\p{L}+/gu) || []) aliasWords.add(w);
  const declined = new Set(off.map((p) => E.norm(E.displayName(p))));
  const maybeText = off.map((p) => [p.first, p.last, ...p.middles].filter(Boolean).join(' ')).join(' | ');
  const leftovers = E.findLeftovers({ paragraphs: outP, tables: outT }, aliasWords, declined).join(' | ');
  return left.every((t) => visible(maybeText, t) || visible(leftovers, t)) ? 'flagged' : 'leaked';
}

const caseOf = (s, mode) => (mode === 'lower' ? s.toLowerCase() : mode === 'upper' ? s.toUpperCase() : s);

function build(tpl, name, surname, mode) {
  const full = surname ? name + ' ' + surname : name;
  if (tpl.sheet) {
    const rows = tpl.sheet(caseOf(full, mode));
    return { paragraphs: rows.flat().filter((c) => c && c.trim()), tables: [rows] };
  }
  const text = tpl.text.replace(/\{S\}/g, caseOf(surname || '', mode)).replace(/\{N\}/g, caseOf(/\{S\}/.test(tpl.text) ? name : full, mode));
  return { paragraphs: text.split('\n').filter((l) => l.trim()), tables: [] };
}

// ---------- run the matrix ----------
const tally = {};
const leaks = [];
const bump = (key, res) => { (tally[key] = tally[key] || { replaced: 0, flagged: 0, leaked: 0 })[res]++; };

for (const mode of ['normal', 'lower', 'upper']) {
  const pre = mode === 'normal' ? '' : mode + ' | ';
  for (const [group, names] of Object.entries(GROUPS)) {
    if (group === 'also everyday words' && mode === 'lower') continue; // "hope" in lowercase is just a word
    names.forEach((name, i) => {
      if (mode !== 'normal' && i % 2) return; // lowercase and ALL CAPS: every other name keeps the run short
      for (const tpl of TEMPLATES) {
        // Full-name templates always carry a surname. About a third of the others also run once
        // with a surname, so the tool sees "First Last" with an unfamiliar first name.
        const pickSn = () => (i % 3 === 0 ? SURNAMES_KNOWN[i % SURNAMES_KNOWN.length] : SURNAMES_UNKNOWN[i % SURNAMES_UNKNOWN.length]);
        const variants = [null];
        if (tpl.full) variants[0] = pickSn();
        else if (i % 3 === 0 && mode === 'normal') variants.push(pickSn());
        for (const sn of variants) {
          const { paragraphs, tables } = build(tpl, name, sn, mode);
          const res = classify(paragraphs, tables, [caseOf(name, mode), ...(sn ? [caseOf(sn, mode)] : [])], group === 'also everyday words');
          bump(pre + tpl.ctx, res);
          bump('group | ' + pre + group, res);
          bump('TOTAL', res);
          if (res === 'leaked') leaks.push({ mode, group, ctx: tpl.ctx, name: name + (sn ? ' ' + sn : ''), text: paragraphs.join(' / ') });
        }
      }
    });
  }
}

function printTable(filter, title) {
  console.log('\n' + title);
  console.log('  ' + 'context'.padEnd(34) + 'runs'.padStart(6) + 'replaced'.padStart(10) + 'flagged'.padStart(9) + 'leaked'.padStart(8));
  for (const [k, v] of Object.entries(tally).filter(([k]) => filter(k))) {
    const n = v.replaced + v.flagged + v.leaked;
    console.log('  ' + k.replace(/^group \| /, '').padEnd(34) + String(n).padStart(6) + String(v.replaced).padStart(10) + String(v.flagged).padStart(9) + String(v.leaked).padStart(8));
  }
}
if (REPORT) {
  console.log('names not in the built-in lists: ' + Object.entries(GROUPS).filter(([g]) => g !== 'also everyday words').reduce((n, [, a]) => n + a.length, 0) + ' (dropped ' + dropped + ' that turned out to be known)');
  printTable((k) => !k.includes('|') && k !== 'TOTAL', 'By context (normal casing)');
  printTable((k) => k.startsWith('lower |'), 'By context (lowercase names)');
  printTable((k) => k.startsWith('upper |'), 'By context (ALL CAPS names)');
  printTable((k) => k.startsWith('group | ') && !/\| (lower|upper) \|/.test(k), 'By name background (normal casing)');
  printTable((k) => /^group \| (lower|upper) \|/.test(k), 'By name background (lowercase / ALL CAPS)');
  printTable((k) => k === 'TOTAL', 'Total');
  if (process.argv.includes('--examples')) for (const l of leaks.slice(0, +process.env.N || 60)) console.log('  LEAK', l.mode, '|', l.ctx, '|', l.name, '|', l.text);
}

let failed = 0;
const check = (label, ok, detail) => {
  if (!ok) { failed++; console.log('FAIL  ' + label + (detail ? '\n      ' + detail : '')); }
  else console.log('ok    ' + label);
};
const tot = tally.TOTAL;
const runs = tot.replaced + tot.flagged + tot.leaked;
check('corpus has real size (' + runs + ' runs)', runs > 5000);
check('no silent leaks of unfamiliar names (' + tot.leaked + ' of ' + runs + ')', tot.leaked === 0,
  leaks.slice(0, 8).map((l) => l.mode + ' | ' + l.ctx + ' | ' + l.name + ' | ' + l.text).join('\n      '));
for (const [k, v] of Object.entries(tally)) if (!k.includes('|') && k !== 'TOTAL') check('context "' + k + '": no silent leaks', v.leaked === 0, v.leaked + ' leaked');

module.exports = { classify, tally, leaks };
if (require.main === module) {
  console.log(failed ? '\n' + failed + ' FAILED' : '\nAll passed');
  process.exit(failed ? 1 : 0);
}
