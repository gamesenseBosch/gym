// Bausteine: Symbole, Blätter von unten, Menüs, Rückfragen, Sortieren, Graph, Ton
const $ = (s, e = document) => e.querySelector(s);
const $$ = (s, e = document) => [...e.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = (d, g = 22, b = 1.8) => `<svg aria-hidden="true" width="${g}" height="${g}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${b}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  hantel: svg('<path d="M8.500 12h7M6.500 6.500v11M17.500 6.500v11M3.500 9v6M20.500 9v6"/>', 25),
  kurve: svg('<path d="M4 17l5.500-6 4 3.500L20 7M15 7h5v5"/>', 25),
  regler: svg('<path d="M4 8h8M17 8h3M4 16h3M12 16h8"/><circle cx="14.500" cy="8" r="2.500"/><circle cx="9.500" cy="16" r="2.500"/>', 25),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 22, 2),
  minus: svg('<path d="M5 12h14"/>', 22, 2),
  zu: svg('<path d="M6 6l12 12M18 6L6 18"/>', 20, 2),
  haken: svg('<path d="M5 12.500l4.500 4.500L19 7.500"/>', 24, 2.6),
  mehr: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><circle cx="5.500" cy="12" r="1.700"/><circle cx="12" cy="12" r="1.700"/><circle cx="18.500" cy="12" r="1.700"/></svg>',
  zurueck: svg('<path d="M14.500 5L8 12l6.500 7"/>', 24, 2),
  weiter: svg('<path d="M9.500 6l5.500 6-5.500 6"/>', 18, 2),
  runter: svg('<path d="M6 9.500l6 6 6-6"/>', 24, 2),
  stift: svg('<path d="M15 5.500l3.500 3.500L8.500 19H5v-3.500z"/>', 21),
  kopie: svg('<rect x="8.500" y="8.500" width="11" height="11" rx="3"/><path d="M15.500 5.500a2 2 0 0 0-2-1h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 1 2"/>', 21),
  sortieren: svg('<path d="M8 5v14M4.500 8.500L8 5l3.500 3.500M16 19V5M12.500 15.500L16 19l3.500-3.500"/>', 21),
  tausch: svg('<path d="M4.500 8.500h14M15 5l3.500 3.500L15 12M19.500 15.500h-14M9 12l-3.500 3.500L9 19"/>', 21),
  weg: svg('<path d="M5 7.500h14M9.500 7.500V5h5v2.500M7 7.500l.8 11.500h8.400L17 7.500"/>', 21),
  ziel: svg('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>', 21),
  uhr: svg('<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>', 21),
  hoch: svg('<path d="M12 19V5M6.500 10.500L12 5l5.500 5.500"/>', 21),
  tief: svg('<path d="M12 5v14M6.500 13.500L12 19l5.500-5.500"/>', 21),
  griff: svg('<path d="M5 9h14M5 15h14"/>', 22),
  lupe: svg('<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4 4"/>', 20),
  teilen: svg('<path d="M12 15V4M8 7.500L12 4l4 3.500M7 11H5.500v8.500h13V11H17"/>', 21),
};

const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const bewege = (el, bilder, opt) => { if (el && !ruhig() && el.animate) return el.animate(bilder, { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)', ...opt }); };

// ---------- Zahlen und Zeiten ----------
const z = (v) => (v === null || v === undefined ? '' : String(v).replace('.', ','));
function alsZahl(t, ganz) {
  const x = String(t).replace(/\s/g, '').replace('.', ',');
  if (!/^\d*(,\d*)?$/.test(x) || !/\d/.test(x)) return null;
  const n = parseFloat(x.replace(',', '.'));
  return ganz ? Math.min(999, Math.floor(n)) : Math.min(9999, Rechnen.runden(n));
}
const rund1 = (v) => (Math.round(v * 10) / 10).toLocaleString('de-DE', { maximumFractionDigits: 1 });
const prozentText = (p) => { const r = Math.round(p * 10) / 10; return (r > 0 ? '+' : r < 0 ? '−' : '') + rund1(Math.abs(r)) + ' %'; };
const prozentArt = (p) => (p === null ? 'leise' : p >= 0.05 ? 'gut' : p <= -0.05 ? 'schlecht' : '');
const minSek = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const laufzeit = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600); return h ? `${h}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : minSek(s); };
const dauerText = (ms) => { const m = Math.max(1, Math.round(ms / 60000)); return m < 60 ? `${m} Min.` : `${Math.floor(m / 60)} Std. ${m % 60 ? (m % 60) + ' Min.' : ''}`.trim(); };
const datum = (t, jahr) => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', ...(jahr || new Date(t).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
function vorWann(t) {
  const tag = (x) => { const d = new Date(x); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / TAG; };
  const n = tag(Date.now()) - tag(t);
  return n <= 0 ? 'heute' : n === 1 ? 'gestern' : n < 14 ? `vor ${n} Tagen` : `am ${datum(t)}`;
}
const mehrzahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
const satzText = (s) => (s.kg > 0 ? `${z(s.kg)} kg × ${s.wdh}` : `${s.wdh} Wdh.`);

