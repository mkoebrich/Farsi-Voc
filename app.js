// Farsi-Voc: Karteikarten-Trainer (PWA)
// Lernstand liegt im localStorage dieses Browsers.

const KEY = 'farsi-voc-v3';      // Lernstand zur neuen Vokabelliste
const OLD_KEY = 'farsi-voc-v1';  // alter Lernstand (andere Wort-IDs, wird nicht übernommen)
const DATA_VERSION = 3;          // steht in jeder Sicherungsdatei
const SETTINGS_KEY = 'farsi-voc-einstellungen';  // eigene Einstellungen, getrennt vom Lernfortschritt
const SIZES = [5, 10, 15, 20];
let sessionSize = 20;                           // Standard 20
const GAP_MIN = 8;   // gewusste Wörter kommen frühestens nach 8 Sessions wieder
const GAP_MAX = 20;  // ... und spätestens nach 20 Sessions

// Gelöschte Dubletten -> behaltener Eintrag (Lernstand wird übertragen)
const MERGED = { 3122: 138, 3117: 236, 3147: 376, 3150: 379, 510: 472, 3149: 381, 624: 202, 467: 250, 3131: 386, 3132: 390 };

let vocab = [];
let vocabMap = new Map();
let extra = {};            // data/extra.json: Niveau, Themen, Synonyme (Schlüssel = Wort-ID)
let filterSets = {};       // Filtername -> Set(ids)
let state = { dataVersion: DATA_VERSION, session: 0, items: {}, wod: null, wodStep: 0, lang: 'fa', tr: 'fin', filter: '', changed: 0, lastBackup: 0 };
let cur = null;
let backupTimer = null;

// ---------- Speicher ----------
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (data && typeof data.items === 'object') state = Object.assign(state, data);
    }
  } catch (e) { /* kaputter Speicher: Standardwerte */ }
  state.dataVersion = DATA_VERSION;
  migrateMerged();
}
function migrateMerged() {
  let changed = false;
  Object.keys(MERGED).forEach(old => {
    const keep = MERGED[old];
    if (state.items[old]) {
      if (!state.items[keep]) state.items[keep] = state.items[old];
      delete state.items[old];
      changed = true;
    }
    if (state.wod === Number(old)) { state.wod = keep; changed = true; }
  });
  if (changed) save(false);
}
// touch = true: Lernfortschritt hat sich geändert (dann ist die letzte Sicherung nicht mehr aktuell)
function save(touch = true) {
  if (touch) state.changed = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
}

// ---------- Hilfen ----------
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const byId = id => vocabMap.get(id);
const $ = id => document.getElementById(id);
const isPile = id => !!(state.items[id] && state.items[id].pile);
const pileIds = () => vocab.filter(v => isPile(v.id)).map(v => v.id);

// 🔊-Knopf: liest nur die Farsi-Schrift vor (nie die Umschrift)
function spk(text, tts) {
  const spoken = tts || text;            // Vorlesetext: Farsi mit kurzen Vokalzeichen (Feld "tts"), sonst der normale Text
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'spk'; b.textContent = '🔊';
  b.setAttribute('aria-label', 'Vorlesen');
  b.onclick = e => { e.stopPropagation(); speak(spoken, text); };
  return b;
}

function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
  window.scrollTo(0, 0);
}

// Umschrift: 'fin' = Finglish (unsere Schreibweise), 'bh' = Schreibweise aus dem Bā-ham-Buch
const BH = { kh: 'x', sh: 'š', zh: 'ž', ch: 'č', gh: 'ġ', ei: 'ej', j: 'ǧ', y: 'j', v: 'w' };
function T(s) {
  if (state.tr !== 'bh' || !s) return s || '';
  return s.replace(/kh|sh|zh|ch|gh|ei|j|y|v/gi, m => {
    const r = BH[m.toLowerCase()];
    return m[0] === m[0].toLowerCase() ? r : r.toUpperCase();
  });
}

// Beispielsätze eines Worts in ein Element schreiben (nur textContent, kein HTML)
function fillExamples(el, w, max) {
  el.textContent = '';
  const list = Array.isArray(w.bsp) ? w.bsp : [];
  (max ? list.slice(0, max) : list).forEach(s => {
    const box = document.createElement('div');
    box.className = 'sent';
    const fa = document.createElement('div'); fa.className = 'sfa'; fa.lang = 'fa'; fa.textContent = s.fa || ''; fa.appendChild(spk(s.fa || '', s.tts));
    const fin = document.createElement('div'); fin.className = 'sfin'; fin.textContent = T(s.fin);
    const de = document.createElement('div'); de.className = 'sde'; de.textContent = s.de || '';
    box.append(fa, fin, de);
    el.appendChild(box);
  });
  return list.length > 0;
}

// Synonyme eines Worts mit Hinweis und Beispielsatz (nur textContent, kein HTML)
function fillSynonyms(el, id) {
  el.textContent = '';
  const e = extra[id];
  const list = (e && e.s) || [];
  if (!list.length) return false;
  const h = document.createElement('div'); h.className = 'syn-title'; h.textContent = 'Synonyme';
  el.appendChild(h);
  list.forEach(x => {
    const box = document.createElement('div'); box.className = 'syn';
    const head = document.createElement('div'); head.className = 'syn-head';
    const fa = document.createElement('span'); fa.className = 'syn-fa'; fa.lang = 'fa'; fa.textContent = x.fa; fa.appendChild(spk(x.fa, x.tts));
    const fin = document.createElement('span'); fin.className = 'syn-fin'; fin.textContent = T(x.fin);
    const de = document.createElement('span'); de.className = 'syn-de'; de.textContent = x.de;
    head.append(fa, fin, de);
    const hint = document.createElement('div'); hint.className = 'syn-hint'; hint.textContent = x.h;
    const sent = document.createElement('div'); sent.className = 'sent';
    const sfa = document.createElement('div'); sfa.className = 'sfa'; sfa.lang = 'fa'; sfa.textContent = x.b.fa; sfa.appendChild(spk(x.b.fa, x.b.tts));
    const sfin = document.createElement('div'); sfin.className = 'sfin'; sfin.textContent = T(x.b.fin);
    const sde = document.createElement('div'); sde.className = 'sde'; sde.textContent = x.b.de;
    sent.append(sfa, sfin, sde);
    box.append(head, hint, sent);
    el.appendChild(box);
  });
  return true;
}

// Gegenteile eines Worts (Wort, Bedeutung, Beispielsatz aus dem eigenen Eintrag des Gegenteils)
function fillAntonyms(el, id) {
  el.textContent = '';
  const e = extra[id];
  const list = (e && e.a) || [];
  if (!list.length) return false;
  const h = document.createElement('div'); h.className = 'syn-title';
  h.textContent = list.length > 1 ? 'Gegenteile' : 'Gegenteil';
  el.appendChild(h);
  list.forEach(x => {
    const box = document.createElement('div'); box.className = 'syn';
    const head = document.createElement('div'); head.className = 'syn-head';
    const fa = document.createElement('span'); fa.className = 'syn-fa'; fa.lang = 'fa'; fa.textContent = x.fa; fa.appendChild(spk(x.fa, x.tts));
    const fin = document.createElement('span'); fin.className = 'syn-fin'; fin.textContent = T(x.fin);
    const de = document.createElement('span'); de.className = 'syn-de'; de.textContent = x.de;
    head.append(fa, fin, de);
    box.appendChild(head);
    if (x.b) {
      const sent = document.createElement('div'); sent.className = 'sent';
      const sfa = document.createElement('div'); sfa.className = 'sfa'; sfa.lang = 'fa'; sfa.textContent = x.b.fa; sfa.appendChild(spk(x.b.fa, x.b.tts));
      const sfin = document.createElement('div'); sfin.className = 'sfin'; sfin.textContent = T(x.b.fin);
      const sde = document.createElement('div'); sde.className = 'sde'; sde.textContent = x.b.de;
      sent.append(sfa, sfin, sde);
      box.appendChild(sent);
    }
    el.appendChild(box);
  });
  return true;
}

