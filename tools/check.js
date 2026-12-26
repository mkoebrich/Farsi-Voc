// Prüfskript: node tools/check.js
// Prüft Daten (IDs, Pflichtfelder, extra.json), alle erzeugten Konjugationsformen, Hinweistexte und die PWA-Dateiliste.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const json = f => JSON.parse(read(f));
let errors = 0;
const err = m => { errors++; if (errors <= 60) console.log('FEHLER: ' + m); };

// ---- Daten ----
const files = ['vocab', 'vocab-ergaenzung', 'vocab-kurs'];
const all = [].concat(...files.map(f => json('data/' + f + '.json')));
const ids = new Set();
for (const e of all) {
  if (ids.has(e.id)) err('doppelte ID ' + e.id);
  ids.add(e.id);
  for (const k of ['fa', 'fin', 'de', 'tts']) if (typeof e[k] !== 'string' || !e[k].trim()) err('#' + e.id + ' ohne ' + k);
  (e.bsp || []).forEach((b, i) => { for (const k of ['fa', 'fin', 'de', 'tts']) if (typeof b[k] !== 'string' || !b[k].trim()) err('#' + e.id + ' Beispiel ' + (i + 1) + ' ohne ' + k); });
}
const ex = json('data/extra.json').w;
for (const id of Object.keys(ex)) if (!ids.has(+id)) err('extra.json: ID ' + id + ' existiert nicht');
const merged = /MERGED\s*=\s*(\{[^}]*\})/.exec(read('app.js'));
if (merged) for (const [a, b] of Object.entries(eval('(' + merged[1] + ')'))) { if (ids.has(+a)) err('MERGED: ID ' + a + ' sollte zusammengeführt sein, existiert aber noch'); if (!ids.has(+b)) err('MERGED: Ziel ' + b + ' fehlt'); }
console.log('Einträge:', all.length, 'eindeutige IDs:', ids.size);

