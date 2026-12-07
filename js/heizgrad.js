/*
 * Tagesmitteltemperaturen für Hesedorf (Open-Meteo, kostenlos, ohne Anmeldung) und daraus „Heiz-Gewichte“
 * für die Gastank-Prognose: je kälter, desto mehr wird geheizt.
 *
 *   Gewicht eines Tages = max(0, 15 °C − Tagesmittel) + 3
 *   (15 °C = Heizgrenze; die 3 stehen für Kochen/Warmwasser, das auch im Sommer läuft)
 *
 * Quellen: vergangene Tage aus dem Archiv (archive-api.open-meteo.com, ca. 5 Tage Verzug),
 * die letzten 92 Tage + 16 Tage Vorhersage aus api.open-meteo.com. Fehlt ein Tag (weiter in der
 * Zukunft oder Dienst nicht erreichbar), wird ein langjähriges Monatsmittel genommen (Näherung).
 * Die Werte bleiben im Gerät gespeichert (localStorage), die Vorhersage wird alle 6 Std. erneuert.
 */
(function () {
  'use strict';

  const LAT = 53.23, LON = 9.32;
  const KEY = 'wch-tagestemp-1';
  // ungefähre langjährige Monatsmittel (°C) Raum Rotenburg/Bremen – nur Ersatz, wenn keine Messwerte da sind
  const NORMAL = [1.5, 2.0, 4.6, 8.6, 12.7, 15.6, 17.9, 17.6, 14.3, 10.2, 5.9, 2.7];
  const HEIZGRENZE = 15, GRUND = 3;

  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
  const today = () => iso(new Date());

  let store = { temps: {}, fcAt: 0, archTried: {} };
  try { const c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c && c.temps) store = { archTried: {}, ...c }; } catch (e) { /* egal */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* egal */ } };
  const listeners = [];
  let busy = null;

  function put(daily) {
    (daily && daily.time || []).forEach((d, i) => {
      const v = daily.temperature_2m_mean && daily.temperature_2m_mean[i];
      if (typeof v === 'number') store.temps[d] = Math.round(v * 10) / 10;
    });
  }

  const HeatDays = {
    HEIZGRENZE, GRUND,
    onChange(fn) { listeners.push(fn); },
    addDays, iso, today,
    temp(date) {
      const v = store.temps[date];
      return typeof v === 'number' ? v : NORMAL[Number(date.slice(5, 7)) - 1];
    },
    weight(date) { return Math.max(0, HEIZGRENZE - this.temp(date)) + GRUND; },
    // Summe der Gewichte über die Tage nach „from“ bis einschließlich „to“
    sum(from, to) {
      let s = 0;
      for (let d = addDays(from, 1), n = 0; d <= to && n < 2000; d = addDays(d, 1), n++) s += this.weight(d);
      return s;
    },
    // durchschnittliches Gewicht eines Tages übers Jahr (für die Umrechnung aus Zähler-Jahreswerten)
    yearAvg() { return NORMAL.reduce((t, x) => t + Math.max(0, HEIZGRENZE - x) + GRUND, 0) / 12; },
    // Messwerte ab „from“ besorgen (einmal je Tag fürs Archiv, Vorhersage alle 6 Std.)
    ensure(from) {
      if (busy) return busy;
      busy = (async () => {
        let changed = false;
        try {
          if (Date.now() - (store.fcAt || 0) > 6 * 3600000) {
            const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&timezone=Europe%2FBerlin&daily=temperature_2m_mean&past_days=92&forecast_days=16`);
            if (r.ok) { put((await r.json()).daily); store.fcAt = Date.now(); changed = true; }
          }
        } catch (e) { console.warn('Tagestemperaturen (Vorhersage)', e); }
        try {
          const end = addDays(today(), -6);
          let start = from && from < end ? from : null;
          // nur fehlende Tage im Archiv nachfragen
          while (start && start <= end && typeof store.temps[start] === 'number') start = addDays(start, 1);
          if (start && start <= end && store.archTried[start] !== today()) {
            store.archTried = { [start]: today() };
            const r = await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${LAT}&longitude=${LON}&timezone=Europe%2FBerlin&daily=temperature_2m_mean&start_date=${start}&end_date=${end}`);
            if (r.ok) { put((await r.json()).daily); changed = true; }
          }
        } catch (e) { console.warn('Tagestemperaturen (Archiv)', e); }
        save();
        busy = null;
        if (changed) listeners.forEach((fn) => { try { fn(); } catch (e) { console.warn(e); } });
      })();
      return busy;
    },
  };
  window.HeatDays = HeatDays;
})();
