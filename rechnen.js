// Übungsliste und alle Rechnungen. Hier wird nichts angezeigt und nichts gespeichert.
const GRUPPEN = ['Brust', 'Rücken', 'Schultern', 'Bizeps', 'Trizeps', 'Beine', 'Po', 'Waden', 'Bauch', 'Sonstiges'];

// Die Kennungen (erstes Feld) nie ändern: daran hängt der Verlauf.
const KATALOG = Object.entries({
  Brust: [['bankdruecken', 'Bankdrücken'], ['schraegbank', 'Schrägbankdrücken'], ['kh-bank', 'Kurzhantel-Bankdrücken'], ['kh-schraeg', 'Kurzhantel-Schrägbankdrücken'], ['brustpresse', 'Brustpresse'], ['butterfly', 'Butterfly'], ['kabel-fly', 'Kabelzug über Kreuz'], ['dips', 'Dips'], ['liegestuetze', 'Liegestütze']],
  Rücken: [['klimmzuege', 'Klimmzüge'], ['latzug', 'Latzug'], ['latzug-eng', 'Latzug eng'], ['rudern-lh', 'Langhantelrudern'], ['rudern-kh', 'Kurzhantelrudern'], ['rudern-kabel', 'Rudern am Kabel'], ['rudern-maschine', 'Rudermaschine'], ['kreuzheben', 'Kreuzheben'], ['ueberzuege', 'Überzüge am Kabel'], ['hyperext', 'Rückenstrecker']],
  Schultern: [['schulter-lh', 'Schulterdrücken Langhantel'], ['schulter-kh', 'Schulterdrücken Kurzhantel'], ['schulter-maschine', 'Schulterpresse'], ['seitheben', 'Seitheben'], ['seitheben-kabel', 'Seitheben am Kabel'], ['reverse-fly', 'Reverse Butterfly'], ['facepull', 'Face Pulls'], ['shrugs', 'Schulterheben']],
  Bizeps: [['curls-lh', 'Langhantel-Curls'], ['curls-kh', 'Kurzhantel-Curls'], ['hammer', 'Hammercurls'], ['curls-kabel', 'Curls am Kabel'], ['scott', 'Scottcurls']],
  Trizeps: [['pushdown', 'Trizepsdrücken am Kabel'], ['overhead', 'Trizepsdrücken über Kopf'], ['french', 'French Press'], ['enges-bank', 'Enges Bankdrücken']],
  Beine: [['kniebeuge', 'Kniebeugen'], ['frontkniebeuge', 'Frontkniebeugen'], ['beinpresse', 'Beinpresse'], ['hackenschmidt', 'Hackenschmidt'], ['bulgarian', 'Bulgarische Kniebeugen'], ['ausfallschritte', 'Ausfallschritte'], ['beinstrecker', 'Beinstrecker'], ['beinbeuger', 'Beinbeuger'], ['rumaenisch', 'Rumänisches Kreuzheben'], ['adduktoren', 'Adduktoren']],
  Po: [['hipthrust', 'Hip Thrust'], ['abduktoren', 'Abduktoren'], ['kickback', 'Kickbacks am Kabel']],
  Waden: [['waden-stehend', 'Wadenheben stehend'], ['waden-sitzend', 'Wadenheben sitzend']],
  Bauch: [['crunches', 'Crunches'], ['kabel-crunch', 'Crunches am Kabel'], ['beinheben', 'Beinheben'], ['bauchrad', 'Bauchrad']],
}).flatMap(([gruppe, l]) => l.map(([id, name]) => ({ id: 'k-' + id, name, gruppe })));

