const APPVERSION = '1.2';
const Z = { seite: 'training', vorlage: null, reiter: 'muskeln', monat: null, korrektur: null, korrekturBlatt: null, korrekturWahl: null };
const alsApp = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const inSafari = 'standalone' in navigator && !navigator.standalone;
const vorlage = (id) => S.vorlagen.find((v) => v.id === id);
const pauseVon = (ue) => uebung(ue.uebungId).pause ?? S.einst.pause;
const schrittVon = (ue) => uebung(ue.uebungId).schritt ?? 1;

// ================= Seiten =================
function malen(neu) {
  const app = $('#app'), oben = neu ? 0 : $('main', app)?.scrollTop || 0;
  const seite = Z.vorlage && vorlage(Z.vorlage) ? vVorlage(vorlage(Z.vorlage)) : { training: vTraining, statistik: vStatistik, einstellungen: vEinstellungen }[Z.seite]();
  app.innerHTML = seite + (Z.vorlage ? '' : vLeiste());
  $('main', app).scrollTop = oben;
  if (neu) $('main', app).classList.add('neu');
}
const vLeiste = () => `${S.aktiv ? `<button type="button" class="laeuft" data-a="trainingOeffnen"><i></i><b>${esc(S.aktiv.name)}</b><span data-uhr="band"></span><em>Weiter</em></button>` : ''}<nav aria-label="Bereiche">${[['training', 'Training', I.hantel], ['statistik', 'Statistik', I.kurve], ['einstellungen', 'Einstellungen', I.regler]].map(([s, t, i]) => `<button type="button" data-a="seite" data-w="${s}" ${Z.seite === s ? 'aria-current="page"' : ''}>${i}<span>${t}</span></button>`).join('')}</nav>`;
const kopf = (titel, rechts = '') => `<header class="kopf"><h1>${titel}</h1>${rechts}</header>`;

const HANTELBILD = '<svg class="leerbild" aria-hidden="true" viewBox="0 0 220 96" fill="none" stroke-linecap="round"><path d="M10 88h200" stroke="#3E3F45" stroke-width="2"/><path d="M74 46h72" stroke="#8E8F98" stroke-width="7"/><path d="M58 20v52M162 20v52" stroke="#F4F4F5" stroke-width="13"/><path d="M37 29v34M183 29v34" stroke="#B9B9C0" stroke-width="11"/><path d="M19 46h4M197 46h4" stroke="#8E8F98" stroke-width="7"/></svg>';

function vTraining() {
  const tipp = inSafari ? `<section class="karte tipp"><b>Zuerst auf den Home-Bildschirm</b><p>Tippe in Safari auf Teilen ${I.teilen} und dann auf „Zum Home-Bildschirm“. Öffne Gym danach nur noch über das Symbol, sonst landen deine Trainings an zwei Orten.</p></section>` : '';
  if (!S.vorlagen.length) return `<main class="leerseite">${tipp}<div class="leer">${HANTELBILD}<h1>Bereit, wenn du es bist</h1><p>Leg ein Training an, zum Beispiel Push, und füge deine Übungen hinzu.</p><button type="button" class="haupt" data-a="vorlageNeu">Erstes Training erstellen</button></div></main>`;
  const info = S.vorlagen.map((v) => { const e = S.einheiten.filter((x) => x.vorlageId === v.id); return { v, n: e.length, zuletzt: e.at(-1)?.start || 0 }; });
  // Nur ein Knopf ist hell: das heute geplante Training, sonst das, das am längsten her ist
  const geplant = Plan.stand(Plan.key()) === 'da' ? '' : Plan.fuer(Plan.key()), dran = info.find((x) => x.v.id === geplant && x.v.uebungen.length) || info.filter((x) => x.v.uebungen.length).reduce((a, x) => (!a || x.zuletzt < a.zuletzt ? x : a), null);
  const karten = info.map((x) => {
    const namen = x.v.uebungen.map((u) => uebung(u.uebungId).name).join(', '), laeuft = S.aktiv?.vorlageId === x.v.id;
    const knopf = laeuft ? ['trainingOeffnen', 'Training fortsetzen'] : x.v.uebungen.length ? ['starten', 'Training starten'] : ['vorlage', 'Übungen hinzufügen'];
    return `<section class="karte tkarte"><div class="tkopf"><button type="button" class="toeffnen" data-a="vorlage" data-id="${x.v.id}"><h2>${esc(x.v.name)}</h2><span class="leise">${x.n ? `Zuletzt ${vorWann(x.zuletzt)} · ${x.n} Mal gemacht` : 'Noch nicht gemacht'}</span></button><button type="button" class="rund" data-a="vorlageMenue" data-id="${x.v.id}" aria-label="Mehr zu ${esc(x.v.name)}">${I.mehr}</button></div>${namen ? `<p class="namen">${esc(namen)}</p>` : ''}<button type="button" class="${laeuft || (!S.aktiv && dran?.v.id === x.v.id) ? 'haupt' : 'neben'}" data-a="${knopf[0]}" data-id="${x.v.id}">${knopf[1]}</button></section>`;
  }).join('');
  return `<main>${kopf('Training', `<button type="button" class="rund gross" data-a="vorlageNeu" aria-label="Neues Training anlegen">${I.plus}</button>`)}${tipp}${vHeute()}${erinnerung()}${karten}</main>`;
}

function erinnerung() {
  if (Online.klemmt()) return `<section class="karte sicher"><div><b>Sicherung stockt</b><p class="leise">Deine Daten sind auf dem iPhone, aber noch nicht online.</p></div><button type="button" class="neben" data-a="online">Ansehen</button></section>`;
  if (S.online?.stand && Date.now() - S.online.stand < 14 * TAG) return '';
  const seit = S.einst.letzteSicherung || 0, neu = S.einheiten.filter((e) => e.start > seit);
  if (neu.length < 5 || Date.now() - (seit || neu[0].start) < 14 * TAG || Date.now() < (S.einst.erinnernAb || 0)) return '';
  return `<section class="karte sicher"><div><b>Kurz sichern?</b><p class="leise">${neu.length} Trainings sind noch nicht gesichert.</p></div><button type="button" class="neben" data-a="sichern">Sichern</button><button type="button" class="rund" data-a="spaeter" aria-label="Später erinnern">${I.zu}</button></section>`;
}

function vVorlage(v) {
  const zeilen = v.uebungen.map((u) => `<section class="karte ukarte" data-slot="${u.id}"><div class="ukopf"><div><h3>${esc(uebung(u.uebungId).name)}</h3><span class="leise">${esc(uebung(u.uebungId).gruppe)}${u.ziel ? ` · Ziel ${esc(u.ziel)} Wdh.` : ''}</span></div><button type="button" class="rund" data-a="slotMenue" aria-label="Mehr zu ${esc(uebung(u.uebungId).name)}">${I.mehr}</button></div><div class="saetzezeile"><span>Sätze</span>${zaehler('slotSaetze', u.saetze, 'Satz', u.saetze <= 1)}</div></section>`).join('');
  const nur = v.uebungen.length, laeuft = S.aktiv?.vorlageId === v.id;
  return `<main class="unterseite"><header class="seitenkopf"><button type="button" class="rund" data-a="zurueck" aria-label="Zurück">${I.zurueck}</button><h1>${esc(v.name)}</h1><button type="button" class="rund" data-a="vorlageMenue" data-id="${v.id}" aria-label="Mehr zu ${esc(v.name)}">${I.mehr}</button></header>${nur ? zeilen + `<button type="button" class="leiser" data-a="slotNeu">${I.plus}Übung hinzufügen</button>` : `<div class="leer"><h2>Noch keine Übungen</h2><p>Wähl aus der Liste oder leg eigene an.</p></div>`}</main><footer class="fussleiste">${nur ? `<button type="button" class="haupt" data-a="${laeuft ? 'trainingOeffnen' : 'starten'}" data-id="${v.id}">${laeuft ? 'Training fortsetzen' : 'Training starten'}</button>` : '<button type="button" class="haupt" data-a="slotNeu">Übungen hinzufügen</button>'}</footer>`;
}
const zaehler = (a, n, was, unten) => `<div class="zaehler"><button type="button" data-a="${a}" data-w="-1" aria-label="Ein ${was} weniger" ${unten ? 'disabled' : ''}>${I.minus}</button><b>${n}</b><button type="button" data-a="${a}" data-w="1" aria-label="Ein ${was} mehr">${I.plus}</button></div>`;