// ---------- Filter ----------
function setupFilter() {
  const sel = $('filter');
  filterSets = {};
  const label = {};
  Object.keys(extra).forEach(k => {
    const id = parseInt(k, 10);
    if (!vocabMap.has(id)) return;
    const e = extra[k];
    const add = (key, text) => { (filterSets[key] = filterSets[key] || new Set()).add(id); label[key] = text; };
    (e.t || []).forEach(t => add('t:' + t, t));
  });
  const keys = Object.keys(filterSets).sort((a, b) => label[a].localeCompare(label[b], 'de'));
  if (!keys.length) { $('filter-wrap').classList.add('hidden'); state.filter = ''; return; }
  sel.textContent = '';
  const all = document.createElement('option'); all.value = ''; all.textContent = 'Alle Wörter (' + vocab.length + ')';
  sel.appendChild(all);
  keys.forEach(k => {
    const o = document.createElement('option'); o.value = k; o.textContent = label[k] + ' (' + filterSets[k].size + ')';
    sel.appendChild(o);
  });
  if (state.filter && !filterSets[state.filter]) state.filter = '';
  sel.value = state.filter;
  sel.onchange = () => { state.filter = sel.value; save(false); updateCounts(); };
}

// ---------- Wort des Tages ----------
// Zwei getrennte Klicks: Schritt 0 -> 1 -> 2. Nach Schritt 2 wechselt das Wort beim nächsten Öffnen.
//   Farsi-Modus:   Klick 1 = Umschrift, Klick 2 = Deutsch + Beispielsatz
//   Deutsch-Modus: Klick 1 = Farsi,     Klick 2 = Umschrift + Beispielsatz
function pickWod(exclude) {
  const pool = vocab.filter(v => v.id !== exclude);
  return pool[rnd(0, pool.length - 1)].id;
}
function refreshWod(keep) {
  if (!state.wod || !byId(state.wod) || (!keep && state.wodStep >= 2)) {
    state.wod = pickWod(state.wod);
    state.wodStep = 0;
    state.wodAns = null;
    save(false);
  }
  renderWod();
}
function renderWod() {
  const w = byId(state.wod);
  const fa = state.lang === 'fa';
  const step = state.wodStep || 0;
  $('wod-fa').textContent = fa ? w.fa : w.de;
  $('wod-fa').lang = fa ? 'fa' : 'de';
  $('wod-fa').className = fa ? 'fa' : 'de';
  if (fa) $('wod-fa').appendChild(spk(w.fa, w.tts));

  const fin = $('wod-fin'), de = $('wod-de'), ex = $('wod-ex');
  fin.textContent = T(w.fin);
  de.textContent = fa ? w.de : w.fa;
  de.lang = fa ? 'de' : 'fa';
  de.className = fa ? 'de' : 'fa';
  if (!fa) de.appendChild(spk(w.fa, w.tts));
  const showFinNow = fa ? step >= 1 : step >= 2;
  const showOtherNow = fa ? step >= 2 : step >= 1;
  fin.classList.toggle('hidden', !showFinNow);
  de.classList.toggle('hidden', !showOtherNow);
  ex.textContent = '';
  // Alle Beispielsätze des Worts, immer in gleicher Reihenfolge (nichts Zufälliges beim Neuzeichnen)
  if (step >= 2) fillExamples(ex, w);
  const wsyn = $('wod-syn'), want = $('wod-ant');
  wsyn.classList.toggle('hidden', !(step >= 2 && fillSynonyms(wsyn, w.id)));
  want.classList.toggle('hidden', !(step >= 2 && fillAntonyms(want, w.id)));
  if (step < 2) { wsyn.textContent = ''; want.textContent = ''; }
  $('wod-reveal').classList.toggle('hidden', step < 1);
  // Gewusst / nicht gewusst erst, wenn alles aufgedeckt ist
  const ans = state.wodAns;
  $('wod-actions').classList.toggle('hidden', step < 2);
  $('wod-yes').classList.toggle('sel', ans === true);
  $('wod-no').classList.toggle('sel', ans === false);
  $('wod-status').textContent = step < 2 || ans == null ? '' :
    (ans ? 'Gespeichert: gewusst ✓' : 'Gespeichert: im Stapel „nicht gewusst“');
  const btn = $('wod-btn');
  btn.classList.toggle('hidden', step >= 2);
  if (step === 0) btn.textContent = fa ? 'Umschrift anzeigen' : 'Farsi anzeigen';
  else if (step === 1) btn.textContent = fa ? 'Übersetzung anzeigen' : 'Umschrift und Beispiel anzeigen';
}
// Wort des Tages beantworten: wie in der Session (gewusst = Pause, nicht gewusst = Stapel)
function answerWod(known) {
  const id = state.wod;
  if (!byId(id)) return;
  if (known) state.items[id] = { pile: false, next: state.session + rnd(GAP_MIN, GAP_MAX) };
  else state.items[id] = { pile: true, next: state.session };
  state.wodAns = known;
  save();
  updateCounts();
  updateBackupUI();
  renderWod();
}
function stepWod() {
  if (state.wodStep >= 2) return;
  state.wodStep = (state.wodStep || 0) + 1;
  save(false);
  renderWod();
}

// ---------- Auswahl der Karten ----------
// Regulär fällig: nie gesehen oder Pause vorbei. Wörter im Stapel „nicht gewusst“ gehören nicht dazu,
// sie werden nur über den Kasten „nicht gewusst“ geübt.
function isDue(id) {
  const it = state.items[id];
  if (!it) return true;                        // noch nie gesehen
  if (it.pile) return false;                   // im Stapel: eigene Session
  return it.next <= state.session;             // Pause vorbei
}

// Zufällige Auswahl bei jedem Start einer Session
// Filter (Wortart, Niveau, Thema) gilt für normale Sessions; die „nicht gewusst“-Session nimmt immer alle Stapel-Wörter
function inFilter(id) {
  if (!state.filter) return true;
  const set = filterSets[state.filter];
  return !set || set.has(id);
}
let lastSource = 'due';
let sessNote = '';
function buildSession() {
  const due = vocab.filter(v => isDue(v.id) && inFilter(v.id)).map(v => v.id);
  lastSource = 'due';
  if (due.length) return shuffle(due).slice(0, sessionSize);
  // Nichts mehr fällig: trotzdem weiterlernen. Dann kommen die gewussten Wörter dran,
  // deren Pause am bald endet (kleinstes „next“ zuerst).
  const early = vocab.filter(v => inFilter(v.id) && state.items[v.id] && !state.items[v.id].pile)
    .map(v => ({ id: v.id, next: state.items[v.id].next, r: Math.random() }))
    .sort((a, b) => a.next - b.next || a.r - b.r);
  lastSource = 'early';
  return shuffle(early.slice(0, sessionSize).map(x => x.id));
}

// ---------- Session ----------
let deck = [];       // Reihenfolge der Karten dieser Session
let pos = 0;         // aktuelle Karte
let ans = {};        // id -> true (gewusst) / false (nicht gewusst); fehlt = noch nicht bearbeitet
let mode = 'main';   // 'main' = normale Session, 'pile' = Stapel „nicht gewusst“, 'stem' = Üben eines Wortstamms
let stemCur = '';

function begin(ids, m) {
  deck = ids; ans = {}; pos = 0; mode = m;
  show('s-card'); render();
}
function startSession() {
  const q = buildSession();
  if (!q.length) { alert(state.filter ? 'Für diesen Filter gibt es gerade keine Wörter. Wähle einen anderen Filter oder „Alle Wörter“.' : 'Es gibt gerade keine Wörter zum Lernen. Nicht gewusste Wörter findest du im Kasten „nicht gewusst“.'); return false; }
  state.session += 1;
  save();
  sessNote = q.length < sessionSize ? 'Nur ' + q.length + (q.length === 1 ? ' Karte ' : ' Karten ') + (lastSource === 'due' ? 'fällig' : 'verfügbar') : '';
  begin(q, 'main');
  return true;
}
// Alle Wörter, die sich bis jetzt im Stapel „nicht gewusst“ angesammelt haben (beliebig viele)
function startPileOnly() {
  const q = shuffle(pileIds());
  sessNote = '';
  if (!q.length) { alert('Der Stapel „nicht gewusst“ ist leer.'); return false; }
  begin(q, 'pile');
  return true;
}

const countAns = v => Object.values(ans).filter(x => x === v).length;

