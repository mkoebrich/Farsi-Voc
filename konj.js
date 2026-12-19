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
    if (kind === 'na') return a ? P('نیا' + st.fa.slice(1), 'nay' + st.fin, 'نیا' + st.tts.slice(1)) : P('ن' + st.fa, 'na' + st.fin, 'نَ' + st.tts);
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

  // Hilfsverben (kardan, shodan ...) bilden Komplexverben: dort entfällt be- im Konjunktiv/Imperativ
  const LIGHT = new Set(['kardan', 'shodan', 'dādan', 'zadan', 'dāshtan', 'gereftan', 'budan']);

  // Zeitformen: Schlüssel, Name, Bauformel
  const TENSES = [
    { k: 'prs', name: 'Präsens', how: 'mi- + Präsensstamm + Endung' },
    { k: 'prog', name: 'Verlaufsform Präsens', how: 'dār- + Präsens' },
    { k: 'pst', name: 'Präteritum', how: 'Präteritalstamm + Endung' },
    { k: 'imperf', name: 'Imperfekt', how: 'mi- + Präteritalstamm + Endung' },
    { k: 'pprog', name: 'Verlaufsform Vergangenheit', how: 'dāsht- + Imperfekt' },
    { k: 'perf', name: 'Perfekt', how: 'Partizip (Stamm + e) + Endung' },
    { k: 'plus', name: 'Plusquamperfekt', how: 'Partizip + budam …' },
    { k: 'fut', name: 'Futur', how: 'khāh- + Präteritalstamm' },
    { k: 'subj', name: 'Konjunktiv Präsens', how: 'be- + Präsensstamm + Endung' },
    { k: 'subjperf', name: 'Konjunktiv Perfekt', how: 'Partizip + bāsham …' },
    { k: 'impv', name: 'Imperativ', how: 'be- + Präsensstamm (du / ihr)' }
  ];

  // v: Grundverb aus data/verben.json; nom: Nominalteil eines Komplexverbs ({fa,fin,tts}) oder null
  function available(v, tk) {
    if (tk === 'impv') return !v.noImp;
    if (tk === 'prog') return !v.noProg;
    if (tk === 'imperf') return !v.noImperf;
    if (tk === 'pprog') return !v.noProg && !v.noImperf;
    if (tk === 'subjperf') return !v.subjAsPerf;
    return true;
  }
  function tensesFor(v) { return TENSES.filter(t => available(v, t.k)); }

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

  // Liefert 6 Formen (oder bei Imperativ: [du, ihr] in Plätzen 1 und 4, sonst null)
  function forms(v, tk, neg, nom, light) {
    let out;
    switch (tk) {
      case 'prs': out = presForms(v, neg, true); break;
      case 'prog': {
        const pf = presForms(v, neg, true);
        out = withEnds(DAR, E_PRS, false).map((a, i) => cat(a, nom ? cat(nom, pf[i], ' ') : pf[i], ' '));
        nom = null;   // Nominalteil steht schon hinter dār-
        break;
      }
      case 'pst': out = withEnds(bare(v, neg), E_PST, false); break;
      case 'imperf': out = pastImperf(v, neg); break;
      case 'pprog': {
        const pf = pastImperf(v, neg);
        out = withEnds(DASHT, E_PST, false).map((a, i) => cat(a, nom ? cat(nom, pf[i], ' ') : pf[i], ' '));
        nom = null;
        break;
      }
      case 'perf': {
        const part = participle(v, neg);
        out = AUX.map((_, i) => withAux(part, i));
        break;
      }
      case 'plus': {
        const part = P(v.pst.fa + 'ه', v.pst.fin + 'e', v.pst.tts + KASRA + 'ه');
        const b = neg ? pre('na', BUD) : BUD;
        out = withEnds(b, E_PST, false).map(a => cat(part, a, ' '));
        break;
      }
      case 'fut': {
        const fh = withEnds(neg ? pre('na', KHAH) : KHAH, E_PRS, false);
        out = fh.map(a => cat(a, v.pst, ' '));
        break;
      }
      case 'subj': {
        if (v.subjAsPerf) {
          const part = P(v.pst.fa + 'ه', v.pst.fin + 'e', v.pst.tts + KASRA + 'ه');
          const b = neg ? pre('na', BASH) : BASH;
          out = withEnds(b, E_PRS, false).map(a => cat(part, a, ' '));
          break;
        }
        if (v.cop) { out = withEnds(neg ? pre('na', BASH) : BASH, E_PRS, false); break; }
        let st;
        if (neg) st = pre('na', v.prs);
        else st = (nom && LIGHT.has(v.k)) ? v.prs : pre('be', v.prs, v.bo);
        out = withEnds(st, E_PRS, v.vow);
        break;
      }
      case 'subjperf': {
        const part = P(v.pst.fa + 'ه', v.pst.fin + 'e', v.pst.tts + KASRA + 'ه');
        const b = neg ? pre('na', BASH) : BASH;
        out = withEnds(b, E_PRS, false).map(a => cat(part, a, ' '));
        break;
      }
      case 'impv': {
        const I = v.imp;
        if (I) {
          const a = neg ? I.nsg : I.sg, b = neg ? I.npl : I.pl;
          out = [null, P(a[0], a[1], a[2]), null, null, P(b[0], b[1], b[2]), null];
          out[1] = P(a[0], a[1], a[2]);
          break;
        }
        const plain = neg ? pre('na', v.prs) : ((nom && LIGHT.has(v.k)) || v.noBeImp) ? v.prs : pre('be', v.prs, v.bo);
        const sg = plain;
        const pl = withEnds(plain, [E_PRS[4]], v.vow)[0];
        out = [null, sg, null, null, pl, null];
        break;
      }
      default: return null;
    }
    if (nom) out = out.map(f => f && cat(nom, f, ' '));
    return out;
  }

  global.Konj = { TENSES, tensesFor, forms, available };
})(typeof window !== 'undefined' ? window : globalThis);
