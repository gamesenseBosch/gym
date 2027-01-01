// Speicher: alles liegt in IndexedDB auf diesem Gerät und zusätzlich im Arbeitsspeicher (S).
const FORMAT = 1; // Version des Datenformats. Bei Änderungen erhöhen und in SCHRITTE einen Umbau ergänzen.
// SCHRITTE[1] baut Daten von Format 1 auf 2 um, und so weiter. Nie etwas löschen.
const SCHRITTE = {};
const VORGABEN = { pause: 180, pausenTimer: false, ton: true, iphoneTimer: false, letzteSicherung: null, erinnernAb: null };

const S = { uebungen: new Map(), vorlagen: [], einheiten: [], aktiv: null, timer: null, online: null, plan: { folge: [], start: null, tage: {}, war: {} }, einst: { ...VORGABEN } };
const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const DB = {
  db: null,
  offen: new Map(), // noch nicht bestätigte Änderungen
  lauf: 0,
  beiFehler: () => {},

  oeffnen() {
    return new Promise((ok, nein) => {
      const r = indexedDB.open('gym', 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        for (const n of ['uebungen', 'vorlagen', 'einheiten']) if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, { keyPath: 'id' });
        if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
      };
      r.onsuccess = () => {
        DB.db = r.result;
        DB.db.onclose = () => { DB.db = null; };
        DB.db.onversionchange = () => { DB.db?.close(); DB.db = null; };
        ok();
      };
      r.onerror = () => nein(r.error);
    });
  },

  async laden() {
    await DB.oeffnen();
    const t = DB.db.transaction(['uebungen', 'vorlagen', 'einheiten', 'kv']);
    const hol = (n, f = 'getAll', ...a) => new Promise((ok, nein) => { const r = t.objectStore(n)[f](...a); r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); });
    const [uebungen, vorlagen, einheiten, aktiv, timer, einst, format, plan, online] = await Promise.all([hol('uebungen'), hol('vorlagen'), hol('einheiten'), hol('kv', 'get', 'aktiv'), hol('kv', 'get', 'timer'), hol('kv', 'get', 'einst'), hol('kv', 'get', 'format'), hol('kv', 'get', 'plan'), hol('kv', 'get', 'online')]);
    S.online = online || null;
    let d = { uebungen, vorlagen, einheiten, aktiv: aktiv || null, einst: einst || {}, plan };
    const von = format || FORMAT;
    if (von < FORMAT) { d = umbauen(d, von); uebernehmen(d); await DB.allesSchreiben(); } else uebernehmen(d);
    S.timer = timer || null;
    if (!format) DB.sichern(['kv', 'format', FORMAT]);
  },

  // Schreibt sofort. Jede Änderung: [Ablage, Schlüssel, Wert]; Wert undefined löscht.
  // Klappt es nicht (iOS trennt die Verbindung manchmal im Hintergrund), wird neu verbunden und wiederholt.
  sichern(...liste) {
    // Dauerhafte Daten geändert: in derselben Speicherung vormerken, dass die Online-Kopie veraltet ist
    if (S.online && liste.some(([a, k]) => a !== 'kv' || k === 'plan' || k === 'einst')) { S.online.offen = true; S.online.nr++; liste.push(['kv', 'online', S.online]); Online.bald(); }
    const nr = ++DB.lauf;
    for (const [ablage, schluessel, wert] of liste) DB.offen.set(ablage + '/' + schluessel, { ablage, schluessel, wert: wert === undefined ? undefined : structuredClone(wert), nr });
    return DB.schreiben();
  },
  async schreiben(versuch = 0) {
    const stapel = [...DB.offen.entries()];
    if (!stapel.length) return;
    try {
      if (!DB.db) await DB.oeffnen();
      await new Promise((ok, nein) => {
        const t = DB.db.transaction(['uebungen', 'vorlagen', 'einheiten', 'kv'], 'readwrite');
        for (const [, x] of stapel) {
          const a = t.objectStore(x.ablage);
          if (x.wert === undefined) a.delete(x.schluessel); else if (x.ablage === 'kv') a.put(x.wert, x.schluessel); else a.put(x.wert);
        }
        t.oncomplete = ok;
        t.onerror = t.onabort = () => nein(t.error);
      });
      for (const [k, x] of stapel) if (DB.offen.get(k)?.nr === x.nr) DB.offen.delete(k);
    } catch (e) {
      try { DB.db?.close(); } catch { /* schon zu */ }
      DB.db = null;
      if (versuch < 3) { await new Promise((r) => setTimeout(r, 120 * (versuch + 1))); return DB.schreiben(versuch + 1); }
      DB.beiFehler(e);
    }
  },

  // Ersetzt den kompletten Bestand in einem Rutsch: ganz oder gar nicht
  async allesSchreiben() {
    if (!DB.db) await DB.oeffnen();
    if (S.online) { S.online.offen = true; S.online.nr++; }
    await new Promise((ok, nein) => {
      const t = DB.db.transaction(['uebungen', 'vorlagen', 'einheiten', 'kv'], 'readwrite');
      for (const n of ['uebungen', 'vorlagen', 'einheiten', 'kv']) t.objectStore(n).clear();
      for (const u of S.uebungen.values()) t.objectStore('uebungen').put(u);
      for (const v of S.vorlagen) t.objectStore('vorlagen').put(v);
      for (const e of S.einheiten) t.objectStore('einheiten').put(e);
      const kv = t.objectStore('kv');
      kv.put(FORMAT, 'format'); kv.put(S.einst, 'einst'); kv.put(S.plan, 'plan');
      if (S.aktiv) kv.put(S.aktiv, 'aktiv');
      if (S.timer) kv.put(S.timer, 'timer');
      if (S.online) kv.put(S.online, 'online');
      t.oncomplete = ok;
      t.onerror = t.onabort = () => nein(t.error);
    });
    DB.offen.clear();
    Online.bald();
  },
};