function render() {
  cur = byId(deck[pos]);
  updateLive();

  const faSide = state.lang === 'fa';
  const front = $('front');
  front.textContent = faSide ? cur.fa : cur.de;
  front.className = faSide ? 'front' : 'de';
  front.lang = faSide ? 'fa' : 'de';
  if (faSide) front.appendChild(spk(cur.fa, cur.tts));

  // Umschrift nur als Hilfe auf der Farsi-Seite, per Button
  $('fin').textContent = T(cur.fin);
  $('fin').classList.add('hidden');
  $('fin-btn').classList.toggle('hidden', !faSide);

  $('back').classList.add('hidden');
  $('back-fin').classList.add('hidden');
  $('examples').classList.add('hidden');
  $('synonyms').classList.add('hidden');
  $('antonyms').classList.add('hidden');
  $('conj-link').classList.add('hidden');
  $('hint').classList.remove('hidden');
  $('actions').classList.add('hidden');

  // Bereits bearbeitete Karte: gestrichelter Rahmen, Lösung gleich zeigen, gewählte Antwort markieren
  $('card').classList.toggle('done', ans[cur.id] !== undefined);
  $('card').classList.toggle('ok', ans[cur.id] === true);
  $('card').classList.toggle('no', ans[cur.id] === false);
  if (ans[cur.id] !== undefined) flip();
  $('yes').classList.toggle('sel', ans[cur.id] === true);
  $('no').classList.toggle('sel', ans[cur.id] === false);

  // Zurück ab Karte 2, Vor bis zur letzten Karte
  $('prev').style.visibility = pos >= 1 ? 'visible' : 'hidden';
  $('next').style.visibility = pos < deck.length - 1 ? 'visible' : 'hidden';
}

// Kästchen-Leiste: aktuell = dicker Rand, bearbeitet = gestrichelt, offen = dünner Rand
function drawStrip() {
  const strip = $('strip');
  strip.textContent = '';
  strip.classList.toggle('many', deck.length > 30);
  deck.forEach((id, i) => {
    const c = document.createElement('span');
    c.className = 'chip' + (i === pos ? ' cur' : '') +
      (ans[id] === true ? ' done ok' : ans[id] === false ? ' done no' : '');
    strip.appendChild(c);
  });
}

// Zähler: wird bei jedem Klick (Umblättern, Antwort) neu berechnet
function updateLive() {
  const done = Object.keys(ans).length;
  $('bar').style.width = (deck.length ? done / deck.length * 100 : 0) + '%';
  $('pos').textContent = 'Karte ' + (pos + 1) + ' von ' + deck.length + (mode === 'pile' ? ' (nicht gewusst)' : '') + (mode === 'stem' ? ' (Stamm ' + T(stemCur) + ')' : '') + ((mode === 'main' || mode === 'stem') && sessNote ? ' · ' + sessNote : '');
  $('live').textContent = '✓ ' + countAns(true) + '   ✗ ' + countAns(false);
  drawStrip();
}

function showFin() {
  $('fin').classList.remove('hidden');
  $('fin-btn').classList.add('hidden');
}

function flip() {
  if (!$('back').classList.contains('hidden')) return;
  const faSide = state.lang === 'fa';
  const back = $('back');
  back.textContent = faSide ? cur.de : cur.fa;
  back.className = faSide ? 'back' : 'front';
  back.lang = faSide ? 'de' : 'fa';
  if (!faSide) back.appendChild(spk(cur.fa, cur.tts));
  back.classList.remove('hidden');
  // Umschrift steht ab jetzt unter der Lösung, die Hilfe oben wird nicht mehr gebraucht
  $('fin-btn').classList.add('hidden');
  $('fin').classList.add('hidden');
  $('back-fin').textContent = T(cur.fin);
  $('back-fin').classList.remove('hidden');
  // Beispielsätze auf der Rückseite
  const has = fillExamples($('examples'), cur);
  $('examples').classList.toggle('hidden', !has);
  const hasSyn = fillSynonyms($('synonyms'), cur.id);
  $('synonyms').classList.toggle('hidden', !hasSyn);
  const hasAnt = fillAntonyms($('antonyms'), cur.id);
  $('antonyms').classList.toggle('hidden', !hasAnt);
  $('conj-link').classList.toggle('hidden', conjFor(cur.id) < 0);
  $('hint').classList.add('hidden');
  $('actions').classList.remove('hidden');
}

function go(delta) {
  const n = pos + delta;
  if (n < 0 || n >= deck.length) return;
  pos = n; render();
}

// „Nicht gewusst“ wird in dieser Session nicht wiederholt, das Wort landet im Stapel.
function answer(known) {
  const id = deck[pos];
  ans[id] = known;
  if (known) state.items[id] = { pile: false, next: state.session + rnd(GAP_MIN, GAP_MAX) };
  else state.items[id] = { pile: true, next: state.session };
  save();
  updateCounts();
  // weiter zur nächsten noch nicht bearbeiteten Karte; keine mehr offen = Ende
  let nxt = -1;
  for (let k = 1; k <= deck.length; k++) {
    const i = (pos + k) % deck.length;
    if (ans[deck[i]] === undefined) { nxt = i; break; }
  }
  if (nxt < 0) return finish();
  pos = nxt; render();
}

function finish() {
  $('res-ok').textContent = countAns(true);
  $('res-no').textContent = countAns(false);
  $('res-pile').textContent = pileIds().length;
  updateCounts();
  show('s-end');
}

function toHome() {
  show('s-home');
  refreshWod();
  updateCounts();
  updateBackupUI();
}

function updateCounts() {
  const pile = pileIds().length;
  const known = vocab.filter(v => state.items[v.id] && !state.items[v.id].pile).length;
  $('cnt-known').textContent = known + ' von ' + vocab.length;
  $('cnt-pile').textContent = pile;
  $('pile-box').disabled = pile === 0;
}

// ---------- Sichern / Wiederherstellen ----------
// Teilen über das iOS-Share-Sheet (Web Share API); sonst normaler Download.
async function shareOrDownload(name, text) {
  let file = null;
  try { file = new File([text], name, { type: 'application/json' }); } catch (e) {}
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Farsi-Voc Lernstand' });
      return true;
    } catch (e) {
      if (e && e.name === 'AbortError') return false; // vom Nutzer abgebrochen
      // anderer Fehler: weiter mit Download
    }
  }
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}

function stamp() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

async function exportState() {
  const ok = await shareOrDownload('farsi-voc-stand-' + stamp() + '.json', JSON.stringify(state, null, 2));
  if (!ok) return;
  state.lastBackup = state.changed || Date.now();
  save(false);
  updateBackupUI(true);
}

function updateBackupUI(justNow) {
  const btn = $('export'), note = $('backup-note');
  const backed = state.lastBackup && state.lastBackup >= (state.changed || 0);
  btn.textContent = backed ? 'Gesichert ✓' : 'Sichern';
  btn.classList.toggle('done', !!backed);
  if (state.lastBackup) {
    const d = new Date(state.lastBackup);
    note.textContent = 'Zuletzt gesichert: ' + d.toLocaleDateString('de-DE') + ' ' +
      d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) +
      (backed ? '. Seitdem nichts geändert.' : '. Seitdem hast du gelernt, bitte neu sichern.');
  } else {
    note.textContent = 'Der Lernstand wird nur in diesem Browser gespeichert. Sichere ihn regelmäßig.';
  }
}

function importState(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const data = JSON.parse(r.result);
      if (!data || typeof data.items !== 'object') throw new Error('kein Lernstand');
      if (data.dataVersion !== DATA_VERSION) {
        alert('Diese Datei stammt aus der alten Vokabelliste. Die Wortnummern passen nicht mehr, deshalb kann sie nicht geladen werden.');
        return;
      }
      state = Object.assign(state, data);
      migrateMerged();
      state.lastBackup = state.changed || Date.now(); // frisch geladen = entspricht der Sicherung
      save(false);
      updateCounts(); refreshWod(true); updateBackupUI();
      alert('Lernstand wiederhergestellt.');
    } catch (e) { alert('Diese Datei gehört nicht zu Farsi-Voc.'); }
  };
  r.readAsText(file);
}

// ---------- Hinweis auf alten Lernstand ----------
let oldBackedUp = false;
function oldStateRaw() { try { return localStorage.getItem(OLD_KEY); } catch (e) { return null; } }
function needsNotice() {
  try { return !!localStorage.getItem(OLD_KEY) && !localStorage.getItem(KEY); } catch (e) { return false; }
}
async function backupOld() {
  const raw = oldStateRaw();
  if (!raw) return;
  const ok = await shareOrDownload('farsi-voc-alter-stand-' + stamp() + '.json', raw);
  if (ok) { oldBackedUp = true; $('notice-backup').textContent = 'Gesichert ✓'; }
}
function leaveNotice() {
  if (!oldBackedUp && !confirm('Der alte Stand ist noch nicht gesichert und wird nicht übernommen. Trotzdem neu beginnen?')) return;
  save(false);   // legt den neuen Datenstand an, der Hinweis erscheint nicht mehr
  toHome();
}

