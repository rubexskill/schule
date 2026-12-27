// Gelesene Handschrift mit der Lösung vergleichen und falsche Zweifel aussortieren. Nur Rechnen, keine Oberfläche.

const HOCH = '⁰¹²³⁴⁵⁶⁷⁸⁹', TIEF = '₀₁₂₃₄₅₆₇₈₉';
/** Einheitliche Schreibweise: „$2^{3}$“, „2³“ und „2 ^ 3“ sind dasselbe, ebenso „1.7“ und „1{,}7“, „\frac{1}{7}“ und „1/7“. */
export function einheitlich(t) {
  let s = String(t ?? '').replace(/\$|\\(left|right|displaystyle|,|;|!|quad)(?![a-z])|\\ /g, '').replace(/\\(text|mathrm)\{([^{}]*)\}/g, '$2').replace(/\{,\}/g, ',');
  s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, z => '^' + [...z].map(c => HOCH.indexOf(c)).join('')).replace(/[₀₁₂₃₄₅₆₇₈₉]+/g, z => '_' + [...z].map(c => TIEF.indexOf(c)).join(''));
  for (let v; v !== s;) { v = s; s = s.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_, a, b) => { const k = x => (/^[^+\-−*·/]+$/.test(x.trim()) ? x : `(${x})`); return `${k(a)}/${k(b)}`; }); }
  return s.replace(/\\[dt]?frac\s*(\d)\s*(\d)/g, '$1/$2').replace(/\\(cdot|times)(?![a-z])|[·×]/g, '*').replace(/[−–]/g, '-').replace(/:(?!=)/g, '/').replace(/([\^_])\{([^{}]*)\}/g, (_, z, x) => (/^-?\w+$/.test(x) ? z + x : `${z}(${x})`))
    .replace(/(\d)\.(?=\d)/g, '$1,').replace(/\s+/g, '').replace(/[.;]$/, '').toLowerCase();
}
/** Steht in dieser Zeile die Lösung? Ganz oder hinter dem letzten Gleichheitszeichen: „5 + 6 = 11“ und „x = 11“ passen zu „11“. */
export function passt(zeile, loesung) {
  const z = einheitlich(zeile), l = einheitlich(loesung), rechts = x => x.slice(x.lastIndexOf('=') + 1);
  if (!z || !l) return false;
  return z === l || (rechts(z) !== '' && !/=/.test(l) && rechts(z) === l) || (/^[a-z]\w*=[^=]+$/.test(l) && z === rechts(l));
}
/** „11“ oder „1 1“: Die Lesarten unterscheiden sich nur darin, ob die Ziffern zusammengehören. */
export const nurAbstand = L => L.length > 1 && /\d\d/.test(einheitlich(L[0])) && new Set(L.map(einheitlich)).size === 1;
/**
 * Gehören die Zeichen zusammen? rahmen: [x0, y0, x1, y1] je Strich. Ziffern einer Zahl stehen enger, als sie hoch sind.
 * Ohne Striche: ja, denn das ist der Normalfall.
 */
export function engBeieinander(rahmen) {
  if (rahmen.length < 2) return true;
  const R = [...rahmen].sort((a, b) => a[0] - b[0]), h = Math.max(...R.map(r => r[3] - r[1]));
  let ende = R[0][2], luecke = 0;
  for (const r of R.slice(1)) { luecke = Math.max(luecke, r[0] - ende); ende = Math.max(ende, r[2]); }
  return luecke < h * .8;
}