// ---- Wortstämme ----
const stripN = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[-'’`ʼ!?.,]/g, '').toLowerCase();
const stemSd = json('data/stamm-de.json');
const stemGroups = {};
let nStem = 0;
for (const e of all) {
  if (!('stamm' in e)) continue;
  nStem++;
  if (typeof e.stamm !== 'string' || !e.stamm.trim()) { err('#' + e.id + ': stamm ist leer'); continue; }
  if (!stripN(e.fin).includes(stripN(e.stamm))) err('#' + e.id + ': Stamm „' + e.stamm + '“ kommt nicht in „' + e.fin + '“ vor');
  (stemGroups[e.stamm] = stemGroups[e.stamm] || []).push(e.id);
}
for (const [k, g] of Object.entries(stemGroups)) {
  if (g.length < 2) err('Stamm „' + k + '“ hat nur ein Wort');
  const i = stemSd[k];
  if (!i || !i.fa || !i.stammDe) err('stamm-de.json: Eintrag für „' + k + '“ unvollständig');
}
for (const k of Object.keys(stemSd)) if (!stemGroups[k]) err('stamm-de.json: „' + k + '“ wird von keinem Wort benutzt');
if (!(stemGroups['bāzi'] || []).includes(303) || !(stemGroups['bāzi'] || []).includes(304)) err('Stamm „bāzi“ enthält nicht 303 und 304');
console.log('Wörter mit Stamm:', nStem, 'Stämme:', Object.keys(stemGroups).length);

// ---- Formen ----
require(path.join(root, 'konj.js'));
const K = globalThis.Konj;
const V = json('data/verben.json');
K.setVerbs(V);
const FA = /^[\u0600-\u06FF\u200c\u064E\u0650\u064F\s\u061F\u060C.!?«»()–-]+$/u;
const checkForm = (f, ctx) => {
  if (!f) return;
  for (const k of ['fa', 'fin', 'tts']) if (typeof f[k] !== 'string' || !f[k].trim() || /undefined|null|NaN/.test(f[k])) err(ctx + ': ' + k + ' leer/ungültig');
  if (f.fa && !FA.test(f.fa)) err(ctx + ': Schrift enthält fremde Zeichen: ' + f.fa);
  if (f.tts && !FA.test(f.tts)) err(ctx + ': tts enthält fremde Zeichen: ' + f.tts);
  if (f.fin && /[\u0600-\u06FF]/.test(f.fin)) err(ctx + ': Umschrift enthält persische Zeichen: ' + f.fin);
  if (f.fa && (/^\u200c|\u200c$|\s\s/.test(f.fa) || /^\s|\s$/.test(f.fa))) err(ctx + ': Leerzeichen/Halbleerzeichen am Rand oder doppelt: "' + f.fa + '"');
  if (f.fin && /\s\s|^\s|\s$|--/.test(f.fin)) err(ctx + ': Umschrift mit doppelten Leerzeichen/Bindestrichen: "' + f.fin + '"');
};
const noms = [null, { fa: 'تمام', fin: 'tamām', tts: 'تمام' }, { fa: 'خسته', fin: 'khaste', tts: 'خسته' }, { fa: 'تنها', fin: 'tanhā', tts: 'تنها' },
  { fa: 'دانشجو', fin: 'dāneshju', tts: 'دانشجو' }, { fa: 'ایرانی', fin: 'irāni', tts: 'ایرانی' }, { fa: 'منتظر', fin: 'montazer', tts: 'منتظر' }];
let nForms = 0, nExtras = 0, nHints = 0;
for (const v of V) for (const nom of (v.k === 'kardan' || v.k === 'shodan' || v.k === 'dāshtan' || v.k === 'budan' || v.k === 'zadan' ? noms : [null])) {
  for (const t of K.tensesFor(v, nom)) for (const neg of [false, true]) {
    const ctx = v.k + (nom ? '+' + nom.fin : '') + ' ' + t.k + (neg ? ' neg' : '');
    let f;
    try { f = K.forms(v, t.k, neg, nom); } catch (e) { err(ctx + ': forms wirft ' + e.message); continue; }
    if (f) { if (f.length !== 6) err(ctx + ': ' + f.length + ' Formen'); f.forEach((x, i) => { if (x) { nForms++; checkForm(x, ctx + ' [' + i + ']'); } }); }
    for (const reg of ['schrift', 'alltag']) {
      try {
        const e = K.extras(v, t.k, neg, nom);
        const seen = new Set();
        e.forEach(x => {
          nExtras++; checkForm(x, ctx + ' extra ' + x.reg);
          if (x.p != null && (x.p < 0 || x.p > 5)) err(ctx + ': Personenindex ' + x.p);
          const key = x.reg + ':' + x.p; if (x.p != null && seen.has(key)) err(ctx + ': doppelte Zeile ' + key); seen.add(key);
          if (x.reg !== 'schrift' && x.reg !== 'alltag') err(ctx + ': reg ' + x.reg);
        });
        K.hints(v, t.k, neg, nom, reg).forEach(h => {
          nHints++;
          if ((h.match(/\[\[/g) || []).length !== (h.match(/\]\]/g) || []).length) err(ctx + ': Klammern in Hinweis unausgeglichen: ' + h.slice(0, 60));
          if (/undefined|\bnull\b|NaN/.test(h)) err(ctx + ': Hinweis enthält undefined: ' + h.slice(0, 60));
          if (/[a-zāēīūō]\.[A-ZÄÖÜ]/.test(h)) err(ctx + ': Satzzeichen ohne Leerzeichen: ' + h.slice(0, 60));
        });
      } catch (e) { err(ctx + ' (' + reg + '): ' + e.message); }
    }
  }
}
console.log('Verben:', V.length, 'Formen:', nForms, 'Zusatzzeilen:', nExtras, 'Hinweise:', nHints);

// ---- PWA ----
const sw = read('sw.js');
const cache = /farsi-voc-(v\d+)/.exec(sw), build = /BUILD\s*=\s*'(v\d+)'/.exec(read('app.js'));
if (!cache || !build || cache[1] !== build[1]) err('Cache-Version (' + (cache && cache[1]) + ') und BUILD (' + (build && build[1]) + ') stimmen nicht überein');
const list = /FILES\s*=\s*\[([\s\S]*?)\]/.exec(sw);
if (list) for (const m of list[1].matchAll(/'([^']+)'/g)) { const f = m[1].replace(/^\.?\//, ''); if (f && !f.endsWith('/') && !fs.existsSync(path.join(root, f))) err('sw.js: Datei fehlt: ' + f); }
console.log(errors ? errors + ' Fehler' : 'Alles in Ordnung (' + (build && build[1]) + ')');
process.exit(errors ? 1 : 0);