// ---------- Ereignisse ----------
$('start').onclick = startSession;
$('pile-box').onclick = startPileOnly;
$('more-all').onclick = () => { if (!startSession()) toHome(); };
$('done').onclick = toHome;
$('prev').onclick = () => go(-1);
$('next').onclick = () => go(1);
$('abort').onclick = () => { if (confirm('Session abbrechen? Bisherige Antworten bleiben gespeichert.')) toHome(); };
$('wod-btn').onclick = stepWod;
$('wod-yes').onclick = () => answerWod(true);
$('wod-no').onclick = () => answerWod(false);
$('fin-btn').onclick = e => { e.stopPropagation(); showFin(); };
$('card').addEventListener('click', e => { if (!e.target.closest('button')) flip(); });
$('yes').onclick = () => answer(true);
$('no').onclick = () => answer(false);
$('export').onclick = exportState;
$('import').onclick = () => $('import-file').click();
$('import-file').onchange = e => { if (e.target.files[0]) importState(e.target.files[0]); e.target.value = ''; };
$('notice-backup').onclick = backupOld;
$('notice-go').onclick = leaveNotice;
function syncToggles() {
  $('lang').dataset.state = state.lang === 'fa' ? '0' : '1';
  $('lang').setAttribute('aria-checked', state.lang === 'de' ? 'true' : 'false');
  $('tr').dataset.state = state.tr === 'bh' ? '1' : '0';
  $('tr').setAttribute('aria-checked', state.tr === 'bh' ? 'true' : 'false');
}
// Ansicht neu zeichnen, ohne den Stand der Karte (aufgedeckt oder nicht) zu verlieren
function redraw() {
  renderWod();
  if ($('s-conj').classList.contains('on')) { conjOptions(); renderConj(); }
  if ($('s-stems').classList.contains('on')) renderStems();
  if ($('s-stem').classList.contains('on')) openStem(stemCur);
  if ($('s-card').classList.contains('on')) {
    const flipped = !$('back').classList.contains('hidden');
    render();
    if (flipped) flip();
  }
}
$('lang').onclick = () => { state.lang = state.lang === 'fa' ? 'de' : 'fa'; save(false); syncToggles(); redraw(); };
$('tr').onclick = () => { state.tr = state.tr === 'bh' ? 'fin' : 'bh'; save(false); syncToggles(); redraw(); };

// ---------- Sitzungsgröße (5 · 10 · 15 · 20) ----------
function loadSettings() {
  try {
    const st = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    if (SIZES.includes(st.size)) sessionSize = st.size;
  } catch (e) {}
}
function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ size: sessionSize })); } catch (e) {}
}
function updateSizeUI() {
  document.querySelectorAll('#sizes button').forEach(b => {
    const on = Number(b.dataset.n) === sessionSize;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  $('start').textContent = 'Session starten (' + sessionSize + ' Karten)';
}
document.querySelectorAll('#sizes button').forEach(b => b.onclick = () => {
  sessionSize = Number(b.dataset.n); saveSettings(); updateSizeUI();
});
loadSettings(); updateSizeUI();

// ---------- Vorlesen (🔊, Web Speech API, fa-IR) ----------
let toastTimer = null;
function showToast(msg) {
  const t = $('toast');
  t.onclick = () => t.classList.add('hidden');   // Tipp schließt den Hinweis
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), msg.length > 160 ? 16000 : 8000);
}
const VOICE_OK_KEY = 'farsi-voc-stimme-ok';   // merkt sich, dass das Vorlesen schon einmal geklappt hat
// Anleitung zum Stimmen-Download, je nach Gerät
function voiceHint() {
  const ua = navigator.userAgent || '';
  if (isIOS()) return 'Keine persische Stimme gefunden. iPhone: Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → Persisch laden.';
  if (/Android/i.test(ua)) return 'Keine persische Stimme gefunden. Android: Einstellungen → System → Sprachen & Eingabe → Sprachausgabe (Text-in-Sprache) → Google Text-in-Sprache → Zahnrad ⚙ → Sprachdaten installieren → Persisch. Die Menünamen sind je nach Hersteller etwas anders (Samsung: Allgemeine Verwaltung → Sprache → Text-in-Sprache). Wird Persisch dort nicht angeboten, gibt es auf diesem Gerät keine persische Stimme.';
  return 'Keine persische Stimme gefunden. Installiere in den Systemeinstellungen eine persische Sprachausgabe (Text-in-Sprache).';
}
function voiceOk() { try { return localStorage.getItem(VOICE_OK_KEY) === '1'; } catch (e) { return false; } }
function setVoiceOk(v) { try { if (v) localStorage.setItem(VOICE_OK_KEY, '1'); else localStorage.removeItem(VOICE_OK_KEY); } catch (e) {} }
function persianVoice() {
  try { return speechSynthesis.getVoices().find(v => /^fa\b|^fa[-_]/i.test(v.lang)) || null; } catch (e) { return null; }
}
function isIOS() {
  const ua = navigator.userAgent || '';
  return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
}
function speak(text, plain, retry) {
  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    showToast('Vorlesen wird auf diesem Gerät nicht unterstützt.');
    return;
  }
  const clean = String(text).replace(/\s*[\/=]\s*/g, '، ').replace(/[()]/g, '').trim();
  if (!clean) return;
  // Läuft noch etwas, erst abbrechen und kurz warten (sonst verschluckt mancher Browser die neue Ausgabe)
  let busy = false;
  try { busy = speechSynthesis.speaking || speechSynthesis.pending; if (busy) speechSynthesis.cancel(); } catch (e) {}
  if (busy && !retry) { setTimeout(() => speak(text, plain, 'wait'), 120); return; }
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = 'fa-IR';
  u.rate = 0.8;
  const v = persianVoice();
  if (v) { u.voice = v; setVoiceOk(true); }
  // Auf Android und am PC ist die Stimmenliste verlässlich: geladen, aber ohne persische Stimme = es gibt keine.
  // Auf dem iPhone ist sie das nicht (installierte Stimmen fehlen dort oft in der Liste), dort zählt nur,
  // ob das Vorlesen wirklich läuft.
  const noPersian = !isIOS() && !v && speechSynthesis.getVoices().length > 0;
  if (noPersian && !voiceOk()) showToast(voiceHint());
  let started = false;
  const markStarted = () => {
    if (started) return;
    started = true;
    if (!noPersian) { setVoiceOk(true); $('toast').classList.add('hidden'); }
  };
  u.onstart = markStarted; u.onboundary = markStarted; u.onend = markStarted;
  u.onerror = ev => {
    const err = ev && ev.error;
    if (err === 'interrupted' || err === 'canceled') return;   // vom nächsten Tipp unterbrochen
    if (!started) { setVoiceOk(false); showToast(voiceHint()); }
  };
  try { speechSynthesis.speak(u); } catch (e) { showToast('Vorlesen ist gerade nicht möglich.'); return; }
  // Bleibt es stumm (manche Stimmen können Vokalzeichen nicht lesen), einmal mit dem Text ohne Vokalzeichen versuchen
  const cleanPlain = plain ? String(plain).replace(/\s*[\/=]\s*/g, '، ').replace(/[()]/g, '').trim() : '';
  if (cleanPlain && cleanPlain !== clean && retry !== 'plain') {
    setTimeout(() => {
      let running = false;
      try { running = speechSynthesis.speaking; } catch (e) {}
      if (!started && !running) speak(plain, null, 'plain');
    }, 2500);
  }
  // Sicherheitsnetz: läuft die Ausgabe, ist alles in Ordnung, auch wenn kein Ereignis ankommt
  [200, 800, 2000].forEach(t => setTimeout(() => { try { if (speechSynthesis.speaking) markStarted(); } catch (e) {} }, t));
  // Kommt nach ein paar Sekunden gar nichts, sagen, woran es liegen kann (auch wenn es früher einmal ging)
  if (retry !== 'plain') setTimeout(() => {
    let running = false;
    try { running = speechSynthesis.speaking; } catch (e) {}
    if (!started && !running) showToast(isIOS()
      ? 'Keine Ausgabe. iPhone: Stumm-Schalter an der Seite aus, Lautstärke hoch und unter Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → Persisch eine Stimme laden. Danach die App neu öffnen.'
      : 'Keine Ausgabe. Lautstärke prüfen und eine persische Sprachausgabe installieren.');
  }, 5000);
  if (!v && !noPersian && !voiceOk()) {
    setTimeout(() => { if (!started && !voiceOk()) showToast(voiceHint()); }, 3500);
  }
}
if ('speechSynthesis' in window) {
  try {
    speechSynthesis.getVoices();
    speechSynthesis.onvoiceschanged = () => { if (persianVoice()) setVoiceOk(true); };
  } catch (e) {}
}

