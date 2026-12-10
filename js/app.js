/*
 * Platzverwaltung – Ansichten, Navigation und Bedienlogik.
 */
(function () {
  'use strict';

  const S = window.Store;
  const CFG = window.APP_CONFIG;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  /* ---------- Helfer ---------- */

  const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtNum = (v, digits = 0) => (v === null || v === undefined || v === '' || isNaN(v)) ? '–'
    : Number(v).toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: 2 });
  const fmtDate = (d) => (d ? d.split('-').reverse().join('.') : '–');
  // heutiges Datum in Ortszeit (toISOString wäre UTC – nach Mitternacht sonst noch "gestern")
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const unit = (type) => CFG.units[type] || '';
  const parseNum = (str) => {
    if (str === null || str === undefined) return NaN;
    const s = String(str).trim().replace(/\s/g, '');
    if (!s) return NaN;
    // "12.345,6" / "12345,6" → Komma = Dezimalzeichen; ohne Komma: "15.000" / "1.234.567" = Tausenderpunkte
    // (Punkt mit genau drei Ziffern dahinter, Betreiber 07.12.2026), sonst Punkt als Dezimalzeichen ("12345.6")
    const norm = s.includes(',') ? s.replace(/\./g, '').replace(',', '.')
      : /^[+-]?\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s;
    return Number(norm);
  };

  const ICON = {
    strom: '<svg viewBox="0 0 24 24" class="icon-strom"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
    gas: '<svg viewBox="0 0 24 24" class="icon-gas"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 3 3 0-3-1-5 0-8z"/></svg>',
    user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
    area: '<svg viewBox="0 0 24 24"><path d="M4 4h16v16H4zM4 9h16M9 4v16"/></svg>',
    map: '<svg viewBox="0 0 24 24"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zm0 0v14m6-12v14"/></svg>',
    edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
    download: '<svg viewBox="0 0 24 24"><path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/></svg>',
    upload: '<svg viewBox="0 0 24 24"><path d="M12 20V9m-5 5 5-5 5 5M5 4h14"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="M3 21l3-1 12-12-2-2L4 18zM14 6l2-2 4 4-2 2"/></svg>',
    scissors: '<svg viewBox="0 0 24 24"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.6 7.6 20 18M8.6 16.4 20 6"/></svg>',
    merge: '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="8" height="12" rx="1"/><rect x="13" y="6" width="8" height="12" rx="1"/><path d="M9 12h6"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    calendar: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    camera: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
    rotL: '<svg viewBox="0 0 24 24"><path d="M4 4v6h6"/><path d="M4.5 10A8 8 0 1 1 6 17"/></svg>',
    rotR: '<svg viewBox="0 0 24 24"><path d="M20 4v6h-6"/><path d="M19.5 10A8 8 0 1 0 18 17"/></svg>',
    house: '<svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-5h4v5"/></svg>',
    euro: '<svg viewBox="0 0 24 24"><path d="M17.5 6.2A7 7 0 1 0 17.5 17.8M4 10h10M4 14h10"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/></svg>',
    unlock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 7.6-1.7"/></svg>',
  };

  const statusOf = (p) => S.STATUS[p.status] || S.STATUS.leer;
  const nrBadge = (p, size = '') => `<span class="nr ${size}" style="background:${statusOf(p).color}">${h(p.nr)}</span>`;
  const statusBadge = (p) => `<span class="badge"><span class="dot" style="background:${statusOf(p).color}"></span>${h(statusOf(p).label)}</span>`;
  const tenantName = (p) => p.tenant.name || (S.isFree(p) ? 'frei' : 'Mieter nicht eingetragen');
  const serviceBadge = () => '<span class="nr nr-sm nr-service" title="Betriebszähler">B</span>';
  const objectOf = (p) => S.OBJECT_TYPES[p.objectType] || S.OBJECT_TYPES.pacht;
  const yesNo = (v) => v ? '<span class="yes">✓ ja</span>' : '<span class="no">✗ nein</span>';
  const dogsText = (p) => (p.dogs > 0 ? `${p.dogs} Hund${p.dogs > 1 ? 'e' : ''}` : 'keine');
  const residentsText = (p) => (p.residents > 0 ? `${p.residents} Person${p.residents > 1 ? 'en' : ''}` : '–');
  const fmtEuro = (v) => (v === '' || v === null || v === undefined || isNaN(v)) ? '–'
    : Number(v).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
  const hasShape = (p) => p.geometry && p.geometry.length >= 3;

  function gasText(p) {
    if (p.gas === 'tank') {
      const t = S.tank(p.gasTankId);
      return t ? `Gastank ${h(t.nr)}` : 'Gastank (nicht zugeordnet)';
    }
    return h(S.GAS[p.gas] || S.GAS.none);
  }

  function toast(msg) {
    const el = $('#toast');
    // offenes Fenster (<dialog>) liegt ganz oben – Meldung dort hinein, sonst wäre sie verdeckt
    const dlg = $('#dialog');
    const host = dlg && dlg.open ? dlg : document.body;
    if (el.parentNode !== host) host.appendChild(el);
    // schließt sich das Fenster gleich danach (z. B. „gespeichert“), Meldung wieder nach draußen holen
    if (host === dlg) dlg.addEventListener('close', () => { if (el.parentNode === dlg) document.body.appendChild(el); }, { once: true });
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { el.hidden = true; }, 2600);
  }

  function download(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function csv(rows) {
    const cell = (v) => {
      const s = typeof v === 'number' ? v.toLocaleString('de-DE', { useGrouping: false, maximumFractionDigits: 2 }) : String(v ?? '');
      return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    return '﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n');
  }

  /* Zählerkennung „S-02/55“: Kasten-Teil dunkelgrau, Zählernummer schwarz */
  function meterCodeHtml(m, empty = '—') {
    const code = S.meterCode(m);
    if (!code) return h(empty);
    const fb = m.inHouse && m.type === 'strom' ? S.box(S.houseBoxId(m)) : null;
    if (fb) return `<span class="mc-pre">${h(fb.nr)}/</span><span class="mc-nr">im Haus</span>${m.number ? `<span class="mc-sub"> (${h(m.number)})</span>` : ''}`;
    const b = m.boxId && !m.inHouse ? S.box(m.boxId) : null;
    if (b && m.number && code.startsWith(`${b.nr}/`)) return `<span class="mc-pre">${h(b.nr)}/</span><span class="mc-nr">${h(m.number)}</span>`;
    return `<span class="mc-nr">${h(code)}</span>`;
  }

  // Verbrauch mit Vorzeichen: +1.234 kWh bzw. −50 kWh (rückwärts gelaufen, rot)
  const fmtDiff = (d, type) => (d < 0 ? `<span class="warn">−${fmtNum(-d)} ${unit(type)}</span>` : `+${fmtNum(d)} ${unit(type)}`);

  /* Formular-Dialog: fields = [{name,label,type,value,options,required,full}] */
  function formDialog({ title, fields, submitLabel = 'Speichern', onSubmit, extra = '' }) {
    const dlg = $('#dialog');
    dlg.innerHTML = `
      <form method="dialog" novalidate>
        <h2>${h(title)}</h2>
        ${fields.map(fieldHtml).join('')}
        ${extra}
        <div class="dialog-actions">
          <button type="button" class="btn btn-ghost" data-cancel>Abbrechen</button>
          <button type="submit" class="btn">${h(submitLabel)}</button>
        </div>
      </form>`;
    const form = $('form', dlg);
    $('[data-cancel]', dlg).onclick = () => dlg.close();
    fields.filter((f) => f.suggest).forEach((f) => attachSuggest(form.elements[f.name], f.suggest, f.suggestWhen));
    form.onsubmit = (e) => {
      e.preventDefault();
      const values = Object.fromEntries(new FormData(form).entries());
      const missing = fields.find((f) => f.required && !String(values[f.name] || '').trim());
      if (missing) { toast(`Bitte „${missing.label}“ ausfüllen`); return; }
      const res = onSubmit(values);
      // onSubmit darf auch async sein (Rückfrage mit Ask.confirm) – dann erst nach der Antwort schließen
      if (res && typeof res.then === 'function') res.then((r) => { if (r !== false && dlg.open) dlg.close(); });
      else if (res !== false) dlg.close();
    };
    dlg.showModal();
    const first = $('input, select, textarea', form);
    if (first && window.matchMedia('(min-width: 861px)').matches) first.focus();
  }

  function fieldHtml(f) {
    const v = f.value ?? '';
    let input;
    if (f.type === 'select') {
      input = `<select name="${f.name}">${f.options.map(([val, label]) =>
        `<option value="${h(val)}"${String(val) === String(v) ? ' selected' : ''}>${h(label)}</option>`).join('')}</select>`;
    } else if (f.type === 'textarea') {
      input = `<textarea name="${f.name}" rows="3">${h(v)}</textarea>`;
    } else {
      const extra = f.type === 'number' ? ' inputmode="decimal" step="any"' : '';
      input = `<input type="${f.type || 'text'}" name="${f.name}" value="${h(v)}"${extra}${f.placeholder ? ` placeholder="${h(f.placeholder)}"` : ''}${f.autocomplete ? ` autocomplete="${f.autocomplete}"` : ''}>`;
    }
    return `<label class="field${f.full ? ' full' : ''}"><span>${h(f.label)}${f.required ? ' *' : ''}</span>${input}</label>`;
  }

  /* ---------- Mietangaben: mit Passwort verborgen, 1 Stunde offen (je Gerät) ---------- */
  // Hinweis: nur ein Sichtschutz in der App – wer im Team angemeldet ist, kann die Daten grundsätzlich laden.
  const MoneyLock = {
    KEY: 'wch-miete-offen-bis',
    PASS: 'MONEY',
    OPEN_MS: 60 * 60000,
    _mem: 0,
    editHook: null,   // Formular "Parzelle bearbeiten": Mietfelder ein-/ausblenden ohne Neuaufbau
    until() { try { return +localStorage.getItem(this.KEY) || 0; } catch (e) { return this._mem; } },
    isOpen() { return this.until() > Date.now(); },
    set(t) {
      this._mem = t;
      try { localStorage.setItem(this.KEY, String(t || 0)); } catch (e) { /* egal */ }
      this.schedule();
      this.refresh();
    },
    schedule() {
      clearTimeout(this._t);
      const left = this.until() - Date.now();
      if (left > 0) this._t = setTimeout(() => { this.set(0); toast('Mietangaben wieder gesperrt'); }, Math.min(left + 500, 2 ** 31 - 1));
    },
    refresh() {
      const page = $('#view-page');
      if (!page || page.hidden || $('#dialog').open) return;
      const hash = location.hash;
      const m = hash.match(/^#\/parzelle\/([^/?]+)$/);
      if (/^#\/kartei/.test(hash)) Kartei.render(page);
      else if (m) Detail.render(page, m[1]);
      else if (this.editHook) this.editHook();
    },
    lock() { this.set(0); toast('Mietangaben gesperrt'); },
    ask() {
      formDialog({
        title: 'Mietangaben entsperren',
        fields: [{ name: 'pw', label: 'Passwort', type: 'password', autocomplete: 'off', full: true }],
        extra: '<p class="small muted" style="margin:0">Bleibt auf diesem Gerät 1 Stunde offen, dann sperrt es sich wieder.</p>',
        submitLabel: 'Entsperren',
        onSubmit: (v) => {
          if (String(v.pw || '').trim().toUpperCase() !== this.PASS) { toast('Passwort stimmt nicht'); return false; }
          setTimeout(() => { this.set(Date.now() + this.OPEN_MS); toast('Mietangaben 1 Stunde entsperrt'); }, 0);
          return true;
        },
      });
    },
    // Knopf zum Entsperren bzw. Sperren (mit Uhrzeit, bis wann offen)
    button(small) {
      const cls = `btn btn-ghost${small ? ' btn-sm' : ''} money-btn`;
      if (!this.isOpen()) return `<button type="button" class="${cls}" data-money="open" title="Mietangaben mit Passwort entsperren">${ICON.lock}<span>Miete</span></button>`;
      const t = new Date(this.until()).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
      return `<button type="button" class="${cls} is-open" data-money="close" title="Offen bis ${t} – jetzt sperren">${ICON.unlock}<span>Sperren <small>bis ${t}</small></span></button>`;
    },
    bind(root) {
      $$('[data-money]', root).forEach((b) => b.onclick = () => (b.dataset.money === 'open' ? this.ask() : this.lock()));
    },
  };
  const mieteMissing = () => S.mode === 'cloud' && window.Cloud && Cloud.missingCols.has('parcels.miete');
  const fmtEuro2 = (v) => Number(v || 0).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
  // Abrechnungsjahr für Strom/Gas: Rechnungen gehen im Folgejahr raus → Vorjahr
  const billYear = () => new Date().getFullYear() - 1;
  const hasGasBill = (p) => p.gas === 'tank' || S.metersOf(p.id).some((m) => m.type === 'gas');
  const billOf = (p, y) => (p.miete && p.miete.abrechnung && p.miete.abrechnung[y]) || {};
  function setBill(p, y, kind, val) {
    if (!p.miete) p.miete = { abrechnung: {} };
    if (!p.miete.abrechnung) p.miete.abrechnung = {};
    p.miete.abrechnung[y] = { ...(p.miete.abrechnung[y] || {}), [kind]: !!val };
    S.save();
  }
  // Mietwerte eines Mieters: gespeicherte Werte, fehlende aus den Standardpreisen
  const mieteOf = (p) => ({ ...S.rentDefaults(p), ...(p.miete || {}) });

  /* ---------- freie Nummern vorschlagen ---------- */

  // Freie Nummern: zuerst Lücken (z. B. 1.44 fehlt), dann die nächste nach der höchsten.
  // Parzellen sind "Block.Nr" (1.01 … / 2.01 …), Kästen und Tanks einfache Zahlen.
  function freeNrs(list, block) {
    const used = new Set();
    // Kästen/Tanks mit Vorsatz („S-01“, „G-02“): neue Nummern im selben Stil vorschlagen
    const pre = block == null ? (list.map((x) => (/^([A-Za-z]+)-\d+$/.exec(String(x.nr || '').trim()) || [])[1]).find(Boolean) || '') : '';
    list.forEach((x) => {
      const m = String(x.nr || '').trim().match(block == null ? /^(?:[A-Za-z]+-)?(\d+)/ : /^(\d+)\.(\d+)/);
      if (!m) return;
      if (block == null) used.add(+m[1]);
      else if (+m[1] === +block) used.add(+m[2]);
    });
    const max = used.size ? Math.max(...used) : 0;
    const out = [];
    for (let n = 1; n <= max + 1; n++) {
      if (used.has(n)) continue;
      out.push(block == null ? (pre ? `${pre}-${String(n).padStart(2, '0')}` : String(n)) : `${block}.${String(n).padStart(2, '0')}`);
    }
    return out;
  }
  const parcelBlocks = () => {
    const b = new Set(S.data.parcels.map((p) => (String(p.nr).match(/^(\d+)\./) || [])[1]).filter(Boolean).map(Number));
    if (!b.size) b.add(1);
    return [...b].sort((x, y) => x - y);
  };
  // Vorschläge passend zur Eingabe: "1" / "1." / "1.4" → freie Nummern aus diesem Block
  function suggestParcelNr(typed) {
    const t = String(typed || '').trim();
    const firsts = parcelBlocks().map((b) => freeNrs(S.data.parcels, b)[0]);
    // ganze, noch freie Nummer eingetragen → sie plus je Block die erste freie anbieten
    if (firsts.includes(t) || (t && !S.findParcelByNr(t) && /^\d+\.\d{2}/.test(t))) return [t, ...firsts.filter((x) => x !== t)];
    const m = t.match(/^(\d+)(?:\.(\d*))?$/);
    if (m && parcelBlocks().includes(+m[1])) {
      const rest = m[2] || '';
      const free = freeNrs(S.data.parcels, +m[1]);
      const nrOf = (x) => x.split('.')[1];
      let fit = free;
      if (rest) {
        fit = free.filter((x) => nrOf(x).startsWith(rest) || nrOf(x).replace(/^0/, '').startsWith(rest));
        if (!fit.length) fit = free.filter((x) => +nrOf(x) >= +rest);
      }
      return (fit.length ? fit : free).slice(0, 4);
    }
    return firsts;
  }
  const suggestSimpleNr = (list) => () => freeNrs(list, null).slice(0, 4);
  const nextNr = (list) => freeNrs(list, null)[0];
  const nextParcelNr = () => suggestParcelNr('')[0];

  // Chips "Frei: 1.44 · 1.46" unter dem Eingabefeld, aktualisiert beim Tippen
  // when(wert): nur dann anzeigen (z. B. bei bestehender Parzelle nur, wenn die Nummer vergeben ist)
  function attachSuggest(input, suggest, when) {
    if (!input) return;
    const box = document.createElement('div');
    box.className = 'nr-suggest';
    input.closest('.field').appendChild(box);
    const update = () => {
      const list = when && !when(input.value) ? [] : suggest(input.value).filter(Boolean);
      const taken = list.length && !list.includes(input.value.trim()) && input.value.trim() !== '';
      box.innerHTML = list.length ? `<span>${taken ? 'Noch frei:' : 'Frei:'}</span>${list.map((n) =>
        `<button type="button" class="chip${n === input.value.trim() ? ' is-active' : ''}" data-nr="${h(n)}">${h(n)}</button>`).join('')}` : '';
    };
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-nr]'); if (!b) return;
      input.value = b.dataset.nr; update(); input.focus();
    });
    input.addEventListener('input', update);
    update();
  }

  /* ---------- Geometrie für Teilen / Verbinden (Kartenpixel) ---------- */

  const Geo = {
    GAP: 9, // Lücke zwischen Parzellen wie im Lageplan
    ring: (g) => [[...g.map((c) => [c[0], c[1]]), [g[0][0], g[0][1]]]],
    area(r) {
      let a = 0;
      for (let i = 0; i < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length]; a += x1 * y2 - x2 * y1; }
      return Math.abs(a / 2);
    },
    // größtes Teilstück einer MultiPolygon-Antwort als offener Ring, ohne überflüssige Punkte
    biggest(mp) {
      let best = null, bestA = 0;
      (mp || []).forEach((poly) => {
        const r = poly[0].slice(0, -1);
        const a = Geo.area(r);
        if (a > bestA) { bestA = a; best = r; }
      });
      return best ? Geo.clean(best) : null;
    },
    clean(r) {
      let pts = r.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
      let changed = true;
      while (changed && pts.length > 3) {
        changed = false;
        for (let i = 0; i < pts.length; i++) {
          const a = pts[(i - 1 + pts.length) % pts.length], b = pts[i], c = pts[(i + 1) % pts.length];
          const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
          if (Math.abs(cross) < 0.5 || Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.3) { pts.splice(i, 1); changed = true; break; }
        }
      }
      return pts;
    },
    // Halbebene links/rechts der Linie a→b, um "offset" von der Linie weggerückt
    halfPlane(a, b, side, offset) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      const n = [-d[1] * side, d[0] * side];
      const p = [a[0] + n[0] * offset, a[1] + n[1] * offset];
      const F = 1e5;
      return [[[p[0] - d[0] * F, p[1] - d[1] * F], [p[0] + d[0] * F, p[1] + d[1] * F],
        [p[0] + d[0] * F + n[0] * F, p[1] + d[1] * F + n[1] * F], [p[0] - d[0] * F + n[0] * F, p[1] - d[1] * F + n[1] * F],
        [p[0] - d[0] * F, p[1] - d[1] * F]]];
    },
    split(g, a, b) {
      const pa = Geo.biggest(polygonClipping.intersection(Geo.ring(g), Geo.halfPlane(a, b, 1, Geo.GAP / 2)));
      const pb = Geo.biggest(polygonClipping.intersection(Geo.ring(g), Geo.halfPlane(a, b, -1, Geo.GAP / 2)));
      if (!pa || !pb || Geo.area(pa) < 40 || Geo.area(pb) < 40) return null;
      return [pa, pb];
    },
    distToRing(pt, r) {
      let best = Infinity;
      for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length];
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const t = Math.max(0, Math.min(1, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
        best = Math.min(best, Math.hypot(pt[0] - a[0] - t * dx, pt[1] - a[1] - t * dy));
      }
      return best;
    },
    hull(points) {
      const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      const lower = [], upper = [];
      p.forEach((pt) => { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], pt) <= 0) lower.pop(); lower.push(pt); });
      p.reverse().forEach((pt) => { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], pt) <= 0) upper.pop(); upper.push(pt); });
      return lower.slice(0, -1).concat(upper.slice(0, -1));
    },
    // zwei benachbarte Parzellen zu einer verbinden (Lücke dazwischen schließen)
    merge(g1, g2) {
      const reach = Geo.GAP + 6;
      const near = [...g1.filter((pt) => Geo.distToRing(pt, g2) <= reach), ...g2.filter((pt) => Geo.distToRing(pt, g1) <= reach)];
      if (near.length < 3) return null;
      const bridge = Geo.hull(near);
      if (bridge.length < 3) return null;
      const res = polygonClipping.union(Geo.ring(g1), Geo.ring(g2), Geo.ring(bridge));
      if (!res || res.length !== 1) return null;
      return Geo.clean(res[0][0].slice(0, -1));
    },
    // Richtung der längsten Kante (zum Ausrichten der Trennlinie)
    mainDir(g) {
      let best = [1, 0], bestL = 0;
      g.forEach((a, i) => {
        const b = g[(i + 1) % g.length];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l > bestL) { bestL = l; best = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }
      });
      return best;
    },
  };

  /* ======================================================================
     KARTE
     ====================================================================== */

  const MapUI = {
    // eingeklappt? Wahl wird gemerkt; ohne gemerkte Wahl am Handy eingeklappt
    legendCollapsed: (() => {
      try { const v = localStorage.getItem('wch-legend'); if (v) return v === 'zu'; } catch (_) { /* egal */ }
      return window.matchMedia('(max-width: 860px)').matches;
    })(),

    init() {
      MapView.init($('#map'), {
        onSelect: (type, id) => { location.hash = `#/karte/${type}/${id}`; },
        onClear: () => { location.hash = '#/karte'; },
        onModeChange: () => this.renderModebar(),
        schachtTip: (o) => Wasser.tipHtml(o),
        tankTip: (t) => TankLevel.tipHtml(t),
        schachtWarn: (o) => Wasser.frostOpen(o).length > 0,
      });

      $$('.segmented [data-color]').forEach((btn) => btn.addEventListener('click', () => {
        MapView.colorMode = btn.dataset.color;
        $$('.segmented [data-color]').forEach((b) => b.classList.toggle('is-active', b === btn));
        MapView.render();
        this.renderLegend();
      }));

      $('#btn-edit').addEventListener('click', () => this.setEdit(!MapView.editMode));
      this.initSearch();
      this.renderLegend();
      this.renderModebar();
    },

    setEdit(on) {
      if (!on) MapView.cancelMode();
      MapView.setEditMode(on);
      $('#btn-edit').setAttribute('aria-pressed', String(on));
      this.renderModebar();
      // offenes Infofenster neu aufbauen (zeigt im Bearbeitungsmodus Teilen/Verbinden)
      const sel = MapView.selected;
      if (sel && !$('#map-panel').hidden) this.showPanel(sel.type, sel.id);
    },

    renderLegend() {
      const el = $('#map-legend');
      const sh = MapView.show;
      const items = MapView.colorMode === 'supply'
        ? Object.values(S.SUPPLY).map((x) => [`background:${x.color}`, x.label])
        : [...Object.values(S.STATUS).map((x) => [`background:${x.color}`, x.label]),
          [`background:linear-gradient(135deg, ${S.STATUS.fest.color} 50%, ${S.MOVE_OUT_COLOR} 50%)`, 'wird frei']];
      const cb = (key, label) => `<label><input type="checkbox" data-layer="${key}" ${sh[key] ? 'checked' : ''}> ${label}</label>`;
      el.className = 'legend' + (this.legendCollapsed ? ' is-collapsed' : '');
      el.innerHTML = `
        <button type="button" class="legend-toggle" aria-expanded="${!this.legendCollapsed}">Legende &amp; Ebenen <svg class="legend-chev${this.legendCollapsed ? '' : ' is-open'}" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg></button>
        <div class="legend-body">
          <h4>${MapView.colorMode === 'supply' ? 'Versorgung / Heizung' : 'Status der Parzelle'}</h4>
          <ul>${items.map(([st, l]) => `<li><span class="swatch" style="${st}"></span>${h(l)}</li>`).join('')}</ul>
          <div class="toggles">
            <h4>Auf der Map zeigen</h4>
            ${cb('boxes', `${ICON.strom} Stromkästen`)}
            ${cb('tanks', `${ICON.gas} Gastanks`)}
            ${cb('places', `<span class="legend-ico">${ICON.pin}</span> Orte / Gebäude`)}
            ${cb('airbnb', `<span class="legend-ico">${ICON.house}</span> airbnb`)}
            ${cb('wasser', `<span class="legend-ico legend-wasser">${S.PLACE_KINDS.schacht.icon}</span> Wasser`)}
            ${cb('todos', `<span class="pb pb-todo">${ICON.check}1</span> Offene To-Dos`)}
            ${cb('ww', '<span class="pb pb-ww">WW</span> Winterwasser')}
            ${cb('persons', `<span class="pb pb-icons pb-person">${MapView.icons.person}</span> Bewohner`)}
            ${cb('dogs', `<span class="pb pb-icons pb-dog">${MapView.icons.dog}</span> Hunde`)}
            ${cb('miet', '<span class="pb pb-miet">M</span> Mietobjekt')}
            ${cb('pacht', '<span class="pb pb-pacht">P</span> Pachtgrundstück')}
            ${CFG.map.aerial ? cb('aerial', 'Satellitenbild') : ''}
          </div>
        </div>`;
      $('.legend-toggle', el).onclick = () => {
        this.legendCollapsed = !this.legendCollapsed;
        try { localStorage.setItem('wch-legend', this.legendCollapsed ? 'zu' : 'auf'); } catch (_) { /* egal */ }
        this.renderLegend();
      };
      $$('[data-layer]', el).forEach((box) => box.onchange = () => {
        if (box.dataset.layer === 'aerial') { MapView.setAerial(box.checked); return; }
        sh[box.dataset.layer] = box.checked;
        MapView.render();
      });
    },

    renderModebar() {
      const bar = $('#map-modebar');
      const mode = MapView.mode;
      const snapToggle = `<label class="snap-toggle" title="Aus = Freiform (beliebige Winkel)"><input type="checkbox" data-snap ${MapView.snap ? 'checked' : ''}> Auf rechte Winkel einrasten</label>`;
      if (mode && mode.kind === 'line') {
        bar.innerHTML = `
          <span class="grow">${h(mode.label || 'Teilen')}: Anfang und Ende der Trennlinie antippen</span>
          ${snapToggle}
          <button type="button" class="btn btn-ghost btn-sm" data-act="cancel">Abbrechen</button>`;
      } else if (mode && mode.kind === 'pick') {
        bar.innerHTML = `
          <span class="grow">${h(mode.label || 'Parzelle wählen')}</span>
          <button type="button" class="btn btn-ghost btn-sm" data-act="cancel">Abbrechen</button>`;
      } else if (mode && mode.kind === 'draw') {
        const n = mode.points.length;
        bar.innerHTML = `
          <span class="grow">${h(mode.label || 'Umriss zeichnen')}: Ecken nacheinander antippen${mode.ortho ? ', Kanten werden rechtwinklig' : ''} (${n} Punkt${n === 1 ? '' : 'e'})</span>
          ${mode.ortho ? '' : snapToggle}
          <button type="button" class="btn btn-ghost btn-sm" data-act="undo" ${n ? '' : 'disabled'}>Rückgängig</button>
          <button type="button" class="btn btn-ghost btn-sm" data-act="cancel">Abbrechen</button>
          <button type="button" class="btn btn-sm" data-act="finish" ${n >= 3 ? '' : 'disabled'}>${mode.ortho ? 'Bereich speichern' : 'Umriss speichern'}</button>`;
      } else if (mode && mode.kind === 'place') {
        bar.innerHTML = `
          <span class="grow">${h(mode.label || 'Position wählen')}: auf die gewünschte Stelle in der Map tippen</span>
          <button type="button" class="btn btn-ghost btn-sm" data-act="cancel">Abbrechen</button>`;
      } else if (MapView.editMode) {
        bar.innerHTML = `
          <span class="grow">Bearbeitungsmodus – Kästen, Tanks und Orte lassen sich verschieben</span>
          <button type="button" class="btn btn-ghost btn-sm" data-act="add-parcel">${ICON.plus} Parzelle</button>
          <button type="button" class="btn btn-ghost btn-sm" data-act="add-box">${ICON.plus} Stromkasten</button>
          <button type="button" class="btn btn-ghost btn-sm" data-act="add-tank">${ICON.plus} Gastank</button>
          <button type="button" class="btn btn-ghost btn-sm" data-act="add-place">${ICON.plus} Ort</button>
          <button type="button" class="btn btn-ghost btn-sm" data-act="add-schacht">${ICON.plus} Wasserschacht</button>
          <button type="button" class="btn btn-sm btn-dark" data-act="done">Fertig</button>`;
      } else {
        bar.hidden = true;
        return;
      }
      bar.hidden = false;
      $$('[data-act]', bar).forEach((b) => b.onclick = () => this.modeAction(b.dataset.act));
      const snap = $('[data-snap]', bar);
      if (snap) snap.onchange = () => MapView.setSnap(snap.checked);
      MapView.invalidate();
    },

    modeAction(act) {
      switch (act) {
        case 'undo': MapView.undoPoint(); break;
        case 'cancel': MapView.cancelMode(); break;
        case 'finish': MapView.finishDraw(); break;
        case 'done': this.setEdit(false); break;
        case 'add-parcel': Actions.newParcelOnMap(); break;
        case 'add-box': Actions.newBox(true); break;
        case 'add-tank': Actions.newTank(true); break;
        case 'add-place': Actions.editPlace(null); break;
        case 'add-schacht': Wasser.edit(null); break;
      }
    },

    initSearch() {
      const input = $('#map-search');
      const box = $('#map-search-results');
      const run = () => {
        const q = input.value.trim().toLowerCase();
        if (!q) { box.hidden = true; return; }
        const res = [];
        S.parcelsSorted().forEach((p) => {
          const meterNos = S.metersOf(p.id).flatMap((m) => [m.number.toLowerCase(), S.meterCode(m).toLowerCase()]);
          if (String(p.nr).toLowerCase() === q || String(p.nr).toLowerCase().startsWith(q) ||
              p.tenant.name.toLowerCase().includes(q) || meterNos.some((n) => n.includes(q))) {
            res.push({ type: 'parcel', id: p.id, html: `${nrBadge(p, 'nr-sm')}<span><strong>Parzelle ${h(p.nr)}</strong><br><span class="muted small">${h(tenantName(p))}</span></span>` });
          }
        });
        S.boxesSorted().forEach((b) => {
          if (`kasten ${b.nr}`.toLowerCase().includes(q) || `k${b.nr}`.toLowerCase() === q || b.location.toLowerCase().includes(q)) {
            res.push({ type: 'box', id: b.id, html: `<span class="pin pin-box" style="transform:none">${ICON.strom}<span>${h(b.nr)}</span></span><span><strong>Stromkasten ${h(b.nr)}</strong><br><span class="muted small">${h(b.location || '')}</span></span>` });
          }
        });
        S.tanksSorted().forEach((t) => {
          const nrs = S.parcelsOnTank(t.id).map((p) => p.nr);
          if (`tank ${t.nr}`.toLowerCase().includes(q) || `gastank ${t.nr}`.toLowerCase().includes(q) || `t${t.nr}`.toLowerCase() === q || String(t.nr).toLowerCase() === q) {
            res.push({ type: 'tank', id: t.id, html: `<span class="pin pin-tank" style="transform:none">${ICON.gas}<span>${h(t.nr)}</span></span><span><strong>Gastank ${h(t.nr)}</strong><br><span class="muted small">${nrs.length ? `Parzelle ${nrs.map(h).join(', ')}` : 'keine Parzelle'}</span></span>` });
          }
        });
        // Wasserschächte: Name, Hähne, Zählernummern
        S.schaechte().forEach((o) => {
          const w = o.wasser || { haehne: [], zaehler: [] };
          const hay = [Wasser.title(o), ...w.haehne.map((x) => S.hahnLabel(o, x)), ...w.zaehler.map((z) => `z${z.znr} ${z.nr}`)].join(' ').toLowerCase();
          if (!hay.includes(q)) return;
          const sub = [w.haehne.length ? `${w.haehne.length} ${w.haehne.length === 1 ? 'Hahn' : 'Hähne'}` : '', w.zaehler.length ? `Zähler ${w.zaehler.map((z) => z.nr).filter(Boolean).join(', ')}` : ''].filter(Boolean).join(' · ');
          res.push({ type: 'place', id: o.id, html: `<span class="pin pin-place pin-wasser" style="transform:none"><i>${S.PLACE_KINDS.schacht.icon}</i><span>${h(o.name)}</span></span><span><strong>${h(Wasser.title(o))}</strong><br><span class="muted small">${h(sub || 'Wasserschacht')}</span></span>` });
        });
        S.placesSorted().forEach((o) => {
          const kind = S.PLACE_KINDS[o.kind];
          if (S.isSchacht(o)) return;
          if (`${o.name} ${kind.label}`.toLowerCase().includes(q)) {
            res.push({ type: 'place', id: o.id, html: `<span class="pin pin-place" style="transform:none"><i>${kind.icon}</i></span><span><strong>${h(o.name || kind.label)}</strong><br><span class="muted small">${h(kind.label)}</span></span>` });
          }
        });
        box.innerHTML = res.length
          ? res.slice(0, 12).map((r) => `<button type="button" data-type="${r.type}" data-id="${r.id}">${r.html}</button>`).join('')
          : '<div class="muted small" style="padding:10px">Nichts gefunden</div>';
        box.hidden = false;
        $$('button', box).forEach((b) => b.onclick = () => {
          box.hidden = true;
          input.value = '';
          input.blur();
          location.hash = `#/karte/${b.dataset.type}/${b.dataset.id}`;
        });
      };
      input.addEventListener('input', run);
      input.addEventListener('focus', run);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { const first = $('button', box); if (first) first.click(); }
        if (e.key === 'Escape') { box.hidden = true; input.blur(); }
      });
      document.addEventListener('click', (e) => { if (!e.target.closest('.search')) box.hidden = true; });
    },

    /* Infofenster */
    showPanel(type, id) {
      const panel = $('#map-panel');
      let html = '';
      if (type === 'parcel') html = this.parcelPanel(S.parcel(id));
      else if (type === 'box') html = this.boxPanel(S.box(id));
      else if (type === 'tank') html = this.tankPanel(S.tank(id));
      else if (type === 'place') html = this.placePanel(S.place(id));
      if (!html) { this.hidePanel(); return; }
      panel.innerHTML = '<div class="sheet-handle"></div>' + html;
      panel.hidden = false;
      $('.close', panel).onclick = () => { location.hash = '#/karte'; };
      $$('[data-goto]', panel).forEach((el) => el.addEventListener('click', () => { location.hash = el.dataset.goto; }));
      $$('[data-action]', panel).forEach((el) => el.addEventListener('click', () => Actions[el.dataset.action](el.dataset.id)));
      if (type === 'place' && S.isAirbnb(S.place(id))) this.bindAirbnbPanel(panel, S.place(id));
      else if (type === 'place' && S.isSchacht(S.place(id))) Wasser.bindPanel(panel, S.place(id));
      else if (type === 'place') this.bindRotate(panel, S.place(id));
      if (this._panelKey !== type + id) $('.panel-body', panel).scrollTop = 0;
      this._panelKey = type + id;
    },

    hidePanel() { $('#map-panel').hidden = true; },

    // Zähler der Parzelle – gleiche Darstellung wie im Stromkasten-Fenster (Strom und Gas getrennt)
    parcelMeters(meters) {
      if (!meters.length) return '<div class="section-title">Zähler</div><p class="muted small">Keine Zähler hinterlegt.</p>';
      const block = (type, label) => {
        const ms = meters.filter((m) => m.type === type);
        if (!ms.length) return '';
        const kurz = true;   // Strom und Gas: nur Zähler (+ Sicherung), dazu der Durchschnitt; alles weitere unter „Details öffnen“
        return `<div class="section-title ws-st ${type === 'gas' ? 'is-gas' : 'is-strom'}">${BICO.meter}${label} · ${ms.length}</div>
          <div class="bx-group bx-plain">${ms.map((m) => this.boxMeterItem(m, kurz ? { reads: false } : {})).join('')}
          ${kurz ? `<div class="bx-avgline">${this.groupAvgHtml(ms)}</div>` : ''}</div>`;
      };
      return block('strom', 'Stromzähler') + block('gas', 'Gaszähler');
    },

    parcelPanel(p) {
      if (!p) return '';
      const meters = S.metersOf(p.id);
      return `
        <div class="panel-head">
          ${nrBadge(p)}
          <div class="title"><h2>Parzelle ${h(p.nr)}</h2>${statusBadge(p)}</div>
          <button class="close" aria-label="Schließen">${ICON.close}</button>
        </div>
        <div class="panel-body">
          <dl class="facts">
            <dt>Mieter</dt><dd>${p.tenant.name ? h(p.tenant.name) : `<span class="muted">${h(tenantName(p))}</span>`}</dd>
            ${p.tenant.phone ? `<dt>Telefon</dt><dd><a href="tel:${h(p.tenant.phone.replace(/[^\d+]/g, ''))}">${h(p.tenant.phone)}</a></dd>` : ''}
            <dt>Objekt</dt><dd>${h(objectOf(p).label)}</dd>
            <dt>Größe</dt><dd>${p.size ? fmtNum(p.size) + ' m²' : '–'}</dd>
            <dt>Winterwasser</dt><dd>${yesNo(p.winterWater)}</dd>
            <dt>Bewohner</dt><dd>${residentsText(p)}</dd>
            <dt>Hunde</dt><dd>${dogsText(p)}</dd>
            ${p.leaseStart ? `<dt>Mietbeginn</dt><dd>${fmtDate(p.leaseStart)}</dd>` : ''}
            ${p.freeFrom ? `<dt>Frei ab</dt><dd><strong>${fmtDate(p.freeFrom)}</strong></dd>` : ''}
            <dt>Heizung</dt><dd>${h(S.HEATING[p.heating] || '–')}</dd>
            <dt>Gas</dt><dd>${p.gas === 'tank' && S.tank(p.gasTankId)
              ? `<button class="link-btn" data-goto="#/karte/tank/${p.gasTankId}">${gasText(p)}</button>` : gasText(p)}</dd>
          </dl>
          ${this.parcelMeters(meters)}
          ${p.notes ? `<div class="section-title">Notizen</div><p class="small" style="margin:0;white-space:pre-line">${h(p.notes)}</p>` : ''}
          ${todoSection('parcel', p.id)}
          ${MapView.editMode ? `<div class="section-title">Umriss bearbeiten</div>
            <div class="card-actions" style="margin-top:0">
              <button class="btn btn-ghost btn-sm" data-action="drawParcel" data-id="${p.id}">${ICON.pen} Neu zeichnen</button>
              <button class="btn btn-ghost btn-sm" data-action="splitParcel" data-id="${p.id}">${ICON.scissors} Teilen</button>
              <button class="btn btn-ghost btn-sm" data-action="mergeParcel" data-id="${p.id}">${ICON.merge} Mit Nachbar verbinden</button>
            </div>` : ''}
        </div>
        <div class="panel-actions">
          <a class="btn" href="#/parzelle/${p.id}">Details öffnen</a>
          <a class="btn btn-ghost" href="#/parzelle/${p.id}/bearbeiten">${ICON.edit} Bearbeiten</a>
        </div>`;
    },

    meterItem(m, context) {
      const last = S.lastReading(m.id);
      const p = S.parcel(m.parcelId);
      const lastTxt = last ? `zuletzt ${fmtNum(last.value)} ${unit(m.type)} (${fmtDate(last.date)})` : 'noch kein Zählerstand';
      if (context === 'parcel') {
        const b = S.box(m.boxId);
        const where = m.type === 'strom'
          ? (m.inHouse ? (S.box(S.houseBoxId(m)) ? `im Haus · Sicherung in <button class="link-btn" data-goto="#/karte/box/${S.houseBoxId(m)}">Kasten ${h(S.box(S.houseBoxId(m)).nr)}</button>` : 'im Haus') : b ? `<button class="link-btn" data-goto="#/karte/box/${b.id}">Kasten ${h(b.nr)}</button>` : '<span class="warn">kein Kasten</span>')
            + (S.fusesText(m) ? ` · Sich. ${h(S.fusesText(m))}` : '')
          : h(m.location || 'Ort nicht angegeben');
        return `<li class="meter-item">${ICON[m.type]}<div class="body">
          <div class="line1">${m.type === 'strom' ? 'Strom' : 'Gas'} · <span class="mono">${meterCodeHtml(m)}</span></div>
          <div class="line2">${where} · ${lastTxt}</div></div></li>`;
      }
      // im Kasten / Tank: Parzelle im Vordergrund
      if (!p) {
        const free = S.isFreeMeter(m);
        return `<li class="meter-item">${free ? '<span class="nr nr-sm nr-free" title="Freier Zähler">F</span>' : serviceBadge()}
          <div class="body">
            <div class="line1">${h(S.purposeText(m))} <span class="badge">${free ? 'frei' : S.isAirbnbPurpose(m.purpose) ? 'airbnb' : 'Betrieb'}</span></div>
            <div class="line2"><span class="mono">${meterCodeHtml(m)}</span>${context === 'service' ? ` · ${h(S.meterPlace(m) || 'ohne Kasten')}` : ''}${S.fusesText(m) ? ` · Sich. ${h(S.fusesText(m))}` : ''} · ${lastTxt}</div>
          </div></li>`;
      }
      return `<li class="meter-item is-link" data-goto="#/karte/parcel/${p.id}" tabindex="0">
        ${nrBadge(p, 'nr-sm')}
        <div class="body">
          <div class="line1">${h(tenantName(p))}</div>
          <div class="line2"><span class="mono">${meterCodeHtml(m)}</span>${S.fusesText(m) ? ` · Sich. ${h(S.fusesText(m))}` : ''} · ${lastTxt}</div>
        </div></li>`;
    },

    // Stromkasten: Zähler nach Parzelle gruppiert – Parzelle (Nummer + Mieter) oben, darunter ihre Zähler
    // mit Sicherung und den letzten Ständen. Unveränderter Stand seit der letzten Ablesung → „inaktiv“ (ausgegraut).
    boxMeterGroups(meters, opts = {}) {
      const groups = [];
      const byKey = new Map();
      meters.forEach((m) => {
        // freie Zähler zusammen in einer Gruppe, Betriebszähler je Zweck
        const key = m.parcelId ? `p:${m.parcelId}` : S.isFreeMeter(m) ? 'frei' : `s:${S.purposeText(m)}`;
        if (!byKey.has(key)) { const g = { p: S.parcel(m.parcelId), meters: [] }; byKey.set(key, g); groups.push(g); }
        byKey.get(key).meters.push(m);
      });
      const fr = byKey.get('frei');   // freie Zähler ans Ende
      if (fr) { groups.splice(groups.indexOf(fr), 1); groups.push(fr); }
      return groups.map((g) => {
        const m0 = g.meters[0];
        const avg = opts.avg ? `<div class="bx-avgcol">${this.groupAvgHtml(g.meters)}</div>` : '';
        const head = g.p ? `${nrBadge(g.p, 'nr-xs')}<strong>${h(tenantName(g.p))}</strong>`
          : S.isFreeMeter(m0) ? `<span class="nr nr-xs nr-free">F</span><strong>Frei – nicht zugeordnet</strong>`
            : S.isAirbnbPurpose(m0.purpose) ? `<span class="nr nr-xs nr-free">A</span><strong>${h(S.purposeText(m0))}</strong>`
            : `<span class="nr nr-xs nr-free">B</span><strong>${h(S.purposeText(m0))} <span class="muted" style="font-weight:400">· Betrieb</span></strong>`;
        return `<li class="bx-group${g.p ? ' is-link' : ''}${avg ? ' has-avg' : ''}"${g.p ? ` data-goto="#/karte/parcel/${g.p.id}" tabindex="0"` : ''}>
          <div class="bx-head">${head}</div>${avg}
          ${g.meters.map((m) => this.boxMeterItem(m, opts)).join('')}
        </li>`;
      }).join('');
    },
    // Warnungen je Zähler (kleines „!“ an der Zeile, Text beim Überfahren):
    // rückwärts gelaufen (letzter Stand kleiner als der vorherige) und Verbrauch an einem freien Zähler
    meterWarnings(m) {
      const all = S.readingsOf(m.id);
      if (all.length < 2) return [];
      const a = all[all.length - 2], b = all[all.length - 1], u = unit(m.type), d = b.value - a.value;
      const w = [];
      if (d < 0) w.push(`Zähler läuft rückwärts: ${fmtNum(b.value)} ${u} am ${fmtDate(b.date)} ist kleiner als ${fmtNum(a.value)} ${u} am ${fmtDate(a.date)} (Zählertausch oder Tippfehler?)`);
      if (d > 0 && S.isFreeMeter(m)) w.push(`Verbrauch an einem freien Zähler: +${fmtNum(d)} ${u} zwischen ${fmtDate(a.date)} und ${fmtDate(b.date)} – keinem Mieter zugeordnet`);
      return w;
    },
    meterWarnHtml(m) {
      const w = this.meterWarnings(m);
      return w.length ? `<span class="warn-ico mw-warn" title="${h(w.join('\n'))}" aria-label="${h(w.join(' – '))}" tabindex="0">!</span>` : '';
    },
    // Durchschnittsverbrauch je Monat zwischen den beiden letzten Ablesungen eines Zählers
    // (null = weniger als zwei Stände). Inaktive Zähler liefern 0.
    monthlyAvg(m) {
      const all = S.readingsOf(m.id);
      if (all.length < 2) return null;
      const a = all[all.length - 2], b = all[all.length - 1];
      const days = (new Date(b.date) - new Date(a.date)) / 864e5;
      if (!(days > 0)) return null;
      return { value: (b.value - a.value) / (days / 30.44), from: a.date, to: b.date };
    },
    // Parzelle mit mehreren Zählern: Summe der Monatsdurchschnitte aller Zähler
    groupAvg(meters) {
      const avgs = meters.map((m) => this.monthlyAvg(m)).filter((a) => a && a.value >= 0);
      if (!avgs.length) return null;
      return {
        value: avgs.reduce((t, a) => t + a.value, 0), n: avgs.length,
        from: avgs.map((a) => a.from).sort()[0], to: avgs.map((a) => a.to).sort().pop(),
      };
    },
    groupAvgHtml(meters) {
      const a = this.groupAvg(meters);
      if (!a) return `<span class="bx-avg is-none" title="Kein Durchschnitt: weniger als zwei Ablesungen oder Zähler rückwärts gelaufen">Ø – / Monat</span>`;
      const tip = a.n > 1 ? `Summe aus ${a.n} Zählern, je zwischen den beiden letzten Ablesungen` : 'zwischen den beiden letzten Ablesungen';
      return `<span class="bx-avg" title="${h(tip)}"><span class="muted">Ø</span> <strong>${fmtNum(Math.round(a.value))} ${unit(meters[0].type)}</strong><span class="muted"> / Monat</span></span>
        <span class="bx-avg-per">${fmtDate(a.from)} – ${fmtDate(a.to)}</span>`;
    },
    // opts.n: Anzahl Stände (0 = nur der letzte, ohne Tabelle);
    // opts.more: restliche Stände zum Aufklappen
    boxMeterItem(m, opts = {}) {
      const fuse = S.fusesText(m);
      const all = S.readingsOf(m.id);
      const inaktivTag = (cls) => `<span class="bx-inaktiv ${cls}" title="Stand seit der letzten Ablesung unverändert">inaktiv</span>`;
      const inaktiv = all.length >= 2 && all[all.length - 1].value === all[all.length - 2].value;
      // inaktiv: nur der letzte Stand, ohne Verbrauch und ohne ältere Stände (eine Zeile)
      const n = inaktiv ? 1 : opts.n === undefined ? 3 : opts.n;
      const rs = all.slice(-(n || 1)).reverse();
      const older = opts.more && !inaktiv ? all.slice(0, Math.max(0, all.length - n)).reverse() : [];
      const ed = (r) => (opts.edit ? `<td class="rd-ed"><button type="button" class="rd-edit" data-edit-read="${r.id}" title="Zählerstand bearbeiten" aria-label="Zählerstand vom ${fmtDate(r.date)} bearbeiten">${ICON.edit}</button></td>` : '');
      const tcls = `ws-read${opts.edit ? ' is-edit' : ''}`;
      // Notiz: breit in eigener Spalte derselben Zeile (rd-note-cell), schmal als Zeile darunter (rd-note-row)
      const noteCell = (r) => `<td class="rd-note-cell" title="${h(r.note || '')}">${h(r.note || '')}</td>`;
      const noteRow = (r) => (r.note ? `<tr class="rd-note-row"><td colspan="5">${h(r.note)}</td></tr>` : '');
      const reads = rs.length ? `<table class="${tcls}"><tbody>${rs.map((r) => {
        const i = all.indexOf(r), prev = i > 0 ? all[i - 1] : null;
        return `<tr><td>${fmtDate(r.date)}</td><td class="num">${fmtNum(r.value)} ${unit(m.type)}</td><td class="num muted">${inaktiv ? inaktivTag('in-table') : prev ? fmtDiff(r.value - prev.value, m.type) : ''}</td>${noteCell(r)}${ed(r)}</tr>${noteRow(r)}`;
      }).join('')}</tbody></table>` : '<p class="muted small" style="margin:4px 0 0">Noch kein Zählerstand.</p>';
      const last = all[all.length - 1];
      const body = opts.reads === false ? ''
        : n === 0
        ? `<div class="bx-info bx-lastline">${last ? `<strong>${fmtNum(last.value)} ${unit(m.type)}</strong> <span class="muted">· ${fmtDate(last.date)}</span>${last.note ? ` <span class="muted">· ${h(last.note)}</span>` : ''}` : '<span class="muted">Noch kein Zählerstand.</span>'}</div>`
        : reads + (older.length ? `<details class="bx-more"><summary>Ältere Stände (${older.length})</summary><table class="${tcls}"><tbody>${older.map((r) => {
          const i = all.indexOf(r), prev = i > 0 ? all[i - 1] : null;
          return `<tr><td>${fmtDate(r.date)}</td><td class="num">${fmtNum(r.value)} ${unit(m.type)}</td><td class="num muted">${prev ? fmtDiff(r.value - prev.value, m.type) : ''}</td>${noteCell(r)}${ed(r)}</tr>${noteRow(r)}`;
        }).join('')}</tbody></table></details>` : '');
      return `<div class="bx-meter${m.type === 'gas' ? ' is-gas' : ''}${inaktiv ? ' is-inaktiv' : ''}" data-mid="${m.id}">
        <div class="bx-code">${BICO.meter}<strong class="mono">${meterCodeHtml(m, 'ohne Nummer')}</strong>${this.meterWarnHtml(m)}${fuse ? `<span class="bx-fuse">${BICO.fuse}${h(fuse)}</span>` : ''}${inaktiv ? inaktivTag(opts.reads !== false && n !== 0 ? 'has-tbl' : '') : ''}</div>
        ${body}
      </div>`;
    },

    boxPanel(b) {
      if (!b) return '';
      const meters = S.metersInBox(b.id);
      return `
        <div class="panel-head">
          <span class="pin pin-box" style="transform:none;height:42px;font-size:16px;padding:0 12px 0 8px">${ICON.strom}<span>${h(b.nr)}</span></span>
          <div class="title"><h2>Stromkasten ${h(b.nr)}</h2>${b.location ? `<span class="muted small">${h(b.location)}</span>` : ''}</div>
          <button class="close" aria-label="Schließen">${ICON.close}</button>
        </div>
        <div class="panel-body">
          <div class="section-title ws-st is-strom">${BICO.meter}Stromzähler${meters.length ? ` · ${meters.length}` : ''}</div>
          ${meters.length ? `<div class="bx-total"><span class="bx-total-l">Gesamt über den Kasten</span>${this.groupAvgHtml(meters)}</div>
          <ul class="bx-meters is-compact">${this.boxMeterGroups(meters, { reads: false })}</ul>` : '<p class="muted small">Diesem Kasten sind noch keine Zähler zugeordnet.</p>'}
          ${todoSection('box', b.id)}
        </div>
        <div class="panel-actions">
          <a class="btn" href="#/ablesung?typ=strom&gruppe=${b.id}">Zählerstände erfassen</a>
          <button class="btn btn-ghost" data-action="editBox" data-id="${b.id}">${ICON.edit} Bearbeiten</button>
        </div>`;
    },

    tankPanel(t) {
      if (!t) return '';
      const parcels = S.parcelsOnTank(t.id);
      const gms = parcels.flatMap((p) => S.metersOf(p.id).filter((m) => m.type === 'gas'));
      const ohne = parcels.filter((p) => !S.metersOf(p.id).some((m) => m.type === 'gas'));
      const items = (gms.length ? `<div class="bx-total is-gas"><span class="bx-total-l">Gesamt über den Tank</span>${this.groupAvgHtml(gms)}</div>
        <ul class="bx-meters is-compact">${this.boxMeterGroups(gms, { reads: false })}</ul>` : '')
        + (ohne.length ? `<ul class="meter-list" style="margin-top:6px">${ohne.map((p) => `<li class="meter-item is-link" data-goto="#/karte/parcel/${p.id}" tabindex="0">${nrBadge(p, 'nr-sm')}<div class="body"><div class="line1">${h(tenantName(p))}</div><div class="line2 warn">kein Gaszähler hinterlegt</div></div></li>`).join('')}</ul>` : '');
      return `
        <div class="panel-head">
          <span class="pin pin-tank" style="transform:none;height:42px;font-size:16px;padding:0 12px 0 8px">${ICON.gas}<span>${h(t.nr)}</span></span>
          <div class="title"><h2>Gastank ${h(t.nr)}</h2><span class="muted small">${h(t.capacity || '')}</span></div>
          <button class="close" aria-label="Schließen">${ICON.close}</button>
        </div>
        <div class="panel-body">
          ${t.notes ? `<p class="notice" style="margin-top:0">${h(t.notes)}</p>` : ''}
          ${TankLevel.html(t)}
          <div class="section-title">${parcels.length} angeschlossene Parzelle${parcels.length === 1 ? '' : 'n'}</div>
          ${parcels.length ? items : '<p class="muted small">Noch keine Parzellen angeschlossen.</p>'}
          ${todoSection('tank', t.id)}
        </div>
        <div class="panel-actions">
          <a class="btn" href="#/ablesung?typ=gas&gruppe=${t.id}">Zählerstände erfassen</a>
          <button class="btn btn-ghost" data-action="editTank" data-id="${t.id}">${ICON.edit} Bearbeiten</button>
        </div>`;
    },

    // Ferienunterkunft: Foto/Draufsicht, Monatskalender, To-Dos
    airbnbPanel(o) {
      const kind = S.PLACE_KINDS[o.kind];
      if (!this.calMonth || this.calMonth.id !== o.id) { const d = new Date(); this.calMonth = { id: o.id, y: d.getFullYear(), m: d.getMonth() }; }
      return `
        <div class="panel-head">
          <span class="pin pin-place" style="transform:none;height:42px;font-size:16px;padding:0 12px 0 8px"><i>${kind.icon}</i></span>
          <div class="title"><h2>${h(o.name || kind.label)}</h2>${(() => { const st = Airbnb.nowStatus(o); return st ? `<span class="ab-now is-${st.cls}">${st.text}</span>` : `<span class="muted small">${Airbnb.state === 'loading' ? 'Kalender wird geladen …' : 'Belegung unbekannt'}</span>`; })()}</div>
          <button class="close" aria-label="Schließen">${ICON.close}</button>
        </div>
        <div class="panel-body">
          <div class="airbnb-top">
            <label class="tile-wrap" title="${o.photo ? 'Foto ändern' : 'Foto hinzufügen'}">${Airbnb.tileHtml(o, { big: true })}
              <span class="tile-change" aria-label="${o.photo ? 'Foto ändern' : 'Foto hinzufügen'}">${ICON.camera}</span><input type="file" accept="image/*" hidden data-place-photo></label>
            <div class="airbnb-status">
              ${window.Waechter ? Waechter.compactHtml(o, MapView.editMode) : ''}
            </div>
          </div>
          ${window.Klima ? Klima.panelHtml(o, MapView.editMode) : ''}
          <div class="airbnb-notes">
            ${!o.icalUrl ? '<span class="muted small">Kein Kalender-Link hinterlegt (Bearbeiten)</span>' : ''}
            ${Airbnb.state === 'demo' ? '<span class="muted small">Testmodus: Beispiel-Belegung</span>' : ''}
            ${Airbnb.errors[o.id] ? `<span class="warn small">${h(Airbnb.errors[o.id])}</span>` : ''}
            ${MapView.editMode ? this.rotButtons() : ''}
          </div>
          <div id="airbnb-cal">${Airbnb.monthHtml(o, this.calMonth.y, this.calMonth.m)}</div>
          ${o.notes ? `<p class="small" style="margin:8px 0 0;white-space:pre-line">${h(o.notes)}</p>` : ''}
          ${todoSection('place', o.id, true)}
        </div>
        <div class="panel-actions">
          <button class="btn" data-goto="#/todo/neu?ziel=place:${o.id}&${backParam()}">${ICON.plus} To-Do</button>
          <button class="btn btn-ghost" data-action="editPlace" data-id="${o.id}">${ICON.edit} Bearbeiten</button>
        </div>`;
    },

    rotButtons() {
      return `<div class="rot-btns"><span class="small muted">Ausrichtung</span>
                <button type="button" class="btn btn-ghost btn-sm" data-rot="-15" aria-label="Nach links drehen">${ICON.rotL}</button>
                <button type="button" class="btn btn-ghost btn-sm" data-rot="15" aria-label="Nach rechts drehen">${ICON.rotR}</button></div>`;
    },

    bindRotate(panel, o) {
      $$('[data-rot]', panel).forEach((b) => b.onclick = () => {
        const p = o.pos || [0, 0];
        o.pos = [p[0], p[1], (((p[2] || 0) + +b.dataset.rot) % 360 + 360) % 360];
        S.save();
      });
    },

    bindAirbnbPanel(panel, o) {
      if (window.Waechter) Waechter.bind(panel, o, toast);
      if (window.Klima) Klima.bind(panel, o, toast);
      const cal = $('#airbnb-cal', panel);
      cal.addEventListener('click', (e) => {
        const b = e.target.closest('[data-cal]');
        if (!b) return;
        const d = new Date(this.calMonth.y, this.calMonth.m + +b.dataset.cal, 1);
        this.calMonth = { id: o.id, y: d.getFullYear(), m: d.getMonth() };
        cal.innerHTML = Airbnb.monthHtml(o, this.calMonth.y, this.calMonth.m);
      });
      this.bindRotate(panel, o);
      this.bindPlacePhoto(panel, o);
    },

    // Foto eines Orts (airbnb, Wasserschacht) hochladen / ändern
    bindPlacePhoto(panel, o) {
      const inp = $('[data-place-photo]', panel);
      if (inp) inp.onchange = async () => {
        const file = inp.files[0];
        inp.value = '';
        if (!file || blockIfMissing()) return;
        if (S.mode === 'cloud' && Cloud.missingCols.has('places.photo')) { alert('Für Fotos bitte zuerst supabase/update-7.sql ausführen.'); return; }
        $('.tile-change', panel).classList.add('is-busy');
        try {
          const old = o.photo;
          o.photo = await Photos.add(`ort-${o.id}`, file);
          delete Airbnb.photoUrls[o.id];
          S.save();
          if (old) Photos.remove([old]);
          await loadPlacePhotos();
          toast('Foto gespeichert');
        } catch (err) {
          alert(`Foto konnte nicht gespeichert werden:\n${err.message || err}`);
          $('.tile-change', panel).classList.remove('is-busy');
        }
      };
    },

    placePanel(o) {
      if (!o) return '';
      if (S.isAirbnb(o)) return this.airbnbPanel(o);
      if (S.isSchacht(o)) return Wasser.panelHtml(o);
      const kind = S.PLACE_KINDS[o.kind] || S.PLACE_KINDS.sonstiges;
      return `
        <div class="panel-head">
          <span class="pin pin-place" style="transform:none;height:42px;font-size:16px;padding:0 12px 0 8px"><i>${kind.icon}</i></span>
          <div class="title"><h2>${h(o.name || kind.label)}</h2><span class="muted small">${h(kind.label)}</span></div>
          <button class="close" aria-label="Schließen">${ICON.close}</button>
        </div>
        <div class="panel-body">
          ${o.notes ? `<p class="small" style="margin:0;white-space:pre-line">${h(o.notes)}</p>` : ''}
          ${todoSection('place', o.id, true)}
          ${MapView.editMode ? `<p class="muted small">Im Bearbeitungsmodus lässt sich das Symbol auf der Map verschieben.</p>${kind.top ? this.rotButtons() : ''}` : ''}
        </div>
        <div class="panel-actions">
          <button class="btn" data-goto="#/todo/neu?ziel=place:${o.id}&${backParam()}">${ICON.plus} To-Do</button>
          <button class="btn btn-ghost" data-action="editPlace" data-id="${o.id}">${ICON.edit} Bearbeiten</button>
        </div>`;
    },
  };

  /* ======================================================================
     AKTIONEN (Dialoge, Karte bearbeiten)
     ====================================================================== */

  const Actions = {
    editBox(id, afterCreate) {
      // Bestehender Kasten → eigene Seite mit Zählerverwaltung
      if (id) { location.hash = `#/kasten/${id}`; return; }
      const b = null;
      formDialog({
        title: b ? `Stromkasten ${b.nr} bearbeiten` : 'Neuer Stromkasten',
        fields: [
          { name: 'nr', label: 'Kasten-Nr.', value: b ? b.nr : nextNr(S.data.boxes), required: true, suggest: b ? null : suggestSimpleNr(S.data.boxes) },
          { name: 'location', label: 'Standort / Hinweis', value: b ? b.location : '', placeholder: 'z. B. am Hauptweg, hinter Parzelle 12' },
        ],
        extra: b ? `<button type="button" class="btn btn-danger btn-sm" data-del style="justify-self:start">${ICON.trash} Kasten löschen</button>` : '',
        onSubmit: (v) => {
          const nr = v.nr.trim();
          if (S.data.boxes.some((x) => x.nr === nr && x !== b)) { toast(`Kasten ${nr} gibt es schon`); return false; }
          if (b) { b.nr = nr; b.location = v.location.trim(); S.save(); toast('Gespeichert'); }
          else afterCreate({ id: S.uid('b'), nr, location: v.location.trim(), pos: null });
        },
      });
      const del = $('#dialog [data-del]');
      if (del) del.onclick = async () => {
        const n = S.metersInBox(b.id).length;
        if (!await Ask.confirm(`Stromkasten ${b.nr} wirklich löschen?${n ? `\n${n} Zähler verlieren damit ihre Kasten-Zuordnung.` : ''}`)) return;
        S.deleteBox(b.id); S.save(); $('#dialog').close(); toast('Kasten gelöscht');
        if (location.hash.startsWith('#/karte')) location.hash = '#/karte';
      };
    },

    editTank(id, afterCreate) {
      const t = id ? S.tank(id) : null;
      formDialog({
        title: t ? `Gastank ${t.nr} bearbeiten` : 'Neuer Gastank',
        fields: [
          { name: 'nr', label: 'Tank-Nr.', value: t ? t.nr : nextNr(S.data.tanks), required: true, suggest: suggestSimpleNr(S.data.tanks), suggestWhen: t ? (v) => S.data.tanks.some((x) => x.nr === v.trim() && x !== t) : null },
          { name: 'capacity', label: 'Größe / Füllmenge', value: t ? t.capacity : '', placeholder: 'z. B. 2.900 l' },
          { name: 'notes', label: 'Notizen', type: 'textarea', value: t ? t.notes : '' },
        ],
        extra: t ? `<button type="button" class="btn btn-danger btn-sm" data-del style="justify-self:start">${ICON.trash} Tank löschen</button>` : '',
        onSubmit: (v) => {
          const nr = v.nr.trim();
          if (S.data.tanks.some((x) => x.nr === nr && x !== t)) { toast(`Tank ${nr} gibt es schon`); return false; }
          if (t) { Object.assign(t, { nr, capacity: v.capacity.trim(), notes: v.notes.trim() }); S.save(); toast('Gespeichert'); }
          else afterCreate({ id: S.uid('t'), nr, capacity: v.capacity.trim(), notes: v.notes.trim(), pos: null });
        },
      });
      const del = $('#dialog [data-del]');
      if (del) del.onclick = async () => {
        const n = S.parcelsOnTank(t.id).length;
        if (!await Ask.confirm(`Gastank ${t.nr} wirklich löschen?${n ? `\n${n} Parzellen verlieren die Tank-Zuordnung.` : ''}`)) return;
        S.deleteTank(t.id); S.save(); $('#dialog').close(); toast('Tank gelöscht');
        if (location.hash.startsWith('#/karte')) location.hash = '#/karte';
      };
    },

    newBox(placeNow) {
      this.editBox(null, (b) => {
        S.data.boxes.push(b);
        S.save();
        if (placeNow) this.placeBox(b.id);
        else { toast(`Kasten ${b.nr} angelegt – jetzt Zähler hinzufügen`); location.hash = `#/kasten/${b.id}`; }
      });
    },
    newTank(placeNow) {
      this.editTank(null, (t) => {
        S.data.tanks.push(t);
        S.save();
        if (placeNow) this.placeTank(t.id); else toast(`Tank ${t.nr} angelegt`);
      });
    },

    _place(obj, label, type) {
      if (!location.hash.startsWith('#/karte')) location.hash = '#/karte';
      setTimeout(() => {
        MapView.startPlace((pt) => {
          const rot = obj.pos && obj.pos[2];
          obj.pos = rot ? [pt[0], pt[1], rot] : pt; S.save();
          go(`#/karte/${type}/${obj.id}`);
          toast(`${label} platziert`);
        });
        MapView.mode.label = `${label} platzieren`;
        MapUI.renderModebar();
      }, 50);
    },
    placeBox(id) { const b = S.box(id); if (b) this._place(b, `Stromkasten ${b.nr}`, 'box'); },

    // Ort (Spielplatz, Grillhütte, Sanitärgebäude …) anlegen / bearbeiten
    editPlace(id) {
      if (blockIfMissing()) return;
      const o = id ? S.place(id) : null;
      if (o && S.isSchacht(o)) { Wasser.edit(o.id); return; }
      formDialog({
        title: o ? `${o.name || 'Ort'} bearbeiten` : 'Neuer Ort auf der Karte',
        fields: [
          { name: 'kind', label: 'Art', type: 'select', value: o ? o.kind : 'sanitaer', options: Object.entries(S.PLACE_KINDS).filter(([k]) => k !== 'schacht').map(([k, v]) => [k, v.airbnb ? `${v.label} (airbnb)` : v.label]) },
          { name: 'name', label: 'Name', value: o ? o.name : '', placeholder: 'z. B. Sanitärgebäude 2', required: true },
          { name: 'icalUrl', label: 'airbnb-Kalender-Link (endet auf .ics)', value: o ? o.icalUrl : '', placeholder: 'https://www.airbnb.de/calendar/ical/….ics?t=…' },
          { name: 'notes', label: 'Notizen', type: 'textarea', value: o ? o.notes : '' },
        ],
        submitLabel: o ? 'Speichern' : 'Weiter: auf Map setzen',
        extra: o ? `<div class="card-actions" style="margin:0">
            <button type="button" class="btn btn-ghost btn-sm" data-move>Neu platzieren</button>
            <button type="button" class="btn btn-danger btn-sm" data-del>${ICON.trash} Ort löschen</button></div>` : '',
        onSubmit: (v) => {
          const ical = S.PLACE_KINDS[v.kind].airbnb ? v.icalUrl.trim() : '';
          if (ical && !/^https:\/\/[^ ]+\.ics(\?|$)/i.test(ical)) { toast('Der Kalender-Link muss mit https:// beginnen und .ics enthalten'); return false; }
          const data = { kind: v.kind, name: v.name.trim(), notes: v.notes.trim(), icalUrl: ical };
          if (o) {
            const changed = o.icalUrl !== data.icalUrl;
            Object.assign(o, data); S.save(); toast('Gespeichert');
            if (changed) setTimeout(() => Airbnb.load(true), 800);   // erst speichern, dann Kalender neu holen
            return;
          }
          const neu = { id: S.uid('o'), pos: null, ...data };
          if (!location.hash.startsWith('#/karte')) location.hash = '#/karte';
          setTimeout(() => {
            MapView.startPlace((pt) => {
              neu.pos = pt; S.data.places.push(neu); S.save();
              if (neu.icalUrl) setTimeout(() => Airbnb.load(true), 800);
              go(`#/karte/place/${neu.id}`);
              toast(`${neu.name} platziert`);
            });
            MapView.mode.label = `${neu.name} platzieren`;
            MapUI.renderModebar();
          }, 50);
        },
      });
      // Namen aus der Art vorschlagen, solange noch nichts eingetragen ist
      const dlg = $('#dialog');
      const kind = $('[name=kind]', dlg), name = $('[name=name]', dlg);
      const icalField = $('[name=icalUrl]', dlg).closest('.field');
      const syncIcal = () => { icalField.hidden = !S.PLACE_KINDS[kind.value].airbnb; };
      kind.addEventListener('change', syncIcal);
      syncIcal();
      if (!o) {
        const suggest = () => {
          const base = S.PLACE_KINDS[kind.value].label.split(' /')[0];
          const n = S.data.places.filter((x) => x.kind === kind.value).length;
          return n ? `${base} ${n + 1}` : base;
        };
        let auto = suggest();
        name.value = auto;
        kind.addEventListener('change', () => { if (!name.value || name.value === auto) { auto = suggest(); name.value = auto; } });
      }
      const del = $('[data-del]', dlg);
      if (del) del.onclick = async () => {
        const n = S.todosOf('place', o.id, true).length;
        if (!await Ask.confirm(`${o.name || 'Ort'} wirklich löschen?${n ? `\n${n} To-Do(s) bleiben erhalten (als allgemeine To-Dos).` : ''}`)) return;
        S.deletePlace(o.id); S.save(); dlg.close(); toast('Ort gelöscht');
        if (location.hash.startsWith('#/karte')) location.hash = '#/karte';
      };
      const mv = $('[data-move]', dlg);
      if (mv) mv.onclick = () => { dlg.close(); this._place(o, o.name || 'Ort', 'place'); };
    },
    placeTank(id) { const t = S.tank(id); if (t) this._place(t, `Gastank ${t.nr}`, 'tank'); },

    drawParcel(id) {
      const p = S.parcel(id);
      if (!p) return;
      if (!location.hash.startsWith('#/karte')) go(`#/karte/parcel/${id}`);
      setTimeout(() => {
        MapUI.hidePanel();
        MapView.startDraw((points) => {
          p.geometry = points;
          S.save();
          go(`#/karte/parcel/${p.id}`);
          toast(`Umriss von Parzelle ${p.nr} gespeichert`);
        }, () => { go(`#/karte/parcel/${p.id}`); });
        MapView.mode.label = `Parzelle ${p.nr}`;
        MapUI.renderModebar();
      }, 50);
    },

    splitParcel(id) {
      const p = S.parcel(id);
      if (!p || !hasShape(p)) return;
      setTimeout(() => {
        MapUI.hidePanel();
        MapView.startLine((pts) => {
          const res = Geo.split(p.geometry, pts[0], pts[1]);
          if (!res) { toast('Die Trennlinie muss die Parzelle ganz durchqueren'); go(`#/karte/parcel/${p.id}`); return; }
          let suffix = 'b';
          while (S.findParcelByNr(p.nr + suffix)) suffix = String.fromCharCode(suffix.charCodeAt(0) + 1);
          formDialog({
            title: `Parzelle ${p.nr} teilen`,
            fields: [
              { name: 'nrA', label: 'Nummer Teil 1 (behält Mieter & Zähler)', value: p.nr, required: true },
              { name: 'nrB', label: 'Nummer Teil 2 (neue, freie Parzelle)', value: p.nr + suffix, required: true, suggest: (v) => [p.nr + suffix, ...suggestParcelNr(String(p.nr).split('.')[0] + '.')].filter((x, i, a) => a.indexOf(x) === i).slice(0, 4) },
            ],
            submitLabel: 'Teilen',
            onSubmit: (v) => {
              const nrA = v.nrA.trim(), nrB = v.nrB.trim();
              if (nrA === nrB || S.findParcelByNr(nrA, p.id) || S.findParcelByNr(nrB)) { alert('Diese Parzellen-Nummer ist schon vergeben.'); return false; }
              const [ga, gb] = res;
              const aa = Geo.area(ga), ab = Geo.area(gb);
              const total = Number(p.size) || 0;   // nur eingetragene Größe aufteilen, keine Schätzung aus der Map
              const nb = newParcel(nrB, 'leer');
              nb.geometry = gb;
              nb.size = total ? Math.round(total * ab / (aa + ab)) : '';
              Object.assign(p, { nr: nrA, geometry: ga, size: total ? Math.round(total * aa / (aa + ab)) : '' });
              S.data.parcels.push(nb);
              S.save();
              toast(`Parzelle geteilt: ${nrA} und ${nrB}`);
              go(`#/karte/parcel/${p.id}`);
            },
          });
          const cancel = $('#dialog [data-cancel]');
          if (cancel) cancel.addEventListener('click', () => go(`#/karte/parcel/${p.id}`));
        }, () => go(`#/karte/parcel/${p.id}`), Geo.mainDir(p.geometry));
        MapView.mode.label = `Parzelle ${p.nr} teilen`;
        MapUI.renderModebar();
      }, 50);
    },

    mergeParcel(id) {
      const p = S.parcel(id);
      if (!p || !hasShape(p)) return;
      setTimeout(() => {
        MapUI.hidePanel();
        MapView.startPick(async (otherId) => {
          const o = S.parcel(otherId);
          if (!o || o.id === p.id) { toast('Bitte eine andere Parzelle wählen'); go(`#/karte/parcel/${p.id}`); return; }
          const g = hasShape(o) ? Geo.merge(p.geometry, o.geometry) : null;
          if (!g) { toast(`Parzelle ${o.nr} grenzt nicht direkt an ${p.nr}`); go(`#/karte/parcel/${p.id}`); return; }
          const hasData = o.tenant.name || S.metersOf(o.id).length;
          if (!await Ask.confirm(`Parzelle ${o.nr} mit ${p.nr} verbinden?\n\n${o.nr} wird aufgelöst${hasData ? `; ihre Zähler gehen auf ${p.nr} über, Mieterangaben von ${o.nr} entfallen` : ''}.`)) {
            go(`#/karte/parcel/${p.id}`); return;
          }
          const size = (Number(p.size) && Number(o.size)) ? Number(p.size) + Number(o.size) : '';
          Object.assign(p, { geometry: g, size });
          S.data.meters.forEach((m) => { if (m.parcelId === o.id) m.parcelId = p.id; });
          S.data.parcels = S.data.parcels.filter((x) => x.id !== o.id);
          S.save();
          toast(`${o.nr} mit ${p.nr} verbunden`);
          go(`#/karte/parcel/${p.id}`);
        }, () => go(`#/karte/parcel/${p.id}`));
        MapView.mode.label = `Nachbarparzelle anklicken, die mit ${p.nr} verbunden werden soll`;
        MapUI.renderModebar();
      }, 50);
    },

    newParcelOnMap() {
      formDialog({
        title: 'Neue Parzelle einzeichnen',
        fields: [
          { name: 'nr', label: 'Parzellen-Nr.', value: nextParcelNr(), required: true, suggest: suggestParcelNr },
          { name: 'status', label: 'Status', type: 'select', value: 'leer', options: Object.entries(S.STATUS).map(([k, v]) => [k, v.label]) },
        ],
        submitLabel: 'Weiter: Umriss zeichnen',
        onSubmit: (v) => {
          const nr = v.nr.trim();
          if (S.data.parcels.some((x) => x.nr === nr)) { toast(`Parzelle ${nr} gibt es schon`); return false; }
          const p = newParcel(nr, v.status);
          setTimeout(() => {
            MapUI.hidePanel();
            MapView.startDraw((points) => {
              p.geometry = points;
              p.size = '';
              S.data.parcels.push(p);
              S.save();
              go(`#/karte/parcel/${p.id}`);
              toast(`Parzelle ${p.nr} angelegt`);
            });
            MapView.mode.label = `Neue Parzelle ${nr}`;
            MapUI.renderModebar();
          }, 50);
        },
      });
    },
  };

  function newParcel(nr, status) {
    return {
      id: S.uid('p'), nr, status: status || 'leer',
      tenant: { name: '', phone: '', email: '', address: '' },
      size: '', gas: 'none', gasTankId: '', heating: 'keine', objectType: 'pacht', rent: '', winterWater: false,
      dogs: 0, residents: 0, leaseStart: '', freeFrom: '', notes: '', geometry: [],
    };
  }

  /* ======================================================================
     KARTEI
     ====================================================================== */

  const Kartei = {
    q: '', status: 'alle', supply: 'alle', extra: 'alle', year: null, pay: 'alle',

    render(root) {
      const open = MoneyLock.isOpen();
      const y0 = billYear();
      if (!this.year) this.year = y0;
      root.innerHTML = `
        <div class="page">
          <div class="page-head">
            <h1>Mieter</h1>
            ${MoneyLock.button()}
            <a class="btn" href="#/neu">${ICON.plus} Parzelle</a>
          </div>
          ${open ? `<div class="pay-bar">
            <span class="pay-bar-t">${ICON.euro} Abrechnung Strom / Gas</span>
            <select id="k-year" aria-label="Abrechnungsjahr">${[y0 + 1, y0, y0 - 1, y0 - 2].map((y) => `<option value="${y}"${+this.year === y ? ' selected' : ''}>${y}</option>`).join('')}</select>
            <select id="k-pay" aria-label="Zahlungsstatus filtern">
              ${[['alle', 'Alle Mieter'], ['offen', 'Noch nicht bezahlt'], ['strom', 'Strom offen'], ['gas', 'Gas offen'], ['bezahlt', 'Alles bezahlt']]
                .map(([k, l]) => `<option value="${k}"${this.pay === k ? ' selected' : ''}>${l}</option>`).join('')}
            </select>
            <span class="muted small" id="k-paysum"></span>
            ${mieteMissing() ? '<span class="warn small">Speichern erst nach Datenbank-Update 13 (supabase/update-13.sql)</span>' : ''}
          </div>` : ''}
          <div class="filters">
            <div class="search">${ICON.search}<input type="search" id="k-q" placeholder="Nr., Name, Telefon, Zählernummer…" value="${h(this.q)}" aria-label="Parzellen durchsuchen"></div>
            <select id="k-supply" aria-label="Versorgung filtern">
              <option value="alle">Alle Versorgungsarten</option>
              ${Object.entries(S.SUPPLY).map(([k, v]) => `<option value="${k}"${this.supply === k ? ' selected' : ''}>${h(v.label)}</option>`).join('')}
            </select>
            <select id="k-extra" aria-label="Weitere Filter">
              ${[['alle', 'Alle Objekte'], ['pacht', 'Nur Pachtgrundstücke'], ['miet', 'Nur Mietobjekte'], ['ww1', 'Mit Winterwasser'], ['ww0', 'Ohne Winterwasser'], ['dogs', 'Mit Hund(en)'], ['auszug', 'wird frei']]
                .map(([k, l]) => `<option value="${k}"${this.extra === k ? ' selected' : ''}>${l}</option>`).join('')}
            </select>
          </div>
          <div class="chips" id="k-status" role="group" aria-label="Status filtern">
            <button type="button" class="chip${this.status === 'alle' ? ' is-active' : ''}" data-s="alle">Alle</button>
            ${Object.entries(S.STATUS).map(([k, v]) => `<button type="button" class="chip${this.status === k ? ' is-active' : ''}" data-s="${k}"><span class="dot" style="background:${v.color}"></span>${h(v.short)}</button>`).join('')}
          </div>
          <div class="result-count" id="k-count"></div>
          <ul class="card-list" id="k-list"></ul>
        </div>`;
      MoneyLock.bind(root);
      if (open) {
        $('#k-year', root).onchange = (e) => { this.year = +e.target.value; this.renderList(); };
        $('#k-pay', root).onchange = (e) => { this.pay = e.target.value; this.renderList(); };
      }
      $('#k-q', root).addEventListener('input', (e) => { this.q = e.target.value; this.renderList(); });
      $('#k-supply', root).addEventListener('change', (e) => { this.supply = e.target.value; this.renderList(); });
      $('#k-extra', root).addEventListener('change', (e) => { this.extra = e.target.value; this.renderList(); });
      $$('#k-status .chip', root).forEach((c) => c.addEventListener('click', () => {
        this.status = c.dataset.s;
        $$('#k-status .chip', root).forEach((x) => x.classList.toggle('is-active', x === c));
        this.renderList();
      }));
      this.renderList();
    },

    renderList() {
      const q = this.q.trim().toLowerCase();
      const open = MoneyLock.isOpen();
      const y = this.year || billYear();
      const billed = (p) => !S.isFree(p) || p.tenant.name;
      const due = (p) => {   // offene Rechnungen eines Mieters im gewählten Jahr
        const b = billOf(p, y);
        return { strom: !b.strom, gas: hasGasBill(p) && !b.gas };
      };
      const list = S.parcelsSorted().filter((p) => {
        if (open && this.pay !== 'alle') {
          if (!billed(p)) return false;
          const d = due(p);
          if (this.pay === 'offen' && !d.strom && !d.gas) return false;
          if (this.pay === 'strom' && !d.strom) return false;
          if (this.pay === 'gas' && !d.gas) return false;
          if (this.pay === 'bezahlt' && (d.strom || d.gas)) return false;
        }
        if (this.status !== 'alle' && p.status !== this.status) return false;
        if (this.supply !== 'alle' && S.supplyOf(p) !== this.supply) return false;
        if ((this.extra === 'pacht' || this.extra === 'miet') && p.objectType !== this.extra) return false;
        if (this.extra === 'ww1' && !p.winterWater) return false;
        if (this.extra === 'ww0' && p.winterWater) return false;
        if (this.extra === 'dogs' && !(p.dogs > 0)) return false;
        if (this.extra === 'auszug' && !p.freeFrom) return false;
        if (!q) return true;
        const hay = [p.nr, p.tenant.name, p.tenant.phone, p.tenant.email, p.notes,
          ...S.metersOf(p.id).map((m) => m.number)].join(' ').toLowerCase();
        return hay.includes(q);
      });
      const counts = Object.keys(S.STATUS).map((k) => `${list.filter((p) => p.status === k).length} ${S.STATUS[k].short}`);
      $('#k-count').textContent = `${list.length} Parzelle${list.length === 1 ? '' : 'n'} · ${counts.join(' · ')}`;
      if (open) {
        const all = S.data.parcels.filter(billed);
        const os = all.filter((p) => due(p).strom).length, og = all.filter((p) => due(p).gas).length;
        const el = $('#k-paysum');
        if (el) el.textContent = `${y}: Strom ${os} offen · Gas ${og} offen`;
      }
      const payCol = (p) => {
        if (!open) return '';
        if (!billed(p)) return '<div class="pay-col is-empty"></div>';
        const b = billOf(p, y);
        const box = (k, l) => `<label class="pay-chk${b[k] ? ' is-paid' : ''}"><input type="checkbox" data-pay="${k}" data-p="${p.id}"${b[k] ? ' checked' : ''}> ${l}</label>`;
        return `<div class="pay-col"><span class="pay-y">${y}</span>${box('strom', 'Strom')}${hasGasBill(p) ? box('gas', 'Gas') : '<span class="pay-na">kein Gas&shy;zähler</span>'}</div>`;
      };
      $('#k-list').classList.toggle('has-pay', open);
      $('#k-list').innerHTML = list.length ? list.map((p) => {
        const meters = S.metersOf(p.id);
        const strom = [...new Set(meters.filter((m) => m.type === 'strom').map((m) => S.meterPlace(m) || 'ohne Kasten'))].map(h);
        return `<li><a class="card-row" href="#/parzelle/${p.id}">
          ${nrBadge(p)}
          <div class="main">
            <div class="name${p.tenant.name ? '' : ' free'}">${h(tenantName(p))}</div>
            <div class="meta">
              ${strom.length ? `<span>${ICON.strom}${strom.join(', ')}</span>` : ''}
              ${p.gas !== 'none' ? `<span>${ICON.gas}${gasText(p)}</span>` : ''}
              ${p.winterWater ? '<span title="Winterwasser"><span class="pb pb-ww">WW</span> Winterwasser</span>' : ''}
              ${p.residents > 0 ? `<span>${residentsText(p)}</span>` : ''}
              ${p.dogs > 0 ? `<span>${dogsText(p)}</span>` : ''}
              ${p.freeFrom ? `<span class="warn">frei ab ${fmtDate(p.freeFrom)}</span>` : ''}
              ${p.tenant.phone ? `<span>${ICON.phone}${h(p.tenant.phone)}</span>` : ''}
            </div>
          </div>
          <div class="side">${statusBadge(p)}<span class="muted small">${p.objectType === 'miet' ? 'Mietobjekt · ' : ''}${p.size ? fmtNum(p.size) + ' m²' : ''}</span></div>
        </a>${payCol(p)}</li>`;
      }).join('') : '<li class="muted" style="padding:20px;text-align:center">Keine Parzellen gefunden.</li>';
      $$('#k-list [data-pay]').forEach((c) => c.onchange = () => {
        const p = S.parcel(c.dataset.p);
        setBill(p, y, c.dataset.pay, c.checked);
        c.closest('.pay-chk').classList.toggle('is-paid', c.checked);
        toast(`${p.nr}: ${c.dataset.pay === 'strom' ? 'Strom' : 'Gas'} ${y} ${c.checked ? 'bezahlt' : 'offen'}`);
        if (this.pay !== 'alle') setTimeout(() => this.renderList(), 400);
        else this.renderList();
      });
    },
  };

  /* ======================================================================
     PARZELLE: Detail & Formular
     ====================================================================== */

  const Detail = {
    render(root, id) {
      const p = S.parcel(id);
      if (!p) { root.innerHTML = '<div class="page"><p>Parzelle nicht gefunden.</p><a href="#/kartei">Zur Parzellenliste</a></div>'; return; }
      const meters = S.metersOf(p.id);
      const strom = meters.filter((m) => m.type === 'strom');
      const gas = meters.filter((m) => m.type === 'gas');
      const tank = p.gas === 'tank' ? S.tank(p.gasTankId) : null;
      // Zähler wie im Stromkasten-/Parzellen-Fenster: Karten untereinander, letzte 3 Stände, ältere aufklappbar
      // Ort über den Zählern: Stromkasten wie auf der Map (anklickbar → Kasten auf der Map)
      const stromOrte = [...new Set(strom.map((m) => { const fb = S.feedBoxOf(m); return fb ? fb.id : ''; }))].map((bid) => {
        if (!bid) return '<span class="infra-plain">im Haus</span>';
        const bx = S.box(bid);
        return `<a class="infra-pin" href="#/karte/box/${bx.id}" title="Auf der Map zeigen"><span>Stromkasten</span><span class="pin pin-box">${ICON.strom}<span>${h(bx.nr)}</span></span></a>`;
      }).join('');
      const infraMeters = (list) => `<div class="bx-grid">${list.map((m) => `<div class="bx-card">${MapUI.boxMeterItem(m, { n: 3, more: true, edit: true })}</div>`).join('')}</div>`;

      root.innerHTML = `
        <div class="page">
          <a class="back" href="#/kartei">${ICON.back} Mieter</a>
          <div class="detail-head">
            ${nrBadge(p, 'nr-lg')}
            <div class="title"><h1>Parzelle ${h(p.nr)}</h1>${statusBadge(p)}</div>
            <div class="actions">
              ${hasShape(p) ? `<a class="btn btn-ghost" href="#/karte/parcel/${p.id}">${ICON.map} Auf Map</a>` : ''}
              <a class="btn" href="#/parzelle/${p.id}/bearbeiten">${ICON.edit} Bearbeiten</a>
            </div>
          </div>
          ${hasShape(p) ? '' : `<p class="notice">Diese Parzelle ist noch nicht auf der Map eingezeichnet. <button class="link-btn" data-draw>Jetzt einzeichnen</button></p>`}
          <div class="cards">
            <section class="card">
              <h2>${ICON.user} Mieter</h2>
              <dl class="facts">
                <dt>Name</dt><dd>${p.tenant.name ? h(p.tenant.name) : '<span class="muted">–</span>'}</dd>
                <dt>Telefon</dt><dd>${p.tenant.phone ? `<a href="tel:${h(p.tenant.phone.replace(/[^\d+]/g, ''))}">${h(p.tenant.phone)}</a>` : '–'}</dd>
                <dt>E-Mail</dt><dd>${p.tenant.email ? `<a href="mailto:${h(p.tenant.email)}">${h(p.tenant.email)}</a>` : '–'}</dd>
                <dt>Anschrift</dt><dd style="white-space:pre-line">${h(p.tenant.address) || '–'}</dd>
                <dt>Mietbeginn</dt><dd>${fmtDate(p.leaseStart)}</dd>
                <dt>Frei ab</dt><dd>${p.freeFrom ? `<strong>${fmtDate(p.freeFrom)}</strong>` : '–'}</dd>
                <dt>Bewohner</dt><dd>${residentsText(p)}</dd>
                <dt>Hunde</dt><dd>${dogsText(p)}</dd>
              </dl>
            </section>
            <section class="card">
              <h2>${ICON.area} Grundstück</h2>
              <dl class="facts">
                <dt>Status</dt><dd>${h(statusOf(p).label)}</dd>
                <dt>Objektart</dt><dd>${h(objectOf(p).label)}</dd>
                <dt>Winterwasser</dt><dd>${yesNo(p.winterWater)}</dd>
                <dt>Größe</dt><dd>${p.size ? fmtNum(p.size) + ' m²' : '–'}</dd>
              </dl>
            </section>
            ${mieteCard(p)}
            ${p.notes ? `<section class="card span-all"><h2>Notizen</h2><p style="margin:0;white-space:pre-line">${h(p.notes)}</p></section>` : ''}
            <section class="card span-all todo-card">${todoSection('parcel', p.id)}</section>
            <section class="card span-all infra-card">
              <h2>Infrastruktur</h2>
              <h3 class="infra-h ws-st is-strom"><span class="h-ico pin-box">${ICON.strom}</span> Strom</h3>
              ${strom.length ? `<div class="infra-where">${stromOrte}</div>${infraMeters(strom)}` : '<p class="muted">Kein Stromzähler hinterlegt.</p>'}
              <h3 class="infra-h ws-st is-gas"><span class="h-ico pin-tank">${ICON.gas}</span> Gas</h3>
              <div class="infra-where">${tank ? `<a class="infra-pin" href="#/karte/tank/${tank.id}" title="Auf der Map zeigen"><span>Gastank</span><span class="pin pin-tank">${ICON.gas}<span>${h(tank.nr)}</span></span></a>`
                : `<span class="infra-plain">${p.gas === 'bottle' ? 'Gasflaschen' : gasText(p)}</span>`}</div>
              ${gas.length ? infraMeters(gas) : p.gas === 'tank' ? '<p class="warn small">Gastank-Anschluss, aber kein Gaszähler hinterlegt.</p>' : ''}
            </section>
          </div>
        </div>`;
      $$('[data-draw]', root).forEach((b) => b.onclick = () => Actions.drawParcel(p.id));
      MoneyLock.bind(root);
      $$('[data-bill]', root).forEach((c) => c.onchange = () => {
        const [y, k] = c.dataset.bill.split(':');
        setBill(p, y, k, c.checked);
        c.closest('.pay-chk').classList.toggle('is-paid', c.checked);
        toast(`${k === 'strom' ? 'Strom' : 'Gas'} ${y} ${c.checked ? 'bezahlt' : 'offen'}`);
      });
      $$('[data-goto]', root).forEach((el) => el.addEventListener('click', () => { location.hash = el.dataset.goto; }));
    },
  };

  // Karte "Miete" in der Parzellen-Ansicht (gesperrt: nur Schloss)
  function mieteCard(p) {
    const head = `<div class="card-title-row"><h2>${ICON.euro} Miete</h2>${MoneyLock.button(true)}</div>`;
    if (!MoneyLock.isOpen()) {
      return `<section class="card miete-card is-locked">${head}
        <div class="money-locked">${ICON.lock}<p>Mietangaben sind gesperrt.</p></div></section>`;
    }
    const m = mieteOf(p);
    const c = S.rentCalc(p, m);
    const saved = !!(p.miete && p.miete.erfasst);
    const y0 = billYear();
    const years = [...new Set([y0 + 1, y0, ...Object.keys((p.miete && p.miete.abrechnung) || {}).map(Number)])].filter((y) => y <= y0 + 1).sort((a, b) => b - a).slice(0, 4);
    const gasBill = hasGasBill(p);
    const chk = (y, k, l) => {
      const on = !!billOf(p, y)[k];
      return `<label class="pay-chk${on ? ' is-paid' : ''}"><input type="checkbox" data-bill="${y}:${k}"${on ? ' checked' : ''}> ${l}</label>`;
    };
    return `<section class="card miete-card">${head}
      ${saved ? '' : '<p class="notice small" style="margin:0 0 10px">Noch nicht eingetragen – Vorschlag nach Standardpreisen. Über „Bearbeiten“ prüfen und speichern.</p>'}
      <table class="rent-table">
        <tbody>${c.items.map((x) => `<tr><td>${h(x.label)}</td><td class="num">${fmtEuro2(x.year)}</td></tr>`).join('')}</tbody>
        <tfoot>
          <tr><th>Summe pro Jahr</th><th class="num">${fmtEuro2(c.year)}</th></tr>
          <tr class="per"><td>Zahlung ${h(c.rhythm.label)}</td><td class="num"><strong>${fmtEuro2(c.perPayment)}</strong></td></tr>
        </tfoot>
      </table>
      <dl class="facts" style="margin-top:10px">
        <dt>Zahlungsweise</dt><dd>Dauerauftrag, ${h(c.rhythm.label)}</dd>
        <dt>Kaution</dt><dd>${m.kaution === '' || m.kaution == null ? '–' : fmtEuro2(m.kaution)}</dd>
        ${m.notiz ? `<dt>Sonderregelung</dt><dd style="white-space:pre-line">${h(m.notiz)}</dd>` : ''}
      </dl>
      <div class="bill-box">
        <div class="bill-t">Abrechnung Strom / Gas bezahlt</div>
        ${years.map((y) => `<div class="bill-row"><span class="bill-y">${y}</span>${chk(y, 'strom', 'Strom')}${gasBill ? chk(y, 'gas', 'Gas') : ''}</div>`).join('')}
        ${mieteMissing() ? '<p class="warn small" style="margin:6px 0 0">Wird erst nach dem Datenbank-Update 13 gespeichert.</p>' : ''}
      </div>
    </section>`;
  }

  // Wem gehört ein Zähler? ("Parzelle 12 (Name)" oder "Sanitäranlagen – WC")
  function meterOwner(m) {
    const p = S.parcel(m.parcelId);
    if (p) return `Parzelle ${p.nr}${p.tenant.name ? ` (${p.tenant.name})` : ''}`;
    return S.isFreeMeter(m) ? 'freier Zähler' : S.isAirbnbPurpose(m.purpose) ? S.purposeText(m) : `Betrieb: ${S.purposeText(m)}`;
  }

  // Doppelte Zählernummern in einer Arbeitsliste finden → Map(index → Meldung)
  function meterDuplicates(list, removedIds = []) {
    const out = new Map();
    const exclude = [...list.filter((m) => m.id).map((m) => m.id), ...removedIds];
    const norm = (n) => String(n || '').replace(/\s/g, '').toLowerCase();
    list.forEach((m, i) => {
      const n = norm(m.number);
      if (!n) return;
      const other = S.findMeterByNumber(m.number, exclude);
      if (other) { out.set(i, `Hinweis: Diese Nummer gibt es schon (${meterOwner(other)}).`); return; }
      if (list.some((x, k) => k !== i && norm(x.number) === n)) out.set(i, 'Hinweis: Diese Nummer steht hier doppelt.');
    });
    // Sicherungen: pro Kasten jede Nummer nur einmal
    list.forEach((m, i) => {
      const box = S.fuseBoxOf(m);
      if (!box) return;
      const msgs = [];
      (m.fuses || []).forEach((f) => {
        const n = S.normFuse(f.nr);
        if (!n) return;
        const b = S.box(box);
        const other = S.data.meters.find((x) => !exclude.includes(x.id) && S.fuseBoxOf(x) === box && (x.fuses || []).some((g) => S.normFuse(g.nr) === n));
        const twice = list.some((x, k) => S.fuseBoxOf(x) === box && (x.fuses || []).some((g, gi) => S.normFuse(g.nr) === n && (k !== i || g !== f)));
        if (other) msgs.push(`Sicherung ${f.nr} ist in Kasten ${b ? b.nr : '?'} schon belegt: ${meterOwner(other)}`);
        else if (twice) msgs.push(`Sicherung ${f.nr} ist in Kasten ${b ? b.nr : '?'} doppelt eingetragen.`);
      });
      if (msgs.length) out.set(i, [out.get(i), ...msgs].filter(Boolean).join(' · '));
    });
    return out;
  }

  // Eingabe der Sicherungen eines Stromzählers (Nummer + Bezeichnung, beliebig viele)
  const fusesMissing = () => S.mode === 'cloud' && window.Cloud && Cloud.missingCols.has('meters.fuses');
  function fuseEditor(m, boxSelectOpts) {
    if (m.type !== 'strom') return '';
    if (fusesMissing()) return '<p class="fuse-edit muted small">Sicherungen: erst nach dem Datenbank-Update (supabase/update-6.sql) verfügbar.</p>';
    const box = S.box(S.fuseBoxOf(m));
    return `<div class="fuse-edit">
      <div class="fuse-head"><span>Sicherung${(m.fuses || []).length === 1 ? '' : 'en'}${box ? ` in Kasten ${h(box.nr)}` : ''}</span>
        ${boxSelectOpts ? `<select data-k="fuseBox" aria-label="Kasten der Sicherung">${boxSelectOpts.map(([v, l]) => `<option value="${h(v)}"${v === m.fuseBoxId ? ' selected' : ''}>${h(l)}</option>`).join('')}</select>` : ''}</div>
      ${(m.fuses || []).map((f, j) => `<div class="fuse-row" data-j="${j}">
        <input type="text" data-fk="nr" value="${h(f.nr)}" placeholder="Nr., z. B. F3" aria-label="Sicherungsnummer" autocomplete="off">
        <input type="text" data-fk="label" value="${h(f.label)}" placeholder="Bezeichnung, z. B. 16 A Haus" aria-label="Bezeichnung der Sicherung" autocomplete="off">
        <button type="button" class="close" data-fdel="${j}" aria-label="Sicherung entfernen" title="Sicherung entfernen">${ICON.close}</button></div>`).join('')}
      <button type="button" class="link-btn" data-fadd>${ICON.plus} Sicherung</button>
    </div>`;
  }
  // Ereignisse der Sicherungsfelder; rerender nach Hinzufügen/Entfernen, warn() nach Tippen
  function bindFuseEditors(container, meters, rerender, warn) {
    $$('.fuse-edit', container).forEach((ed) => {
      const row = ed.closest('[data-i]');
      if (!row) return;
      const m = meters[+row.dataset.i];
      $$('[data-fk]', ed).forEach((inp) => inp.addEventListener('input', () => {
        m.fuses[+inp.closest('[data-j]').dataset.j][inp.dataset.fk] = inp.value;
        warn();
      }));
      $$('[data-fdel]', ed).forEach((b) => b.onclick = () => { m.fuses.splice(+b.dataset.fdel, 1); rerender(); });
      const add = $('[data-fadd]', ed);
      if (add) add.onclick = () => {
        m.fuses = m.fuses || [];
        m.fuses.push({ nr: '', label: '' });
        rerender();
        const inputs = $$(`[data-i="${row.dataset.i}"] .fuse-row input[data-fk=nr]`, container);
        if (inputs.length) inputs[inputs.length - 1].focus();
      };
      const sel = $('[data-k=fuseBox]', ed);
      if (sel) sel.onchange = () => { m.fuseBoxId = sel.value; rerender(); };
    });
  }

  // Warnhinweise unter den Zählernummer-Feldern aktualisieren (ohne Neuaufbau → Fokus bleibt)
  function showMeterWarnings(root, list, removedIds) {
    const dups = meterDuplicates(list, removedIds);
    $$('[data-i]', root).forEach((row) => {
      const el = $('.dup-warn', row);
      if (!el) return;
      const msg = dups.get(+row.dataset.i);
      el.textContent = msg || '';
      el.hidden = !msg;
      row.classList.toggle('has-warn', !!msg);
    });
    return dups;
  }

  async function confirmMeterDuplicates(list, removedIds) {
    const dups = meterDuplicates(list, removedIds);
    if (!dups.size) return true;
    // doppelte Zählernummern sind erlaubt (Betreiber, 07.12.2026) – aber mit Rückfrage
    const lines = [...dups.entries()].map(([i, msg]) => `• ${list[i].number}: ${msg.replace(/^Hinweis: /, '').replace(/ – Speichern geht trotzdem\.$/, '')}`).join('\n');
    return await Ask.confirm(`Doppelte Zählernummer:\n${lines}\n\nTrotzdem so speichern?`, { ok: 'Ja, speichern' });
  }

  const Edit = {
    render(root, id) {
      const isNew = !id;
      const p = isNew ? newParcel(nextParcelNr(), 'leer') : S.parcel(id);
      if (!p) { root.innerHTML = '<div class="page"><p>Parzelle nicht gefunden.</p></div>'; return; }
      const blankMeter = (type) => ({ id: null, type, number: '', boxId: '', inHouse: false, purpose: '', label: '', location: '', fuses: [], fuseBoxId: '' });
      // Arbeitskopie der Zähler
      const meters = isNew ? [blankMeter('strom')] : S.metersOf(p.id).map((m) => ({ ...m, fuseBoxId: m.inHouse ? S.houseBoxId(m) : m.fuseBoxId, fuses: (m.fuses || []).map((f) => ({ ...f })) }));
      const fuseBoxOpts = [['', '– Kasten der Sicherung –'], ...S.boxesSorted().map((b) => [b.id, `Kasten ${b.nr}`])];
      const removed = [];

      const boxOpts = [['', '– bitte wählen –'], ['__haus', 'Im Haus des Mieters (kein Kasten)'],
        ...S.boxesSorted().map((b) => [b.id, `Kasten ${b.nr}${b.location ? ' – ' + b.location : ''}`])];
      const tankOpts = [['', '– Tank wählen –'], ...S.tanksSorted().map((t) => [t.id, `Gastank ${t.nr}`])];
      const backHref = isNew ? '#/kartei' : `#/parzelle/${p.id}`;

      root.innerHTML = `
        <div class="page">
          <a class="back" href="${backHref}">${ICON.back} ${isNew ? 'Mieter' : 'Zurück'}</a>
          <div class="page-head"><h1>${isNew ? 'Neue Parzelle' : `Parzelle ${h(p.nr)} bearbeiten`}</h1></div>
          <form id="edit-form" novalidate>
            <div class="cards">
              <section class="card">
                <h2>Grundstück</h2>
                <div class="form-grid">
                  <div>${fieldHtml({ name: 'nr', label: 'Parzellen-Nr.', value: p.nr, required: true })}<p class="dup-warn" id="nr-warn" hidden></p></div>
                  ${fieldHtml({ name: 'size', label: 'Größe (m²)', type: 'number', value: p.size })}
                  ${fieldHtml({ name: 'status', label: 'Status', type: 'select', value: p.status, options: Object.entries(S.STATUS).map(([k, v]) => [k, v.label]), full: true })}
                  ${fieldHtml({ name: 'objectType', label: 'Objektart', type: 'select', value: p.objectType, options: Object.entries(S.OBJECT_TYPES).map(([k, v]) => [k, v.label]), full: true })}
                  <label class="check"><input type="checkbox" name="winterWater" ${p.winterWater ? 'checked' : ''}> Winterwasser</label>
                </div>
              </section>
              <section class="card">
                <div class="card-title-row"><h2>Mieter</h2>
                  ${isNew ? '' : '<button type="button" class="btn btn-ghost btn-sm" data-clear-tenant title="Leert alle Mieterangaben – die Parzelle und ihre Zähler bleiben erhalten">Mieter entfernen</button>'}</div>
                <div class="form-grid">
                  ${fieldHtml({ name: 'name', label: 'Name', value: p.tenant.name, full: true, autocomplete: 'off' })}
                  ${fieldHtml({ name: 'phone', label: 'Telefon', type: 'tel', value: p.tenant.phone, autocomplete: 'off' })}
                  ${fieldHtml({ name: 'email', label: 'E-Mail', type: 'email', value: p.tenant.email, autocomplete: 'off' })}
                  ${fieldHtml({ name: 'address', label: 'Anschrift (falls abweichend)', type: 'textarea', value: p.tenant.address, full: true })}
                  ${fieldHtml({ name: 'leaseStart', label: 'Mietbeginn', type: 'date', value: p.leaseStart })}
                  ${fieldHtml({ name: 'freeFrom', label: 'Parzelle frei ab', type: 'date', value: p.freeFrom })}
                  ${fieldHtml({ name: 'residents', label: 'Bewohner (Personen)', type: 'select', value: String(p.residents || 0), options: [['0', 'keine Angabe'], ...[1, 2, 3, 4, 5].map((n) => [String(n), `${n} Person${n > 1 ? 'en' : ''}`]), ['6', '6 oder mehr']] })}
                  ${fieldHtml({ name: 'dogs', label: 'Hunde', type: 'select', value: String(p.dogs || 0), options: [['0', 'keine'], ['1', '1 Hund'], ['2', '2 Hunde'], ['3', '3 Hunde'], ['4', '4 oder mehr']] })}
                </div>
              </section>
              <section class="card miete-card" id="miete-edit"></section>
              <section class="card">
                <h2>${ICON.strom} Stromzähler</h2>
                <div id="strom-list"></div>
                <button type="button" class="btn btn-ghost btn-sm" data-add="strom">${ICON.plus} Stromzähler</button>
              </section>
              <section class="card">
                <h2>${ICON.gas} Gas &amp; Heizung</h2>
                <div class="form-grid">
                  ${fieldHtml({ name: 'heating', label: 'Heizung', type: 'select', value: p.heating, options: Object.entries(S.HEATING) })}
                  ${fieldHtml({ name: 'gas', label: 'Gasversorgung', type: 'select', value: p.gas, options: Object.entries(S.GAS) })}
                  <div class="full" id="tank-field">${fieldHtml({ name: 'gasTankId', label: 'Angeschlossen an', type: 'select', value: p.gasTankId, options: tankOpts })}</div>
                </div>
                <div id="gas-meters" style="margin-top:12px">
                  <div class="section-title" style="margin-top:0">Gaszähler</div>
                  <div id="gas-list"></div>
                  <button type="button" class="btn btn-ghost btn-sm" data-add="gas">${ICON.plus} Gaszähler</button>
                </div>
              </section>
              <section class="card span-all">
                <h2>Notizen</h2>
                ${fieldHtml({ name: 'notes', label: 'Interne Notizen', type: 'textarea', value: p.notes })}
              </section>
            </div>
            <div class="form-footer">
              ${isNew ? '' : `<button type="button" class="btn btn-danger" data-delete style="margin-right:auto" aria-label="Parzelle löschen">${ICON.trash}<span class="btn-text">Löschen</span></button>`}
              <a class="btn btn-ghost" href="${backHref}">Abbrechen</a>
              <button type="submit" class="btn">Speichern</button>
            </div>
          </form>
        </div>`;

      const form = $('#edit-form', root);
      const f = form.elements;

      // Mieter entfernen: Mieterfelder leeren und Parzelle auf "frei" setzen (wirksam mit "Speichern")
      const clearBtn = $('[data-clear-tenant]', root);
      if (clearBtn) clearBtn.onclick = async () => {
        if (!await Ask.confirm(`Alle Mieterangaben von Parzelle ${p.nr} leeren und die Parzelle auf „frei“ setzen?\n\nDie Parzelle, Zähler und Zählerstände bleiben erhalten. Wirksam erst nach „Speichern“.`)) return;
        ['name', 'phone', 'email', 'address', 'leaseStart', 'freeFrom'].forEach((k) => { f[k].value = ''; });
        f.residents.value = '0';
        f.dogs.value = '0';
        if (!S.isFree({ status: f.status.value })) f.status.value = 'leer';
        toast('Mieterangaben geleert – zum Übernehmen „Speichern“ tippen');
      };

      // Parzellen-Nr. sofort prüfen
      const checkNr = () => {
        const other = S.findParcelByNr(f.nr.value, p.id);
        const warn = $('#nr-warn', root);
        warn.textContent = other ? `Parzelle ${other.nr} gibt es schon${other.tenant.name ? ` (${other.tenant.name})` : ''}.` : '';
        warn.hidden = !other;
        return other;
      };
      f.nr.addEventListener('input', checkNr);
      attachSuggest(f.nr, suggestParcelNr, isNew ? null : () => !!checkNr());

      // Miete: Arbeitskopie; Felder nur sichtbar, solange entsperrt (Standardpreise als Vorschlag)
      const mw = { ...mieteOf(p), abrechnung: { ...((p.miete && p.miete.abrechnung) || {}) } };
      let mieteShown = false;   // nur dann werden die Mietwerte mit "Speichern" übernommen
      const MIETE_NUM = ['grund', 'grundFlaeche', 'qmPreis', 'nk', 'dauer', 'personen', 'gastank', 'sonstiges', 'kaution'];
      const readMiete = () => {
        const box = $('#miete-edit', root);
        $$('[data-mk]', box).forEach((inp) => {
          const k = inp.dataset.mk;
          if (MIETE_NUM.includes(k)) { const v = parseNum(inp.value); mw[k] = isNaN(v) ? '' : v; } else mw[k] = inp.value;
        });
      };
      const calcPreview = () => {
        const el = $('#miete-sum', root);
        if (!el) return;
        readMiete();
        const size = parseNum(f.size.value);
        const c = S.rentCalc({ ...p, size: isNaN(size) ? '' : size, objectType: f.objectType.value }, mw);
        el.innerHTML = `<span>${fmtEuro2(c.year)} pro Jahr</span><strong>${fmtEuro2(c.perPayment)} ${h(c.rhythm.label)}</strong>`;
        const ex = $('#miete-extra', root);
        const base = Number(mw.grundFlaeche) || 0;
        if (ex) ex.textContent = isNaN(size) || !size ? 'Größe fehlt (oben unter Grundstück)' : size > base ? `${fmtNum(size - base)} m² über ${fmtNum(base)} m²` : `nicht über ${fmtNum(base)} m²`;
      };
      const mf = (k, label, opts = {}) => `<label class="field${opts.full ? ' full' : ''}"><span>${label}</span>${opts.options
        ? `<select data-mk="${k}">${opts.options.map(([v, l]) => `<option value="${h(v)}"${String(mw[k]) === String(v) ? ' selected' : ''}>${h(l)}</option>`).join('')}</select>`
        : `<input type="${opts.text ? 'text' : 'number'}" data-mk="${k}" value="${h(mw[k] ?? '')}"${opts.text ? '' : ' inputmode="decimal" step="any"'}${opts.ph ? ` placeholder="${h(opts.ph)}"` : ''} autocomplete="off">`}</label>`;
      const renderMiete = () => {
        const box = $('#miete-edit', root);
        if (!box) return;
        if (mieteShown) readMiete();
        const head = `<div class="card-title-row"><h2>${ICON.euro} Miete</h2>${MoneyLock.button(true)}</div>`;
        if (!MoneyLock.isOpen()) {
          box.innerHTML = `${head}<div class="money-locked">${ICON.lock}<p>Mietangaben sind gesperrt.${mieteShown ? ' Bereits geänderte Werte werden trotzdem gespeichert.' : ''}</p></div>`;
          box.classList.add('is-locked');
        } else {
          mieteShown = true;
          box.classList.remove('is-locked');
          const D = S.RENT_DEFAULTS;
          box.innerHTML = `${head}
            ${p.miete && p.miete.erfasst ? '' : '<p class="notice small" style="margin:0 0 10px">Vorschlag nach Standardpreisen – bei alten Verträgen oder Sonderregelungen einfach anpassen.</p>'}
            <div class="form-grid">
              ${mf('grund', `${f.objectType.value === 'miet' ? 'Jahresmiete' : 'Jahrespacht'} (€/Jahr)`)}
              ${mf('grundFlaeche', 'für bis zu (m²)')}
              ${mf('qmPreis', 'jeder weitere m² (€/Jahr)')}
              <p class="small muted rent-hint" id="miete-extra"></p>
              ${mf('nk', 'Nebenkostenpauschale (€/Monat)')}
              <p class="small muted rent-hint">Müll, Wasser usw.</p>
              ${mf('dauer', 'Dauerbewohner (€ je Person/Monat)')}
              ${mf('personen', 'Dauerbewohner (Personen)')}
              ${mf('gastank', 'Gastankmiete (€/Jahr)')}
              <p class="small muted rent-hint">Standard ${fmtEuro2(D.gastank)}, nur mit Gastank</p>
              ${mf('sonstiges', 'Sonstiges (€/Jahr, minus = Nachlass)')}
              ${mf('sonstigesText', 'Bezeichnung', { text: true, ph: 'z. B. Stellplatz Anhänger' })}
              ${mf('rhythmus', 'Zahlungsrhythmus', { options: Object.entries(S.RENT_RHYTHM).map(([k, v]) => [k, v.label]) })}
              ${mf('kaution', 'Hinterlegte Kaution (€)')}
              <label class="field full"><span>Sonderregelung / Notiz zur Miete</span><textarea data-mk="notiz" rows="2">${h(mw.notiz || '')}</textarea></label>
            </div>
            <div class="rent-sum" id="miete-sum"></div>
            <div class="rent-actions">
              <button type="button" class="link-btn" data-miete-std>Standardpreise einsetzen</button>
            </div>
            ${mieteMissing() ? '<p class="warn small">Wird erst nach dem Datenbank-Update 13 (supabase/update-13.sql) gespeichert.</p>' : ''}`;
          $$('[data-mk]', box).forEach((inp) => inp.addEventListener('input', calcPreview));
          $('[data-miete-std]', box).onclick = () => {
            const keep = { rhythmus: mw.rhythmus, kaution: mw.kaution, notiz: mw.notiz, sonstiges: mw.sonstiges, sonstigesText: mw.sonstigesText };
            Object.assign(mw, S.rentDefaults({ ...p, status: f.status.value, residents: parseInt(f.residents.value, 10) || 0, gas: f.gas.value }), keep);
            mieteShown = false;
            renderMiete();
            toast('Standardpreise eingesetzt');
          };
          calcPreview();
        }
        MoneyLock.bind(box);
      };
      renderMiete();
      MoneyLock.editHook = renderMiete;
      ['size', 'objectType'].forEach((k) => f[k].addEventListener('input', calcPreview));
      f.objectType.addEventListener('change', () => { if (MoneyLock.isOpen()) renderMiete(); });

      const renderMeters = () => {
        ['strom', 'gas'].forEach((type) => {
          const list = meters.map((m, i) => ({ m, i })).filter(({ m }) => m.type === type);
          $(`#${type}-list`, root).innerHTML = list.length ? list.map(({ m, i }) => {
            const place = m.inHouse ? '__haus' : m.boxId;
            return `
            <div class="meter-edit" data-i="${i}">
              <label class="field"><span>Zähler-Nr.</span><input type="text" data-k="number" value="${h(m.number)}" autocomplete="off"></label>
              ${type === 'strom'
                ? `<label class="field"><span>Wo hängt der Zähler?</span><select data-k="place">${boxOpts.map(([v, l]) => `<option value="${h(v)}"${v === place ? ' selected' : ''}>${h(l)}</option>`).join('')}</select></label>`
                : `<label class="field"><span>Ort am Grundstück</span><input type="text" data-k="location" value="${h(m.location)}" placeholder="z. B. Hauswand"></label>`}
              <button type="button" class="close meter-remove" data-remove="${i}" aria-label="Zähler entfernen" title="Zähler entfernen">${ICON.trash}</button>
              ${fuseEditor(m, m.inHouse ? fuseBoxOpts : null)}
              ${(() => {
                const last = m.id ? S.lastReading(m.id) : null;
                return `<div class="me-read"><button type="button" class="btn btn-ghost btn-sm" data-mread="${i}"${m.id ? '' : ' disabled title="Neuer Zähler: erst speichern, dann ablesen"'}>${ICON.edit} Ablesen</button>
                  <span class="muted small">${m.id ? (last ? `zuletzt ${fmtNum(last.value)} ${unit(m.type)} am ${fmtDate(last.date)}` : 'noch kein Stand') : 'erst speichern, dann ablesen'}</span></div>`;
              })()}
              <p class="dup-warn" hidden></p>
            </div>`;
          }).join('') : `<p class="muted small">Kein ${type === 'strom' ? 'Strom' : 'Gas'}zähler.</p>`;
        });
        bindFuseEditors(root, meters, renderMeters, () => showMeterWarnings(root, meters, removed));
        $$('[data-mread]', root).forEach((b) => b.onclick = () => { const m = meters[+b.dataset.mread]; if (m.id) ReadingNew.open(m.id, renderMeters); });
        $$('.meter-edit [data-k]', root).forEach((inp) => inp.addEventListener('input', () => {
          const m = meters[+inp.closest('.meter-edit').dataset.i];
          if (inp.dataset.k === 'place') {
            const toHaus = inp.value === '__haus';
            if (toHaus && !m.inHouse && m.boxId && !m.fuseBoxId) m.fuseBoxId = m.boxId;
            if (!toHaus && m.inHouse && !inp.value && m.fuseBoxId) m.boxId = m.fuseBoxId;
            m.inHouse = toHaus;
            m.boxId = m.inHouse ? '' : inp.value;
            renderMeters();
            return;
          } else {
            m[inp.dataset.k] = inp.value;
          }
          if (inp.dataset.k === 'number') showMeterWarnings(root, meters, removed);
        }));
        $$('[data-remove]', root).forEach((b) => b.onclick = async () => {
          const m = meters[+b.dataset.remove];
          if (m.id && S.readingsOf(m.id).length && !await Ask.confirm('Für diesen Zähler gibt es bereits Ablesungen. Zähler samt Ablesungen entfernen?')) return;
          if (m.id) removed.push(m.id);
          meters.splice(+b.dataset.remove, 1);
          renderMeters();
        });
        showMeterWarnings(root, meters, removed);
      };
      renderMeters();

      $$('[data-add]', root).forEach((b) => b.onclick = () => {
        meters.push(blankMeter(b.dataset.add));
        renderMeters();
        const inputs = $$(`#${b.dataset.add}-list input[data-k=number]`, root);
        if (inputs.length) inputs[inputs.length - 1].focus();
      });

      const syncGas = () => {
        const g = f.gas.value;
        $('#tank-field', root).hidden = g !== 'tank';
        $('#gas-meters', root).hidden = g !== 'tank' && !meters.some((m) => m.type === 'gas');
      };
      f.gas.addEventListener('change', () => {
        if (f.gas.value === 'tank' && !meters.some((m) => m.type === 'gas')) {
          meters.push(blankMeter('gas'));
          renderMeters();
        }
        syncGas();
      });
      syncGas();

      const del = $('[data-delete]', root);
      if (del) del.onclick = async () => {
        // Löschen nur mit Eingabe der Nummer – für "Mieter weg" gibt es "Mieter entfernen"
        const answer = await Ask.prompt(`Parzelle ${p.nr} ENDGÜLTIG löschen – die Fläche verschwindet von der Karte, mit allen Zählern und Ablesungen.\n\nNur die Mieterangaben entfernen? Dann abbrechen und oben bei „Mieter“ auf „Mieter entfernen“ tippen.\n\nZum Löschen die Parzellennummer ${p.nr} eingeben:`);
        if (answer === null) return;
        if (answer.trim() !== String(p.nr)) { alert('Die Nummer stimmt nicht – es wurde nichts gelöscht.'); return; }
        S.deleteParcel(p.id); S.save(); toast(`Parzelle ${p.nr} gelöscht`);
        location.hash = '#/kartei';
      };

      form.onsubmit = async (e) => {
        e.preventDefault();
        const nr = f.nr.value.trim();
        if (!nr) { toast('Bitte eine Parzellen-Nr. angeben'); f.nr.focus(); return; }
        const other = checkNr();
        if (other) {
          alert(`Die Parzellen-Nr. ${nr} ist bereits vergeben${other.tenant.name ? ` (${other.tenant.name})` : ''}.\nBitte eine andere Nummer wählen.`);
          f.nr.focus();
          return;
        }
        if (!await confirmMeterDuplicates(meters, removed)) return;
        const size = parseNum(f.size.value);
        if (mieteShown) {
          if (MoneyLock.isOpen()) readMiete();
          p.miete = { ...mw, erfasst: true };
        }
        const rent = p.miete && p.miete.erfasst ? Math.round(S.rentCalc({ ...p, size: isNaN(size) ? '' : size, objectType: f.objectType.value }, p.miete).month * 100) / 100 : parseNum(p.rent);
        Object.assign(p, {
          nr,
          size: isNaN(size) ? '' : size,
          status: f.status.value,
          objectType: f.objectType.value,
          rent: isNaN(rent) ? '' : rent,
          winterWater: f.winterWater.checked,
          dogs: parseInt(f.dogs.value, 10) || 0,
          residents: parseInt(f.residents.value, 10) || 0,
          leaseStart: f.leaseStart.value || '',
          freeFrom: f.freeFrom.value || '',
          heating: f.heating.value,
          gas: f.gas.value,
          gasTankId: f.gas.value === 'tank' ? f.gasTankId.value : '',
          notes: f.notes.value.trim(),
          tenant: { name: f.name.value.trim(), phone: f.phone.value.trim(), email: f.email.value.trim(), address: f.address.value.trim() },
        });
        if (isNew) S.data.parcels.push(p);

        removed.forEach((mid) => S.deleteMeter(mid));
        meters.forEach((m) => {
          const strom = m.type === 'strom';
          const clean = {
            type: m.type, number: m.number.trim(),
            boxId: strom && !m.inHouse ? m.boxId : '', inHouse: strom && !!m.inHouse,
            location: strom ? '' : (m.location || '').trim(), purpose: '', label: '', parcelId: p.id,
            fuses: strom ? (m.fuses || []).map((f) => ({ nr: f.nr.trim(), label: f.label.trim() })).filter((f) => f.nr || f.label) : [],
            fuseBoxId: strom && m.inHouse ? m.fuseBoxId || m.boxId || '' : '',
          };
          if (m.id) Object.assign(S.meter(m.id), clean);
          else if (clean.number || clean.boxId || clean.inHouse) S.data.meters.push({ id: S.uid('m'), notes: '', ...clean });
        });
        S.save();
        toast('Gespeichert');
        location.hash = `#/parzelle/${p.id}`;
      };
    },
  };

  /* ======================================================================
     STROMKASTEN BEARBEITEN (inkl. Zähler & Betriebszähler)
     ====================================================================== */

  const BoxEdit = {
    render(root, id) {
      const b = S.box(id);
      if (!b) { root.innerHTML = '<div class="page"><p>Stromkasten nicht gefunden.</p><a href="#/technik">Zur Technik</a></div>'; return; }
      const meters = S.metersInBox(b.id).filter((m) => m.type === 'strom').map((m) => ({ ...m, fuses: (m.fuses || []).map((f) => ({ ...f })) }));
      const removed = [];
      const parcelOpts = S.parcelsSorted().map((p) => [`p:${p.id}`, `Parzelle ${p.nr}${p.tenant.name ? ' – ' + p.tenant.name : ''}`]);
      const purposeOpts = Object.entries(S.PURPOSES).map(([k, v]) => [`s:${k}`, v]);
      const assignOf = (m) => (m.parcelId ? `p:${m.parcelId}` : m.purpose === 'frei' ? 'f:frei' : m.purpose ? `s:${m.purpose}` : '');

      root.innerHTML = `
        <div class="page">
          <a class="back" href="#/technik">${ICON.back} Technik</a>
          <div class="page-head"><h1>Stromkasten ${h(b.nr)} bearbeiten</h1></div>
          <form id="box-form" novalidate>
            <div class="cards">
              <section class="card span-all">
                <h2>Kasten</h2>
                <div class="form-grid">
                  ${fieldHtml({ name: 'nr', label: 'Kasten-Nr.', value: b.nr, required: true })}
                  ${fieldHtml({ name: 'location', label: 'Standort / Hinweis', value: b.location, placeholder: 'z. B. am Hauptweg, hinter Parzelle 12' })}
                  ${fieldHtml({ name: 'limitKwh', label: 'Warnschwelle Ø Verbrauch (kWh/Monat, optional)', type: 'number', value: b.limitKwh, placeholder: 'z. B. 1500' })}
                </div>
                <p class="small muted" style="margin:8px 0 0">Wird der durchschnittliche Monatsverbrauch aller Zähler im Kasten überschritten, zeigt die Auslastungs-Übersicht eine Warnung.</p>
              </section>
              <section class="card span-all">
                <h2>${ICON.strom} Zähler in diesem Kasten</h2>
                <p class="small muted" style="margin-top:-6px">Jeden Zähler entweder einer Parzelle zuordnen oder als Betriebsstrom (z. B. Platzbeleuchtung, Sanitär) kennzeichnen.</p>
                <div id="box-meters"></div>
                <button type="button" class="btn btn-ghost btn-sm" id="box-add">${ICON.plus} Zähler hinzufügen</button>
              </section>
            </div>
            <div class="form-footer">
              <button type="button" class="btn btn-danger" id="box-delete" style="margin-right:auto" aria-label="Kasten löschen">${ICON.trash}<span class="btn-text">Kasten löschen</span></button>
              <a class="btn btn-ghost" href="#/technik">Abbrechen</a>
              <button type="submit" class="btn">Speichern</button>
            </div>
          </form>
        </div>`;

      const form = $('#box-form', root);
      const list = $('#box-meters', root);

      // Auswahl für die Zuordnung: Frei, Betriebsstrom, Parzellen (mit Mieter) – durchsuchbar
      const choices = [['f:frei', 'Frei (nicht zugeordnet)', 'frei'],
        ...purposeOpts.map(([v, l]) => [v, S.isAirbnbPurpose(v.slice(2)) ? l : `${l} (Betrieb)`, `${l} ${S.isAirbnbPurpose(v.slice(2)) ? 'airbnb glamping bus' : 'betrieb'}`]),
        ...S.parcelsSorted().map((p) => [`p:${p.id}`, `${p.nr}${p.tenant.name ? ' – ' + p.tenant.name : ' – frei'}`, `${p.nr} ${p.tenant.name || ''} ${p.tenant.name2 || ''}`])];
      const choiceLabel = (v) => (choices.find((c) => c[0] === v) || [, ''])[1];
      const fuseText = (m) => (m.fuses || []).map((f) => f.nr).filter(Boolean).join(', ');

      const renderRows = () => {
        list.innerHTML = meters.length ? `<div class="mx-head"><span>Zähler-Nr.</span><span>Sicherung</span><span>Zuordnung (Parzelle, Mieter oder Betrieb)</span><span>Zähler hängt</span><span></span></div>`
          + meters.map((m, i) => {
          const a = assignOf(m);
          const isService = a.startsWith('s:');
          return `
          <div class="mx-row" data-i="${i}">
            <input type="text" class="mx-nr" data-k="number" value="${h(m.number)}" autocomplete="off" placeholder="Nr." aria-label="Zählernummer">
            <input type="text" class="mx-fuse" data-fuse value="${h(fuseText(m))}" autocomplete="off" placeholder="Sich." title="Sicherung, mehrere mit Komma (z. B. F3, F4)" aria-label="Sicherung" ${fusesMissing() ? 'disabled title="erst nach Datenbank-Update"' : ''}>
            <div class="mx-assign">
              <input type="search" data-assign name="mx-zuo-${i}" value="${h(choiceLabel(a))}" placeholder="Mieter oder Parzelle suchen …" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" role="combobox" aria-autocomplete="list" aria-label="Zuordnung" data-1p-ignore data-lpignore="true">
              <ul class="mx-list" hidden></ul>
            </div>
            <select class="mx-ort" data-ort aria-label="Wo hängt der Zähler?" title="Zähler im Haus: Sicherung bleibt in diesem Kasten, Anzeige „${h(b.nr)}/im Haus“">
              <option value="kasten"${m.inHouse ? '' : ' selected'}>im Kasten</option><option value="haus"${m.inHouse ? ' selected' : ''}>im Haus</option></select>
            <button type="button" class="close meter-remove" data-remove="${i}" aria-label="Zähler entfernen" title="Zähler entfernen">${ICON.trash}</button>
            ${isService ? `<input type="text" class="mx-label" data-k="label" value="${h(m.label)}" placeholder="Bezeichnung (optional), z. B. Sanitärgebäude Nord" aria-label="Bezeichnung">` : ''}
            <p class="dup-warn" hidden></p>
          </div>`;
        }).join('') : '<p class="muted small">Noch keine Zähler in diesem Kasten.</p>';

        $$('[data-k]', list).forEach((inp) => inp.addEventListener('input', () => {
          const m = meters[+inp.closest('[data-i]').dataset.i];
          m[inp.dataset.k] = inp.value;
          if (inp.dataset.k === 'number') showMeterWarnings(list, meters, removed);
        }));
        $$('[data-ort]', list).forEach((sel) => sel.addEventListener('change', () => { meters[+sel.closest('[data-i]').dataset.i].inHouse = sel.value === 'haus'; }));
        // Sicherungen: eine oder mehrere Nummern, mit Komma getrennt (Bezeichnungen bleiben erhalten)
        $$('[data-fuse]', list).forEach((inp) => inp.addEventListener('input', () => {
          const m = meters[+inp.closest('[data-i]').dataset.i];
          const old = m.fuses || [];
          m.fuses = inp.value.split(/[,;]+/).map((x) => x.trim()).filter(Boolean).map((nr, j) => ({ nr, label: (old[j] && old[j].label) || '' }));
        }));
        // Zuordnung: tippen filtert, Pfeiltasten + Enter oder Klick wählt
        $$('.mx-assign', list).forEach((wrap) => {
          const inp = $('input', wrap), ul = $('.mx-list', wrap);
          const m = meters[+wrap.closest('[data-i]').dataset.i];
          let hits = [], sel = 0;
          const show = (all) => {
            const q = all ? '' : inp.value.trim().toLowerCase();
            const words = q.split(/\s+/).filter(Boolean);
            hits = choices.filter((c) => words.every((w) => c[2].toLowerCase().includes(w) || c[1].toLowerCase().includes(w))).slice(0, 40);
            sel = Math.max(0, hits.findIndex((c) => c[0] === assignOf(m)));
            ul.innerHTML = hits.length ? hits.map((c, k) => `<li data-v="${h(c[0])}" class="${k === sel ? 'is-sel' : ''}${c[0] === assignOf(m) ? ' is-cur' : ''}">${h(c[1])}</li>`).join('') : '<li class="muted">nichts gefunden</li>';
            ul.hidden = false;
            const cur = $('.is-sel', ul); if (cur) cur.scrollIntoView({ block: 'nearest' });
          };
          const pick = (v) => {
            const [kind, val] = [v.slice(0, 1), v.slice(2)];
            const wasService = assignOf(m).startsWith('s:');
            m.parcelId = kind === 'p' ? val : '';
            m.purpose = kind === 's' ? val : kind === 'f' ? 'frei' : '';
            ul.hidden = true;
            if (wasService !== (kind === 's')) { renderRows(); return; }
            inp.value = choiceLabel(v);
          };
          inp.addEventListener('focus', () => { inp.select(); show(true); });
          inp.addEventListener('input', () => show(false));
          inp.addEventListener('keydown', (e) => {
            if (ul.hidden) return;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              sel = Math.min(hits.length - 1, Math.max(0, sel + (e.key === 'ArrowDown' ? 1 : -1)));
              $$('li', ul).forEach((li, k) => li.classList.toggle('is-sel', k === sel));
              const cur = $('.is-sel', ul); if (cur) cur.scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'Enter') {
              e.preventDefault();
              if (hits[sel]) pick(hits[sel][0]);
            } else if (e.key === 'Escape') { ul.hidden = true; inp.value = choiceLabel(assignOf(m)); }
          });
          ul.addEventListener('mousedown', (e) => { const li = e.target.closest('[data-v]'); if (li) { e.preventDefault(); pick(li.dataset.v); } });
          inp.addEventListener('blur', () => setTimeout(() => { ul.hidden = true; if (inp.isConnected) inp.value = choiceLabel(assignOf(m)); }, 120));
        });
        $$('[data-remove]', list).forEach((btn) => btn.onclick = async () => {
          const m = meters[+btn.dataset.remove];
          if (m.id && S.readingsOf(m.id).length && !await Ask.confirm('Für diesen Zähler gibt es bereits Ablesungen. Zähler samt Ablesungen entfernen?')) return;
          if (m.id) removed.push(m.id);
          meters.splice(+btn.dataset.remove, 1);
          renderRows();
        });
        showMeterWarnings(list, meters, removed);
      };
      renderRows();

      $('#box-add', root).onclick = () => {
        meters.push({ id: null, type: 'strom', number: '', parcelId: '', boxId: b.id, inHouse: false, purpose: '', label: '', location: '', fuses: [], fuseBoxId: '' });
        renderRows();
        const inputs = $$('input[data-k=number]', list);
        inputs[inputs.length - 1].focus();
      };

      $('#box-delete', root).onclick = async () => {
        const n = S.metersInBox(b.id).length;
        if (!await Ask.confirm(`Stromkasten ${b.nr} wirklich löschen?${n ? `\n${n} Zähler verlieren damit ihre Kasten-Zuordnung (die Zähler selbst bleiben erhalten).` : ''}`)) return;
        S.deleteBox(b.id); S.save(); toast('Kasten gelöscht');
        location.hash = '#/technik';
      };

      attachSuggest(form.elements.nr, suggestSimpleNr(S.data.boxes), (v) => S.data.boxes.some((x) => x.nr === v.trim() && x.id !== b.id));

      form.onsubmit = async (e) => {
        e.preventDefault();
        const nr = form.elements.nr.value.trim();
        if (!nr) { toast('Bitte eine Kasten-Nr. angeben'); return; }
        if (S.data.boxes.some((x) => x.nr === nr && x.id !== b.id)) { alert(`Kasten ${nr} gibt es schon. Bitte eine andere Nummer wählen.`); return; }
        const missing = meters.findIndex((m) => (m.number.trim() || m.id) && !assignOf(m));
        if (missing >= 0) { alert('Bitte bei jedem Zähler eine Zuordnung wählen (Parzelle, Betriebsstrom oder frei).'); return; }
        if (!await confirmMeterDuplicates(meters, removed)) return;

        b.nr = nr;
        b.location = form.elements.location.value.trim();
        const lim = parseNum(form.elements.limitKwh.value);
        b.limitKwh = isNaN(lim) ? '' : lim;
        removed.forEach((mid) => S.deleteMeter(mid));
        meters.forEach((m) => {
          if (!m.id && !m.number.trim() && !assignOf(m)) return; // leere neue Zeile
          const clean = {
            type: 'strom', number: m.number.trim(), boxId: m.inHouse ? '' : b.id, inHouse: !!m.inHouse,
            parcelId: m.parcelId || '', purpose: m.parcelId ? '' : m.purpose, label: m.parcelId || m.purpose === 'frei' ? '' : (m.label || '').trim(),
            fuses: (m.fuses || []).map((f) => ({ nr: f.nr.trim(), label: f.label.trim() })).filter((f) => f.nr || f.label), fuseBoxId: m.inHouse ? b.id : '',
          };
          if (m.id) Object.assign(S.meter(m.id), clean);
          else S.data.meters.push({ id: S.uid('m'), location: '', notes: '', ...clean });
        });
        S.save();
        toast(`Stromkasten ${nr} gespeichert`);
        location.hash = '#/technik';
      };
    },
  };

  // Nachfrage beim Speichern einer Ablesung: rückwärts gelaufene Zähler, leer gelassene (= unverändert)
  async function readingConfirm(nBack, nLeer) {
    const t = [];
    if (nBack) t.push(`${nBack} ${nBack === 1 ? 'Zähler ist' : 'Zähler sind'} rückwärts gelaufen (Stand kleiner als vorher – alter Zähler, Zählertausch oder Tippfehler?).`);
    if (nLeer) t.push(`${nLeer} ${nLeer === 1 ? 'Zähler ohne Eingabe wird' : 'Zähler ohne Eingabe werden'} mit unverändertem Stand gespeichert (gilt dann als „inaktiv“).`);
    return !t.length || await Ask.confirm(`${t.join('\n\n')}\n\nSo speichern?`, { ok: 'Ja, speichern' });
  }

  /* ---------- Gastank-Füllstand: Eintrag mit Datum, Schätzung aus dem Verbrauch, Warnung unter 30 % ---------- */
  const TankLevel = {
    WARN: 30,              // Prozent
    L_PER_M3: 3.7,         // Annahme Propan: 1 m³ Gas ≈ 3,7 l flüssig (≈ 1,9 kg/m³ ÷ 0,51 kg/l)
    list(t) { return (t.fuell || []).slice().sort((a, b) => a.datum.localeCompare(b.datum)); },
    last(t) { const l = this.list(t); return l[l.length - 1] || null; },
    liters(t) { const n = parseInt(String(t.capacity || '').replace(/\./g, '').replace(/[^\d]/g, ''), 10); return n > 0 ? n : 0; },
    days(a, b) { return (new Date(b) - new Date(a)) / 864e5; },
    // Verbrauch je „Heiz-Gewicht“ (HeatDays: kältere Tage zählen mehr):
    // 1. aus den letzten beiden Füllständen mit Abnahme (Nachfüllen zählt nicht),
    // 2. sonst aus den Gaszählern der angeschlossenen Parzellen (Monatsdurchschnitt) und der Tankgröße
    rate(t) {
      const l = this.list(t);
      for (let i = l.length - 1; i >= 1; i--) {
        const a = l[i - 1], b = l[i];
        if (b.prozent < a.prozent && this.days(a.datum, b.datum) >= 7) {
          const units = HeatDays.sum(a.datum, b.datum);
          if (units > 0) return { perUnit: (a.prozent - b.prozent) / units, quelle: `aus den Füllständen vom ${fmtDate(a.datum)} und ${fmtDate(b.datum)} und der Außentemperatur` };
        }
        if (b.prozent >= a.prozent) continue;   // Nachfüllen: davor weitersuchen
      }
      const cap = this.liters(t);
      if (!cap) return null;
      let m3 = 0, any = false;
      S.parcelsOnTank(t.id).forEach((p) => S.metersOf(p.id).filter((m) => m.type === 'gas').forEach((m) => {
        const a = MapUI.monthlyAvg(m);
        if (a && a.value >= 0) { m3 += a.value / 30.44; any = true; }
      }));
      if (!any) return null;
      const perDay = (m3 * this.L_PER_M3 / cap) * 100;
      return { perUnit: perDay / HeatDays.yearAvg(), quelle: 'aus dem Verbrauch der Gaszähler und der Außentemperatur (Annahme 1 m³ Gas ≈ 3,7 l Flüssiggas)' };
    },
    // erster Tag nach „from“, an dem der Füllstand (Start „level“) bei gleichbleibendem Verbrauch auf WARN fällt
    crossDate(from, level, perUnit) {
      if (!(perUnit > 0) || level <= this.WARN) return null;
      let d = from;
      for (let n = 0; n < 730; n++) {
        d = HeatDays.addDays(d, 1);
        level -= perUnit * HeatDays.weight(d);
        if (level <= this.WARN) return d;
      }
      return null;
    },
    // Zustand: letzter Eintrag, Schätzung für heute, Prognose (wann ca. 30 %), Warnung
    state(t) {
      const last = this.last(t);
      if (!last) return { last: null };
      const r = this.rate(t);
      const now = today();
      const since = Math.max(0, this.days(last.datum, now));
      const est = r ? Math.max(0, last.prozent - r.perUnit * HeatDays.sum(last.datum, now)) : null;
      const prognose = r ? this.crossDate(last.datum, last.prozent, r.perUnit) : null;
      let warn = '';
      if (last.prozent < this.WARN) warn = `Füllstand niedrig: ${fmtNum(last.prozent)} % am ${fmtDate(last.datum)} – Gas bestellen`;
      else if (est !== null && since >= 1 && est <= this.WARN) warn = `Bitte ablesen: geschätzt jetzt ca. ${Math.round(est)} % (zuletzt ${fmtNum(last.prozent)} % am ${fmtDate(last.datum)})`;
      return { last, est, rate: r, since, prognose, warn };
    },
    // Hover-Feld auf der Map
    tipHtml(t) {
      const st = this.state(t);
      if (!st.last) return `<strong>Gastank ${h(t.nr)}</strong><br>Füllstand noch nicht erfasst`;
      return `<strong>Gastank ${h(t.nr)}</strong><br>Füllstand ${fmtNum(st.last.prozent)} % am ${fmtDate(st.last.datum)}`
        + (st.est !== null && st.since >= 1 ? `<br>geschätzt heute: ca. <strong>${Math.round(st.est)} %</strong>` : '')
        + (st.prognose && st.prognose > today() ? `<br>ca. ${this.WARN} % um den ${fmtDate(st.prognose)}` : '')
        + (st.warn ? `<br><span class="warn">${h(st.warn)}</span>` : '');
    },
    warnings() {
      return S.data ? S.tanksSorted().map((t) => ({ t, st: this.state(t) })).filter((x) => x.st.warn) : [];
    },
    chip(t) {
      const st = this.state(t);
      if (!st.last) return '<span class="if-c muted">Füllstand –</span>';
      return `<span class="if-c${st.warn ? ' is-warn' : ''}"${st.warn ? ` title="${h(st.warn)}"` : ''}>${st.warn ? '<span class="warn-ico">!</span> ' : ''}${fmtNum(st.last.prozent)} % · ${fmtDate(st.last.datum)}</span>`;
    },
    // Block im Tank-Fenster (Map) und in der Infrastruktur-Zeile
    html(t, opts = {}) {
      const st = this.state(t);
      const p = st.last ? Math.min(100, Math.max(0, st.last.prozent)) : 0;
      const hist = opts.history ? this.list(t).reverse() : [];
      return `<div class="tl-block${st.warn ? ' is-warn' : ''}">
        <div class="tl-head"><strong>Füllstand</strong>
          ${st.last ? `<span class="tl-val">${fmtNum(st.last.prozent)} %</span><span class="muted small">am ${fmtDate(st.last.datum)}</span>` : '<span class="muted small">noch nicht erfasst</span>'}
          <button type="button" class="btn btn-ghost btn-sm" data-tank-level="${t.id}">${ICON.edit} Eintragen</button></div>
        ${st.last ? `<div class="tl-bar"><i style="width:${p}%"></i><b style="left:${this.WARN}%" title="${this.WARN} %"></b></div>` : ''}
        ${st.est !== null && st.est !== undefined && st.since >= 1 ? `<div class="small">Geschätzt heute: <strong>ca. ${Math.round(st.est)} %</strong></div>` : ''}
        ${st.prognose && st.prognose > today() ? `<div class="small">Prognose: ca. ${this.WARN} % um den <strong>${fmtDate(st.prognose)}</strong> – dann bitte ablesen</div>` : ''}
        ${st.rate ? `<div class="small muted">Berechnet ${h(st.rate.quelle)}.</div>` : st.last ? '<div class="small muted">Für eine Prognose fehlen noch zwei Füllstände (oder Gaszähler mit zwei Ablesungen).</div>' : ''}
        ${st.warn ? `<div class="tl-warn"><span class="warn-ico">!</span> ${h(st.warn)}</div>` : ''}
        ${hist.length > 1 ? `<details class="bx-more"><summary>Frühere Füllstände (${hist.length - 1})</summary><table class="ws-read"><tbody>${hist.slice(1).map((x) => `<tr><td>${fmtDate(x.datum)}</td><td class="num">${fmtNum(x.prozent)} %</td></tr>`).join('')}</tbody></table></details>` : ''}
      </div>`;
    },
    open(tid) {
      const t = S.tank(tid);
      if (!t) return;
      const last = this.last(t);
      formDialog({
        title: `Füllstand Gastank ${t.nr}`,
        fields: [
          { name: 'datum', label: 'Datum', type: 'date', value: today(), required: true },
          { name: 'prozent', label: 'Füllstand in %', value: '', placeholder: last ? `zuletzt ${fmtNum(last.prozent)} %` : 'z. B. 65', required: true, autocomplete: 'off' },
        ],
        extra: `<p class="small muted" style="margin:0">Wert von der Anzeige am Tank ablesen. Unter ${this.WARN} % erscheint eine Warnung.${last ? ` Ein Eintrag für ein schon erfasstes Datum ersetzt den alten Wert.` : ''}</p>
          ${last ? `<button type="button" class="btn btn-danger btn-sm" data-del style="justify-self:start">${ICON.trash} Letzten Eintrag löschen (${fmtNum(last.prozent)} % am ${fmtDate(last.datum)})</button>` : ''}`,
        onSubmit: async (v) => {
          const pz = parseNum(v.prozent);
          if (isNaN(pz) || pz < 0 || pz > 100) { toast('Bitte einen Füllstand zwischen 0 und 100 eingeben'); return false; }
          const old = (t.fuell || []).find((x) => x.datum === v.datum);
          if (old && !await Ask.confirm(`Für den ${fmtDate(v.datum)} ist schon ${fmtNum(old.prozent)} % eingetragen. Durch ${fmtNum(pz)} % ersetzen?`)) return false;
          t.fuell = (t.fuell || []).filter((x) => x.datum !== v.datum).concat([{ datum: v.datum, prozent: pz }]);
          S.save();
          toast(`Gastank ${t.nr}: ${fmtNum(pz)} % eingetragen`);
          tankReminderCheck(); heatDaysLoad();
          renderAlarms();
        },
      });
      const del = $('#dialog [data-del]');
      if (del) del.onclick = async () => {
        if (!await Ask.confirm(`Füllstand ${fmtNum(last.prozent)} % vom ${fmtDate(last.datum)} wirklich löschen?`)) return;
        t.fuell = (t.fuell || []).filter((x) => x !== last && !(x.datum === last.datum && x.prozent === last.prozent));
        S.save(); $('#dialog').close(); toast('Eintrag gelöscht'); renderAlarms();
      };
    },
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-tank-level]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    TankLevel.open(b.dataset.tankLevel);
  }, true);

  /* ---------- Gespeicherten Zählerstand ändern oder löschen (mit Nachfrage) ---------- */
  /* Einzelnen Zähler ablesen (z. B. aus „Parzelle bearbeiten“): Datum, Stand, Notiz – Rückfragen im Fenster */
  const ReadingNew = {
    open(meterId, onSaved) {
      const m = S.meter(meterId);
      if (!m) { toast('Bitte den Zähler zuerst speichern'); return; }
      const u = unit(m.type);
      const code = S.meterCode(m) || m.number || 'ohne Nummer';
      const all = S.readingsOf(m.id);
      const last = all[all.length - 1];
      let pending = null;
      formDialog({
        title: 'Zähler ablesen',
        fields: [
          { name: 'date', label: 'Ablesedatum', type: 'date', value: today(), required: true },
          { name: 'value', label: `Zählerstand (${u})`, value: '', placeholder: last ? fmtNum(last.value) : 'Stand', autocomplete: 'off' },
          { name: 'note', label: 'Notiz (optional)', value: '', autocomplete: 'off' },
        ],
        extra: `<p class="notice small" style="margin:0">Zähler <strong>${h(code)}</strong>${last ? ` · zuletzt <strong>${fmtNum(last.value)} ${u}</strong> am ${fmtDate(last.date)}. Leer gelassen = unverändert.` : ' · noch kein Stand erfasst.'}</p>
          <div class="re-msg" hidden></div>`,
        onSubmit: (v) => {
          const date = v.date;
          if (!date) return ReadingEdit.msg('Bitte ein Ablesedatum wählen.');
          const raw = String(v.value || '').trim();
          const value = raw ? parseNum(raw) : last ? last.value : NaN;
          if (isNaN(value)) return ReadingEdit.msg(raw ? 'Bitte eine gültige Zahl eingeben (z. B. 15535 oder 15535,5).' : 'Bitte einen Zählerstand eingeben.');
          if (all.some((x) => x.date === date)) return ReadingEdit.msg(`Für den ${fmtDate(date)} gibt es schon einen Stand. Bitte in der Liste über den Stift ändern.`);
          const prev = all.filter((x) => x.date < date).pop();
          if (prev && value < prev.value && !(pending && pending.date === date && pending.value === value)) {
            pending = { date, value };
            ReadingEdit.msg(`<strong>Der Stand ist kleiner als der vorherige</strong> (${fmtDate(prev.date)} · ${fmtNum(prev.value)} ${u}) – Zählertausch oder Tippfehler?
              <div>Zum Speichern noch einmal auf <strong>„Ja, speichern“</strong> tippen.</div>`, true);
            $('#dialog button[type=submit]').textContent = 'Ja, speichern';
            return false;
          }
          S.upsertReading(m.id, date, value, v.note || '');
          S.save();
          toast(`Zählerstand ${fmtNum(value)} ${u} gespeichert`);
          if (onSaved) onSaved();
          return true;
        },
      });
      const dlg = $('#dialog');
      $$('input', dlg).forEach((inp) => inp.addEventListener('input', () => {
        if (!pending) return;
        pending = null;
        $('button[type=submit]', dlg).textContent = 'Speichern';
        $('.re-msg', dlg).hidden = true;
      }));
    },
  };

  const ReadingEdit = {
    // Rückfrage und Fehlermeldungen direkt im Fenster (kein Browser-confirm: Safari zeigte darüber nichts an)
    open(rid) {
      const r = S.data.readings.find((x) => x.id === rid);
      const m = r && S.meter(r.meterId);
      if (!r || !m) { toast('Zählerstand nicht gefunden'); return; }
      const u = unit(m.type);
      const code = S.meterCode(m) || m.number || 'ohne Nummer';
      const line = (d, v) => `${fmtDate(d)} · ${fmtNum(v)} ${u}`;
      let pending = null;   // bestätigte Eingabe {date, value}
      let delArmed = false;
      formDialog({
        title: 'Zählerstand bearbeiten',
        fields: [
          { name: 'date', label: 'Ablesedatum', type: 'date', value: r.date, required: true },
          { name: 'value', label: `Zählerstand (${u})`, value: String(r.value).replace('.', ','), required: true, autocomplete: 'off' },
          { name: 'note', label: 'Notiz (optional)', value: r.note || '', autocomplete: 'off' },
        ],
        extra: `<p class="notice small" style="margin:0">Zähler <strong>${h(code)}</strong>. Dieser Stand ist bereits gespeichert –
          bitte nur ändern, wenn er falsch erfasst wurde.</p>
          <div class="re-msg" hidden></div>
          <button type="button" class="btn btn-danger btn-sm" data-del style="justify-self:start">${ICON.trash} Zählerstand löschen</button>`,
        onSubmit: (v) => {
          const date = v.date, value = parseNum(v.value);
          if (!date) return this.msg('Bitte ein Ablesedatum wählen.');
          if (isNaN(value)) return this.msg('Bitte eine gültige Zahl eingeben (z. B. 15535 oder 15535,5).');
          const note = (v.note || '').trim();
          if (date === r.date && value === r.value) {   // Stand gleich: nur die Notiz (ohne Rückfrage)
            if (note !== (r.note || '')) { r.note = note; S.save(); toast('Notiz gespeichert'); this.after(); }
            return true;
          }
          if (S.data.readings.some((x) => x !== r && x.meterId === r.meterId && x.date === date)) {
            return this.msg(`Für den ${fmtDate(date)} gibt es bei diesem Zähler schon einen Stand.`);
          }
          if (!pending || pending.date !== date || pending.value !== value) {
            const others = S.readingsOf(r.meterId).filter((x) => x !== r);
            const prev = others.filter((x) => x.date < date).pop();
            const next = others.find((x) => x.date > date);
            const hints = [];
            if (prev && value < prev.value) hints.push(`Der neue Stand ist kleiner als der vorherige (${line(prev.date, prev.value)}).`);
            if (next && value > next.value) hints.push(`Der neue Stand ist größer als der nächste (${line(next.date, next.value)}).`);
            pending = { date, value };
            this.msg(`<strong>Achtung: Sie ändern einen bereits gespeicherten Zählerstand.</strong>
              <table class="re-cmp"><tr><td>bisher</td><td>${line(r.date, r.value)}</td></tr><tr><td>neu</td><td><strong>${line(date, value)}</strong></td></tr></table>
              ${hints.map((x) => `<div class="warn">${h(x)}</div>`).join('')}
              <div>Zum Bestätigen noch einmal auf <strong>„Ja, ändern“</strong> tippen.</div>`, true);
            $('#dialog button[type=submit]').textContent = 'Ja, ändern';
            return false;
          }
          r.date = date; r.value = value; r.note = note;
          S.save();
          toast('Zählerstand geändert');
          this.after();
        },
      });
      const dlg = $('#dialog');
      // Eingabe geändert → Bestätigung zurücksetzen
      $$('input', dlg).forEach((inp) => inp.addEventListener('input', () => {
        if (!pending) return;
        pending = null;
        $('button[type=submit]', dlg).textContent = 'Speichern';
        $('.re-msg', dlg).hidden = true;
      }));
      const del = $('[data-del]', dlg);
      if (del) del.onclick = () => {
        if (!delArmed) {
          delArmed = true;
          del.innerHTML = `${ICON.trash} Ja, wirklich löschen`;
          this.msg(`<strong>Achtung: Gespeicherten Zählerstand löschen?</strong><div>${line(r.date, r.value)}</div><div>Zum Löschen noch einmal auf <strong>„Ja, wirklich löschen“</strong> tippen.</div>`, true);
          return;
        }
        S.data.readings = S.data.readings.filter((x) => x !== r);
        S.save();
        dlg.close();
        toast('Zählerstand gelöscht');
        this.after();
      };
    },
    // Meldung im Fenster; false zurück, damit das Fenster offen bleibt
    msg(html, isConfirm) {
      const el = $('#dialog .re-msg');
      if (!el) return false;
      el.innerHTML = isConfirm ? html : `<span class="warn">${h(html)}</span>`;
      el.classList.toggle('is-confirm', !!isConfirm);
      el.hidden = false;
      el.scrollIntoView({ block: 'nearest' });
      return false;
    },
    // Mieter-Detailseite zeichnet sich nicht von selbst neu
    after() { if (location.hash.startsWith('#/parzelle/')) route(); },
  };
  // „!“ an einem Zähler antippen/anklicken: Warnung als Meldung (iPhone kennt kein Überfahren)
  document.addEventListener('click', (e) => {
    const w = e.target.closest && e.target.closest('.mw-warn');
    if (!w) return;
    e.preventDefault(); e.stopPropagation();
    toast(w.getAttribute('aria-label'));
  }, true);
  // Stift in einer Stand-Zeile: nicht zur Parzelle springen, sondern Dialog öffnen (nicht während der Ablesung)
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-edit-read]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (b.closest('.is-reading')) return;
    ReadingEdit.open(b.dataset.editRead);
  }, true);

  /* ======================================================================
     TECHNIK (Stromkästen & Gastanks)
     ====================================================================== */

  // Entwurf einer laufenden Ablesung im Gerät sichern – übersteht Neuzeichnen, Tab-Wechsel und Neuladen der Seite
  const ReadBackup = {
    KEY: 'wch-ablesung-entwurf',
    get() { try { return JSON.parse(localStorage.getItem(this.KEY) || 'null'); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem(this.KEY, JSON.stringify(v)); } catch (e) { /* egal */ } },
    clear() { try { localStorage.removeItem(this.KEY); } catch (e) { /* egal */ } },
  };

  const Technik = {
    openIds: new Set(),   // aufgeklappte Kästen/Tanks (bleiben beim Neuzeichnen offen)
    stromFilter: 'alle',  // Infrastruktur → Strom: alle | frei (nicht zugeordnet) | verbrauch (nicht zugeordnet mit Verbrauch) | haus (Zähler im Haus)

    // Ablesen direkt in den Zeilen: rechts neben jedem Zähler ein Eingabefeld, oben Datum + Speichern
    startReading(fold, type, root, restore) {
      if (!fold || fold.classList.contains('is-reading')) return;
      const others = $$('.infra-fold.is-reading', root);
      if (others.length) { toast('Bitte erst die andere Ablesung speichern oder abbrechen'); return; }
      const items = $$('.bx-meter[data-mid]', fold).filter((el) => { const m = S.meter(el.dataset.mid); return m && m.type === type; });
      if (!items.length) { toast('Keine Zähler zum Ablesen'); return; }
      let date = restore && restore.date ? restore.date : today();
      const draft = restore && restore.draft ? { ...restore.draft } : {};
      const notes = restore && restore.notes ? { ...restore.notes } : {};   // Notiz je Zähler (freiwillig)
      const dirty = () => Object.keys(draft).length + Object.keys(notes).length > 0;
      const backup = () => { if (dirty()) ReadBackup.set({ fold: fold.dataset.fold, type, date, draft, notes }); else ReadBackup.clear(); };
      fold.classList.add('is-reading');
      const body = $('.if-body', fold);
      const bar = document.createElement('div');
      bar.className = 'rd-bar';
      bar.innerHTML = `<label class="rd-date"><span>Ablesedatum</span><input type="date" value="${date}"></label>
        <span class="small muted rd-info"></span>
        <span class="rd-btns"><button type="button" class="btn btn-ghost btn-sm" data-rd-cancel>Abbrechen</button>
        <button type="button" class="btn btn-sm" data-rd-save>Speichern</button></span>`;
      body.prepend(bar);
      const actions = $('.card-actions', body);
      if (actions) actions.hidden = true;
      const state = (m) => {
        const saved = S.data.readings.find((r) => r.meterId === m.id && r.date === date);
        const prev = S.readingBefore(m.id, date, false);
        const raw = draft[m.id] !== undefined ? draft[m.id] : (saved ? String(saved.value).replace('.', ',') : '');
        const val = parseNum(raw);
        const diff = !isNaN(val) && prev ? val - prev.value : null;
        return { saved, raw, diff, warn: diff !== null && diff < 0 };
      };
      const show = (el, m) => {
        const st = state(m);
        el.classList.toggle('is-warn', st.warn);
        el.classList.toggle('is-done', !st.warn && !!st.saved && draft[m.id] === undefined);
        $('.rd-diff', el).innerHTML = st.diff === null ? (st.saved && draft[m.id] === undefined ? 'gespeichert' : '')
          : st.warn ? `<span class="warn">${fmtNum(st.diff)} ${unit(m.type)} !</span>` : `+${fmtNum(st.diff)} ${unit(m.type)}`;
      };
      const info = () => {
        const n = Object.keys(draft).length, done = items.filter((el) => state(S.meter(el.dataset.mid)).saved).length;
        $('.rd-info', bar).textContent = `${done} von ${items.length} für den ${fmtDate(date)} erfasst${n ? ` · ${n} neu` : ''}`;
      };
      const fill = () => items.forEach((el) => {
        const m = S.meter(el.dataset.mid);
        const inp = $('input.rd-val', el.querySelector('.rd-in'));
        const prev = S.readingBefore(m.id, date, false);
        inp.value = state(m).raw;
        const saved = state(m).saved;
        $('input.rd-note', el).value = notes[m.id] !== undefined ? notes[m.id] : (saved && saved.note) || '';
        inp.placeholder = prev ? fmtNum(prev.value) : 'neuer Stand';
        inp.title = prev ? `Leer lassen = unverändert (${fmtNum(prev.value)} ${unit(m.type)})` : '';
        show(el, m);
      });
      items.forEach((el) => {
        const m = S.meter(el.dataset.mid);
        const box = document.createElement('div');
        box.className = 'rd-in';
        box.innerHTML = `<input class="rd-val" type="text" inputmode="decimal" enterkeyhint="next" autocomplete="off" placeholder="neuer Stand" aria-label="Zählerstand ${h(S.meterCode(m) || '')}"><span class="rd-diff"></span>
          <input class="rd-note" type="text" enterkeyhint="next" autocomplete="off" placeholder="Notiz (optional)" aria-label="Notiz zu ${h(S.meterCode(m) || '')}" data-1p-ignore data-lpignore="true">`;
        el.appendChild(box);
        el.classList.add('rd-row');
        const inp = $('input.rd-val', box);
        const note = $('input.rd-note', box);
        note.addEventListener('input', () => { notes[m.id] = note.value; info(); backup(); });
        ['click', 'keydown'].forEach((ev) => box.addEventListener(ev, (e) => e.stopPropagation()));
        inp.addEventListener('input', () => {
          if (inp.value.trim() === '') delete draft[m.id]; else draft[m.id] = inp.value;
          show(el, m); info(); backup();
        });
        inp.addEventListener('keydown', (e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          const all = $$('.rd-in input.rd-val', fold), next = all[all.indexOf(inp) + 1];
          if (next) next.focus(); else inp.blur();
        });
      });
      const stop = () => { ReadBackup.clear(); this.render(root, type === 'gas' ? 'gas' : 'strom'); };
      $('input[type=date]', bar).onchange = async (e) => {
        if (dirty() && !await Ask.confirm('Nicht gespeicherte Eingaben verwerfen?')) { e.target.value = date; return; }
        Object.keys(draft).forEach((k) => delete draft[k]);
        Object.keys(notes).forEach((k) => delete notes[k]);
        date = e.target.value || today(); fill(); info(); backup();
      };
      $('[data-rd-cancel]', bar).onclick = async () => {
        if (dirty() && !await Ask.confirm('Nicht gespeicherte Eingaben verwerfen?')) return;
        stop();
      };
      $('[data-rd-save]', bar).onclick = async () => {
        const entries = Object.entries(draft);
        const bad = entries.filter(([, v]) => isNaN(parseNum(v)));
        if (bad.length) { toast(`${bad.length} Eingabe(n) sind keine gültige Zahl`); return; }
        // leer gelassen (und für das Datum noch nichts gespeichert) = Stand unverändert → inaktiv
        const leer = items.map((el) => S.meter(el.dataset.mid)).filter((m) => draft[m.id] === undefined && !state(m).saved)
          .map((m) => [m.id, S.readingBefore(m.id, date, false)]).filter(([, prev]) => prev);
        if (!entries.length && !leer.length && !Object.keys(notes).length) { stop(); return; }
        const warn = entries.filter(([id, v]) => { const prev = S.readingBefore(id, date, false); return prev && parseNum(v) < prev.value; });
        if (!await readingConfirm(warn.length, leer.length)) return;
        leer.forEach(([id, prev]) => S.upsertReading(id, date, prev.value, notes[id]));
        entries.forEach(([id, v]) => S.upsertReading(id, date, parseNum(v), notes[id]));
        // nur die Notiz geändert (Stand für das Datum schon gespeichert)
        Object.entries(notes).forEach(([id, n]) => { const r = S.data.readings.find((x) => x.meterId === id && x.date === date); if (r && draft[id] === undefined) r.note = n.trim(); });
        S.save();
        const nAll = entries.length + leer.length;
        toast(`${nAll} ${nAll === 1 ? 'Zählerstand' : 'Zählerstände'} gespeichert${leer.length ? ` (${leer.length} unverändert)` : ''}`);
        stop();
      };
      fill(); info();
      if (restore) toast('Nicht gespeicherte Ablesung wiederhergestellt');
      const first = $('.rd-in input.rd-val', fold);
      if (first && window.matchMedia('(min-width: 861px)').matches) first.focus();
    },
    // typ: 'strom' (Stromkästen, Zähler im Haus) | 'gas' (Gastanks, Gasflaschen)
    render(root, typ = 'strom') {
      const boxes = S.boxesSorted();
      const tanks = S.tanksSorted();
      const unassigned = S.data.meters.filter((m) => m.type === 'strom' && !m.inHouse && !S.box(m.boxId));
      const inHouse = S.sortMeters(S.data.meters.filter((m) => m.type === 'strom' && m.inHouse && !S.box(S.houseBoxId(m))));
      const chip = (p) => `<a href="#/parzelle/${p.id}" class="badge" style="text-decoration:none"><span class="dot" style="background:${statusOf(p).color}"></span>${h(p.nr)}</a>`;

      // Parzelle + Mieter je Zeile (doppelte Parzellen nur einmal)
      const rows = (parcels) => {
        const seen = new Set();
        const list = parcels.filter((p) => p && !seen.has(p.id) && seen.add(p.id)).sort((x, y) => S.compareNr(x.nr, y.nr));
        return list.length ? `<ul class="tenant-rows">${list.map((p) => `<li><a href="#/parzelle/${p.id}">${nrBadge(p, 'nr-sm')}<span class="${p.tenant.name ? '' : 'muted'}">${h(tenantName(p))}</span></a></li>`).join('')}</ul>` : '';
      };
      // kompakte Zeile zum Aufklappen: Kopf mit Symbol, Name, Ort und Zahlen; Inhalt erst nach Klick
      // Filter (nur Strom): nicht zugeordnete Zähler bzw. Zähler im Haus – gefilterte Kästen sind aufgeklappt
      const flt = typ === 'strom' ? this.stromFilter : 'alle';
      // Verbrauch zwischen den beiden letzten Ablesungen > 0
      const hasUse = (m) => { const r = S.readingsOf(m.id); return r.length >= 2 && r[r.length - 1].value > r[r.length - 2].value; };
      const fltFn = { alle: () => true, frei: (m) => S.isFreeMeter(m), verbrauch: (m) => S.isFreeMeter(m) && hasUse(m), haus: (m) => m.inHouse };
      const pick = (list) => list.filter(fltFn[flt] || fltFn.alle);
      const allStrom = S.data.meters.filter((m) => m.type === 'strom');
      const nFrei = allStrom.filter(fltFn.frei).length, nVerbr = allStrom.filter(fltFn.verbrauch).length, nHaus = allStrom.filter(fltFn.haus).length;
      const fold = (id, head, sub, counts, body) => `<details class="infra-fold" data-fold="${id}"${flt !== 'alle' || this.openIds.has(id) ? ' open' : ''}>
        <summary>${head}<span class="if-main"><span class="if-t">${sub[0]}</span>${sub[1] ? `<span class="if-loc">${h(sub[1])}</span>` : ''}</span>
          <span class="if-counts">${counts}</span><svg class="if-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary>
        <div class="if-body">${body}</div></details>`;
      const cnt = (n, one, many, cls = '') => (n ? `<span class="if-c${cls ? ' ' + cls : ''}">${n} ${n === 1 ? one : many}</span>` : '');

      root.innerHTML = `
        <div class="page">
          <div class="page-head"><h1>Infrastruktur</h1></div>
          ${infraTabs(typ === 'gas' ? 'gas' : 'technik')}
          ${typ === 'strom' ? `
          ${unassigned.length ? `<p class="notice">${unassigned.length} Stromzähler sind keinem Kasten zugeordnet: ${unassigned.map((m) => { const p = S.parcel(m.parcelId); return p ? chip(p) : h(S.purposeText(m)); }).join(' ')}</p>` : ''}
          <div class="page-head section-head">
            <h2>Stromkästen</h2>
            <button type="button" class="btn btn-ghost btn-sm" data-fold-all></button>
            <button class="btn btn-sm" data-new="box">${ICON.plus} Stromkasten</button>
          </div>
          <div class="segmented strom-filter" role="group" aria-label="Zähler filtern">
            <button type="button" data-sfilter="alle" class="${flt === 'alle' ? 'is-active' : ''}">Alle</button>
            <button type="button" data-sfilter="frei" class="${flt === 'frei' ? 'is-active' : ''}">Nicht zugeordnet${nFrei ? ` (${nFrei})` : ''}</button>
            <button type="button" data-sfilter="verbrauch" class="${flt === 'verbrauch' ? 'is-active' : ''}" title="Nicht zugeordnete Zähler, die zwischen den letzten beiden Ablesungen Strom verbraucht haben">Nicht zugeordnet mit Verbrauch${nVerbr ? ` (${nVerbr})` : ''}</button>
            <button type="button" data-sfilter="haus" class="${flt === 'haus' ? 'is-active' : ''}">Zähler im Haus${nHaus ? ` (${nHaus})` : ''}</button>
          </div>
          ${flt !== 'alle' && !({ frei: nFrei, verbrauch: nVerbr, haus: nHaus }[flt]) ? `<p class="muted">${{ frei: 'Keine nicht zugeordneten Stromzähler.', verbrauch: 'Kein nicht zugeordneter Zähler mit Verbrauch.', haus: 'Keine Zähler im Haus.' }[flt]}</p>` : ''}
          <div class="infra-list is-rows">
            ${boxes.map((b) => {
              const ms = pick(S.metersInBox(b.id));
              if (flt !== 'alle' && !ms.length) return '';
              const svc = ms.filter((m) => S.isService(m) && !S.isFreeMeter(m));
              const free = ms.filter((m) => S.isFreeMeter(m));
              const ps = new Set(ms.filter((m) => m.parcelId && S.parcel(m.parcelId)).map((m) => m.parcelId)).size;
              return fold(`box:${b.id}`, `<span class="pin pin-box" style="transform:none">${ICON.strom}<span>${h(b.nr)}</span></span>`,
                [`Stromkasten ${h(b.nr)}`, b.location || (b.pos ? '' : 'noch nicht auf der Map')],
                (cnt(ps, 'Parzelle', 'Parzellen') + cnt(svc.length, 'Betrieb', 'Betrieb') + cnt(free.length, 'frei', 'frei', 'is-free')) || '<span class="if-c muted">keine Zähler</span>',
                `${ms.length ? `<ul class="bx-meters">${MapUI.boxMeterGroups(ms, { avg: true, edit: true })}</ul>` : '<p class="muted small">Noch keine Zähler.</p>'}
                <div class="card-actions">
                  ${b.pos ? `<a class="btn btn-ghost btn-sm" href="#/karte/box/${b.id}">${ICON.map} Map</a>` : `<button class="btn btn-sm" data-place-box="${b.id}">${ICON.map} Auf Map platzieren</button>`}
                  <button class="btn btn-ghost btn-sm" data-edit-box="${b.id}">${ICON.edit} Bearbeiten</button>
                  ${ms.some((m) => m.type === 'strom') ? `<button type="button" class="btn btn-sm" data-read="box:${b.id}">${ICON.edit} Ablesen</button>` : ''}
                </div>`);
            }).join('') || (boxes.length ? '' : '<p class="muted">Noch keine Stromkästen angelegt.</p>')}
            ${flt !== 'alle' && !pick(inHouse).length ? '' : fold('haus', `<span class="pin pin-box pin-house" style="transform:none">${ICON.house}</span>`, ['Zähler im Haus', 'Sicherung keinem Kasten zugeordnet'],
              cnt(pick(inHouse).length, 'Zähler', 'Zähler') || '<span class="if-c muted">keine</span>',
              pick(inHouse).length ? `<ul class="bx-meters">${MapUI.boxMeterGroups(pick(inHouse), { avg: true, edit: true })}</ul>
                <div class="card-actions"><button type="button" class="btn btn-sm" data-read="haus">${ICON.edit} Ablesen</button></div>` : '<p class="muted small">–</p>')}
          </div>

          ` : `
          <div class="page-head section-head">
            <h2>Gastanks</h2>
            <button type="button" class="btn btn-ghost btn-sm" data-fold-all></button>
            <button class="btn btn-sm" data-new="tank">${ICON.plus} Gastank</button>
          </div>
          <div class="infra-list is-rows">
            ${tanks.map((t) => {
              const ps = S.parcelsOnTank(t.id);
              const info = [t.capacity, t.notes].filter(Boolean).map((x) => `<span class="if-inl">· ${h(x)}</span>`).join('');
              return fold(`tank:${t.id}`, `<span class="pin pin-tank" style="transform:none">${ICON.gas}<span>${h(t.nr)}</span></span>`,
                [`Gastank ${h(t.nr)}${info}`, t.pos ? '' : 'noch nicht auf der Map'],
                TankLevel.chip(t) + (cnt(ps.length, 'Parzelle', 'Parzellen') || '<span class="if-c muted">keine Parzellen</span>'),
                `${TankLevel.html(t, { history: true })}${(() => {
                  const gm = ps.flatMap((p) => S.metersOf(p.id).filter((m) => m.type === 'gas'));
                  const ohne = ps.filter((p) => !S.metersOf(p.id).some((m) => m.type === 'gas'));
                  return (gm.length ? `<ul class="bx-meters">${MapUI.boxMeterGroups(gm, { avg: true, edit: true })}</ul>` : '')
                    + (ohne.length ? `<p class="small muted" style="margin:8px 0 0">Ohne Gaszähler: ${ohne.map((p) => h(p.nr)).join(', ')}</p>` : '')
                    || '<p class="muted small">Noch keine Parzellen angeschlossen.</p>';
                })()}
                <div class="card-actions">
                  ${t.pos ? `<a class="btn btn-ghost btn-sm" href="#/karte/tank/${t.id}">${ICON.map} Map</a>` : `<button class="btn btn-sm" data-place-tank="${t.id}">${ICON.map} Auf Map platzieren</button>`}
                  <button class="btn btn-ghost btn-sm" data-edit-tank="${t.id}">${ICON.edit} Bearbeiten</button>
                  ${ps.some((p) => S.metersOf(p.id).some((m) => m.type === 'gas')) ? `<button type="button" class="btn btn-sm" data-read="tank:${t.id}">${ICON.edit} Ablesen</button>` : ''}
                </div>`);
            }).join('') || '<p class="muted">Noch keine Gastanks angelegt.</p>'}
            ${(() => { const bt = S.parcelsSorted().filter((p) => p.gas === 'bottle');
              return fold('flaschen', `<span class="pin pin-tank pin-house" style="transform:none">${ICON.gas}</span>`, ['Gasflaschen<span class="if-inl">· kein Zähler</span>', ''],
                cnt(bt.length, 'Parzelle', 'Parzellen') || '<span class="if-c muted">keine</span>', rows(bt) || '<p class="muted small">–</p>'); })()}
          </div>
          `}
        </div>`;

      const rerender = () => this.render(root);
      const nb = $('[data-new=box]', root), nt = $('[data-new=tank]', root);
      if (nb) nb.onclick = () => Actions.newBox(false);
      if (nt) nt.onclick = () => Actions.newTank(false);
      $$('[data-edit-box]', root).forEach((b) => b.onclick = () => Actions.editBox(b.dataset.editBox));
      $$('[data-sfilter]', root).forEach((b) => b.onclick = () => { this.stromFilter = b.dataset.sfilter; rerender(); });
      $$('.infra-list [data-goto]', root).forEach((el) => el.addEventListener('click', (e) => {
        if (el.closest('.is-reading')) return;   // beim Ablesen nicht wegspringen
        location.hash = el.dataset.goto;
      }));
      $$('[data-read]', root).forEach((el) => el.onclick = () => this.startReading(el.closest('.infra-fold'), el.dataset.read.startsWith('tank') ? 'gas' : 'strom', root));
      $$('[data-edit-tank]', root).forEach((b) => b.onclick = () => Actions.editTank(b.dataset.editTank));
      $$('[data-place-box]', root).forEach((b) => b.onclick = () => Actions.placeBox(b.dataset.placeBox));
      $$('[data-place-tank]', root).forEach((b) => b.onclick = () => Actions.placeTank(b.dataset.placeTank));
      // Auf-/Zuklappen merken; Knopf „Alle aufklappen / zuklappen“
      const folds = $$('.infra-fold', root);
      const allBtn = $('[data-fold-all]', root);
      const syncAll = () => { if (allBtn) allBtn.textContent = folds.length && folds.every((d) => d.open) ? 'Alle zuklappen' : 'Alle aufklappen'; };
      folds.forEach((d) => d.addEventListener('toggle', () => {
        if (d.open) this.openIds.add(d.dataset.fold); else this.openIds.delete(d.dataset.fold);
        syncAll();
      }));
      if (allBtn) allBtn.onclick = () => { const open = !folds.every((d) => d.open); folds.forEach((d) => { d.open = open; }); };
      syncAll();
      this._rerender = rerender;
      const bk = ReadBackup.get();
      if (bk && bk.draft && !$('.infra-fold.is-reading', root)) {
        const fold = $$('.infra-fold', root).find((d) => d.dataset.fold === bk.fold);
        if (fold) { fold.open = true; this.openIds.add(bk.fold); this.startReading(fold, bk.type, root, bk); }
      }
    },
  };

  /* ======================================================================
     ZÄHLER: Ablesung & Verbrauch
     ====================================================================== */

  const Ablesung = {
    type: 'strom', date: today(), group: 'alle', onlyOpen: false,
    draft: {}, // meterId -> string (Eingabe)
    notes: {}, // meterId -> Notiz (freiwillig)

    BK: 'wch-ablesung-seite',
    backup() {
      try {
        if (Object.keys(this.draft).length || Object.keys(this.notes).length) localStorage.setItem(this.BK, JSON.stringify({ type: this.type, date: this.date, draft: this.draft, notes: this.notes }));
        else localStorage.removeItem(this.BK);
      } catch (e) { /* egal */ }
    },
    render(root, params) {
      // nach Neuladen der Seite: nicht gespeicherte Eingaben zurückholen
      if (!Object.keys(this.draft).length) {
        try {
          const bk = JSON.parse(localStorage.getItem(this.BK) || 'null');
          if (bk && bk.draft && (Object.keys(bk.draft).length || Object.keys(bk.notes || {}).length)) { this.type = bk.type; this.date = bk.date; this.draft = bk.draft; this.notes = bk.notes || {}; setTimeout(() => toast('Nicht gespeicherte Eingaben wiederhergestellt'), 300); }
        } catch (e) { /* egal */ }
      }
      if (params.get('typ') && !Object.keys(this.draft).length) this.type = params.get('typ') === 'gas' ? 'gas' : 'strom';
      if (params.get('gruppe')) this.group = params.get('gruppe');

      const groupOpts = this.type === 'strom'
        ? [['alle', 'Alle Kästen'], ...S.boxesSorted().map((b) => [b.id, `Kasten ${b.nr}`]), ['haus', 'Im Haus'], ['ohne', 'ohne Kasten']]
        : [['alle', 'Alle Gaszähler'], ...S.tanksSorted().map((t) => [t.id, `Gastank ${t.nr}`]), ['ohne', 'ohne Tank']];
      if (!groupOpts.some(([v]) => v === this.group)) this.group = 'alle';

      root.innerHTML = `
        <div class="page">
          <div class="page-head"><h1>Zähler</h1></div>
          ${infraTabs('ablesung')}
          <div class="controls">
            <div class="segmented" role="group" aria-label="Zählerart">
              <button type="button" data-type="strom" class="${this.type === 'strom' ? 'is-active' : ''}">Strom</button>
              <button type="button" data-type="gas" class="${this.type === 'gas' ? 'is-active' : ''}">Gas</button>
            </div>
            <label class="field"><span>Ablesedatum</span><input type="date" id="a-date" value="${this.date}"></label>
            <label class="field"><span>${this.type === 'strom' ? 'Kasten' : 'Tank'}</span>
              <select id="a-group">${groupOpts.map(([v, l]) => `<option value="${v}"${v === this.group ? ' selected' : ''}>${h(l)}</option>`).join('')}</select></label>
            <label class="chip" style="align-self:flex-end"><input type="checkbox" id="a-open" ${this.onlyOpen ? 'checked' : ''} style="accent-color:var(--wald)"> nur offene</label>
          </div>
          <div class="small muted" id="a-progress-text"></div>
          <div class="progress"><div id="a-progress"></div></div>
          <div id="a-list"></div>
          <div class="save-bar">
            <span id="a-pending" class="small"></span>
            <button type="button" class="btn" id="a-save">Speichern</button>
          </div>
        </div>`;

      $$('[data-type]', root).forEach((b) => b.onclick = async () => {
        if (Object.keys(this.draft).length && !await Ask.confirm('Nicht gespeicherte Eingaben verwerfen?')) return;
        this.draft = {}; this.type = b.dataset.type; this.group = 'alle';
        this.render(root, new URLSearchParams());
      });
      $('#a-date', root).onchange = async (e) => {
        if (Object.keys(this.draft).length && !await Ask.confirm('Nicht gespeicherte Eingaben verwerfen?')) { e.target.value = this.date; return; }
        this.draft = {}; this.date = e.target.value || today(); this.renderList();
      };
      $('#a-group', root).onchange = (e) => { this.group = e.target.value; this.renderList(); };
      $('#a-open', root).onchange = (e) => { this.onlyOpen = e.target.checked; this.renderList(); };
      $('#a-save', root).onclick = () => this.save();
      this.renderList();
    },

    meters() {
      return S.data.meters.filter((m) => m.type === this.type);
    },

    groups() {
      const meters = this.meters();
      const groups = [];
      if (this.type === 'strom') {
        S.boxesSorted().forEach((b) => groups.push({ key: b.id, title: `Kasten ${b.nr}`, sub: b.location, pin: `<span class="pin pin-box">${ICON.strom}<span>${h(b.nr)}</span></span>`, meters: S.metersInBox(b.id).filter((m) => m.type === 'strom') }));
        groups.push({ key: 'haus', title: 'Im Haus', sub: 'Zähler beim Mieter, Sicherung ohne Kasten', pin: '', meters: meters.filter((m) => m.inHouse && !S.box(S.houseBoxId(m))) });
        groups.push({ key: 'ohne', title: 'Ohne Kasten', sub: '', pin: '', meters: meters.filter((m) => !m.inHouse && !S.box(m.boxId)) });
      } else {
        const byTank = (tid) => meters.filter((m) => { const p = S.parcel(m.parcelId); return p && p.gas === 'tank' && p.gasTankId === tid; });
        S.tanksSorted().forEach((t) => groups.push({ key: t.id, title: `Gastank ${t.nr}`, sub: t.capacity, pin: `<span class="pin pin-tank">${ICON.gas}<span>${h(t.nr)}</span></span>`, meters: byTank(t.id) }));
        groups.push({ key: 'ohne', title: 'Ohne Tank', sub: '', pin: '', meters: meters.filter((m) => { const p = S.parcel(m.parcelId); return !p || p.gas !== 'tank' || !S.tank(p.gasTankId); }) });
      }
      groups.forEach((g) => { g.meters = S.sortMeters(g.meters); });
      return groups.filter((g) => g.meters.length && (this.group === 'alle' || this.group === g.key));
    },

    rowState(m) {
      const saved = S.data.readings.find((r) => r.meterId === m.id && r.date === this.date);
      const prev = S.readingBefore(m.id, this.date, false);
      const raw = this.draft[m.id] !== undefined ? this.draft[m.id] : (saved ? String(saved.value).replace('.', ',') : '');
      const val = parseNum(raw);
      const diff = !isNaN(val) && prev ? val - prev.value : null;
      return { saved, prev, raw, val, diff, warn: diff !== null && diff < 0 };
    },

    renderList() {
      const groups = this.groups();
      const all = groups.flatMap((g) => g.meters);
      const done = all.filter((m) => this.rowState(m).saved).length;
      $('#a-progress-text').textContent = `${done} von ${all.length} Zählern für den ${fmtDate(this.date)} erfasst`;
      $('#a-progress').style.width = all.length ? `${(done / all.length) * 100}%` : '0';

      const html = groups.map((g) => {
        const ms = g.meters.filter((m) => !this.onlyOpen || !this.rowState(m).saved || this.draft[m.id] !== undefined);
        if (!ms.length) return '';
        return `<div class="group">
          <div class="group-title">${g.pin}<h3>${h(g.title)}</h3>${g.sub ? `<span class="muted small">${h(g.sub)}</span>` : ''}</div>
          ${ms.map((m) => this.rowHtml(m)).join('')}
        </div>`;
      }).join('');
      $('#a-list').innerHTML = html || '<p class="muted" style="text-align:center;padding:20px">Keine Zähler in dieser Auswahl.</p>';

      $$('#a-list input[data-note]').forEach((inp) => inp.addEventListener('input', () => { this.notes[inp.dataset.note] = inp.value; this.updatePending(); }));
      $$('#a-list input[data-meter]').forEach((inp) => {
        inp.addEventListener('input', () => {
          this.draft[inp.dataset.meter] = inp.value;
          if (inp.value.trim() === '') delete this.draft[inp.dataset.meter];
          this.updateRow(inp.closest('.reading-row'), S.meter(inp.dataset.meter));
          this.updatePending();
        });
        inp.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            const inputs = $$('#a-list input[data-meter]');
            const next = inputs[inputs.indexOf(inp) + 1];
            if (next) next.focus(); else inp.blur();
          }
        });
      });
      this.updatePending();
    },

    rowHtml(m) {
      const p = S.parcel(m.parcelId);
      const st = this.rowState(m);
      return `<div class="reading-row${st.warn ? ' is-warn' : st.saved ? ' is-done' : ''}">
        ${p ? nrBadge(p, 'nr-sm') : serviceBadge()}
        <div class="who"><strong>${p ? h(tenantName(p)) : h(S.purposeText(m))}</strong><span class="mono small">${meterCodeHtml(m, 'ohne Nr.')}</span></div>
        <div class="prev">${st.prev ? `Vorher: <strong class="mono">${fmtNum(st.prev.value)}</strong> (${fmtDate(st.prev.date)})` : 'kein vorheriger Stand'}</div>
        <input type="text" inputmode="decimal" enterkeyhint="next" autocomplete="off" data-meter="${m.id}" value="${h(st.raw)}" placeholder="${st.prev ? fmtNum(st.prev.value) : 'Neuer Stand'}"${st.prev ? ` title="Leer lassen = unverändert (${fmtNum(st.prev.value)} ${unit(m.type)})"` : ''} aria-label="Zählerstand ${p ? 'Parzelle ' + h(p.nr) : h(S.purposeText(m))}">
        <div class="diff">${this.diffHtml(m, st)}</div>
        <input type="text" class="rd-note" data-note="${m.id}" value="${h(this.notes[m.id] !== undefined ? this.notes[m.id] : (st.saved && st.saved.note) || '')}" placeholder="Notiz (optional)" autocomplete="off" aria-label="Notiz" data-1p-ignore data-lpignore="true">
      </div>`;
    },

    diffHtml(m, st) {
      if (st.diff === null) return st.saved && this.draft[m.id] === undefined ? '<span class="muted small">gespeichert</span>' : '';
      if (st.warn) return `<span class="warn">${fmtNum(st.diff)} ${unit(m.type)} <span class="warn-ico">!</span></span>`;
      return `+${fmtNum(st.diff)} ${unit(m.type)}`;
    },

    updateRow(row, m) {
      const st = this.rowState(m);
      row.classList.toggle('is-warn', st.warn);
      row.classList.toggle('is-done', !st.warn && !!st.saved);
      $('.diff', row).innerHTML = this.diffHtml(m, st);
    },

    updatePending() {
      this.backup();
      const n = Object.keys(this.draft).length;
      const el = $('#a-pending');
      if (el) el.textContent = n ? `${n} neue Eingabe${n === 1 ? '' : 'n'} – noch nicht gespeichert` : 'Alle Eingaben gespeichert';
      const btn = $('#a-save');
      if (btn) btn.disabled = !n && !this.leer().length;
    },

    // angezeigte Zähler ohne Eingabe und ohne gespeicherten Stand für das Datum → werden als unverändert gespeichert
    leer() {
      return this.groups().flatMap((g) => g.meters).filter((m) => this.draft[m.id] === undefined)
        .map((m) => ({ m, st: this.rowState(m) })).filter(({ st }) => !st.saved && st.prev).map(({ m, st }) => [m.id, st.prev]);
    },
    async save() {
      const entries = Object.entries(this.draft);
      const invalid = entries.filter(([, v]) => isNaN(parseNum(v)));
      if (invalid.length) { toast(`${invalid.length} Eingabe(n) sind keine gültige Zahl`); return; }
      const warnings = entries.filter(([id, v]) => {
        const prev = S.readingBefore(id, this.date, false);
        return prev && parseNum(v) < prev.value;
      });
      const leer = this.leer();
      if (!entries.length && !leer.length && !Object.keys(this.notes).length) return;
      if (!await readingConfirm(warnings.length, leer.length)) return;
      leer.forEach(([id, prev]) => S.upsertReading(id, this.date, prev.value, this.notes[id]));
      entries.forEach(([id, v]) => S.upsertReading(id, this.date, parseNum(v), this.notes[id]));
      Object.entries(this.notes).forEach(([id, n]) => { const r = S.data.readings.find((x) => x.meterId === id && x.date === this.date); if (r && this.draft[id] === undefined) r.note = n.trim(); });
      this.draft = {};
      this.notes = {};
      S.save();
      const nAll = entries.length + leer.length;
      toast(`${nAll} ${nAll === 1 ? 'Zählerstand' : 'Zählerstände'} gespeichert${leer.length ? ` (${leer.length} unverändert)` : ''}`);
      this.renderList();
    },
  };

  const Verbrauch = {
    type: 'strom', mode: 'last2', from: null, to: null,

    // mode 'last2': je Zähler die letzten beiden Ablesungen; mode 'range': gewählter Zeitraum
    compute() {
      const rows = S.data.meters.filter((m) => m.type === this.type).map((m) => {
        const p = S.parcel(m.parcelId);
        let a, b;
        if (this.mode === 'last2') {
          const rs = S.readingsOf(m.id);
          b = rs[rs.length - 1] || null;
          a = rs[rs.length - 2] || null;
        } else {
          a = this.from ? S.readingBefore(m.id, this.from, true) : null;
          b = this.to ? S.readingBefore(m.id, this.to, true) : null;
        }
        const valid = a && b && a.id !== b.id && b.date > a.date;
        return { m, p, a, b: valid || this.mode === 'last2' ? b : null, diff: valid ? b.value - a.value : null };
      });
      const order = S.sortMeters(rows.map((r) => r.m));
      rows.sort((x, y) => order.indexOf(x.m) - order.indexOf(y.m));
      return rows;
    },

    place(m) { return S.meterPlace(m) || (m.type === 'strom' ? 'ohne Kasten' : ''); },

    render(root) {
      const dates = S.readingDates(this.type);
      if (!dates.includes(this.to)) this.to = dates[dates.length - 1] || null;
      if (!dates.includes(this.from) || this.from >= this.to) this.from = dates.filter((d) => d < this.to).pop() || null;
      const rows = this.compute();
      const ok = rows.filter((r) => r.diff !== null);
      const total = ok.reduce((s, r) => s + r.diff, 0);
      const parcelTotal = ok.filter((r) => r.p).reduce((s, r) => s + r.diff, 0);
      const missing = rows.length - ok.length;
      const u = unit(this.type);
      const reading = (r) => (r ? `${fmtNum(r.value)} <span class="muted small">(${fmtDate(r.date)})</span>` : '<span class="warn">fehlt</span>');

      root.innerHTML = `
        <div class="page">
          <div class="page-head"><h1>Zähler</h1></div>
          ${infraTabs('verbrauch')}
          <div class="controls">
            <div class="segmented" role="group" aria-label="Zählerart">
              <button type="button" data-type="strom" class="${this.type === 'strom' ? 'is-active' : ''}">Strom</button>
              <button type="button" data-type="gas" class="${this.type === 'gas' ? 'is-active' : ''}">Gas</button>
            </div>
            <label class="field"><span>Vergleich</span><select id="v-mode">
              <option value="last2"${this.mode === 'last2' ? ' selected' : ''}>Letzte zwei Ablesungen je Zähler</option>
              <option value="range"${this.mode === 'range' ? ' selected' : ''}>Zeitraum wählen</option>
            </select></label>
            ${this.mode === 'range' ? `
            <label class="field"><span>Von Ablesung</span><select id="v-from">${dates.map((d) => `<option value="${d}"${d === this.from ? ' selected' : ''}>${fmtDate(d)}</option>`).join('')}</select></label>
            <label class="field"><span>Bis Ablesung</span><select id="v-to">${dates.map((d) => `<option value="${d}"${d === this.to ? ' selected' : ''}>${fmtDate(d)}</option>`).join('')}</select></label>` : ''}
            <button class="btn" id="v-csv" ${rows.length ? '' : 'disabled'}>${ICON.download} CSV-Liste</button>
          </div>
          ${dates.length < 2 ? '<p class="notice">Für eine Verbrauchsberechnung werden mindestens zwei Ablesungen benötigt.</p>' : ''}
          <div class="summary">
            <div class="stat"><div class="v">${fmtNum(total)} ${u}</div><div class="l">Gesamtverbrauch</div></div>
            <div class="stat"><div class="v">${fmtNum(parcelTotal)} ${u}</div><div class="l">davon Parzellen</div></div>
            <div class="stat"><div class="v">${fmtNum(total - parcelTotal)} ${u}</div><div class="l">davon Betrieb</div></div>
            <div class="stat"><div class="v" style="${missing ? 'color:var(--gefahr)' : ''}">${missing}</div><div class="l">Zähler ohne vollständige Werte</div></div>
          </div>
          <div class="table-wrap">
            <table class="table-cards">
              <thead><tr><th>Parzelle</th><th>Name</th><th>Zähler-Nr.</th><th>Zählerschrank</th><th class="num">Letzter Stand</th><th class="num">Aktueller Stand</th><th class="num">Differenz</th></tr></thead>
              <tbody>
                ${rows.map((r) => `<tr>
                  <td data-label="Parzelle">${r.p ? `<a href="#/parzelle/${r.p.id}"><strong>${h(r.p.nr)}</strong></a>` : '<span class="badge badge-service">Betrieb</span>'}</td>
                  <td data-label="Name">${r.p ? h(tenantName(r.p)) : h(S.purposeText(r.m))}</td>
                  <td data-label="Zähler-Nr." class="mono">${h(S.meterCode(r.m))}</td>
                  <td data-label="Zählerschrank">${h(this.place(r.m))}</td>
                  <td data-label="Letzter Stand" class="num">${reading(r.a)}</td>
                  <td data-label="Aktueller Stand" class="num">${reading(r.b)}</td>
                  <td data-label="Differenz" class="num"><strong${r.diff < 0 ? ' class="warn"' : ''}>${r.diff === null ? '–' : `${fmtNum(r.diff)} ${u}`}</strong></td>
                </tr>`).join('')}
              </tbody>
              <tfoot><tr><td colspan="6" data-label="Summe">Summe</td><td class="num" data-label="Gesamt">${fmtNum(total)} ${u}</td></tr></tfoot>
            </table>
          </div>
        </div>`;

      $$('[data-type]', root).forEach((b) => b.onclick = () => { this.type = b.dataset.type; this.from = this.to = null; this.render(root); });
      $('#v-mode', root).onchange = (e) => { this.mode = e.target.value; this.render(root); };
      const fromSel = $('#v-from', root), toSel = $('#v-to', root);
      if (fromSel) fromSel.onchange = () => { this.from = fromSel.value; this.render(root); };
      if (toSel) toSel.onchange = () => { this.to = toSel.value; this.render(root); };
      $('#v-csv', root).onclick = () => {
        const data = [['Parzelle', 'Name', 'Zählernummer', 'Zählerschrank', 'Letzter Zählerstand', 'Datum letzter Stand',
          'Aktueller Zählerstand', 'Datum aktueller Stand', `Differenz (${u})`]];
        rows.forEach((r) => data.push([
          r.p ? r.p.nr : S.isFreeMeter(r.m) ? 'frei' : 'Betrieb', r.p ? r.p.tenant.name : S.purposeText(r.m), r.m.number, this.place(r.m),
          r.a ? r.a.value : '', r.a ? fmtDate(r.a.date) : '', r.b ? r.b.value : '', r.b ? fmtDate(r.b.date) : '', r.diff ?? '',
        ]));
        const suffix = this.mode === 'last2' ? today() : `${this.from}_${this.to}`;
        download(`zaehlerstaende-${this.type}-${suffix}.csv`, csv(data), 'text/csv;charset=utf-8');
      };
    },
  };

  /* Ø Monatsverbrauch je Zähler aus den letzten beiden Ablesungen (null = zu wenig Daten) */
  function monthlyAverage(m) {
    const rs = S.readingsOf(m.id);
    if (rs.length < 2) return null;
    const a = rs[rs.length - 2], b = rs[rs.length - 1];
    const days = (new Date(b.date) - new Date(a.date)) / 86400000;
    if (days < 28) return null;
    return Math.max(0, (b.value - a.value) / days * 30.44);
  }

  const infraTabs = (active) => `<div class="tabs">
    <a href="#/technik"${active === 'technik' ? ' class="is-active"' : ''}>Strom</a>
    <a href="#/technik/gas"${active === 'gas' ? ' class="is-active"' : ''}>Gas</a>
    <a href="#/technik/wasser"${active === 'wasser' ? ' class="is-active"' : ''}>Wasser</a>
    <a href="#/ablesung"${active === 'ablesung' ? ' class="is-active"' : ''}>Ablesen</a>
    <a href="#/verbrauch"${active === 'verbrauch' ? ' class="is-active"' : ''}>Verbrauch</a>
    <a href="#/auslastung"${active === 'auslastung' ? ' class="is-active"' : ''}>Auslastung</a></div>`;

  const Auslastung = {
    sort: 'value',

    render(root) {
      const strom = S.data.meters.filter((m) => m.type === 'strom');
      const avg = new Map(strom.map((m) => [m.id, monthlyAverage(m)]));
      const boxes = S.boxesSorted().map((b) => {
        const ms = S.metersInBox(b.id).filter((m) => m.type === 'strom');
        const vals = ms.map((m) => avg.get(m.id));
        const known = vals.filter((v) => v !== null);
        const total = known.reduce((s, v) => s + v, 0);
        const limit = b.limitKwh === '' ? null : Number(b.limitKwh);
        const ratio = limit ? total / limit : null;
        const state = ratio === null ? '' : ratio > 1 ? 'over' : ratio > 0.8 ? 'near' : 'ok';
        return { b, ms, total, missing: vals.length - known.length, limit, ratio, state };
      });
      const maxBox = Math.max(1, ...boxes.map((x) => Math.max(x.total, x.limit || 0)));
      const parcels = strom.filter((m) => S.parcel(m.parcelId)).map((m) => ({ m, p: S.parcel(m.parcelId), v: avg.get(m.id) }));
      // je Parzelle zusammenfassen (mehrere Zähler möglich)
      const perParcel = new Map();
      parcels.forEach(({ m, p, v }) => {
        const e = perParcel.get(p.id) || { p, v: null, places: [] };
        if (v !== null) e.v = (e.v || 0) + v;
        e.places.push(S.meterPlace(m) || 'ohne Kasten');
        perParcel.set(p.id, e);
      });
      let rows = [...perParcel.values()];
      rows.sort(this.sort === 'nr' ? (x, y) => S.compareNr(x.p.nr, y.p.nr) : (x, y) => (y.v ?? -1) - (x.v ?? -1));
      const maxParcel = Math.max(1, ...rows.map((r) => r.v || 0));
      const over = boxes.filter((x) => x.state === 'over').length;
      const near = boxes.filter((x) => x.state === 'near').length;
      const kw = (v) => (v / 730).toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
      const stateBadge = (x) => x.state === 'over' ? '<span class="state state-over"><span class="warn-ico">!</span> über Warnschwelle</span>'
        : x.state === 'near' ? '<span class="state state-near">▲ über 80 %</span>'
        : x.state === 'ok' ? '<span class="state state-ok">✓ im Rahmen</span>' : '';

      root.innerHTML = `
        <div class="page">
          <div class="page-head"><h1>Zähler</h1></div>
          ${infraTabs('auslastung')}
          <p class="small muted" style="margin-top:-4px">Ø Stromverbrauch pro Monat, berechnet aus den letzten beiden Ablesungen je Zähler. „Ø kW“ ist die daraus abgeleitete mittlere Dauerlast – kurze Spitzen sind höher.</p>
          <div class="summary">
            <div class="stat"><div class="v">${fmtNum(Math.round(boxes.reduce((s, x) => s + x.total, 0)))} kWh</div><div class="l">Ø pro Monat, alle Kästen</div></div>
            <div class="stat"><div class="v" style="${over ? 'color:var(--gefahr)' : ''}">${over}</div><div class="l">Kästen über Warnschwelle</div></div>
            <div class="stat"><div class="v">${near}</div><div class="l">Kästen über 80 %</div></div>
          </div>

          <h2 style="margin:18px 0 10px">Pro Stromkasten</h2>
          <div class="bars">
            ${boxes.map((x) => `
              <a class="bar-row${x.state ? ' is-' + x.state : ''}" href="#/kasten/${x.b.id}" title="Kasten ${h(x.b.nr)}: ${fmtNum(Math.round(x.total))} kWh/Monat${x.limit ? ` von ${fmtNum(x.limit)} kWh Warnschwelle` : ''}">
                <span class="bar-label"><span class="pin pin-box" style="transform:none">${ICON.strom}<span>${h(x.b.nr)}</span></span>
                  <span><strong>Kasten ${h(x.b.nr)}</strong><span class="muted small"> · ${x.ms.length} Zähler${x.missing ? `, ${x.missing} ohne Werte` : ''}</span></span></span>
                <span class="bar-track">
                  <span class="bar-fill" style="width:${(x.total / maxBox) * 100}%"></span>
                  ${x.limit ? `<span class="bar-limit" style="left:${(x.limit / maxBox) * 100}%" title="Warnschwelle ${fmtNum(x.limit)} kWh"></span>` : ''}
                </span>
                <span class="bar-value"><strong>${fmtNum(Math.round(x.total))}</strong> kWh <span class="muted small">· Ø ${kw(x.total)} kW</span></span>
                <span class="bar-state">${stateBadge(x) || '<span class="muted small">keine Schwelle</span>'}</span>
              </a>`).join('') || '<p class="muted">Noch keine Stromkästen.</p>'}
          </div>

          <div class="page-head" style="margin:26px 0 10px">
            <h2 style="flex:1">Pro Parzelle</h2>
            <div class="segmented" role="group" aria-label="Sortierung">
              <button type="button" data-sort="value" class="${this.sort === 'value' ? 'is-active' : ''}">Höchster zuerst</button>
              <button type="button" data-sort="nr" class="${this.sort === 'nr' ? 'is-active' : ''}">Nach Nummer</button>
            </div>
          </div>
          <div class="bars">
            ${rows.map((r) => `
              <a class="bar-row" href="#/parzelle/${r.p.id}" title="Parzelle ${h(r.p.nr)}: ${r.v === null ? 'zu wenig Ablesungen' : fmtNum(Math.round(r.v)) + ' kWh/Monat'}">
                <span class="bar-label">${nrBadge(r.p, 'nr-sm')}<span><strong>${h(tenantName(r.p))}</strong><span class="muted small"> · ${h(r.places.join(', '))}</span></span></span>
                <span class="bar-track"><span class="bar-fill" style="width:${((r.v || 0) / maxParcel) * 100}%"></span></span>
                <span class="bar-value">${r.v === null ? '<span class="muted small">zu wenig Ablesungen</span>' : `<strong>${fmtNum(Math.round(r.v))}</strong> kWh <span class="muted small">· Ø ${kw(r.v)} kW</span>`}</span>
              </a>`).join('') || '<p class="muted">Noch keine Zähler.</p>'}
          </div>
        </div>`;
      $$('[data-sort]', root).forEach((b) => b.onclick = () => { this.sort = b.dataset.sort; this.render(root); });
    },
  };

  /* ======================================================================
     DATEN
     ====================================================================== */

  const Daten = {
    // Weicht der Bestand vom aktuellen Lageplan ab? (z. B. nach Plan-Update)
    // Abgleich mit dem Lageplan (über die Lage der Parzellen) → Hinweis + Knopf
    planDiff() {
      const sync = S.planSync();
      this._sync = sync;
      if (!sync.changes.length && !sync.added.length && !sync.shapes.length) return '';
      const list = (a) => a.slice(0, 12).join(', ') + (a.length > 12 ? ' …' : '');
      const ch = [...sync.changes].sort((x, y) => S.compareNr(x.to, y.to));
      return `<section class="card plan-sync">
        <h2>${sync.changes.length || sync.added.length ? 'Neue Parzellennummern aus dem Lageplan' : 'Neue Parzellen-Umrisse aus dem Lageplan'}</h2>
        <p style="margin-top:0">${sync.shapes.length ? `<strong>${sync.shapes.length} Parzellen</strong> bekommen einen neuen Umriss (etwas größer, kleinere Lücken zu den Nachbarn). ` : ''}${sync.changes.length ? `<strong>${sync.changes.length} Parzellen</strong> bekommen eine neue Nummer.` : ''}
          ${sync.added.length ? `<strong>${sync.added.length}</strong> neue Parzelle${sync.added.length === 1 ? '' : 'n'} kommen dazu (${h(list(sync.added.map((x) => x.nr)))}).` : ''}
          Mieter, Zähler, Zählerstände, To-Dos und die eingetragene Größe in m² bleiben dabei vollständig erhalten.</p>
        ${ch.length ? `<details><summary>Änderungen anzeigen (alt → neu)</summary>
          <div class="sync-list">${ch.map((c) => `<span>${h(c.from)} → <strong>${h(c.to)}</strong></span>`).join('')}</div></details>` : ''}
        ${sync.unmatched.length ? `<p class="small warn">Nicht im Lageplan gefunden (bleiben unverändert, z. B. selbst gezeichnet): ${h(list(sync.unmatched.map((u) => u.nr)))}</p>` : ''}
        <div class="card-actions"><button class="btn" id="d-sync">${sync.changes.length || sync.added.length ? 'Neue Nummern übernehmen' : 'Neue Umrisse übernehmen'}</button></div>
      </section>`;
    },

    // Einmalige Umbenennung (Schächte 2-xx → W-xx, Stromkästen 1-xx → S-xx) mit Vorschau
    renameCard() {
      const plan = S.renamePlan();
      this._rename = plan;
      if (!plan.length) return '';
      const row = (r) => `<span${r.conflict ? ' class="warn" title="Name schon vergeben – wird ausgelassen"' : ''}>${r.type === 'schacht' ? 'Wasserschacht' : r.type === 'tank' ? 'Gastank' : 'Stromkasten'} ${h(r.from)} → <strong>${h(r.to)}</strong>${r.conflict ? ' (schon vergeben)' : ''}</span>`;
      const ws = plan.filter((r) => r.type === 'schacht'), bs = plan.filter((r) => r.type === 'box'), ts = plan.filter((r) => r.type === 'tank');
      const parts = [ws.length ? `<strong>${ws.length} Wasserschächte</strong> von „2-…“ auf „W-…“ (Nummer jeweils eins höher)` : '',
        bs.length ? `<strong>${bs.length} Stromkästen</strong> von „1-…“ auf „S-…“` : '',
        ts.length ? `<strong>${ts.length} Gastanks</strong> auf „G-01“, „G-02“ usw.` : ''].filter(Boolean);
      return `<section class="card plan-sync">
        <h2>Neue Namen für Wasserschächte, Stromkästen und Gastanks</h2>
        <p style="margin-top:0">${(parts.length > 1 ? `${parts.slice(0, -1).join(', ')} und ${parts[parts.length - 1]}` : parts[0]).replace(/\.?$/, '.')}
          Zähler, Zählerstände, Hähne, Fotos und To-Dos bleiben erhalten – nur der Name ändert sich.</p>
        <details><summary>Änderungen anzeigen (alt → neu)</summary><div class="sync-list">${plan.map(row).join('')}</div></details>
        <div class="card-actions"><button class="btn" id="d-rename">Jetzt umbenennen</button></div>
      </section>`;
    },

    render(root) {
      const d = S.data;
      root.innerHTML = `
        <div class="page">
          <div class="page-head"><h1>Einstellungen</h1></div>
          <div class="summary">
            <div class="stat"><div class="v">${d.parcels.length}</div><div class="l">Parzellen</div></div>
            <div class="stat"><div class="v">${d.boxes.length}</div><div class="l">Stromkästen</div></div>
            <div class="stat"><div class="v">${d.tanks.length}</div><div class="l">Gastanks</div></div>
            <div class="stat"><div class="v">${d.meters.length}</div><div class="l">Zähler</div></div>
            <div class="stat"><div class="v">${d.readings.length}</div><div class="l">Ablesungen</div></div>
          </div>
          ${this.planDiff()}
          ${this.renameCard()}
          ${d.demo && S.mode === 'local' ? '<p class="notice"><strong>Demo-Daten:</strong> Alle Namen, Nummern und Zählerstände sind erfunden und dienen nur zum Ausprobieren.</p>' : ''}
          <div class="cards cards-2">
            <section class="card">
              <h2>Sicherung</h2>
              <div class="card-actions" style="margin-top:0">
                <button class="btn" id="d-export">${ICON.download} Sicherung exportieren</button>
                <label class="btn btn-ghost" style="cursor:pointer">${ICON.upload} Sicherung importieren<input type="file" id="d-import" accept="application/json,.json" hidden></label>
              </div>
              <p class="small muted">Kompletter Stand als Datei (für den Notfall). Beim Import wird der aktuelle Stand ersetzt.</p>
            </section>
            <section class="card">
              <h2>Export (Excel)</h2>
              <div class="card-actions" style="margin-top:0">
                <button class="btn" id="d-readings">${ICON.download} Zählerstände</button>
                <button class="btn btn-ghost" id="d-csv">${ICON.download} Parzellenliste</button>
              </div>
              <p class="small muted">Zählerstände: Parzelle, Mieter, Zählernummer, die letzten beiden Stände mit Ablesedatum und die Differenz.</p>
            </section>
          </div>
          <div class="cards cards-account">
            ${S.mode === 'cloud' ? `
            <section class="card">
              <h2>Konto</h2>
              <dl class="facts facts-wide">
                <dt>Angemeldet als</dt><dd>${h(Cloud.user && Cloud.user.email)}</dd>
                <dt>Speicherort</dt><dd>Zentrale Datenbank</dd>
                <dt>Stand geladen</dt><dd>${new Date(S.lastFetch).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr</dd>
              </dl>
              <div class="card-actions">
                <button class="btn btn-ghost" id="d-refresh">Neu laden</button>
                <button class="btn btn-dark" id="d-logout">Abmelden</button>
              </div>
            </section>` : `
            <section class="card">
              <h2>Lokaler Testmodus</h2>
              <p class="small">Es ist noch keine Datenbank verbunden. Die Daten liegen <strong>nur in diesem Browser auf diesem Gerät</strong> – ideal zum Ausprobieren.</p>
              <p class="small muted">Sobald in <code>js/config.js</code> die Supabase-Zugangsdaten eingetragen sind, erscheint eine Anmeldung und alle Geräte arbeiten mit demselben Datenbestand (siehe SETUP.md).</p>
            </section>`}
            ${window.Waechter ? `<section class="card">
              <h2>Stromwächter (SMS)</h2>
              <p class="small" style="margin-top:0">Warnt per SMS, wenn die Temperatur im Bad unter 6 °C fällt. Stromausfall (Bridge nicht erreichbar) zeigt die App nur an, ohne SMS. Technik-Hinweise (Batterie, Hue-/Tuya-Zugang) gehen nur an <code>SMS_ADMIN</code>.</p>
              <div class="card-actions" style="margin-top:0"><button class="btn btn-ghost" data-wd="test">Test-SMS senden</button></div>
              <p class="small muted">Geht an alle Nummern, die in Supabase unter Edge Functions → Secrets bei <code>SMS_EMPFAENGER</code> eingetragen sind.</p>
            </section>` : ''}
            ${window.MsTodo ? MsTodo.cardHtml() : ''}
            <section class="card">
              <h2>Zurücksetzen</h2>
              <div class="card-actions" style="margin-top:0">
                <button class="btn btn-ghost" id="d-demo">Demo-Daten laden</button>
                <button class="btn btn-danger" id="d-clear">Alles leeren</button>
              </div>
              <p class="small muted">${S.mode === 'cloud' ? '<strong>Achtung:</strong> überschreibt die zentrale Datenbank für alle Benutzer' : 'Überschreibt den aktuellen Stand'} – vorher eine Sicherung exportieren!</p>
            </section>
          </div>
        </div>`;

      if (window.Waechter) Waechter.bind(root, {}, toast);
      if (window.MsTodo) MsTodo.bind(root, toast, () => this.render(root));
      const rn = $('#d-rename', root);
      if (rn) rn.onclick = async () => {
        if (blockIfMissing()) return;
        const plan = this._rename.filter((r) => !r.conflict);
        if (!await Ask.confirm(`${plan.length} Namen jetzt ändern?\n\n${plan.slice(0, 15).map((r) => `${r.from} → ${r.to}`).join('\n')}${plan.length > 15 ? '\n…' : ''}`)) return;
        S.applyRename(this._rename);
        toast(`${plan.length} Namen geändert`);
        this.render(root);
      };
      $('#d-export', root).onclick = () => download(`platzverwaltung-sicherung-${today()}.json`, JSON.stringify(S.data, null, 2), 'application/json');
      $('#d-import', root).onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async () => {
          try {
            const obj = JSON.parse(reader.result);
            if (!await reallyOverwrite(`Sicherung mit ${obj.parcels?.length ?? 0} Parzellen importieren und den aktuellen Stand ersetzen`)) return;
            S.importJSON(obj); toast('Sicherung importiert'); this.render(root);
          } catch (err) { alert('Import fehlgeschlagen: ' + err.message); }
        };
        reader.readAsText(file);
      };
      $('#d-readings', root).onclick = () => {
        const rows = [['Parzelle', 'Mieter', 'Art', 'Zählernummer', 'Zählerort', 'Sicherung', 'Vorletzter Stand', 'Datum vorletzter Stand', 'Letzter Stand', 'Datum letzter Stand', 'Differenz', 'Einheit']];
        S.sortMeters([...S.data.meters]).forEach((m) => {
          const p = S.parcel(m.parcelId);
          const rs = S.readingsOf(m.id);
          const a = rs[rs.length - 2], b = rs[rs.length - 1];
          rows.push([p ? p.nr : S.isFreeMeter(m) ? 'frei' : 'Betrieb', p ? p.tenant.name : S.purposeText(m), m.type === 'strom' ? 'Strom' : 'Gas',
            m.number, S.meterPlace(m), S.fusesText(m), a ? a.value : '', a ? fmtDate(a.date) : '', b ? b.value : '', b ? fmtDate(b.date) : '',
            a && b ? b.value - a.value : '', unit(m.type)]);
        });
        download(`zaehlerstaende-${today()}.csv`, csv(rows), 'text/csv;charset=utf-8');
      };
      $('#d-csv', root).onclick = () => {
        const rows = [['Parzelle', 'Status', 'Objektart', 'Mieter', 'Telefon', 'E-Mail', 'Anschrift', 'Größe (m²)', 'Pacht/Miete mtl. (€)',
          'Winterwasser', 'Bewohner', 'Hunde', 'Mietbeginn', 'Frei ab', 'Heizung', 'Gas', 'Gastank', 'Stromzähler', 'Zählerort', 'Sicherungen', 'Gaszähler', 'Notizen']];
        S.parcelsSorted().forEach((p) => {
          const ms = S.metersOf(p.id);
          const st = ms.filter((m) => m.type === 'strom');
          const gs = ms.filter((m) => m.type === 'gas');
          rows.push([p.nr, statusOf(p).label, objectOf(p).label, p.tenant.name, p.tenant.phone, p.tenant.email, p.tenant.address, p.size, p.rent,
            p.winterWater ? 'ja' : 'nein', p.residents || 0, p.dogs || 0, p.leaseStart ? fmtDate(p.leaseStart) : '', p.freeFrom ? fmtDate(p.freeFrom) : '', S.HEATING[p.heating] || '', S.GAS[p.gas] || '', S.tank(p.gasTankId)?.nr ?? '',
            st.map((m) => m.number).join(', '), st.map((m) => S.meterPlace(m)).join(', '), st.map((m) => S.fusesText(m)).filter(Boolean).join('; '),
            gs.map((m) => m.number).join(', '), p.notes]);
        });
        download(`parzellen-${today()}.csv`, csv(rows), 'text/csv;charset=utf-8');
      };
      // In der Datenbank nur nach ausdrücklicher Bestätigung überschreiben
      const reallyOverwrite = async (what) => S.mode !== 'cloud'
        ? await Ask.confirm(`${what}?`)
        : ((await Ask.prompt(`${what}?\n\nDas betrifft die zentrale Datenbank für alle Benutzer. Zum Bestätigen LÖSCHEN eingeben:`)) || '').trim().toUpperCase() === 'LÖSCHEN';
      $('#d-demo', root).onclick = async () => { if (await reallyOverwrite('Aktuellen Stand durch Demo-Daten ersetzen')) { S.reset(); toast('Demo-Daten geladen'); this.render(root); } };
      const syncBtn = $('#d-sync', root);
      if (syncBtn) syncBtn.onclick = async () => {
        const sync = this._sync;
        const what = [sync.changes.length ? `${sync.changes.length} Parzellen neu nummerieren` : '', sync.added.length ? `${sync.added.length} neue ergänzen` : '',
          sync.shapes.length ? `${sync.shapes.length} Umrisse aktualisieren` : ''].filter(Boolean).join(', ');
        if (!await Ask.confirm(`${what}?\n\nAlle Einträge (Mieter, Zähler, Zählerstände, To-Dos) bleiben erhalten.`)) return;
        S.applyPlanSync(sync);
        if (window.MapView && MapView.render) MapView.render();
        toast('Aus dem Lageplan übernommen');
        this.render(root);
      };
      const refresh = $('#d-refresh', root);
      if (refresh) refresh.onclick = async () => {
        if (S.hasPending) { toast('Bitte warten, bis alles gespeichert ist'); return; }
        try { await S.refresh(); MapView.render(); toast('Neuester Stand geladen'); this.render(root); } catch (e) { alert('Laden fehlgeschlagen: ' + e.message); }
      };
      const logout = $('#d-logout', root);
      if (logout) logout.onclick = async () => {
        if (S.hasPending && !await Ask.confirm('Es werden noch Änderungen gespeichert. Trotzdem abmelden?')) return;
        await Cloud.signOut();
        location.reload();
      };
      $('#d-clear', root).onclick = async () => {
        if (!await reallyOverwrite('Wirklich ALLE Daten löschen und mit einem leeren Bestand starten')) return;
        S.clearAll(); toast('Leerer Bestand angelegt'); this.render(root);
      };
    },
  };

  /* ======================================================================
     ROUTER
     ====================================================================== */

  /* ======================================================================
     TO-DOS
     ====================================================================== */

  const todoStatus = (t) => S.TODO_STATUS[t.status] || S.TODO_STATUS.offen;
  const fmtDateTime = (v) => {
    if (!v) return '–';
    const [d, tm] = v.split('T');
    return tm && tm !== '00:00' ? `${fmtDate(d)}, ${tm.slice(0, 5)} Uhr` : fmtDate(d);
  };
  // Datenbank-Update 5 noch nicht ausgeführt?
  const todosMissing = () => S.mode === 'cloud' && window.Cloud && (Cloud.missing.has('todos') || Cloud.missing.has('places'));
  const missingNotice = () => (todosMissing()
    ? `<p class="notice"><strong>Datenbank-Update nötig:</strong> Damit To-Dos und Orte gespeichert werden, bitte einmal
       <code>supabase/update-5.sql</code> im Supabase „SQL Editor“ ausführen und die App neu laden.</p>` : '');
  function blockIfMissing() {
    if (!todosMissing()) return false;
    alert('Die Datenbank kennt To-Dos und Orte noch nicht.\n\nBitte im Supabase „SQL Editor“ einmal das Skript supabase/update-5.sql ausführen und die App danach neu laden.');
    return true;
  }

  // offene zuerst (nach Deadline, ohne Deadline zuletzt), erledigte zuletzt (neueste oben)
  function todoSort(a, b) {
    const da = a.status === 'erledigt', db = b.status === 'erledigt';
    if (da !== db) return da ? 1 : -1;
    if (da) return (b.doneAt || '').localeCompare(a.doneAt || '');
    const ka = a.deadline || '9999-99-99', kb = b.deadline || '9999-99-99';
    if (ka !== kb) return ka < kb ? -1 : 1;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  }

  // Rücksprung-Ziel (z. B. Karte mit offenem Infofenster)
  const backParam = (hash) => `zurueck=${encodeURIComponent(hash || location.hash || '#/todos')}`;
  const safeBack = (v) => (v && /^#\/[\w\-/.?=&%:]*$/.test(v) ? v : '#/todos');

  function deadlineHtml(t) {
    if (!t.deadline) return '';
    if (S.isOverdue(t, today())) return `<span class="state state-over">überfällig seit ${fmtDate(t.deadline)}</span>`;
    if (t.status !== 'erledigt' && t.deadline <= addDays(today(), 3)) return `<span class="state state-near">fällig ${fmtDate(t.deadline)}</span>`;
    return `<span>fällig ${fmtDate(t.deadline)}</span>`;
  }
  function addDays(iso, n) {
    const d = new Date(iso + 'T12:00:00');
    d.setDate(d.getDate() + n);
    return d.toISOString().slice(0, 10);
  }

  // kompakte Liste für Infofenster / Karteikarte
  function todoSection(type, id, noAdd) {
    const list = S.todosOf(type, id).sort(todoSort);
    const done = S.todosOf(type, id, true).length - list.length;
    const back = backParam();
    return `
      <div class="section-title">To-Dos${list.length ? ` · ${list.length} offen` : ''}</div>
      ${list.length ? `<ul class="todo-mini">${list.map((t) => `
        <li data-goto="#/todo/${t.id}?${back}" tabindex="0">
          <button type="button" class="todo-check" data-todo-done="${t.id}" style="--c:${todoStatus(t).color}" title="Als erledigt abhaken (Status: ${h(todoStatus(t).label)})" aria-label="${h(t.title)} als erledigt abhaken">${ICON.check}</button>
          <span class="t">${h(t.title)}</span>
          <span class="d">${t.deadline ? (S.isOverdue(t, today()) ? `<span class="warn">${fmtDate(t.deadline)}</span>` : fmtDate(t.deadline)) : ''}</span>
        </li>`).join('')}</ul>` : `<p class="muted small" style="margin:0 0 6px">Keine offenen To-Dos${done ? ` (${done} erledigt)` : ''}.</p>`}
      <div class="card-actions" style="margin-top:6px">
        ${noAdd ? '' : `<button type="button" class="btn btn-ghost btn-sm" data-goto="#/todo/neu?ziel=${type}:${id}&${back}">${ICON.plus} To-Do</button>`}
        ${list.length || done ? `<button type="button" class="btn btn-ghost btn-sm" data-goto="#/todos?ziel=${type}:${id}">Alle anzeigen</button>` : ''}
      </div>`;
  }

  // Abhaken direkt in den kurzen To-Do-Listen (Map-Fenster, Parzelle, Kasten …), ohne das To-Do zu öffnen
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-todo-done]');
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();   // nicht zusätzlich das To-Do öffnen
    const t = S.data.todos.find((x) => x.id === b.dataset.todoDone);
    if (!t || t.status === 'erledigt') return;
    t.status = 'erledigt';
    t.doneAt = today();
    const li = b.closest('li');
    if (li) li.classList.add('is-done');
    S.save();
    toast(`Erledigt: ${t.title || 'To-Do'}`);
  }, true);

  // Auswahlliste "Ort" für das To-Do-Formular
  function targetOptions(cur, noTermine) {
    const opt = (v, l) => `<option value="${h(v)}"${v === cur ? ' selected' : ''}>${h(l)}</option>`;
    const group = (label, items) => (items.length ? `<optgroup label="${h(label)}">${items.join('')}</optgroup>` : '');
    return opt('', 'Allgemein / anderer Ort')
      + group('Orte auf dem Platz', S.placesSorted().filter((o) => !S.isSchacht(o)).map((o) => opt(`place:${o.id}`, S.placeLabel(o))))
      + group('Parzellen', S.parcelsSorted().map((p) => opt(`parcel:${p.id}`, `Parzelle ${p.nr}${p.tenant.name ? ' – ' + p.tenant.name : ''}`)))
      + group('Stromkästen', S.boxesSorted().map((b) => opt(`box:${b.id}`, `Stromkasten ${b.nr}${b.location ? ' – ' + b.location : ''}`)))
      + group('Gastanks', S.tanksSorted().map((t) => opt(`tank:${t.id}`, `Gastank ${t.nr}`)))
      + group('Wasserschächte', S.schaechte().map((o) => opt(`place:${o.id}`, S.placeLabel(o))))
      + group('Reservierungen / VA', noTermine ? [] : S.data.termine.filter((k) => k.kind === 'reservierung' && (k.end >= today() || `termin:${k.id}` === cur))
        .sort((a, b) => a.start.localeCompare(b.start)).map((k) => opt(`termin:${k.id}`, S.todoTargetText({ targetType: 'termin', targetId: k.id }))));
  }
  const assignees = () => [...new Set(S.data.todos.map((t) => t.assignee.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));

  // Ziel des To-Dos als Link (Karte) oder Text
  function targetLink(t) {
    const txt = h(S.todoTargetText(t));
    const o = S.target(t);
    if (!o) return `<span>${ICON.pin}${txt}</span>`;
    const icon = t.targetType === 'place' ? S.PLACE_KINDS[o.kind].icon : t.targetType === 'box' ? ICON.strom : t.targetType === 'tank' ? ICON.gas : t.targetType === 'termin' ? ICON.calendar : ICON.map;
    const who = t.targetType === 'parcel' && o.tenant && o.tenant.name ? ` · ${h(o.tenant.name)}` : '';
    return `<span>${icon} ${txt}${who}</span>`;
  }

  // Updates des Zähler-Symbols im Menü
  function renderTodoBadge() {
    const el = $('#todo-badge');
    if (!el || !S.data) return;
    const open = S.data.todos.filter((t) => t.status !== 'erledigt');
    const over = open.filter((t) => S.isOverdue(t, today())).length;
    el.hidden = !open.length;
    el.textContent = open.length;
    el.classList.toggle('is-over', over > 0);
    el.title = `${open.length} offen${over ? `, ${over} überfällig` : ''}`;
  }

  const Todos = {
    status: 'offen', kind: 'alle', who: 'alle', q: '', ziel: '',

    render(root, params) {
      this.ziel = params.get('ziel') || '';
      const zielTodo = this.ziel ? { targetType: this.ziel.split(':')[0], targetId: this.ziel.split(':')[1] } : null;
      const who = assignees();
      if (this.who !== 'alle' && this.who !== '__none' && !who.includes(this.who)) this.who = 'alle';
      const open = S.data.todos.filter((t) => t.status !== 'erledigt');
      const weekEnd = addDays(today(), 7);
      root.innerHTML = `
        <div class="page">
          <div class="page-head">
            <h1>To-Dos</h1>
            <a class="btn" href="#/todo/neu${this.ziel ? `?ziel=${h(this.ziel)}` : ''}">${ICON.plus} To-Do</a>
          </div>
          ${missingNotice()}
          <div class="summary summary-4">
            <div class="stat"><div class="v">${open.length}</div><div class="l">offen</div></div>
            <div class="stat"><div class="v${open.some((t) => S.isOverdue(t, today())) ? ' warn' : ''}">${open.filter((t) => S.isOverdue(t, today())).length}</div><div class="l">überfällig</div></div>
            <div class="stat"><div class="v">${open.filter((t) => t.status === 'arbeit').length}</div><div class="l">in Arbeit</div></div>
            <div class="stat"><div class="v">${open.filter((t) => t.appointment && t.appointment.slice(0, 10) >= today() && t.appointment.slice(0, 10) <= weekEnd).length}</div><div class="l">Termine (7 Tage)</div></div>
          </div>
          ${zielTodo ? `<p class="notice">Gefiltert auf <strong>${h(S.todoTargetText(zielTodo))}</strong> · <a href="#/todos">alle To-Dos zeigen</a></p>` : ''}
          <div class="filters filters-todo">
            <div class="search">${ICON.search}<input type="search" id="t-q" placeholder="Titel, Beschreibung, Ort…" value="${h(this.q)}" aria-label="To-Dos durchsuchen"></div>
            <select id="t-kind" aria-label="Ort filtern">
              ${[['alle', 'Alle Orte'], ['parcel', 'Parzellen'], ['box', 'Stromkästen'], ['tank', 'Gastanks'], ['place', 'Orte / Gebäude'], ['airbnb', 'airbnb'], ['termin', 'Reservierungen / VA'], ['allgemein', 'Allgemein']]
                .map(([k, l]) => `<option value="${k}"${this.kind === k ? ' selected' : ''}>${l}</option>`).join('')}
            </select>
            <select id="t-who" aria-label="Zuständig filtern">
              <option value="alle">Alle Zuständigen</option>
              ${who.map((n) => `<option value="${h(n)}"${this.who === n ? ' selected' : ''}>${h(n)}</option>`).join('')}
              <option value="__none"${this.who === '__none' ? ' selected' : ''}>Niemand zugeordnet</option>
            </select>
          </div>
          <div class="chips" id="t-status" role="group" aria-label="Status filtern">
            ${[['offen', 'Alle offenen'], ...Object.entries(S.TODO_STATUS).filter(([k]) => k !== 'offen').map(([k, v]) => [k, v.short]), ['ohne', 'Ohne Status'], ['alle', 'Alle']]
              .map(([k, l]) => `<button type="button" class="chip${this.status === k ? ' is-active' : ''}" data-s="${k}">${S.TODO_STATUS[k] && k !== 'offen' ? `<span class="dot" style="background:${S.TODO_STATUS[k].color}"></span>` : ''}${h(l)}</button>`).join('')}
          </div>
          <div class="result-count" id="t-count"></div>
          <ul class="card-list" id="t-list"></ul>
        </div>`;
      $('#t-q', root).addEventListener('input', (e) => { this.q = e.target.value; this.renderList(); });
      $('#t-kind', root).addEventListener('change', (e) => { this.kind = e.target.value; this.renderList(); });
      $('#t-who', root).addEventListener('change', (e) => { this.who = e.target.value; this.renderList(); });
      $$('#t-status .chip', root).forEach((c) => c.addEventListener('click', () => {
        this.status = c.dataset.s;
        $$('#t-status .chip', root).forEach((x) => x.classList.toggle('is-active', x === c));
        this.renderList();
      }));
      this.renderList();
    },

    renderList() {
      const q = this.q.trim().toLowerCase();
      const [zt, zi] = this.ziel.split(':');
      const list = S.data.todos.filter((t) => {
        if (this.ziel && !(t.targetType === zt && t.targetId === zi)) return false;
        if (this.status === 'offen' && t.status === 'erledigt') return false;
        if (this.status === 'ohne' && t.status !== 'offen') return false;
        if (['planung', 'arbeit', 'erledigt'].includes(this.status) && t.status !== this.status) return false;
        if (this.kind === 'allgemein' && t.targetType) return false;
        if (this.kind === 'airbnb') { if (!(t.targetType === 'place' && S.isAirbnb(S.place(t.targetId)))) return false; }
        else if (this.kind === 'place') { if (t.targetType !== 'place' || S.isAirbnb(S.place(t.targetId))) return false; }
        else if (!['alle', 'allgemein'].includes(this.kind) && t.targetType !== this.kind) return false;
        if (this.who === '__none' && t.assignee.trim()) return false;
        if (!['alle', '__none'].includes(this.who) && t.assignee.trim() !== this.who) return false;
        if (!q) return true;
        return [t.title, t.description, t.assignee, S.todoTargetText(t)].join(' ').toLowerCase().includes(q);
      }).sort(todoSort);
      $('#t-count').textContent = `${list.length} To-Do${list.length === 1 ? '' : 's'}`;
      const back = backParam('#/todos');
      $('#t-list').innerHTML = list.length ? list.map((t) => {
        const st = todoStatus(t);
        return `<li class="todo-li"><a class="card-row todo-row${t.status === 'erledigt' ? ' is-done' : ''}" href="#/todo/${t.id}?${back}" style="--c:${st.color}">
          ${t.photos.length ? `<img class="todo-thumb" data-thumb="${t.id}" alt="" loading="lazy">` : ''}
          <div class="main">
            <div class="name">${h(t.title || '(ohne Titel)')}${window.MsTodo ? MsTodo.badgeHtml(t) : ''}</div>
            <div class="meta">
              ${targetLink(t)}
              ${t.status === 'erledigt' ? (t.doneAt ? `<span>erledigt am ${fmtDate(t.doneAt)}</span>` : '') : deadlineHtml(t)}
              ${t.appointment && t.status !== 'erledigt' ? `<span>${ICON.calendar}Termin ${fmtDateTime(t.appointment)}</span>` : ''}
              ${t.assignee ? `<span>${ICON.user}${h(t.assignee)}</span>` : ''}
              ${t.photos.length > 1 ? `<span>${ICON.camera}${t.photos.length}</span>` : ''}
            </div>
          </div>
          <div class="side"><span class="badge"><span class="dot" style="background:${st.color}"></span>${h(st.label)}</span><span class="muted small">erstellt ${fmtDate((t.createdAt || '').slice(0, 10))}</span></div>
        </a>
        <select class="todo-act" data-todo-act="${t.id}" aria-label="Status ändern oder löschen" title="Status ändern / löschen">
          ${Object.entries(S.TODO_STATUS).map(([k, v]) => `<option value="${k}"${t.status === k ? ' selected' : ''}>${h(v.label)}</option>`).join('')}
          <option disabled>──────────</option>
          <option value="__del">Aufgabe löschen</option>
        </select></li>`;
      }).join('') : `<li class="muted" style="padding:20px;text-align:center">${S.data.todos.length ? 'Keine passenden To-Dos.' : 'Noch keine To-Dos – oben rechts eines anlegen.'}</li>`;
      // Status direkt in der Liste ändern bzw. löschen
      $$('[data-todo-act]').forEach((sel) => sel.addEventListener('change', async () => {
        const t = S.todo(sel.dataset.todoAct);
        if (!t) return;
        if (sel.value === '__del') {
          if (!await Ask.confirm(`Aufgabe „${t.title || '(ohne Titel)'}“ wirklich löschen?`)) { sel.value = t.status; return; }
          Photos.remove(t.photos);
          S.deleteTodo(t.id); S.save(); toast('To-Do gelöscht');
        } else {
          t.status = sel.value;
          if (t.status === 'erledigt') t.doneAt = t.doneAt || today(); else t.doneAt = '';
          S.save(); toast(`Status: ${S.TODO_STATUS[t.status].label}`);
        }
        this.renderList();
        renderTodoBadge();
      }));
      // Vorschaubilder nachladen
      const withPhoto = list.filter((t) => t.photos.length);
      if (withPhoto.length) {
        Photos.urls(withPhoto.map((t) => t.photos[0]), true).then((urls) => {
          withPhoto.forEach((t) => { const img = $(`[data-thumb="${t.id}"]`); if (img && urls[t.photos[0].id]) img.src = urls[t.photos[0].id]; });
        }).catch((e) => console.warn('Vorschaubilder', e));
      }
    },
  };

  const TodoEdit = {
    render(root, id, params) {
      const isNew = !id;
      const orig = isNew ? null : S.todo(id);
      if (!isNew && !orig) { root.innerHTML = '<div class="page"><p>To-Do nicht gefunden.</p><a href="#/todos">Zur Liste</a></div>'; return; }
      const back = safeBack(params.get('zurueck'));
      const ziel = params.get('ziel') || '';
      const t = isNew
        ? { id: S.uid('d'), title: '', description: '', targetType: ziel.split(':')[0] || '', targetId: ziel.split(':')[1] || '', location: '',
            status: 'offen', deadline: '', appointment: '', assignee: '', photos: [], createdAt: '', doneAt: '' }
        : JSON.parse(JSON.stringify(orig));
      const added = [];     // neu hochgeladen (bei Abbruch wieder löschen)
      const removed = [];   // entfernt (beim Speichern endgültig löschen)
      const places = [...new Set(S.data.todos.map((x) => x.location).filter(Boolean))];

      root.innerHTML = `
        <div class="page">
          <a class="back" href="${h(back)}" data-cancel>${ICON.back} Zurück</a>
          <div class="page-head"><h1>${isNew ? 'Neues To-Do' : 'To-Do bearbeiten'}</h1></div>
          ${missingNotice()}
          <form id="todo-form" novalidate>
            <div class="cards">
              <section class="card">
                <h2>Was ist zu tun?</h2>
                <div class="form-grid">
                  ${fieldHtml({ name: 'title', label: 'Titel', value: t.title, required: true, full: true, placeholder: 'z. B. Dusche reparieren', autocomplete: 'off' })}
                  <label class="field full"><span>Ort</span><select name="target">${targetOptions(t.targetType ? `${t.targetType}:${t.targetId}` : '')}</select></label>
                  <label class="field full" id="loc-field"><span>Ort (frei)</span><input name="location" list="loc-list" value="${h(t.location)}" placeholder="z. B. Sanitärgebäude 2, Hauptweg …" autocomplete="off">
                    <datalist id="loc-list">${places.map((x) => `<option value="${h(x)}">`).join('')}</datalist></label>
                  <label class="field full"><span>Beschreibung</span><textarea name="description" rows="4" placeholder="Details, Material, Ansprechpartner …">${h(t.description)}</textarea></label>
                </div>
              </section>
              <section class="card">
                <h2>Stand &amp; Termine</h2>
                <div class="field full"><span>Status</span>
                  <div class="chips todo-status-pick" role="radiogroup" aria-label="Status">
                    ${Object.entries(S.TODO_STATUS).map(([k, v]) => `<button type="button" role="radio" aria-checked="${t.status === k}" class="chip${t.status === k ? ' is-active' : ''}" data-st="${k}"><span class="dot" style="background:${v.color}"></span>${h(v.label)}</button>`).join('')}
                  </div>
                </div>
                <div class="form-grid" style="margin-top:12px">
                  ${fieldHtml({ name: 'deadline', label: 'Erledigen bis (Deadline)', type: 'date', value: t.deadline })}
                  <label class="field"><span>Termin (optional)</span><input type="datetime-local" name="appointment" value="${h(t.appointment)}"></label>
                  <label class="field" id="cal-field"><span>Termin im Kalender anzeigen als</span><select name="calendar">
                    ${Object.entries(S.TERMIN_KINDS).map(([k, v]) => `<option value="${k}"${(t.calendar || 'termin') === k ? ' selected' : ''}>${h(v.label)}</option>`).join('')}</select></label>
                  <label class="field full"><span>Zuständig</span><input name="assignee" list="who-list" value="${h(t.assignee)}" placeholder="Name oder Firma" autocomplete="off">
                    <datalist id="who-list">${assignees().map((x) => `<option value="${h(x)}">`).join('')}</datalist></label>
                </div>
                <p class="muted small" style="margin:10px 0 0">${isNew ? 'Erstellt wird mit heutigem Datum.' : `Erstellt am ${fmtDate((t.createdAt || '').slice(0, 10))}${t.doneAt ? ` · erledigt am ${fmtDate(t.doneAt)}` : ''}`}</p>
              </section>
              <section class="card span-all">
                <h2>Fotos</h2>
                <div class="photo-grid" id="photo-grid"></div>
                <label class="btn btn-ghost btn-sm photo-add">${ICON.plus} Foto hinzufügen
                  <input type="file" accept="image/*" multiple hidden id="photo-input"></label>
              </section>
            </div>
            <div class="form-footer">
              ${isNew ? '' : `<button type="button" class="btn btn-danger" data-delete style="margin-right:auto" aria-label="To-Do löschen">${ICON.trash}<span class="btn-text">Löschen</span></button>`}
              <a class="btn btn-ghost" href="${h(back)}" data-cancel>Abbrechen</a>
              <button type="submit" class="btn">Speichern</button>
            </div>
          </form>
        </div>`;

      const form = $('#todo-form', root);
      const f = form.elements;
      let status = t.status;
      let saved = false;
      const syncLoc = () => { $('#loc-field', root).hidden = !!f.target.value; };
      // Kalender-Auswahl nur mit Termin; To-Dos an einer Reservierung erscheinen dort
      const syncCal = () => { $('#cal-field', root).hidden = !f.appointment.value; };
      f.appointment.addEventListener('input', syncCal); syncCal();
      f.target.addEventListener('change', () => { if (f.target.value.startsWith('termin:')) f.calendar.value = 'reservierung'; });
      f.target.addEventListener('change', syncLoc);
      syncLoc();
      $$('[data-st]', root).forEach((b) => b.addEventListener('click', () => {
        status = b.dataset.st;
        $$('[data-st]', root).forEach((x) => { x.classList.toggle('is-active', x === b); x.setAttribute('aria-checked', String(x === b)); });
      }));

      // Fotos
      const grid = $('#photo-grid', root);
      let uploading = 0;
      const renderPhotos = async () => {
        grid.innerHTML = t.photos.map((p) => `<div class="photo" data-id="${p.id}"><img alt="Foto"><button type="button" class="photo-del" aria-label="Foto entfernen">${ICON.close}</button></div>`).join('')
          + Array.from({ length: uploading }, () => '<div class="photo is-loading"><span>lädt …</span></div>').join('')
          + (t.photos.length || uploading ? '' : '<p class="muted small" style="margin:0">Noch keine Fotos. Auf dem Handy kann direkt die Kamera genutzt werden.</p>');
        $$('.photo-del', grid).forEach((b) => b.onclick = () => {
          const pid = b.closest('.photo').dataset.id;
          const p = t.photos.find((x) => x.id === pid);
          t.photos = t.photos.filter((x) => x.id !== pid);
          if (added.includes(p)) { added.splice(added.indexOf(p), 1); Photos.remove([p]); } else removed.push(p);
          renderPhotos();
        });
        $$('.photo img', grid).forEach((img) => img.onclick = () => showPhoto(t.photos, img.closest('.photo').dataset.id));
        try {
          const urls = await Photos.urls(t.photos, true);
          $$('.photo[data-id]', grid).forEach((el) => { const u = urls[el.dataset.id]; if (u) $('img', el).src = u; });
        } catch (e) { console.warn('Fotos laden', e); }
      };
      renderPhotos();
      $('#photo-input', root).addEventListener('change', async (e) => {
        const files = [...e.target.files];
        e.target.value = '';
        if (!files.length || blockIfMissing()) return;
        uploading += files.length;
        renderPhotos();
        for (const file of files) {
          try {
            const p = await Photos.add(t.id, file);
            t.photos.push(p);
            added.push(p);
          } catch (err) {
            console.error(err);
            alert(`Foto konnte nicht gespeichert werden:\n${err.message || err}`);
          }
          uploading--;
          renderPhotos();
        }
      });

      // Abbrechen: neu hochgeladene Fotos wieder entfernen
      const discard = () => {
        if (PageKeep.kept('#/todo/')) { window.addEventListener('hashchange', discard, { once: true }); return; }   // nur beiseitegelegt
        if (!saved && added.length) { Photos.remove(added.splice(0)); }
      };
      $$('[data-cancel]', root).forEach((a) => a.addEventListener('click', discard));
      window.addEventListener('hashchange', discard, { once: true });

      const del = $('[data-delete]', root);
      if (del) del.onclick = async () => {
        if (!await Ask.confirm(`To-Do „${orig.title}“ wirklich löschen?`)) return;
        saved = true;
        Photos.remove([...orig.photos, ...added]);
        S.deleteTodo(orig.id); S.save(); toast('To-Do gelöscht');
        location.hash = back.startsWith(`#/todo/${orig.id}`) ? '#/todos' : back;
      };

      form.onsubmit = (e) => {
        e.preventDefault();
        if (uploading) { toast('Bitte warten, Fotos werden noch hochgeladen …'); return; }
        const title = f.title.value.trim();
        if (!title) { toast('Bitte einen Titel angeben'); f.title.focus(); return; }
        if (blockIfMissing()) return;
        const [tt, ti] = f.target.value ? f.target.value.split(':') : ['', ''];
        Object.assign(t, {
          title, description: f.description.value.trim(),
          targetType: tt, targetId: ti, location: tt ? '' : f.location.value.trim(),
          status, deadline: f.deadline.value || '', appointment: f.appointment.value || '', assignee: f.assignee.value.trim(),
          calendar: f.appointment.value ? f.calendar.value : '',
        });
        if (status === 'erledigt') t.doneAt = t.doneAt || today(); else t.doneAt = '';
        saved = true;
        if (isNew) { t.createdAt = new Date().toISOString(); S.data.todos.push(t); } else Object.assign(orig, t);
        S.save();
        if (removed.length) Photos.remove(removed);
        toast(isNew ? 'To-Do angelegt' : 'Gespeichert');
        location.hash = back;
      };
      if (isNew && window.matchMedia('(min-width: 861px)').matches) f.title.focus();
    },
  };

  // Foto groß anzeigen (wischen/Pfeile für weitere)
  async function showPhoto(photos, id) {
    const dlg = $('#dialog');
    let i = Math.max(0, photos.findIndex((p) => p.id === id));
    dlg.innerHTML = `<div class="lightbox"><img alt="Foto"><div class="lightbox-bar">
      ${photos.length > 1 ? '<button type="button" class="btn btn-ghost btn-sm" data-prev>‹</button><span class="muted small" data-pos></span><button type="button" class="btn btn-ghost btn-sm" data-next>›</button>' : ''}
      <span class="grow"></span><button type="button" class="btn btn-sm" data-close>Schließen</button></div></div>`;
    dlg.classList.add('dialog-photo');
    dlg.addEventListener('close', () => dlg.classList.remove('dialog-photo'), { once: true });
    const img = $('img', dlg);
    let urls = {};
    const show = () => {
      img.src = urls[photos[i].id] || '';
      const pos = $('[data-pos]', dlg); if (pos) pos.textContent = `${i + 1} / ${photos.length}`;
    };
    $('[data-close]', dlg).onclick = () => dlg.close();
    const prev = $('[data-prev]', dlg), next = $('[data-next]', dlg);
    if (prev) prev.onclick = () => { i = (i + photos.length - 1) % photos.length; show(); };
    if (next) next.onclick = () => { i = (i + 1) % photos.length; show(); };
    dlg.showModal();
    try { urls = await Photos.urls(photos, false); show(); } catch (e) { toast('Foto konnte nicht geladen werden'); }
  }


  /* ======================================================================
     AIRBNB – Belegung aller Ferienunterkünfte
     ====================================================================== */

  // Vorschaubilder der Unterkunfts-Fotos (Cloud: zeitlich begrenzte Links)
  // Fotos der Unterkünfte: Links aus dem geschützten Speicher gelten nur 1 Stunde → rechtzeitig erneuern
  const photoUntil = {};
  async function loadPlacePhotos() {
    const now = Date.now();
    const need = S.data.places.filter((o) => o.photo && o.photo.path && (!Airbnb.photoUrls[o.id] || (photoUntil[o.id] || 0) < now));
    if (!need.length) return;
    try {
      const urls = await Photos.urls(need.map((o) => o.photo), true);
      need.forEach((o) => { if (urls[o.photo.id]) { Airbnb.photoUrls[o.id] = urls[o.photo.id]; photoUntil[o.id] = now + 20 * 60000; } });
      MapView.render();
      const sel = MapView.selected;
      if (sel && sel.type === 'place' && !$('#map-panel').hidden) MapUI.showPanel('place', sel.id);
      if (location.hash.startsWith('#/airbnb')) AirbnbView.render($('#view-page'));
    } catch (e) { console.warn('Fotos der Unterkünfte', e); }
  }

  // Bild trotzdem nicht ladbar (Link abgelaufen)? → neu holen, höchstens alle 30 Sekunden
  let photoRetry = 0;
  window.reloadPlacePhotos = () => {
    if (Date.now() - photoRetry < 30000) return;
    photoRetry = Date.now();
    Object.keys(photoUntil).forEach((k) => { photoUntil[k] = 0; });
    loadPlacePhotos();
  };


  /* ======================================================================
     WASSER: Wasserschächte mit Absperrhähnen (Bereiche auf der Map, Foto mit Markierungen),
     optionaler Wasserzähler, Sommerwasser (Erinnerung vor Frost, Checkliste). Gespeichert als
     Ort (Art "schacht") mit Zusatzfeld place.wasser.
     ====================================================================== */

  // Symbol im Stromkasten-Fenster: Zähler (wie Wasserzähler, orange)
  const BICO = {
    // gleiches Zähler-Symbol wie beim Wasser (Farbe orange per CSS)
    meter: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 12l3.5-3.5 M8 16h8"/></svg>',
    // Schmelzsicherung: Körper mit Anschlüssen links und rechts
    fuse: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="8" width="12" height="8" rx="2"/><path d="M2 12h4M18 12h4M9.5 12h5"/></svg>',
  };

  const WICO = {
    // Absperrhahn als Linien (Vorlage des Betreibers): Rohr, runder Ventilkörper, Spindel, T-Griff
    valve: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.6 3.4q-.7 0-.7.8v2.4q0 .8.7.8l7.3-1h2.2l7.3 1q.7 0 .7-.8V4.2q0-.8-.7-.8l-7.3 1h-2.2z"/><path d="M12 7v3.5"/><path d="M2 12.8h5.2M16.8 12.8H22M2 17h5.2M16.8 17H22M2 12.8v4.2M22 12.8v4.2"/><circle cx="12" cy="14.9" r="4.6"/></svg>',
    meter: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 12l3.5-3.5 M8 16h8"/></svg>',
    // Sommerwasser: Sonne mit kleinem Tropfen
    sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="3.6"/><path d="M10 2.6v2.2 M10 15.2v2.2 M2.6 10h2.2 M15.2 10h2.2 M4.8 4.8l1.5 1.5 M13.7 6.3l1.5-1.5 M4.8 15.2l1.5-1.5"/><path class="sw-drop" d="M18.6 13.6c1.5 2 2.3 3.2 2.3 4.2a2.3 2.3 0 0 1-4.6 0c0-1 .8-2.2 2.3-4.2z"/></svg>',
    snow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18 M4.2 7.5l15.6 9 M4.2 16.5l15.6-9 M9.5 4.5 12 7l2.5-2.5 M9.5 19.5 12 17l2.5 2.5"/></svg>',
  };

  const Wasser = {
    missing() { return S.mode === 'cloud' && window.Cloud && Cloud.missingCols.has('places.wasser'); },
    guard() {
      if (blockIfMissing()) return true;
      if (this.missing()) { alert('Für Wasserschächte bitte zuerst im Supabase „SQL Editor“ das Skript supabase/update-16.sql ausführen und die App neu laden.'); return true; }
      return false;
    },
    photoUrl(o) { return o.photo ? (o.photo.tdata || o.photo.data || Airbnb.photoUrls[o.id] || '') : ''; },
    hahn(o, hid) { return o.wasser.haehne.find((x) => x.id === hid); },
    meter(o, zid) { return o.wasser.zaehler.find((z) => z.id === zid); },
    // Schachtnamen dürfen nur einmal vorkommen (ohne Groß-/Kleinschreibung und Leerzeichen am Rand)
    nameTaken(name, self) {
      const n = String(name || '').trim().toLowerCase();
      return !!n && S.schaechte().some((x) => x !== self && (x.name || '').trim().toLowerCase() === n);
    },
    // erster angekündigter Frosttag (Tiefstwert ≤ 0 °C) in der 7-Tage-Vorhersage
    frostDay() { return window.Wetter && Wetter.data ? Wetter.data.days.find((d) => typeof d.min === 'number' && d.min <= 0) || null : null; },
    pending() { return S.schaechte().filter((o) => S.hatSommerwasser(o) && !S.isAbgestellt(o)); },
    // offene Sommerwasser-Hähne, solange Frost angekündigt ist
    frostOpen(o) { return this.frostDay() ? S.swHaehne(o).filter((x) => !x.zu) : []; },
    warnIco: '<span class="ws-warn" title="Frost angekündigt – Hahn ist noch offen" aria-label="Frost angekündigt, Hahn offen">!</span>',
    setZu(o, hid, on) {
      const x = this.hahn(o, hid);
      if (!x || this.guard()) return;
      x.zu = on ? today() : '';
      S.save();
      toast(`${S.hahnLabel(o, x)}: ${on ? 'abgedreht' : 'wieder offen'}`);
      sommerwasserCheck();
      renderAlarms();
    },
    sunHtml(x) { return x.sommerwasser ? `<span class="ws-sun" aria-label="Sommerwasser">${WICO.sun}</span>` : ''; },
    sunLegend(show) { return show ? `<p class="ws-legend"><span class="ws-sun">${WICO.sun}</span> = Sommerwasser</p>` : ''; },
    // „Wasserschacht 1.01“ – außer der Name sagt es schon
    title(o) { return S.placeLabel(o); },
    editing: null,   // Schacht, dessen Fenster gerade im Bearbeiten-Modus ist
    // Kurzinfo beim Überfahren des Schachts auf der Map
    tipHtml(o) {
      const w = o.wasser;
      return `<div class="st-title">${h(this.title(o))}</div>
        ${w.haehne.length ? w.haehne.map((x) => `<div class="st-row">${WICO.valve}<span>${h(S.hahnLabel(o, x))}${this.sunHtml(x)}</span></div>`).join('') : '<div class="st-none">keine Absperrhähne</div>'}
        ${w.zaehler.length ? `<div class="st-zs">${w.zaehler.map((z) => `<div class="st-row is-meter">${WICO.meter}<span>${h(z.nr || 'ohne Nummer')}</span></div>`).join('')}</div>` : ''}`;
    },
    readingsHtml(z, opts = {}) {
      const rs = z.ablesungen.slice(-(opts.n || 3)).reverse();
      if (!rs.length) return '<p class="muted small" style="margin:4px 0 0">Noch kein Zählerstand.</p>';
      const all = z.ablesungen;
      return `<table class="ws-read"><tbody>${rs.map((r) => {
        const i = all.indexOf(r), prev = i > 0 ? all[i - 1] : null;
        return `<tr><td>${fmtDate(r.datum)}</td><td class="num">${fmtNum(r.stand)} m³</td><td class="num muted">${prev ? `+${fmtNum(Math.round((r.stand - prev.stand) * 100) / 100)} m³` : ''}</td>
          ${opts.del ? `<td class="num"><button type="button" class="link-btn muted-link" data-ws-delread="${z.id}:${i}" aria-label="Zählerstand löschen" title="Zählerstand löschen">${ICON.close}</button></td>` : ''}</tr>${r.notiz ? `<tr class="rd-note-row"><td colspan="${opts.del ? 4 : 3}">${h(r.notiz)}</td></tr>` : ''}`;
      }).join('')}</tbody></table>`;
    },

    // Foto mit Markierungen: Hähne als Kreis mit ihrem Buchstaben, Zähler als Kästchen „Z1“
    photoHtml(o, url, cls = '') {
      const mk = (x, label, title, extra) => (x.foto ? `<span class="ws-mark${extra}${MapView.selHahn === x.id ? ' is-sel' : ''}" style="left:${x.foto[0]}%;top:${x.foto[1]}%" title="${h(title)}">${label}</span>` : '');
      const marks = o.wasser.haehne.map((x) => mk(x, h(x.kz), S.hahnLabel(o, x), x.kz.length > 1 ? ' is-long' : '')).join('')
        + (o.wasser.zaehler || []).map((z) => mk(z, `Z${z.znr}`, `Zähler ${z.nr || ''}`, z.znr >= 10 ? ' is-meter is-long' : ' is-meter')).join('');
      return `<div class="ws-photo ${cls}"><img src="${h(url)}" alt="" draggable="false" onerror="window.reloadPlacePhotos && window.reloadPlacePhotos()">${marks}</div>`;
    },

    panelHtml(o) {
      const w = o.wasser;
      if (this.editing && this.editing !== o.id) this.editing = null;
      const ed = this.editing === o.id;
      const url = this.photoUrl(o);
      const kind = S.PLACE_KINDS.schacht;
      const saison = S.wasserSaison();
      const frost = this.frostDay();
      return `
        <div class="panel-head">
          <span class="pin pin-place pin-wasser" style="transform:none;height:42px;font-size:16px;padding:0 12px 0 8px"><i>${kind.icon}</i><span>${h(o.name)}</span></span>
          <div class="title"><h2>${h(this.title(o)).replace(/-/g, '\u2011')}</h2>${ed ? '<span class="small ws-ed-hint">Bearbeiten</span>' : ''}</div>
          <button class="close" aria-label="Schließen">${ICON.close}</button>
        </div>
        <div class="panel-body">
          ${this.missing() ? '<p class="notice small">Noch nicht gespeichert: zuerst <code>supabase/update-16.sql</code> ausführen.</p>' : ''}
          ${o.notes ? `<p class="small" style="margin:0 0 10px;white-space:pre-line">${h(o.notes)}</p>` : ''}
          ${url || ed ? `<div class="ws-photo-wrap">
            ${url ? `<button type="button" class="ws-photo-btn" data-ws="photo-view" title="Foto groß anzeigen">${this.photoHtml(o, url)}</button>`
              : '<div class="ws-photo is-empty"><span class="muted small">Noch kein Foto vom Schacht</span></div>'}
            ${ed ? `<label class="tile-change" title="${o.photo ? 'Foto ändern' : 'Foto hinzufügen'}" aria-label="${o.photo ? 'Foto ändern' : 'Foto hinzufügen'}">${ICON.camera}<input type="file" accept="image/*" hidden data-place-photo></label>` : ''}
          </div>` : ''}

          <div class="section-title ws-st">${WICO.valve}Absperrhähne${w.haehne.length ? ` · ${w.haehne.length}` : ''}</div>
          ${w.haehne.length ? `<ul class="ws-haehne">${w.haehne.map((x, i) => `
            <li class="${MapView.selHahn === x.id ? 'is-sel' : ''}" data-hahn="${x.id}" tabindex="0" title="Bereich auf der Map hervorheben">
              <span class="ws-ic${x.kz.length > 1 ? ' is-long' : ''}" title="Absperrhahn ${h(S.hahnCode(o, x))}">${h(x.kz)}</span>
              <span class="ws-h-main"><strong>${h(S.hahnCode(o, x))}${this.sunHtml(x)}${x.sommerwasser && !x.zu && this.frostDay() ? this.warnIco : ''}</strong>
                ${S.hahnName(x) ? `<span class="small">${h(S.hahnName(x))}</span>` : ''}
                ${x.info ? `<span class="small muted">${h(x.info)}</span>` : ''}</span>
              <label class="ws-zu${x.zu ? ' is-zu' : ''}" title="${x.zu ? `abgedreht am ${fmtDate(x.zu)}` : 'Hahn ist offen'}"><input type="checkbox" data-hahn-zu="${x.id}"${x.zu ? ' checked' : ''}> zu</label>
              ${ed ? `<select class="ws-h-act" data-hahn-act="${x.id}" aria-label="Aktionen für ${h(S.hahnLabel(o, x))}" title="Bearbeiten, Bereich zeichnen …">
                <option value="">…</option>
                <option value="edit">Bezeichnung / Info / Sommerwasser</option>
                <option value="area">${x.area ? 'Bereich neu zeichnen' : 'Bereich auf Map zeichnen'}</option>
                ${x.area ? '<option value="noarea">Bereich entfernen</option>' : ''}
                ${o.photo ? `<option value="foto">${x.foto ? 'Auf Foto neu markieren' : 'Auf Foto markieren'}</option>` : ''}
                <option disabled>──────────</option>
                <option value="del">Absperrhahn löschen</option>
              </select>` : ''}
            </li>`).join('')}</ul>` : '<p class="muted small" style="margin:0 0 6px">Noch keine Absperrhähne eingetragen.</p>'}
          ${ed ? `<div class="card-actions" style="margin-top:6px"><button type="button" class="btn btn-ghost btn-sm" data-ws="add-hahn">${ICON.plus} Absperrhahn</button></div>` : ''}

          ${w.zaehler.length || ed ? `<div class="section-title ws-st is-meter">${WICO.meter}Wasserzähler${w.zaehler.length > 1 ? ` · ${w.zaehler.length}` : ''}</div>` : ''}
          ${w.zaehler.map((z, i) => `<div class="ws-zbox${MapView.selHahn === z.id ? ' is-sel' : ''}">
            <div class="ws-meter" data-meter="${z.id}" title="Auf dem Foto hervorheben">
              <span><span class="ws-ic is-meter${z.znr >= 10 ? ' is-long' : ''}" title="Wasserzähler Z${z.znr}">Z${z.znr}</span><strong>Zähler <span class="mono">${h(z.nr || 'ohne Nummer')}</span></strong></span>
              ${ed ? `<select class="ws-h-act" data-meter-act="${z.id}" aria-label="Aktionen für Zähler ${h(z.nr || '')}">
                <option value="">…</option>
                <option value="edit">Zählernummer ändern</option>
                ${o.photo ? `<option value="foto">${z.foto ? 'Auf Foto neu markieren' : 'Auf Foto markieren'}</option>` : ''}
                <option disabled>──────────</option>
                <option value="del">Zähler entfernen</option>
              </select>` : ''}</div>
            ${this.readingsHtml(z, { del: ed })}
            <div class="card-actions" style="margin-top:6px"><button type="button" class="btn btn-ghost btn-sm" data-ws-read="${z.id}">${ICON.plus} Zählerstand</button></div>
          </div>`).join('')}
          ${ed ? `<div class="card-actions" style="margin-top:${w.zaehler.length ? 8 : 0}px"><button type="button" class="btn btn-ghost btn-sm" data-ws="meter-add">${ICON.plus} Wasserzähler</button></div>` : ''}

          ${todoSection('place', o.id, true)}
          ${this.sunLegend(S.hatSommerwasser(o))}
        </div>
        <div class="panel-actions">
          ${ed ? `<button class="btn btn-ghost" data-ws="edit">${ICON.edit} Name / Infotext</button>
            <button class="btn btn-dark" data-ws="edit-done">Fertig</button>`
          : `<button class="btn" data-goto="#/todo/neu?ziel=place:${o.id}&${backParam()}">${ICON.plus} To-Do</button>
            <button class="btn btn-ghost" data-ws="edit-on">${ICON.edit} Bearbeiten</button>`}
        </div>`;
    },

    bindPanel(panel, o) {
      MapUI.bindPlacePhoto(panel, o);
      const reshow = () => MapUI.showPanel('place', o.id);
      $$('[data-hahn-zu]', panel).forEach((c) => c.addEventListener('change', () => this.setZu(o, c.dataset.hahnZu, c.checked)));
      $$('[data-hahn]', panel).forEach((li) => li.addEventListener('click', (e) => {
        if (e.target.closest('select, .ws-zu')) return;
        MapView.selHahn = MapView.selHahn === li.dataset.hahn ? null : li.dataset.hahn;
        MapView.render();
        reshow();
        const x = this.hahn(o, li.dataset.hahn);
        if (MapView.selHahn && x && !x.area) toast('Für diesen Hahn ist noch kein Bereich eingezeichnet');
      }));
      $$('[data-hahn-act]', panel).forEach((sel) => sel.addEventListener('change', async () => {
        const act = sel.value, hid = sel.dataset.hahnAct;
        sel.value = '';
        if (act === 'edit') this.editHahn(o, hid);
        if (act === 'area') this.drawArea(o, hid);
        if (act === 'noarea') { if (await Ask.confirm('Eingezeichneten Bereich dieses Hahns entfernen?')) { this.hahn(o, hid).area = null; S.save(); } }
        if (act === 'foto') this.markPhoto(o, hid);
        if (act === 'del') {
          const x = this.hahn(o, hid);
          if (!await Ask.confirm(`Absperrhahn ${S.hahnLabel(o, x)} löschen?`)) return;
          o.wasser.haehne = o.wasser.haehne.filter((y) => y.id !== hid);
          if (MapView.selHahn === hid) MapView.selHahn = null;
          S.save();
        }
      }));
      $$('[data-ws-delread]', panel).forEach((b) => b.onclick = async () => {
        const [zid, idx] = b.dataset.wsDelread.split(':');
        const z = this.meter(o, zid), r = z && z.ablesungen[+idx];
        if (!r || !await Ask.confirm(`Zählerstand vom ${fmtDate(r.datum)} (${fmtNum(r.stand)} m³) löschen?`)) return;
        z.ablesungen.splice(+idx, 1);
        S.save();
      });
      $$('[data-ws-read]', panel).forEach((b) => b.onclick = () => this.addReading(o, b.dataset.wsRead));
      $$('[data-meter]', panel).forEach((row) => row.addEventListener('click', (e) => {
        if (e.target.closest('select')) return;
        MapView.selHahn = MapView.selHahn === row.dataset.meter ? null : row.dataset.meter;
        reshow();
      }));
      $$('[data-meter-act]', panel).forEach((sel) => sel.addEventListener('change', async () => {
        const act = sel.value, zid = sel.dataset.meterAct;
        sel.value = '';
        if (act === 'edit') this.editMeter(o, zid);
        if (act === 'foto') this.markPhoto(o, zid);
        if (act === 'del') {
          const z = this.meter(o, zid);
          if (!await Ask.confirm(`Wasserzähler ${z.nr || ''} mit ${z.ablesungen.length} Zählerständen entfernen?`)) return;
          o.wasser.zaehler = o.wasser.zaehler.filter((y) => y.id !== zid);
          if (MapView.selHahn === zid) MapView.selHahn = null;
          S.save(); toast('Zähler entfernt');
        }
      }));
      $$('[data-ws]', panel).forEach((el) => {
        const act = el.dataset.ws;
        el.addEventListener('click', () => {
          if (act === 'edit') this.edit(o.id);
          if (act === 'edit-on' || act === 'edit-done') { this.editing = act === 'edit-on' ? o.id : null; reshow(); }
          if (act === 'add-hahn') this.editHahn(o, null);
          if (act === 'photo-view') this.viewPhoto(o);
          if (act === 'meter-add') this.editMeter(o, null);
        });
      });
    },

    // Schacht anlegen / bearbeiten (Name, Infotext, Infos zum Abstellen des Sommerwassers)
    edit(id) {
      if (this.guard()) return;
      const o = id ? S.place(id) : null;
      const w = o ? o.wasser : null;
      formDialog({
        title: o ? `${o.name} bearbeiten` : 'Neuer Wasserschacht',
        fields: [
          { name: 'name', label: 'Name', value: o ? o.name : (() => { let n = S.schaechte().length + 1; while (this.nameTaken(`W-${String(n).padStart(2, '0')}`)) n++; return `W-${String(n).padStart(2, '0')}`; })(), required: true, placeholder: 'z. B. W-05' },
          { name: 'notes', label: 'Infotext', type: 'textarea', value: o ? o.notes : '', placeholder: 'z. B. Lage, Deckel, Werkzeug …' },
          { name: 'abstell', label: 'Infos zum Abstellen (Sommerwasser)', type: 'textarea', value: w ? w.abstellInfo : '', placeholder: 'z. B. welche Hähne zu, wo entleeren …' },
        ],
        submitLabel: o ? 'Speichern' : 'Weiter: auf Map setzen',
        extra: o ? `<div class="card-actions" style="margin:0">
            <button type="button" class="btn btn-ghost btn-sm" data-move>Neu platzieren</button>
            <button type="button" class="btn btn-danger btn-sm" data-del>${ICON.trash} Schacht löschen</button></div>` : '',
        onSubmit: (v) => {
          if (this.nameTaken(v.name, o)) { toast(`Den Namen „${v.name.trim()}“ hat schon ein anderer Schacht`); return false; }
          const wasser = { ...(w || { haehne: [], zaehler: [], abgestellt: '' }), abstellInfo: v.abstell.trim() };
          if (o) { Object.assign(o, { name: v.name.trim(), notes: v.notes.trim(), wasser }); S.save(); toast('Gespeichert'); sommerwasserCheck(); return; }
          const neu = { id: S.uid('o'), kind: 'schacht', name: v.name.trim(), notes: v.notes.trim(), icalUrl: '', photo: null, pos: null, wasser };
          if (!location.hash.startsWith('#/karte')) location.hash = '#/karte';
          setTimeout(() => {
            MapView.startPlace((pt) => {
              neu.pos = pt; S.data.places.push(neu); S.save();
              go(`#/karte/place/${neu.id}`);
              toast(`${neu.name} platziert – jetzt Absperrhähne eintragen`);
            });
            MapView.mode.label = `${neu.name} platzieren`;
            MapUI.renderModebar();
          }, 50);
        },
      });
      const dlg = $('#dialog');
      // doppelte Namen schon beim Tippen anzeigen
      const nameIn = $('[name=name]', dlg);
      const hint = document.createElement('p');
      hint.className = 'field-warn';
      hint.hidden = true;
      nameIn.closest('.field').appendChild(hint);
      const check = () => {
        const taken = this.nameTaken(nameIn.value, o);
        hint.hidden = !taken;
        hint.textContent = taken ? `„${nameIn.value.trim()}“ gibt es schon – bitte einen anderen Namen wählen.` : '';
        nameIn.classList.toggle('is-invalid', taken);
        $('button[type=submit]', dlg).disabled = taken;
      };
      nameIn.addEventListener('input', check);
      check();
      const del = $('[data-del]', dlg);
      if (del) del.onclick = async () => {
        const n = S.todosOf('place', o.id, true).length;
        if (!await Ask.confirm(`${o.name} mit allen Absperrhähnen und Zählerständen löschen?${n ? `\n${n} To-Do(s) bleiben erhalten (als allgemeine To-Dos).` : ''}`)) return;
        if (o.photo) Photos.remove([o.photo]);
        S.deletePlace(o.id); S.save(); dlg.close(); toast('Schacht gelöscht');
        if (location.hash.startsWith('#/karte')) location.hash = '#/karte';
      };
      const mv = $('[data-move]', dlg);
      if (mv) mv.onclick = () => { dlg.close(); Actions._place(o, o.name, 'place'); };
    },

    editHahn(o, hid) {
      if (this.guard()) return;
      const x = hid ? this.hahn(o, hid) : null;
      formDialog({
        title: x ? `Absperrhahn ${S.hahnCode(o, x)}` : `Neuer Absperrhahn ${o.name}/${S.nextKz(o)}`,
        fields: [
          { name: 'name', label: 'Bezeichnung (optional)', value: x ? S.hahnName(x) : '', placeholder: 'z. B. Sanitärgebäude, Platz 2 links' },
          { name: 'info', label: 'Info (optional)', value: x ? x.info : '', placeholder: 'z. B. blauer Griff, Linksgewinde …' },
          { name: 'sommer', label: 'Sommerwasser (vor dem ersten Frost abstellen)', type: 'select', value: x && x.sommerwasser ? '1' : '0', options: [['0', 'nein'], ['1', 'ja']] },
        ],
        submitLabel: x ? 'Speichern' : 'Anlegen',
        onSubmit: (v) => {
          if (x) { x.name = v.name.trim(); x.info = v.info.trim(); x.sommerwasser = v.sommer === '1'; S.save(); toast('Gespeichert'); sommerwasserCheck(); return; }
          const neu = { id: S.uid('h'), kz: S.nextKz(o), name: v.name.trim(), info: v.info.trim(), area: null, foto: null, sommerwasser: v.sommer === '1', zu: '' };
          o.wasser.haehne.push(neu);
          MapView.selHahn = neu.id;
          S.save();
          setTimeout(async () => { if (await Ask.confirm(`Bereich für Absperrhahn ${S.hahnCode(o, neu)} jetzt auf der Map zeichnen?`)) this.drawArea(o, neu.id); }, 200);
        },
      });
    },

    // Bereich eines Hahns auf der Map: Ecken antippen, Kanten rechtwinklig (Ecken später leicht abgerundet)
    drawArea(o, hid) {
      const x = this.hahn(o, hid);
      if (!x || this.guard()) return;
      if (!location.hash.startsWith('#/karte')) go(`#/karte/place/${o.id}`);
      setTimeout(() => {
        MapUI.hidePanel();
        MapView.selHahn = hid;
        MapView.startDraw((points) => {
          x.area = points;
          MapView.selHahn = hid;
          S.save();
          go(`#/karte/place/${o.id}`);
          MapUI.showPanel('place', o.id);
          toast(`Bereich für ${S.hahnCode(o, x)} gespeichert`);
        }, () => { go(`#/karte/place/${o.id}`); MapUI.showPanel('place', o.id); }, { ortho: true, color: '#3cc8d0' });
        MapView.mode.label = `Bereich für „${S.hahnLabel(o, x)}“`;
        MapUI.renderModebar();
      }, 50);
    },

    async fullUrl(o) {
      if (!o.photo) return '';
      if (o.photo.data) return o.photo.data;
      try { const u = await Photos.urls([o.photo], false); return u[o.photo.id] || this.photoUrl(o); } catch (_) { return this.photoUrl(o); }
    },

    // Foto groß, nur mit den Markierungen
    async viewPhoto(o) {
      const dlg = $('#dialog');
      dlg.innerHTML = `<div class="ws-lightbox"><div class="ws-lb-img"></div>
        <div class="lightbox-bar"><span class="grow"></span><button type="button" class="btn btn-sm" data-close>Schließen</button></div></div>`;
      dlg.classList.add('dialog-photo', 'dialog-ws');
      dlg.addEventListener('close', () => dlg.classList.remove('dialog-photo', 'dialog-ws'), { once: true });
      $('[data-close]', dlg).onclick = () => dlg.close();
      dlg.showModal();
      $('.ws-lb-img', dlg).innerHTML = this.photoHtml(o, await this.fullUrl(o), 'is-big');
    },

    // Position eines Hahns oder Zählers auf dem Foto antippen
    async markPhoto(o, hid) {
      const x = this.hahn(o, hid) || this.meter(o, hid);
      if (!x || !o.photo || this.guard()) return;
      const isMeter = !this.hahn(o, hid);
      const dlg = $('#dialog');
      let pos = x.foto ? x.foto.slice() : null;
      dlg.innerHTML = `<div class="ws-lightbox"><p class="ws-lb-hint">Auf dem Foto antippen, wo ${isMeter ? `der Zähler ${h(x.nr || '')}` : `„${h(S.hahnLabel(o, x))}“`} sitzt.</p>
        <div class="ws-lb-img is-mark"></div>
        <div class="lightbox-bar"><span class="grow"></span><button type="button" class="btn btn-ghost btn-sm" data-cancel>Abbrechen</button>
        <button type="button" class="btn btn-sm" data-save>Speichern</button></div></div>`;
      dlg.classList.add('dialog-photo', 'dialog-ws');
      dlg.addEventListener('close', () => dlg.classList.remove('dialog-photo', 'dialog-ws'), { once: true });
      $('[data-cancel]', dlg).onclick = () => dlg.close();
      const box = $('.ws-lb-img', dlg);
      const url = await this.fullUrl(o);
      const draw = () => {
        const put = (y) => (y.id === hid ? { ...y, foto: pos } : y);
        const tmp = { wasser: { haehne: o.wasser.haehne.map(put), zaehler: o.wasser.zaehler.map(put) } };
        const prevSel = MapView.selHahn; MapView.selHahn = hid;
        box.innerHTML = this.photoHtml(tmp, url, 'is-big');
        MapView.selHahn = prevSel;
        const img = $('img', box);
        img.onclick = (e) => {
          const r = img.getBoundingClientRect();
          pos = [Math.round((e.clientX - r.left) / r.width * 1000) / 10, Math.round((e.clientY - r.top) / r.height * 1000) / 10];
          draw();
        };
      };
      draw();
      $('[data-save]', dlg).onclick = () => {
        if (!pos) { toast('Bitte erst auf das Foto tippen'); return; }
        x.foto = pos; MapView.selHahn = hid; S.save(); dlg.close(); toast('Position auf dem Foto gespeichert');
      };
      dlg.showModal();
    },

    editMeter(o, zid) {
      if (this.guard()) return;
      const z = zid ? this.meter(o, zid) : null;
      formDialog({
        title: z ? 'Wasserzähler' : 'Wasserzähler hinzufügen',
        fields: [{ name: 'nr', label: 'Zählernummer', value: z ? z.nr : '', placeholder: 'steht auf dem Zähler' }],
        onSubmit: (v) => {
          if (z) { z.nr = v.nr.trim(); S.save(); toast('Gespeichert'); return; }
          const neu = { id: S.uid('z'), znr: S.nextZnr(), nr: v.nr.trim(), foto: null, ablesungen: [] };
          o.wasser.zaehler.push(neu);
          S.save();
          toast('Zähler angelegt');
          setTimeout(() => this.addReading(o, neu.id), 200);
        },
      });
    },

    addReading(o, zid) {
      if (this.guard()) return;
      const z = this.meter(o, zid);
      if (!z) return;
      const last = z.ablesungen[z.ablesungen.length - 1];
      formDialog({
        title: `Zählerstand ${z.nr ? '· ' + z.nr : ''}`,
        fields: [
          { name: 'datum', label: 'Datum', type: 'date', value: today(), required: true },
          { name: 'stand', label: `Stand (m³)${last ? ` – zuletzt ${fmtNum(last.stand)} am ${fmtDate(last.datum)}` : ''}`, type: 'number', value: '', required: true },
          { name: 'notiz', label: 'Notiz (optional)', value: '', autocomplete: 'off' },
        ],
        onSubmit: async (v) => {
          const stand = parseNum(v.stand);
          if (isNaN(stand)) { toast('Bitte einen Zählerstand eingeben'); return false; }
          if (last && stand < last.stand && v.datum >= last.datum && !await Ask.confirm(`Der Stand ist kleiner als der letzte (${fmtNum(last.stand)} m³). Trotzdem speichern?`)) return false;
          const notiz = (v.notiz || '').trim();
          z.ablesungen = z.ablesungen.filter((a) => a.datum !== v.datum).concat([{ datum: v.datum, stand, ...(notiz ? { notiz } : {}) }]).sort((a, b) => a.datum.localeCompare(b.datum));
          S.save();
          toast('Zählerstand gespeichert');
        },
      });
    },

    // Reiter Infrastruktur → Wasser
    openIds: new Set(),
    renderTech(root) {
      const list = S.schaechte();
      const frost = this.frostDay();
      const pend = this.pending();
      const sw = list.filter((o) => S.hatSommerwasser(o));
      const saison = S.wasserSaison();
      const fold = (o) => {
        const w = o.wasser;
        const counts = [`<span class="if-c">${w.haehne.length} ${w.haehne.length === 1 ? 'Hahn' : 'Hähne'}</span>`,
          w.zaehler.length ? `<span class="if-c">${w.zaehler.length} Zähler</span>` : '', S.hatSommerwasser(o) ? `<span class="if-c${S.isAbgestellt(o) ? ' is-free' : ''}">Sommerwasser${S.isAbgestellt(o) ? ' aus' : ''}</span>` : ''].join('');
        return `<details class="infra-fold" data-fold="${o.id}"${this.openIds.has(o.id) ? ' open' : ''}>
          <summary><span class="pin pin-place pin-wasser" style="transform:none"><i>${S.PLACE_KINDS.schacht.icon}</i><span>${h(o.name)}</span></span>
            <span class="if-main"><span class="if-t">${h(this.title(o))}${o.notes ? `<span class="if-inl">· ${h(o.notes)}</span>` : ''}</span>${o.pos ? '' : '<span class="if-loc">noch nicht auf der Map</span>'}</span>
            <span class="if-counts">${counts}</span><svg class="if-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary>
          <div class="if-body">
            ${w.haehne.length ? `<ul class="ws-tech-h">${w.haehne.map((x) => `<li>${WICO.valve}<strong>${h(S.hahnLabel(o, x))}</strong>${this.sunHtml(x)}${x.info ? ` <span class="muted small">· ${h(x.info)}</span>` : ''}${x.area ? '' : ' <span class="warn small">· kein Bereich</span>'}</li>`).join('')}</ul>` : '<p class="muted small">Noch keine Absperrhähne.</p>'}
            ${w.zaehler.map((z) => { const last = z.ablesungen[z.ablesungen.length - 1]; return `<p class="small ws-tech-z">${WICO.meter} <strong>Z${z.znr}</strong> · Zähler <strong class="mono">${h(z.nr || '–')}</strong>${last ? ` · ${fmtNum(last.stand)} m³ am ${fmtDate(last.datum)}` : ' · noch kein Stand'}
              <button type="button" class="link-btn small" data-ws-read="${o.id}:${z.id}">${ICON.plus} Stand</button></p>`; }).join('')}
            <div class="card-actions">
              ${o.pos ? `<a class="btn btn-ghost btn-sm" href="#/karte/place/${o.id}">${ICON.map} Map</a>` : `<button type="button" class="btn btn-sm" data-ws-place="${o.id}">${ICON.map} Auf Map platzieren</button>`}
              <button type="button" class="btn btn-ghost btn-sm" data-ws-edit="${o.id}">${ICON.edit} Bearbeiten</button>
            </div>
          </div></details>`;
      };
      root.innerHTML = `
        <div class="page">
          <div class="page-head"><h1>Infrastruktur</h1></div>
          ${infraTabs('wasser')}
          ${this.missing() ? '<p class="notice">Für Wasserschächte bitte zuerst <code>supabase/update-16.sql</code> im Supabase „SQL Editor“ ausführen.</p>' : ''}
          ${frost && pend.length ? `<p class="notice ws-frost">${WICO.snow}<span><strong>Frost angekündigt: ${fmtDayLong(frost.date)} (${Math.round(frost.min)} °C).</strong> Sommerwasser abstellen – noch offen: ${pend.map((o) => h(o.name)).join(', ')}.</span></p>` : ''}
          <div class="page-head section-head">
            <h2>Wasserschächte</h2>
            <button type="button" class="btn btn-ghost btn-sm" data-fold-all></button>
            <button class="btn btn-sm" data-ws-new>${ICON.plus} Wasserschacht</button>
          </div>
          <div class="infra-list is-rows">${list.map(fold).join('') || '<p class="muted">Noch keine Wasserschächte. Mit „+ Wasserschacht“ anlegen und auf der Map platzieren.</p>'}</div>
          ${this.sunLegend(list.some((o) => S.hatSommerwasser(o)))}

          <details class="sw-fold"${this.swOpen ?? (frost && pend.length) ? ' open' : ''}>
          <summary class="page-head section-head">
            <h2>Sommerwasser-Checkliste</h2>
            <span class="muted small">Winter ${saison}/${String(saison + 1).slice(2)}${sw.length ? ` · ${sw.filter((o) => S.isAbgestellt(o)).length} von ${sw.length} abgedreht` : ''}</span>
            <svg class="if-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
          </summary>
          ${sw.length ? `<ul class="ws-check">${sw.map((o) => `
            <li class="${S.isAbgestellt(o) ? 'is-done' : ''}">
              <strong>${h(this.title(o))}</strong>
              ${S.swHaehne(o).map((x) => `<label class="ws-check-box"><input type="checkbox" data-ws-zu="${o.id}:${x.id}"${x.zu ? ' checked' : ''}>
                <span>${h(S.hahnLabel(o, x))}${x.zu ? ` <span class="ok small">abgedreht am ${fmtDate(x.zu)}</span>` : frost ? ` ${this.warnIco}` : ''}</span></label>`).join('')}
              ${o.wasser.abstellInfo ? `<p class="small" style="white-space:pre-line">${h(o.wasser.abstellInfo)}</p>` : ''}
            </li>`).join('')}</ul>
            <p class="small muted">Sobald in der 7-Tage-Wettervorhersage Frost angekündigt ist, erscheint automatisch das To-Do „Sommerwasser abstellen“ (fällig am Frosttag). Sind alle abgehakt, ist es erledigt.</p>`
          : '<p class="muted small">Noch kein Absperrhahn als „Sommerwasser“ markiert (beim Hahn über „…“ → „Name / Info / Sommerwasser“).</p>'}
          </details>
        </div>`;
      const swf = $('.sw-fold', root); if (swf) swf.addEventListener('toggle', () => { this.swOpen = swf.open; });
      const nb = $('[data-ws-new]', root); if (nb) nb.onclick = () => this.edit(null);
      $$('[data-ws-edit]', root).forEach((b) => b.onclick = () => this.edit(b.dataset.wsEdit));
      $$('[data-ws-read]', root).forEach((b) => b.onclick = () => { const [oid, zid] = b.dataset.wsRead.split(':'); this.addReading(S.place(oid), zid); });
      $$('[data-ws-place]', root).forEach((b) => b.onclick = () => { const o = S.place(b.dataset.wsPlace); if (o) Actions._place(o, o.name, 'place'); });
      $$('[data-ws-zu]', root).forEach((c) => c.onchange = () => { const [oid, hid] = c.dataset.wsZu.split(':'); const o = S.place(oid); if (o) this.setZu(o, hid, c.checked); });
      const folds = $$('.infra-fold', root), allBtn = $('[data-fold-all]', root);
      const syncAll = () => { if (allBtn) allBtn.textContent = folds.length && folds.every((d) => d.open) ? 'Alle zuklappen' : 'Alle aufklappen'; };
      folds.forEach((d) => d.addEventListener('toggle', () => { if (d.open) this.openIds.add(d.dataset.fold); else this.openIds.delete(d.dataset.fold); syncAll(); }));
      if (allBtn) { allBtn.hidden = !folds.length; allBtn.onclick = () => { const open = !folds.every((d) => d.open); folds.forEach((d) => { d.open = open; }); }; }
      syncAll();
    },
  };

  // Sommerwasser: Frost in der Vorhersage → einmal je Winter das To-Do „Sommerwasser abstellen“ anlegen;
  // sind alle Schächte abgestellt, wird es erledigt
  // Gastank: Prognose sagt ca. 30 % → To-Do „Gastank … ablesen“ (feste ID je Tank und letztem Füllstand)
  function tankReminderCheck() {
    if (!S.data || (S.mode === 'cloud' && window.Cloud && Cloud.missing.has('todos'))) return;
    let changed = false;
    S.tanksSorted().forEach((t) => {
      const st = TankLevel.state(t);
      const id = st.last ? `gt-${t.id}-${st.last.datum}` : '';
      // ältere Erinnerungen dieses Tanks erledigen (neuer Füllstand ist eingetragen)
      S.data.todos.forEach((x) => {
        if (x.id.startsWith(`gt-${t.id}-`) && x.id !== id && x.status !== 'erledigt') { x.status = 'erledigt'; x.doneAt = today(); changed = true; }
      });
      if (!st.last || st.last.prozent < TankLevel.WARN || st.est === null || st.since < 1 || st.est > TankLevel.WARN) return;
      if (S.data.todos.some((x) => x.id === id)) return;
      S.data.todos.push({
        id, title: `Gastank ${t.nr} ablesen`, status: 'offen', targetType: 'tank', targetId: t.id, location: '',
        deadline: today(), appointment: '', assignee: '', photos: [], calendar: '', doneAt: '', createdAt: new Date().toISOString(),
        description: `Nach Verbrauch und Außentemperatur ist der Tank jetzt bei ca. ${Math.round(st.est)} % (zuletzt ${fmtNum(st.last.prozent)} % am ${fmtDate(st.last.datum)}).\n\nBitte den Füllstand ablesen und im Gastank-Fenster unter „Füllstand → Eintragen“ erfassen; dann wird diese Aufgabe automatisch erledigt.`,
      });
      changed = true;
      toast(`Erinnerung angelegt: Gastank ${t.nr} ablesen`);
    });
    if (changed) S.save();
  }
  // Temperaturen für die Prognose besorgen (ab dem ältesten benötigten Füllstand)
  function heatDaysLoad() {
    if (!S.data || !window.HeatDays) return;
    const dates = S.data.tanks.flatMap((t) => TankLevel.list(t).slice(-3).map((x) => x.datum)).sort();
    HeatDays.ensure(dates[0] || today());
  }

  function sommerwasserCheck() {
    if (!S.data || (S.mode === 'cloud' && window.Cloud && Cloud.missing.has('todos'))) return;
    if (!S.schaechte().some((o) => S.hatSommerwasser(o))) return;
    const id = `sw-${S.wasserSaison()}`;
    const todo = S.data.todos.find((t) => t.id === id);
    const pend = Wasser.pending();
    if (todo) {
      if (!pend.length && todo.status !== 'erledigt') { todo.status = 'erledigt'; todo.doneAt = today(); S.save(); }
      return;
    }
    const frost = Wasser.frostDay();
    if (!pend.length || !frost) return;
    S.data.todos.push({
      id, title: 'Sommerwasser abstellen', status: 'offen', targetType: '', targetId: '', location: 'Wasserschächte',
      deadline: frost.date, appointment: '', assignee: '', photos: [], calendar: '', doneAt: '', createdAt: new Date().toISOString(),
      description: `Frost angekündigt für ${fmtDate(frost.date)} (${Math.round(frost.min)} °C).\n\n${pend.map((o) => `• ${o.name} (${S.swHaehne(o).map((x) => S.hahnLabel(o, x)).join(', ')})${o.wasser.abstellInfo ? `: ${o.wasser.abstellInfo}` : ''}`).join('\n')}\n\nAbhaken unter Infrastruktur → Wasser → Sommerwasser-Checkliste.`,
    });
    S.save();
    toast('Frost angekündigt – To-Do „Sommerwasser abstellen“ angelegt');
  }

  /* ======================================================================
     KALENDER: eigene Einträge (Termin, längere Arbeit, Abwesenheit),
     To-Dos mit Termin (im gewählten Kalender) und Deadlines, Wetter für die nächsten Tage
     ====================================================================== */

  const KAL_WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const KAL_WD_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
  const KAL_MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const isoOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const addDaysIso = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return isoOf(d); };
  const wdIdx = (s) => (new Date(s + 'T12:00:00').getDay() + 6) % 7;
  const fmtDayLong = (s) => `${KAL_WD_LONG[wdIdx(s)]}, ${+s.slice(8)}. ${KAL_MONTHS[+s.slice(5, 7) - 1]}`;
  const fmtDayShort = (s) => `${KAL_WD[wdIdx(s)]} ${+s.slice(8)}.${+s.slice(5, 7)}.`;
  const deg0 = (v) => (v === null || v === undefined || isNaN(v) ? '–' : String(Math.round(v)).replace('-0', '0'));
  // ISO-Kalenderwoche
  const isoWeek = (s) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7)); const w1 = new Date(d.getFullYear(), 0, 4, 12);
    return 1 + Math.round(((d - w1) / 864e5 - 3 + ((w1.getDay() + 6) % 7)) / 7); };
  const FT_COLOR = '#7b4fa3', FERIEN_COLOR = '#2a8c86';
  // Kalender ein-/ausblenden (je Gerät gemerkt): termin, arbeit, abwesenheit, reservierung, deadline, feiertage
  const hiddenLayers = () => { try { return JSON.parse(localStorage.getItem('wch-kal-aus') || '[]'); } catch (e) { return []; } };
  const layerOn = (key) => !hiddenLayers().includes(key);
  const setLayer = (key, on) => {
    const s = new Set(hiddenLayers());
    if (on) s.delete(key); else s.add(key);
    try { localStorage.setItem('wch-kal-aus', JSON.stringify([...s])); } catch (e) { /* egal */ }
  };
  // Rang je Kalender: im Tagesfeld von unten (0) nach oben – Abwesenheit, Extern, Reservierungen, Arbeiten, Termine
  const KIND_RANK = { abwesenheit: 0, extern: 1, reservierung: 2, arbeit: 3, termin: 4 };
  const showFt = () => layerOn('feiertage');
  const resMissing = () => S.mode === 'cloud' && window.Cloud && Cloud.missingCols.has('termine.anzahl');
  const termineMissing = () => S.mode === 'cloud' && window.Cloud && Cloud.missing.has('termine');
  const personsKnown = () => [...new Set([...assignees(), ...S.data.termine.flatMap((k) => k.persons)].map((n) => String(n).trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'de'));
  // "place:…" / "parcel:…" → lesbarer Name (Parzelle mit Bewohner)
  function targetName(ref) {
    const [type, id] = String(ref).split(':');
    const t = { targetType: type, targetId: id };
    const o = S.target(t);
    if (!o) return '';
    return S.todoTargetText(t) + (type === 'parcel' && o.tenant && o.tenant.name ? ` · ${o.tenant.name}` : '');
  }
  function terminTitle(k) {
    const kind = S.TERMIN_KINDS[k.kind];
    if (k.kind === 'abwesenheit') return `${k.persons.join(', ') || 'Abwesend'}${k.title ? ` – ${k.title}` : ' abwesend'}`;
    return k.title || kind.label;
  }

  const Kalender = {
    month: null,   // { y, m }
    sel: null,     // ausgewählter Tag

    // alle Einträge eines Tages: eigene Einträge, To-Dos mit Termin (im gewählten Kalender), Deadlines
    entries(d) {
      const out = [];
      S.data.termine.forEach((k) => {
        if (k.start > d || (k.end || k.start) < d) return;
        if (!layerOn(k.kind)) return;
        out.push({ ref: `termin:${k.id}`, color: S.TERMIN_KINDS[k.kind].color, title: terminTitle(k) + (k.kind === 'reservierung' && k.count ? ` (${k.count})` : ''), kind: S.TERMIN_KINDS[k.kind].label, cal: k.kind,
          time: k.start === d ? k.timeFrom : '', multi: k.end > k.start, first: k.start === d, k, abs: k.kind === 'abwesenheit' });
      });
      S.data.todos.forEach((t) => {
        if (t.appointment && t.appointment.slice(0, 10) === d) {
          const cal = S.TERMIN_KINDS[t.calendar] ? t.calendar : 'termin';
          if (layerOn(cal)) out.push({ ref: `todo:${t.id}`, color: S.TERMIN_KINDS[cal].color, title: t.title || '(ohne Titel)', kind: `${S.TERMIN_KINDS[cal].label} (To-Do)`, cal, time: t.appointment.slice(11, 16), t, done: t.status === 'erledigt' });
        }
        // Deadlines gehören zum Kalender „Termin“
        if (t.deadline === d && t.status !== 'erledigt' && layerOn('termin')) {
          out.push({ ref: `todo:${t.id}`, color: S.TERMIN_KINDS.termin.color, title: t.title || '(ohne Titel)', kind: 'Deadline (To-Do)', cal: 'termin', time: '', t, frist: true });
        }
      });
      // eigener, abwählbarer Kalender: Feiertage (alle Bundesländer) und Schulferien
      if (showFt() && window.Feiertage) {
        Feiertage.holidaysOn(d).forEach((f) => out.push({ ref: '', color: FT_COLOR, title: f.name + (f.states.length ? ` (${f.states.join(', ')})` : ''), kind: 'Feiertag', time: '', ft: true }));
        const st = Feiertage.ferienOn(d);
        if (st.length) out.push({ ref: '', color: FERIEN_COLOR, title: `Ferien (${st.length === 16 ? 'bundesweit' : st.join(', ')})`, kind: 'Schulferien', time: '', ft: true, fe: true, info: Feiertage.ferienNames(d).join(' · ') });
      }
      // Feiertage/Ferien zuerst, dann mehrtägige, dann Kalender von oben (Termine) nach unten, dann nach Uhrzeit
      return out.sort((a, b) => (b.ft ? 1 : 0) - (a.ft ? 1 : 0) || (b.multi ? 1 : 0) - (a.multi ? 1 : 0)
        || (KIND_RANK[b.cal] ?? 9) - (KIND_RANK[a.cal] ?? 9) || (a.time || '99').localeCompare(b.time || '99') || a.title.localeCompare(b.title, 'de'));
    },

    render(root) {
      const t = today();
      if (!this.month) { const n = new Date(); this.month = { y: n.getFullYear(), m: n.getMonth() }; }
      if (!this.sel) this.sel = t;
      root.innerHTML = `
        <div class="page kal">
          <div class="page-head">
            <h1>Kalender</h1>
            <button class="btn btn-ghost" data-k-new="reservierung">${ICON.calendar}<span class="btn-text">Reservierung / VA</span></button>
            <button class="btn btn-ghost" data-k-new="abwesenheit">${ICON.user}<span class="btn-text">Abwesenheit</span></button>
            <button class="btn" data-k-new="termin">${ICON.plus} Termin</button>
          </div>
          ${termineMissing() ? `<p class="notice"><strong>Datenbank-Update nötig:</strong> Damit eigene Kalender-Einträge gespeichert werden, bitte einmal
            <code>supabase/update-10.sql</code> im Supabase „SQL Editor“ ausführen und die App neu laden. Termine aus den To-Dos werden schon angezeigt.</p>` : ''}
          <section class="wx" id="k-wx"></section>
          <div class="kal-nav">
            <button type="button" class="btn btn-ghost btn-sm" data-k-month="-1" aria-label="Vormonat">‹</button>
            <strong id="k-title"></strong>
            <button type="button" class="btn btn-ghost btn-sm" data-k-month="1" aria-label="Nächster Monat">›</button>
            <button type="button" class="btn btn-ghost btn-sm" data-k-today>Heute</button>
          </div>
          <div class="kal-grid" id="k-grid"></div>
          <div class="kal-legend">
            <span class="kal-layers">
              ${[...Object.entries(S.TERMIN_KINDS).map(([k, v]) => [k, `<i style="background:${v.color}"></i>${h(v.label)}`]),
                ['feiertage', `<i style="background:${FT_COLOR}"></i>Feiertage <i style="background:${FERIEN_COLOR}"></i>Schulferien`],
                ['airbnb', `<i style="background:#c45a5a"></i>airbnb`]]
                .map(([k, l]) => `<label class="kal-ft-toggle"><input type="checkbox" data-k-layer="${k}"${layerOn(k) ? ' checked' : ''}>${l}</label>`).join('')}
            </span>
          </div>
          <section class="kal-agenda" id="k-agenda"></section>
        </div>`;
      $$('[data-k-new]', root).forEach((b) => b.onclick = () => this.edit(null, b.dataset.kNew));
      $$('[data-k-layer]', root).forEach((cb) => cb.onchange = () => {
        setLayer(cb.dataset.kLayer, cb.checked);
        this.renderGrid(); this.renderAgenda();
      });
      $$('[data-k-month]', root).forEach((b) => b.onclick = () => {
        const d = new Date(this.month.y, this.month.m + +b.dataset.kMonth, 1);
        this.month = { y: d.getFullYear(), m: d.getMonth() };
        this.renderGrid();
      });
      $('[data-k-today]', root).onclick = () => {
        const n = new Date();
        this.month = { y: n.getFullYear(), m: n.getMonth() };
        this.sel = today();
        this.renderGrid(); this.renderAgenda();
      };
      $('#k-grid', root).addEventListener('click', (e) => {
        const plus = e.target.closest('[data-k-plus]');
        if (plus) { this.edit(null, 'termin', plus.dataset.kPlus); return; }
        const chip = e.target.closest('[data-k-open]');
        if (chip && window.matchMedia('(min-width: 861px)').matches) { this.open(chip.dataset.kOpen); return; }
        const cell = e.target.closest('[data-d]');
        if (!cell) return;
        this.sel = cell.dataset.d;
        this.renderGrid(); this.renderAgenda();
        if (!window.matchMedia('(min-width: 861px)').matches) $('#k-agenda').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      $('#k-agenda', root).addEventListener('click', (e) => {
        const it = e.target.closest('[data-k-open]');
        if (it) this.open(it.dataset.kOpen);
        const add = e.target.closest('[data-k-add]');
        if (add) this.edit(null, 'termin', add.dataset.kAdd);
      });
      this.renderWeather();
      this.renderGrid();
      this.renderAgenda();
      if (window.Wetter) Wetter.load();
    },

    renderWeather() {
      const el = $('#k-wx');
      if (!el || !window.Wetter) return;
      const W = Wetter.data;
      if (!W) {
        el.innerHTML = `<p class="muted small" style="margin:0">${Wetter.state === 'error' ? 'Wetter gerade nicht abrufbar.' : 'Wetter wird geladen …'}</p>`;
        return;
      }
      const c = W.current;
      const [ic, txt] = Wetter.kind(c.code);
      const t = today();
      const mm = (v) => String(Math.round((v || 0) * 10) / 10).replace('.', ',');
      el.innerHTML = `
        <div class="wx-now" title="Hesedorf · Stand ${new Date(W.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr">
          ${Wetter.icon(ic, 'is-big')}
          <div><div class="wx-temp">${deg0(c.temp)}°</div><div class="wx-txt">${h(txt)}</div>
            <div class="wx-sub">${Wetter.icon('wind', 'is-s')}${deg0(c.wind)} km/h${c.gusts ? `, Böen ${deg0(c.gusts)}` : ''}</div></div>
        </div>
        <div class="wx-days">${W.days.map((d) => {
          const [di, dt] = Wetter.kind(d.code);
          return `<div class="wx-day${d.date === t ? ' is-today' : ''}" title="${h(dt)} · Wind bis ${deg0(d.wind)} km/h">
            <span class="wx-wd">${d.date === t ? 'Heute' : KAL_WD[wdIdx(d.date)]}</span>
            ${Wetter.icon(di)}
            <span class="wx-mm"><strong>${deg0(d.max)}°</strong>/${deg0(d.min)}°</span>
            <span class="wx-sub">${d.snow > 0 ? `${mm(d.snow)} cm` : `${mm(d.rain)} mm`}</span>
          </div>`;
        }).join('')}</div>`;
    },

    renderGrid() {
      const grid = $('#k-grid');
      if (!grid) return;
      const { y, m } = this.month;
      $('#k-title').textContent = `${KAL_MONTHS[m]} ${y}`;
      const first = new Date(y, m, 1);
      const start = addDaysIso(isoOf(first), -((first.getDay() + 6) % 7));
      const weeks = Math.ceil((((first.getDay() + 6) % 7) + new Date(y, m + 1, 0).getDate()) / 7);
      const t = today();
      // Schulferien der sichtbaren Jahre nachladen
      if (window.Feiertage && showFt()) new Set([start.slice(0, 4), addDaysIso(start, weeks * 7 - 1).slice(0, 4)]).forEach((yy) => Feiertage.loadFerien(+yy));
      let week = null;
      let html = '<span class="kal-wd kal-kw-h">KW</span>' + KAL_WD.map((w, i) => `<span class="kal-wd${i >= 5 ? ' is-we' : ''}">${w}</span>`).join('');
      for (let i = 0; i < weeks * 7; i++) {
        const d = addDaysIso(start, i);
        if (i % 7 === 0) html += `<span class="kal-kw" title="Kalenderwoche">${isoWeek(d)}</span>`;
        // Bänder unten im Feld mit festen „Spuren“ je Woche, damit nichts verrutscht:
        // ganz unten Ferien, darüber Feiertage (je dünne Linie), darüber mehrtägige Einträge; Einzeltermine oben
        if (i % 7 === 0) week = this.weekLanes(start, i);
        const all = this.entries(d);
        const isBand = (e) => e.ft || e.multi;
        const band = week.lanes.map((lane) => {
          const e = lane.days[i % 7];
          if (!e) return `<div class="kal-band-empty${lane.line ? ' is-line' : ''}"></div>`;
          // Länge des Bands ab hier (Tage in dieser Woche) – so weit darf die Beschriftung laufen
          const run = (l, j) => { let n = 0; while (j + n < 7 && l.days[j + n] && l.days[j + n].key === l.days[j].key) n++; return n; };
          const startB = !lane.days[i % 7 - 1] || lane.days[i % 7 - 1].key !== e.key;
          const endB = !lane.days[i % 7 + 1] || lane.days[i % 7 + 1].key !== e.key;
          const tip = e.ft ? `${e.title}${e.fe ? '' : ' – Feiertag'}` : `${e.kind}: ${e.title}`;
          return `<div class="kal-band${lane.line ? ' is-line' : ''}${e.abs ? ' is-abs' : ''}${startB ? ' is-start' : ''}${endB ? ' is-end' : ''}" style="--c:${e.color}"${e.ref ? ` data-k-open="${e.ref}"` : ''} title="${h(tip)}">${lane.line ? '' : startB ? `<span class="kal-band-t" style="--n:${run(lane, i % 7)}">${h(e.title)}</span>` : '&nbsp;'}</div>`;
        }).join('');
        const ent = all.filter((e) => !isBand(e));
        const wx = window.Wetter && Wetter.day(d);
        // Wochenende und Feiertage in Niedersachsen leicht ausgegraut
        const free = i % 7 >= 5 || (window.Feiertage && Feiertage.isNiHoliday(d));
        const cls = ['kal-day', +d.slice(5, 7) - 1 !== m ? 'is-other' : '', d === t ? 'is-today' : '', d === this.sel ? 'is-sel' : '', free ? 'is-we' : '', d < t ? 'is-past' : ''].filter(Boolean).join(' ');
        html += `<div class="${cls}" data-d="${d}" role="button" tabindex="0" aria-label="${fmtDayLong(d)}${ent.length ? `, ${ent.length} Einträge` : ''}">
          <div class="kal-dh"><span class="kal-num">${+d.slice(8)}</span>${d === this.sel ? `<button type="button" class="kal-plus" data-k-plus="${d}" title="Neuer Eintrag am ${fmtDayLong(d)}" aria-label="Neuer Eintrag an diesem Tag">${ICON.plus}</button>` : ''}${wx ? `<span class="kal-wx" title="${h(Wetter.kind(wx.code)[1])}">${Wetter.icon(Wetter.kind(wx.code)[0])}${deg0(wx.max)}°</span>` : ''}</div>
          ${this.airbnbIcons(d)}<div class="kal-chips">${ent.slice(0, 4).map((e) => `<span class="kal-chip${e.multi ? ' is-multi' : ''}${e.multi && !e.first ? ' is-cont' : ''}${e.done ? ' is-done' : ''}${e.abs ? ' is-abs' : ''}${e.ft ? ' is-ft' : ''}" style="--c:${e.color}"${e.ref ? ` data-k-open="${e.ref}"` : ''} title="${h(e.kind)}: ${h(e.info || e.title)}">${e.time ? `<b>${h(e.time)}</b> ` : ''}${e.frist ? 'Deadline: ' : ''}${h(e.title)}</span>`).join('')}
            ${ent.length > 4 ? `<span class="kal-more">+${ent.length - 4} weitere</span>` : ''}</div>
          ${week.lanes.length ? `<div class="kal-bands">${band}</div>` : ''}
        </div>`;
      }
      grid.innerHTML = html;
    },

    // airbnb: Mini-Symbol je Unterkunft, die an diesem Tag gebucht ist (An- und Abreisetag zählen mit)
    airbnbIcons(d) {
      if (!layerOn('airbnb') || !window.Airbnb) return '';
      const units = S.airbnbs().filter((o) => (Airbnb.events[o.id] || []).some((e) => e.type !== 'blocked' && e.start <= d && d <= e.end));
      if (!units.length) return '';
      return `<div class="kal-ab">${units.map((o) => {
        const nr = (o.name.match(/(\d+)\s*$/) || [])[1] || '';
        // eigenes Mini-Symbol mit der Nummer im Bus bzw. Zelt (weiß gefüllt, Ziffer in Rot)
        const t = `<text x="12" y="${o.kind === 'glamping' ? 17.6 : 14.6}" text-anchor="middle" font-size="${o.kind === 'glamping' ? 9.5 : 10.5}" font-weight="800">${h(nr)}</text>`;
        const svg = o.kind === 'londonbus'
          ? `<svg viewBox="0 0 24 24" class="kal-ab-svg" aria-hidden="true"><rect x="4" y="2.5" width="16" height="16" rx="3" class="f"/><path d="M7.5 18.5v2.5M16.5 18.5v2.5" class="w"/>${nr ? t : ''}</svg>`
          : o.kind === 'glamping'
            ? `<svg viewBox="0 0 24 24" class="kal-ab-svg" aria-hidden="true"><path d="M12 1.5 L22 20.5 H2 Z" class="f"/>${nr ? t : ''}</svg>`
            : `<svg viewBox="0 0 24 24" class="kal-ab-svg" aria-hidden="true"><rect x="1" y="5" width="13.5" height="11" rx="1.5" class="f"/>`
              + `<path d="M15.5 8h4.3l3.2 4.2V16h-7.5z" class="f"/><circle cx="6" cy="17.5" r="2.4" class="f wh"/><circle cx="18" cy="17.5" r="2.4" class="f wh"/></svg>`;
        return `<span class="kal-ab-i" title="${h(o.name)}">${svg}</span>`;
      }).join('')}</div>`;
    },

    // Spuren einer Woche: [{ line, days: [Eintrag|null ×7] }] in Reihenfolge von unten nach oben
    weekLanes(start, offset) {
      const days = Array.from({ length: 7 }, (_, j) => this.entries(addDaysIso(start, offset + j)));
      const keyOf = (e) => (e.ft ? `${e.fe ? 'fe' : 'ft'}:${e.title}` : e.ref);
      const lanes = [];
      // Ferien und Feiertage je eine eigene Linie (nur wenn in der Woche vorhanden)
      [(e) => e.fe, (e) => e.ft && !e.fe].forEach((pick) => {
        const row = days.map((list) => { const e = list.find(pick); return e ? { ...e, key: keyOf(e) } : null; });
        if (row.some(Boolean)) lanes.push({ line: true, days: row });
      });
      // mehrtägige Einträge: nach Beginn sortiert in die unterste freie Spur
      const items = new Map();
      days.forEach((list, j) => list.filter((e) => e.multi && !e.ft).forEach((e) => {
        const it = items.get(e.ref) || { e, from: j, to: j };
        it.to = j; items.set(e.ref, it);
      }));
      const multi = [];
      // von unten: Abwesenheit, Extern, Reservierungen, Arbeiten, Termine – eine Spur enthält nur einen Kalender
      const rk = (e) => KIND_RANK[e.cal] ?? 9;
      [...items.values()].sort((a, b) => rk(a.e) - rk(b.e) || (a.e.k ? a.e.k.start : '').localeCompare(b.e.k ? b.e.k.start : '') || a.from - b.from || a.e.ref.localeCompare(b.e.ref))
        .forEach((it) => {
          let lane = multi.find((l) => l.rank === rk(it.e) && l.days.slice(it.from, it.to + 1).every((x) => !x));
          if (!lane) { lane = { line: false, rank: rk(it.e), days: Array(7).fill(null) }; multi.push(lane); }
          for (let j = it.from; j <= it.to; j++) lane.days[j] = { ...it.e, key: it.e.ref };
        });
      return { lanes: [...lanes, ...multi] };
    },

    itemHtml(e, d) {
      if (e.ft) {
        return `<li><div class="kal-item is-ft" style="--c:${e.color}"><span class="name">${h(e.title)}</span>
          <span class="meta"><span>${h(e.kind)}</span>${e.info ? `<span>${h(e.info)}</span>` : ''}</span></div></li>`;
      }
      const k = e.k;
      const meta = [`<span>${h(e.kind)}</span>`];
      if (k) {
        if (k.end > k.start) meta.push(`<span>${ICON.calendar}${fmtDayShort(k.start)} – ${fmtDayShort(k.end)}</span>`);
        if (k.timeFrom) meta.push(`<span>${h(k.timeFrom)}${k.timeTo ? `–${h(k.timeTo)}` : ''} Uhr</span>`);
        const orte = k.targets.map(targetName).filter(Boolean);
        if (orte.length) meta.push(`<span>${ICON.pin}${h(orte.join(', '))}</span>`);
        if (k.persons.length && k.kind !== 'abwesenheit') meta.push(`<span>${ICON.user}${h(k.persons.join(', '))}</span>`);
        if (k.kind === 'reservierung') {
          if (k.count) meta.push(`<span>ca. ${h(k.count)} Fahrzeuge/Personen</span>`);
          const n = S.todosOf('termin', k.id).length;
          if (n) meta.push(`<span>${n} offene${n === 1 ? 's' : ''} To-Do${n === 1 ? '' : 's'}</span>`);
        }
      } else {
        if (e.time) meta.push(`<span>${h(e.time)} Uhr</span>`);
        meta.push(`<span>${h(S.todoTargetText(e.t))}${e.t.targetType === 'parcel' && S.target(e.t) && S.target(e.t).tenant.name ? ` · ${h(S.target(e.t).tenant.name)}` : ''}</span>`);
        if (e.t.assignee) meta.push(`<span>${ICON.user}${h(e.t.assignee)}</span>`);
        if (e.done) meta.push('<span>erledigt</span>');
      }
      return `<li><button type="button" class="kal-item${e.done ? ' is-done' : ''}" style="--c:${e.color}" data-k-open="${e.ref}">
        <span class="name">${e.frist ? 'Deadline: ' : ''}${h(e.title)}</span>
        <span class="meta">${meta.join('')}</span>
        ${k && k.notes ? `<span class="small muted kal-notes">${h(k.notes)}</span>` : ''}
      </button></li>`;
    },

    renderAgenda() {
      const el = $('#k-agenda');
      if (!el) return;
      const d = this.sel;
      const ent = this.entries(d).filter((e) => !e.ft);   // Feiertage/Ferien nur in der Monatsübersicht
      const wx = window.Wetter && Wetter.day(d);
      // nächste Einträge ab heute (ohne den ausgewählten Tag), max. 30 Tage
      const t = today();
      const soon = [];
      for (let i = 0; i < 30 && soon.length < 12; i++) {
        const day = addDaysIso(t, i);
        if (day === d) continue;
        this.entries(day).forEach((e) => { if (!e.ft && !(e.multi && !e.first && i > 0) && soon.length < 12) soon.push([day, e]); });
      }
      el.innerHTML = `
        <div class="card">
          <div class="kal-ag-head">
            <h2>${fmtDayLong(d)}${d === t ? ' <span class="badge">Heute</span>' : ''}</h2>
            ${wx ? `<span class="kal-ag-wx">${Wetter.icon(Wetter.kind(wx.code)[0])}${h(Wetter.kind(wx.code)[1])} · ${deg0(wx.max)}° / ${deg0(wx.min)}°</span>` : ''}
            <button type="button" class="btn btn-ghost btn-sm" data-k-add="${d}">${ICON.plus} Eintrag</button>
          </div>
          ${ent.length ? `<ul class="kal-list">${ent.map((e) => this.itemHtml(e, d)).join('')}</ul>` : '<p class="muted small" style="margin:0">Keine Einträge an diesem Tag.</p>'}
        </div>
        ${soon.length ? `<div class="card"><h2>Demnächst</h2><ul class="kal-list">${soon.map(([day, e]) => `<li class="kal-soon-day">${fmtDayShort(day)}</li>${this.itemHtml(e, day)}`).join('')}</ul></div>` : ''}`;
    },

    open(ref) {
      const [type, id] = ref.split(':');
      if (type === 'todo') { location.hash = `#/todo/${id}?${backParam('#/kalender')}`; return; }
      this.edit(id);
    },

    // Eintrag anlegen / bearbeiten
    edit(id, kind, date) {
      if (termineMissing()) { alert('Für eigene Kalender-Einträge bitte zuerst im Supabase „SQL Editor“ das Skript supabase/update-10.sql ausführen und die App neu laden.'); return; }
      const o = id ? S.termin(id) : null;
      const day = date || (this.sel && this.sel >= today() ? this.sel : today());
      const k = o ? JSON.parse(JSON.stringify(o)) : { kind: kind || 'termin', title: '', start: day, end: day, timeFrom: '', timeTo: '', targets: [], persons: [], notes: '', count: '' };
      if (k.kind === 'reservierung' && resMissing()) { alert('Für Reservierungen / VA bitte zuerst im Supabase „SQL Editor“ das Skript supabase/update-11.sql ausführen und die App neu laden.'); return; }
      const linked = o ? S.todosOf('termin', o.id, true).sort(todoSort) : [];
      const people = personsKnown();
      formDialog({
        title: o ? `${S.TERMIN_KINDS[k.kind].label} bearbeiten` : k.kind === 'abwesenheit' ? 'Abwesenheit eintragen' : 'Neuer Kalender-Eintrag',
        fields: [
          { name: 'kind', label: 'Art', type: 'select', value: k.kind, options: Object.entries(S.TERMIN_KINDS).map(([v, x]) => [v, v === 'reservierung' ? 'Reservierung / VA (z. B. Vantreffen)' : x.label]) },
          { name: 'title', label: 'Titel', value: k.title, placeholder: 'z. B. Wasser abstellen, Urlaub …' },
          { name: 'start', label: 'Von', type: 'date', value: k.start },
          { name: 'end', label: 'Bis', type: 'date', value: k.end },
          { name: 'timeFrom', label: 'Uhrzeit von (leer = ganztägig)', type: 'time', value: k.timeFrom },
          { name: 'timeTo', label: 'Uhrzeit bis', type: 'time', value: k.timeTo },
          { name: 'count', label: 'Erwartete Anzahl (Fahrzeuge / Personen)', type: 'number', value: k.count },
        ],
        extra: `
          <div class="field"><span>Orte / Parzellen</span>
            <div class="chips-edit" data-k-chips="targets"></div>
            <select data-k-addtarget>${targetOptions('__', true).replace('Allgemein / anderer Ort', 'Ort oder Parzelle hinzufügen …')}</select></div>
          <div class="field"><span data-k-plabel>Personen</span>
            <div class="chips-edit" data-k-chips="persons"></div>
            <div class="k-person-add"><input type="text" data-k-person list="k-people" placeholder="Name eingeben" autocomplete="off">
              <button type="button" class="btn btn-ghost btn-sm" data-k-padd>${ICON.plus} Hinzufügen</button></div>
            <datalist id="k-people">${people.map((n) => `<option value="${h(n)}">`).join('')}</datalist></div>
          <label class="field"><span>Notizen</span><textarea name="notes" rows="2">${h(k.notes)}</textarea></label>
          <div class="field" data-k-todos><span>To-Dos zu dieser Reservierung / VA</span>
            ${o ? `${linked.length ? `<ul class="todo-mini">${linked.map((t) => `<li data-k-todo="${t.id}" tabindex="0"><span class="dot" style="background:${todoStatus(t).color}"></span><span class="t">${h(t.title || '(ohne Titel)')}</span><span class="d">${t.deadline ? fmtDate(t.deadline) : ''}</span></li>`).join('')}</ul>` : '<span class="muted small">noch keine</span>'}
              <button type="button" class="btn btn-ghost btn-sm" data-k-addtodo style="margin-top:6px">${ICON.plus} To-Do hinzufügen</button>`
              : '<span class="muted small">Nach dem Eintragen hier To-Dos hinzufügen.</span>'}</div>
          ${o ? `<div class="card-actions" style="margin:0"><button type="button" class="btn btn-danger btn-sm" data-k-del>${ICON.trash} Eintrag löschen</button></div>` : ''}`,
        submitLabel: o ? 'Speichern' : 'Eintragen',
        onSubmit: (v) => {
          const kindV = v.kind;
          const start = v.start, end = v.end && v.end >= v.start ? v.end : v.start;
          if (!start) { toast('Bitte ein Datum wählen'); return false; }
          // noch nicht hinzugefügten Namen im Eingabefeld mitnehmen
          const typed = $('[data-k-person]', dlg).value.trim();
          if (typed && !k.persons.includes(typed)) k.persons.push(typed);
          if (kindV === 'abwesenheit' && !k.persons.length) { toast('Bitte eintragen, wer abwesend ist'); return false; }
          if (kindV !== 'abwesenheit' && !v.title.trim()) { toast('Bitte einen Titel eintragen'); return false; }
          if (kindV === 'reservierung' && resMissing()) { alert('Für Reservierungen / VA bitte zuerst im Supabase „SQL Editor“ das Skript supabase/update-11.sql ausführen und die App neu laden.'); return false; }
          const cnt = parseInt(v.count, 10);
          const data = { kind: kindV, title: v.title.trim(), start, end, timeFrom: v.timeFrom || '', timeTo: v.timeFrom ? v.timeTo || '' : '',
            targets: k.targets, persons: k.persons, notes: v.notes.trim(), count: kindV === 'reservierung' && cnt > 0 ? cnt : '' };
          if (o) Object.assign(o, data);
          else S.data.termine.push({ id: S.uid('k'), createdAt: new Date().toISOString(), ...data });
          S.save();
          this.sel = start;
          const sd = new Date(start + 'T12:00:00');
          this.month = { y: sd.getFullYear(), m: sd.getMonth() };
          toast(o ? 'Gespeichert' : 'Eingetragen');
          if (location.hash.startsWith('#/kalender')) this.render($('#view-page'));
        },
      });
      const dlg = $('#dialog');
      const chips = (key) => {
        const box = $(`[data-k-chips="${key}"]`, dlg);
        const list = k[key];
        box.innerHTML = list.length ? list.map((x, i) => `<span class="chip-x">${h(key === 'targets' ? targetName(x) || '(gelöscht)' : x)}<button type="button" data-i="${i}" aria-label="entfernen">×</button></span>`).join('')
          : `<span class="muted small">${key === 'targets' ? 'keine' : 'niemand'}</span>`;
        $$('button', box).forEach((b) => b.onclick = () => { list.splice(+b.dataset.i, 1); chips(key); });
      };
      chips('targets'); chips('persons');
      const sel = $('[data-k-addtarget]', dlg);
      sel.onchange = () => { if (sel.value && !k.targets.includes(sel.value)) k.targets.push(sel.value); sel.value = ''; chips('targets'); };
      const inp = $('[data-k-person]', dlg);
      const addPerson = () => { const n = inp.value.trim(); if (n && !k.persons.includes(n)) k.persons.push(n); inp.value = ''; chips('persons'); };
      $('[data-k-padd]', dlg).onclick = addPerson;
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addPerson(); } });
      // Felder je nach Art: Abwesenheit braucht keine Uhrzeit, aber eine Person
      const kindSel = $('[name=kind]', dlg), endIn = $('[name=end]', dlg), startIn = $('[name=start]', dlg);
      const sync = () => {
        const abs = kindSel.value === 'abwesenheit';
        $('[name=count]', dlg).closest('.field').hidden = kindSel.value !== 'reservierung';
        $('[data-k-todos]', dlg).hidden = kindSel.value !== 'reservierung';
        $('[name=timeFrom]', dlg).closest('.field').hidden = abs;
        $('[name=timeTo]', dlg).closest('.field').hidden = abs;
        $('[data-k-plabel]', dlg).textContent = abs ? 'Wer ist abwesend? *' : 'Personen';
        $('[name=title]', dlg).placeholder = abs ? 'z. B. Urlaub, krank (optional)' : 'z. B. Wasser abstellen, Techniker kommt';
      };
      kindSel.addEventListener('change', sync); sync();
      startIn.addEventListener('change', () => { if (!endIn.value || endIn.value < startIn.value) endIn.value = startIn.value; });
      // To-Dos der Reservierung öffnen / anlegen (zurück zum Kalender)
      $$('[data-k-todo]', dlg).forEach((li) => li.onclick = () => { dlg.close(); location.hash = `#/todo/${li.dataset.kTodo}?${backParam('#/kalender')}`; });
      const addTodo = $('[data-k-addtodo]', dlg);
      if (addTodo) addTodo.onclick = () => { dlg.close(); location.hash = `#/todo/neu?ziel=termin:${o.id}&${backParam('#/kalender')}`; };
      const del = $('[data-k-del]', dlg);
      if (del) del.onclick = async () => {
        if (!await Ask.confirm(`„${terminTitle(o)}“ wirklich löschen?${S.todosOf('termin', o.id, true).length ? '\nDie To-Dos bleiben erhalten (als allgemeine To-Dos).' : ''}`)) return;
        S.deleteTermin(o.id); S.save(); dlg.close(); toast('Eintrag gelöscht');
        if (location.hash.startsWith('#/kalender')) this.render($('#view-page'));
      };
    },
  };

  const AirbnbView = {
    weeks: 9,
    render(root) {
      const units = S.airbnbs();
      const st = Airbnb.state;
      const t = new Date();
      const monday = new Date(t); monday.setDate(t.getDate() - ((t.getDay() + 6) % 7));
      const start = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
      const notice = {
        demo: '<p class="notice"><strong>Testmodus:</strong> Die Belegung ist erfunden. In der echten App kommt sie live aus den airbnb-Kalendern.</p>',
        missing: `<p class="notice"><strong>Einmal einrichten:</strong> Die Supabase-Funktion <code>airbnb-kalender</code> fehlt noch. Anleitung in <code>SETUP.md</code> (Abschnitt „Airbnb-Kalender einrichten“).</p>`,
        needsUpdate: '<p class="notice"><strong>Datenbank-Update nötig:</strong> bitte <code>supabase/update-7.sql</code> im Supabase „SQL Editor“ ausführen und die App neu laden.</p>',
        error: `<p class="notice"><strong>Kalender konnten nicht geladen werden:</strong> ${h(Airbnb.error)}</p>`,
      }[st] || '';
      root.innerHTML = `
        <div class="page">
          <div class="page-head">
            <h1>airbnb</h1>
            <button class="btn btn-ghost" id="ab-refresh">${st === 'loading' ? 'Lädt …' : 'Aktualisieren'}</button>
          </div>
          <p class="muted small" style="margin-top:-6px">Belegung aus den airbnb-Kalendern (ohne Gästedaten)${Airbnb.fetchedAt ? ` · Stand ${new Date(Airbnb.fetchedAt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr` : ''}. airbnb aktualisiert die Kalender mit einigen Stunden Verzögerung.</p>
          ${notice}
          ${units.length ? `
          <div class="ab-cards">${units.map((o) => {
            const occ = Airbnb.occupancyPct(o, t.getFullYear(), t.getMonth());
            const open = S.todosOf('place', o.id).length;
            return `<a class="ab-card" href="#/karte/place/${o.id}">
              ${Airbnb.tileHtml(o)}
              <div class="ab-info"><strong>${h(o.name)}</strong>
                <span class="muted small">${h(S.PLACE_KINDS[o.kind].label)}</span>
                ${window.Waechter ? Waechter.chipHtml(o.id) : ''}
                ${window.Klima ? Klima.chipHtml(o.id) : ''}
                ${Airbnb.errors[o.id] ? `<span class="small warn">${h(Airbnb.errors[o.id])}</span>` : ''}
                ${!o.icalUrl ? '<span class="small muted">kein Kalender-Link hinterlegt</span>' : ''}
                ${occ !== null ? `<span class="muted small">${occ} % belegt im ${['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][t.getMonth()]}</span>` : ''}
                ${open ? `<span class="small warn">${open} offene${open > 1 ? '' : 's'} To-Do${open > 1 ? 's' : ''}</span>` : ''}</div></a>`;
          }).join('')}</div>
          <section class="card span-all" style="margin-top:14px">
            <div class="card-title-row"><h2>Belegung der nächsten ${this.weeks} Wochen</h2>
              <div class="cal-legend"><span><i class="n-res"></i>belegt</span><span><i class="n-blk"></i>geblockt</span><span><i class="free"></i>frei</span></div></div>
            ${Airbnb.timelineHtml(units, start, this.weeks * 7)}
          </section>` : '<p class="muted">Noch keine Ferienunterkunft angelegt. Auf der Map unter „Bearbeiten“ → „+ Ort“ eine Unterkunft (Londonbus, Glampingzelt, Bäckerwagen …) anlegen.</p>'}
        </div>`;
      $('#ab-refresh', root).onclick = () => Airbnb.load(true);
      Airbnb.load();
      loadPlacePhotos();
    },
  };

  // Angefangene Bearbeitung (Parzelle/Kasten/To-Do bearbeiten, laufende Ablesung) bleibt erhalten,
  // wenn man über die Reiter unten/oben woanders hingeht: die Seite wird samt Eingaben beiseitegelegt
  // und beim nächsten Tippen auf denselben Reiter genau so wieder gezeigt.
  const PageKeep = {
    store: {},          // Reiter → { hash, frag, scroll }
    cur: null,          // { hash, nav } der gerade gezeigten Seite
    leaving: false,     // Reiter-Wechsel angestoßen
    editRe: /^#\/(neu|todo\/|parzelle\/[^/]+\/bearbeiten|kasten\/)/,
    dirty(hash) {
      const vp = $('#view-page');
      if (!vp || vp.hidden) return false;
      return this.editRe.test(hash) || !!$('.is-reading', vp) || (/^#\/ablesung/.test(hash) && Object.keys(Ablesung.draft).length > 0);
    },
    kept(prefix) { return Object.values(this.store).some((c) => c.hash.startsWith(prefix)); },
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('.tabbar a[data-nav]');
    if (!a) return;
    const nav = a.dataset.nav;
    if (PageKeep.cur && PageKeep.cur.nav !== nav && PageKeep.dirty(PageKeep.cur.hash)) PageKeep.leaving = true;
    const c = PageKeep.store[nav];
    if (c && location.hash !== c.hash) { e.preventDefault(); location.hash = c.hash; }
  }, true);

  function route() {
    const raw = location.hash.replace(/^#\/?/, '') || 'karte';
    const [path, query] = raw.split('?');
    const parts = path.split('/');
    const params = new URLSearchParams(query || '');
    const viewMap = $('#view-karte');
    const viewPage = $('#view-page');
    const nav = { karte: 'karte', kalender: 'kalender', kartei: 'kartei', parzelle: 'kartei', neu: 'kartei', todos: 'todos', todo: 'todos', airbnb: 'airbnb', technik: 'technik', kasten: 'technik', ablesung: 'technik', verbrauch: 'technik', auslastung: 'technik', daten: 'daten' }[parts[0]] || 'karte';
    $$('.tabbar a').forEach((a) => a.classList.toggle('is-active', a.dataset.nav === nav));
    // Seite mit angefangener Bearbeitung beiseitelegen bzw. zurückholen (siehe PageKeep)
    const hashNow = location.hash || '#/karte';
    if (PageKeep.leaving && PageKeep.cur) {
      const frag = document.createDocumentFragment();
      const sc = viewPage.scrollTop;
      while (viewPage.firstChild) frag.appendChild(viewPage.firstChild);
      PageKeep.store[PageKeep.cur.nav] = { hash: PageKeep.cur.hash, frag, scroll: sc };
    }
    PageKeep.leaving = false;
    const kept = PageKeep.store[nav];
    if (kept) {
      delete PageKeep.store[nav];
      if (kept.hash === hashNow && nav !== 'karte') {
        if (MapView.mode) MapView.cancelMode();
        viewMap.hidden = true;
        viewPage.hidden = false;
        viewPage.replaceChildren(kept.frag);
        viewPage.scrollTop = kept.scroll;
        PageKeep.cur = { hash: hashNow, nav };
        return;
      }
    }
    PageKeep.cur = { hash: hashNow, nav };

    if (nav === 'karte') {
      viewPage.hidden = true;
      viewMap.hidden = false;
      MapView.invalidate();
      const [, type, id] = parts;
      if (type && id && ['parcel', 'box', 'tank', 'place'].includes(type)) {
        const changed = !MapView.selected || MapView.selected.id !== id;
        MapView.select(type, id, { focus: changed });
        MapUI.showPanel(type, id);
      } else {
        MapView.select(null);
        MapUI.hidePanel();
      }
      document.title = 'Map · Platzverwaltung';
      return;
    }

    // Seite verlassen → laufende Kartenmodi abbrechen
    if (MapView.mode) MapView.cancelMode();
    viewMap.hidden = true;
    viewPage.hidden = false;
    viewPage.scrollTop = 0;
    const titles = { kalender: 'Kalender', airbnb: 'airbnb', todos: 'To-Dos', todo: 'To-Do', kasten: 'Stromkasten', kartei: 'Mieter', parzelle: 'Parzelle', neu: 'Neue Parzelle', technik: 'Infrastruktur', ablesung: 'Ablesung', verbrauch: 'Verbrauch', auslastung: 'Auslastung', daten: 'Einstellungen' };
    document.title = `${titles[parts[0]] || ''} · Platzverwaltung`;

    MoneyLock.editHook = null;
    switch (parts[0]) {
      case 'kalender': Kalender.render(viewPage); break;
      case 'kartei': Kartei.render(viewPage); break;
      case 'parzelle':
        if (parts[2] === 'bearbeiten') Edit.render(viewPage, parts[1]);
        else Detail.render(viewPage, parts[1]);
        break;
      case 'neu': Edit.render(viewPage, null); break;
      case 'todos': Todos.render(viewPage, params); break;
      case 'airbnb': AirbnbView.render(viewPage); break;
      case 'todo': TodoEdit.render(viewPage, parts[1] === 'neu' ? null : parts[1], params); break;
      case 'technik': if (parts[1] === 'wasser') Wasser.renderTech(viewPage); else Technik.render(viewPage, parts[1] === 'gas' ? 'gas' : 'strom'); break;
      case 'kasten': BoxEdit.render(viewPage, parts[1]); break;
      case 'ablesung': Ablesung.render(viewPage, params); break;
      case 'verbrauch': Verbrauch.render(viewPage); break;
      case 'auslastung': Auslastung.render(viewPage); break;
      case 'daten': Daten.render(viewPage); break;
      default: location.hash = '#/karte';
    }
  }

  // Navigieren – auch wenn der Hash gleich bleibt, wird neu gerendert
  function go(hash) {
    if (location.hash === hash) route(); else location.hash = hash;
  }

  /* ---------- Speicherstatus ---------- */

  function renderSync() {
    const el = $('#sync-status');
    el.hidden = false;
    el.onclick = null;
    if (S.mode === 'local') {
      el.className = 'sync is-local is-ok';
      el.innerHTML = '<span>Testmodus</span>';
      el.title = 'Lokaler Testmodus: Daten nur in diesem Browser';
      return;
    }
    const st = S.sync.state;
    // Normalfall (alles gespeichert) braucht keine Anzeige – nur "Speichert …" und Fehler
    if (st !== 'saving' && st !== 'error') { el.hidden = true; return; }
    el.className = 'sync' + (st === 'saving' ? ' is-saving' : st === 'error' ? ' is-error' : ' is-ok');
    el.innerHTML = `<span>${st === 'saving' ? 'Speichert …' : st === 'error' ? 'Nicht gespeichert' : 'Gespeichert'}</span>`;
    el.setAttribute('aria-label', el.textContent);
    el.title = st === 'error' ? `Fehler: ${S.sync.error} – antippen zum erneuten Versuch` : 'Alle Änderungen sind in der Datenbank gespeichert';
    if (st === 'error') el.onclick = () => S.retry();
    // Fehlende Spalten → Datenbank-Update (supabase/update-2.sql) noch nicht ausgeführt
    if (st === 'error' && /column|schema cache/i.test(S.sync.error) && !renderSync.warned) {
      renderSync.warned = true;
      alert('Die Datenbank muss aktualisiert werden, bevor neue Felder gespeichert werden können.\n\n'
        + 'Bitte im Supabase „SQL Editor“ das neueste Update-Skript aus dem Ordner supabase/ ausführen und danach erneut speichern.\n\n'
        + `Technische Meldung: ${S.sync.error}`);
    }
  }

  // Cloud: beim Zurückkehren zur App den neuesten Stand holen (z. B. Änderungen vom anderen Gerät)
  async function refreshIfIdle() {
    if (S.mode !== 'cloud' || S.hasPending || S.sync.state === 'error') return;
    if (Date.now() - S.lastFetch < 30000) return;
    if (/^#\/(neu|todo\/|parzelle\/[^/]+\/bearbeiten)/.test(location.hash)) return;
    if (Object.keys(Ablesung.draft).length || MapView.mode || $('#dialog').open || ($('#ask') && $('#ask').open)) return;
    if ($('#view-page .is-reading') || /^#\/kasten\//.test(location.hash)) return;
    try {
      if (!(await S.refresh())) return;
      MapView.render();
      renderTodoBadge();
      route();
    } catch (e) {
      console.warn('Aktualisieren fehlgeschlagen', e);
    }
  }

  // kleines Wetter-Symbol oben links auf der Map (antippen → Kalender)
  function renderMapWeather() {
    const el = $('#map-wx');
    if (!el || !window.Wetter || !Wetter.data) return;
    const c = Wetter.data.current;
    const [ic, txt] = Wetter.kind(c.code);
    el.innerHTML = `${Wetter.icon(ic)}<strong>${deg0(c.temp)}°</strong>`;
    el.title = `${txt}, Wind ${deg0(c.wind)} km/h – Vorhersage im Kalender`;
    el.hidden = false;
  }

  // Stromwächter: rote/gelbe Leiste oben, solange ein Problem besteht; bei neuen Alarmen zusätzlich ein Fenster
  const ALARM_SEEN = 'wch-alarm-gesehen';
  function renderAlarms() {
    const bar = $('#wd-alarm');
    if (!bar) return;
    const list = window.Waechter ? Waechter.alarms() : [];
    // Frost angekündigt und Sommerwasser-Hähne noch offen
    const frost = Wasser.frostDay();
    const offen = frost && S.data ? S.schaechte().filter((o) => Wasser.frostOpen(o).length) : [];
    if (offen.length) {
      list.push({ id: offen[0].id, key: `frost:${frost.date}`, level: 'warn', name: `Frost am ${fmtDate(frost.date)} (${Math.round(frost.min)} °C)`, href: '#/technik/wasser',
        text: `Sommerwasser abdrehen – noch offen: ${offen.map((o) => `${Wasser.title(o)} (${Wasser.frostOpen(o).map((x) => S.hahnLabel(o, x)).join(', ')})`).join('; ')}` });
    }
    TankLevel.warnings().forEach(({ t, st }) => list.push({ id: t.id, key: `tank:${t.id}:${st.last.datum}`, level: 'warn',
      name: `Gastank ${t.nr}`, href: '#/technik/gas', text: st.warn }));
    bar.hidden = !list.length;
    bar.className = `wd-alarm${list.some((a) => a.level === 'alarm') ? ' is-alarm' : ''}`;
    bar.innerHTML = list.map((a) => `<a href="${a.href || `#/karte/place/${a.id}`}"><strong>${h(a.name)}:</strong> ${h(a.text)}</a>`).join('');
    // Fenster nur für Alarme (rot), die auf diesem Gerät noch nicht bestätigt wurden
    let seen = [];
    try { seen = JSON.parse(sessionStorage.getItem(ALARM_SEEN) || '[]'); } catch (e) { /* egal */ }
    const active = new Set(list.map((a) => a.key));
    seen = seen.filter((k) => active.has(k));                    // behobene vergessen → kommt wieder, falls erneut
    const fresh = list.filter((a) => a.level === 'alarm' && !seen.includes(a.key));
    try { sessionStorage.setItem(ALARM_SEEN, JSON.stringify(seen)); } catch (e) { /* egal */ }
    const dlg = $('#dialog');
    if (!fresh.length || dlg.open) return;
    dlg.innerHTML = `<div class="wd-popup">
        <h2>Achtung</h2>
        ${fresh.map((a) => `<p><strong>${h(a.name)}</strong><br>${h(a.text)}</p>`).join('')}
        <div class="dialog-actions">
          <button type="button" class="btn btn-ghost" data-ok>Verstanden</button>
          <button type="button" class="btn" data-go>Zum ${h(fresh[0].name)}</button>
        </div></div>`;
    const ack = () => { try { sessionStorage.setItem(ALARM_SEEN, JSON.stringify([...seen, ...fresh.map((a) => a.key)])); } catch (e) { /* egal */ } dlg.close(); };
    $('[data-ok]', dlg).onclick = ack;
    $('[data-go]', dlg).onclick = () => { ack(); location.hash = `#/karte/place/${fresh[0].id}`; };
    dlg.addEventListener('cancel', ack, { once: true });
    dlg.showModal();
  }

  /* ---------- Start ---------- */

  async function start() {
    if (window.Cloud && Cloud.enabled) {
      await Auth.ensure();
      Auth.loading('Daten werden geladen …');
      for (;;) {
        try { await S.init(); break; } catch (e) {
          console.error(e);
          if (!await Ask.confirm(`Daten konnten nicht geladen werden:\n${e.message || e}\n\nErneut versuchen?`)) return;
        }
      }
      Auth.hide();
    } else {
      await S.init();
    }

    S.ensurePlanPlaces();
    MapUI.init();
    S.onSync(renderSync);
    renderSync();
    MoneyLock.schedule();

    // Änderungen an den Daten → sichtbare Ansicht aktualisieren
    S.onChange(() => {
      MapView.render();
      const sel = MapView.selected;
      if (!$('#view-karte').hidden && sel) MapUI.showPanel(sel.type, sel.id);
      if (!$('#view-page').hidden && location.hash.startsWith('#/technik/wasser')) { if (!$('#dialog').open) Wasser.renderTech($('#view-page')); }
      else if (!$('#view-page').hidden && location.hash.startsWith('#/technik') && !$('#view-page .is-reading')) Technik.render($('#view-page'), location.hash.startsWith('#/technik/gas') ? 'gas' : 'strom');
      if (!$('#view-page').hidden && location.hash.startsWith('#/todos')) Todos.renderList();
      if (!$('#view-page').hidden && location.hash.startsWith('#/kalender') && !$('#dialog').open) Kalender.render($('#view-page'));
      renderTodoBadge();
      renderAlarms();
    });
    renderTodoBadge();

    // Airbnb-Belegung: beim Start, beim Zurückkehren zur App und alle 30 Minuten
    Airbnb.onChange(() => {
      MapView.render();
      const sel = MapView.selected;
      if (!$('#view-karte').hidden && sel && sel.type === 'place') MapUI.showPanel('place', sel.id);
      if (location.hash.startsWith('#/airbnb')) AirbnbView.render($('#view-page'));
      if (location.hash.startsWith('#/kalender')) Kalender.renderGrid();
    });
    Airbnb.load();
    // Wetter (Reiter Kalender + kleines Symbol auf der Map), alle 30 Minuten auffrischen
    Wetter.onChange(() => {
      renderMapWeather();
      sommerwasserCheck();
      renderAlarms();
      MapView.render();
      if (location.hash.startsWith('#/technik/wasser') && !$('#dialog').open) Wasser.renderTech($('#view-page'));
      if (location.hash.startsWith('#/kalender')) { Kalender.renderWeather(); Kalender.renderGrid(); Kalender.renderAgenda(); }
    });
    Wetter.load();
    setInterval(() => Wetter.load(), 30 * 60000);
    // Gastank-Prognose: Tagestemperaturen (Archiv + Vorhersage), danach Warnungen/Erinnerungen neu rechnen
    if (window.HeatDays) {
      HeatDays.onChange(() => {
        tankReminderCheck();
        renderAlarms();
        MapView.render();
        const sel = MapView.selected;
        if (!$('#view-karte').hidden && sel && sel.type === 'tank') MapUI.showPanel('tank', sel.id);
        if (!$('#view-page').hidden && location.hash.startsWith('#/technik/gas') && !$('#view-page .is-reading')) Technik.render($('#view-page'), 'gas');
      });
      heatDaysLoad();
      setInterval(heatDaysLoad, 6 * 3600000);
      tankReminderCheck();
    }
    Feiertage.onChange(() => { if (location.hash.startsWith('#/kalender')) { Kalender.renderGrid(); Kalender.renderAgenda(); } });
    // Stromwächter (Hue): Zustand laden, alle 2 Minuten und beim Zurückkehren zur App auffrischen
    Waechter.onChange(() => {
      renderAlarms();
      MapView.render();
      const sel = MapView.selected;
      if (!$('#view-karte').hidden && sel && sel.type === 'place') MapUI.showPanel('place', sel.id);
      if (location.hash.startsWith('#/airbnb')) AirbnbView.render($('#view-page'));
    });
    Waechter.handleReturn(toast);
    // Microsoft To Do: Rücksprung nach der Anmeldung, Zustand für den Reiter Einstellungen
    MsTodo.handleReturn(toast);
    const msLoad = () => MsTodo.load().then(() => { if (location.hash.startsWith('#/daten') && !$('#dialog').open) Daten.render($('#view-page')); });
    msLoad();
    S.onSync(() => { if (S.mode === 'cloud' && !MsTodo.syncedOnce) { MsTodo.syncedOnce = true; msLoad(); } });
    Waechter.load();
    setInterval(() => { if (document.visibilityState === 'visible') Waechter.load(); }, 2 * 60000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') Waechter.load(); });
    // Heizung (Klimaanlagen über Tuya): Zustand aus der Datenbank, alle 5 Minuten auffrischen
    // (die Funktion "klima" liest die Geräte stündlich; „Aktualisieren“ fragt sofort ab)
    Klima.onChange(() => {
      const sel = MapView.selected;
      if (!$('#view-karte').hidden && sel && sel.type === 'place') MapUI.showPanel('place', sel.id);
      if (location.hash.startsWith('#/airbnb')) AirbnbView.render($('#view-page'));
    });
    Klima.load();
    setInterval(() => { if (document.visibilityState === 'visible') Klima.load(); }, 5 * 60000);
    S.onSync(() => { if (S.mode === 'cloud' && !Klima.syncedOnce) { Klima.syncedOnce = true; Klima.load(); } });
    // Daten erst nach dem Start aus der Cloud geladen? Dann Kalender sofort nachholen
    S.onSync(() => { if (!Airbnb.fetchedAt && S.airbnbs().length) Airbnb.load(); sommerwasserCheck(); });
    S.onSync(() => { if (S.mode === 'cloud' && !Waechter.syncedOnce) { Waechter.syncedOnce = true; Waechter.load(); } });
    loadPlacePhotos();
    setInterval(() => { if (document.visibilityState === 'visible') loadPlacePhotos(); }, 5 * 60000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') loadPlacePhotos(); });
    setInterval(() => Airbnb.load(true), 30 * 60000);

    window.addEventListener('hashchange', route);
    window.addEventListener('resize', () => MapView.invalidate());
    window.addEventListener('online', () => S.retry());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { refreshIfIdle(); Airbnb.load(); } });
    window.addEventListener('beforeunload', (e) => {
      if (S.hasPending) { e.preventDefault(); e.returnValue = ''; }   // Ablese-Entwürfe sind im Gerät gesichert
    });
    route();
    if (Daten.planDiff() && !sessionStorage.getItem('wch-plan-hint')) {
      try { sessionStorage.setItem('wch-plan-hint', '1'); } catch (_) { /* egal */ }
      setTimeout(() => toast('Neue Parzellennummern im Lageplan – unter „Einstellungen“ übernehmen'), 800);
    }
  }

  start();
})();
