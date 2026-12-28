// Text setzen: Markdown, Formeln (KaTeX), Tabellen und Code als sicheres HTML. Benutzt vom Whiteboard-Lehrer und von den Erklärungen.
// Alles Fremde wird maskiert. Es gibt keine Links nach außen, nur Knöpfe zu Blättern im Ordner ([Text](quelle:kennung#seite)).
import { esc } from './hilfe.js';
import { graphSvg, skizzeSvg } from './graph.js';

let katexP;
export const ladeKatex = () => katexP ??= (async () => {
  if (!document.querySelector('link[data-katex]')) await new Promise((ok, nein) => { const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'vendor/katex/katex.min.css', onload: ok, onerror: nein }); l.dataset.katex = ''; document.head.append(l); });
  await import('../vendor/katex/katex.min.js');
  // Erst mit den richtigen Schriften stimmen die gemessenen Breiten
  await Promise.all(['16px KaTeX_Main', 'italic 16px KaTeX_Math', '16px KaTeX_Size2'].map(f => document.fonts.load(f).catch(() => {})));
  return globalThis.katex;
})().catch(e => { katexP = null; throw e; });

export const nackt = t => String(t ?? '').trim().replace(/^\$\$?|\$\$?$|^\\\[|\\\]$|^\\\(|\\\)$/g, '').trim();
export const formel = (latex, gross) => globalThis.katex?.renderToString(nackt(latex).slice(0, 1500), { displayMode: gross, throwOnError: false, strict: 'ignore', trust: false, maxExpand: 300, maxSize: 20, output: 'html', errorColor: 'currentColor' }) ?? esc(latex);

/** Eigene Zeile. Lange einzeilige Formeln brechen vor einem Rechenzeichen um, mehrzeilige (aligned, cases …) werden bei Bedarf kleiner (passeEin). */
export const grosseFormel = latex => (/\\(begin|tag)\b|\\\\/.test(latex) ? formel(latex, true) : `<span class="zeilig">${formel(`\\displaystyle ${nackt(latex)}`, false)}</span>`);

const ZEICHEN = { cdot: '·', times: '×', div: '÷', pm: '±', le: '≤', leq: '≤', ge: '≥', geq: '≥', neq: '≠', ne: '≠', approx: '≈', to: '→', rightarrow: '→', Rightarrow: '⇒', Leftrightarrow: '⇔', infty: '∞', pi: 'π', alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', lambda: 'λ', mu: 'µ', sigma: 'σ', omega: 'ω', varphi: 'φ', phi: 'φ', rho: 'ρ', degree: '°', circ: '°', ldots: '…', dots: '…', quad: ' ', in: '∈', land: '∧', lor: '∨', neg: '¬' };
/** LaTeX, das ohne $ im Text steht. „\frac{1}{2}“ soll nie als Quelltext am Whiteboard landen. */
const lose = s => s.replace(/\\(?:d?frac|sqrt|vec|overline|sum|int|mathrm|text|mathbf)(?:\[[^\]]*\])?(?:\{(?:[^{}]|\{[^{}]*\})*\})+/g, m => `$${m}$`);
/** Hoch und tief in gewöhnlichem Text: x^2, a_1, 1011_2. Namen wie kunden_nr bleiben, wie sie sind. */
const hochtief = s => s
  .replace(/([\p{L}\d)\]])\^(\{([^{}]{1,12})\}|[-−]?\d+|[a-z])(?![\p{L}])/gu, (_, a, b, c) => `${a}<sup>${c ?? b}</sup>`)
  .replace(/(?<![\p{L}\d_])((?:\p{L}|[\dA-F]*\d[\dA-F]*))_(\{([^{}]{1,12})\}|\d{1,3}|[a-z])(?![\p{L}\d_])/gu, (_, a, b, c) => `${a}<sub>${c ?? b}</sub>`);
const schlicht = s => hochtief(esc(s.replace(/\\([A-Za-z]+)/g, (m, n) => ZEICHEN[n] ?? m)))
  .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(?<![\w*])\*([^*\s](?:[^*]*[^*\s])?)\*(?![\w*])/g, '<i>$1</i>');