// Diagnose: Adresse mit ?voices=1 öffnen, dann nennt die App alle Stimmen, die der Browser meldet
if (/[?&]voices=1/.test(location.search)) {
  setTimeout(() => {
    let list = [];
    try { list = speechSynthesis.getVoices().map(v => v.name + ' (' + v.lang + ')'); } catch (e) {}
    showToast('Stimmen (' + list.length + '): ' + (list.join(', ') || 'keine gemeldet'));
  }, 2500);
}

// ---------- Hell / Dunkel ----------
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  const m = document.querySelector('meta[name=theme-color]');
  if (m) m.content = t === 'dark' ? '#14181a' : '#1f6b4f';
  $('theme').setAttribute('aria-checked', t === 'dark' ? 'true' : 'false');
}
$('theme').onclick = () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(t);
  try { localStorage.setItem('farsi-voc-theme', t); } catch (e) {}
};
applyTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

// ---------- Konjugieren ----------
let verbBase = new Map();   // Infinitiv (Farsi) -> Grundverb aus data/verben.json
let conjItems = [];         // alle konjugierbaren Wörter der App
let conjFrom = 's-home';
const conjSel = { idx: -1, tense: 'prs', neg: false, reg: 'schrift' };
const PERSONS = [['ich', 'من', 'man'], ['du', 'تو', 'to'], ['er / sie / es', 'او', 'u'], ['wir', 'ما', 'mā'], ['ihr', 'شما', 'shomā'], ['sie', 'آنها', 'ānhā']];
const normFa = s => (s || '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\s+/g, ' ').trim();

// Aus den Vokabeln alle Verben heraussuchen: Grundverb oder Nominalteil + Grundverb (z. B. kār kardan)
function buildConjItems(list) {
  const bases = list.slice().sort((a, b) => b.fin.length - a.fin.length);
  bases.forEach(b => verbBase.set(b.k, b));
  const seen = new Set();
  conjItems = [];
  vocab.forEach(w => {
    if (!w.fa || !w.fin) return;
    const fas = w.fa.split(' / '), fins = w.fin.split(' / '), ttss = (w.tts || '').split(' / ');
    if (fas.length !== fins.length) return;
    fas.forEach((fa0, i) => {
      const fa = normFa(fa0), fin = fins[i].trim();
      for (const b of bases) {
        if (!fin.endsWith(b.fin) || !fa.endsWith(b.fa)) continue;
        const before = fin.slice(0, fin.length - b.fin.length);
        if (before && !/[ -]$/.test(before)) continue;
        const nomFin = before.replace(/[ -]+$/, '');
        const nomFa = fa.slice(0, fa.length - b.fa.length).trim();
        if (!!nomFin !== !!nomFa) continue;
        const key = fa + '|' + fin;
        if (seen.has(key)) break;
        seen.add(key);
        let nom = null;
        if (nomFa) {
          let tts = nomFa;
          const tt = normFa(ttss[i] || '');
          const tb = tt.split(' ');
          if (tb.length === fa.split(' ').length && fa.split(' ').length > 1) tts = tb.slice(0, -1).join(' ');
          nom = { fa: nomFa, fin: nomFin, tts };
        }
        conjItems.push({ id: w.id, fa, fin, de: w.de, base: b, nom, tts: ttss[i] || '' });
        break;
      }
    });
  });
  conjItems.sort((a, b) => a.fin.localeCompare(b.fin));
}
const conjFor = id => {
  let i = conjItems.findIndex(c => c.id === id);
  if (i >= 0) return i;
  const w = byId(id);
  if (!w || !w.fa) return -1;
  const alts = w.fa.split(' / ').map(normFa);
  return conjItems.findIndex(c => alts.includes(c.fa));
};

function conjOptions() {
  const q = normQ($('conj-q').value || '');
  const sel = $('conj-verb');
  const keep = conjSel.idx;
  sel.textContent = '';
  conjItems.forEach((c, i) => {
    if (!c._hay) c._hay = normMap(c.fin + ' ; ' + c.de + ' ; ' + c.fa).cp;
    if (q.cp && !c._hay.includes(q.cp) && i !== keep) return;
    const o = document.createElement('option');
    o.value = i;
    o.textContent = T(c.fin) + ' – ' + c.de;
    sel.appendChild(o);
  });
  if (keep >= 0 && sel.querySelector('option[value="' + keep + '"]')) sel.value = String(keep);
  else if (sel.options.length) { sel.selectedIndex = 0; conjSel.idx = +sel.value; }
}

function conjTenseOptions() {
  const c = conjItems[conjSel.idx];
  const sel = $('conj-tense');
  sel.textContent = '';
  if (!c) return;
  const list = Konj.tensesFor(c.base, c.nom);
  list.forEach(t => {
    const o = document.createElement('option');
    o.value = t.k; o.textContent = t.name;
    sel.appendChild(o);
  });
  if (!list.some(t => t.k === conjSel.tense)) conjSel.tense = list[0].k;
  sel.value = conjSel.tense;
}

function renderConj() {
  const c = conjItems[conjSel.idx];
  const head = $('conj-head'), table = $('conj-table');
  head.textContent = ''; table.textContent = '';
  if (!c) { $('conj-how').textContent = ''; $('conj-note').textContent = ''; $('conj-hints').textContent = ''; $('conj-homo').classList.add('hidden'); return; }
  const b = c.base;
  const fa = document.createElement('div');
  fa.className = 'fa'; fa.lang = 'fa'; fa.textContent = c.fa;
  fa.appendChild(spk(c.fa, c.tts));
  const de = document.createElement('div');
  de.className = 'cde'; de.textContent = T(c.fin) + ' – ' + c.de;
  const st = document.createElement('div');
  st.className = 'cstem';
  st.textContent = 'Präteritalstamm: ' + T(b.pst.fin) + ' · Präsensstamm: ' + T(b.prs.fin) + ' · Partizip: ' + T(b.pst.fin + 'e');
  head.append(fa, de, st);

  const tn = Konj.TENSES.find(t => t.k === conjSel.tense);
  const lab = Konj.label(b, conjSel.tense);
  const how = $('conj-how');
  how.textContent = tn ? 'Bildung: ' + tn.how + '\nVerwendung: ' + tn.use : '';
  if (lab) { const pl = document.createElement('span'); pl.className = 'pill'; pl.textContent = lab; how.appendChild(pl); }
  const rows = Konj.forms(b, conjSel.tense, conjSel.neg, c.nom);
  const ex = Konj.extras(b, conjSel.tense, conjSel.neg, c.nom);
  const exA = ex.filter(x => x.reg === 'alltag'), exS = ex.filter(x => x.reg !== 'alltag');
  // Schrift/Alltag nur anbieten, wenn es zu dieser Zeitform gesprochene Formen gibt
  const hasA = true;   // Die Kacheln stehen immer da, auch wenn beide Fassungen gleich sind
  const reg = hasA && conjSel.reg === 'alltag' ? 'alltag' : 'schrift';
  const regBox = $('conj-reg');
  regBox.classList.toggle('hidden', !hasA);
  if (hasA) {
    regBox.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.reg === reg));
    const first = (rows && (rows.find(Boolean))) || exS[0];
    $('reg-s-fa').textContent = first ? first.fa : '–'; $('reg-s-fin').textContent = first ? T(first.fin) : '';
    const firstA = exA[0] || first;
    $('reg-a-fa').textContent = firstA ? firstA.fa : '–'; $('reg-a-fin').textContent = firstA ? T(firstA.fin) : '';
  }
  table.className = 'conj-table' + (hasA ? ' framed' + (reg === 'alltag' ? ' alltag' : '') : '');
  if (hasA) {
    const bar = document.createElement('div');
    bar.className = 'conj-regbar';
    bar.textContent = (reg === 'alltag' ? 'Alltagssprache' : 'Schriftsprache') + (tn ? ' · ' + tn.name : '');
    table.appendChild(bar);
  }
  const sameAsSchrift = reg === 'alltag' && !exA.length;
  if (reg === 'alltag' && exA.length) {
    exA.forEach(x => table.appendChild(extraRow(x)));
  } else {
    if (sameAsSchrift && rows) {
      const nt = document.createElement('div');
      nt.className = 'conj-same';
      nt.textContent = (conjSel.tense === 'fut' || conjSel.tense === 'fut2' || conjSel.tense === 'pa_fut')
        ? 'Hier stehen die Schriftformen (siehe Hinweis unten).'
        : 'Für diese Zeitform ist keine eigene Alltagsform hinterlegt: Die Formen gelten auch im Gespräch. Gesprochen enden die Pluralformen oft auf -in und -an statt -id und -and.';
      table.appendChild(nt);
    }
    if (rows) rows.forEach((f, i) => {
      if (!f) return;
      table.appendChild(conjRow(PERSONS[i][0], T(PERSONS[i][2]), f));
    });
    else {
      const n = document.createElement('div');
      n.className = 'conj-none';
      n.textContent = 'Diese Zeitform gibt es für dieses Verb' + (conjSel.neg ? ' verneint' : '') + ' nicht.';
      table.appendChild(n);
    }
    if (!sameAsSchrift) exS.forEach(x => table.appendChild(extraRow(x)));
  }

  // Hinweise zur Zeitform und zum Verb
  const hs = $('conj-hints');
  hs.textContent = '';
  Konj.hints(b, conjSel.tense, conjSel.neg, c.nom, reg).forEach(t => {
    const d = document.createElement('div');
    d.className = 'chint';
    fillMarked(d, t);
    hs.appendChild(d);
  });

  // Gleich geschriebene Formen
  const homo = Konj.homographs(b, conjSel.tense, conjSel.neg);
  const det = $('conj-homo'), list = $('conj-homo-list');
  list.textContent = '';
  det.classList.toggle('hidden', !homo.length);
  det.open = false;
  if (homo.length) {
    $('conj-homo-sum').textContent = 'Gleich geschriebene Formen (' + homo.length + ')';
    homo.forEach(t => { const d = document.createElement('div'); d.className = 'hl'; fillMarked(d, t); list.appendChild(d); });
  }

  $('conj-note').textContent = c.nom
    ? 'Komplexverb: Der Nominalteil (' + T(c.nom.fin) + ') bleibt unverändert, nur das Verb wird konjugiert. Die Vorsilben mi- und na- stehen immer am Verbteil.'
    : '';
}