function umbauen(d, von) {
  for (let v = von; v < FORMAT; v++) d = SCHRITTE[v](d);
  return d;
}
function uebernehmen(d) {
  S.uebungen = new Map(d.uebungen.map((u) => [u.id, u]));
  S.vorlagen = d.vorlagen.sort((a, b) => a.pos - b.pos);
  S.einheiten = d.einheiten.sort((a, b) => a.start - b.start);
  S.aktiv = d.aktiv || null;
  S.einst = { ...VORGABEN, ...d.einst };
  S.plan = { ...LEERPLAN(), ...d.plan };
}

const sichereAktiv = () => DB.sichern(['kv', 'aktiv', S.aktiv ?? undefined]);
const sichereVorlage = (v) => DB.sichern(['vorlagen', v.id, v]);
const sichereEinst = () => DB.sichern(['kv', 'einst', S.einst]);
const sichereUebung = (u) => { S.uebungen.set(u.id, u); return DB.sichern(['uebungen', u.id, u]); };

// Übung aus eigenem Bestand oder aus der mitgelieferten Liste
const uebung = (id) => S.uebungen.get(id) || KATALOG.find((k) => k.id === id) || { id, name: 'Übung', gruppe: 'Sonstiges' };
// Zum Ändern immer eine eigene Kopie, damit Name und Einstellungen gespeichert bleiben
const uebungAendern = (id, neu) => sichereUebung({ ...uebung(id), ...neu });