/** Eine Zeile: Formeln zwischen $…$ oder \(…\), `Code`, **fett**, *kursiv*, Quellen */
export function zeile(t) {
  return String(t ?? '').split(/(`[^`\n]+`|\$\$[^$]+\$\$|\$[^$\n]+\$|\\\(.+?\\\)|\\\[[\s\S]+?\\\]|\[[^\]\n]+\]\(quelle:[^)\s]+\))/g).map((s, i) => {
    if (!(i % 2)) return lose(s).split(/(\$[^$]+\$)/g).map((x, j) => (j % 2 ? formel(x, false) : schlicht(x))).join('');
    if (s[0] === '`') return `<code>${esc(s.slice(1, -1))}</code>`;
    const q = /^\[([^\]]+)\]\(quelle:([^#)]+)(?:#(\d+))?\)$/.exec(s);
    if (q) return `<button type="button" class="quellenchip" data-quelle="${esc(q[2])}" data-seite="${esc(q[3] ?? '1')}">${esc(q[1])}</button>`;
    return formel(s, false);
  }).join('');
}

const WOERTER = {
  java: 'abstract boolean break case catch char class continue default do double else extends false final finally float for if implements import int interface long new null package private protected public return static String super switch this throw throws true try void while',
  sql: 'select from where and or not in like between is null join inner left right outer on group by order having as distinct count sum avg min max insert into values update set delete create table primary key foreign references alter drop asc desc limit union exists varchar integer int char date decimal boolean',
  python: 'and as assert break class continue def elif else except False finally for from if import in is lambda None not or pass print raise return True try while with range len self',
};
export function code(text, sprache = '') {
  const art = /sql/i.test(sprache) ? 'sql' : /py/i.test(sprache) ? 'python' : 'java', W = new Set(WOERTER[art].split(' ')), weich = art === 'sql';
  const teile = String(text).replace(/\r|\n+$/g, '').split(art === 'sql' ? /(--.*|'[^'\n]*'|\b[A-Za-z_]\w*\b|\b\d+(?:\.\d+)?\b)/g : art === 'python' ? /(#.*|"[^"\n]*"|'[^'\n]*'|\b[A-Za-z_]\w*\b|\b\d+(?:\.\d+)?\b)/g : /(\/\/.*|\/\*[\s\S]*?\*\/|"[^"\n]*"|'[^'\n]*'|\b[A-Za-z_]\w*\b|\b\d+(?:\.\d+)?\b)/g);
  return teile.map((s, i) => { if (!(i % 2)) return esc(s); const k = /^(--|#|\/\/|\/\*)/.test(s) ? 'ck' : /^["']/.test(s) ? 'cs' : /^\d/.test(s) ? 'cz' : W.has(weich ? s.toLowerCase() : s) ? 'cw' : ''; return k ? `<span class="${k}">${esc(s)}</span>` : esc(s); }).join('');
}
export const codeblock = (text, sprache) => `<pre class="scode"><code>${code(text, sprache)}</code></pre>`;
/** kopf: [Text], zeilen: [[Text]]. *Text* im Kopf = Primärschlüssel, wird unterstrichen */
export function tabelle(kopf, zeilen) {
  const K = (kopf ?? []).map(String), Z = (zeilen ?? []).filter(Array.isArray).slice(0, 40), n = Math.min(10, Math.max(K.length, ...Z.map(z => z.length), 1)), voll = z => Array.from({ length: n }, (_, i) => z[i] ?? '');
  return `<div class="stabelle"><table>${K.length ? `<thead><tr>${voll(K).map(z => { const pk = /^\s*(?:\*([^*]+)\*|_([^_]+)_)\s*$/.exec(z); return `<th>${pk ? `<u>${zeile(pk[1] ?? pk[2])}</u>` : zeile(z)}</th>`; }).join('')}</tr></thead>` : ''}<tbody>${Z.map(z => `<tr>${voll(z).map(x => `<td>${zeile(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const zellen = z => z.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(x => x.trim().replace(/\\\|/g, '|'));
const KASTEN = [[/^(merke|merksatz|wichtig)\b/i, 'merke'], [/^(typischer? fehler|achtung|vorsicht|fehler)\b/i, 'fehler'], [/^(beispiel)\b/i, 'beispiel'], [/^(tipp|trick|klausurtipp|eselsbrücke)\b/i, 'tipp'], [/^(zusatzwissen|nicht aus deinem ordner|allgemeinwissen)\b/i, 'extra']];
export const kastenArt = t => KASTEN.find(([r]) => r.test(String(t).replace(/^[*\s]+/, '')))?.[1] ?? 'merke';

/** Mehrere Absätze Markdown → HTML. Bilder: ```skizze und ```graph mit JSON. Lösung zum Aufklappen: :::loesung … ::: */
export function absaetze(text, { tiefe = 0 } = {}) {
  const Z = String(text ?? '').replace(/\r/g, '').replace(/\\n(?![a-z])/g, '\n').split('\n'), aus = [];
  let absatz = [];
  const zu = () => { if (absatz.length) aus.push(`<p>${absatz.map(zeile).join('<br>')}</p>`); absatz = []; };
  for (let i = 0; i < Z.length; i++) {
    const z = Z[i], t = z.trim();
    let m;
    if (!t) { zu(); continue; }
    if ((m = /^```\s*(\w*)/.exec(t))) {
      zu();
      const l = [];
      while (++i < Z.length && !/^\s*```\s*$/.test(Z[i])) l.push(Z[i]);
      const art = m[1].toLowerCase(), roh = l.join('\n');
      if (art === 'skizze' || art === 'graph') { try { const o = JSON.parse(roh); aus.push(`<figure class="sbildchen">${art === 'graph' ? graphSvg(o) : skizzeSvg(o.elemente ?? o)}${o.titel ? `<figcaption>${zeile(o.titel)}</figcaption>` : ''}</figure>`); } catch { /* kaputte Skizze: lieber keine als ein Fehler */ } } else aus.push(codeblock(roh, art));
      continue;
    }
    if (/^:::\s*\w+/.test(t) && tiefe < 3) {
      zu();
      const l = [], titel = t.replace(/^:::\s*(\w+)\s*/, '').trim(), art = /^:::\s*(\w+)/.exec(t)[1].toLowerCase();
      while (++i < Z.length && !/^\s*:::\s*$/.test(Z[i])) l.push(Z[i]);
      aus.push(/^(l(ö|oe)sung|tipp)/.test(art) ? `<details class="sloesung"><summary>${esc(titel || (art === 'tipp' ? 'Tipp' : 'Lösung'))}</summary>${absaetze(l.join('\n'), { tiefe: tiefe + 1 })}</details>` : `<div class="skasten merke">${absaetze(l.join('\n'), { tiefe: tiefe + 1 })}</div>`);
      continue;
    }
    if (/^(\$\$|\\\[)/.test(t)) {
      zu();
      let f = t;
      const ende = f[0] === '$' ? /\$\$\s*$/ : /\\\]\s*$/;
      while (!(f.length > 2 && ende.test(f)) && i + 1 < Z.length && Z[i + 1].trim()) f += '\n' + Z[++i];
      aus.push(`<div class="formel">${grosseFormel(f)}</div>`);
      continue;
    }
    if ((m = /^(#{1,5})\s+(.*)/.exec(t))) { zu(); const h = Math.max(2, m[1].length); aus.push(`<h${h}>${zeile(m[2].replace(/#+$/, ''))}</h${h}>`); continue; }
    if (/^(-{3,}|\*{3,})$/.test(t)) { zu(); aus.push('<hr>'); continue; }
    if (t[0] === '>' && tiefe < 3) {
      zu();
      const l = [t.replace(/^>\s?/, '')];
      while (i + 1 < Z.length && Z[i + 1].trim()[0] === '>') l.push(Z[++i].trim().replace(/^>\s?/, ''));
      aus.push(`<div class="skasten ${kastenArt(l[0])}">${absaetze(l.join('\n'), { tiefe: tiefe + 1 })}</div>`);
      continue;
    }
    if (t.includes('|') && /^\s*\|?\s*:?-{2,}/.test(Z[i + 1] ?? '')) {
      zu();
      const k = zellen(t), l = [];
      i++;
      while (i + 1 < Z.length && Z[i + 1].includes('|')) l.push(zellen(Z[++i]));
      aus.push(tabelle(k, l));
      continue;
    }
    if (/^([-•*]|\d+[.)])\s+/.test(t)) {
      zu();
      const zahl = /^\d/.test(t), P = [], start = parseInt(t, 10) || 1;
      for (;; i++) {
        const y = Z[i] ?? '', x = y.trim(), tief = /^\s{2,}/.test(y) && P.length;
        if ((zahl ? /^\d+[.)]\s+/ : /^[-•*]\s+/).test(x) && !tief) P.push([x.replace(/^([-•*]|\d+[.)])\s+/, '')]);
        else if (tief && x) P.at(-1).push(/^[-•*]\s+/.test(x) ? '– ' + x.replace(/^[-•*]\s+/, '') : x);
        else { i--; break; }
        if (i + 1 >= Z.length) break;
      }
      aus.push(`<${zahl ? `ol start="${start}"` : 'ul'}>${P.map(p => `<li>${p.map(zeile).join('<br>')}</li>`).join('')}</${zahl ? 'ol' : 'ul'}>`);
      continue;
    }
    absatz.push(t);
  }
  zu();
  return aus.join('');
}

/**
 * Zu breite Formeln, Tabellen und Programme werden kleiner, bis sie passen. Gemessen wird das Verhältnis, darum gilt es bei jedem Zoom.
 * Wäre ein Programm danach zu klein zum Lesen, bricht es stattdessen um (nur im Lesetext, siehe .bricht).
 * Erst alles zurücksetzen, dann alles messen, dann alles setzen: So rechnet der Browser die Seite nur einmal neu.
 */
export function passeEin(el, mind = .55) {
  const F = [...el.querySelectorAll('.formel,.stabelle,.scode')];
  for (const f of F) { f.style.removeProperty('--k'); f.classList.remove('bricht'); }
  const K = F.map(f => {
    const da = f.clientWidth, will = Math.max(f.scrollWidth, f.firstElementChild?.scrollWidth ?? 0, ...[...f.querySelectorAll('.katex-html,table')].map(x => x.scrollWidth));
    return da && will > da + 1 ? da / will * .985 : 1;
  });
  F.forEach((f, i) => {
    if (K[i] === 1) return;
    if (K[i] < mind && f.matches('.scode')) f.classList.add('bricht');
    f.style.setProperty('--k', Math.max(mind, K[i]).toFixed(3));
  });
}