// Zusatzzeile (Kurzform, gesprochene Form): mit Person und persischem Pronomen
function extraRow(x) {
  if (x.p == null) return conjRow(x.label, '', x);
  const pre = x.reg === 'schrift' ? 'kurz ' : '';
  return conjRow(pre + PERSONS[x.p][0], T(PERSONS[x.p][2]), x);
}
// Eine Zeile der Tabelle: Person links, Form rechts
function conjRow(pers, persFin, f) {
  const row = document.createElement('div');
  row.className = 'crow';
  const p = document.createElement('div');
  p.className = 'cp';
  p.textContent = pers;
  if (persFin) { const pf = document.createElement('span'); pf.className = 'cpf'; pf.textContent = persFin; p.appendChild(pf); }
  const cell = document.createElement('div');
  cell.className = 'cf';
  const ffa = document.createElement('div');
  ffa.className = 'cfa'; ffa.lang = 'fa'; ffa.textContent = f.fa;
  ffa.appendChild(spk(f.fa, f.tts));
  const ffin = document.createElement('div');
  ffin.className = 'cfin'; ffin.textContent = T(f.fin);
  cell.append(ffa, ffin);
  row.append(p, cell);
  return row;
}
// Text mit [[Umschrift]]: die Umschrift kursiv und passend zum Schalter (nur textContent, kein HTML)
function fillMarked(el, text) {
  text.split(/\[\[(.*?)\]\]/).forEach((part, i) => {
    if (i % 2) { const it = document.createElement('i'); it.textContent = T(part); el.appendChild(it); }
    else el.appendChild(document.createTextNode(part));
  });
}