// ---------- Kurzer Hinweis oben ----------
let hinweisUhr;
function hinweis(text, knopf, f) {
  const h = $('#hinweis');
  h.innerHTML = `<span>${esc(text)}</span>${knopf ? `<button type="button">${esc(knopf)}</button>` : ''}`;
  if (knopf) $('button', h).onclick = () => { h.classList.remove('an'); f(); };
  h.classList.add('an');
  clearTimeout(hinweisUhr);
  hinweisUhr = setTimeout(() => h.classList.remove('an'), knopf ? 9000 : 3200);
}

// ---------- Blatt von unten ----------
// klick(name, element, blatt) bekommt jeden Tipp auf [data-b]. Ergebnis kommt als Promise über blatt.fertig.
function blatt(inhalt, { titel = '', klasse = '', klick, beiZu, fuss = '' } = {}) {
  const h = document.createElement('div');
  h.className = 'huelle';
  h.innerHTML = `<div class="dunkel" data-b="zu"></div><section class="blatt ${klasse}" role="dialog" aria-modal="true" aria-label="${esc(titel) || 'Auswahl'}" tabindex="-1"><header class="bkopf"><i></i>${titel ? `<h2>${esc(titel)}</h2><button type="button" class="rund" data-b="zu" aria-label="Schließen">${I.zu}</button>` : ''}</header><div class="binhalt">${inhalt}</div>${fuss ? `<footer class="bfuss">${fuss}</footer>` : ''}</section>`;
  const b = { el: h, $: (s) => $(s, h), zuGemacht: false };
  b.fertig = new Promise((r) => { b.loese = r; });
  const vorher = document.activeElement;
  b.zu = (wert = null) => {
    if (b.zuGemacht) return;
    b.zuGemacht = true;
    if (h.contains(document.activeElement)) document.activeElement.blur();
    h.classList.add('weg');
    setTimeout(() => h.remove(), ruhig() ? 0 : 240);
    sperren();
    if (vorher?.isConnected && vorher.tagName === 'BUTTON') vorher.focus({ preventScroll: true });
    beiZu?.(wert);
    b.loese(wert);
  };
  h.addEventListener('click', (e) => {
    const k = e.target.closest('[data-b]');
    if (!k || b.zuGemacht) return;
    if (k.dataset.b === 'zu') b.zu(); else klick?.(k.dataset.b, k, b);
  });
  h.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); b.zu(); } });
  // Am Kopf nach unten ziehen schließt
  const kopf = $('.bkopf', h), bl = $('.blatt', h);
  kopf.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    const y = e.clientY; let d = 0;
    kopf.setPointerCapture(e.pointerId);
    bl.style.transition = 'none';
    const zieh = (m) => { d = Math.max(0, m.clientY - y); bl.style.transform = `translateY(${d}px)`; };
    const los = () => { kopf.removeEventListener('pointermove', zieh); bl.style.transition = ''; bl.style.transform = ''; if (d > 90) b.zu(); };
    kopf.addEventListener('pointermove', zieh);
    kopf.addEventListener('pointerup', los, { once: true });
    kopf.addEventListener('pointercancel', () => { d = 0; los(); }, { once: true });
  });
  $('#blaetter').append(h);
  sperren();
  bl.focus({ preventScroll: true });
  return b;
}
// Was hinter einem Blatt liegt, ist nicht antippbar
function sperren() {
  const offen = $$('#blaetter>.huelle:not(.weg)');
  $('#app').inert = offen.length > 0 || !$('#training').hidden;
  $('#training').inert = offen.length > 0;
  offen.forEach((h, i) => { h.inert = i < offen.length - 1; });
}

const menue = (titel, punkte) => {
  const l = punkte.filter(Boolean);
  blatt(`<div class="menue">${l.map((p, i) => `<button type="button" data-b="${i}" class="${p[3] ? 'rot' : ''}">${p[1]}<span>${esc(p[0])}</span></button>`).join('')}</div>`, { titel, klick: (i, _e, b) => { b.zu(); l[i][2](); } });
};

