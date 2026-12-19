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
    { k: 'prs', name: 'Präsens', how: 'mi- + Präsensstamm + Endung', use: 'Gegenwart und Gewohnheiten (ich gehe), auch für die nahe Zukunft (morgen gehe ich). Im Alltag ersetzt es oft das Futur.' },
    { k: 'prog', name: 'Verlaufsform Präsens', how: 'dār- + Präsens', use: 'Eine Handlung, die gerade jetzt abläuft (ich bin gerade dabei zu gehen).' },
    { k: 'pst', name: 'Präteritum', how: 'Präteritalstamm + Endung', use: 'Eine abgeschlossene Handlung in der Vergangenheit, zum Erzählen von Ereignissen (ich ging, ich bin gegangen).' },
    { k: 'imperf', name: 'Imperfekt', how: 'mi- + Präteritalstamm + Endung', use: 'Gewohnheit oder Wiederholung in der Vergangenheit (ich ging immer), auch für Hintergrund und Beschreibung. Außerdem für irreale Bedingungen: agar mi-dānestam = wenn ich es wüsste.' },
    { k: 'pprog', name: 'Verlaufsform Vergangenheit', how: 'dāsht- + Imperfekt', use: 'Eine Handlung, die in der Vergangenheit gerade ablief (ich war gerade dabei zu gehen), oft als Hintergrund für ein anderes Ereignis.' },
    { k: 'perf', name: 'Perfekt', how: 'Partizip (Präteritalstamm + e) + Endung', use: 'Vergangenes mit Bezug zur Gegenwart (ich bin gegangen). Wird auch für Berichte aus zweiter Hand und für Vermutungen benutzt, wenn man etwas nicht selbst erlebt hat.' },
    { k: 'plus', name: 'Plusquamperfekt', how: 'Partizip + budam …', use: 'Vorvergangenheit: Etwas war schon geschehen, bevor etwas anderes geschah (ich war gegangen).' },
    { k: 'fut', name: 'Futur', how: 'khāh- + Endung + Präteritalstamm (khāham raft)', use: 'Zukunft, eher formell und geschrieben (ich werde gehen). Gesprochen nimmt man meist das Präsens.' },
    { k: 'subj', name: 'Konjunktiv Präsens', how: 'be- + Präsensstamm + Endung', use: 'Nach mikhāham (ich will), bāyad (müssen), shāyad (vielleicht), momken ast (möglich), nach tā/ke (damit) und bei Vorschlägen (berim? = gehen wir?). Ausdruck von Wunsch, Absicht, Notwendigkeit, Möglichkeit.' },
    { k: 'subjperf', name: 'Konjunktiv Perfekt', how: 'Partizip + bāsham …', use: 'Vermutung oder Möglichkeit über Vergangenes, oft nach shāyad (vielleicht ist er gegangen) oder bei Wünschen und Zweifeln über Abgeschlossenes.' },
    { k: 'impv', name: 'Imperativ', how: 'be- + Präsensstamm (du / ihr)', use: 'Befehl, Bitte, Aufforderung an eine Person (du), an mehrere (ihr) oder höflich (Sie). Verneint mit na-.' }
  ];

  // v: Grundverb aus data/verben.json; nom: Nominalteil eines Komplexverbs ({fa,fin,tts}) oder null
  function available(v, tk, nom) {
    if (tk === 'impv') return !v.noImp || actionDasht(v, nom);
    if (tk === 'prog') return !v.noProg;
    if (tk === 'imperf') return !v.noImperf;
    if (tk === 'pprog') return !v.noProg && !v.noImperf;
    if (tk === 'subjperf') return !v.subjAsPerf || actionDasht(v, nom);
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

  // Liefert 6 Formen (bei Imperativ nur Platz 1 = du und 4 = ihr), oder null, wenn es die Form nicht gibt
  function forms(v, tk, neg, nom) {
    if (!available(v, tk, nom)) return null;
    let out;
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

  // Liste von Hinweisen (Texte) für eine Zeitform
  function hints(v, tk, neg, nom) {
    const h = [];
    const first = (t, n) => { const f = forms(v, t, n, nom); return f && f[0]; };
    if (tk === 'perf') {
      const part = participle(v, false);
      h.push('3. Person Singular: «' + part.fa + ' است» wird getrennt geschrieben. Umgangssprachlich fällt است weg: «' + part.fa + '» [[' + part.fin + ']].');
    }
    if (tk === 'prog') {
      const x = first('prs', true);
      h.push('Vor allem gesprochene Sprache. Die Verlaufsform hat keine Verneinung: Verneint wird das einfache Präsens' + (x ? ' («' + x.fa + '»)' : '') + '.');
    }
    if (tk === 'pprog') {
      const x = first('imperf', true);
      h.push('Vor allem gesprochene Sprache. Keine Verneinung: Verneint wird das Imperfekt' + (x ? ' («' + x.fa + '»)' : '') + '.');
    }
    if (v.k === 'budan' && tk === 'imperf') h.push('Literarisch, veraltet. Für „war (gewöhnlich)“ steht im Alltag das Präteritum «بودم».');
    if (v.k === 'bāridan') h.push('1. und 2. Person sind grammatisch möglich, im Alltag kommt praktisch nur die 3. Person vor («می‌بارد» – es regnet / schneit).');
    if (v.k === 'khāstan' && tk === 'impv') h.push('Selten, im Alltag kaum gebraucht.');
    if (v.k === 'istādan' && tk === 'impv' && !neg) h.push('Umgangssprachlich: «وایسا» [[vāysā]] (du) · «وایسین» [[vāysin]] (ihr).');
    if (tk === 'impv' && FORMAL_IMP[v.k]) {
      const f = FORMAL_IMP[v.k];
      h.push('Förmlich gesprochen: [[' + (neg ? 'na' + f.replace(/^b[eo]/, '') : f) + ']].');
    }
    if (v.k === 'raftan' && tk === 'subj' && !neg) h.push('Umgangssprachlich: [[beram]], [[beri]], [[bere]] …');
    if (v.k === 'raftan' && tk === 'impv' && !neg) h.push('Umgangssprachlich (ihr): [[berin]].');
    if (v.k === 'budan' && nom && tk === 'prs' && !neg) h.push('Kurzform üblicher: «' + nom.fa + 'م» [[' + nom.fin + 'am]].');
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
  function extras(v, tk, neg) {
    if (v.k === 'istādan' && tk === 'impv' && !neg) {
      return [
        { label: 'ugs. du', ...P('وایسا', 'vāysā', 'وایسا') },
        { label: 'ugs. ihr', ...P('وایسین', 'vāysin', 'وایسین') }
      ];
    }
    return [];
  }

  global.Konj = { TENSES, tensesFor, forms, available, hints, homographs, extras, label, setVerbs };
})(typeof window !== 'undefined' ? window : globalThis);