// ---------- Wörter suchen ----------
// Nachsichtige Suche (Wörter suchen und Verb suchen): ohne Groß-/Kleinschreibung, Akzente und Vokalzeichen,
// Umschrift-Varianten (š x q č ž w), o/u, e/i, doppelte Buchstaben und Leerzeichen/Bindestriche egal.
const LAT = { 'š': 'sh', 'ž': 'zh', 'č': 'ch', 'ġ': 'gh', 'ǧ': 'j', 'x': 'kh', 'q': 'gh', 'w': 'v', 'ß': 'ss', 'o': 'u', 'e': 'i', 'y': 'i' };
const FAF = { 'آ': 'ا', 'أ': 'ا', 'إ': 'ا', 'ٱ': 'ا', 'ي': 'ی', 'ى': 'ی', 'ئ': 'ی', 'ك': 'ک', 'ة': 'ه', 'ؤ': 'و', 'ث': 'س', 'ص': 'س', 'ذ': 'ز', 'ض': 'ز', 'ظ': 'ز', 'ط': 'ت', 'ح': 'ه', 'غ': 'ق' };
// Liefert den gefalteten Text ohne Leerzeichen (cp) und für jedes Zeichen die Position im Original (map),
// dazu sp = gleicher Text, aber mit Leerzeichen/Trennern, für Wortanfang und ganze Wörter.
function normMap(s) {
  let sp = '';
  const spMap = [];
  const src = s || '';
  const emit = (c, i) => { if (c === 'ا' && /(^| )خو$/.test(sp)) { sp = sp.slice(0, -1); spMap.pop(); }   // خواستن ~ خاستن
    if (c !== ' ' && c === sp[sp.length - 1] && /[a-z\u0600-\u06FF]/.test(c)) return; sp += c; spMap.push(i); };
  const wordEnd = () => { if (/[aiu]h$/.test(sp)) { sp = sp.slice(0, -1); spMap.pop(); } };   // khāneh → khāne
  for (let i = 0; i < src.length; i++) {
    let ch = src[i];
    if (/[\u064B-\u065F\u0670\u0640\u0300-\u036F]/.test(ch)) continue;      // Vokalzeichen, Tatweel, Akzente
    if (/[;,\/،؛]/.test(ch)) { wordEnd(); emit(';', i); continue; }
    if (/[-\u2010\u2011\u200C\u200B\s.:!?؟«»()"'’“”„…]/.test(ch)) { wordEnd(); if (sp && sp[sp.length - 1] !== ' ') emit(' ', i); continue; }
    ch = ch.toLowerCase();
    if (FAF[ch]) ch = FAF[ch];
    let d = ch.normalize('NFD').replace(/[\u0300-\u036F]/g, '');
    for (const c of d) {
      const r = LAT[c] || c;
      for (const x of r) emit(x, i);
    }
  }
  wordEnd();
  const out = { sp, spMap, cp: '', cpMap: [] };
  for (let k = 0; k < sp.length; k++) if (sp[k] !== ' ' && sp[k] !== ';') { out.cp += sp[k]; out.cpMap.push(spMap[Math.min(k, spMap.length - 1)]); }
  return out;
}
const normQ = s => { const m = normMap(s); return { sp: m.sp.replace(/\s+/g, ' ').trim(), cp: m.cp }; };
let searchIdx = null;
function searchIndex() {
  if (searchIdx) return searchIdx;
  const verbIds = new Set(conjItems.map(c => c.id));
  searchIdx = vocab.map(w => {
    const cats = ((extra[w.id] && extra[w.id].t) || []);
    const bsp = Array.isArray(w.bsp) ? w.bsp : [];
    return {
      w, cats, verb: verbIds.has(w.id),
      main: [w.de, w.fa, w.fin].map(p => normMap(p)),
      ex: bsp.map(s => [s.fa, s.fin, s.de].map(p => normMap(p)))
    };
  });
  return searchIdx;
}
const searchSt = { shown: 0, results: [], pile: false, verb: false };
function hlText(el, text, q) {
  const t = text || '';
  if (!q || !q.cp) { el.appendChild(document.createTextNode(t)); return; }
  const { cp, cpMap } = normMap(t);
  let pos = 0, i = cp.indexOf(q.cp);
  if (i < 0) { el.appendChild(document.createTextNode(t)); return; }
  while (i >= 0) {
    const s = cpMap[i], e = cpMap[i + q.cp.length - 1] + 1;
    if (s >= pos) {
      if (s > pos) el.appendChild(document.createTextNode(t.slice(pos, s)));
      const m = document.createElement('mark'); m.textContent = t.slice(s, e); el.appendChild(m);
      pos = e;
    }
    i = cp.indexOf(q.cp, i + q.cp.length);
  }
  if (pos < t.length) el.appendChild(document.createTextNode(t.slice(pos)));
}
// Rang: 0 = ganzes Wort, 1 = Wortanfang, 2 = Teil im Wort, 3 = nur in Beispielsätzen, -1 = kein Treffer
function fieldRank(m, q) {
  const segs = m.sp.split(';').map(x => x.trim());
  if (segs.some(x => x === q.sp || x.replace(/ /g, '') === q.cp)) return 0;
  if (segs.some(x => x.split(' ').some(wd => wd.startsWith(q.cp)) || x.replace(/ /g, '').startsWith(q.cp) || (' ' + x).includes(' ' + q.sp))) return 1;
  if (m.cp.includes(q.cp)) return 2;
  return -1;
}
function searchRank(e, q) {
  let best = -1;
  e.main.forEach(m => { const r = m.cp ? fieldRank(m, q) : -1; if (r >= 0 && (best < 0 || r < best)) best = r; });
  if (best >= 0) return { rank: best };
  for (let j = 0; j < e.ex.length; j++) if (e.ex[j].some(m => m.cp.includes(q.cp))) return { rank: 3, ex: j };
  return { rank: -1 };
}
function searchCatOptions() {
  const sel = $('search-cat');
  const keep = sel.value;
  const set = {};
  Object.keys(extra).forEach(k => { if (vocabMap.has(+k)) (extra[k].t || []).forEach(t => { set[t] = (set[t] || 0) + 1; }); });
  sel.textContent = '';
  const all = document.createElement('option'); all.value = ''; all.textContent = 'Alle Kategorien'; sel.appendChild(all);
  Object.keys(set).sort((x, y) => x.localeCompare(y, 'de')).forEach(t => {
    const o = document.createElement('option'); o.value = t; o.textContent = t + ' (' + set[t] + ')'; sel.appendChild(o);
  });
  if (keep && set[keep]) sel.value = keep;
}
function runSearch() {
  const q = normQ($('search-q').value);
  const cat = $('search-cat').value;
  const res = [];
  searchIndex().forEach(e => {
    if (cat && !e.cats.includes(cat)) return;
    if (searchSt.pile && !isPile(e.w.id)) return;
    if (searchSt.verb && !e.verb) return;
    if (!q.cp) { res.push({ e, rank: 0 }); return; }
    const r = searchRank(e, q);
    if (r.rank >= 0) res.push({ e, rank: r.rank, ex: r.ex });
  });
  res.sort((a, b) => a.rank - b.rank || (a.e.w.de || '').localeCompare(b.e.w.de || '', 'de'));
  searchSt.results = res;
  searchSt.shown = 0;
  $('search-list').textContent = '';
  const none = !q.cp && !cat && !searchSt.pile && !searchSt.verb;
  const cnt = $('search-count');
  if (none) { cnt.textContent = 'Gib ein deutsches Wort, Farsi oder die Umschrift ein. Gesucht wird auch in den Beispielsätzen.'; $('search-more').classList.add('hidden'); return; }
  const nWord = res.filter(r => r.rank < 3).length, nEx = res.length - nWord;
  cnt.textContent = res.length ? (res.length + (res.length === 1 ? ' Treffer' : ' Treffer') + (nEx && nWord ? ' (' + nEx + ' nur in Beispielsätzen)' : '')) : 'Keine Treffer. Probiere eine kürzere Schreibweise.';
  renderSearchMore();
}
function renderSearchMore() {
  const list = $('search-list'), q = normQ($('search-q').value);
  const next = searchSt.results.slice(searchSt.shown, searchSt.shown + 40);
  next.forEach((r, i) => {
    const idx = searchSt.shown + i;
    if (r.rank === 3 && (idx === 0 || searchSt.results[idx - 1].rank < 3)) {
      const g = document.createElement('div'); g.className = 'sgroup'; g.textContent = 'Treffer in Beispielsätzen'; list.appendChild(g);
    }
    list.appendChild(searchHit(r, q));
  });
  searchSt.shown += next.length;
  $('search-more').classList.toggle('hidden', searchSt.shown >= searchSt.results.length);
}
function searchHit(r, q) {
  const w = r.e.w;
  const box = document.createElement('div'); box.className = 'shit';
  const l1 = document.createElement('div'); l1.className = 'l1';
  const left = document.createElement('div');
  const de = document.createElement('div'); de.className = 'sde0'; hlText(de, w.de, q);
  const fin = document.createElement('div'); fin.className = 'sfin0';
  if (state.tr === 'bh') fin.textContent = T(w.fin); else hlText(fin, w.fin, q);
  left.append(de, fin);
  const right = document.createElement('div'); right.style.textAlign = 'right';
  const fa = document.createElement('div'); fa.className = 'sfa0'; fa.lang = 'fa'; hlText(fa, w.fa, q);
  fa.appendChild(spk(w.fa, w.tts));
  right.appendChild(fa);
  l1.append(left, right);
  box.appendChild(l1);
  if (r.rank === 3 && r.ex != null) {
    const s = w.bsp[r.ex];
    const ie = document.createElement('div'); ie.className = 'sinex';
    const sfa = document.createElement('div'); sfa.className = 'sfa'; sfa.lang = 'fa'; hlText(sfa, s.fa, q);
    const sfin = document.createElement('div'); sfin.className = 'sfin'; if (state.tr === 'bh') sfin.textContent = T(s.fin); else hlText(sfin, s.fin, q);
    const sde = document.createElement('div'); sde.className = 'sde'; hlText(sde, s.de, q);
    ie.append(sfa, sfin, sde);
    box.appendChild(ie);
  }
  const meta = document.createElement('div'); meta.className = 'smeta';
  r.e.cats.forEach(t => { const c = document.createElement('span'); c.className = 'scat'; c.textContent = t; meta.appendChild(c); });
  const it = state.items[w.id];
  if (it) { const s = document.createElement('span'); s.className = 'sstate ' + (it.pile ? 'n' : 'k'); s.textContent = it.pile ? 'nicht gewusst' : 'gewusst'; meta.appendChild(s); }
  if (meta.childNodes.length) box.appendChild(meta);
  let det = null;
  box.onclick = () => {
    if (det) { det.remove(); det = null; box.classList.remove('open'); return; }
    det = document.createElement('div'); det.className = 'sdetail';
    const ex = document.createElement('div'); fillExamples(ex, w);
    const syn = document.createElement('div'); syn.className = 'synonyms'; const hs = fillSynonyms(syn, w.id);
    const ant = document.createElement('div'); ant.className = 'synonyms'; const ha = fillAntonyms(ant, w.id);
    det.appendChild(ex); if (hs) det.appendChild(syn); if (ha) det.appendChild(ant);
    const ci = conjFor(w.id);
    if (ci >= 0) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small'; b.textContent = 'Konjugieren';
      b.onclick = e => { e.stopPropagation(); openConj(ci); };
      det.appendChild(b);
    }
    det.onclick = e => e.stopPropagation();
    box.appendChild(det); box.classList.add('open');
  };
  return box;
}
function openSearch() {
  searchCatOptions();
  show('s-search');
  runSearch();
  setTimeout(() => { try { $('search-q').focus(); } catch (e) {} }, 50);
}
function setupSearch() {
  $('search-open').onclick = openSearch;
  $('search-back').onclick = () => show('s-home');
  let t = null;
  $('search-q').oninput = () => { clearTimeout(t); t = setTimeout(runSearch, 120); };
  $('search-cat').onchange = runSearch;
  const tog = (id, key) => { $(id).onclick = () => { searchSt[key] = !searchSt[key]; $(id).setAttribute('aria-pressed', String(searchSt[key])); runSearch(); }; };
  tog('search-f-pile', 'pile'); tog('search-f-verb', 'verb');
  $('search-more').onclick = renderSearchMore;
}

// ---------- Wortstämme ----------
// Der Stamm steht als Feld „stamm“ an den Wörtern (data/vocab*.json); Bedeutung und Farsi-Schrift stehen in data/stamm-de.json.
// Nichts davon wird im Lernstand gespeichert, die Liste wird bei jedem Start aus den Daten abgeleitet.
let stammDe = {};
let stemMap = new Map();   // Stamm -> Liste der Wörter
const stemKey = s => (s || '').normalize('NFD').replace(/[\u0300-\u036F]/g, '').toLowerCase();
function buildStems() {
  stemMap = new Map();
  vocab.forEach(w => { if (w.stamm) { if (!stemMap.has(w.stamm)) stemMap.set(w.stamm, []); stemMap.get(w.stamm).push(w); } });
}
function stemSorted() { return [...stemMap.keys()].sort((a, b) => stemKey(a).localeCompare(stemKey(b)) || a.localeCompare(b)); }
function renderStems() {
  const list = $('stems-list'); list.textContent = '';
  const keys = stemSorted();
  $('stems-count').textContent = keys.length + ' Wortstämme';
  keys.forEach(k => {
    const info = stammDe[k] || {};
    const row = document.createElement('button'); row.type = 'button'; row.className = 'stemrow';
    const left = document.createElement('div');
    const s1 = document.createElement('div'); s1.className = 'st1'; s1.textContent = T(k);
    const s2 = document.createElement('div'); s2.className = 'st2'; s2.textContent = info.stammDe || '';
    left.append(s1, s2);
    const right = document.createElement('div'); right.style.textAlign = 'right';
    const s3 = document.createElement('div'); s3.className = 'st3'; s3.lang = 'fa'; s3.textContent = info.fa || '';
    const n = stemMap.get(k).length;
    const s4 = document.createElement('div'); s4.className = 'stn'; s4.textContent = n + (n === 1 ? ' Wort' : ' Wörter');
    right.append(s3, s4);
    row.append(left, right);
    row.onclick = () => { openStem(k); show('s-stem'); };
    list.appendChild(row);
  });
}
function openStem(k) {
  stemCur = k;
  const words = stemMap.get(k) || [];
  const info = stammDe[k] || {};
  const head = $('stem-head'); head.textContent = '';
  if (info.fa) {
    const fa = document.createElement('div'); fa.className = 'sfa'; fa.lang = 'fa'; fa.textContent = info.fa;
    fa.appendChild(spk(info.fa, info.tts));       // liest „tts“, sonst die Schrift
    head.appendChild(fa);
  }
  const fin = document.createElement('div'); fin.className = 'sfin'; fin.textContent = T(k); head.appendChild(fin);
  if (info.stammDe) { const de = document.createElement('div'); de.className = 'sde'; de.textContent = info.stammDe; head.appendChild(de); }
  const n = words.length;
  $('stem-count').textContent = n + (n === 1 ? ' Wort' : ' Wörter') + ' mit diesem Stamm';
  $('stem-practice').textContent = n <= sessionSize ? 'Stamm üben (alle ' + n + ' Wörter)' : 'Stamm üben (' + sessionSize + ' von ' + n + ' Wörtern)';
  const box = $('stem-words'); box.textContent = '';
  const idx = new Map(searchIndex().map(e => [e.w.id, e]));
  words.slice().sort((a, b) => (a.fin || '').localeCompare(b.fin || '')).forEach(w => {
    const e = idx.get(w.id) || { w, cats: [] };
    box.appendChild(searchHit({ e, rank: 0 }, { sp: '', cp: '' }));   // gleiche Zeile wie in „Wörter suchen“: antippen = nachschlagen, ohne Lernlogik
  });
}
function startStemSession() {
  const ids = (stemMap.get(stemCur) || []).map(w => w.id);
  if (!ids.length) return;
  const q = shuffle(ids.slice()).slice(0, sessionSize);
  sessNote = ids.length <= sessionSize ? 'alle ' + ids.length + (ids.length === 1 ? ' Wort' : ' Wörter') + ' dieses Stamms' : sessionSize + ' von ' + ids.length + ' Wörtern';
  begin(q, 'stem');
}
function setupStems() {
  $('stem-open').classList.toggle('hidden', !stemMap.size);
  $('stem-open').onclick = () => { renderStems(); show('s-stems'); };
  $('stems-back').onclick = () => show('s-home');
  $('stem-back').onclick = () => show('s-stems');
  $('stem-practice').onclick = startStemSession;
}

function openConj(idx) {
  conjFrom = $('s-card').classList.contains('on') ? 's-card' : ($('s-search').classList.contains('on') ? 's-search' : ($('s-stem').classList.contains('on') ? 's-stem' : 's-home'));
  $('conj-q').value = '';
  conjSel.idx = idx >= 0 ? idx : (conjSel.idx >= 0 ? conjSel.idx : Math.max(0, conjItems.findIndex(c => c.base.k === 'raftan' && !c.nom)));
  conjOptions();
  conjTenseOptions();
  renderConj();
  show('s-conj');
}
function setupConj() {
  $('conj-open').classList.toggle('hidden', !conjItems.length);
  $('conj-open').onclick = () => openConj(-1);
  $('conj-link').onclick = e => { e.stopPropagation(); openConj(conjFor(cur.id)); };
  $('conj-back').onclick = () => show(conjFrom);
  $('conj-q').oninput = () => { conjSel.idx = -1; conjOptions(); conjTenseOptions(); renderConj(); };
  $('conj-verb').onchange = e => { conjSel.idx = +e.target.value; conjTenseOptions(); renderConj(); };
  $('conj-tense').onchange = e => { conjSel.tense = e.target.value; renderConj(); };
  $('conj-reg').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    conjSel.reg = b.dataset.reg;
    renderConj();
  };
  $('conj-neg').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    conjSel.neg = b.dataset.neg === '1';
    $('conj-neg').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    renderConj();
  };
}