// ================= Übungen auswählen =================
// Ergebnis: Liste von Kennungen oder null
function uebungenWaehlen({ mehrere = true, titel = 'Übungen hinzufügen', schon = [] } = {}) {
  let gruppe = '', suche = '';
  const gewaehlt = [];
  const alle = () => { const m = new Map(KATALOG.map((k) => [k.id, k])); for (const u of S.uebungen.values()) m.set(u.id, u); return [...m.values()].filter((u) => !u.weg); };
  const klein = (t) => t.toLocaleLowerCase('de').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const liste = () => {
    const l = alle().filter((u) => (!gruppe || u.gruppe === gruppe) && klein(u.name).includes(klein(suche))).sort((a, b) => a.name.localeCompare(b.name, 'de'));
    const zeile = (u) => { const an = gewaehlt.includes(u.id); return `<div class="wzeile"><button type="button" data-b="u" data-id="${esc(u.id)}" ${mehrere ? `aria-pressed="${an}"` : ''}><span>${esc(u.name)}${schon.includes(u.id) ? '<small>schon dabei</small>' : ''}</span>${mehrere ? `<i>${an ? I.haken : ''}</i>` : ''}</button>${u.eigen ? `<button type="button" class="rund" data-b="eigen" data-id="${esc(u.id)}" aria-label="Mehr zu ${esc(u.name)}">${I.mehr}</button>` : ''}</div>`; };
    const genau = l.some((u) => klein(u.name) === klein(suche.trim()));
    return `${gruppe || suche ? l.map(zeile).join('') : GRUPPEN.map((g) => { const x = l.filter((u) => u.gruppe === g); return x.length ? `<h3>${g}</h3>${x.map(zeile).join('')}` : ''; }).join('')}${genau ? '' : `<button type="button" class="leiser" data-b="neu">${I.plus}${suche.trim() ? `„${esc(suche.trim())}“ anlegen` : 'Eigene Übung anlegen'}</button>`}`;
  };
  const chips = () => ['', ...GRUPPEN.filter((g) => alle().some((u) => u.gruppe === g))].map((g) => `<button type="button" class="chip" data-b="g" data-id="${g}" aria-pressed="${g === gruppe}">${g || 'Alle'}</button>`).join('');
  const b = blatt(`<div class="suchkopf"><label class="suche">${I.lupe}<input type="text" class="text" placeholder="Übung suchen" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="Übung suchen"></label><div class="chips rolle"></div></div><div class="wliste"></div>`, {
    titel, klasse: 'hoch', fuss: mehrere ? '<button type="button" class="haupt" data-b="ok" disabled></button>' : '',
    async klick(a, el) {
      const id = el.dataset.id;
      if (a === 'g') { gruppe = id; neu(true); }
      if (a === 'ok') b.zu(gewaehlt);
      if (a === 'u') { if (!mehrere) return b.zu([id]); const i = gewaehlt.indexOf(id); if (i < 0) gewaehlt.push(id); else gewaehlt.splice(i, 1); el.setAttribute('aria-pressed', i < 0); $('i', el).innerHTML = i < 0 ? I.haken : ''; if (i < 0) bewege($('i', el), [{ transform: 'scale(.5)' }, { transform: 'scale(1.15)' }, { transform: 'none' }], { duration: 260 }); knopf(); }
      if (a === 'neu') { const n = await uebungAnlegen(suche.trim(), gruppe); if (!n) return; if (!mehrere) return b.zu([n]); gewaehlt.push(n); suche = ''; b.$('input').value = ''; gruppe = uebung(n).gruppe; neu(); }
      if (a === 'eigen') menue(uebung(id).name, [['Umbenennen', I.stift, async () => { await umbenennen(id); neu(); }], ['Aus der Liste entfernen', I.weg, async () => { if (await sicher('Aus der Liste entfernen?', 'Dein Verlauf mit dieser Übung bleibt erhalten.', 'Entfernen')) { uebungAendern(id, { weg: true }); const i = gewaehlt.indexOf(id); if (i >= 0) gewaehlt.splice(i, 1); neu(); } }, true]]);
    },
  });
  const knopf = () => { const k = b.$('[data-b=ok]'); if (k) { k.disabled = !gewaehlt.length; k.textContent = gewaehlt.length ? `${mehrzahl(gewaehlt.length, 'Übung', 'Übungen')} hinzufügen` : 'Übungen auswählen'; } };
  const neu = (oben) => { const c = b.$('.chips'), x = c.scrollLeft; c.innerHTML = chips(); c.scrollLeft = x; b.$('.wliste').innerHTML = liste(); if (oben) b.$('.binhalt').scrollTop = 0; knopf(); };
  b.$('input').addEventListener('input', (e) => { suche = e.target.value; neu(true); });
  neu();
  return b.fertig;
}

async function uebungAnlegen(name = '', gruppe = '') {
  let g = gruppe;
  const b = blatt(`<div class="formular"><input type="text" class="text" maxlength="60" autocomplete="off" spellcheck="false" enterkeyhint="done" value="${esc(name)}" placeholder="Name der Übung" aria-label="Name der Übung"><div class="chips">${GRUPPEN.map((x) => `<button type="button" class="chip" data-b="g" data-id="${x}" aria-pressed="${x === g}">${x}</button>`).join('')}</div><button type="button" class="haupt" data-b="ok">Übung anlegen</button></div>`, {
    titel: 'Eigene Übung',
    klick(a, el) {
      if (a === 'g') { g = el.dataset.id; $$('.chip', b.el).forEach((c) => c.setAttribute('aria-pressed', c === el)); return; }
      const n = b.$('input').value.trim();
      if (!n) { hinweis('Gib der Übung einen Namen.'); b.$('input').focus(); return; }
      if (!g) { hinweis('Wähl noch die Muskelgruppe.'); return; }
      const id = 'e-' + neueId();
      sichereUebung({ id, name: n, gruppe: g, eigen: true });
      b.zu(id);
    },
  });
  if (!name) b.$('input').focus({ preventScroll: true });
  return b.fertig;
}
async function umbenennen(id) {
  const n = await textEingabe({ titel: 'Übung umbenennen', wert: uebung(id).name, text: 'Gilt überall. Deine bisherigen Werte bleiben erhalten.' });
  if (n) { uebungAendern(id, { name: n }); allesNeu(); }
}
function allesNeu() { malen(); if (!$('#training').hidden) trainingMalen(); if (Z.korrektur) korrekturMalen(); }

// Gewichtsschritt und Pause je Übung
function uebungEinstellen(id) {
  const inhalt = () => { const u = uebung(id), s = u.schritt ?? 1, p = u.pause ?? null; return `<div class="formular"><h3>Plus und Minus ändern das Gewicht um</h3><div class="chips">${[0.5, 1, 1.25, 2, 2.5, 5].map((x) => `<button type="button" class="chip" data-b="s" data-id="${x}" aria-pressed="${x === s}">${z(x)} kg</button>`).join('')}</div><h3>Pause nach jedem Satz</h3><div class="chips"><button type="button" class="chip" data-b="p" data-id="" aria-pressed="${p === null}">Wie immer (${minSek(S.einst.pause)})</button>${[60, 90, 120, 150, 180, 240, 300].map((x) => `<button type="button" class="chip" data-b="p" data-id="${x}" aria-pressed="${x === p}">${minSek(x)}</button>`).join('')}</div></div>`; };
  const b = blatt(inhalt(), { titel: uebung(id).name, fuss: '<button type="button" class="haupt" data-b="zu">Fertig</button>', klick(a, el) { uebungAendern(id, a === 's' ? { schritt: +el.dataset.id } : { pause: el.dataset.id ? +el.dataset.id : null }); b.$('.binhalt').innerHTML = inhalt(); } });
}

// ================= Laufendes Training und Korrektur =================
// Beide benutzen dieselben Zeilen. k ist 'aktiv' (mit grauen Werten und Haken) oder 'verlauf' (Korrektur).
const einheitVon = (k) => (k === 'aktiv' ? S.aktiv : Z.korrektur);
const wahlVon = (k) => (k === 'aktiv' ? S.aktiv.wahl : Z.korrekturWahl);
const sichereEinheit = (k) => (k === 'aktiv' ? sichereAktiv() : DB.sichern(['einheiten', Z.korrektur.id, Z.korrektur]));

let ALT = new Map();
function altVon(ue) {
  if (!ALT.has(ue.id)) ALT.set(ue.id, Rechnen.letztesMal(S.einheiten, ue.uebungId, S.aktiv.uebungen.filter((u) => u.uebungId === ue.uebungId).indexOf(ue), S.aktiv.start));
  return ALT.get(ue.id);
}
const altWert = (k, ue, i) => (k === 'aktiv' ? altVon(ue)?.saetze.find((s, n) => (s.nr || n + 1) === i + 1) || null : null);

function vUebung(k, ue) {
  const u = uebung(ue.uebungId), a = k === 'aktiv' ? altVon(ue) : null;
  const unter = [a && `Grau: letztes Mal, ${vorWann(a.start)}`, ue.ziel && `Ziel ${esc(ue.ziel)}`].filter(Boolean).join(' · ');
  return `<section class="karte ukarte" data-ue="${ue.id}"><div class="ukopf"><div><h3>${esc(u.name)}</h3><span class="leise">${unter || (k === 'aktiv' ? 'Zum ersten Mal' : esc(u.gruppe))}</span></div><button type="button" class="rund" data-a="ueMenue" aria-label="Mehr zu ${esc(u.name)}">${I.mehr}</button></div><div class="spalten" aria-hidden="true"><span>Satz</span><span>kg</span><span>Wdh.</span><span></span></div><div class="saetze">${ue.saetze.map((s, i) => vSatz(k, ue, s, i)).join('')}</div><div class="saetzezeile"><span>Sätze</span>${zaehler('satzZahl', ue.saetze.length, 'Satz', ue.saetze.length <= 1)}</div></section>`;
}
function vSatz(k, ue, s, i) {
  const a = altWert(k, ue, i), dran = wahlVon(k) === s.id;
  const feld = (f, was) => `<input class="wert" data-f="${f}" type="text" inputmode="${f === 'kg' ? 'decimal' : 'numeric'}" maxlength="7" enterkeyhint="done" autocomplete="off" value="${z(s[f])}" placeholder="${a ? z(a[f]) : '–'}" aria-label="Satz ${i + 1}, ${was}${a ? `, letztes Mal ${z(a[f])}` : ''}">`;
  const pm = (f, was) => `<div class="pm" data-f="${f}"><button type="button" data-pm="-1" aria-label="${was} weniger">${I.minus}</button><button type="button" data-pm="1" aria-label="${was} mehr">${I.plus}</button></div>`;
  const rechts = k === 'aktiv' ? `<button type="button" class="haken" data-a="haken" aria-pressed="${s.fertig}" aria-label="Satz ${i + 1} geschafft">${I.haken}</button>` : `<button type="button" class="haken weg" data-a="satzWeg" aria-label="Satz ${i + 1} löschen">${I.zu}</button>`;
  return `<div class="satz ${dran ? 'dran' : ''} ${s.fertig && k === 'aktiv' ? 'fertig' : ''}" data-satz="${s.id}"><button type="button" class="nr" data-a="satzWahl" aria-label="Satz ${i + 1} auswählen">${i + 1}</button>${feld('kg', 'Gewicht in Kilogramm')}${feld('wdh', 'Wiederholungen')}${rechts}<button type="button" class="smehr" data-a="satzMenue" aria-label="Satz ${i + 1} verschieben oder löschen">${I.mehr}</button>${pm('kg', 'Gewicht')}${pm('wdh', 'Wiederholungen')}</div>`;
}