// Rückfrage mit Knöpfen: [Text, Wert, Stil]
const wahl = (titel, text, knoepfe) => blatt(`<div class="frage"><h2>${esc(titel)}</h2>${text ? `<p>${esc(text)}</p>` : ''}<div class="knoepfe">${knoepfe.map((k, i) => `<button type="button" data-b="${i}" class="${k[2] || 'neben'}">${esc(k[0])}</button>`).join('')}</div></div>`, { klasse: 'klein', klick: (i, _e, b) => b.zu(knoepfe[i][1]) }).fertig;
const sicher = (titel, text, ja) => wahl(titel, text, [[ja, true, 'neben rot'], ['Abbrechen', null]]);

function textEingabe({ titel, wert = '', platz = '', knopf = 'Speichern', text = '', leerOk = false }) {
  const b = blatt(`<div class="formular"><input type="text" class="text" maxlength="60" autocomplete="off" autocapitalize="sentences" spellcheck="false" enterkeyhint="done" value="${esc(wert)}" placeholder="${esc(platz)}" aria-label="${esc(titel)}">${text ? `<p class="leise">${esc(text)}</p>` : ''}<button type="button" class="haupt" data-b="ok">${esc(knopf)}</button></div>`, { titel, klick: () => ok() });
  const f = b.$('input');
  const ok = () => { const v = f.value.trim(); if (!v && !leerOk) { f.focus(); bewege(f, [{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }]); return; } b.zu(v); };
  f.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
  f.focus({ preventScroll: true });
  f.setSelectionRange(wert.length, wert.length);
  return b.fertig;
}

// ---------- Reihenfolge ändern: am Griff ziehen ----------
function sortieren(titel, liste, fertig) {
  const l = [...liste]; // [{id, name}]
  const zeilen = () => `<div class="sortier">${l.map((x) => `<div class="szeile" data-id="${esc(x.id)}"><span>${esc(x.name)}</span><button type="button" class="griff" aria-label="${esc(x.name)} verschieben. Mit Pfeiltasten hoch oder runter.">${I.griff}</button></div>`).join('')}</div>`;
  const b = blatt(zeilen(), { titel, fuss: '<button type="button" class="haupt" data-b="zu">Fertig</button>' });
  const el = b.$('.binhalt'), H = 62;
  const setze = (von, nach) => { if (von === nach) return; l.splice(nach, 0, ...l.splice(von, 1)); fertig(l.map((x) => x.id)); };
  el.addEventListener('pointerdown', (e) => {
    const g = e.target.closest('.griff');
    if (!g) return;
    e.preventDefault();
    const alle = $$('.szeile', el), zeile = g.closest('.szeile'), von = alle.indexOf(zeile), y = e.clientY, oben = el.scrollTop;
    let nach = von;
    g.setPointerCapture(e.pointerId);
    zeile.classList.add('zieht');
    const zieh = (m) => {
      const r = el.getBoundingClientRect();
      if (m.clientY > r.bottom - 40) el.scrollTop += 8; else if (m.clientY < r.top + 40) el.scrollTop -= 8;
      const d = m.clientY - y + el.scrollTop - oben;
      zeile.style.transform = `translateY(${d}px) scale(1.02)`;
      nach = Math.max(0, Math.min(l.length - 1, von + Math.round(d / H)));
      alle.forEach((a, i) => { if (a !== zeile) a.style.transform = i > von && i <= nach ? `translateY(${-H}px)` : i < von && i >= nach ? `translateY(${H}px)` : ''; });
    };
    const los = () => { g.removeEventListener('pointermove', zieh); setze(von, nach); const s = el.scrollTop; el.innerHTML = zeilen(); el.scrollTop = s; };
    g.addEventListener('pointermove', zieh);
    g.addEventListener('pointerup', los, { once: true });
    g.addEventListener('pointercancel', () => { nach = von; los(); }, { once: true });
  });
  el.addEventListener('keydown', (e) => {
    const g = e.target.closest('.griff'), r = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!g || !r) return;
    e.preventDefault();
    const von = $$('.griff', el).indexOf(g), nach = von + r;
    if (nach < 0 || nach >= l.length) return;
    setze(von, nach); el.innerHTML = zeilen(); $$('.griff', el)[nach].focus();
  });
}