// ---------- Start ----------
function applyUrlParams() {
  // ?wod=1 (vom Widget): Wort des Tages zeigen, nicht weiterschalten. Optional &id=<Wort-ID> vom Widget.
  let p;
  try { p = new URLSearchParams(location.search); } catch (e) { return false; }
  if (p.get('wod') !== '1') return false;
  const id = parseInt(p.get('id'), 10);
  if (id && byId(id) && id !== state.wod) {
    state.wod = id;
    state.wodStep = 0;
    state.wodAns = null;
    save(false);
  }
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
  return true;
}

fetch('data/vocab.json')
  .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(data => {
    vocab = data;
    // Ergänzungsliste (weitere Wörter im gleichen Format) ist optional und ändert vocab.json nicht
    const files = ['data/vocab-ergaenzung.json', 'data/vocab-kurs.json'];
    return Promise.all(files.map(f => fetch(f).then(r => r.ok ? r.json() : []).catch(() => [])));
  })
  .then(lists => {
    const have = new Set(vocab.map(v => v.id));
    lists.forEach(more => (Array.isArray(more) ? more : []).forEach(v => { if (v && !have.has(v.id)) { vocab.push(v); have.add(v.id); } }));
    vocabMap = new Map(vocab.map(v => [v.id, v]));
    // Zusatzdaten sind optional: ohne sie fehlen nur Filter und Synonyme
    return Promise.all([
      fetch('data/extra.json').then(r => r.ok ? r.json() : null).catch(() => null),
      fetch('data/verben.json').then(r => r.ok ? r.json() : []).catch(() => []),
      fetch('data/stamm-de.json').then(r => r.ok ? r.json() : {}).catch(() => ({}))
    ]);
  })
  .then(([ex, verbs, sd]) => {
    extra = (ex && ex.w) || {};
    stammDe = sd || {};
    buildStems();
    if (window.Konj && Array.isArray(verbs) && verbs.length) { try { buildConjItems(verbs); } catch (e) { conjItems = []; } }
    if (window.Konj && Array.isArray(verbs)) Konj.setVerbs(verbs);
    setupConj();
    setupSearch();
    setupStems();
    load();
    setupFilter();
    syncToggles();
    if (needsNotice()) {   // vor allem anderen prüfen, damit nichts den neuen Stand anlegt
      show('s-notice');
      return;
    }
    const fromWidget = applyUrlParams();
    show('s-home');
    refreshWod(fromWidget);
    updateCounts();
    updateBackupUI();
    if (fromWidget) {
      const box = $('wod-box');
      box.classList.add('flash');
      box.scrollIntoView({ block: 'center' });
    }
  })
  .catch(() => alert('Vokabeldatei konnte nicht geladen werden.'));

// Version (steht unten auf der Startseite, damit man den geladenen Stand erkennt)
const BUILD = 'v63';
$('ver').textContent = 'Version ' + BUILD;

// Service Worker: bei einer neuen Version die Seite einmal automatisch neu laden
if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloaded) { reloaded = true; location.reload(); }
  });
  navigator.serviceWorker.register('sw.js').then(reg => { try { reg.update(); } catch (e) {} }).catch(() => {});
}