// ---------- Sicherung ----------
const Sicherung = {
  text: (ohneAktiv) => JSON.stringify({ app: 'gym', format: FORMAT, erstellt: Date.now(), daten: { uebungen: [...S.uebungen.values()], vorlagen: S.vorlagen, einheiten: S.einheiten, aktiv: ohneAktiv ? null : S.aktiv, einst: S.einst, plan: S.plan } }),
  datei() {
    const d = new Date(), z = (n) => String(n).padStart(2, '0');
    return new File([Sicherung.text()], `Gym-Sicherung-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}.json`, { type: 'application/json' });
  },

  // Prüft eine Datei streng, bevor irgendetwas ersetzt wird
  lesen(text) {
    const falsch = () => { throw new Error('Das ist keine gültige Gym-Sicherung. Es wurde nichts geändert.'); };
    let x;
    try { x = JSON.parse(text); } catch { falsch(); }
    if (x?.app !== 'gym' || !Number.isInteger(x.format) || x.format < 1 || !x.daten) falsch();
    if (x.format > FORMAT) throw new Error('Die Sicherung stammt aus einer neueren Version der App. Öffne die App einmal mit Internet und versuch es dann noch mal.');
    const d = umbauen(x.daten, x.format);
    const text_ = (v) => typeof v === 'string' && v.length > 0, zahlOderLeer = (v) => v === null || (typeof v === 'number' && Number.isFinite(v) && v >= 0);
    const satzOk = (s) => s && text_(s.id) && zahlOderLeer(s.kg) && zahlOderLeer(s.wdh) && typeof s.fertig === 'boolean';
    const einheitOk = (e) => e && text_(e.id) && text_(e.name) && Number.isFinite(e.start) && Array.isArray(e.uebungen) && e.uebungen.every((u) => u && text_(u.id) && text_(u.uebungId) && Array.isArray(u.saetze) && u.saetze.every(satzOk));
    const ok = ['uebungen', 'vorlagen', 'einheiten'].every((k) => Array.isArray(d[k]))
      && d.uebungen.every((u) => u && text_(u.id) && text_(u.name) && GRUPPEN.includes(u.gruppe))
      && d.vorlagen.every((v) => v && text_(v.id) && text_(v.name) && Number.isFinite(v.pos) && Array.isArray(v.uebungen) && v.uebungen.every((u) => u && text_(u.id) && text_(u.uebungId) && Number.isInteger(u.saetze) && u.saetze > 0 && u.saetze <= 30))
      && d.einheiten.every((e) => einheitOk(e) && Number.isFinite(e.ende)) && (!d.aktiv || einheitOk(d.aktiv));
    const tagOk = (k) => /^\d{4}-\d\d-\d\d$/.test(k), p = d.plan, kurz = (v) => typeof v === 'string' && v.length < 80;
    const planOk = !p || (Array.isArray(p.folge) && p.folge.length <= 14 && p.folge.every(kurz) && (p.folge.length ? tagOk(p.start) : true) && p.tage && Object.entries(p.tage).every(([k, v]) => tagOk(k) && kurz(v)) && p.war && Object.keys(p.war).every(tagOk));
    if (!ok || !planOk) falsch();
    const einst = { ...VORGABEN };
    for (const k of ['pausenTimer', 'ton', 'iphoneTimer']) if (typeof d.einst?.[k] === 'boolean') einst[k] = d.einst[k];
    if (Number.isFinite(d.einst?.pause) && d.einst.pause >= 15 && d.einst.pause <= 900) einst.pause = d.einst.pause;
    einst.letzteSicherung = Number.isFinite(x.erstellt) ? x.erstellt : null;
    return { erstellt: x.erstellt, daten: { ...d, einst } };
  },

  async einspielen(d) {
    const alt = { uebungen: [...S.uebungen.values()], vorlagen: S.vorlagen, einheiten: S.einheiten, aktiv: S.aktiv, einst: S.einst, plan: S.plan }, timer = S.timer;
    uebernehmen(structuredClone(d)); S.timer = null;
    try { await DB.allesSchreiben(); } catch (e) { uebernehmen(alt); S.timer = timer; throw new Error('Das Einspielen hat nicht geklappt. Deine bisherigen Daten sind unverändert.'); }
    return alt;
  },
};