// ---------- Graph ----------
// punkte: [{start, wert, satz}]. Nach dem Einfügen graphBeleben(element, punkte, text) aufrufen.
function graph(punkte, B) {
  const H = 190, li = 6, re = 12, ob = 22, un = 28;
  const werte = punkte.map((p) => p.wert), hi0 = Math.max(...werte), lo0 = Math.min(...werte), sp0 = hi0 - lo0 || Math.max(2, hi0 * 0.1);
  const schritt = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000, 2000].find((s) => sp0 / s <= 2.5) || 5000;
  const lo = Math.max(0, Math.floor((lo0 - sp0 * 0.08) / schritt) * schritt), hi = Math.max(lo + schritt, Math.ceil((hi0 + sp0 * 0.08) / schritt) * schritt);
  const t0 = punkte[0].start, t1 = punkte.at(-1).start, x = (t) => (t1 === t0 ? B / 2 : li + 6 + ((t - t0) / (t1 - t0)) * (B - li - re - 6)), y = (v) => ob + ((hi - v) / (hi - lo)) * (H - ob - un);
  const pos = punkte.map((p) => [x(p.start), y(p.wert)]), d = pos.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
  let linien = '';
  for (let v = lo; v <= hi + 1e-9; v += schritt) linien += `<path d="M0 ${y(v).toFixed(1)}H${B}" stroke="rgba(255,255,255,.07)"/><text x="0" y="${(y(v) - 5).toFixed(1)}">${rund1(v)}</text>`;
  const ende = pos.at(-1);
  return { pos, html: `<div class="graph" style="height:${H}px"><svg role="img" aria-label="Verlauf von ${rund1(punkte[0].wert)} bis ${rund1(punkte.at(-1).wert)}, ${punkte.length} Einheiten" width="${B}" height="${H}" viewBox="0 0 ${B} ${H}"><defs><linearGradient id="gf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6C98FF" stop-opacity=".22"/><stop offset="1" stop-color="#6C98FF" stop-opacity="0"/></linearGradient></defs>${linien}${punkte.length > 1 ? `<path class="gflaeche" d="${d}L${ende[0]} ${H - un}L${pos[0][0]} ${H - un}Z" fill="url(#gf)"/><path class="glinie" pathLength="1" d="${d}" fill="none" stroke="#6C98FF" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` : ''}<path class="gzeiger" d="M0 ${ob - 8}V${H - un}" stroke="rgba(255,255,255,.3)" visibility="hidden"/><circle class="gpunkt" cx="${ende[0]}" cy="${ende[1]}" r="5" fill="#6C98FF" stroke="#2A2B2F" stroke-width="2"/><text x="0" y="${H - 6}">${t0 === t1 ? '' : esc(datum(t0))}</text><text x="${t0 === t1 ? B / 2 : B}" y="${H - 6}" text-anchor="${t0 === t1 ? 'middle' : 'end'}">${esc(datum(t1))}</text></svg><div class="gtipp" hidden></div></div>` };
}
function graphBeleben(el, punkte, pos, text) {
  const g = $('.graph', el), tipp = $('.gtipp', el), zeiger = $('.gzeiger', el), punkt = $('.gpunkt', el);
  const zeig = (e) => {
    const r = g.getBoundingClientRect(), x = e.clientX - r.left;
    let i = 0;
    pos.forEach((p, k) => { if (Math.abs(p[0] - x) < Math.abs(pos[i][0] - x)) i = k; });
    zeiger.setAttribute('transform', `translate(${pos[i][0]})`); zeiger.setAttribute('visibility', 'visible');
    punkt.setAttribute('cx', pos[i][0]); punkt.setAttribute('cy', pos[i][1]);
    tipp.hidden = false;
    tipp.innerHTML = `<b>${esc(text(punkte[i]))}</b>${esc(datum(punkte[i].start, true))}`;
    const b = tipp.offsetWidth;
    tipp.style.left = Math.max(0, Math.min(r.width - b, pos[i][0] - b / 2)) + 'px';
    tipp.style.top = (pos[i][1] > 84 ? pos[i][1] - 62 : pos[i][1] + 16) + 'px';
  };
  g.addEventListener('pointerdown', zeig);
  g.addEventListener('pointermove', zeig);
}

// ---------- Ton ----------
const Ton = {
  ctx: null,
  // iOS erlaubt Ton nur nach einem Tipp, deshalb wird er beim Abhaken vorbereitet
  bereit() {
    try {
      if (!Ton.ctx) {
        try { if (navigator.audioSession) navigator.audioSession.type = 'transient'; } catch { /* ältere Version */ }
        Ton.ctx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (Ton.ctx.state !== 'running') Ton.ctx.resume();
    } catch { /* ohne Ton weiter */ }
  },
  async spiel() {
    try {
      Ton.bereit();
      if (Ton.ctx.state !== 'running') await Ton.ctx.resume();
      const t = Ton.ctx.currentTime + 0.03;
      [[0, 784], [0.2, 988], [0.4, 1319]].forEach(([d, f]) => {
        const o = Ton.ctx.createOscillator(), g = Ton.ctx.createGain();
        o.frequency.value = f; o.type = 'triangle';
        g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.5, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.5);
        o.connect(g).connect(Ton.ctx.destination); o.start(t + d); o.stop(t + d + 0.55);
      });
    } catch { /* ohne Ton weiter */ }
  },
};
