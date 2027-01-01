// Automatische Sicherung in einen privaten Bereich des eigenen GitHub-Kontos.
// Gespeichert wird immer zuerst auf dem Gerät. Erst danach geht eine Kopie online, sobald Internet da ist.
// S.online = { schluessel, name, sha, versuch, stand, offen, nr, fehler }. Der Schlüssel bleibt auf diesem Gerät und kommt nie in eine Sicherung.
const ONLINE_FEHLER = {
  netz: 'Keine Verbindung. Gym versucht es von allein wieder.',
  schluessel: 'GitHub nimmt den Schlüssel nicht an. Erstell einen neuen und gib ihn hier ein.',
  rechte: 'Der Schlüssel darf dort nicht speichern. Bei „Contents“ muss „Read and write“ stehen.',
  bereich: 'Der Bereich „gym-daten“ wurde nicht gefunden. Wähl ihn beim Erstellen des Schlüssels aus.',
  offen: 'Der Bereich „gym-daten“ ist öffentlich. Gym sichert nur in einen privaten Bereich.',
  konflikt: 'Online liegt ein anderer Stand, zum Beispiel von einem anderen Handy. Tippe hier und wähl aus, welcher gilt.',
};
const onlineFehler = (art) => Object.assign(new Error(ONLINE_FEHLER[art]), { art });

