// Kalender, Trainingsplan und die Statistikseite
// S.plan: folge = Rhythmus (Kennung des Trainings oder '' für Ruhetag), start = erster Tag davon,
// tage = einzeln festgelegte Tage, war = Tage, die von Hand als "war da" markiert sind
const LEERPLAN = () => ({ folge: [], start: null, tage: {}, war: {} });
const Plan = {
  key(t = Date.now()) { const d = new Date(t), n = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}`; },
  nr: (k) => { const [y, m, d] = k.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / TAG); },
  plus: (k, n) => new Date((Plan.nr(k) + n) * TAG).toISOString().slice(0, 10),
  zeit: (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getTime(); },
  // Was an diesem Tag geplant ist: Kennung oder ''
  fuer(k) {
    const p = S.plan;
    if (k in p.tage) return p.tage[k];
    if (!p.folge.length || k < p.start) return '';
    return p.folge[(Plan.nr(k) - Plan.nr(p.start)) % p.folge.length];
  },
  // Vergangenes festhalten, damit ein neuer Rhythmus alte Tage nicht verändert
  festhalten(bis) {
    const p = S.plan;
    if (!p.folge.length) return;
    for (let k = p.start; k < bis; k = Plan.plus(k, 1)) if (!(k in p.tage)) p.tage[k] = Plan.fuer(k);
  },
  neuerRhythmus(folge, start) {
    Plan.festhalten(start);
    for (const k of Object.keys(S.plan.tage)) if (k >= start) delete S.plan.tage[k];
    S.plan.folge = folge; S.plan.start = folge.length ? start : null;
  },
  // Ruhetag einschieben, alles danach rückt einen Tag weiter
  schieben(k) {
    const p = S.plan;
    if (!p.folge.length) return;
    if (k < p.start) { p.tage[k] = ''; return; }
    const ab = (Plan.nr(k) - Plan.nr(p.start)) % p.folge.length;
    Plan.neuerRhythmus([...p.folge.slice(ab), ...p.folge.slice(0, ab)], k);
    p.start = Plan.plus(k, 1); p.tage[k] = '';
  },
  trainiert: (k) => S.einheiten.filter((e) => Plan.key(e.start) === k),
  stand(k, da = Plan.trainiert(k)) {
    if (da.length || S.plan.war[k]) return 'da';
    if (!Plan.fuer(k)) return '';
    return k < Plan.key() ? 'verpasst' : 'geplant';
  },
  name: (id) => vorlage(id)?.name || 'Training',
  sichern: () => DB.sichern(['kv', 'plan', S.plan]),
};

function vHeute() {
  if (!S.plan.folge.length && !Object.keys(S.plan.tage).some((k) => k >= Plan.key())) return '';
  const k = Plan.key(), heute = Plan.fuer(k), da = Plan.stand(k) === 'da';
  let n = 1; while (n < 15 && !Plan.fuer(Plan.plus(k, n))) n++;
  const als = n < 15 ? `${n === 1 ? 'Morgen' : 'Am ' + new Date(Plan.zeit(Plan.plus(k, n))).toLocaleDateString('de-DE', { weekday: 'long' })} ${esc(Plan.name(Plan.fuer(Plan.plus(k, n))))}` : '';
  return `<button type="button" class="heute" data-a="zumKalender"><b>${da ? 'Heute geschafft' : heute ? `Heute ${esc(Plan.name(heute))}` : 'Heute Ruhetag'}</b><span class="leise">${als}</span>${I.weiter}</button>`;
}

function vKalender() {
  const jetzt = new Date(), heute = Plan.key();
  Z.monat ||= [jetzt.getFullYear(), jetzt.getMonth()];
  const [y, m] = Z.monat, erster = new Date(y, m, 1), anzahl = new Date(y, m + 1, 0).getDate(), nachTag = new Map();
  for (const e of S.einheiten) { const k = Plan.key(e.start); nachTag.set(k, [...(nachTag.get(k) || []), e]); }
  let zellen = '<i></i>'.repeat((erster.getDay() + 6) % 7), soll = 0, ist = 0;
  for (let t = 1; t <= anzahl; t++) {
    const k = Plan.key(new Date(y, m, t, 12)), da = nachTag.get(k) || [], plan = Plan.fuer(k), stand = Plan.stand(k, da);
    if (plan && (k < heute || (k === heute && stand === 'da'))) { soll++; if (stand === 'da') ist++; }
    const text = da.length ? vorlage(da[0].vorlageId)?.name || da[0].name : plan ? Plan.name(plan) : stand === 'da' ? 'Da' : '';
    const wort = { da: 'trainiert', verpasst: 'verpasst', geplant: 'geplant', '': 'nichts geplant' }[stand];
    zellen += `<button type="button" class="${stand} ${k === heute ? 'istheute' : ''}" data-a="tag" data-id="${k}" aria-label="${t}. ${erster.toLocaleDateString('de-DE', { month: 'long' })}, ${wort}${text ? ', ' + esc(text) : ''}">${t}<small>${esc(text.slice(0, 5))}</small></button>`;
  }
  return `<div class="kalkopf"><button type="button" class="rund" data-a="monat" data-w="-1" aria-label="Voriger Monat">${I.zurueck}</button><h3>${erster.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</h3><button type="button" class="rund" data-a="monat" data-w="1" aria-label="Nächster Monat">${I.weiter}</button></div><div class="tage">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((t) => `<span>${t}</span>`).join('')}${zellen}</div><div class="legende"><span class="da">trainiert</span><span class="verpasst">verpasst</span><span class="geplant">geplant</span></div><div class="planzeile"><div>${soll ? `<b>${ist} von ${soll} eingehalten</b><span class="leise">${Math.round((ist / soll) * 100)} % in diesem Monat</span>` : `<b>${S.plan.folge.length ? 'Plan läuft' : 'Noch kein Plan'}</b><span class="leise">${S.plan.folge.length ? 'Hier siehst du, ob du ihn einhältst.' : 'Leg fest, wann du gehen willst.'}</span>`}</div><button type="button" class="neben schmal" data-a="rhythmus">${S.plan.folge.length ? 'Plan ändern' : 'Plan anlegen'}</button></div>`;
}
const kalenderMalen = () => { const el = $('#kalender'); if (el) el.innerHTML = vKalender(); };

function tagOeffnen(k) {
  const titel = new Date(Plan.zeit(k)).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }), heute = Plan.key();
  const inhalt = () => {
    const da = Plan.trainiert(k), plan = Plan.fuer(k), stand = Plan.stand(k, da);
    const satz = { da: plan && da.length ? 'Plan eingehalten.' : 'Du warst trainieren.', verpasst: `${Plan.name(plan)} war geplant, aber du warst nicht da.`, geplant: `${Plan.name(plan)} ist geplant.`, '': k < heute ? 'Kein Training geplant.' : 'Ruhetag.' }[stand];
    return `<div class="formular"><p class="${stand === 'da' ? 'gut' : stand === 'verpasst' ? 'schlecht' : 'leise'}">${esc(satz)}</p>${da.length ? `<div class="liste">${da.map((e) => vEinheitZeile(e).replace('data-a="korrektur"', 'data-b="einheit"')).join('')}</div>` : ''}<h3>${k < heute ? 'Geplant war' : 'Geplant'}</h3><div class="chips"><button type="button" class="chip" data-b="plan" data-id="" aria-pressed="${!plan}">Ruhetag</button>${S.vorlagen.map((v) => `<button type="button" class="chip" data-b="plan" data-id="${v.id}" aria-pressed="${v.id === plan}">${esc(v.name)}</button>`).join('')}</div>${!da.length && k <= heute ? `<button type="button" class="neben" data-b="war">${S.plan.war[k] ? 'Doch nicht trainiert' : 'Ich war trainieren'}</button>` : ''}${k >= heute && plan && S.plan.folge.length && !da.length ? '<button type="button" class="leiser" data-b="schieben">Ruhetag einschieben, der Rest rückt nach</button>' : ''}</div>`;
  };
  const neu = () => { b.$('.binhalt').innerHTML = inhalt(); malen(); };
  const b = blatt(inhalt(), { titel, klick(a, el) {
    if (a === 'einheit') return korrigieren(el.dataset.id, neu);
    if (a === 'plan') S.plan.tage[k] = el.dataset.id;
    if (a === 'war') { if (S.plan.war[k]) delete S.plan.war[k]; else S.plan.war[k] = true; }
    if (a === 'schieben') Plan.schieben(k);
    Plan.sichern(); neu();
  } });
}

function rhythmusBearbeiten() {
  if (!S.vorlagen.length) { hinweis('Leg zuerst im Tab Training ein Training an.'); return; }
  const heute = Plan.key(), gab = S.plan.folge.length > 0;
  let folge = S.plan.folge.slice(), start = heute;
  // Läuft schon ein Plan, beginnt die Liste mit dem, was heute dran ist
  if (gab && S.plan.start <= heute) { const ab = (Plan.nr(heute) - Plan.nr(S.plan.start)) % folge.length; folge = [...folge.slice(ab), ...folge.slice(0, ab)]; } else if (gab) start = S.plan.start;
  const inhalt = () => `<div class="formular"><p class="leise">Tippe deine Tage der Reihe nach an. Nach dem letzten geht es von vorn los.</p>${folge.length ? `<div class="folge">${folge.map((id, i) => `<div><span class="leise">${new Date(Plan.zeit(Plan.plus(start, i))).toLocaleDateString('de-DE', { weekday: 'short' })}</span><b class="${id ? '' : 'leise'}">${id ? esc(Plan.name(id)) : 'Ruhetag'}</b><button type="button" class="rund" data-b="weg" data-id="${i}" aria-label="Tag ${i + 1} entfernen">${I.zu}</button></div>`).join('')}</div>` : ''}<div class="chips">${S.vorlagen.map((v) => `<button type="button" class="chip" data-b="dazu" data-id="${v.id}">+ ${esc(v.name)}</button>`).join('')}<button type="button" class="chip" data-b="dazu" data-id="">+ Ruhetag</button></div><div class="startwahl"><b>Beginnt</b><input type="date" class="text" value="${start}" min="${heute}" aria-label="Erster Tag"></div>${gab ? '<button type="button" class="leiser rot" data-b="loeschen">Plan beenden</button>' : ''}</div>`;
  const b = blatt(inhalt(), { titel: 'Dein Plan', klasse: 'hoch', fuss: '<button type="button" class="haupt" data-b="ok">Plan speichern</button>', async klick(a, el) {
    if (a === 'dazu') { if (folge.length >= 14) return hinweis('Mehr als 14 Tage gehen nicht.'); folge.push(el.dataset.id); }
    if (a === 'weg') folge.splice(+el.dataset.id, 1);
    if (a === 'ok') {
      if (!folge.some(Boolean)) return hinweis('Füge mindestens ein Training hinzu.');
      Plan.neuerRhythmus(folge, start); Plan.sichern(); b.zu(); malen(); return hinweis('Plan gespeichert');
    }
    if (a === 'loeschen') { if (await sicher('Plan beenden?', 'Vergangene Tage bleiben im Kalender.', 'Beenden')) { Plan.neuerRhythmus([], heute); Plan.sichern(); b.zu(); malen(); } return; }
    const el2 = b.$('.binhalt'), oben = el2.scrollTop; el2.innerHTML = inhalt(); el2.scrollTop = oben;
  } });
  b.el.addEventListener('change', (e) => { if (e.target.type !== 'date') return; if (e.target.value >= heute) start = e.target.value; else hinweis('Der Plan kann frühestens heute beginnen.'); b.$('.binhalt').innerHTML = inhalt(); });
}

const KALENDER = {
  monat(el) { const d = new Date(Z.monat[0], Z.monat[1] + +el.dataset.w, 1), w = el.dataset.w; Z.monat = [d.getFullYear(), d.getMonth()]; kalenderMalen(); bewege($('#kalender .tage'), [{ opacity: 0.2, transform: `translateX(${w * 14}px)` }, { opacity: 1, transform: 'none' }], { duration: 200 }); },
  tag: (el) => tagOeffnen(el.dataset.id),
  rhythmus: rhythmusBearbeiten,
  zumKalender() { Z.seite = 'statistik'; Z.monat = null; malen(true); const m = $('#app main'); m.scrollTop = $('#kalender').offsetTop - 90; },
};

// ================= Statistikseite =================
const kurzWeg = (x) => `${satzText(x.punkte[0].satz)} → ${satzText(x.punkte.at(-1).satz)}`;
function vStatistik() {
  const kal = `<h2 class="abschnitt">Kalender</h2><section class="karte" id="kalender">${vKalender()}</section>`;
  if (!S.einheiten.length) return `<main>${kopf('Statistik')}<section class="karte held leerheld"><h2>Noch zu wenig Daten</h2><p class="leise">Nach deinem ersten Training geht es los. Deinen Plan kannst du schon jetzt anlegen.</p></section>${kal}</main>`;
  const jetzt = Date.now(), seit = (t) => S.einheiten.filter((e) => e.start >= t).length, l = entwicklungen(ab3Monate()), mit = l.filter((x) => x.prozent !== null), gesamt = Rechnen.schnitt(mit.map((x) => x.prozent));
  const top = mit.filter((x) => x.prozent >= 0.05).sort((a, b) => b.prozent - a.prozent).slice(0, 3), flop = mit.filter((x) => x.prozent <= -0.05).sort((a, b) => a.prozent - b.prozent).slice(0, 3);
  const block = (titel, x) => (x.length ? `<h2 class="abschnitt">${titel}</h2><section class="karte liste">${x.map((y) => zeileKnopf('uebungDetail', { id: y.id, name: y.u.name, unter: kurzWeg(y), prozent: y.prozent })).join('')}</section>` : '');
  const urteil = gesamt === null ? '' : gesamt >= 0.05 ? 'Du wirst stärker' : gesamt <= -0.05 ? 'Gerade etwas schwächer' : 'Du hältst dein Niveau';
  const held = gesamt === null
    ? '<h2>Noch zu wenig Daten</h2><p class="leise">Sobald du eine Übung dreimal gemacht hast, siehst du hier, ob du stärker wirst.</p>'
    : `<span class="leise">${urteil}</span><strong class="${prozentArt(gesamt)}">${prozentText(gesamt)}</strong><p class="leise">In den letzten 3 Monaten, im Schnitt über ${mehrzahl(mit.length, 'Übung', 'Übungen')}.</p>`;
  return `<main>${kopf('Statistik')}<section class="karte held">${held}<button type="button" class="textknopf" data-a="erklaeren">Wie wird das gerechnet?</button><div class="drei"><div><b>${seit(Rechnen.wochenstart(jetzt))}</b><span>diese Woche</span></div><div><b>${seit(Rechnen.monatsstart(jetzt))}</b><span>dieser Monat</span></div><div><b>${S.einheiten.length}</b><span>gesamt</span></div></div></section>${kal}
  ${block('Größte Steigerungen', top)}${block('Hier wurdest du schwächer', flop)}
  <h2 class="abschnitt">Genauer ansehen</h2><div class="seg" role="group">${[['muskeln', 'Muskeln'], ['uebungen', 'Übungen'], ['trainings', 'Trainings']].map(([w, t]) => `<button type="button" data-a="reiter" data-w="${w}" aria-pressed="${Z.reiter === w}">${t}</button>`).join('')}</div><section class="karte liste" id="statliste">${vStatliste()}</section>
  <h2 class="abschnitt">Letzte Trainings</h2><section class="karte liste">${S.einheiten.slice(-4).reverse().map(vEinheitZeile).join('')}</section>${S.einheiten.length > 4 ? '<button type="button" class="leiser" data-a="alleEinheiten">Alle ansehen</button>' : ''}</main>`;
}

const ZEITEN = [['1', '1 Mon.'], ['3', '3 Mon.'], ['12', '1 Jahr'], ['0', 'Alles']];
const abZeit = (zeit) => { if (zeit === '0') return 0; const d = new Date(); d.setMonth(d.getMonth() - +zeit); return d.getTime(); };
const vZeiten = (zeit) => `<div class="seg" role="group">${ZEITEN.map(([w, t]) => `<button type="button" data-b="zeit" data-id="${w}" aria-pressed="${w === zeit}">${t}</button>`).join('')}</div>`;

// Muskelgruppe oder Training: alle Übungen, sortiert nach besser und schlechter
function gruppenDetail(titel, art, id) {
  let zeit = '3';
  const inhalt = () => {
    const l = entwicklungen(abZeit(zeit), art === 'training' ? id : undefined).filter((x) => art === 'training' || x.u.gruppe === id), schnitt = Rechnen.schnitt(l.map((x) => x.prozent));
    const teil = (t, f) => { const x = l.filter(f).sort((a, b) => nachWert({ name: a.u.name, prozent: a.prozent }, { name: b.u.name, prozent: b.prozent })); return x.length ? `<h3>${t}</h3><div class="liste">${x.map((y) => zeileKnopf('', { id: y.id, name: y.u.name, unter: kurzWeg(y), prozent: y.prozent }).replace('data-a=""', 'data-b="u"')).join('')}</div>` : ''; };
    return `<div class="detail">${vZeiten(zeit)}${l.length ? `<div class="gesamt"><strong class="${prozentArt(schnitt)}">${schnitt === null ? 'Noch zu wenig Daten' : prozentText(schnitt)}</strong><span class="leise">${schnitt === null ? 'Eine Prozentzahl gibt es ab drei Mal derselben Übung.' : 'im Schnitt, jede Übung mit sich selbst verglichen'}</span></div>${teil('Besser geworden', (x) => x.prozent !== null && x.prozent >= 0.05)}${teil('Schlechter geworden', (x) => x.prozent !== null && x.prozent <= -0.05)}${teil('Gleich geblieben', (x) => x.prozent !== null && Math.abs(x.prozent) < 0.05)}${teil('Noch zu wenig Daten', (x) => x.prozent === null)}` : '<p class="leise mitte">In diesem Zeitraum war hier nichts.</p>'}</div>`;
  };
  const b = blatt(inhalt(), { titel, klasse: 'hoch', klick(a, el) { if (a === 'zeit') { zeit = el.dataset.id; b.$('.binhalt').innerHTML = inhalt(); } if (a === 'u') uebungDetail(el.dataset.id, art === 'training' ? id : undefined, zeit); } });
}
// Woran es liegt: Gewicht und Wiederholungen im besten Satz, erstes gegen letztes Mal
function vUnterschied(v) {
  if (v.punkte.length < 2) return '';
  const a = v.punkte[0].satz, b = v.punkte.at(-1).satz;
  const zeile = (name, f, e) => { const d = Rechnen.runden(b[f] - a[f]); return `<div class="zeile"><div><b>${name}</b><span class="leise">${z(a[f])} → ${z(b[f])} ${e}</span></div><em class="${d > 0 ? 'gut' : d < 0 ? 'schlecht' : 'leise'}">${d ? `${d > 0 ? '+' : '−'}${z(Math.abs(d))} ${e}` : 'gleich'}</em></div>`; };
  return `<h3>Was sich geändert hat</h3><div class="liste">${v.art === 'kg' ? zeile('Gewicht', 'kg', 'kg') : ''}${zeile('Wiederholungen', 'wdh', 'Wdh.')}</div>`;
}
