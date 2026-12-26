// Farsi-Voc: Konjugation per Regel.
// Aus zwei Stämmen (Präteritalstamm, Präsensstamm) werden alle Zeitformen erzeugt.
// Jede Form besteht aus drei Texten: fa (Schrift), fin (Umschrift), tts (Farsi mit kurzen Vokalzeichen zum Vorlesen).
(function (global) {
  'use strict';
  const ZW = '\u200c', FATHA = '\u064E', KASRA = '\u0650', DAMMA = '\u064F';
  const P = (fa, fin, tts) => ({ fa, fin, tts: tts == null ? fa : tts });

  // Trennzeichen beim Zusammensetzen: '' (zusammen), 'z' (Halbleerzeichen / Bindestrich), ' ' (Leerzeichen)
  function cat(a, b, sep) {
    const f = sep === 'z' ? ZW : sep === ' ' ? ' ' : '';
    const n = sep === 'z' ? '-' : sep === ' ' ? ' ' : '';
    return P(a.fa + f + b.fa, a.fin + n + b.fin, a.tts + f + b.tts);
  }
  const seq = (parts, seps) => parts.reduce((acc, p, i) => i === 0 ? p : cat(acc, p, seps[i - 1]));

  // Personalendungen: [Farsi, Umschrift, Fatha auf dem Stammende?]
  const E_PRS = [['م', 'am', 1], ['ی', 'i', 0], ['د', 'ad', 1], ['یم', 'im', 0], ['ید', 'id', 0], ['ند', 'and', 1]];
  const E_PST = [['م', 'am', 1], ['ی', 'i', 0], ['', '', 0], ['یم', 'im', 0], ['ید', 'id', 0], ['ند', 'and', 1]];

  function attach(stem, e) {
    if (!e[0]) return stem;
    // dādan: vor einer Endung wird der Stamm deh als dah gesprochen (mi-daham, bedahid); am Wortende bleibt deh
    if (/deh$/.test(stem.fin)) stem = P(stem.fa, stem.fin.replace(/deh$/, 'dah'), stem.tts.replace(/دِه$/, 'دَه'));
    return P(stem.fa + e[0], stem.fin + e[1], stem.tts + (e[2] ? FATHA : '') + e[0]);
  }
  // Stamm mit Endungen (Präsensstämme auf Vokal, z. B. gu, bekommen vor der Endung ein y)
  function withEnds(stem, table, vow) {
    return table.map(e => {
      let s = stem;
      if (vow) s = P(stem.fa + 'ی', stem.fin + 'y', stem.tts + 'ی');
      return attach(s, e);
    });
  }

  // Vorsilben mi-, nemi-, na-, be-/bo-. Stämme mit Anfangs-ā bekommen ein y (biyā..., nayā...)
  function pre(kind, st, bo) {
    const a = st.fa.charAt(0) === 'آ';
    if (kind === 'mi') return cat(P('می', 'mi', 'می'), st, 'z');
    if (kind === 'nemi') return cat(P('نمی', 'nemi', 'نِمی'), st, 'z');
    if (kind === 'na') {
      if (a) return P('نیا' + st.fa.slice(1), 'nay' + st.fin, 'نیا' + st.tts.slice(1));
      if (st.fa.slice(0, 2) === 'ای') return P('ن' + st.fa, 'nay' + st.fin, 'نَ' + st.tts);   // istādan: nayistādam
      return P('ن' + st.fa, 'na' + st.fin, 'نَ' + st.tts);
    }
    if (kind === 'be') {
      if (a) return P('بیا' + st.fa.slice(1), 'biy' + st.fin, 'بیا' + st.tts.slice(1));
      return bo ? P('ب' + st.fa, 'bo' + st.fin, 'بُ' + st.tts) : P('ب' + st.fa, 'be' + st.fin, 'بِ' + st.tts);
    }
    return st;
  }

  const KOPULA = [P('هستم', 'hastam', 'هَستَم'), P('هستی', 'hasti', 'هَستی'), P('است', 'ast', 'اَست'), P('هستیم', 'hastim', 'هَستیم'), P('هستید', 'hastid', 'هَستید'), P('هستند', 'hastand', 'هَستَند')];
  const NICHT = [P('نیستم', 'nistam', 'نیستَم'), P('نیستی', 'nisti', 'نیستی'), P('نیست', 'nist', 'نیست'), P('نیستیم', 'nistim', 'نیستیم'), P('نیستید', 'nistid', 'نیستید'), P('نیستند', 'nistand', 'نیستَند')];
  const AUX = [['ام', 'am', 'اَم', 'z'], ['ای', 'i', 'ای', 'z'], ['است', 'ast', 'اَست', ' '], ['ایم', 'im', 'ایم', 'z'], ['اید', 'id', 'اید', 'z'], ['اند', 'and', 'اَند', 'z']];

  const KHAH = P('خواه', 'khāh', 'خواه');
  const DAR = P('دار', 'dār', 'دار');
  const DASHT = P('داشت', 'dāsht', 'داشت');
  const BASH = P('باش', 'bāsh', 'باش');
  const BUD = P('بود', 'bud', 'بود');


  // Komplexverben: Bei diesen Hilfsverben steht im Konjunktiv und Imperativ kein be-.
  // Bei dādan, zadan, gereftan und allen anderen Verben steht be- (javāb bede, harf bezan, tasmim begir).
  const NO_BE = new Set(['kardan', 'shodan', 'dāshtan', 'budan']);
  // Nur Verben mit bar- bekommen nie be- (bargard, bardār). Bei dar- steht im Alltag be- (dar biyāvar).
  // pas dādan folgt dādan (pas bede), bāz- und vā- stehen fast nur mit kardan/shodan (dort gilt deren Regel).
  const PREVERB = new Set(['bar']);
  // Diese Präverben werden an das Verb angehängt geschrieben (درمی‌آورم, درآوردم), die Umschrift bleibt getrennt
  const ATTACH = new Set(['dar', 'bar', 'bāz', 'vā', 'var']);
  // dāshtan: Handlungsverben verhalten sich wie normale Verben (negah dāram, negah dār),
  // Zustandsverben (dust dāshtan, ehtiyāj dāshtan) bilden den Konjunktiv mit dem Partizip und haben keinen Imperativ.
  const DASHT_ACTION = new Set(['negah', 'bar']);
  const actionDasht = (v, nom) => v.k === 'dāshtan' && !!nom && DASHT_ACTION.has(nom.fin);
  const noBe = (v, nom) => !!nom && (NO_BE.has(v.k) || PREVERB.has(nom.fin));
  const joinNom = (nom, f) => ATTACH.has(nom.fin) ? P(nom.fa + f.fa, nom.fin + (nom.fin === 'bar' ? '' : ' ') + f.fin, nom.tts + f.tts) : cat(nom, f, ' ');   // bar- auch in der Umschrift angehängt (bardār), dar- getrennt (dar mi-āvaram)

  // Zeitformen: Schlüssel, Name, Bauformel, Verwendung
  const TENSES = [
    { k: 'prs', name: 'Präsens (Gegenwart)', how: 'mi- + Präsensstamm + Endung', use: 'Gegenwart und Gewohnheiten (ich gehe), auch für die nahe Zukunft (morgen gehe ich). Im Alltag ersetzt es oft das Futur.' },
    { k: 'prog', name: 'Progressiv Präsens (Verlaufsform Gegenwart)', how: 'dār- + Präsens', use: 'Eine Handlung, die gerade jetzt abläuft (ich bin gerade dabei zu gehen).' },
    { k: 'pst', name: 'Präteritum (abgeschlossene Vergangenheit)', how: 'Präteritalstamm + Endung', use: 'Eine abgeschlossene Handlung in der Vergangenheit, zum Erzählen von Ereignissen (ich ging, ich bin gegangen).' },
    { k: 'imperf', name: 'Imperfekt (durative Vergangenheit)', how: 'mi- + Präteritalstamm + Endung', use: 'Gewohnheit oder Wiederholung in der Vergangenheit (ich ging immer), auch für Hintergrund und Beschreibung. Außerdem für irreale Bedingungen: agar mi-dānestam = wenn ich es wüsste.' },
    { k: 'pprog', name: 'Progressiv Imperfekt (Verlaufsform Vergangenheit)', how: 'dāsht- + Imperfekt', use: 'Eine Handlung, die in der Vergangenheit gerade ablief (ich war gerade dabei zu gehen), oft als Hintergrund für ein anderes Ereignis.' },
    { k: 'perf', name: 'Perfekt (vollendete Gegenwart)', how: 'Partizip (Präteritalstamm + e) + Endung', use: 'Vergangenes mit Bezug zur Gegenwart (ich bin gegangen). Wird auch für Berichte aus zweiter Hand und für Vermutungen benutzt, wenn man etwas nicht selbst erlebt hat.' },
    { k: 'plus', name: 'Plusquamperfekt (Vorvergangenheit)', how: 'Partizip + budam …', use: 'Vorvergangenheit: Etwas war schon geschehen, bevor etwas anderes geschah (ich war gegangen).' },
    { k: 'fut', name: 'Futur I (unvollendete Zukunft)', how: 'khāh- + Endung + Präteritalstamm (khāham raft)', use: 'Zukunft, eher formell und geschrieben (ich werde gehen). Gesprochen nimmt man meist das Präsens.' },
    { k: 'fut2', name: 'Futur II (Vorzukunft)', how: 'Partizip + khāham bud', use: 'Etwas wird bis zu einem künftigen Zeitpunkt abgeschlossen sein (bis morgen werde ich gegangen sein). Anders als im Deutschen drückt es keine Vermutung aus. Sehr selten, nur formell und geschrieben. Unter Vorbehalt: bitte die Lehrkraft fragen.' },
    { k: 'subj', name: 'Konjunktiv Präsens (Möglichkeitsform Gegenwart)', how: 'be- + Präsensstamm + Endung', use: 'Nach mikhāham (ich will), bāyad (müssen), shāyad (vielleicht), momken ast (möglich), nach tā/ke (damit) und bei Vorschlägen (berim? = gehen wir?). Ausdruck von Wunsch, Absicht, Notwendigkeit, Möglichkeit.' },
    { k: 'subjperf', name: 'Konjunktiv Perfekt (Möglichkeitsform Vergangenheit)', how: 'Partizip + bāsham …', use: 'Vermutung oder Möglichkeit über Vergangenes, oft nach shāyad (vielleicht ist er gegangen) oder bei Wünschen und Zweifeln über Abgeschlossenes.' },
    { k: 'pa_prs', name: 'Passiv Präsens', how: 'Partizip + mi-shavad (shodan im Präsens)', use: 'Vorgangspassiv: Die Handlung geschieht, wer sie ausführt, bleibt offen (gofte mi-shavad = es wird gesagt). Meist schriftlich, nur 3. Person.' },
    { k: 'pa_pst', name: 'Passiv Präteritum', how: 'Partizip + shod', use: 'Abgeschlossener Vorgang in der Vergangenheit (gofte shod = es wurde gesagt). Nur 3. Person.' },
    { k: 'pa_imperf', name: 'Passiv Imperfekt (durative Vergangenheit)', how: 'Partizip + mi-shod', use: 'Wiederholter oder andauernder Vorgang in der Vergangenheit (gofte mi-shod = es wurde (immer) gesagt). Nur 3. Person.' },
    { k: 'pa_perf', name: 'Passiv Perfekt', how: 'Partizip + shode ast', use: 'Vorgang mit Bezug zur Gegenwart (gofte shode ast = es ist gesagt worden). Nur 3. Person.' },
    { k: 'pa_fut', name: 'Passiv Futur', how: 'Partizip + khāhad shod', use: 'Künftiger Vorgang, formell (gofte khāhad shod = es wird gesagt werden). Nur 3. Person.' },
    { k: 'pa_subj', name: 'Passiv Konjunktiv', how: 'Partizip + shavad', use: 'Nach bāyad, shāyad, momken ast usw. (gofte shavad = dass gesagt wird). Nur 3. Person.' },
    { k: 'impv', name: 'Imperativ (Befehlsform)', how: 'be- + Präsensstamm (du / ihr)', use: 'Befehl, Bitte, Aufforderung an eine Person (du), an mehrere (ihr) oder höflich (Sie). Verneint mit na-.' }
  ];

  // v: Grundverb aus data/verben.json; nom: Nominalteil eines Komplexverbs ({fa,fin,tts}) oder null
  const SH = () => VERBS.find(x => x.k === 'shodan');
  function available(v, tk, nom) {
    if (tk.slice(0, 3) === 'pa_') return !v.intr && !v.cop && !nom && !!SH();
    if (tk === 'impv') return !v.noImp || actionDasht(v, nom);
    if (tk === 'prog') return !v.noProg;
    if (tk === 'imperf') return !v.noImperf;
    if (tk === 'pprog') return !v.noProg && !v.noImperf;
    if (tk === 'subjperf') return !v.subjAsPerf || actionDasht(v, nom);
    if (tk === 'fut2') return v.k !== 'budan' && v.k !== 'dāshtan';   // bude khāham bud / dāshte khāham bud: nicht üblich
    return true;
  }
  function tensesFor(v, nom) { return TENSES.filter(t => available(v, t.k, nom)); }

  // Partizip (Stamm + e); verneint mit na- (nayāmade, narafte). Das Hilfsverb bleibt immer bejaht.
  function participle(v, neg) {
    const s = v.pst;
    const p = P(s.fa + 'ه', s.fin + 'e', s.tts + KASRA + 'ه');
    return neg ? pre('na', p) : p;
  }
  function withAux(part, i) { return cat(part, P(AUX[i][0], AUX[i][1], AUX[i][2]), AUX[i][3]); }
  const bare = (v, neg) => neg ? pre('na', v.pst) : v.pst;

  function presForms(v, neg, mi) {   // mi = true: mit mi- (Präsens), false: ohne (Konjunktiv)
    if (v.cop) return neg ? NICHT : KOPULA;
    let st;
    if (mi && !v.noMi) st = pre(neg ? 'nemi' : 'mi', v.prs, v.bo);
    else st = neg ? pre('na', v.prs) : v.prs;
    return withEnds(st, E_PRS, v.vow);
  }
  function pastImperf(v, neg) {
    return withEnds(pre(neg ? 'nemi' : 'mi', v.pst), E_PST, false);
  }

  // Umschrift des Imperativs Singular (nur Umschrift und Vorlesetext, die Schrift bleibt):
  // -av am Ende wird -o (besho, bedo), wortfinales h nach Vokal fällt weg (bede, bekhā).
  function fixImpSg(f) {
    if (!f) return f;
    let fin = f.fin, tts = f.tts;
    if (/(?:r|sh|d)av$/.test(fin)) { fin = fin.slice(0, -2) + 'o'; tts = tts.replace(/\u064Eو$/, 'و'); }
    else if (/deh$/.test(fin)) fin = fin.slice(0, -1);
    else if (/khāh$/.test(fin)) fin = fin.slice(0, -1);
    return P(f.fa, fin, tts);
  }

  // Passiv: Partizip (bejaht) + shodan in der 3. Person; die Verneinung steht am shodan
  function passForms(v, tk, neg) {
    const sh = SH();
    const part = participle(v, false);
    let f;
    if (tk === 'pa_subj') f = withEnds(neg ? pre('na', sh.prs) : sh.prs, E_PRS, false);
    else f = forms(sh, { pa_prs: 'prs', pa_pst: 'pst', pa_imperf: 'imperf', pa_perf: 'perf', pa_fut: 'fut' }[tk], neg, null);
    if (!f) return null;
    return f.map((x, i) => (i === 2 || i === 5) ? cat(part, x, ' ') : null);
  }

  // Liefert 6 Formen (bei Imperativ nur Platz 1 = du und 4 = ihr), oder null, wenn es die Form nicht gibt
  function forms(v, tk, neg, nom) {
    if (!available(v, tk, nom)) return null;
    let out;
    if (tk.slice(0, 3) === 'pa_') return passForms(v, tk, neg);
    switch (tk) {
      case 'prs': out = presForms(v, neg, true); break;
      case 'prog': {
        if (neg) return null;   // Die Verlaufsform hat keine Verneinung: verneint wird das einfache Präsens
        const pf = presForms(v, neg, true);
        out = withEnds(DAR, E_PRS, false).map((a, i) => cat(a, nom ? joinNom(nom, pf[i]) : pf[i], ' '));
        nom = null;   // Nominalteil steht schon hinter dār-
        break;
      }
      case 'pst': out = withEnds(bare(v, neg), E_PST, false); break;
      case 'imperf': out = pastImperf(v, neg); break;
      case 'pprog': {
        if (neg) return null;   // verneint wird das Imperfekt
        const pf = pastImperf(v, neg);
        out = withEnds(DASHT, E_PST, false).map((a, i) => cat(a, nom ? joinNom(nom, pf[i]) : pf[i], ' '));
        nom = null;
        break;
      }
      case 'perf': {
        const part = participle(v, neg);
        out = AUX.map((_, i) => withAux(part, i));
        break;
      }
      case 'plus': {
        const part = participle(v, neg);    // na- am Partizip, budam bleibt bejaht
        out = withEnds(BUD, E_PST, false).map(a => cat(part, a, ' '));
        break;
      }
      case 'fut': {
        const fh = withEnds(neg ? pre('na', KHAH) : KHAH, E_PRS, false);
        out = fh.map(a => cat(a, v.pst, ' '));
        break;
      }
      case 'fut2': {
        const part = participle(v, neg);    // na- am Partizip wie bei allen Partizip-Zeitformen: narafte khāham bud
        out = withEnds(KHAH, E_PRS, false).map(a => cat(part, cat(a, BUD, ' '), ' '));
        break;
      }
      case 'subj': {
        if (v.subjAsPerf && !actionDasht(v, nom)) {   // Zustand: dāshte bāsham, verneint nadāshte bāsham
          const part = participle(v, neg);
          out = withEnds(BASH, E_PRS, false).map(a => cat(part, a, ' '));
          break;
        }
        if (v.cop) { out = withEnds(neg ? pre('na', BASH) : BASH, E_PRS, false); break; }
        let st;
        if (neg) st = pre('na', v.prs);
        else st = noBe(v, nom) ? v.prs : pre('be', v.prs, v.bo);
        out = withEnds(st, E_PRS, v.vow);
        break;
      }
      case 'subjperf': {
        const part = participle(v, neg);
        out = withEnds(BASH, E_PRS, false).map(a => cat(part, a, ' '));
        break;
      }
      case 'impv': {
        const I = v.imp;
        let sg, pl;
        if (I && I.sg) {
          const a = neg ? I.nsg : I.sg;
          sg = P(a[0], a[1], a[2]);
        }
        const plain = neg ? pre('na', v.prs) : (noBe(v, nom) || v.noBeImp) ? v.prs : pre('be', v.prs, v.bo);
        if (!sg) sg = fixImpSg(plain);
        if (I && I.pl) {
          const b = neg ? I.npl : I.pl;
          pl = P(b[0], b[1], b[2]);
        } else pl = withEnds(plain, [E_PRS[4]], v.vow)[0];
        out = [null, sg, null, null, pl, null];
        break;
      }
      default: return null;
    }
    if (nom) out = out.map(f => f && joinNom(nom, f));
    return out;
  }

  // ---------- Hinweise zu einer Zeitform ----------
  // In den Texten steht [[...]] für Umschrift. Die App wandelt sie je nach Schalter um.
  const SHORT_P = ['1. Sg.', '2. Sg.', '3. Sg.', '1. Pl.', '2. Pl.', '3. Pl.'];
  const FORMAL_IMP = { raftan: 'borow', shodan: 'beshow', davidan: 'bedow', dādan: 'bedeh', khāstan: 'bekhāh' };

  function label(v, tk) {
    if (v.k === 'budan' && tk === 'imperf') return 'literarisch';
    if (v.k === 'khāstan' && tk === 'impv') return 'selten';
    if ((v.k === 'pushidan' || v.k === 'busidan') && tk.slice(0, 3) === 'pa_') return 'selten';
    return null;
  }

  let VERBS = [], IDX = null;
  function setVerbs(list) { VERBS = list || []; IDX = null; }
  function buildIdx() {
    IDX = new Map();
    VERBS.forEach(v => tensesFor(v).forEach(t => [false, true].forEach(neg => {
      const f = forms(v, t.k, neg, null);
      if (!f) return;
      f.forEach((x, i) => {
        if (!x) return;
        const a = IDX.get(x.fa) || [];
        a.push({ k: v.k, de: v.de, tk: t.k, tn: t.name, neg, i, fin: x.fin });
        IDX.set(x.fa, a);
      });
    })));
  }
  const descr = e => '[[' + e.fin + ']] (' + e.k + (e.de ? ' – ' + e.de : '') + ', ' + SHORT_P[e.i] + ' ' + e.tn + (e.neg ? ' verneint' : '') + ')';

  // Gleich geschriebene Formen (anderes Verb, andere Zeitform oder andere Person)
  function homographs(v, tk, neg) {
    if (!IDX) buildIdx();
    const f = forms(v, tk, neg, null);
    const res = [];
    if (!f) return res;
    f.forEach((x, i) => {
      if (!x) return;
      const others = (IDX.get(x.fa) || []).filter(e => !(e.k === v.k && e.tk === tk && e.neg === neg && e.i === i));
      if (!others.length) return;
      const self = { k: v.k, de: v.de, tk, tn: TENSES.find(t => t.k === tk).name, neg, i, fin: x.fin };
      res.push('«' + x.fa + '»: ' + [self].concat(others).map(descr).join(' · '));
    });
    return res;
  }

  // Gesprochene Präsensformen, bei denen die Quellen uneinig waren: Hinweis mit Vorbehalt
  const VORBEHALT = {
    shemordan: 'Unter Vorbehalt: Man hört beide Formen, [[mi-shomāram]] und [[mi-shmoram]] (Stamm verkürzt). Die Quellen sind sich nicht einig, welche im Alltag üblicher ist. Bitte die Lehrkraft fragen, welche Form im Kurs gilt.',
    neveshtan: 'Unter Vorbehalt: Im schnellen Gespräch fällt das e oft weg: [[mi-nvisam]], [[mi-nvise]]. Die volle Form gilt als Grundform. Bitte die Lehrkraft fragen.',
    shekastan: 'Unter Vorbehalt: Im schnellen Gespräch fällt das e oft weg: [[mi-shkanam]], [[mi-shkane]]. Die volle Form gilt als Grundform. Bitte die Lehrkraft fragen.'
  };

  // Liste von Hinweisen (Texte) für eine Zeitform
  function hints(v, tk, neg, nom, reg) {
    const h = [];
    const first = (t, n) => { const f = forms(v, t, n, nom); return f && f[0]; };
    if (tk.slice(0, 3) === 'pa_') {
      h.push('Das Passiv mit shodan ist vor allem schriftlich (Nachrichten, Texte). Verneint wird shodan, das Partizip bleibt bejaht.');
      h.push('Nicht bei allen Verben möglich: nur bei Verben mit Objekt.');
      h.push('Im Gespräch steht statt des Passivs meist das Aktiv in der 3. Person Plural: خونه رو ساختن [[khune ro sākhtan]] = Das Haus wurde gebaut.');
      if (v.k === 'goftan') h.push('Gesprochen sagt man «می‌گن» [[mi-gan]] = man sagt.');
      if (v.k === 'shekastan') h.push('Im Alltag sagt man meist شکست [[shekast]] = ging kaputt, statt شکسته شد.');
      if (v.k === 'kardan') h.push('Komplexverben mit kardan bilden kein Passiv mit karde shodan. Stattdessen ersetzt shodan das kardan: [[tamiz kardan]] → [[tamiz shodan]]. Für „etwas wurde gemacht“ sagt man [[anjām shod]] (انجام شد).');
    }
    if ((tk === 'pst' || tk === 'imperf') && reg === 'alltag') {
      const u = UNUM[v.k];
      const ex = !u ? '' : v.k === 'āvardan' ? ' Gesprochen klingt [[āvardam]] meist wie [[āvordam]] (auch [[ovordam]]).'
        : v.k === 'istādan' ? ' Gesprochen wird das ganze Verb von [[vāysādan]] gebildet: [[vāysādam]], [[mi-vāysādam]], [[vāysāde]].'
        : ' Bei diesem Verb wird ā vor n zu u: [[' + v.fin + ']] → [[' + u[1] + 'am]].';
      h.push('Gesprochen enden die 2. und 3. Person Plural auf -in und -an statt -id und -and.' + ex);
    }
    if (tk === 'perf' && reg === 'alltag') {
      const pf = ugsStem(v, P(v.pst.fa, v.pst.fin, v.pst.tts)).fin, pt = ugsStem(v, participle(v, false)).fin;
      const acc = pf.replace(/([aeiouā])([^aeiouā]*)$/, '$1\u0301$2');
      if (v.k === 'bāridan') h.push('In der 3. Sg. unterscheiden sich Perfekt und Präteritum in der Form: Perfekt [[' + pt + ']] (es hat geregnet), Präteritum [[' + pf + ']] (es regnete).');
      else {
        const ne = v.k === 'istādan' ? '' : ' Verneint liegt die Betonung in beiden Zeitformen auf na- ([[ná' + (/^[āuoie]/.test(pf) ? 'y' : '') + pf + 'am]]); dort hört man keinen Unterschied.';
        h.push('Gesprochen klingt das Perfekt fast wie das Präteritum: [[' + pf + 'am]]. Der Unterschied liegt vor allem in der Betonung: Präteritum auf dem Verbstamm ([[' + acc + 'am]]), Perfekt auf der Endung ([[' + pf + 'ám]]).' + ne + ' In der 3. Sg. unterscheiden sich beide auch in der Form: Perfekt [[' + pt + ']], Präteritum [[' + pf + ']].');
      }
    }
    if (tk === 'pa_perf' && reg === 'alltag') h.push('3. Pl.: [[' + ugsStem(v, participle(v, false)).fin + ' shodan]] sieht aus wie das Passiv Präteritum. Der Unterschied liegt in der Betonung: Perfekt [[' + ugsStem(v, participle(v, false)).fin + ' shodán]] (am Ende), Präteritum [[' + ugsStem(v, participle(v, false)).fin + ' shódan]] (am Stamm).');
    if (tk === 'pa_perf' && reg === 'alltag') h.push('Gesprochen fällt «است» weg: «' + ugsStem(v, participle(v, false)).fa + ' شده» [[' + ugsStem(v, participle(v, false)).fin + ' shode]]. Unter Vorbehalt: Diese Form ist aus der Regel für das Perfekt abgeleitet und noch nicht von einer Lehrkraft bestätigt.');
    if (tk === 'pa_fut' && reg === 'alltag') h.push('Im Gespräch ist das Passiv Futur kaum üblich: Man nimmt das Passiv Präsens mit Zeitangabe, z. B. فردا ' + ugsStem(v, participle(v, false)).fa + ' می‌شه [[fardā ' + ugsStem(v, participle(v, false)).fin + ' mi-she]].');
    if (tk === 'prs' && reg === 'alltag' && VORBEHALT[v.k]) h.push(VORBEHALT[v.k]);
    if (v.k === 'istādan' && reg === 'alltag' && (tk === 'imperf' || tk === 'pprog')) h.push('Unter Vorbehalt: Für das Imperfekt nennen die Quellen zwei Formen. Hier steht [[mi-vāysādam]] (so von zwei KIs bestätigt). Daneben wird [[vāmistādam]] genannt, mit mi- hinter dem Präverb wie im Präsens ([[vāmistam]]). Welche Form im Kurs gilt, bitte die Lehrkraft fragen.');
    if (v.k === 'istādan' && reg === 'alltag' && ['pst', 'imperf', 'perf', 'plus', 'subjperf', 'pprog'].includes(tk)) h.push('Unter Vorbehalt: Die gesprochenen Formen von [[vāysādan]] sind nur teilweise bestätigt, die verneinten fehlen. Bitte die Lehrkraft fragen.');
    if (v.k === 'istādan' && reg === 'alltag' && tk === 'subj' && !neg) h.push('Unter Vorbehalt: Der gesprochene Konjunktiv [[vāysam]], [[vāyse]], [[vāysin]] ist nur teilweise bestätigt. Bitte die Lehrkraft fragen.');
    if (v.k === 'istādan' && reg === 'alltag' && neg && !['prs', 'impv', 'prog', 'pprog'].includes(tk)) h.push('Unter Vorbehalt: Für diese Form ist die gesprochene Fassung nicht gesichert und deshalb nicht aufgeführt. Hier stehen die Schriftformen. Bitte die Lehrkraft fragen.');
    if (tk === 'subj' && reg === 'alltag') h.push('Gesprochen steht der kurze Stamm wie im Präsens ([[beram]], [[bekhām]]); die 3. Sg. endet auf -e, die 2. und 3. Pl. auf -in und -an.');
    if (tk === 'impv' && reg === 'alltag') h.push('Gesprochen endet der Plural auf -in statt -id ([[berin]]). Vor n wird ā zu u ([[bekhun]], [[bemun]]).');
    if ((tk === 'subjperf' || tk === 'plus') && reg === 'alltag') h.push('Gesprochen enden die 2. und 3. Person Plural auf -in und -an' + (tk === 'subjperf' ? ', die 3. Sg. auf -e ([[bāshe]])' : '') + '.');
    if ((tk === 'prog' || tk === 'pprog') && reg === 'alltag') h.push('Gesprochen: [[dāri]], [[dāre]], [[dārin]], [[dāran]] (Verlaufsform Gegenwart) und [[dāshtin]], [[dāshtan]] (Vergangenheit).');
    if (tk === 'fut2') {
      h.push('Unter Vorbehalt: Das Futur II ist sehr selten und kommt fast nur in formellen, geschriebenen Texten vor. Im Gespräch nimmt man das Präteritum: تا تو برسی، من رفتم [[tā to beresi, man raftam]] (bis du ankommst, bin ich schon weg). Bitte die Lehrkraft fragen.');
      h.push('Anders als im Deutschen drückt das Futur II keine Vermutung aus. Dafür sagt man احتمالاً رفته [[ehtemālan rafte]] oder شاید رفته باشه [[shāyad rafte bāshe]] (er ist wahrscheinlich / vielleicht gegangen).');
      h.push('Die Verneinung steht am Partizip: [[narafte khāham bud]] (wie bei [[narafte budam]]).');
      h.push('Beispiel: تا شما برسید، ما رفته خواهیم بود. [[tā shomā beresid, mā rafte khāhim bud.]] (Bis Sie ankommen, werden wir schon gegangen sein.) Gesprochen: تا شما برسین، ما رفتیم. [[tā shomā beresin, mā raftim.]]');
      if (['neshastan', 'istādan', 'khābidan', 'shodan', 'mordan'].includes(v.k)) h.push('Bei diesem Verb wird das Partizip meist als Zustand gelesen (neshaste khāham bud = ich werde sitzen), nicht als „ich werde mich gesetzt haben“.');
      if (['dānestan', 'tavānestan', 'khāstan'].includes(v.k)) h.push('Bei diesem Zustandsverb wirkt das Futur II sehr gekünstelt und ist praktisch ungebräuchlich.');
    }
    if (tk === 'fut' && reg === 'alltag') h.push('Im Gespräch ist das Futur mit khāh- kaum üblich: Man nimmt das Präsens mit einer Zeitangabe, z. B. فردا می‌رم [[fardā mi-ram]] (morgen gehe ich).');
    if (tk === 'perf') {
      const part = participle(v, false);
      h.push('3. Person Singular: «' + part.fa + ' است» wird getrennt geschrieben. Umgangssprachlich fällt است weg: «' + part.fa + '» [[' + part.fin + ']].');
    }
    if (tk === 'prog') {
      const cn = reg === 'alltag' ? colRaw(v, true, nom) : null;
      const x = cn ? cn[0] : first('prs', true);
      h.push('Vor allem gesprochene Sprache. Die Verlaufsform hat keine Verneinung: Verneint wird das einfache Präsens' + (x ? ' («' + x.fa + '»)' : '') + '.');
    }
    if (tk === 'pprog') {
      const cn = reg === 'alltag' ? pastAlltag(v, 'imperf', true, nom) : null;
      const x = cn ? cn[0] : first('imperf', true);
      h.push('Vor allem gesprochene Sprache. Keine Verneinung: Verneint wird das Imperfekt' + (x ? ' («' + x.fa + '»)' : '') + '.');
    }
    if (v.k === 'budan' && tk === 'imperf') h.push('Literarisch, veraltet. Für „war (gewöhnlich)“ steht im Alltag das Präteritum «بودم».');
    if (v.k === 'bāridan') h.push('1. und 2. Person sind grammatisch möglich, im Alltag kommt praktisch nur die 3. Person vor (' + (reg === 'alltag' ? '«می‌باره» [[mi-bāre]]' : '«می‌بارد»') + ' – es regnet / schneit).');
    if (v.k === 'khāstan' && tk === 'impv') h.push('Selten, im Alltag kaum gebraucht.');
    if (v.k === 'istādan' && tk === 'impv' && !neg) h.push('Umgangssprachlich: «وایسا» [[vāysā]] (du) · «وایسین» [[vāysin]] (ihr).');
    if (tk === 'impv' && FORMAL_IMP[v.k] && reg !== 'alltag') {
      const f = FORMAL_IMP[v.k];
      h.push('Förmlich gesprochen: [[' + (neg ? 'na' + f.replace(/^b[eo]/, '') : f) + ']].');
    }
    if (v.k === 'raftan' && tk === 'subj' && !neg && reg !== 'alltag') h.push('Umgangssprachlich: [[beram]], [[beri]], [[bere]] …');
    if (v.k === 'raftan' && tk === 'impv' && !neg && reg !== 'alltag') h.push('Umgangssprachlich (ihr): [[berin]].');
    if (v.k === 'budan' && nom && tk === 'prs' && !neg && reg === 'alltag' && /ا$/.test(nom.fa)) h.push('Nach -ā sagt man im Alltag oft das eigene Verb: «' + nom.fa + ' هستن» [[' + nom.fin + ' hastan]].');
    if (v.k === 'budan' && nom && tk === 'prs' && !neg) h.push('Im Alltag üblicher sind die Kurzformen: Das Verb „sein“ wird als Endung an das Wort angehängt. Die geschriebene Kurzform steht unter „Schriftsprache“ („kurz“), die gesprochene unter „Alltagssprache“.');
    if (v.k === 'nushidan' && tk === 'prs') h.push('Im Gespräch sagt man khordan: آب می‌خورم [[āb mi-khoram]].');
    if (v.k === 'āmukhtan' && tk === 'prs') h.push('Im Gespräch sagt man yād gereftan: یاد می‌گیرم [[yād mi-giram]].');
    if (tk === 'prs' && reg === 'alltag' && extras(v, tk, neg, nom).some(x => x.reg === 'alltag')) h.push('Gesprochen wird das Präsens meist verkürzt: Endungen -am, -i, -e, -im, -in, -an, der Stamm wird oft kürzer. In gedruckten Texten unüblich, in Chats und Nachrichten unter Bekannten üblich.');
    else if (tk === 'prs' && extras(v, tk, neg, nom).some(x => x.reg === 'alltag')) h.push('Gesprochen wird das Präsens meist verkürzt. Diese Formen stehen unter „Alltagssprache“.');
    if (v.k === 'āvardan' && nom && nom.fin === 'dar' && !neg && (tk === 'subj' || tk === 'impv')) h.push('Umgangssprachlich: [[dar biyāram]] · [[dar biyār]].');
    if (nom && (tk === 'subj' || tk === 'impv')) {
      const n = nom.fin;
      if (n === 'bar' || n === 'dar') h.push('Verben mit bar- bekommen kein be- (bargard, bardār). Bei dar- steht im Alltag be- (dar biyāvar, dar boro).');
      else if (v.k === 'kardan') h.push('Üblich ohne be-. Umgangssprachlich betont auch mit bo-: [[' + n + ' bokon]].');
      else if (v.k === 'shodan') h.push('Schriftlich ohne be-. Umgangssprachlich oft mit be-: [[' + n + ' beshe]].');
      else if (v.k === 'dādan') h.push('Gesprochen meist mit be- ([[' + n + ' bede]]). Formell und schriftlich oft ohne be-.');
      else if (v.k === 'zadan') h.push('Meist mit be- ([[' + n + ' bezan]]). Ohne be- nur literarisch.');
      else if (v.k === 'gereftan') h.push('Meist mit be- ([[' + n + ' begir]]). Ohne be- nur literarisch.');
      else if (v.k === 'dāshtan') h.push('Nie mit be-. Zustandsverben bilden den Konjunktiv mit dem Partizip (dust dāshte bāsham). Handlungsverben nehmen den Präsensstamm (negah dāram, Imperativ negah dār).');
    }
    return h;
  }

  // Zusatzzeilen (umgangssprachliche Formen)
  const UGS = ['ugs. ich', 'ugs. du', 'ugs. er/sie', 'ugs. wir', 'ugs. ihr', 'ugs. sie'];
  const E_COL = [['م', 'am'], ['ی', 'i'], ['ه', 'e'], ['یم', 'im'], ['ین', 'in'], ['ن', 'an']];
  // Umgangssprachliches Präsens: Endungen -am -i -e -im -in -an, Stamm kontrahiert (rav→r, gu→g, shav→sh, deh→d)
  function colRaw(v, neg, nom) {
    if (v.k === 'nushidan' || v.k === 'āmukhtan') return null;
    if (v.k === 'budan' && nom && !neg) return null;   // bejahte Kopula nach Nominalteil: siehe copShort
    let out;
    if (v.k === 'budan') {
      // hast (statt ast), Plural -in/-an; verneint nist, nistin, nistan
      const B = neg ? [['نیستم', 'nistam'], ['نیستی', 'nisti'], ['نیست', 'nist'], ['نیستیم', 'nistim'], ['نیستین', 'nistin'], ['نیستن', 'nistan']]
                    : [['هستم', 'hastam'], ['هستی', 'hasti'], ['هست', 'hast'], ['هستیم', 'hastim'], ['هستین', 'hastin'], ['هستن', 'hastan']];
      out = B.map(a => P(a[0], a[1], a[0]));
    } else if (v.colf) {
      // Verneinung steht nach dem Präverb: vā-ne-mistam
      const NEGC = a => {
        if (/^وامی/.test(a[0])) return P(a[0].replace(/^وامی/, 'وانمی'), a[1].replace(/^vāmi/, 'vānemi'), a[0].replace(/^وامی/, 'وانِمی'));
        return P(a[0].replace(/^می/, 'نمی'), a[1].replace(/^mi/, 'nemi'), a[0].replace(/^می/, 'نِمی'));
      };
      out = v.colf.map(a => neg ? NEGC(a) : P(a[0], a[1], a[0]));
    } else {
      const base = v.col ? P(v.col.fa, v.col.fin, v.col.tts) : v.prs;
      const mi = v.noMi ? null : (neg ? 'nemi' : 'mi');
      out = E_COL.map(e => {
        const st = mi ? pre(mi, base, v.bo) : (neg ? pre('na', base) : base);
        return P(st.fa + e[0], st.fin + e[1], st.tts + (e[1] === 'am' || e[1] === 'an' ? FATHA : '') + e[0]);
      });
    }
    if (nom) out = out.map(f => joinNom(nom, f));
    return out;
  }
  const differs = (out, formal) => !!out && !!formal && out.some((f, i) => formal[i] && (f.fa !== formal[i].fa || f.fin !== formal[i].fin));
  function colloquialPrs(v, neg, nom) {
    const out = colRaw(v, neg, nom);
    if (!out) return null;
    const formal = presForms(v, neg, true).map(f => nom ? joinNom(nom, f) : f);
    return differs(out, formal) ? out : null;   // nur zeigen, wenn die gesprochene Form abweicht
  }
  // Gesprochener Konjunktiv: kurzer Stamm wie im Präsens (beram, bekhām), 3. Sg. -e, 2./3. Pl. -in/-an
  function colSubj(v, neg, nom) {
    if (v.k === 'nushidan' || v.k === 'āmukhtan' || (v.k === 'istādan' && neg) || (v.subjAsPerf && !actionDasht(v, nom))) return null;
    let out;
    if (v.k === 'istādan') out = [['وایسم', 'vāysam'], ['وایسی', 'vāysi'], ['وایسه', 'vāyse'], ['وایسیم', 'vāysim'], ['وایسین', 'vāysin'], ['وایسن', 'vāysan']].map(a => P(a[0], a[1], a[0]));
    else if (v.cop) out = withEnds(neg ? pre('na', BASH) : BASH, E_COL, false);
    else if (v.colf) {
      if (!/^mi-/.test(v.colf[0][1])) return null;
      out = v.colf.map(a => {
        const rf = a[1].replace(/^mi-/, ''), ra = a[0].replace(/^می\u200c?/, '');
        const y = rf.charAt(0) === 'y' && ra.charAt(0) === 'ا';
        if (y) return neg ? P('نی' + ra, 'na' + rf, 'نی' + ra) : P('بی' + ra, 'bi' + rf, 'بی' + ra);
        return neg ? P('ن' + ra, 'na' + rf, 'نَ' + ra) : P('ب' + ra, 'be' + rf, 'بِ' + ra);
      });
    } else {
      const base = v.col ? P(v.col.fa, v.col.fin, v.col.tts) : v.prs;
      const st = neg ? pre('na', base) : (noBe(v, nom) && v.k !== 'shodan') ? base : pre('be', base, v.bo);   // tamum beshe: shodan gesprochen mit be-
      out = E_COL.map(e => P(st.fa + e[0], st.fin + e[1], st.tts + (e[1] === 'am' || e[1] === 'an' ? FATHA : '') + e[0]));
    }
    if (nom) out = out.map(f => joinNom(nom, f));
    return differs(out, forms(v, 'subj', neg, nom)) ? out : null;
  }
  // Gesprochener Imperativ: Plural auf -in statt -id (berin), ā vor n wird u im Singular (bekhun)
  function colImpv(v, neg, nom) {
    const b = forms(v, 'impv', neg, nom);
    if (!b || !b[1] || !b[4]) return null;
    const ua = x => x.replace(/وان$/, 'ون').replace(/ان$/, 'ون');
    const un = f => P(ua(f.fa), f.fin.replace(/ān$/, 'un'), ua(f.tts));
    let sg = un(b[1]);
    if (v.k === 'neshastan' || v.k === 'shostan' || v.k === 'shenākhtan') {   // beshin, beshur, beshnās (gesprochener Stamm)
      const base = P(v.col.fa, v.col.fin, v.col.tts), st = neg ? pre('na', base) : pre('be', base, v.bo);
      sg = nom ? joinNom(nom, st) : st;
    }
    let pl;
    const IMPC = { 'āvardan': [['بیار', 'biyār'], ['بیارین', 'biyārin'], ['نیار', 'nayār'], ['نیارین', 'nayārin']], 'khāstan': [null, ['بخواین', 'bekhāyin'], null, ['نخواین', 'nakhāyin']] }[v.k];
    if (IMPC) {
      const a = neg ? IMPC[2] : IMPC[0], c = neg ? IMPC[3] : IMPC[1];
      if (a) sg = nom ? joinNom(nom, P(a[0], a[1], a[0])) : P(a[0], a[1], a[0]);
      pl = nom ? joinNom(nom, P(c[0], c[1], c[0])) : P(c[0], c[1], c[0]);
    } else if (v.col) {
      const base = P(v.col.fa, v.col.fin, v.col.tts);
      const st = neg ? pre('na', base) : (noBe(v, nom) || v.noBeImp) ? base : pre('be', base, v.bo);
      pl = P(st.fa + 'ین', st.fin + 'in', st.tts + 'ین');
      if (nom) pl = joinNom(nom, pl);
    } else pl = ugsEnd(b[4], 4);
    if (v.k === 'āmadan') pl = P(pl.fa.replace(/ایین$/, 'این'), pl.fin, pl.tts.replace(/ایین$/, 'این'));   // biyāyin wird بیاین geschrieben
    return [null, sg, null, null, pl, null];
  }
  // Kopula-Kurzformen: Nominalteil + Kopula. Regeln nach dem Auslaut des Nominalteils.
  // ugs = gesprochen (3. Sg. -e, 2. Pl. -in, 3. Pl. -an)
  function copShort(nom, ugs) {
    const last = nom.fa.slice(-1), Z = '\u200c', F = FATHA;
    let S;   // [fa, fin, tts] je Person
    if (last === 'ا' || last === 'و') {
      S = [['یم', '-yam', 'ی' + F + 'م'], ['یی', '-yi', 'یی'], ['ست', 'st', 'ست'], ['ییم', '-yim', 'ییم'], ['یید', '-yid', 'یید'], ['یند', '-yand', 'ی' + F + 'ند']];
      if (ugs) { S[4] = ['یین', '-yin', 'یین']; S[5] = ['یان', '-yan', 'یان']; }
    } else if (last === 'ه' || last === 'ی') {
      S = [[Z + 'ام', '-am', Z + 'ا' + F + 'م'], [Z + 'ای', '-i', Z + 'ای'], [' است', ' ast', ' ا' + F + 'ست'], [Z + 'ایم', '-im', Z + 'ایم'], [Z + 'اید', '-id', Z + 'اید'], [Z + 'اند', '-and', Z + 'ا' + F + 'ند']];
      if (ugs) { S[4] = [Z + 'این', '-in', Z + 'این']; S[5] = [Z + 'ان', '-an', Z + 'ا' + F + 'ن']; }
    } else {
      S = [['م', 'am', F + 'م'], ['ی', 'i', 'ی'], [' است', ' ast', ' ا' + F + 'ست'], ['یم', 'im', 'یم'], ['ید', 'id', 'ید'], ['ند', 'and', F + 'ند']];
      if (ugs) { S[2] = ['ه', 'e', KASRA + 'ه']; S[4] = ['ین', 'in', 'ین']; S[5] = ['ن', 'an', F + 'ن']; }
    }
    return S.map(e => P(nom.fa + e[0], nom.fin + e[1], nom.tts + e[2]));
  }
  // Gesprochene Vergangenheit: 2./3. Pl. auf -in/-an; bei einigen Verben wird ā vor n zu u (khundam, mundam, dunestam, tunestam, umadam)
  const UNUM = {
    'khāndan': ['خوند', 'khund', 'خوند'], 'māndan': ['موند', 'mund', 'موند'],
    'āvardan': ['آورد', 'āvord', 'آوُرد'], 'istādan': ['وایساد', 'vāysād', 'وایساد'],
    'dānestan': ['دونست', 'dunest', 'دونِست'], 'tavānestan': ['تونست', 'tunest', 'تونِست'], 'āmadan': ['اومد', 'umad', 'اومَد']
  };
  function ugsStem(v, f) {
    const u = UNUM[v.k];
    if (!u || !f) return f;
    let r = P(f.fa.split(v.pst.fa).join(u[0]), f.fin.split(v.pst.fin).join(u[1]), f.tts.split(v.pst.tts).join(u[2]));
    if (v.k === 'āmadan') r = P(r.fa.replace(/نیامد/g, 'نیومد'), r.fin, r.tts.replace(/نیامَد/g, 'نیومَد'));   // verneint: nayumadam
    return r;
  }
  function ugsEnd(f, i) {
    if (i === 4) return P(f.fa.replace(/ید$/, 'ین'), f.fin.replace(/id$/, 'in'), f.tts.replace(/ید$/, 'ین'));
    if (i === 5) return P(f.fa.replace(/ند$/, 'ن'), f.fin.replace(/and$/, 'an'), f.tts.replace(/ند$/, 'ن'));
    return f;
  }
  // Perfekt gesprochen: wie das Präteritum (raftam, rafti, raftim, raftin, raftan), nur die 3. Sg. ist das Partizip (rafte)
  function pastAlltag(v, tk, neg, nom) {
    if (tk === 'pst' || tk === 'imperf') {
      if (v.k === 'budan' && tk === 'imperf') return null;   // literarisch, im Gespräch nicht üblich
      if (v.k === 'istādan' && neg) return null;   // gesprochene Verneinung nicht gesichert
      const b = forms(v, tk, neg, nom);
      let r = b && b.map((f, i) => ugsEnd(ugsStem(v, f), i));
      if (r && v.k === 'āmadan' && tk === 'imperf') r = r.map(f => P(f.fa.replace(/می‌اومد/, 'میومد'), f.fin.replace(/mi-umad/, 'mi-yumad'), f.tts.replace(/می‌اومَد/, 'میومَد')));   // mi-yumadam
      return r;
    }
    if (v.k === 'istādan' && neg) return null;
    const b = forms(v, 'pst', neg, nom);
    if (!b) return null;
    const part = participle(v, neg);
    return b.map((f, i) => i === 2 ? ugsStem(v, nom ? joinNom(nom, part) : part) : ugsEnd(ugsStem(v, f), i));
  }
  // Gesprochene Zeitformen aus Hilfsformen: Konjunktiv Perfekt, Plusquamperfekt, beide Verlaufsformen
  function ugs3(f) {   // 3. Sg. -ad → -e (bāshad → bāshe)
    return P(f.fa.replace(/د$/, 'ه'), f.fin.replace(/ad$/, 'e'), f.tts.replace(/َد$/, 'ِه'));
  }
  function compAlltag(v, tk, neg, nom) {
    if (v.k === 'istādan' && neg) return null;   // gesprochene Verneinung nicht gesichert
    const b = forms(v, tk, neg, nom);
    if (!b) return null;
    if (tk === 'subjperf') return b.map((f, i) => ugsStem(v, i === 2 ? ugs3(f) : ugsEnd(f, i)));
    if (tk === 'plus') return b.map((f, i) => ugsStem(v, ugsEnd(f, i)));
    if (tk === 'prog') {
      if (neg || v.k === 'nushidan' || v.k === 'āmukhtan') return null;
      const pf = colRaw(v, false, nom) || presForms(v, false, true).map(f => nom ? joinNom(nom, f) : f);
      return withEnds(DAR, E_COL, false).map((a, i) => cat(a, pf[i], ' '));
    }
    if (tk === 'pprog') {
      if (neg || v.k === 'budan') return null;
      const pf = pastAlltag(v, 'imperf', false, nom);
      return pf && withEnds(DASHT, E_PST, false).map((a, i) => cat(ugsEnd(a, i), pf[i], ' '));
    }
    return null;
  }
  // Passiv gesprochen: shodan mit Alltagsformen (mi-she, mi-shan); nur 3. Person
  function passAlltag(v, tk, neg) {
    const sh = SH();
    if (!sh) return null;
    const M = neg ? ['نمی‌شه', 'nemi-she', 'نِمی‌شِه', 'نمی‌شن', 'nemi-shan', 'نِمی‌شَن'] : ['می‌شه', 'mi-she', 'می‌شِه', 'می‌شن', 'mi-shan', 'می‌شَن'];
    const A = {
      pa_prs: M,
      pa_imperf: neg ? ['نمی‌شد', 'nemi-shod', 'نِمی‌شُد', 'نمی‌شدن', 'nemi-shodan', 'نِمی‌شُدَن'] : ['می‌شد', 'mi-shod', 'می‌شُد', 'می‌شدن', 'mi-shodan', 'می‌شُدَن'],
      pa_pst: neg ? ['نشد', 'nashod', 'نَشُد', 'نشدن', 'nashodan', 'نَشُدَن'] : ['شد', 'shod', 'شُد', 'شدن', 'shodan', 'شُدَن'],
      pa_perf: neg ? ['نشده', 'nashode', 'نَشُدِه', 'نشدن', 'nashodan', 'نَشُدَن'] : ['شده', 'shode', 'شُدِه', 'شدن', 'shodan', 'شُدَن'],
      pa_subj: neg ? ['نشه', 'nashe', 'نَشِه', 'نشن', 'nashan', 'نَشَن'] : ['بشه', 'beshe', 'بِشِه', 'بشن', 'beshan', 'بِشَن']
    }[tk];
    if (!A) return null;
    const part = ugsStem(v, participle(v, false));
    return [null, null, cat(part, P(A[0], A[1], A[2]), ' '), null, null, cat(part, P(A[3], A[4], A[5]), ' ')];
  }
  // Kopula-Alltagsformen nach Vokal (3. Sg. -s / -e, 2./3. Pl. -in / -an)
  function copAlltag(nom) {
    const last = nom.fa.slice(-1), Z = ZW, F = FATHA;
    let S;
    if (last === 'ه' || last === 'ی') {
      S = [last === 'ه' ? [Z + 'م', 'am', F + 'م'] : [Z + 'ام', '-am', Z + 'ا' + F + 'م'], [Z + 'ای', '-i', Z + 'ای'], last === 'ه' ? [Z + 'س', '-s', Z + 'س'] : ['ه', 'ye', KASRA + 'ه'],
        [Z + 'ایم', '-im', Z + 'ایم'], [Z + 'این', '-in', Z + 'این'], [Z + 'ان', '-an', Z + 'ا' + F + 'ن']];
    } else if (last === 'ا') {
      S = [['م', 'm', 'م'], ['یی', '-yi', 'یی'], ['س', 's', 'س'], ['ییم', '-yim', 'ییم'], ['یین', '-yin', 'یین'], ['ان', '-an', 'ا' + F + 'ن']];
    } else {   // -u
      S = [['ام', '-am', 'ا' + F + 'م'], ['یی', '-yi', 'یی'], ['ئه', '-e', 'ئِه'], ['ییم', '-yim', 'ییم'], ['یین', '-yin', 'یین'], ['ان', '-an', 'ا' + F + 'ن']];
    }
    const FUSE = { 0: 'am', 2: 'as', 3: 'im', 4: 'in', 5: 'an' };   // khaste: gesprochen khastam, khastas, khastin, khastan
    return S.map((e, i) => (last === 'ه' && FUSE[i]) ? P(nom.fa + e[0], nom.fin.replace(/e$/, '') + FUSE[i], nom.tts + e[2]) : P(nom.fa + e[0], nom.fin + e[1], nom.tts + e[2]));
  }
  // Gesprochener Nominalteil: Wortende -ān → -un (mehrabun, dandun, Irun), tamām → tamum
  function ugsNom(nom) {
    if (!nom) return nom;
    const fa = x => x.replace(/ان(?=[\s\u200c]|$)/g, 'ون').replace(/(^|[\s\u200c])تمام(?=[\s\u200c]|$)/g, '$1تموم');
    const fin = x => x.replace(/ān(?=[\s-]|$)/g, 'un').replace(/(^|[\s-])tamām(?=[\s-]|$)/g, '$1tamum');
    const r = P(fa(nom.fa), fin(nom.fin), fa(nom.tts));
    return (r.fa === nom.fa && r.fin === nom.fin) ? nom : r;
  }
  function extras(v, tk, neg, nom0) {
    const res = [], nom = nom0, nomA = ugsNom(nom0);
    if (v.k === 'istādan' && tk === 'impv' && !neg) {
      res.push({ reg: 'alltag', p: 1, label: 'du', ...P('وایسا', 'vāysā', 'وایسا') }, { reg: 'alltag', p: 4, label: 'ihr', ...P('وایسین', 'vāysin', 'وایسین') });
    }
    if (tk === 'prs') {
      const c = colloquialPrs(v, neg, nomA);
      if (c) c.forEach((f, i) => { if (v.k === 'bāridan' && i !== 2) return; res.push({ reg: 'alltag', p: i, label: UGS[i].slice(5), ...f }); });   // bāridan: im Alltag nur 3. Sg.
    }
    if (tk === 'subj') {
      const c = colSubj(v, neg, nomA);
      if (c) c.forEach((f, i) => res.push({ reg: 'alltag', p: i, label: UGS[i].slice(5), ...f }));
    }
    if (tk === 'impv' && v.k !== 'istādan') {
      const c = colImpv(v, neg, nomA);
      if (c) c.forEach((f, i) => f && res.push({ reg: 'alltag', p: i, label: UGS[i].slice(5), ...f }));
    }
    if (tk === 'subjperf' || tk === 'plus' || tk === 'prog' || tk === 'pprog') {
      const c = compAlltag(v, tk, neg, nomA);
      if (c) c.forEach((f, i) => res.push({ reg: 'alltag', p: i, label: UGS[i].slice(5), ...f }));
    }
    if (tk === 'pst' || tk === 'imperf' || tk === 'perf') {
      const a = pastAlltag(v, tk, neg, nomA);
      if (a) a.forEach((f, i) => res.push({ reg: 'alltag', p: i, label: UGS[i].slice(5), ...f }));
    }
    if (tk.slice(0, 3) === 'pa_' && available(v, tk, nom)) {
      const a = passAlltag(v, tk, neg);
      if (a) a.forEach((f, i) => f && res.push({ reg: 'alltag', p: i, label: UGS[i].slice(5), ...f }));
    }
    if (v.k === 'budan' && nom && tk === 'prs' && !neg) {
      copShort(nom, false).forEach((f, i) => res.push({ reg: 'schrift', p: i, label: 'kurz ' + UGS[i].slice(5), ...f }));
      (/[اوهی]$/.test(nom.fa) ? copAlltag(nomA) : copShort(nomA, true)).forEach((f, i) => res.push({ reg: 'alltag', p: i, label: UGS[i].slice(5), ...f }));
    }
    return v.k === 'bāridan' ? res.filter(x => x.p === 2) : res;   // bāridan: im Alltag nur 3. Sg.
  }

  global.Konj = { TENSES, tensesFor, forms, available, hints, homographs, extras, label, setVerbs };
})(typeof window !== 'undefined' ? window : globalThis);