function trainingMalen(neu) {
  const a = S.aktiv, t = $('#training');
  if (!a) return;
  ALT = new Map();
  const oben = $('main', t)?.scrollTop || 0;
  t.innerHTML = `<header class="tleiste"><button type="button" class="rund" data-a="trainingKlein" aria-label="Training im Hintergrund weiterlaufen lassen">${I.runter}</button><div><b>${esc(a.name)}</b><span class="leise" data-uhr="lauf"></span></div><button type="button" class="haupt schmal" data-a="beenden">Fertig</button></header><main data-k="aktiv">${a.uebungen.map((u) => vUebung('aktiv', u)).join('')}<button type="button" class="leiser" data-a="ueNeu">${I.plus}Übung hinzufügen</button><button type="button" class="leiser rot" data-a="abbrechen">Training abbrechen</button></main><div id="timer"></div>`;
  $('main', t).scrollTop = oben;
  if (neu) $('main', t).classList.add('neu');
  timerMalen();
  uhr();
}
function trainingOeffnen() {
  const t = $('#training');
  if (!S.aktiv) return;
  t.hidden = false; t.classList.remove('weg');
  trainingMalen(true);
  sperren();
  bewege(t, [{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 340 });
  wachBleiben();
  requestAnimationFrame(() => zeigeSatz(S.aktiv?.wahl, 'auto'));
}
function trainingSchliessen() {
  const t = $('#training');
  if (t.hidden) return;
  document.activeElement?.blur();
  const ende = () => { t.hidden = true; t.innerHTML = ''; sperren(); };
  malen();
  const b = bewege(t, [{ transform: 'none' }, { transform: 'translateY(100%)' }], { duration: 240 });
  if (b) b.onfinish = ende; else ende();
  wachLassen();
}

function zeigeSatz(id, art = 'smooth') {
  const r = id && $(`#training [data-satz="${id}"]`);
  if (!r) return;
  const m = $('#training main').getBoundingClientRect(), ue = r.closest('.ukarte').getBoundingClientRect(), b = r.getBoundingClientRect();
  if (b.top < m.top + 60 || b.bottom + 56 > m.bottom) r.closest('main').scrollBy({ top: ue.height < m.height - 30 ? ue.top - m.top - 12 : b.top - m.top - m.height / 3, behavior: ruhig() ? 'auto' : art });
}

// Welcher Satz zu einem Element gehört
function finde(el) {
  const k = el.closest('[data-k]').dataset.k, e = einheitVon(k), ue = e.uebungen.find((u) => u.id === el.closest('[data-ue]').dataset.ue);
  const zeile = el.closest('[data-satz]'), i = zeile ? ue.saetze.findIndex((s) => s.id === zeile.dataset.satz) : -1;
  return { k, e, ue, zeile, i, s: ue.saetze[i] };
}
function waehleSatz(k, id) {
  if (k === 'aktiv') S.aktiv.wahl = id; else Z.korrekturWahl = id;
  for (const r of $$(`[data-k="${k}"] .satz`)) r.classList.toggle('dran', r.dataset.satz === id);
}
function satzAuffrischen(x) {
  const { zeile: r, s, k } = x;
  for (const f of ['kg', 'wdh']) { const i = $(`input[data-f=${f}]`, r); if (i.value !== z(s[f])) i.value = z(s[f]); }
  if (k === 'aktiv') { r.classList.toggle('fertig', s.fertig); $('.haken', r).setAttribute('aria-pressed', s.fertig); }
}

// Plus und Minus: vom neuen Wert, sonst vom grauen, sonst von 0
function zaehle(knopf) {
  const x = finde(knopf), { k, ue, s, i, zeile } = x, f = knopf.closest('.pm').dataset.f, r = +knopf.dataset.pm;
  const basis = s[f] ?? altWert(k, ue, i)?.[f] ?? 0;
  s[f] = Math.min(f === 'kg' ? 9999 : 999, Math.max(0, Rechnen.runden(basis + r * (f === 'kg' ? schrittVon(ue) : 1))));
  if (k === 'aktiv' && s.fertig && s.wdh === 0) s.fertig = false;
  satzAuffrischen(x);
  bewege($(`input[data-f=${f}]`, zeile), [{ transform: `translateY(${r * 7}px)`, opacity: 0.35 }, { transform: 'none', opacity: 1 }], { duration: 150 });
  sichereEinheit(k);
}
const Halten = { uhr: null, knopf: null, schnell: false, geklickt: false };
function halteStart(e) {
  const b = e.target.closest('[data-pm]');
  if (!b || (e.pointerType === 'mouse' && e.button)) return;
  halteStopp();
  Object.assign(Halten, { knopf: b, schnell: false, x: e.clientX, y: e.clientY, zeiger: e.pointerId });
  b.classList.add('druck');
  let n = 0;
  const weiter = () => { if (!b.isConnected) return halteStopp(); Halten.schnell = true; zaehle(b); n++; Halten.uhr = setTimeout(weiter, n < 8 ? 120 : n < 25 ? 65 : 35); };
  Halten.uhr = setTimeout(weiter, 400);
}
function halteStopp() { clearTimeout(Halten.uhr); Halten.knopf?.classList.remove('druck'); Halten.knopf = null; }
document.addEventListener('pointerdown', halteStart);
document.addEventListener('pointerup', (e) => {
  const b = Halten.knopf;
  if (!b || e.pointerId !== Halten.zeiger) return;
  const nah = Math.hypot(e.clientX - Halten.x, e.clientY - Halten.y) < 30, schnell = Halten.schnell;
  halteStopp();
  Halten.geklickt = Date.now();
  if (!schnell && nah) zaehle(b);
});
document.addEventListener('pointercancel', halteStopp);
// Tasten nehmen dem Feld nicht den Fokus weg und öffnen keine Tastatur
document.addEventListener('mousedown', (e) => { if (e.target.closest('[data-pm]')) e.preventDefault(); });
document.addEventListener('contextmenu', (e) => { if (!e.target.closest('input')) e.preventDefault(); });

// Felder: selbst schreiben
document.addEventListener('focusin', (e) => {
  const f = e.target.closest?.('input.wert');
  if (!f) return;
  const x = finde(f);
  waehleSatz(x.k, x.s.id);
  f.dataset.vorher = f.value;
  if (f.value) setTimeout(() => { if (document.activeElement === f) f.select(); }, 30);
  setTimeout(() => insBild(f), 320);
});
document.addEventListener('input', (e) => {
  const f = e.target.closest?.('input.wert');
  if (!f) return;
  const ganz = f.dataset.f === 'wdh', sauber = f.value.replace('.', ',').replace(ganz ? /\D/g : /[^\d,]/g, '').replace(/,(?=.*,)/, '');
  if (sauber !== f.value) f.value = sauber;
  const x = finde(f), v = alsZahl(f.value, ganz);
  if (x.k === 'verlauf' && v === null && f.dataset.vorher) return; // alter Wert bleibt, bis ein neuer dasteht
  x.s[f.dataset.f] = v;
  if (x.k === 'aktiv' && x.s.fertig && (v === null || (ganz && !v))) { x.s.fertig = false; x.zeile.classList.remove('fertig'); $('.haken', x.zeile).setAttribute('aria-pressed', false); }
  sichereEinheit(x.k);
});
document.addEventListener('focusout', (e) => {
  const f = e.target.closest?.('input.wert');
  if (f?.isConnected && f.closest('[data-k]')) { const x = finde(f); if (x.s) satzAuffrischen(x); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input.wert')) e.target.blur(); });

// Nächster offener Satz nach diesem, sonst der erste offene überhaupt
function naechster(e, nach) {
  const alle = e.uebungen.flatMap((u) => u.saetze), i = alle.findIndex((s) => s.id === nach);
  return (alle.slice(i + 1).find((s) => !s.fertig) || alle.find((s) => !s.fertig))?.id || null;
}
function abhaken(el) {
  const x = finde(el), { e, ue, s, i, zeile } = x;
  document.activeElement?.blur?.();
  Ton.bereit();
  if (s.fertig) {
    s.fertig = false;
    if (S.timer?.satz === s.id) timerSetzen(null);
    waehleSatz('aktiv', s.id);
    satzAuffrischen(x); timerMalen(); sichereAktiv();
    return;
  }
  const a = altWert('aktiv', ue, i), kg = s.kg ?? a?.kg ?? null, wdh = s.wdh ?? a?.wdh ?? null;
  if (kg === null || !wdh) {
    waehleSatz('aktiv', s.id); sichereAktiv();
    hinweis(kg === null ? 'Trag noch das Gewicht ein. Mit dem eigenen Körpergewicht 0.' : 'Trag noch die Wiederholungen ein.');
    $(`input[data-f=${kg === null ? 'kg' : 'wdh'}]`, zeile).focus({ preventScroll: true });
    return;
  }
  Object.assign(s, { kg, wdh, fertig: true });
  e.zuletzt = Date.now();
  satzAuffrischen(x);
  bewege($('.haken', zeile), [{ transform: 'scale(.8)' }, { transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 320 });
  const n = naechster(e, s.id);
  waehleSatz('aktiv', n);
  sichereAktiv();
  if (n) {
    const p = pauseVon(ue);
    if (S.einst.pausenTimer) timerSetzen({ ende: Date.now() + p * 1000, dauer: p, satz: s.id, gemeldet: false });
    setTimeout(() => zeigeSatz(n), 260);
    if (S.einst.iphoneTimer) iphoneTimer(p);
  } else timerSetzen(null);
}

function neueSaetze(n) { return Array.from({ length: n }, () => ({ id: neueId(), kg: null, wdh: null, fertig: false })); }
async function starten(id) {
  if (S.aktiv) {
    if (await wahl(`${S.aktiv.name} läuft noch`, 'Beende zuerst das laufende Training.', [['Training fortsetzen', true, 'haupt'], ['Abbrechen', null]])) trainingOeffnen();
    return;
  }
  const v = vorlage(id);
  if (!v?.uebungen.length) return;
  const uebungen = v.uebungen.map((u) => ({ id: neueId(), slot: u.id, uebungId: u.uebungId, ziel: u.ziel || '', saetze: neueSaetze(u.saetze) }));
  S.aktiv = { id: neueId(), vorlageId: v.id, name: v.name, start: Date.now(), zuletzt: null, wahl: uebungen[0].saetze[0].id, vorgabe: form(uebungen), uebungen };
  Ton.bereit();
  sichereAktiv();
  timerSetzen(null);
  navigator.storage?.persist?.();
  Z.vorlage = null; Z.seite = 'training';
  malen();
  trainingOeffnen();
}
const form = (l) => l.map((u) => `${u.uebungId}:${u.saetze.length}`).join('|');
const gefuellt = (s) => s.fertig || s.kg !== null || s.wdh !== null;

async function beenden() {
  const a = S.aktiv, alle = a.uebungen.flatMap((u) => u.saetze.map((s, i) => ({ u, s, i })));
  document.activeElement?.blur?.();
  const halb = alle.filter((x) => !x.s.fertig && gefuellt(x.s)), leer = alle.filter((x) => !gefuellt(x.s));
  if (halb.length) {
    const w = await wahl(`${mehrzahl(halb.length, 'Satz', 'Sätze')} ohne Haken`, 'Du hast etwas eingetragen, aber nicht abgehakt.', [['Abhaken und mitzählen', 'ja', 'haupt'], ['Nicht mitzählen', 'nein'], ['Zurück zum Training', null]]);
    if (!w) return;
    if (w === 'ja') {
      for (const { u, s, i } of halb) {
        const alt = altWert('aktiv', u, i), kg = s.kg ?? alt?.kg ?? null, wdh = s.wdh ?? alt?.wdh ?? null;
        if (kg === null || !wdh) { a.wahl = s.id; sichereAktiv(); trainingMalen(); zeigeSatz(s.id); hinweis(`Bei ${uebung(u.uebungId).name}, Satz ${i + 1}, fehlt noch ein Wert.`); return; }
        Object.assign(s, { kg, wdh, fertig: true });
      }
      sichereAktiv(); trainingMalen();
    }
  }
  if (!alle.some((x) => x.s.fertig)) {
    if (await wahl('Noch kein Satz abgehakt', 'Ohne Haken gibt es nichts zu speichern.', [['Weiter trainieren', null, 'haupt'], ['Training verwerfen', 'weg', 'neben rot']])) verwerfen();
    return;
  }
  if (!halb.length && leer.length && !(await wahl(`Noch ${mehrzahl(leer.length, 'Satz', 'Sätze')} offen`, 'Offene Sätze werden nicht gezählt.', [['Trotzdem fertig', true, 'haupt'], ['Weiter trainieren', null]]))) return;
  const v = vorlage(a.vorlageId), schreiben = [];
  if (v && a.uebungen.length && form(a.uebungen) !== a.vorgabe) {
    const w = await wahl('Training geändert', `Soll „${v.name}“ ab jetzt immer so aussehen?`, [['Nur für heute', 'heute', 'haupt'], ['Auch für die Vorlage', 'immer']]);
    if (!w) return;
    if (w === 'immer') { v.uebungen = a.uebungen.map((u) => ({ id: u.slot || neueId(), uebungId: u.uebungId, saetze: u.saetze.length, ziel: u.ziel || '' })); schreiben.push(['vorlagen', v.id, v]); }
  }
  // Wer vergisst, auf Fertig zu tippen, soll keine 5 Stunden Training haben
  const jetzt = Date.now(), ende = a.zuletzt && jetzt - a.zuletzt > 30 * 60000 ? a.zuletzt : jetzt;
  const einheit = { id: a.id, vorlageId: a.vorlageId, name: v?.name || a.name, start: a.start, ende, uebungen: a.uebungen.map((u) => ({ id: u.id, uebungId: u.uebungId, name: uebung(u.uebungId).name, saetze: u.saetze.map((s, i) => ({ id: s.id, nr: i + 1, kg: s.kg, wdh: s.wdh, fertig: s.fertig })).filter((s) => s.fertig) })).filter((u) => u.saetze.length) };
  S.einheiten.push(einheit);
  S.einheiten.sort((x, y) => x.start - y.start);
  S.aktiv = null; S.timer = null;
  DB.sichern(['einheiten', einheit.id, einheit], ['kv', 'aktiv', undefined], ['kv', 'timer', undefined], ...schreiben);
  trainingSchliessen();
  zusammenfassung(einheit);
}
function verwerfen() {
  S.aktiv = null; S.timer = null;
  DB.sichern(['kv', 'aktiv', undefined], ['kv', 'timer', undefined]);
  trainingSchliessen();
}

function zusammenfassung(e) {
  const v = Rechnen.vergleich(S.einheiten, e), besser = v.filter((x) => !x.neu && x.prozent >= 0.05).sort((a, b) => b.prozent - a.prozent), mehr = v.filter((x) => !x.neu && Math.abs(x.prozent) < 0.05 && x.mehrMenge);
  const saetze = e.uebungen.reduce((n, u) => n + u.saetze.length, 0), nurNeu = v.every((x) => x.neu);
  const zeilen = besser.map((x) => `<div class="zeile"><div><b>${esc(uebung(x.id).name)}</b><span class="leise">${satzText(x.alt)} → ${satzText(x.satz)}</span></div><em class="gut">${prozentText(x.prozent)}</em></div>`).join('') + mehr.map((x) => `<div class="zeile"><div><b>${esc(uebung(x.id).name)}</b><span class="leise">Insgesamt mehr geschafft</span></div><em class="gut">mehr</em></div>`).join('');
  blatt(`<div class="geschafft"><div class="siegel"><svg viewBox="0 0 88 88" width="88" height="88" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="44" cy="44" r="40" stroke="#4A4B51" stroke-width="3"/><circle class="bogen" pathLength="1" cx="44" cy="44" r="40" stroke="#D9DADF" stroke-width="3" transform="rotate(-90 44 44)"/><path class="strich" pathLength="1" d="M29 45.500l10.500 10.500L60 34" stroke="#F4F4F5" stroke-width="5"/></svg></div><h2>${esc(e.name)} geschafft</h2><div class="drei"><div><b>${dauerText(e.ende - e.start)}</b><span>Dauer</span></div><div><b>${saetze}</b><span>${saetze === 1 ? 'Satz' : 'Sätze'}</span></div><div><b>${nurNeu ? '–' : besser.length + mehr.length}</b><span>stärker</span></div></div>${zeilen ? `<h3>Stärker als letztes Mal</h3><div class="liste">${zeilen}</div>` : `<p class="leise mitte">${nurNeu ? 'Das sind deine Startwerte. Beim nächsten Mal siehst du hier, wo du stärker geworden bist.' : 'Diesmal keine neue Steigerung. Auch das gehört dazu.'}</p>`}</div>`, { fuss: '<button type="button" class="haupt" data-b="zu">Schließen</button>', klasse: 'hoch' });
}

// ================= Pausen-Timer =================
function timerSetzen(t) { S.timer = t; DB.sichern(['kv', 'timer', t ?? undefined]); timerMalen(); }
function timerMalen() {
  const el = $('#timer');
  if (!el) return;
  const t = S.timer, alles = S.aktiv && S.aktiv.uebungen.length && S.aktiv.uebungen.every((u) => u.saetze.every((s) => s.fertig));
  const art = t ? (t.gemeldet ? 'vorbei' : 'laeuft') : alles ? 'alles' : '';
  const vorher = el.className;
  el.className = art;
  if (art === 'laeuft') el.innerHTML = `<i class="balken"><u></u></i><button type="button" data-a="timerPlus" data-w="-15" aria-label="15 Sekunden weniger">−15</button><div><b data-uhr="rest"></b><span>Pause</span></div><button type="button" data-a="timerPlus" data-w="15" aria-label="15 Sekunden mehr">+15</button><button type="button" class="ueber" data-a="timerWeg">Überspringen</button>`;
  else if (art === 'vorbei') el.innerHTML = `<div><b>Pause vorbei</b><span data-uhr="seit"></span></div><button type="button" class="ueber" data-a="timerWeg">Okay</button>`;
  else if (art === 'alles') el.innerHTML = '<button type="button" class="haupt" data-a="beenden">Alles geschafft, Training beenden</button>';
  else el.innerHTML = '';
  if (art && vorher !== art) bewege(el, art === 'vorbei' ? [{ transform: 'scale(.98)' }, { transform: 'scale(1.015)' }, { transform: 'none' }] : [{ transform: 'translateY(40%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300 });
  uhr();
}
function uhr() {
  const t = S.timer, jetzt = Date.now(), schreib = (n, x) => { for (const e of $$(`[data-uhr="${n}"]`)) if (e.textContent !== x) e.textContent = x; };
  if (t && !t.gemeldet && jetzt >= t.ende) {
    t.gemeldet = true;
    DB.sichern(['kv', 'timer', t]);
    // Kommt man erst viel später zurück, reicht die Anzeige
    if (S.einst.ton && jetzt - t.ende < 10000) Ton.spiel();
    if ($('#training').hidden) hinweis('Pause vorbei'); else timerMalen();
  }
  if (S.aktiv) {
    const rest = t && !t.gemeldet ? Math.ceil((t.ende - jetzt) / 1000) : 0;
    schreib('lauf', laufzeit(jetzt - S.aktiv.start));
    schreib('band', rest ? `Pause ${minSek(rest)}` : laufzeit(jetzt - S.aktiv.start));
    if (t) {
      schreib('rest', minSek(Math.max(0, rest)));
      const s = Math.floor((jetzt - t.ende) / 1000);
      schreib('seit', s < 3600 ? `seit ${minSek(Math.max(0, s))}` : 'schon länger');
      const u = $('#timer u'); if (u) u.style.transform = `scaleX(${Math.max(0, Math.min(1, (t.ende - jetzt) / 1000 / t.dauer))})`;
    }
  }
}
setInterval(uhr, 250);
function iphoneTimer(sek) { location.href = `shortcuts://run-shortcut?name=${encodeURIComponent('Gym Pause')}&input=text&text=${sek}`; }

let wach = null;
async function wachBleiben() { try { if (navigator.wakeLock && !wach && document.visibilityState === 'visible') { wach = await navigator.wakeLock.request('screen'); wach.addEventListener('release', () => { wach = null; }); if ($('#training').hidden) wachLassen(); } } catch { wach = null; } }
function wachLassen() { wach?.release().catch(() => {}); wach = null; }

// ================= Statistik =================
const ab3Monate = () => { const d = new Date(); d.setMonth(d.getMonth() - 3); return d.getTime(); };
function entwicklungen(ab, vorlageId) {
  const ids = new Set(S.einheiten.filter((e) => e.start >= ab && (!vorlageId || e.vorlageId === vorlageId)).flatMap((e) => e.uebungen.map((u) => u.uebungId)));
  return [...ids].map((id) => ({ id, u: uebung(id), ...Rechnen.verlauf(S.einheiten, id, ab, vorlageId) })).filter((x) => x.punkte.length);
}
const wertEl = (p) => `<em class="${p === null ? 'wenig' : prozentArt(p)}">${p === null ? 'Noch zu wenig Daten' : prozentText(p)}</em>`;
const nachWert = (a, b) => (b.prozent ?? -1e9) - (a.prozent ?? -1e9) || a.name.localeCompare(b.name, 'de');
function statZeilen(art) {
  const ab = ab3Monate();
  if (art === 'trainings') return [...new Map(S.einheiten.filter((e) => e.start >= ab).map((e) => [e.vorlageId, vorlage(e.vorlageId)?.name || e.name]))].map(([id, name]) => { const l = entwicklungen(ab, id); return { id, name, unter: mehrzahl(l.length, 'Übung', 'Übungen'), prozent: Rechnen.schnitt(l.map((x) => x.prozent)) }; }).sort(nachWert);
  const l = entwicklungen(ab);
  if (art === 'muskeln') return GRUPPEN.map((g) => { const x = l.filter((y) => y.u.gruppe === g); return { id: g, name: g, n: x.length, unter: mehrzahl(x.length, 'Übung', 'Übungen'), prozent: Rechnen.schnitt(x.map((y) => y.prozent)) }; }).filter((x) => x.n).sort(nachWert);
  // Bei den Übungen stehen auch ältere, damit man jede wiederfindet
  const alle = new Set(S.einheiten.flatMap((e) => e.uebungen.map((u) => u.uebungId)));
  return [...alle].map((id) => { const x = l.find((y) => y.id === id); return { id, name: uebung(id).name, unter: x ? mehrzahl(x.einheiten.length, 'Mal', 'Mal') + ' gemacht' : 'Länger nicht gemacht', prozent: x ? x.prozent : null }; }).sort(nachWert);
}
const zeileKnopf = (a, x) => `<button type="button" class="zeile" data-a="${a}" data-id="${esc(x.id)}"><div><b>${esc(x.name)}</b><span class="leise">${esc(x.unter)}</span></div>${wertEl(x.prozent)}${I.weiter}</button>`;

const vStatliste = () => statZeilen(Z.reiter).map((x) => zeileKnopf({ uebungen: 'uebungDetail', trainings: 'trainingDetail', muskeln: 'muskelDetail' }[Z.reiter], x)).join('') || '<p class="leise polster">In den letzten 3 Monaten war hier nichts.</p>';
const vEinheitZeile = (e) => `<button type="button" class="zeile" data-a="korrektur" data-id="${e.id}"><div><b>${esc(vorlage(e.vorlageId)?.name || e.name)}</b><span class="leise">${new Date(e.start).toLocaleDateString('de-DE', { weekday: 'short' })} ${datum(e.start)} · ${mehrzahl(e.uebungen.reduce((n, u) => n + u.saetze.length, 0), 'Satz', 'Sätze')} · ${dauerText(e.ende - e.start)}</span></div>${I.weiter}</button>`;

const ERKLAERUNG = 'Aus Gewicht und Wiederholungen schätzt die App, wie viel du ein einziges Mal schaffen würdest. Die Prozentzahl vergleicht dein erstes mit deinem letzten Mal im Zeitraum.';
function erklaeren() {
  blatt(`<div class="text lesen"><p>${ERKLAERUNG}</p><p>Beispiel: 50 kg mit 10 Wiederholungen entsprechen etwa 67 kg für eine Wiederholung.</p><p>Verglichen wird immer nur eine Übung mit sich selbst, jeweils mit dem besten Satz. Mit dem eigenen Körpergewicht zählen die Wiederholungen. Die Gesamtzahl ist der Schnitt aller Übungen, die du mindestens dreimal gemacht hast.</p><p>Nur abgehakte Sätze zählen.</p></div>`, { titel: 'So wird gerechnet' });
}

function uebungDetail(id, vorlageId, zeit = '3') {
  const voll = Rechnen.verlauf(S.einheiten, id, 0, vorlageId);
  if (voll.einheiten.length && voll.einheiten.at(-1).start < ab3Monate()) zeit = '0';
  const b = blatt('', { titel: uebung(id).name, klasse: 'hoch', klick(a, el) { if (a === 'zeit') { zeit = el.dataset.id; zeig(); } if (a === 'einheit') korrigieren(el.dataset.id, zeig); } });
  const zeig = () => {
    const v = Rechnen.verlauf(S.einheiten, id, abZeit(zeit), vorlageId), el = b.$('.binhalt'), oben = el.scrollTop;
    const g = v.punkte.length ? graph(v.punkte, el.clientWidth - 40) : null;
    el.innerHTML = `<div class="detail">${vZeiten(zeit)}${g ? `<div class="grafikkopf"><span class="leise">${v.art === 'kg' ? 'Geschätztes Maximum in kg' : 'Wiederholungen im besten Satz'}</span></div>${g.html}<div class="drei"><div><b class="${v.prozent === null ? 'klein' : prozentArt(v.prozent)}">${v.prozent === null ? 'Noch zu wenig Daten' : prozentText(v.prozent)}</b><span>Veränderung</span></div><div><b>${satzText(v.best.satz)}</b><span>bester Satz</span></div><div><b>${v.art === 'kg' ? `${rund1(v.best.wert)} kg` : `${v.einheiten.length} Mal`}</b><span>${v.art === 'kg' ? 'höchstes Maximum' : 'gemacht'}</span></div></div><p class="leise hinw">${v.art === 'kg' ? ERKLAERUNG : 'Ohne Zusatzgewicht zählen die Wiederholungen im besten Satz. Verglichen wird dein erstes mit deinem letzten Mal im Zeitraum.'}</p>${vUnterschied(v)}<h3>Letzte Einheiten</h3><div class="liste">${v.einheiten.slice(-12).reverse().map((x) => `<button type="button" class="zeile" data-b="einheit" data-id="${x.einheit.id}"><div><b>${datum(x.start)}</b><span class="leise umbruch">${x.saetze.map(satzText).join(', ')}</span></div>${I.weiter}</button>`).join('')}</div>` : '<p class="leise mitte">In diesem Zeitraum hast du die Übung nicht gemacht.</p>'}</div>`;
    el.scrollTop = oben;
    if (g) graphBeleben(el, v.punkte, g.pos, (p) => `${satzText(p.satz)}${v.art === 'kg' ? ` · max. ${rund1(p.wert)} kg` : ''}`);
  };
  zeig();
}
// ================= Vergangene Trainings =================
function alleEinheiten() {
  const inhalt = () => { let m = ''; return S.einheiten.slice().reverse().map((e) => { const n = new Date(e.start).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }), k = n === m ? '' : `<h3>${n}</h3>`; m = n; return k + vEinheitZeile(e).replace('data-a="korrektur"', 'data-b="e"'); }).join(''); };
  const b = blatt(`<div class="liste">${inhalt()}</div>`, { titel: 'Alle Trainings', klasse: 'hoch', klick: (_a, el) => korrigieren(el.dataset.id, () => { b.$('.liste').innerHTML = inhalt(); }) });
}
const fuerFeld = (t) => { const d = new Date(t); return new Date(t - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
function korrigieren(id, danach) {
  const e = S.einheiten.find((x) => x.id === id);
  if (!e) return;
  Z.korrektur = e; Z.korrekturWahl = null;
  const b = blatt('<div data-k="verlauf"></div>', {
    titel: vorlage(e.vorlageId)?.name || e.name, klasse: 'hoch', fuss: '<button type="button" class="haupt" data-b="zu">Fertig</button>',
    async klick(a) { if (a === 'weg' && await sicher('Training löschen?', `${vorlage(e.vorlageId)?.name || e.name} ${vorWann(e.start)}. Das lässt sich nicht rückgängig machen.`, 'Löschen')) { e.uebungen = []; b.zu(); } },
    beiZu() {
      for (const u of e.uebungen) u.saetze = u.saetze.filter((s) => s.kg !== null && s.wdh > 0);
      e.uebungen = e.uebungen.filter((u) => u.saetze.length);
      if (e.uebungen.length) DB.sichern(['einheiten', e.id, e]); else { S.einheiten = S.einheiten.filter((x) => x !== e); DB.sichern(['einheiten', e.id, undefined]); hinweis('Training gelöscht'); }
      S.einheiten.sort((x, y) => x.start - y.start);
      Z.korrektur = null; Z.korrekturBlatt = null;
      malen(); danach?.();
    },
  });
  Z.korrekturBlatt = b;
  b.el.addEventListener('change', (ev) => {
    const f = ev.target.dataset.z;
    if (!f) return;
    const dauer = e.ende - e.start;
    if (f === 'start') {
      const t = new Date(ev.target.value).getTime();
      if (!Number.isFinite(t) || t > Date.now()) { hinweis('Das Datum darf nicht in der Zukunft liegen.'); ev.target.value = fuerFeld(e.start); return; }
      e.start = t; e.ende = t + dauer;
    } else { const m = alsZahl(ev.target.value, true); if (m) e.ende = e.start + m * 60000; ev.target.value = Math.max(1, Math.round((e.ende - e.start) / 60000)); }
    DB.sichern(['einheiten', e.id, e]);
  });
  korrekturMalen();
}
function korrekturMalen() {
  const e = Z.korrektur, b = Z.korrekturBlatt;
  if (!b) return;
  b.$('[data-k]').innerHTML = `<div class="karte felder"><label><span>Datum</span><input type="datetime-local" class="text" data-z="start" value="${fuerFeld(e.start)}"></label><label><span>Dauer in Min.</span><input type="text" inputmode="numeric" maxlength="3" class="text" data-z="dauer" value="${Math.max(1, Math.round((e.ende - e.start) / 60000))}"></label></div>${e.uebungen.map((u) => vUebung('verlauf', u)).join('')}<button type="button" class="leiser" data-a="ueNeu">${I.plus}Übung hinzufügen</button><button type="button" class="leiser rot" data-b="weg">Training löschen</button>`;
}

// ================= Einstellungen =================
function vEinstellungen() {
  const e = S.einst, schalter = (a, an, t) => `<button type="button" class="schalter" role="switch" data-a="${a}" aria-checked="${an}" aria-label="${t}"><i></i></button>`;
  return `<main>${kopf('Einstellungen')}<h2 class="abschnitt">Pause</h2><section class="karte einst"><div class="ezeile"><div><b>Timer in Gym</b><p class="leise">Startet, wenn du einen Satz abhakst.</p></div>${schalter('pausenTimer', e.pausenTimer, 'Timer in Gym')}</div><div class="ezeile"><div><b>Pausenlänge</b></div><div class="zaehler breit"><button type="button" data-a="pause" data-w="-15" aria-label="15 Sekunden weniger" ${e.pause <= 15 ? 'disabled' : ''}>${I.minus}</button><b>${minSek(e.pause)}</b><button type="button" data-a="pause" data-w="15" aria-label="15 Sekunden mehr" ${e.pause >= 900 ? 'disabled' : ''}>${I.plus}</button></div></div>${e.pausenTimer ? `<div class="ezeile"><div><b>Ton am Ende</b></div>${schalter('ton', e.ton, 'Ton am Ende der Pause')}</div>` : ''}<div class="ezeile"><div><b>iPhone-Timer mitstarten</b><p class="leise">Klingelt auch bei gesperrtem Bildschirm.</p></div>${schalter('iphoneTimer', e.iphoneTimer, 'iPhone-Timer mitstarten')}</div><button type="button" class="ezeile" data-a="iphoneAnleitung"><div><b>So richtest du ihn ein</b></div>${I.weiter}</button></section>
  ${e.pausenTimer ? '<p class="leise unterkarte">Der Timer in Gym klingelt nur, solange Gym offen ist. Bei gesperrtem Bildschirm oder in einer anderen App bleibt er meist stumm. Die Restzeit stimmt trotzdem immer.</p>' : ''}
  <h2 class="abschnitt">Automatische Sicherung</h2><section class="karte einst"><button type="button" class="ezeile" data-a="online"><div><b>${S.online ? 'Verbunden' : 'Schlüssel eingeben'}</b><p class="leise${Online.klemmt() ? ' warnt' : ''}" data-online>${esc(Online.zustand())}</p></div>${I.weiter}</button></section>
  <h2 class="abschnitt">Sicherung als Datei</h2><section class="karte einst"><button type="button" class="ezeile" data-a="sichern"><div><b>Jetzt sichern</b><p class="leise">${e.letzteSicherung ? `Zuletzt ${vorWann(e.letzteSicherung)}` : 'Noch nie gesichert'}</p></div>${I.weiter}</button><button type="button" class="ezeile" data-a="einspielen"><div><b>Wiederherstellen</b></div>${I.weiter}</button></section>
  <p class="leise unterkarte">${S.online ? 'Deine Daten liegen auf diesem iPhone und als private Kopie in deinem GitHub-Konto.' : 'Deine Daten liegen nur auf diesem iPhone. Löschst du das Symbol vom Home-Bildschirm, können sie weg sein. Sichere vorher.'}</p><p class="leise version">Gym ${APPVERSION}</p></main><input type="file" id="datei" accept=".json,application/json" hidden>`;
}
function iphoneAnleitung() {
  const s = ['Öffne die App „Kurzbefehle“. Sie ist auf jedem iPhone dabei.', 'Tippe oben rechts auf Plus.', 'Tippe oben auf den Namen, dann auf „Umbenennen“, und schreib genau: <b>Gym Pause</b>', 'Such unten nach „Timer starten“ und tippe es an.', 'Halte in der neuen Zeile die Zahl gedrückt und wähl „Kurzbefehleingabe“.', 'Tippe daneben auf „Minuten“ und stell auf „Sekunden“ um.', 'Tippe oben rechts auf „Fertig“ und komm hierher zurück.', 'Tippe unten auf „Mit 10 Sekunden testen“. Fragt das iPhone nach Erlaubnis, tippe auf „Erlauben“.'];
  blatt(`<div class="text lesen"><p>Nach jedem Haken öffnet sich dann kurz die App „Kurzbefehle“ und startet den echten iPhone-Timer. Zurück kommst du oben links über „Gym“.</p><ol class="schritte">${s.map((x) => `<li><span>${x}</span></li>`).join('')}</ol><p class="leise">Klappt der Test, schalte „iPhone-Timer mitstarten“ ein. Änderst du die Pause später mit −15 oder +15, läuft der iPhone-Timer unverändert weiter.</p></div>`, { titel: 'iPhone-Timer einrichten', klasse: 'hoch', fuss: '<button type="button" class="haupt" data-b="test">Mit 10 Sekunden testen</button>', klick: () => iphoneTimer(10) });
}

async function sichern() {
  const f = Sicherung.datei();
  try {
    if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] });
    else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    }
    S.einst.letzteSicherung = Date.now(); sichereEinst(); malen(); hinweis('Sicherung erstellt');
  } catch (e) { if (e.name !== 'AbortError') hinweis('Das Sichern hat nicht geklappt. Versuch es noch mal.'); }
}
async function einspielen(datei) {
  try {
    const x = Sicherung.lesen(await datei.text()), d = x.daten;
    const ok = await wahl('Sicherung einspielen?', `Sie ist ${Number.isFinite(x.erstellt) ? vorWann(x.erstellt).replace('am ', 'vom ').replace('vor ', 'von vor ').replace(/^(heute|gestern)$/, 'von $1') : 'ohne Datum'} und enthält ${mehrzahl(d.einheiten.length, 'gemachtes Training', 'gemachte Trainings')}. Alles, was jetzt in der App ist (${mehrzahl(S.einheiten.length, 'gemachtes Training', 'gemachte Trainings')}), wird dadurch ersetzt.`, [['Ersetzen', true, 'neben rot'], ['Abbrechen', null]]);
    if (!ok) return;
    const alt = await Sicherung.einspielen(d);
    Z.vorlage = null; malen(true);
    hinweis('Wiederhergestellt', 'Rückgängig', async () => { try { await Sicherung.einspielen(alt); Z.vorlage = null; malen(true); hinweis('Alles wieder wie vorher'); } catch (e) { hinweis(e.message); } });
  } catch (e) { hinweis(e.message); }
}

// ================= Tipps auf Knöpfe =================
const slotVon = (el) => { const v = vorlage(Z.vorlage); return { v, u: v.uebungen.find((x) => x.id === el.closest('[data-slot]').dataset.slot) }; };
const AKTION = {
  ...KALENDER,
  seite(el) { if (Z.seite === el.dataset.w) { $('#app main').scrollTo({ top: 0, behavior: 'smooth' }); return; } Z.seite = el.dataset.w; malen(true); },
  zurueck() { Z.vorlage = null; malen(true); },
  vorlage(el) { Z.vorlage = el.dataset.id; malen(true); },
  async vorlageNeu() {
    const n = await textEingabe({ titel: 'Neues Training', platz: 'zum Beispiel Push', knopf: 'Weiter' });
    if (!n) return;
    const v = { id: neueId(), name: n, pos: Math.max(0, ...S.vorlagen.map((x) => x.pos)) + 1, uebungen: [] };
    S.vorlagen.push(v); sichereVorlage(v);
    navigator.storage?.persist?.();
    Z.vorlage = v.id; malen(true);
  },
  vorlageMenue(el) {
    const v = vorlage(el.dataset.id);
    menue(v.name, [
      !Z.vorlage && ['Übungen bearbeiten', I.hantel, () => { Z.vorlage = v.id; malen(true); }],
      ['Umbenennen', I.stift, async () => { const n = await textEingabe({ titel: 'Training umbenennen', wert: v.name }); if (n) { v.name = n; sichereVorlage(v); if (S.aktiv?.vorlageId === v.id) { S.aktiv.name = n; sichereAktiv(); } malen(); } }],
      ['Kopieren', I.kopie, () => { const k = { ...structuredClone(v), id: neueId(), name: v.name + ' Kopie' }; k.uebungen.forEach((u) => { u.id = neueId(); }); S.vorlagen.splice(S.vorlagen.indexOf(v) + 1, 0, k); ordnen(); Z.vorlage = null; malen(); hinweis('Kopie angelegt'); }],
      !Z.vorlage && S.vorlagen.length > 1 && ['Reihenfolge ändern', I.sortieren, () => sortieren('Reihenfolge', S.vorlagen, (ids) => { S.vorlagen = ids.map(vorlage); ordnen(); malen(); })],
      Z.vorlage && v.uebungen.length > 1 && ['Reihenfolge ändern', I.sortieren, () => slotsSortieren(v)],
      ['Löschen', I.weg, async () => { if (await sicher(`${v.name} löschen?`, 'Deine gemachten Trainings und die Statistik bleiben erhalten.', 'Löschen')) { S.vorlagen = S.vorlagen.filter((x) => x !== v); if (S.plan.folge.includes(v.id)) { const f = S.plan.folge.map((x) => (x === v.id ? '' : x)); Plan.neuerRhythmus(f.some(Boolean) ? f : [], Plan.key()); } for (const k of Object.keys(S.plan.tage)) if (k >= Plan.key() && S.plan.tage[k] === v.id) S.plan.tage[k] = ''; Plan.sichern(); DB.sichern(['vorlagen', v.id, undefined]); Z.vorlage = null; malen(); } }, true],
    ]);
  },
  slotSaetze(el) { const { v, u } = slotVon(el), n = Math.max(1, Math.min(30, u.saetze + +el.dataset.w)); if (n === u.saetze) return; u.saetze = n; sichereVorlage(v); const zl = el.closest('.zaehler'); $('b', zl).textContent = n; bewege($('b', zl), [{ transform: `translateY(${+el.dataset.w * 7}px)`, opacity: 0.3 }, { transform: 'none', opacity: 1 }]); $('button', zl).disabled = n <= 1; },
  async slotNeu() {
    const v = vorlage(Z.vorlage), ids = await uebungenWaehlen({ schon: v.uebungen.map((u) => u.uebungId) });
    if (!ids) return;
    for (const id of ids) v.uebungen.push({ id: neueId(), uebungId: id, saetze: 3, ziel: '' });
    sichereVorlage(v); malen();
    const m = $('#app main'); m.scrollTo({ top: m.scrollHeight, behavior: ruhig() ? 'auto' : 'smooth' });
  },
  slotMenue(el) {
    const { v, u } = slotVon(el), ok = () => { sichereVorlage(v); malen(); };
    menue(uebung(u.uebungId).name, [
      ['Ziel-Wiederholungen', I.ziel, async () => { const t = await textEingabe({ titel: 'Ziel-Wiederholungen', wert: u.ziel, platz: 'zum Beispiel 8 bis 12', text: 'Steht beim Training klein neben der Übung. Leer heißt kein Ziel.', leerOk: true }); if (t !== null) { u.ziel = t.slice(0, 12); ok(); } }],
      ['Pause und Gewichtsschritt', I.uhr, () => uebungEinstellen(u.uebungId)],
      ['Umbenennen', I.stift, () => umbenennen(u.uebungId)],
      ['Gegen andere austauschen', I.tausch, async () => { const x = await uebungenWaehlen({ mehrere: false, titel: 'Austauschen gegen' }); if (x) { u.uebungId = x[0]; ok(); } }],
      v.uebungen.length > 1 && ['Reihenfolge ändern', I.sortieren, () => slotsSortieren(v)],
      ['Entfernen', I.weg, async () => { if (await sicher(`${uebung(u.uebungId).name} entfernen?`, 'Deine alten Werte und die Statistik bleiben erhalten.', 'Entfernen')) { v.uebungen = v.uebungen.filter((x) => x !== u); ok(); } }, true],
    ]);
  },
  starten: (el) => starten(el.dataset.id),
  trainingOeffnen, trainingKlein: trainingSchliessen, beenden,
  async abbrechen() { if (await sicher('Training abbrechen?', 'Alles, was du heute eingetragen hast, geht verloren.', 'Abbrechen und verwerfen').then((x) => x)) verwerfen(); },
  haken: abhaken,
  satzWahl(el) { const x = finde(el); document.activeElement?.blur?.(); waehleSatz(x.k, x.s.id); if (x.k === 'aktiv') sichereAktiv(); },
  async satzZahl(el) {
    const { k, ue } = finde(el);
    if (+el.dataset.w > 0) { if (ue.saetze.length >= 30) return; const s = neueSaetze(1)[0]; if (k === 'verlauf') { s.fertig = true; s.nr = Math.max(0, ...ue.saetze.map((x) => x.nr || 0)) + 1; } ue.saetze.push(s); if (k === 'verlauf' || !S.aktiv.wahl) k === 'aktiv' ? (S.aktiv.wahl = s.id) : (Z.korrekturWahl = s.id); neuZeichnen(k); } else await satzLoeschen(k, ue, ue.saetze.at(-1));
  },
  satzWeg(el) { const { k, ue, s } = finde(el); satzLoeschen(k, ue, s); },
  satzMenue(el) {
    const { k, ue, s, i } = finde(el), schieb = (r) => () => { ue.saetze.splice(i + r, 0, ue.saetze.splice(i, 1)[0]); if (k === 'verlauf') ue.saetze.forEach((x, n) => { x.nr = n + 1; }); neuZeichnen(k); };
    menue(`Satz ${i + 1}`, [i > 0 && ['Nach oben', I.hoch, schieb(-1)], i < ue.saetze.length - 1 && ['Nach unten', I.tief, schieb(1)], ['Satz löschen', I.weg, () => satzLoeschen(k, ue, s), true]]);
  },
  ueMenue(el) {
    const { k, e, ue } = finde(el), name = uebung(ue.uebungId).name, voll = ue.saetze.some(gefuellt);
    menue(name, [
      k === 'aktiv' && ['Pause und Gewichtsschritt', I.uhr, () => uebungEinstellen(ue.uebungId)],
      ['Umbenennen', I.stift, () => umbenennen(ue.uebungId)],
      ['Gegen andere austauschen', I.tausch, async () => {
        if (k === 'aktiv' && voll && !(await sicher('Übung austauschen?', `Die heutigen Einträge bei ${name} werden dabei gelöscht.`, 'Austauschen'))) return;
        const x = await uebungenWaehlen({ mehrere: false, titel: 'Austauschen gegen' });
        if (!x || x[0] === ue.uebungId) return;
        ue.uebungId = x[0]; ue.ziel = ''; if (k === 'aktiv') { ue.saetze = neueSaetze(ue.saetze.length); e.wahl = ue.saetze[0].id; } else ue.name = uebung(x[0]).name;
        neuZeichnen(k);
      }],
      e.uebungen.length > 1 && ['Reihenfolge ändern', I.sortieren, () => sortieren('Reihenfolge', e.uebungen.map((u) => ({ id: u.id, name: uebung(u.uebungId).name })), (ids) => { e.uebungen = ids.map((id) => e.uebungen.find((u) => u.id === id)); neuZeichnen(k); })],
      ['Entfernen', I.weg, async () => {
        if (voll && !(await sicher(`${name} entfernen?`, k === 'aktiv' ? 'Deine heutigen Einträge dazu gehen verloren.' : 'Die Werte aus diesem Training gehen verloren.', 'Entfernen'))) return;
        const dran = ue.saetze.some((s) => s.id === wahlVon(k));
        e.uebungen = e.uebungen.filter((u) => u !== ue);
        if (k === 'aktiv' && dran) e.wahl = naechster(e, null);
        neuZeichnen(k);
      }, true],
    ]);
  },
  async ueNeu(el) {
    const k = el.closest('[data-k]').dataset.k, e = einheitVon(k), ids = await uebungenWaehlen({ schon: e.uebungen.map((u) => u.uebungId) });
    if (!ids) return;
    for (const id of ids) { const s = neueSaetze(k === 'aktiv' ? 3 : 1); if (k === 'verlauf') s.forEach((x, n) => { x.fertig = true; x.nr = n + 1; }); e.uebungen.push({ id: neueId(), uebungId: id, name: uebung(id).name, ziel: '', saetze: s }); }
    if (k === 'aktiv' && !e.wahl) e.wahl = naechster(e, null);
    neuZeichnen(k);
  },
  timerPlus(el) {
    const t = S.timer, w = +el.dataset.w;
    if (!t || t.gemeldet) return;
    t.ende += w * 1000; t.dauer = Math.max(1, t.dauer, Math.ceil((t.ende - Date.now()) / 1000));
    if (t.ende <= Date.now()) timerSetzen(null); else { DB.sichern(['kv', 'timer', t]); uhr(); bewege($('[data-uhr=rest]'), [{ transform: 'scale(1.1)' }, { transform: 'none' }]); }
  },
  timerWeg() { timerSetzen(null); },
  reiter(el) { Z.reiter = el.dataset.w; $$('[data-a=reiter]').forEach((b) => b.setAttribute('aria-pressed', b === el)); $('#statliste').innerHTML = vStatliste(); bewege($('#statliste'), [{ opacity: 0.3, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220 }); },
  erklaeren,
  uebungDetail: (el) => uebungDetail(el.dataset.id),
  trainingDetail: (el) => { const id = el.dataset.id; gruppenDetail($('b', el).textContent, 'training', id); },
  muskelDetail: (el) => gruppenDetail(el.dataset.id, 'muskel', el.dataset.id),
  alleEinheiten, korrektur: (el) => korrigieren(el.dataset.id),
  pause(el) { S.einst.pause = Math.max(15, Math.min(900, S.einst.pause + +el.dataset.w)); sichereEinst(); const zl = el.closest('.zaehler'), b = $$('button', zl); $('b', zl).textContent = minSek(S.einst.pause); b[0].disabled = S.einst.pause <= 15; b[1].disabled = S.einst.pause >= 900; },
  pausenTimer() { S.einst.pausenTimer = !S.einst.pausenTimer; sichereEinst(); if (!S.einst.pausenTimer && S.timer) timerSetzen(null); malen(); },
  ton(el) { S.einst.ton = !S.einst.ton; sichereEinst(); el.setAttribute('aria-checked', S.einst.ton); if (S.einst.ton) Ton.spiel(); },
  iphoneTimer(el) { S.einst.iphoneTimer = !S.einst.iphoneTimer; sichereEinst(); el.setAttribute('aria-checked', S.einst.iphoneTimer); if (S.einst.iphoneTimer) iphoneAnleitung(); },
  iphoneAnleitung, sichern, online: onlineOeffnen,
  einspielen() { $('#datei').click(); },
  spaeter() { S.einst.erinnernAb = Date.now() + 14 * TAG; sichereEinst(); malen(); },
};
function ordnen() { S.vorlagen.forEach((v, i) => { v.pos = i + 1; }); DB.sichern(...S.vorlagen.map((v) => ['vorlagen', v.id, v])); }
const slotsSortieren = (v) => sortieren('Reihenfolge', v.uebungen.map((u) => ({ id: u.id, name: uebung(u.uebungId).name })), (ids) => { v.uebungen = ids.map((id) => v.uebungen.find((u) => u.id === id)); sichereVorlage(v); malen(); });
function neuZeichnen(k) { sichereEinheit(k); if (k === 'aktiv') trainingMalen(); else korrekturMalen(); }
async function satzLoeschen(k, ue, s) {
  const e = einheitVon(k);
  if (ue.saetze.length <= 1) { hinweis('Ein Satz muss bleiben. Über das Menü der Übung kannst du sie ganz entfernen.'); return; }
  if (gefuellt(s) && (k === 'aktiv' || s.kg !== null || s.wdh !== null) && !(await sicher(`Satz ${ue.saetze.indexOf(s) + 1} löschen?`, 'Darin steht schon etwas.', 'Löschen'))) return;
  const war = wahlVon(k) === s.id;
  ue.saetze = ue.saetze.filter((x) => x !== s);
  if (k === 'aktiv' && war) e.wahl = ue.saetze.find((x) => !x.fertig)?.id || naechster(e, null);
  neuZeichnen(k);
}

document.addEventListener('click', (e) => {
  const pm = e.target.closest('[data-pm]');
  // Tipps werden schon beim Loslassen gezählt. Hier landen nur Bedienhilfen wie VoiceOver und Tastatur.
  if (pm) { if (Date.now() - (Halten.geklickt || 0) > 700) zaehle(pm); return; }
  const el = e.target.closest('[data-a]');
  if (el && !el.disabled && AKTION[el.dataset.a]) AKTION[el.dataset.a](el);
});
document.addEventListener('change', (e) => { if (e.target.id === 'datei' && e.target.files[0]) { const f = e.target.files[0]; e.target.value = ''; einspielen(f); } });

// ================= Tastatur: alles bleibt über ihr sichtbar =================
function insBild(f) {
  if (document.activeElement !== f) return;
  const r = f.closest('.satz') || f, m = f.closest('main, .binhalt');
  if (!m) return;
  const a = r.getBoundingClientRect(), b = m.getBoundingClientRect();
  if (a.top < b.top + 8 || a.bottom > b.bottom - 8) m.scrollBy({ top: a.top - b.top - (b.height - a.height) / 2, behavior: ruhig() ? 'auto' : 'smooth' });
}
if (window.visualViewport) {
  const vv = visualViewport, w = document.documentElement;
  const passt = () => {
    const auf = w.clientHeight - vv.height > 120 && vv.scale < 1.05;
    w.classList.toggle('tastatur', auf);
    w.style.setProperty('--h', auf ? vv.height + 'px' : '100%');
    w.style.setProperty('--t', auf ? vv.offsetTop + 'px' : '0px');
    if (auf && document.activeElement?.tagName === 'INPUT') setTimeout(() => insBild(document.activeElement), 60);
    if (!auf && (window.scrollY || vv.offsetTop)) window.scrollTo(0, 0);
  };
  vv.addEventListener('resize', passt);
  vv.addEventListener('scroll', passt);
}

// ================= Start, Rückkehr, neue Version =================
// Eine neue Version wird nur benutzt, wenn kein Training läuft und nichts offen ist
function neueVersion() {
  const c = navigator.serviceWorker?.controller;
  if (!c || S.aktiv || Z.vorlage || $('#blaetter').children.length) return;
  const k = new MessageChannel();
  k.port1.onmessage = (e) => { if (e.data === true && !S.aktiv && !$('#blaetter').children.length) location.reload(); };
  c.postMessage('wechseln', [k.port2]);
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  uhr();
  if (!$('#training').hidden) wachBleiben(); else if (!$('#blaetter').children.length) malen();
  neueVersion();
  Online.bald(300);
  navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {});
});
DB.beiFehler = () => hinweis('Speichern hat nicht geklappt. Ist noch Platz auf dem iPhone?', 'Noch mal', () => DB.schreiben());

(async () => {
  try { await DB.laden(); } catch (e) {
    $('#app').innerHTML = '<main class="leerseite"><div class="leer"><h1>Daten nicht erreichbar</h1><p>Schließ die App ganz und öffne sie noch mal. Deine Daten wurden nicht verändert.</p><button type="button" class="haupt">Neu laden</button></div></main>';
    $('#app .haupt').onclick = () => location.reload();
    return;
  }
  malen(true);
  Online.bald(800);
  if (S.aktiv) trainingOeffnen();
  navigator.storage?.persist?.();
  if ('serviceWorker' in navigator) {
    neueVersion();
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  }
})();