const Online = {
  API: 'https://api.github.com', BEREICH: 'gym-daten', DATEI: 'gym.json',
  laeuft: false, uhr: null,

  async ruf(pfad, { schluessel, roh, method = 'GET', body } = {}) {
    const stopp = new AbortController(), uhr_ = setTimeout(() => stopp.abort(), 25000);
    let r, text;
    try {
      r = await fetch(Online.API + pfad, { method, body, cache: 'no-store', signal: stopp.signal, headers: { Authorization: `Bearer ${schluessel}`, Accept: roh ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' } });
      text = await r.text();
    } catch { throw onlineFehler('netz'); } finally { clearTimeout(uhr_); }
    if (r.status === 401) throw onlineFehler('schluessel');
    if (r.status === 429 || r.status >= 500 || (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0')) throw onlineFehler('netz');
    if (r.status === 403) throw onlineFehler('rechte');
    if (r.ok && !roh) { try { return { status: r.status, json: JSON.parse(text) }; } catch { throw onlineFehler('netz'); } }
    return { status: r.status, text };
  },
  pfad: (o, rest = '') => `/repos/${encodeURIComponent(o.name)}/${Online.BEREICH}${rest}`,

  // Kennung des Standes, der gerade online liegt, oder null
  async kennung(o) {
    const r = await Online.ruf(Online.pfad(o, '/contents/'), o);
    if (r.status === 404) return null;
    if (!Array.isArray(r.json)) throw onlineFehler('netz');
    return r.json.find((x) => x.name === Online.DATEI)?.sha || null;
  },
  async holen(o) {
    const sha = await Online.kennung(o);
    if (!sha) return null;
    const r = await Online.ruf(Online.pfad(o, `/contents/${Online.DATEI}`), { ...o, roh: true });
    if (r.status !== 200) throw onlineFehler('netz');
    return { sha, ...Sicherung.lesen(r.text) };
  },
  async pruefen(schluessel) {
    const ich = await Online.ruf('/user', { schluessel });
    if (!ich.json?.login) throw onlineFehler('schluessel');
    const o = { schluessel, name: ich.json.login }, b = await Online.ruf(Online.pfad(o), o);
    if (b.status !== 200) throw onlineFehler('bereich');
    if (b.json.private !== true) throw onlineFehler('offen');
    return { o, dort: await Online.holen(o) };
  },

  merken: (o) => (S.online === o ? DB.sichern(['kv', 'online', o]) : null),
  bald(ms = 1500) { clearTimeout(Online.uhr); if (S.online?.offen) Online.uhr = setTimeout(Online.senden, ms); },

  async senden() {
    const o = S.online;
    if (!o || !o.offen || Online.laeuft || o.fehler === 'konflikt') return;
    Online.laeuft = true;
    const nr = o.nr, klemmte = Online.klemmt();
    Online.zeigen();
    try {
      const dort = await Online.kennung(o);
      // Nie etwas überschreiben, das nicht von hier stammt
      if (dort && dort !== o.sha && dort !== o.versuch) throw onlineFehler('konflikt');
      const bytes = new TextEncoder().encode(Sicherung.text(true));
      // Vorher merken: Geht die Antwort verloren, erkennt die App ihren eigenen Stand trotzdem wieder
      o.versuch = await Online.blob(bytes);
      await Online.merken(o);
      const r = await Online.ruf(Online.pfad(o, `/contents/${Online.DATEI}`), { ...o, method: 'PUT', body: JSON.stringify({ message: 'Sicherung', content: Online.base64(bytes), ...(dort && { sha: dort }) }) });
      if (r.status === 404) throw onlineFehler('rechte');
      if (!r.json?.content?.sha) throw onlineFehler('netz');
      Object.assign(o, { sha: r.json.content.sha, versuch: null, stand: Date.now(), fehler: null, offen: o.nr !== nr });
    } catch (e) { o.fehler = e.art || 'netz'; }
    Online.laeuft = false;
    await Online.merken(o);
    Online.zeigen();
    // Hinweis auf der Startseite sofort zeigen oder wegnehmen, aber nie etwas Offenes stören
    if (klemmte !== Online.klemmt() && Z.seite === 'training' && !Z.vorlage && $('#training').hidden && !$('#blaetter').children.length) malen();
    if (S.online?.offen && !S.online.fehler) Online.bald();
  },

  async blob(bytes) {
    const k = new TextEncoder().encode(`blob ${bytes.length}\0`), a = new Uint8Array(k.length + bytes.length);
    a.set(k); a.set(bytes, k.length);
    return [...new Uint8Array(await crypto.subtle.digest('SHA-1', a))].map((x) => x.toString(16).padStart(2, '0')).join('');
  },
  base64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s); },

  zustand() {
    const o = S.online;
    if (!o) return 'Sichert danach jedes Training von allein';
    if (Online.laeuft) return 'Sichert gerade …';
    if (o.fehler && o.fehler !== 'netz') return ONLINE_FEHLER[o.fehler];
    const t = o.stand && new Date(o.stand), zuletzt = t ? `Zuletzt ${vorWann(o.stand)} um ${t.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}` : 'Noch nichts gesichert';
    return o.offen ? `${zuletzt}. Neues folgt, sobald Internet da ist.` : zuletzt;
  },
  zeigen() { for (const el of $$('[data-online]')) { el.textContent = Online.zustand(); el.classList.toggle('warnt', !!S.online?.fehler && S.online.fehler !== 'netz'); } },
  klemmt: () => !!S.online?.fehler && S.online.fehler !== 'netz',
};

// Erst die Angaben setzen, dann den gewählten Stand übernehmen
async function onlineUebernehmen(o, dort, vonDort) {
  const vorher = S.online;
  S.online = { ...o, sha: dort?.sha || null, versuch: null, stand: dort?.erstellt || null, offen: true, nr: 1, fehler: null };
  if (!vonDort) { await Online.merken(S.online); return null; }
  try { return await Sicherung.einspielen({ ...dort.daten, aktiv: null }); } catch (e) { S.online = vorher; throw e; }
}
const zahlTrainings = (d) => mehrzahl(d.einheiten.length, 'gemachtes Training', 'gemachte Trainings');
async function onlineVerbinden(schluessel) {
  const { o, dort } = await Online.pruefen(schluessel);
  const leer = !S.vorlagen.length && !S.einheiten.length && !S.uebungen.size;
  let vonDort = !!dort;
  if (dort && !leer) {
    const w = await wahl('Welcher Stand gilt?', `Online: ${zahlTrainings(dort.daten)}, gesichert ${vorWann(dort.erstellt)}. Auf diesem iPhone: ${zahlTrainings(S)}. Der andere Stand wird ersetzt.`, [['Den von online holen', 'dort'], ['Den von diesem iPhone behalten', 'hier'], ['Abbrechen', null]]);
    if (!w) return false;
    vonDort = w === 'dort';
  }
  const alt = await onlineUebernehmen(o, dort, vonDort);
  await Online.senden();
  Z.vorlage = null; malen(true);
  if (Online.klemmt()) hinweis(ONLINE_FEHLER[S.online.fehler]);
  else if (alt && !leer) hinweis('Stand von online geholt', 'Rückgängig', async () => { try { await Sicherung.einspielen(alt); malen(true); hinweis('Alles wieder wie vorher'); } catch (e) { hinweis(e.message); } });
  else hinweis(alt ? 'Deine Daten sind wieder da' : 'Verbunden. Gym sichert ab jetzt von allein.');
  return true;
}

const SCHLUESSELSEITE = 'https://github.com/settings/personal-access-tokens/new?name=Gym&description=Sicherung+der+Gym-App&expires_in=none&contents=write';
function onlineOeffnen() {
  if (S.aktiv) { hinweis('Beende zuerst dein Training.'); return; }
  const o = S.online, neu = !o || ['schluessel', 'rechte', 'bereich'].includes(o.fehler);
  if (!neu) {
    const k = o.fehler === 'konflikt';
    blatt(`<div class="text lesen"><p data-online>${esc(Online.zustand())}</p><p class="leise">Deine Trainings liegen auf diesem iPhone und als Kopie privat in deinem GitHub-Konto „${esc(o.name)}“.</p></div><div class="knoepfe"><button type="button" class="haupt" data-b="jetzt">${k ? 'Stand auswählen' : 'Jetzt sichern'}</button><button type="button" class="neben" data-b="trennen">Verbindung trennen</button></div>`, {
      titel: 'Automatische Sicherung',
      async klick(a, el, b) {
        if (a === 'trennen') {
          if (!(await sicher('Verbindung trennen?', 'Deine Trainings bleiben auf dem iPhone und online erhalten. Neue werden nicht mehr von allein gesichert.', 'Trennen'))) return;
          S.online = null; DB.sichern(['kv', 'online', undefined]); b.zu(); malen(); return;
        }
        if (el.disabled) return;
        el.disabled = true;
        if (k) { try { if (await onlineVerbinden(o.schluessel)) b.zu(); } catch (e) { hinweis(e.message); } } else {
          o.offen = true; o.nr++; await Online.senden();
          hinweis(o.fehler ? ONLINE_FEHLER[o.fehler] : 'Gesichert');
        }
        el.disabled = false;
      },
    });
    return;
  }
  const b = blatt(`<div class="text lesen"><p>Füg hier deinen Schlüssel ein. Dann sichert Gym nach jedem Training von allein. Auf einem neuen Handy holst du damit alles zurück.</p></div><div class="formular"><input type="text" class="text" maxlength="300" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Schlüssel einfügen" aria-label="Schlüssel"><p class="leise" data-meldung role="status"></p><button type="button" class="haupt" data-b="ok">Verbinden</button></div>
    <div class="text lesen"><h3>Noch keinen Schlüssel?</h3><ol class="schritte"><li><span>Tippe unten auf „Schlüssel erstellen“ und melde dich bei GitHub an.</span></li><li><span>Wähl „Only select repositories“ und dann <b>gym-daten</b>.</span></li><li><span>Tippe ganz unten auf „Generate token“ und kopier den Schlüssel.</span></li><li><span>Komm hierher zurück und füg ihn oben ein. Leg ihn auch in deine Notizen.</span></li></ol></div><div class="knoepfe"><button type="button" class="neben" data-b="seite">Schlüssel erstellen</button></div>`, {
    titel: 'Schlüssel eingeben', klasse: 'hoch', klick: (a) => { if (a === 'seite') window.open(SCHLUESSELSEITE, '_blank', 'noopener'); else ok(); },
  });
  const f = b.$('input'), m = b.$('[data-meldung]'), knopf = b.$('[data-b=ok]');
  const ok = async () => {
    const s = f.value.replace(/\s+/g, '');
    if (knopf.disabled) return;
    if (!/^[\x21-\x7e]{20,}$/.test(s)) { m.textContent = 'Das ist noch kein vollständiger Schlüssel. Er beginnt mit github_pat_'; return; }
    knopf.disabled = true; m.textContent = 'Einen Moment …';
    try { if (await onlineVerbinden(s)) b.zu(); else m.textContent = ''; } catch (e) { m.textContent = e.message; }
    knopf.disabled = false;
  };
  f.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
}
addEventListener('online', () => Online.bald(500));