const TAG = 864e5;
const Rechnen = {
  // Geschätztes Maximalgewicht für eine Wiederholung.
  // Bis 10 Wiederholungen nach Brzycki, darüber nach Epley. Beide treffen sich genau bei 10.
  maximum(kg, wdh) {
    if (!(kg > 0) || !(wdh > 0)) return 0;
    return wdh <= 10 ? (kg * 36) / (37 - wdh) : kg * (1 + wdh / 30);
  },

  fertige: (ue) => ue.saetze.filter((s) => s.fertig && s.wdh > 0 && s.kg !== null),

  // Alle Einheiten einer Übung, älteste zuerst: [{start, einheit, saetze}]
  einheitenVon(einheiten, uebungId, vorlageId) {
    const l = [];
    for (const e of einheiten) {
      if (vorlageId && e.vorlageId !== vorlageId) continue;
      const saetze = e.uebungen.filter((u) => u.uebungId === uebungId).flatMap(Rechnen.fertige);
      if (saetze.length) l.push({ start: e.start, einheit: e, saetze });
    }
    return l.sort((a, b) => a.start - b.start);
  },

  // Bester Satz einer Einheit. art 'kg': geschätztes Maximum, art 'wdh': Wiederholungen ohne Zusatzgewicht
  bester(saetze, art) {
    let b = null;
    for (const s of saetze) {
      if ((art === 'kg') !== s.kg > 0) continue;
      const wert = art === 'kg' ? Rechnen.maximum(s.kg, s.wdh) : s.wdh;
      if (!b || wert > b.wert) b = { wert, satz: s };
    }
    return b;
  },
  art: (saetze) => (saetze.some((s) => s.kg > 0) ? 'kg' : 'wdh'),

  // Verlauf im Zeitraum. Verglichen wird nur Gleiches mit Gleichem: Gewicht mit Gewicht, Körpergewicht mit Körpergewicht.
  verlauf(einheiten, uebungId, ab = 0, vorlageId) {
    const l = Rechnen.einheitenVon(einheiten, uebungId, vorlageId).filter((x) => x.start >= ab);
    if (!l.length) return { art: 'kg', punkte: [], prozent: null, best: null, einheiten: [] };
    const art = Rechnen.art(l.at(-1).saetze);
    const punkte = l.map((x) => ({ start: x.start, ...Rechnen.bester(x.saetze, art) })).filter((x) => x.satz);
    const best = punkte.reduce((a, p) => (!a || p.wert > a.wert ? p : a), null);
    return { art, punkte, best, einheiten: l, prozent: punkte.length >= 3 ? Rechnen.prozent(punkte[0].wert, punkte.at(-1).wert) : null };
  },
  prozent: (alt, neu) => (alt > 0 ? (neu / alt - 1) * 100 : null),
  schnitt(l) { const x = l.filter((v) => v !== null); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : null; },

  // Letztes Mal dieselbe Übung. nr: wievieltes Vorkommen im Training (falls eine Übung doppelt drin ist)
  letztesMal(einheiten, uebungId, nr = 0, vor = Infinity) {
    let b = null;
    for (const e of einheiten) {
      if (e.start >= vor || (b && e.start <= b.start)) continue;
      const u = e.uebungen.filter((x) => x.uebungId === uebungId && Rechnen.fertige(x).length);
      if (u.length) b = { start: e.start, saetze: Rechnen.fertige(u[nr] || u[0]) };
    }
    return b;
  },

  // Vergleich eines Trainings mit dem jeweils letzten Mal
  vergleich(einheiten, einheit) {
    const l = [];
    for (const id of new Set(einheit.uebungen.map((u) => u.uebungId))) {
      const jetzt = einheit.uebungen.filter((u) => u.uebungId === id).flatMap(Rechnen.fertige);
      if (!jetzt.length) continue;
      const art = Rechnen.art(jetzt);
      const frueher = Rechnen.einheitenVon(einheiten, id).filter((x) => x.start < einheit.start && x.einheit.id !== einheit.id && Rechnen.bester(x.saetze, art)).at(-1);
      if (!frueher) { l.push({ id, neu: true }); continue; }
      const a = Rechnen.bester(frueher.saetze, art), b = Rechnen.bester(jetzt, art);
      const menge = (s) => s.reduce((n, x) => n + (art === 'kg' ? x.kg : 1) * x.wdh, 0);
      l.push({ id, art, alt: a.satz, satz: b.satz, prozent: Rechnen.prozent(a.wert, b.wert), mehrMenge: menge(jetzt) > menge(frueher.saetze) + 1e-6 });
    }
    return l;
  },

  wochenstart(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); },
  monatsstart(t) { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); },
  runden: (v) => Math.round(v * 100) / 100,
};
