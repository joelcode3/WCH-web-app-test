/*
 * Datenmodell & Speicherung.
 *
 * Vorerst wird alles im localStorage des Browsers gespeichert (pro Gerät!).
 * Über "Daten → Export/Import" lässt sich der Stand als JSON sichern/übertragen.
 *
 * Koordinaten sind Bildpixel des Lageplans: [x, y], Ursprung oben links.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'wch-platzverwaltung-v1';

  // Reihenfolge = Reihenfolge in Auswahllisten und Legende
  const STATUS = {
    fest:       { label: 'Festwohnsitz',           short: 'Festwohnsitz',        color: '#7995ba' },
    wochenende: { label: 'Freizeitgrundstück',     short: 'Freizeitgrundstück',  color: '#a9cbea' },
    reserviert: { label: 'Reserviert',             short: 'Reserviert',      color: '#80a685' },
    leer:       { label: 'Frei – bezugsfertig',    short: 'Frei',            color: '#a7d99c', free: true },
    altbestand: { label: 'Frei – zu räumen',       short: 'Zu räumen',           color: '#f4b980', free: true },
  };
  // Bewohnt, aber Auszugstermin steht fest → diagonal zweifarbig (Status / frei)
  const MOVE_OUT_COLOR = STATUS.leer.color;

  // Wem gehört das Haus auf der Parzelle?
  const OBJECT_TYPES = {
    pacht: { label: 'Pachtgrundstück', hint: 'eigenes Mobilheim / Tiny House des Mieters', rentLabel: 'Monatliche Pacht' },
    miet:  { label: 'Mietobjekt',      hint: 'Haus gehört dem Platz und ist vermietet',     rentLabel: 'Monatliche Miete' },
  };

  // Zähler ohne Parzelle = Betriebsstrom
  const PURPOSES = {
    licht:     'Platzbeleuchtung',
    sanitaer:  'Sanitäranlagen',
    camper:    'Camperstrom',
    rezeption: 'Rezeption / Gebäude',
    sonstiges: 'Sonstiger Betrieb',
    airbnb_glamping: 'airbnb – Glamping',
    airbnb_busse: 'airbnb – Busse',
  };

  const GAS = {
    none:   'kein Gas',
    tank:   'Gastank (gemeinsam)',
    bottle: 'Gasflaschen',
  };

  // Miete: Standardpreise (werden beim Bearbeiten vorgeschlagen, je Mieter anpassbar)
  const RENT_DEFAULTS = {
    grund: 960,          // Jahrespacht in €/Jahr …
    grundFlaeche: 160,   // … für so viele m²
    qmPreis: 5.5,        // jeder weitere m² in €/Jahr
    nk: 18.75,           // Nebenkostenpauschale (Müll, Wasser …) in €/Monat
    dauer: 60,           // Dauerbewohnerpauschale in € je Person und Monat
    gastank: 36,         // Gastankmiete in €/Jahr
  };
  const RENT_RHYTHM = {
    monatlich: { label: 'monatlich', n: 12 },
    vierteljaehrlich: { label: 'vierteljährlich', n: 4 },
    halbjaehrlich: { label: 'halbjährlich', n: 2 },
    jaehrlich: { label: 'jährlich', n: 1 },
  };
  const numOr = (v, d) => (v === '' || v === null || v === undefined || isNaN(Number(v)) ? d : Number(v));

  // Vorschlag für einen Mieter nach Standardpreisen
  function rentDefaults(p) {
    return {
      ...RENT_DEFAULTS,
      personen: p.status === 'fest' ? (p.residents || 0) : 0,
      gastank: p.gas === 'tank' ? RENT_DEFAULTS.gastank : 0,
      sonstiges: 0, sonstigesText: '', rhythmus: 'monatlich', kaution: '', notiz: '',
    };
  }

  // Zusammensetzung der Miete: Positionen in €/Jahr, Summe, Betrag je Zahlung
  function rentCalc(p, m) {
    m = m || { ...rentDefaults(p), ...(p.miete || {}) };
    const size = numOr(p.size, 0);
    const base = numOr(m.grundFlaeche, RENT_DEFAULTS.grundFlaeche);
    const extra = Math.max(0, size - base);
    const pers = numOr(m.personen, 0);
    const items = [
      { key: 'grund', label: `${p.objectType === 'miet' ? 'Jahresmiete' : 'Jahrespacht'} bis ${base} m²`, year: numOr(m.grund, 0) },
      { key: 'qm', label: `Mehrfläche ${extra.toLocaleString('de-DE')} m² × ${numOr(m.qmPreis, 0).toLocaleString('de-DE', { minimumFractionDigits: 2 })} €`, year: extra * numOr(m.qmPreis, 0), hide: !extra },
      { key: 'nk', label: `Nebenkosten ${numOr(m.nk, 0).toLocaleString('de-DE', { minimumFractionDigits: 2 })} €/Monat`, year: numOr(m.nk, 0) * 12 },
      { key: 'dauer', label: `Dauerbewohner ${pers} × ${numOr(m.dauer, 0).toLocaleString('de-DE')} €/Monat`, year: pers * numOr(m.dauer, 0) * 12, hide: !pers },
      { key: 'gastank', label: 'Gastankmiete', year: numOr(m.gastank, 0), hide: !numOr(m.gastank, 0) },
      { key: 'sonstiges', label: m.sonstigesText || 'Sonstiges / Sonderregelung', year: numOr(m.sonstiges, 0), hide: !numOr(m.sonstiges, 0) },
    ];
    const year = items.reduce((a, x) => a + x.year, 0);
    const rh = RENT_RHYTHM[m.rhythmus] || RENT_RHYTHM.monatlich;
    return { items: items.filter((x) => !x.hide), year, month: year / 12, rhythm: rh, perPayment: year / rh.n };
  }

  const HEATING = {
    strom: 'Strom',
    gas:   'Gas',
    holz:  'Holz / Kamin',
    oel:   'Öl',
    keine: 'keine / unbekannt',
  };

  // To-Dos: Bearbeitungsstand
  const TODO_STATUS = {
    offen:    { label: 'Kein Status', short: 'Offen',      color: '#8a918b' },
    planung:  { label: 'In Planung',  short: 'In Planung', color: '#d49a0a' },
    arbeit:   { label: 'In Arbeit',   short: 'In Arbeit',  color: '#1b7fc9' },
    erledigt: { label: 'Erledigt',    short: 'Erledigt',   color: '#2b8a3e' },
  };

  // Orte auf der Karte (Gebäude, Spielplatz …), an denen To-Dos hängen können. icon = Linien-Symbol (SVG)
  const PLACE_KINDS = {
    sanitaer: { label: 'Sanitärgebäude', icon: '<svg viewBox="0 0 24 24" class="pk-ico" aria-hidden="true"><path d="M7 3h4v7H7z M5 10h14a5 5 0 0 1-5 5h-4l-1 6h6"/></svg>' },
    grill: { label: 'Grillhütte', icon: '<svg viewBox="0 0 24 24" class="pk-ico" aria-hidden="true"><path d="M4 10h16a8 8 0 0 1-16 0z M8 21l2-4 M16 21l-2-4 M9 7c0-1.5 1.5-1.5 1.5-3 M14 7c0-1.5 1.5-1.5 1.5-3"/></svg>' },
    spielplatz: { label: 'Spielplatz', icon: '<svg viewBox="0 0 24 24" class="pk-ico" aria-hidden="true"><path d="M3 21 L8 4 L13 21 M5.5 13h5 M16 21V9 M14 9h4 M16 13l4 8"/></svg>' },
    rezeption: { label: 'Rezeption / Büro', icon: '<svg viewBox="0 0 24 24" class="pk-ico" aria-hidden="true"><path d="M3 11l9-7 9 7 M5 10v10h14V10 M10 20v-5h4v5"/></svg>' },
    gebaeude: { label: 'Gebäude / Halle', icon: '<svg viewBox="0 0 24 24" class="pk-ico" aria-hidden="true"><path d="M3 20V9l9-5 9 5v11 M3 20h18 M8 20v-6h8v6"/></svg>' },
    wiese: { label: 'Camperwiese', icon: '<svg viewBox="0 0 24 24" class="pk-ico" aria-hidden="true"><path d="M12 3l-6 9h4l-4 6h12l-4-6h4z M12 18v3"/></svg>' },
    muell: { label: 'Müllplatz', icon: '<svg viewBox="0 0 24 24" class="pk-ico" aria-hidden="true"><path d="M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v6 M14 11v6"/></svg>' },
    wasser: { label: 'Wasser / Brunnen', icon: '<svg viewBox="0 0 24 24" class="pk-ico" aria-hidden="true"><path d="M12 3c3 4 6 7 6 10.5a6 6 0 0 1-12 0C6 10 9 7 12 3z"/></svg>' },
    // Wasserschacht mit Absperrhähnen (Bereiche auf der Map), optional Wasserzähler, Sommerwasser – Reiter Infrastruktur → Wasser
    schacht: { label: 'Wasserschacht', icon: '<svg viewBox="0 0 24 24" class="pk-ico pk-solid" aria-hidden="true"><path d="M12 3.3c3.2 4.2 6.2 7.3 6.2 11a6.2 6.2 0 0 1-12.4 0c0-3.7 3-6.8 6.2-11z"/></svg>', wasser: true },
    shelter: { label: 'Shelter', icon: '<svg viewBox="0 0 24 24" class="pk-ico" aria-hidden="true"><path d="M3 9l18-4v15 M3 9v11 M3 20h18 M8 20v-6h8v6"/></svg>' },
    hundewiese: { label: 'Hundewiese', icon: '<svg viewBox="0 0 24 24" class="pk-ico" aria-hidden="true"><path d="M12 12.5c-3 0-5.5 3.3-5.5 5.3 0 1.5 1.2 2.4 2.8 2.4 1.1 0 1.8-.6 2.7-.6s1.6.6 2.7.6c1.6 0 2.8-.9 2.8-2.4 0-2-2.5-5.3-5.5-5.3z M5 10.5a1.7 2.1 0 1 0 3.4 0a1.7 2.1 0 1 0-3.4 0 M8.6 6.3a1.7 2.1 0 1 0 3.4 0a1.7 2.1 0 1 0-3.4 0 M12 6.3a1.7 2.1 0 1 0 3.4 0a1.7 2.1 0 1 0-3.4 0 M15.6 10.5a1.7 2.1 0 1 0 3.4 0a1.7 2.1 0 1 0-3.4 0"/></svg>' },
    // Draufsicht auf der Karte (drehbar) wie die airbnbs, aber ohne Kalender
    flugzeug: { label: 'Flugzeug', icon: '<svg viewBox="0 0 24 24" class="pk-ico" aria-hidden="true"><path d="M12 2.5c1 0 1.6 1 1.6 2.5v4.6l7.4 4.4v2l-7.4-2.3v4.4l2 1.5V21l-3.6-1-3.6 1v-1.4l2-1.5v-4.4L3 16v-2l7.4-4.4V5c0-1.5.6-2.5 1.6-2.5z"/></svg>', top: true },
    sonstiges: { label: 'Sonstiger Ort', icon: '<svg viewBox="0 0 24 24" class="pk-ico" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"/></svg>' },
    // Ferienunterkünfte (Airbnb): Draufsicht auf der Karte, Kalender mit Belegung
    londonbus: { label: 'Londonbus', icon: '<svg viewBox="0 0 24 24" class="pk-ico" aria-hidden="true"><path d="M5 3h14a1 1 0 0 1 1 1v13H4V4a1 1 0 0 1 1-1z M4 10h16 M7 20v-3 M17 20v-3 M7 13.5h.01 M17 13.5h.01"/></svg>', airbnb: true },
    glamping: { label: 'Glampingzelt', icon: '<svg viewBox="0 0 24 24" class="pk-ico" aria-hidden="true"><path d="M3 20L12 4l9 16z M12 4v16 M9 20l3-6 3 6"/></svg>', airbnb: true },
    baeckerwagen: { label: 'Bäckerwagen', icon: '<svg viewBox="0 0 24 24" class="pk-ico" aria-hidden="true"><path d="M2 6h12v11H2z M14 9h4.5l3.5 4v4h-8 M6.5 19.5a1.8 1.8 0 1 0 .01 0 M17.5 19.5a1.8 1.8 0 1 0 .01 0 M15.5 11h3"/></svg>', airbnb: true },
    unterkunft: { label: 'Ferienunterkunft (sonstige)', icon: '<svg viewBox="0 0 24 24" class="pk-ico" aria-hidden="true"><path d="M3 11l9-7 9 7 M5 10v10h14V10 M10 20v-5h4v5"/></svg>', airbnb: true },
  };


  // Startplätze der Ferienunterkünfte (große Wiese), später im Bearbeiten-Modus verschiebbar
  const AIRBNB_DEFAULTS = [
    { name: 'Londonbus 1', kind: 'londonbus', pos: [1200, 740] },
    { name: 'Londonbus 2', kind: 'londonbus', pos: [1330, 740] },
    { name: 'Glampingzelt 1', kind: 'glamping', pos: [1450, 740] },
    { name: 'Glampingzelt 2', kind: 'glamping', pos: [1560, 740] },
    { name: 'Bäckerwagen', kind: 'baeckerwagen', pos: [1380, 880] },
  ];

  // Orte aus dem Lageplan (tools/plan_extras.py): werden einmal automatisch angelegt, wenn sie fehlen.
  // near = gilt als vorhanden, wenn ein Ort dieser Art in diesem Umkreis (Kartenpixel) liegt; 0 = irgendwo
  const PLAN_PLACES = [
    { id: 'o-plan-grill', name: 'Grillhütte', kind: 'grill', pos: [1347, 575], near: 0 },
    { id: 'o-plan-spielplatz', name: 'Spielplatz', kind: 'spielplatz', pos: [1356, 862], near: 0 },
    { id: 'o-plan-shelter1', name: 'Shelter 1', kind: 'shelter', pos: [1457, 958], near: 12 },
    { id: 'o-plan-shelter2', name: 'Shelter 2', kind: 'shelter', pos: [1494, 967], near: 12 },
    { id: 'o-plan-shelter3', name: 'Shelter 3', kind: 'shelter', pos: [1553, 961], near: 12 },
    { id: 'o-plan-muell', name: 'Müllplatz', kind: 'muell', pos: [504, 1263], near: 60 },
    { id: 'o-plan-hundewiese', name: 'Hundewiese', kind: 'hundewiese', pos: [1469, 565], near: 0 },
    { id: 'o-plan-flugzeug', name: 'Flugzeug', kind: 'flugzeug', pos: [1600, 281, 270], near: 0 },
  ];
  const PLAN_PLACES_KEY = 'wch-plan-orte-1';

  // Kalender: eigene Einträge (zusätzlich zu den Terminen/Fristen aus den To-Dos)
  const TERMIN_KINDS = {
    // Reihenfolge = Reihenfolge in Auswahllisten und Legende; im Tagesfeld von oben nach unten
    termin:      { label: 'Termin',                    color: '#d0453b' },   // inkl. Deadlines der To-Dos
    arbeit:      { label: 'Arbeiten',                  color: '#d9822b' },
    // Reservierungen und Veranstaltungen (z. B. Vantreffen) – mit Ort, Anzahl und To-Dos
    reservierung: { label: 'Reservierung / VA',        color: '#3f8f4e', layer: true },
    // Termine auf dem Platz, bei denen das Team nicht gebraucht wird (z. B. Veranstaltung eines Mieters)
    extern:      { label: 'Extern',                    color: '#2f6fb5' },
    abwesenheit: { label: 'Abwesenheit',               color: '#8a918b' },
  };

  // Farbschema "Versorgung" auf der Karte
  const SUPPLY = {
    tank:   { label: 'Gastank',          color: '#5cc49a' },
    bottle: { label: 'Gasflaschen',      color: '#8a5aa8' },
    strom:  { label: 'Heizt mit Strom',  color: '#d4a90a' },
    other:  { label: 'Sonstiges / kein Gas', color: '#a39d8f' },
  };

  function supplyOf(p) {
    if (p.gas === 'tank') return 'tank';
    if (p.gas === 'bottle') return 'bottle';
    if (p.heating === 'strom') return 'strom';
    return 'other';
  }

  function uid(prefix) {
    return (prefix || '') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  // Kennbuchstaben der Absperrhähne: 0 → A, 1 → B … 25 → Z, 26 → AA
  function kzLetter(i) { return i < 26 ? String.fromCharCode(65 + i) : kzLetter(Math.floor(i / 26) - 1) + String.fromCharCode(65 + (i % 26)); }
  // Bezeichnung, die nur eine Nummer ist („1“, „Hahn 2“) – wird durch den Buchstaben ersetzt
  const HAHN_NUM = /^\s*(?:absperr)?(?:hahn)?\s*(\d+)\s*$/i;

  function compareNr(a, b) {
    return String(a).localeCompare(String(b), 'de', { numeric: true });
  }

  /* ---------- Demo-Daten (Platzhalter) ---------- */

  // Leerer Bestand: alle Parzellen aus dem Lageplan, ohne Mieter/Zähler
  function planParcels() {
    const plan = window.PLAN_DATA || { parcels: [] };
    return plan.parcels.map((pp) => ({
      id: uid('p'), nr: pp.nr, status: 'leer',
      tenant: { name: '', phone: '', email: '', address: '' },
      size: pp.area || '', gas: 'none', gasTankId: '', heating: 'keine',
      objectType: 'pacht', rent: '', winterWater: false, dogs: 0, residents: 0, leaseStart: '', freeFrom: '',
      notes: '', geometry: pp.geometry.map((c) => [c[0], c[1]]),
    }));
  }

  function emptyFromPlan() {
    return { version: 1, parcels: planParcels(), boxes: [], tanks: [], meters: [], readings: [], places: [], todos: [], termine: [] };
  }

  /* ---------- Demo-Daten (auf dem echten Lageplan, Namen/Nummern erfunden) ---------- */

  function seed() {
    let s = 42;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
    const pad = (n) => String(n).padStart(2, '0');

    const first = ['Anke', 'Bernd', 'Claudia', 'Dieter', 'Elke', 'Frank', 'Gabi', 'Heiko', 'Ingrid', 'Jürgen',
      'Karin', 'Lars', 'Monika', 'Norbert', 'Petra', 'Rainer', 'Sabine', 'Thomas', 'Ute', 'Werner'];
    const last = ['Ahrens', 'Behrens', 'Brandt', 'Cordes', 'Dittmer', 'Eckhoff', 'Gerdes', 'Hinck', 'Indorf',
      'Kück', 'Lühmann', 'Meyer', 'Oetjen', 'Prigge', 'Rathjen', 'Steffens', 'Tiedemann', 'Viebrock', 'Wahlers', 'Zabel'];

    const plan = window.PLAN_DATA || { parcels: [], demoBoxes: [] };
    const boxes = (plan.demoBoxes || []).map((pos, i) => ({ id: uid('b'), nr: String(i + 1), pos: [pos[0], pos[1]], location: '', limitKwh: '' }));
    if (boxes[0]) boxes[0].location = 'am Weg bei der Rezeption';
    if (boxes[2]) boxes[2].limitKwh = 1500;
    // Tank neben einem Kasten platzieren, aber nicht auf einem anderen Symbol
    const tankAt = (i) => {
      const base = boxes[i] ? boxes[i].pos : [100, 100];
      const free = (pt) => boxes.every((bx) => Math.hypot(bx.pos[0] - pt[0], bx.pos[1] - pt[1]) > 60);
      const offsets = [[0, 45], [0, -45], [60, 0], [-60, 0], [50, 45], [-50, 45], [50, -45], [-50, -45], [0, 90], [90, 0]];
      const hit = offsets.map(([dx, dy]) => [base[0] + dx, base[1] + dy]).find(free);
      return hit || [base[0], base[1] + 45];
    };
    const tanks = [
      { id: uid('t'), nr: '1', pos: tankAt(12), capacity: '2.900 l', notes: 'Füllstand prüfen lassen' },
      { id: uid('t'), nr: '2', pos: tankAt(5), capacity: '2.100 l', notes: '' },
    ];

    const parcels = planParcels();
    const meters = [];
    const readings = [];
    const center = (g) => g.reduce((a, c) => [a[0] + c[0] / g.length, a[1] + c[1] / g.length], [0, 0]);

    parcels.forEach((p) => {
      const [cx, cy] = center(p.geometry);
      const r = rnd();
      const status = r < 0.08 ? 'leer' : r < 0.14 ? 'altbestand' : r < 0.18 ? 'reserviert' : r < 0.55 ? 'wochenende' : 'fest';
      const free = STATUS[status].free;
      const nearTank = tanks.find((t) => Math.hypot(t.pos[0] - cx, t.pos[1] - cy) < 170);
      const g = rnd();
      let gas = g < 0.35 ? 'none' : g < 0.65 ? 'bottle' : 'tank';
      if (gas === 'tank' && !nearTank) gas = 'bottle';
      let heating = gas === 'tank' ? 'gas' : gas === 'bottle' ? (rnd() < 0.6 ? 'gas' : 'holz') : (rnd() < 0.7 ? 'strom' : 'holz');
      if (free) { heating = 'keine'; gas = 'none'; }
      Object.assign(p, {
        status, gas, heating,
        gasTankId: gas === 'tank' ? nearTank.id : '',
        objectType: rnd() < 0.15 ? 'miet' : 'pacht',
        rent: free ? '' : Math.round((status === 'fest' ? 180 : 120) + rnd() * 80),
        winterWater: status === 'fest' ? rnd() < 0.85 : status === 'wochenende' ? rnd() < 0.3 : false,
        dogs: free ? 0 : (rnd() < 0.3 ? (rnd() < 0.25 ? 2 : 1) : 0),
        residents: free ? 0 : status === 'reserviert' ? 0 : 1 + Math.floor(rnd() * (status === 'fest' ? 3 : 4)),
        leaseStart: free ? '' : `${2005 + Math.floor(rnd() * 20)}-${pad(1 + Math.floor(rnd() * 12))}-01`,
        freeFrom: (status === 'fest' || status === 'wochenende') && rnd() < 0.07 ? `2027-${pad(3 + Math.floor(rnd() * 6))}-01` : '',
      });
      if (!free && rnd() < 0.75) {
        p.size = p.size || Math.round(140 + rnd() * 120);
        p.miete = { ...rentDefaults(p), rhythmus: rnd() < 0.7 ? 'monatlich' : rnd() < 0.5 ? 'halbjaehrlich' : 'jaehrlich',
          kaution: rnd() < 0.6 ? 500 : '', erfasst: true, abrechnung: { 2025: { strom: rnd() < 0.8, gas: p.gas === 'tank' && rnd() < 0.8 } } };
      }
      if (!free) {
        const fn = pick(first), ln = pick(last);
        p.tenant = {
          name: `${fn} ${ln}`,
          phone: `0171 ${Math.floor(1000000 + rnd() * 8999999)}`,
          email: `${fn}.${ln}@example.de`.toLowerCase().replace(/ü/g, 'ue').replace(/ö/g, 'oe').replace(/ä/g, 'ae'),
          address: status === 'fest' ? 'Zum Waldbad 3, 27404 Gyhum-Hesedorf' : '',
        };
      }

      // Stromzähler im nächstgelegenen Kasten (manche im Haus)
      if (!boxes.length) return;
      const box = boxes.reduce((best, bx) =>
        Math.hypot(bx.pos[0] - cx, bx.pos[1] - cy) < Math.hypot(best.pos[0] - cx, best.pos[1] - cy) ? bx : best);
      const inHouse = rnd() < 0.12;
      const sm = { id: uid('m'), type: 'strom', number: `1ESY${Math.floor(10000000 + rnd() * 89999999)}`,
        parcelId: p.id, boxId: inHouse ? '' : box.id, inHouse, purpose: '', label: '', location: '', notes: '' };
      meters.push(sm);
      const s1 = Math.round(5000 + rnd() * 30000);
      const use = free ? Math.round(rnd() * 40) : Math.round((heating === 'strom' ? 3500 : 1200) + rnd() * 2500);
      readings.push({ id: uid('r'), meterId: sm.id, date: '2024-10-01', value: s1 });
      readings.push({ id: uid('r'), meterId: sm.id, date: '2025-10-01', value: s1 + use });

      if (gas === 'tank') {
        const gm = { id: uid('m'), type: 'gas', number: `G${Math.floor(100000 + rnd() * 899999)}`,
          parcelId: p.id, boxId: '', inHouse: false, purpose: '', label: '', location: 'Hauswand, Eingangsseite', notes: '' };
        meters.push(gm);
        const g1 = Math.round(800 + rnd() * 4000);
        readings.push({ id: uid('r'), meterId: gm.id, date: '2024-10-01', value: g1 });
        readings.push({ id: uid('r'), meterId: gm.id, date: '2025-10-01', value: g1 + Math.round(300 + rnd() * 900) });
      }
    });
    if (parcels[2]) parcels[2].notes = 'Schlüssel für Stromkasten beim Mieter hinterlegt.';

    // Betriebszähler (ohne Parzelle)
    [[1, 'rezeption', 'Rezeption'], [2, 'sanitaer', 'Sanitärgebäude'], [8, 'licht', 'Wegbeleuchtung'], [12, 'camper', 'Säulen Wiese']]
      .forEach(([boxNr, purpose, label]) => {
        const box = boxes[boxNr - 1];
        if (!box) return;
        const m = { id: uid('m'), type: 'strom', number: `1ESY${Math.floor(10000000 + rnd() * 89999999)}`,
          parcelId: '', boxId: box.id, inHouse: false, purpose, label, location: '', notes: '' };
        meters.push(m);
        const v = Math.round(20000 + rnd() * 40000);
        readings.push({ id: uid('r'), meterId: m.id, date: '2024-10-01', value: v });
        readings.push({ id: uid('r'), meterId: m.id, date: '2025-10-01', value: v + Math.round(2000 + rnd() * 9000) });
      });

    // Orte & To-Dos (Beispiele)
    const places = [
      { id: uid('o'), name: 'Sanitärgebäude 1', kind: 'sanitaer', pos: [505, 1435], notes: '' },
      { id: uid('o'), name: 'Grillhütte', kind: 'grill', pos: [1249, 458], notes: 'Schlüssel an der Rezeption' },
      { id: uid('o'), name: 'Spielplatz', kind: 'spielplatz', pos: [877, 807], notes: '' },
      ...AIRBNB_DEFAULTS.map((a) => ({ id: uid('o'), notes: '', icalUrl: 'demo', photo: null, ...a })),
      { id: uid('o'), name: 'Schacht Hauptweg', kind: 'schacht', pos: [905, 640], notes: 'Deckel klemmt – Schachthaken liegt im Werkstattregal.', icalUrl: '', photo: null,
        wasser: { haehne: [
          { id: uid('h'), name: 'Hahn 1 – Platz 2 links', info: 'blauer Griff', area: [[640, 300], [900, 300], [900, 520], [640, 520]], foto: [30, 55], sommerwasser: true },
          { id: uid('h'), name: 'Hahn 2 – Sanitärgebäude', info: '', area: [[940, 560], [1080, 560], [1080, 700], [940, 700]], foto: [68, 48], sommerwasser: false }],
          zaehler: [{ id: uid('z'), nr: 'W-4711', foto: [50, 80], ablesungen: [{ datum: '2025-10-01', stand: 1288 }, { datum: '2026-10-01', stand: 1452 }] },
            { id: uid('z'), nr: 'W-0815', foto: null, ablesungen: [{ datum: '2026-10-01', stand: 312.5 }] }],
          abstellInfo: 'Hahn 1 zudrehen, danach Entleerung am Sanitärgebäude öffnen.', abgestellt: '' } },
      { id: uid('o'), name: 'Schacht Wiese', kind: 'schacht', pos: [1290, 820], notes: '', icalUrl: '', photo: null,
        wasser: { haehne: [{ id: uid('h'), name: 'Hahn Wiese / airbnb', info: '', area: null, foto: null, sommerwasser: true }], zaehler: [],
          abstellInfo: 'Hahn zu, Zapfstelle an der Wiese öffnen und leerlaufen lassen.', abgestellt: '' } },
    ];
    const iso = (d) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
    const todo = (o) => ({ id: uid('d'), title: '', description: '', targetType: '', targetId: '', location: '', status: 'offen',
      deadline: '', appointment: '', assignee: '', photos: [], createdAt: new Date(Date.now() - 3 * 864e5).toISOString(), doneAt: '', ...o });
    const todos = [
      todo({ title: 'Dusche tropft', description: 'Duschkopf und Dichtung tauschen.', targetType: 'parcel', targetId: parcels[5] ? parcels[5].id : '', status: 'planung', deadline: iso(5), assignee: 'Thomas' }),
      todo({ title: 'Zähler tauschen (Eichfrist)', targetType: 'box', targetId: boxes[2] ? boxes[2].id : '', status: 'arbeit', deadline: iso(20), appointment: `${iso(9)}T10:00`, assignee: 'Elektro Meyer' }),
      todo({ title: 'Baumschnitt am Hauptweg', location: 'Hauptweg', deadline: iso(-2), assignee: 'Thomas' }),
      todo({ title: 'Reparatur im Sanitärgebäude 2', description: 'Spülkasten Herren-WC läuft nach.', location: 'Sanitärgebäude 2', status: 'offen' }),
      todo({ title: 'Grillrost erneuern', targetType: 'place', targetId: places[1].id, status: 'erledigt', doneAt: iso(-1) }),
    ];

    const termin = (o) => ({ id: uid('k'), kind: 'termin', title: '', start: iso(0), end: iso(0), timeFrom: '', timeTo: '',
      targets: [], persons: [], notes: '', createdAt: new Date().toISOString(), ...o });
    const termine = [
      termin({ title: 'Wasser abstellen (Winter)', start: iso(3), end: iso(3), timeFrom: '09:00', timeTo: '12:00', targets: [], persons: ['Thomas'] }),
      termin({ kind: 'arbeit', title: 'Wege neu schottern', start: iso(6), end: iso(10), targets: [`place:${places[2].id}`], persons: ['Thomas', 'Bauhof Meyer'] }),
      termin({ kind: 'abwesenheit', title: 'Urlaub', start: iso(12), end: iso(19), persons: ['Thomas'] }),
      termin({ kind: 'reservierung', title: 'Vantreffen Nord', start: iso(15), end: iso(17), count: 40, targets: [`place:${places[1].id}`], persons: ['Thomas'] }),
    ];

    return { version: 1, parcels, boxes, tanks, meters, readings, places, todos, termine, demo: true };
  }

  /* ---------- Store ---------- */

  const Store = {
    STATUS, MOVE_OUT_COLOR, GAS, HEATING, RENT_DEFAULTS, RENT_RHYTHM, rentDefaults, rentCalc, SUPPLY, OBJECT_TYPES, PURPOSES, TODO_STATUS, PLACE_KINDS, TERMIN_KINDS, AIRBNB_DEFAULTS, supplyOf, uid, compareNr,
    isAirbnb: (o) => !!(o && (PLACE_KINDS[o.kind] || {}).airbnb),
    isSchacht: (o) => !!(o && o.kind === 'schacht'),
    // Sommerwasser wird je Absperrhahn festgelegt; ein Schacht zählt, sobald einer seiner Hähne Sommerwasser ist
    swHaehne: (o) => (o && o.wasser ? o.wasser.haehne.filter((x) => x.sommerwasser) : []),
    hatSommerwasser(o) { return this.swHaehne(o).length > 0; },
    kzLetter,
    nextZnr() { return this.data.places.filter((o) => o.kind === 'schacht' && o.wasser).flatMap((o) => o.wasser.zaehler).reduce((mx, z) => Math.max(mx, z.znr || 0), 0) + 1; },
    // Absperrhahn: Kennung „W-08/A“, Bezeichnung (ohne reine Nummern) und beides zusammen
    hahnCode: (o, x) => `${o.name}/${x.kz}`,
    hahnName: (x) => (x.name && !HAHN_NUM.test(x.name) ? x.name.trim() : ''),
    hahnLabel(o, x) { const n = this.hahnName(x); return `${this.hahnCode(o, x)}${n ? ` – ${n}` : ''}`; },
    nextKz(o) { const used = new Set(o.wasser.haehne.map((x) => x.kz)); let i = 0; while (used.has(kzLetter(i))) i++; return kzLetter(i); },
    // Ortsname für Listen: Wasserschächte wie Stromkästen/Gastanks mit ihrer Art davor
    placeLabel(o) {
      if (!o) return '';
      if (o.kind === 'schacht') return /schacht/i.test(o.name || '') ? o.name : `Wasserschacht ${o.name || ''}`.trim();
      return o.name || PLACE_KINDS[o.kind].label;
    },
    // Zähler im Stromkasten: Anzeige „S-06/55“ (Kasten/Zählernummer) – gespeichert bleibt die Zählernummer
    // Zähler im Haus mit Sicherung im Kasten: „S-18/im Haus“ (Zählernummer in Klammern dahinter)
    meterCode(m) {
      if (!m) return '';
      if (m.inHouse) {
        const fb = m.type === 'strom' ? this.box(this.houseBoxId(m)) : null;
        return fb ? `${fb.nr}/im Haus${m.number ? ` (${m.number})` : ''}` : m.number;
      }
      const b = m.boxId ? this.box(m.boxId) : null;
      return b && m.number ? `${b.nr}/${m.number}` : m.number;
    },
    // Einmalige Umbenennung: Schächte „2-01“ → „W-02“ (Nummer +1), Stromkästen „1-01“ → „S-01“, Gastanks „G-1“ → „G-01“
    renamePlan() {
      const pad = (n) => String(n).padStart(2, '0');
      const out = [];
      this.data.places.filter((o) => o.kind === 'schacht').forEach((o) => {
        const m = /^\s*2-(\d+)\s*$/.exec(o.name || '');
        if (m) out.push({ type: 'schacht', obj: o, from: o.name, to: `W-${pad(+m[1] + 1)}` });
      });
      this.data.boxes.forEach((b) => {
        const m = /^\s*1-(\d+)\s*$/.exec(String(b.nr || ''));
        if (m) out.push({ type: 'box', obj: b, from: b.nr, to: `S-${pad(+m[1])}` });
      });
      // Gastanks: „G-1“, „G1“ oder „1“ → „G-01“
      this.data.tanks.forEach((t) => {
        const m = /^\s*(?:G-?\s*)?(\d+)\s*$/i.exec(String(t.nr || ''));
        if (m && String(t.nr) !== `G-${pad(+m[1])}`) out.push({ type: 'tank', obj: t, from: t.nr, to: `G-${pad(+m[1])}` });
      });
      // Ziel schon vergeben (und wird nicht selbst umbenannt)? → auslassen
      const moving = new Set(out.map((r) => r.obj));
      out.forEach((r) => {
        const pool = r.type === 'schacht' ? this.data.places.filter((o) => o.kind === 'schacht').map((o) => [o, o.name])
          : r.type === 'tank' ? this.data.tanks.map((t) => [t, t.nr]) : this.data.boxes.map((b) => [b, b.nr]);
        r.conflict = pool.some(([x, n]) => !moving.has(x) && String(n).trim().toLowerCase() === r.to.toLowerCase())
          || out.filter((y) => y.type === r.type && y.to === r.to).length > 1;
      });
      return out;
    },
    applyRename(plan) {
      plan.filter((r) => !r.conflict).forEach((r) => { if (r.type === 'schacht') r.obj.name = r.to; else r.obj.nr = r.to; });
      this.save();
    },
    schaechte() { return this.data.places.filter((o) => o.kind === 'schacht').sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true })); },
    // Sommerwasser-Saison: ab 1. Juli bis 30. Juni des Folgejahres
    wasserSaison(d = new Date()) { const y = d.getFullYear(); return d.getMonth() >= 6 ? y : y - 1; },
    // Sommerwasser eines Schachts ist aus, wenn alle seine Sommerwasser-Hähne abgedreht sind
    isAbgestellt(o) { const sw = this.swHaehne(o); return sw.length > 0 && sw.every((x) => !!x.zu); },
    // Fehlende Orte aus dem Lageplan einmal je Gerät anlegen (feste IDs → kein Doppel bei mehreren Geräten).
    // Danach gelöschte Orte kommen auf diesem Gerät nicht wieder.
    ensurePlanPlaces() {
      try { if (localStorage.getItem(PLAN_PLACES_KEY)) return; } catch (e) { return; }
      if (this.mode === 'cloud' && window.Cloud && Cloud.missing.has('places')) return;
      let added = 0;
      PLAN_PLACES.forEach(({ near, ...p }) => {
        const exists = this.data.places.some((o) => o.id === p.id || (o.kind === p.kind
          && (!near || (o.pos && Math.hypot(o.pos[0] - p.pos[0], o.pos[1] - p.pos[1]) < near))));
        if (exists) return;
        this.data.places.push({ notes: '', icalUrl: '', photo: null, ...p, pos: [...p.pos] });
        added++;
      });
      try { localStorage.setItem(PLAN_PLACES_KEY, '1'); } catch (e) { /* egal */ }
      if (added) this.save();
    },
    // Reihenfolge: Londonbusse, Glampingzelte, Bäckerwagen, sonstige – innerhalb nach Name
    airbnbs() {
      const order = ['londonbus', 'glamping', 'baeckerwagen', 'unterkunft'];
      return this.data.places.filter((o) => this.isAirbnb(o))
        .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.name.localeCompare(b.name, 'de', { numeric: true }));
    },
    // Inserats-Link aus dem Kalender-Link ableiten (…/calendar/ical/123.ics → …/rooms/123)
    listingUrl(o) {
      const m = String(o.icalUrl || '').match(/^https:\/\/(www\.airbnb\.[a-z.]+)\/calendar\/ical\/(\d+)\.ics/);
      return m ? `https://${m[1]}/rooms/${m[2]}` : '';
    },
    // Bewohnt, aber Auszug steht fest?
    movingOut: (p) => !!p.freeFrom && (p.status === 'fest' || p.status === 'wochenende'),
    isFree: (p) => !!(STATUS[p.status] || STATUS.leer).free,
    data: null,
    listeners: [],

    mode: 'local',          // 'local' (Browser-Speicher) | 'cloud' (Supabase)
    sync: { state: 'idle', error: '' },
    syncListeners: [],
    _dirty: false,
    _flushing: false,
    _snapshot: null,
    lastFetch: 0,

    async init() {
      if (window.Cloud && Cloud.enabled) {
        this.mode = 'cloud';
        await this.refresh();
      } else {
        this.mode = 'local';
        this._loadLocal();
      }
    },

    _loadLocal() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          this.data = JSON.parse(raw);
          this._normalize();
          return;
        }
      } catch (e) {
        console.warn('Konnte Daten nicht laden', e);
      }
      this.data = seed();
      this._normalize();
      this.save();
    },

    // Cloud: kompletten Stand neu vom Server holen
    async refresh() {
      const data = await Cloud.fetchAll();
      // Während des Ladens lokal geändert? Dann nicht überschreiben (wird gerade gespeichert)
      if (this.data && this.hasPending) return false;
      this.data = data;
      this._normalize();
      this._snapshot = Cloud.snapshot(this.data);
      this.lastFetch = Date.now();
      return true;
    },

    _normalize() {
      const d = this.data;
      ['parcels', 'boxes', 'tanks', 'meters', 'readings', 'places', 'todos', 'termine'].forEach((k) => { if (!Array.isArray(d[k])) d[k] = []; });
      d.termine.forEach((k) => {
        if (!TERMIN_KINDS[k.kind]) k.kind = 'termin';
        ['title', 'start', 'end', 'timeFrom', 'timeTo', 'notes'].forEach((f) => { k[f] = k[f] || ''; });
        if (!k.end || k.end < k.start) k.end = k.start;
        if (!Array.isArray(k.targets)) k.targets = [];
        if (!Array.isArray(k.persons)) k.persons = [];
        k.count = k.count === null || k.count === undefined || isNaN(k.count) ? '' : k.count;
      });
      d.places.forEach((o) => {
        o.name = o.name || '';
        if (!PLACE_KINDS[o.kind]) o.kind = 'sonstiges';
        o.notes = o.notes || '';
        o.icalUrl = o.icalUrl || '';
        o.photo = o.photo && (o.photo.path || o.photo.data) ? o.photo : null;
      });
      d.todos.forEach((t) => {
        ['title', 'description', 'targetType', 'targetId', 'location', 'deadline', 'appointment', 'assignee', 'doneAt', 'calendar'].forEach((k) => { t[k] = t[k] || ''; });
        if (!TODO_STATUS[t.status]) t.status = 'offen';
        if (!Array.isArray(t.photos)) t.photos = [];
        t.createdAt = t.createdAt || new Date().toISOString();
      });
      d.parcels.forEach((p) => {
        p.tenant = Object.assign({ name: '', phone: '', email: '', address: '' }, p.tenant);
        if (!OBJECT_TYPES[p.objectType]) p.objectType = 'pacht';
        if (p.rent === undefined || p.rent === null) p.rent = '';
        p.winterWater = !!p.winterWater;
        p.miete = p.miete && typeof p.miete === 'object' ? p.miete : null;
        if (p.miete && (!p.miete.abrechnung || typeof p.miete.abrechnung !== 'object')) p.miete.abrechnung = {};
        p.dogs = Math.max(0, parseInt(p.dogs, 10) || 0);
        p.residents = Math.max(0, parseInt(p.residents, 10) || 0);
        p.leaseStart = p.leaseStart || '';
        p.freeFrom = p.freeFrom || '';
        if (!STATUS[p.status]) p.status = 'leer';
      });
      d.places.forEach((o) => {
        if (o.kind !== 'schacht') { if (o.wasser === undefined) o.wasser = null; return; }
        const w = o.wasser && typeof o.wasser === 'object' ? o.wasser : {};
        const hs = Array.isArray(w.haehne) ? w.haehne : [];
        // früher: Sommerwasser am Schacht → auf alle seine Hähne übertragen
        const alt = !!w.sommerwasser && !hs.some((x) => x.sommerwasser !== undefined);
        // früher: „abgestellt“ am Schacht (diesen Winter) → als „abgedreht“ auf die Sommerwasser-Hähne übertragen
        const now = new Date(), saison = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
        const altZu = w.abgestellt && w.abgestellt >= `${saison}-07-01` ? w.abgestellt : '';
        // Kennbuchstabe je Hahn (A, B, C …): aus „1“/„Hahn 2“ übernehmen, sonst der Reihe nach
        const used = new Set(hs.map((x) => x.kz).filter(Boolean));
        hs.forEach((x) => {
          if (x.kz) return;
          const m = HAHN_NUM.exec(x.name || '');
          let kz = m && +m[1] > 0 ? kzLetter(+m[1] - 1) : '';
          if (!kz || used.has(kz)) { let i = 0; while (used.has(kzLetter(i))) i++; kz = kzLetter(i); }
          x.kz = kz; used.add(kz);
        });
        o.wasser = {
          haehne: hs.map((x) => ({ id: x.id || uid('h'), kz: x.kz, name: x.name || '', info: x.info || '',
            area: Array.isArray(x.area) && x.area.length >= 3 ? x.area : null, foto: Array.isArray(x.foto) ? x.foto : null,
            sommerwasser: alt || !!x.sommerwasser,
            zu: typeof x.zu === 'string' ? x.zu : (altZu && (alt || x.sommerwasser) ? altZu : '') })),   // abgedreht seit (Datum) oder ''
          // mehrere Wasserzähler je Schacht (früher ein einzelner → in die Liste übernehmen)
          zaehler: (Array.isArray(w.zaehler) ? w.zaehler : w.zaehler && typeof w.zaehler === 'object' ? [w.zaehler] : []).map((z) => ({
            id: z.id || uid('z'), znr: +z.znr || 0, nr: z.nr || '', foto: Array.isArray(z.foto) ? z.foto : null,
            ablesungen: (Array.isArray(z.ablesungen) ? z.ablesungen : []).filter((a) => a && a.datum)
              .map((a) => ({ datum: a.datum, stand: Number(a.stand) })).sort((a, b) => a.datum.localeCompare(b.datum)) })),
          abstellInfo: w.abstellInfo || '', abgestellt: w.abgestellt || '',
        };
      });
      // Wasserzähler platzweit fortlaufend nummeriert (Z1, Z2 …): fehlende Nummern der Reihe nach (nach Schachtname) vergeben
      {
        const all = d.places.filter((o) => o.kind === 'schacht').sort((a, b) => compareNr(a.name || '', b.name || ''))
          .flatMap((o) => o.wasser.zaehler);
        let max = all.reduce((mx, z) => Math.max(mx, z.znr || 0), 0);
        const seen = new Set();
        all.forEach((z) => { if (!z.znr || seen.has(z.znr)) z.znr = ++max; seen.add(z.znr); });
      }
      d.boxes.forEach((b) => { if (b.limitKwh === undefined || b.limitKwh === null) b.limitKwh = ''; });
      d.meters.forEach((m) => {
        m.parcelId = m.parcelId || '';
        m.boxId = m.boxId || '';
        m.inHouse = !!m.inHouse;
        m.purpose = m.purpose || '';
        m.label = m.label || '';
        m.fuses = Array.isArray(m.fuses) ? m.fuses.map((f) => ({ nr: String(f.nr || ''), label: String(f.label || '') })) : [];
        m.fuseBoxId = m.fuseBoxId || '';
      });
    },

    save() {
      if (this.mode === 'cloud') {
        this._dirty = true;
        if (!this._flushing) this._flush();
      } else {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
        } catch (e) {
          alert('Speichern fehlgeschlagen: ' + e.message);
        }
      }
      this.listeners.forEach((fn) => fn());
    },

    // Cloud: Änderungen nacheinander hochladen, bis nichts mehr offen ist
    async _flush() {
      this._flushing = true;
      this._setSync('saving');
      try {
        while (this._dirty) {
          this._dirty = false;
          const cur = JSON.parse(JSON.stringify(this.data));
          await Cloud.push(cur, this._snapshot);
          this._snapshot = Cloud.snapshot(cur);
        }
        this._setSync('saved');
      } catch (e) {
        console.error('Speichern fehlgeschlagen', e);
        this._dirty = true;
        this._setSync('error', e.message || String(e));
      } finally {
        this._flushing = false;
      }
    },

    retry() {
      if (this.mode === 'cloud' && this._dirty && !this._flushing) this._flush();
    },

    get hasPending() { return this._dirty || this._flushing; },

    _setSync(state, error = '') {
      this.sync = { state, error };
      this.syncListeners.forEach((fn) => fn(this.sync));
    },
    onSync(fn) { this.syncListeners.push(fn); },

    onChange(fn) { this.listeners.push(fn); },

    reset() { this.data = seed(); this._normalize(); this.save(); },

    // Alle Daten durch die leeren Parzellen aus dem Lageplan ersetzen
    /*
     * Abgleich mit dem Lageplan über die Lage (nicht über die Nummer): Jede Parzelle im Bestand
     * wird der Plan-Parzelle zugeordnet, mit der sie sich am stärksten überdeckt.
     * → changes: neue Nummer; added: im Plan, aber nicht im Bestand; unmatched: nicht im Plan
     * (z. B. selbst gezeichnet). Mieter, Zähler, Ablesungen und To-Dos hängen an der Parzelle
     * (nicht an der Nummer) und bleiben beim Umnummerieren erhalten.
     */
    planSync() {
      const plan = (window.PLAN_DATA && window.PLAN_DATA.parcels) || [];
      const res = { changes: [], added: [], unmatched: [], shapes: [], matched: 0 };
      if (!plan.length || !window.polygonClipping) return res;
      const ring = (g) => [[...g.map((c) => [c[0], c[1]]), [g[0][0], g[0][1]]]];
      const area = (mp) => mp.reduce((s, poly) => s + poly.reduce((t, r, i) => {
        let a = 0;
        for (let k = 0; k < r.length - 1; k++) a += r[k][0] * r[k + 1][1] - r[k + 1][0] * r[k][1];
        return t + (i === 0 ? 1 : -1) * Math.abs(a / 2);
      }, 0), 0);
      const box = (g) => g.reduce((b, c) => [Math.min(b[0], c[0]), Math.min(b[1], c[1]), Math.max(b[2], c[0]), Math.max(b[3], c[1])], [Infinity, Infinity, -Infinity, -Infinity]);
      const planB = plan.map((pp) => ({ pp, b: box(pp.geometry), a: area([ring(pp.geometry)]) }));
      const pairs = [];
      this.data.parcels.forEach((p) => {
        if (!p.geometry || p.geometry.length < 3) return;
        const b = box(p.geometry), a = area([ring(p.geometry)]);
        planB.forEach((q, qi) => {
          if (q.b[0] > b[2] || q.b[2] < b[0] || q.b[1] > b[3] || q.b[3] < b[1]) return;
          let inter = 0;
          try { inter = area(window.polygonClipping.intersection(ring(p.geometry), ring(q.pp.geometry))); } catch (_) { return; }
          const iou = inter / (a + q.a - inter);
          if (iou > 0.5) pairs.push({ p, qi, iou, inter, a });
        });
      });
      pairs.sort((x, y) => y.iou - x.iou);
      const usedP = new Set(), usedQ = new Set();
      pairs.forEach(({ p, qi, iou, inter, a }) => {
        if (usedP.has(p.id) || usedQ.has(qi)) return;
        usedP.add(p.id); usedQ.add(qi);
        res.matched++;
        if (p.nr !== plan[qi].nr) res.changes.push({ id: p.id, from: p.nr, to: plan[qi].nr });
        // Neuer Umriss im Lageplan (z. B. Parzellen vergrößert): nur übernehmen, wenn der alte Umriss
        // fast ganz im neuen liegt und nur wenig kleiner ist – selbst geteilte/gezeichnete bleiben unberührt
        const grow = planB[qi].a / a;
        if (iou < 0.995 && iou > 0.75 && inter / a > 0.98 && grow >= 1 && grow < 1.35) res.shapes.push({ id: p.id, nr: plan[qi].nr, geometry: plan[qi].geometry });
      });
      res.unmatched = this.data.parcels.filter((p) => !usedP.has(p.id)).map((p) => ({ id: p.id, nr: p.nr }));
      res.added = plan.filter((_, qi) => !usedQ.has(qi));
      return res;
    },

    // Nummern aus dem Lageplan übernehmen, neue Plan-Parzellen leer ergänzen
    applyPlanSync(sync) {
      const newNrs = new Set([...sync.changes.map((c) => c.to), ...sync.added.map((pp) => pp.nr)]);
      const byId = new Map(this.data.parcels.map((p) => [p.id, p]));
      sync.changes.forEach((c) => { const p = byId.get(c.id); if (p) p.nr = c.to; });
      (sync.shapes || []).forEach((c) => { const p = byId.get(c.id); if (p) p.geometry = c.geometry.map((xy) => [xy[0], xy[1]]); });
      // nicht zugeordnete Parzellen, deren Nummer jetzt vergeben ist, kenntlich machen
      sync.unmatched.forEach((u) => {
        const p = byId.get(u.id);
        if (p && newNrs.has(p.nr)) p.nr = `${p.nr} (alt)`;
      });
      const fresh = planParcels();
      sync.added.forEach((pp) => { const np = fresh.find((x) => x.nr === pp.nr); if (np) this.data.parcels.push(np); });
      this.save();
    },

    // Orte und To-Dos bleiben erhalten (To-Dos alter Parzellen werden zu "allgemein")
    resetToPlan() {
      const old = this.data || {};
      const labels = Object.fromEntries((old.todos || []).map((t) => [t.id, this.todoTargetText(t)]));
      this.data = emptyFromPlan();
      this.data.places = old.places || [];
      this.data.termine = old.termine || [];
      this.data.todos = (old.todos || []).map((t) => (t.targetType && t.targetType !== 'place'
        ? { ...t, targetType: '', targetId: '', location: labels[t.id] } : t));
      this.save();
    },

    importJSON(obj) {
      if (!obj || !Array.isArray(obj.parcels)) throw new Error('Keine gültige Sicherungsdatei.');
      this.data = obj;
      this._normalize();
      this.save();
    },

    clearAll() {
      this.data = { version: 1, parcels: [], boxes: [], tanks: [], meters: [], readings: [], places: [], todos: [], termine: [] };
      this.save();
    },

    // Zugriff
    parcel(id) { return this.data.parcels.find((p) => p.id === id); },
    box(id) { return this.data.boxes.find((b) => b.id === id); },
    tank(id) { return this.data.tanks.find((t) => t.id === id); },
    meter(id) { return this.data.meters.find((m) => m.id === id); },
    place(id) { return this.data.places.find((o) => o.id === id); },
    todo(id) { return this.data.todos.find((t) => t.id === id); },
    termin(id) { return this.data.termine.find((k) => k.id === id); },
    deleteTermin(id) {
      this._detachTodos('termin', id);
      this.data.termine = this.data.termine.filter((k) => k.id !== id);
    },
    placesSorted() { return [...this.data.places].sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true })); },

    /* To-Dos */
    isDone: (t) => t.status === 'erledigt',
    isOverdue(t, today) { return !!t.deadline && t.status !== 'erledigt' && t.deadline < (today || new Date().toISOString().slice(0, 10)); },
    target(t) {
      const fn = { parcel: 'parcel', box: 'box', tank: 'tank', place: 'place', termin: 'termin' }[t.targetType];
      return fn ? this[fn](t.targetId) : null;
    },
    // "Parzelle 1.23", "Stromkasten 4", "Grillhütte", freier Ort oder "Allgemein"
    todoTargetText(t) {
      const o = this.target(t);
      if (o) {
        if (t.targetType === 'parcel') return `Parzelle ${o.nr}`;
        if (t.targetType === 'box') return `Stromkasten ${o.nr}`;
        if (t.targetType === 'tank') return `Gastank ${o.nr}`;
        if (t.targetType === 'place') return this.placeLabel(o);
        if (t.targetType === 'termin') return `${o.title || 'Reservierung / VA'} (${o.start.split('-').reverse().join('.')})`;
      }
      return t.location || 'Allgemein';
    },
    todosOf(type, id, withDone) {
      return this.data.todos.filter((t) => t.targetType === type && t.targetId === id && (withDone || t.status !== 'erledigt'));
    },
    // offene To-Dos je Ziel: Map "parcel:ID" → Anzahl
    openTodoCounts() {
      const m = new Map();
      this.data.todos.forEach((t) => {
        if (t.status === 'erledigt' || !t.targetType) return;
        const k = `${t.targetType}:${t.targetId}`;
        m.set(k, (m.get(k) || 0) + 1);
      });
      return m;
    },
    // Ziel wird gelöscht → To-Dos behalten den Namen als freien Ort
    _detachTodos(type, id) {
      this.data.todos.forEach((t) => {
        if (t.targetType === type && t.targetId === id) {
          t.location = `${this.todoTargetText(t)} (gelöscht)`;
          t.targetType = ''; t.targetId = '';
        }
      });
    },
    /* Sicherungen: hängen am Stromzähler; Kasten = Zählerkasten bzw. bei Zähler im Haus eigener Kasten */
    fuseBoxOf(m) { return m.type === 'strom' ? (m.inHouse ? this.houseBoxId(m) : m.boxId) || '' : ''; },
    // Zähler im Haus: Kasten mit Sicherung, ersatzweise der eingetragene Anschluss-Kasten
    houseBoxId(m) { return (m && (m.fuseBoxId || m.boxId)) || ''; },
    normFuse: (n) => String(n || '').replace(/\s/g, '').toUpperCase(),
    fusesText(m) {
      return (m.fuses || []).filter((f) => f.nr || f.label).map((f) => (f.label ? `${f.nr || '?'} (${f.label})` : f.nr)).join(', ');
    },

    deleteTodo(id) { this.data.todos = this.data.todos.filter((t) => t.id !== id); },
    deletePlace(id) {
      this._detachTodos('place', id);
      this.data.places = this.data.places.filter((o) => o.id !== id);
    },

    parcelsSorted() { return [...this.data.parcels].sort((a, b) => compareNr(a.nr, b.nr)); },
    boxesSorted() { return [...this.data.boxes].sort((a, b) => compareNr(a.nr, b.nr)); },
    tanksSorted() { return [...this.data.tanks].sort((a, b) => compareNr(a.nr, b.nr)); },

    metersOf(parcelId) { return parcelId ? this.data.meters.filter((m) => m.parcelId === parcelId) : []; },
    // Sortierung: erst Parzellen nach Nummer, dann Betriebszähler
    sortMeters(list) {
      const key = (m) => { const p = this.parcel(m.parcelId); return p ? '0 ' + p.nr : '1 ' + (PURPOSES[m.purpose] || '') + m.label; };
      return [...list].sort((a, b) => compareNr(key(a), key(b)));
    },
    // Zähler eines Kastens – auch Zähler im Haus, deren Sicherung in diesem Kasten sitzt („S-18/im Haus“)
    metersInBox(boxId) {
      if (!boxId) return [];
      return this.sortMeters(this.data.meters.filter((m) => (m.inHouse ? m.type === 'strom' && this.houseBoxId(m) === boxId : m.boxId === boxId)));
    },
    // Kasten, aus dem der Zähler den Strom bekommt (Zähler im Kasten bzw. Kasten mit der Sicherung)
    feedBoxOf(m) { return m && m.type === 'strom' ? this.box(m.inHouse ? this.houseBoxId(m) : m.boxId) : null; },
    serviceMeters() { return this.sortMeters(this.data.meters.filter((m) => !this.parcel(m.parcelId))); },
    isService(m) { return !this.parcel(m.parcelId); },
    isAirbnbPurpose(p) { return String(p || '').startsWith('airbnb_'); },
    // "Betrieb: Sanitäranlagen – Sanitärgebäude"
    // freier Zähler: im Kasten, aber (noch) keiner Parzelle und keinem Betrieb zugeordnet
    isFreeMeter: (m) => m.purpose === 'frei' && !m.parcelId,
    purposeText(m) {
      const base = m.purpose === 'frei' ? 'Frei (nicht zugeordnet)' : PURPOSES[m.purpose] || 'Betrieb';
      return m.label ? `${base} – ${m.label}` : base;
    },
    // Wo hängt der Zähler?
    meterPlace(m) {
      if (m.type === 'gas') return m.location || '';
      if (m.inHouse) { const fb = this.box(this.houseBoxId(m)); return fb ? `im Haus (Sicherung in Kasten ${fb.nr})` : 'im Haus'; }
      const b = this.box(m.boxId);
      return b ? `Kasten ${b.nr}` : '';
    },
    // Gleiche Zählernummer schon vergeben? (Leerzeichen/Groß-Klein egal)
    findMeterByNumber(number, exceptIds = []) {
      const n = String(number || '').replace(/\s/g, '').toLowerCase();
      if (!n) return null;
      return this.data.meters.find((m) => !exceptIds.includes(m.id) && String(m.number).replace(/\s/g, '').toLowerCase() === n) || null;
    },
    findParcelByNr(nr, exceptId) {
      const n = String(nr || '').trim().toLowerCase();
      return this.data.parcels.find((p) => p.id !== exceptId && String(p.nr).trim().toLowerCase() === n) || null;
    },
    parcelsOnTank(tankId) {
      return this.data.parcels.filter((p) => p.gas === 'tank' && p.gasTankId === tankId).sort((a, b) => compareNr(a.nr, b.nr));
    },

    readingsOf(meterId) {
      return this.data.readings.filter((r) => r.meterId === meterId).sort((a, b) => a.date.localeCompare(b.date));
    },
    // letzte Ablesung vor (exklusiv) bzw. bis (inklusiv) einem Datum
    readingBefore(meterId, date, inclusive) {
      const list = this.readingsOf(meterId).filter((r) => (inclusive ? r.date <= date : r.date < date));
      return list[list.length - 1] || null;
    },
    lastReading(meterId) {
      const list = this.readingsOf(meterId);
      return list[list.length - 1] || null;
    },
    // note: Notiz zum Stand (freiwillig; undefined = bisherige Notiz behalten)
    upsertReading(meterId, date, value, note) {
      const existing = this.data.readings.find((r) => r.meterId === meterId && r.date === date);
      const n = note === undefined ? undefined : String(note).trim();
      if (existing) { existing.value = value; if (n !== undefined) existing.note = n; }
      else this.data.readings.push({ id: uid('r'), meterId, date, value, note: n || '' });
    },
    readingDates(type) {
      const ids = new Set(this.data.meters.filter((m) => m.type === type).map((m) => m.id));
      return [...new Set(this.data.readings.filter((r) => ids.has(r.meterId)).map((r) => r.date))].sort();
    },

    // Löschen mit Aufräumen
    deleteParcel(id) {
      this._detachTodos('parcel', id);
      const meterIds = this.metersOf(id).map((m) => m.id);
      this.data.readings = this.data.readings.filter((r) => !meterIds.includes(r.meterId));
      this.data.meters = this.data.meters.filter((m) => m.parcelId !== id);
      this.data.parcels = this.data.parcels.filter((p) => p.id !== id);
    },
    deleteMeter(id) {
      this.data.readings = this.data.readings.filter((r) => r.meterId !== id);
      this.data.meters = this.data.meters.filter((m) => m.id !== id);
    },
    deleteBox(id) {
      this._detachTodos('box', id);
      this.data.meters.forEach((m) => { if (m.boxId === id) m.boxId = ''; if (m.fuseBoxId === id) m.fuseBoxId = ''; });
      this.data.boxes = this.data.boxes.filter((b) => b.id !== id);
    },
    deleteTank(id) {
      this._detachTodos('tank', id);
      this.data.parcels.forEach((p) => { if (p.gasTankId === id) p.gasTankId = ''; });
      this.data.tanks = this.data.tanks.filter((t) => t.id !== id);
    },

    // Fläche eines Polygons in m² (falls Maßstab bekannt)
    polygonArea(geometry) {
      const mpp = window.APP_CONFIG.map.metersPerPixel;
      if (!mpp || !geometry || geometry.length < 3) return null;
      let a = 0;
      for (let i = 0; i < geometry.length; i++) {
        const [x1, y1] = geometry[i];
        const [x2, y2] = geometry[(i + 1) % geometry.length];
        a += x1 * y2 - x2 * y1;
      }
      return Math.round(Math.abs(a / 2) * mpp * mpp);
    },
  };

  window.Store = Store;
})();
