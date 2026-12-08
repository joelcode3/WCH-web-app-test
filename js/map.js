/*
 * Interaktive Karte (Leaflet mit Bild-Lageplan, ohne Geo-Koordinaten).
 */
(function () {
  'use strict';

  const cfg = window.APP_CONFIG.map;
  const H = cfg.height, W = cfg.width;

  const toLL = ([x, y]) => L.latLng(H - y, x);
  // Parzellennummern: Größe in Pixeln bei Zoomstufe 0, Unter-/Obergrenze
  const LABEL_BASE = 10, LABEL_MIN = 3.5, LABEL_MAX = 14, LABEL_FONT = 10; // LABEL_FONT = CSS-Grundgröße
  const HOVER = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const fromLL = (ll) => [Math.round(ll.lng), Math.round(H - ll.lat)];

  function centroid(geometry) {
    let x = 0, y = 0;
    geometry.forEach((p) => { x += p[0]; y += p[1]; });
    return [x / geometry.length, y / geometry.length];
  }

  // Ebene, deren Inhalt in Kartenpixeln der letzten Zoomstufe liegt. Während Zoom-/Wischgesten
  // wird sie nur als Ganzes per CSS-Transform skaliert (eine einzige Grafikebene statt vieler
  // Einzelelemente) – erst am Ende einer Geste wird einmal neu positioniert.
  const ScaleLayer = L.Layer.extend({
    options: { pane: 'overlayPane', className: '' },
    initialize(options, draw) { L.setOptions(this, options); this._draw = draw; },
    onAdd() {
      this._el = L.DomUtil.create('div', 'scale-layer ' + this.options.className, this.getPane());
      // bei Zoom-Animationen (Knöpfe +/−) wie Parzellen und Symbole sanft mitgleiten statt zu springen
      if (this._map._zoomAnimated) L.DomUtil.addClass(this._el, 'leaflet-zoom-animated');
      this._reset();
    },
    onRemove() { L.DomUtil.remove(this._el); this._el = null; },
    getEvents() {
      const ev = { viewreset: this._reset, zoomend: this._reset, zoom: this._onZoom };
      if (this._map._zoomAnimated) ev.zoomanim = this._onAnimZoom;
      return ev;
    },
    redraw() { if (this._map && this._el) this._reset(); },
    _reset() {
      const map = this._map;
      this._zoom = map.getZoom();
      this._originLL = map.layerPointToLatLng([0, 0]);
      L.DomUtil.setTransform(this._el, L.point(0, 0), 1);
      this._draw(this._el, map, this._zoom);
    },
    _onZoom() { this._updateTransform(this._map.getCenter(), this._map.getZoom()); },
    _onAnimZoom(e) { this._updateTransform(e.center, e.zoom); },
    _updateTransform(center, zoom) {
      const map = this._map;
      L.DomUtil.setTransform(this._el, map._latLngToNewLayerPoint(this._originLL, zoom, center), map.getZoomScale(zoom, this._zoom));
    },
  });

  // Überlappende Schildchen: das unter der Maus/dem Finger kommt ganz nach vorne,
  // damit ein halb verdecktes (z. B. W-11 unter W-12) vollständig sichtbar und anklickbar wird
  function raiseOnHover(m) {
    const base = m.options.zIndexOffset || 0;
    const up = () => m.setZIndexOffset(base + 5000);
    const down = () => m.setZIndexOffset(base);
    m.on('mouseover', up); m.on('mouseout', down);
    m.on('add', () => { const el = m.getElement(); if (el) el.addEventListener('touchstart', up, { passive: true }); });
  }

  const MapView = {
    map: null,
    colorMode: 'status',   // 'status' | 'supply'
    // Ebenen & Symbole zum An-/Abwählen
    show: { boxes: true, tanks: true, places: true, airbnb: true, wasser: true, todos: true, aerial: false, ww: false, dogs: false, persons: false, miet: false, pacht: false },
    // Beim Zeichnen auf rechte Winkel einrasten? Standard: Freiform; Wahl wird gemerkt
    snap: (() => { try { return localStorage.getItem('wch-snap') === '1'; } catch (_) { return false; } })(),
    editMode: false,
    selected: null,        // { type: 'parcel'|'box'|'tank'|'place', id }
    selHahn: null,         // Wasserschacht: hervorgehobener Absperrhahn (dessen Bereich kräftiger)
    mode: null,            // null | { kind: 'draw', points, onDone, onCancel } | { kind: 'place', onDone, onCancel }
    handlers: {},          // onSelect(type, id), onClear(), onModeChange()

    init(el, handlers) {
      this.handlers = handlers;
      const bounds = L.latLngBounds([0, 0], [H, W]);
      this.map = L.map(el, {
        crs: L.CRS.Simple,
        minZoom: -3,
        maxZoom: 2,
        zoomSnap: 0,
        zoomDelta: 1,
        scrollWheelZoom: false,   // eigene Steuerung: Mausrad zoomt, Trackpad verschiebt (s. _initWheel)
        attributionControl: false,
        maxBounds: bounds.pad(0.5),       // wird je Zoomstufe angepasst (_updateBounds)
        maxBoundsViscosity: 1,
        doubleClickZoom: false,
      });
      // Hintergrund (Plan oder Luftbild) als skalierende Ebene
      this.map.createPane('bg').style.zIndex = 150;
      this.bgLayer = new ScaleLayer({ pane: 'bg', className: 'bg-layer' }, (el, map) => {
        const src = this.show.aerial && cfg.aerial ? cfg.aerial : cfg.url;
        let img = el.firstChild;
        if (!img) { img = L.DomUtil.create('img', 'bg-img', el); img.alt = ''; img.draggable = false; }
        if (img.getAttribute('src') !== src) img.setAttribute('src', src);
        const tl = map.latLngToLayerPoint(bounds.getNorthWest()), br = map.latLngToLayerPoint(bounds.getSouthEast());
        Object.assign(img.style, { left: tl.x + 'px', top: tl.y + 'px', width: (br.x - tl.x) + 'px', height: (br.y - tl.y) + 'px' });
      }).addTo(this.map);
      // Parzellennummern als eine skalierende Ebene (über den Flächen, unter den Symbolen)
      this.map.createPane('labels').style.zIndex = 450;
      this._labels = [];
      this.labelLayer = new ScaleLayer({ pane: 'labels', className: 'label-layer' }, (el, map, zoom) => {
        this._updateLabelClass(zoom);
        el.innerHTML = this._labels.map((l) => {
          const pt = map.latLngToLayerPoint(l.ll);
          return `<div class="parcel-label" data-id="${l.id}" style="left:${pt.x.toFixed(1)}px;top:${pt.y.toFixed(1)}px">${l.html}</div>`;
        }).join('');
      }).addTo(this.map);
      // eigener SVG-Renderer, damit Farbverläufe (zweifarbige Parzellen) definiert werden können
      // Parzellen (und Bereiche) in einer eigenen, untersten Ebene direkt über dem Plan – alles andere liegt darüber.
      // Feste Ebene statt der gemeinsamen overlayPane: Safari zeichnete sonst teils Parzellen über Tanks/Kästen.
      const pp = this.map.createPane('parcelPane');
      pp.style.zIndex = 300;
      this.renderer = L.svg({ padding: 0.5, pane: 'parcelPane' });
      this.bounds = bounds;
      this.fit();

      this.layers = {
        links: L.layerGroup().addTo(this.map),
        parcels: L.layerGroup().addTo(this.map),
        areas: L.layerGroup().addTo(this.map),     // Bereiche der Absperrhähne (nur beim gewählten Wasserschacht)
        tanks: L.layerGroup().addTo(this.map),
        boxes: L.layerGroup().addTo(this.map),
        places: L.layerGroup().addTo(this.map),
        draw: L.layerGroup().addTo(this.map),
      };

      this.map.on('zoomend', () => { this._updateBounds(); this._updateLineWeights(); });
      this.map.on('zoom', () => this._updatePinScale(this.map.getZoom()));
      this.map.on('zoomanim', (e) => this._updatePinScale(e.zoom));
      this.map.on('click', (e) => this._onMapClick(e));
      this.map.on('mousemove', (e) => this._onMouseMove(e));
      this._initWheel(el);

      this.render();
    },

    fit() {
      this._updateMinZoom();
      this.map.fitBounds(this.bounds, { padding: [8, 8] });
    },

    // Weiter rauszoomen als "ganzer Plan sichtbar" ist nicht nötig
    _updateMinZoom() {
      const size = this.map.getSize();
      if (!size.x || !size.y) return;
      const z = this.map.getBoundsZoom(this.bounds, false, L.point(16, 16));
      if (Math.abs(z - this.map.getMinZoom()) > 0.001) this.map.setMinZoom(z);
      this._updateBounds();
    },

    // Verschieben: jeder Rand des Plans darf bis zur Bildschirmmitte gezogen werden
    // (Kartenrand je nach Zoomstufe um eine halbe Bildschirmbreite/-höhe erweitert)
    _updateBounds() {
      const size = this.map.getSize();
      if (!size.x || !size.y) return;
      const k = Math.pow(2, this.map.getZoom());
      const px = size.x / 2 / k, py = size.y / 2 / k;
      this.map.setMaxBounds(L.latLngBounds([-py, -px], [H + py, W + px]));
    },

    invalidate() {
      if (!this.map) return;
      const first = !this._sized;
      this.map.invalidateSize();
      if (this.map.getSize().x > 0) this._updateMinZoom();
      if (first && this.map.getSize().x > 0) { this._sized = true; this.fit(); }
    },

    // Beschriftung proportional zur Karte (wie aufgedruckt). Skaliert per CSS-Transform:
    // kein Neu-Layout der Beschriftungen → flüssiges Zoomen.
    _updateLabelClass(zoom) {
      const z = zoom === undefined ? this.map.getZoom() : zoom;
      const c = this.map.getContainer();
      const px = Math.min(LABEL_MAX, LABEL_BASE * Math.pow(2, z));
      // Grundgröße je Zoomstufe; während einer Geste skaliert die ganze Ebene mit
      c.style.setProperty('--lbl-s', (px / LABEL_FONT).toFixed(3));
      this._updatePinScale(z);
      const flags = { 'labels-hidden': px < LABEL_MIN, 'labels-small': z < -0.4, 'labels-tiny': z < -1.1 };
      Object.entries(flags).forEach(([cls, on]) => { if (c.classList.contains(cls) !== on) c.classList.toggle(cls, on); });
    },

    // Größe von Kästen, Tanks und Unterkünften – bei jedem Zoom-Schritt (nur die Symbol-Ebene,
    // nicht die Beschriftungen → kein Ruckeln, kein Sprung am Ende des Zooms)
    _updatePinScale(z) {
      const pane = this.map.getPane('markerPane');
      // Kästen/Tanks: ab Zoom 0.5 volle Größe, darunter kleiner (mind. 28 %)
      const pin = Math.max(0.28, Math.min(1, 0.55 * Math.pow(2, z * 0.8) + 0.05)).toFixed(3);
      // Unterkünfte in Originalgröße (1 Kartenpixel = 0,2 m), beim Rauszoomen nicht kleiner als 40 %
      const unit = Math.max(0.4, Math.pow(2, z)).toFixed(3);
      if (pane._pinS !== pin) { pane.style.setProperty('--pin-s', pin); pane._pinS = pin; }
      if (pane._unitS !== unit) { pane.style.setProperty('--unit-s', unit); pane._unitS = unit; }
    },

    // Linienstärke der Hervorhebung (Umrandung zugehöriger Parzellen, Verbindungslinien) beim Rauszoomen dünner,
    // sonst verschmelzen die Ränder mit den Nachbarparzellen
    _lineScale(z) { return Math.max(0.4, Math.min(1, Math.pow(2, (z - 0.5) * 0.7))); },
    _w(base) { return Math.max(1, +(base * this._lineScale(this.map ? this.map.getZoom() : 0)).toFixed(2)); },
    _updateLineWeights() {
      (this._scaled || []).forEach(([layer, base]) => { if (layer._map) layer.setStyle({ weight: this._w(base) }); });
    },

    parcelColor(p) {
      if (this.colorMode === 'supply') return Store.SUPPLY[Store.supplyOf(p)].color;
      return (Store.STATUS[p.status] || Store.STATUS.leer).color;
    },

    // Welche Parzellen gehören zum aktuell ausgewählten Kasten / Tank?
    _linkedParcelIds() {
      const s = this.selected;
      if (!s) return new Set();
      if (s.type === 'box') return new Set(Store.metersInBox(s.id).map((m) => m.parcelId));
      if (s.type === 'tank') return new Set(Store.parcelsOnTank(s.id).map((p) => p.id));
      return new Set();
    },

    render() {
      if (!this.map) return;
      const L_ = this.layers;
      L_.parcels.clearLayers();
      const labels = [];
      L_.boxes.clearLayers();
      L_.tanks.clearLayers();
      L_.links.clearLayers();
      L_.places.clearLayers();
      L_.areas.clearLayers();
      this._scaled = [];
      const todoCounts = this.show.todos ? Store.openTodoCounts() : new Map();
      this._todoCounts = todoCounts;
      const todoDot = (type, id) => { const n = todoCounts.get(`${type}:${id}`); return n ? `<b class="pin-todo" title="${n} offene To-Do${n > 1 ? 's' : ''}">${n}</b>` : ''; };

      const linked = this._linkedParcelIds();
      const sel = this.selected;
      const dimOthers = sel && (sel.type === 'box' || sel.type === 'tank');
      // Parzelle gewählt: zugehörige Stromkästen (auch Sicherung bei Zähler im Haus) und Gastank hervorheben
      const selParcel = sel && sel.type === 'parcel' ? Store.parcel(sel.id) : null;
      const parcelBoxes = new Set(selParcel ? Store.metersOf(selParcel.id).map((m) => Store.feedBoxOf(m)).filter(Boolean).map((b) => b.id) : []);
      const parcelTank = selParcel && selParcel.gas === 'tank' ? selParcel.gasTankId : '';
      // Farbe der Hervorhebung: Stromkasten gelb/orange, Gastank türkis wie das Gastank-Schildchen
      const linkColor = sel && sel.type === 'tank' ? '#8fdcbc' : '#e0a526';

      Store.data.parcels.forEach((p) => {
        if (!p.geometry || p.geometry.length < 3) return;
        const isSel = sel && sel.type === 'parcel' && sel.id === p.id;
        const isLinked = linked.has(p.id);
        const color = this.parcelColor(p);
        const split = this.colorMode === 'status' && Store.movingOut(p);
        // Satellitenbild: keine Füllung, nur eine einheitliche Umrandung (gewählte/zugehörige Parzellen gelb hervorgehoben)
        const aerial = this.show.aerial;
        const poly = L.polygon(p.geometry.map(toLL), aerial ? {
          renderer: this.renderer,
          color: isSel ? '#ffd54a' : isLinked ? linkColor : '#ffffff',
          weight: isSel ? 4 : isLinked ? this._w(2.6) : 2,
          opacity: isSel || isLinked ? 1 : 0.9,
          fillColor: '#ffffff',
          fillOpacity: 0,
          parcelId: p.id,
        } : {
          renderer: this.renderer,
          color: isSel ? '#1b2a1e' : isLinked ? linkColor : '#ffffff',
          weight: isSel ? 4 : isLinked ? this._w(2.6) : 1.5,
          fillColor: split ? `url(#split-${p.status})` : color,
          fillOpacity: dimOthers && !isLinked ? 0.25 : 0.8,
          dashArray: Store.isFree(p) ? '5 4' : null,
          parcelId: p.id,
        });

        if (isLinked) this._scaled.push([poly, 2.6]);
        poly.on('click', (e) => {
          if (this.mode && this.mode.kind === 'pick') {
            L.DomEvent.stopPropagation(e);
            const done = this.mode.onDone;
            this._endMode();
            done(p.id);
            return;
          }
          if (this.mode) return; // Klick geht an die Karte (Zeichnen/Platzieren)
          L.DomEvent.stopPropagation(e);
          this.handlers.onSelect('parcel', p.id);
        });
        if (HOVER) {
          poly.bindTooltip(`<strong>${escapeHtml(p.nr)}</strong> ${escapeHtml(p.tenant.name || (Store.isFree(p) ? 'frei' : 'Mieter nicht eingetragen'))}`,
            { sticky: true, direction: 'top', offset: [0, -10], className: 'parcel-hover', opacity: 1 });
        }
        poly.addTo(L_.parcels);
        labels.push({ id: p.id, ll: poly.getCenter(), html: this.labelHtml(p) });
      });
      this._ensureDefs();
      this._labels = labels;
      if (this.labelLayer) this.labelLayer.redraw();

      if (this.show.boxes) {
        Store.data.boxes.forEach((b) => {
          if (!b.pos) return;
          const isSel = sel && sel.type === 'box' && sel.id === b.id;
          const isLinked = parcelBoxes.has(b.id);
          const m = L.marker(toLL(b.pos), {
            icon: L.divIcon({
              className: '',
              html: `<div class="pin pin-box${isSel ? ' is-selected' : ''}${isLinked ? ' is-linked' : ''}" title="Stromkasten ${b.nr}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg><span>${escapeHtml(b.nr)}</span>${todoDot('box', b.id)}</div>`,
              iconSize: [44, 28],
              iconAnchor: [22, 14],
            }),
            draggable: this.editMode && !this.mode,
            zIndexOffset: isSel || isLinked ? 1000 : 500,
            keyboard: true,
            title: `Stromkasten ${b.nr}`,
          });
          m.on('click', (e) => { if (this.mode) return; L.DomEvent.stopPropagation(e); this.handlers.onSelect('box', b.id); });
          m.on('dragend', () => { b.pos = fromLL(m.getLatLng()); Store.save(); });
          raiseOnHover(m);
          m.addTo(L_.boxes);
          // Versorgung: alle Verbindungen zeigen (ausgewählter Kasten kräftiger)
          if (isSel || this.colorMode === 'supply') this._drawLinks(b.pos, Store.metersInBox(b.id).map((mt) => Store.parcel(mt.parcelId)), '#b47a0c', !isSel);
          else if (isLinked) this._drawLinks(b.pos, [selParcel], '#b47a0c', false);
        });
      }

      if (this.show.tanks) {
        Store.data.tanks.forEach((t) => {
          if (!t.pos) return;
          const isSel = sel && sel.type === 'tank' && sel.id === t.id;
          const isLinked = !!parcelTank && parcelTank === t.id;
          const m = L.marker(toLL(t.pos), {
            icon: L.divIcon({
              className: '',
              html: `<div class="pin pin-tank${isSel ? ' is-selected' : ''}${isLinked ? ' is-linked' : ''}"${HOVER ? '' : ` title="Gastank ${t.nr}"`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 3 3 0-3-1-5 0-8z"/></svg><span>${escapeHtml(t.nr)}</span>${todoDot('tank', t.id)}</div>`,
              iconSize: [50, 28],
              iconAnchor: [25, 14],
            }),
            draggable: this.editMode && !this.mode,
            zIndexOffset: isSel || isLinked ? 1000 : 400,
            title: HOVER ? '' : `Gastank ${t.nr}`,
          });
          if (HOVER && this.handlers.tankTip) m.bindTooltip(() => this.handlers.tankTip(t), { direction: 'top', offset: [0, -16], className: 'tank-tip', opacity: 1 });
          m.on('click', (e) => { if (this.mode) return; L.DomEvent.stopPropagation(e); this.handlers.onSelect('tank', t.id); });
          m.on('dragend', () => { t.pos = fromLL(m.getLatLng()); Store.save(); });
          raiseOnHover(m);
          m.addTo(L_.tanks);
          if (isSel || this.colorMode === 'supply') this._drawLinks(t.pos, Store.parcelsOnTank(t.id), '#2f9e74', !isSel);
          else if (isLinked) this._drawLinks(t.pos, [selParcel], '#2f9e74', false);
        });
      }

      // Wasserschacht gewählt: Bereiche seiner Absperrhähne hellblau/türkis zeigen
      const selPlace = sel && sel.type === 'place' ? Store.place(sel.id) : null;
      if (selPlace && Store.isSchacht(selPlace) && selPlace.wasser) {
        selPlace.wasser.haehne.forEach((hh) => {
          if (!hh.area || hh.area.length < 3) return;
          const on = this.selHahn === hh.id;
          const dim = this.selHahn && !on;
          L.polygon(roundCorners(hh.area, 6).map(toLL), {
            renderer: this.renderer, color: '#0b8c96', weight: on ? 3 : 2, dashArray: on ? null : '6 4',
            fillColor: '#3cc8d0', fillOpacity: on ? 0.42 : dim ? 0.12 : 0.28, interactive: false,
          }).bindTooltip(escapeHtml(`Absperrhahn ${Store.hahnLabel(selPlace, hh)}`), { permanent: true, direction: 'center', className: 'area-tip' }).addTo(L_.areas);
        });
      }

      if (this.show.places || this.show.airbnb || this.show.wasser) {
        Store.data.places.forEach((o) => {
          if (!o.pos) return;
          if (!(Store.isSchacht(o) ? this.show.wasser : Store.isAirbnb(o) ? this.show.airbnb : this.show.places)) return;
          const isSel = sel && sel.type === 'place' && sel.id === o.id;
          const kind = Store.PLACE_KINDS[o.kind] || Store.PLACE_KINDS.sonstiges;
          const name = o.name || kind.label;
          const airbnb = (kind.airbnb || kind.top) && window.Airbnb;   // Draufsicht statt Stecknadel
          const m = L.marker(toLL(o.pos), {
            icon: L.divIcon({
              className: '',
              html: airbnb
                ? window.Airbnb.markerHtml(o, { selected: isSel, extra: todoDot('place', o.id) + (window.Waechter ? window.Waechter.badgeHtml(o.id) : '') })
                : `<div class="pin pin-place${Store.isSchacht(o) ? ' pin-wasser' : ''}${isSel ? ' is-selected' : ''}" title="${escapeHtml(name)}"><i>${kind.icon}</i><span>${escapeHtml(name)}</span>${todoDot('place', o.id)}${Store.isSchacht(o) && this.handlers.schachtWarn && this.handlers.schachtWarn(o) ? '<b class="pin-warn" title="Frost angekündigt – Sommerwasser-Hahn offen">!</b>' : ''}</div>`,
              iconSize: [0, airbnb ? 0 : 28],
              iconAnchor: [0, airbnb ? 0 : 14],
            }),
            draggable: this.editMode && !this.mode,
            zIndexOffset: isSel ? 1000 : 300,
            title: name,
          });
          if (HOVER && Store.isSchacht(o) && o.wasser && this.handlers.schachtTip) {
            m.bindTooltip(() => this.handlers.schachtTip(o), { direction: 'top', offset: [0, -16], className: 'schacht-tip', opacity: 1 });
          }
          m.on('click', (e) => { if (this.mode) return; L.DomEvent.stopPropagation(e); this.handlers.onSelect('place', o.id); });
          m.on('dragend', () => { const rot = o.pos && o.pos[2]; o.pos = fromLL(m.getLatLng()); if (rot) o.pos.push(rot); Store.save(); });
          raiseOnHover(m);
          m.addTo(L_.places);
        });
      }
    },

    // Beschriftung: Nummer, ggf. "frei ab", Symbole der eingeschalteten Ebenen
    labelHtml(p) {
      const sh = this.show;
      // Zeile 1: To-Dos, Winterwasser, Pacht/Miete – Zeile 2: Bewohner, Hunde
      const row1 = [], row2 = [];
      const nTodo = this._todoCounts && this._todoCounts.get(`parcel:${p.id}`);
      if (nTodo) row1.push(`<span class="pb pb-todo" title="${nTodo} offene To-Do${nTodo > 1 ? 's' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>${nTodo}</span>`);
      if (sh.ww && p.winterWater) row1.push('<span class="pb pb-ww" title="Winterwasser">WW</span>');
      if (sh.miet && p.objectType === 'miet') row1.push('<span class="pb pb-miet" title="Mietobjekt">M</span>');
      if (sh.pacht && p.objectType === 'pacht') row1.push('<span class="pb pb-pacht" title="Pachtgrundstück">P</span>');
      if (sh.persons && p.residents > 0) row2.push(iconBadge('pb-person', ICON_PERSON, p.residents, `${p.residents} Bewohner`));
      if (sh.dogs && p.dogs > 0) row2.push(iconBadge('pb-dog', ICON_DOG, p.dogs, `${p.dogs} Hund${p.dogs > 1 ? 'e' : ''}`));
      const free = Store.movingOut(p) ? `<span class="pl-free">frei ab ${escapeHtml(p.freeFrom.split('-').reverse().join('.'))}</span>` : '';
      const rows = [row1, row2].filter((r) => r.length).map((r) => `<span class="pl-badges">${r.join('')}</span>`).join('');
      return `<span class="pl"><span class="pl-nr">${escapeHtml(p.nr)}</span>${free}${rows}</span>`;
    },

    // Farbverläufe für "bewohnt, Auszug steht fest" (diagonal: Statusfarbe / frei)
    _ensureDefs() {
      const svg = this.renderer && this.renderer._container;
      if (!svg || svg.querySelector('#split-fest')) return;
      const NS = 'http://www.w3.org/2000/svg';
      const defs = document.createElementNS(NS, 'defs');
      ['fest', 'wochenende'].forEach((key) => {
        const g = document.createElementNS(NS, 'linearGradient');
        g.setAttribute('id', `split-${key}`);
        [['x1', 0], ['y1', 0], ['x2', 1], ['y2', 1]].forEach(([k, v]) => g.setAttribute(k, v));
        [[0, Store.STATUS[key].color], [0.5, Store.STATUS[key].color], [0.5, Store.MOVE_OUT_COLOR], [1, Store.MOVE_OUT_COLOR]].forEach(([o, c]) => {
          const st = document.createElementNS(NS, 'stop');
          st.setAttribute('offset', o);
          st.setAttribute('stop-color', c);
          g.appendChild(st);
        });
        defs.appendChild(g);
      });
      svg.insertBefore(defs, svg.firstChild);
    },

    setAerial(on) {
      this.show.aerial = on;
      this.bgLayer.redraw();
      this.render();
    },

    _drawLinks(from, parcels, color, weak) {
      const seen = new Set();
      parcels.forEach((p) => {
        if (!p || !p.geometry || p.geometry.length < 3 || seen.has(p.id)) return;
        seen.add(p.id);
        const base = weak ? 1.8 : 2.5;
        const line = L.polyline([toLL(from), toLL(centroid(p.geometry))], {
          color, weight: this._w(base), dashArray: weak ? '5 4' : '6 5', opacity: weak ? 0.85 : 0.95, interactive: false,
        }).addTo(this.layers.links);
        this._scaled.push([line, base]);
      });
    },

    select(type, id, opts = {}) {
      if (!type || !this.selected || this.selected.id !== id) this.selHahn = null;
      this.selected = type ? { type, id } : null;
      this.render();
      if (!type || !opts.focus) return;
      if (type === 'parcel') {
        const p = Store.parcel(id);
        if (p && p.geometry && p.geometry.length >= 3) {
          const b = L.latLngBounds(p.geometry.map(toLL));
          const maxZ = window.matchMedia('(max-width: 860px)').matches ? -0.25 : 0.5;
          const z = Math.min(this.map.getBoundsZoom(b, false, L.point(220, 220)), maxZ);
          this._flyTo(b.getCenter(), Math.max(z, Math.min(this.map.getZoom(), maxZ)));
        }
      } else {
        const obj = type === 'box' ? Store.box(id) : type === 'place' ? Store.place(id) : Store.tank(id);
        if (obj && obj.pos) this._flyTo(toLL(obj.pos), Math.max(this.map.getZoom(), -0.5));
      }
    },

    // Ziel so anfliegen, dass es nicht unter dem Infofenster liegt
    _flyTo(ll, zoom) {
      const c = this.map.getContainer();
      const mobile = window.matchMedia('(max-width: 860px)').matches;
      const off = mobile ? L.point(0, c.clientHeight * 0.3) : L.point(c.clientWidth > 900 ? 195 : 0, 0);
      const pt = this.map.project(ll, zoom).add(off);
      this.map.flyTo(this.map.unproject(pt, zoom), zoom, { duration: 0.5 });
    },

    setEditMode(on) {
      this.editMode = on;
      this.render();
    },

    _onMapClick(e) {
      const pt = fromLL(e.latlng);
      if (this.mode && this.mode.kind === 'draw') {
        // Tippen nahe am Startpunkt schließt die Fläche
        const pts = this.mode.points;
        if (pts.length >= 3) {
          const a = this.map.latLngToContainerPoint(toLL(pts[0]));
          const b = this.map.latLngToContainerPoint(e.latlng);
          if (a.distanceTo(b) < 16) { this.finishDraw(); return; }
        }
        this.mode.points.push(this._snapped(pt));
        this._renderDraw();
        this.handlers.onModeChange();
        return;
      }
      if (this.mode && this.mode.kind === 'line') {
        this.mode.points.push(this._snapped(pt));
        if (this.mode.points.length === 2) {
          const { points, onDone } = this.mode;
          this._endMode();
          onDone(points);
        } else {
          this._renderDraw();
          this.handlers.onModeChange();
        }
        return;
      }
      if (this.mode && this.mode.kind === 'pick') return; // Parzelle anklicken
      if (this.mode && this.mode.kind === 'place') {
        const done = this.mode.onDone;
        this._endMode();          // Fadenkreuz und Klick-Sperre der Symbole wieder aufheben
        done(pt);
        return;
      }
      if (this.selected) this.handlers.onClear();
    },

    /* --- Umriss zeichnen --- */
    startDraw(onDone, onCancel, opts = {}) {
      this.mode = { kind: 'draw', points: [], onDone, onCancel, ortho: !!opts.ortho, color: opts.color || null };
      this.map.getContainer().classList.add('is-drawing');
      this._renderDraw();
      this.handlers.onModeChange();
    },
    undoPoint() {
      if (!this.mode || this.mode.kind !== 'draw') return;
      this.mode.points.pop();
      this._renderDraw();
      this.handlers.onModeChange();
    },
    finishDraw() {
      if (!this.mode || this.mode.kind !== 'draw' || this.mode.points.length < 3) return;
      const { points, onDone } = this.mode;
      if (this.snap || this.mode.ortho) closeSquare(points);
      this._endMode();
      onDone(points);
    },
    // Schnittlinie (2 Punkte) zeichnen, z. B. zum Teilen; refDir = Ausrichtung der Parzelle
    startLine(onDone, onCancel, refDir) {
      this.mode = { kind: 'line', points: [], onDone, onCancel, refDir };
      this.map.getContainer().classList.add('is-drawing');
      this._renderDraw();
      this.handlers.onModeChange();
    },
    // Eine Parzelle auf der Karte anklicken lassen (z. B. Nachbar zum Verbinden)
    startPick(onDone, onCancel) {
      this.mode = { kind: 'pick', onDone, onCancel };
      this.handlers.onModeChange();
    },
    setSnap(on) {
      this.snap = on;
      try { localStorage.setItem('wch-snap', on ? '1' : '0'); } catch (_) { /* egal */ }
      if (this.mode) this._renderDraw();
    },

    // Neuen Punkt auf rechte Winkel ausrichten (relativ zur ersten Kante bzw. zur Parzelle)
    _snapped(pt) {
      const m = this.mode;
      if (!m || (!this.snap && !m.ortho) || !m.points || !m.points.length) return pt;
      const prev = m.points[m.points.length - 1];
      let ref = m.refDir;
      if (!ref && m.points.length >= 2) ref = unit(sub(m.points[1], m.points[0]));
      if (!ref) {
        // erste Kante: nur einrasten, wenn fast waagerecht/senkrecht (< 8°)
        const v = sub(pt, prev);
        const ang = Math.abs(Math.atan2(v[1], v[0]) * 180 / Math.PI) % 90;
        if (ang > 8 && ang < 82) return pt;
        ref = [1, 0];
      }
      const perp = [-ref[1], ref[0]];
      const v = sub(pt, prev);
      const a = dot(v, ref), b = dot(v, perp);
      const out = Math.abs(a) >= Math.abs(b) ? [prev[0] + ref[0] * a, prev[1] + ref[1] * a] : [prev[0] + perp[0] * b, prev[1] + perp[1] * b];
      return [Math.round(out[0] * 10) / 10, Math.round(out[1] * 10) / 10];
    },

    _onMouseMove(e) {
      const m = this.mode;
      if (!m || (m.kind !== 'draw' && m.kind !== 'line') || !m.points.length) return;
      this._preview = this._snapped(fromLL(e.latlng));
      this._renderDraw();
    },

    // Mausrad = zoomen, Trackpad zwei Finger = verschieben, Kneifen (Strg) = zoomen.
    // Ereignisse werden pro Bildschirmbild gebündelt; während der Geste wird die Karte nur
    // verschoben/skaliert (wie beim Finger-Zoom), die volle Neuberechnung erfolgt einmal am Ende.
    _initWheel(el) {
      const map = this.map;
      const g = { dx: 0, dy: 0, dz: 0, pt: null, frame: 0, endTimer: 0, zoomed: false };
      const apply = () => {
        g.frame = 0;
        if (g.dx || g.dy) {
          // nur so weit verschieben, wie die Kartengrenzen erlauben
          const z = map.getZoom();
          const c0 = map.project(map.getCenter(), z);
          const want = map.unproject(c0.add(L.point(g.dx, g.dy)), z);
          const delta = map.project(map._limitCenter(want, z, map.options.maxBounds), z).subtract(c0).round();
          if (delta.x || delta.y) { map._rawPanBy(delta); map.fire('move'); }
          g.dx = g.dy = 0;
        }
        if (g.dz) {
          const z0 = map.getZoom();
          const z = Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), z0 + g.dz));
          g.dz = 0;
          if (z !== z0) {
            // Punkt unter dem Mauszeiger bleibt stehen
            const ll = map.containerPointToLatLng(g.pt);
            const half = map.getSize().divideBy(2);
            const center = map.unproject(map.project(ll, z).subtract(g.pt.subtract(half)), z);
            map._move(map._limitCenter(center, z, map.options.maxBounds), z);
            g.zoomed = true;
          }
        }
        clearTimeout(g.endTimer);
        g.endTimer = setTimeout(() => { map._moveEnd(g.zoomed); g.zoomed = false; }, 140);
      };
      el.addEventListener('wheel', (e) => {
        e.preventDefault();
        g.pt = map.mouseEventToContainerPoint(e);
        if (e.ctrlKey) {
          g.dz -= e.deltaY * 0.015;                       // Trackpad: Kneifen
        } else {
          const lines = e.deltaMode !== 0;
          const mouseWheel = lines || (e.deltaX === 0 && Number.isInteger(e.deltaY) && Math.abs(e.deltaY) >= 40);
          if (mouseWheel) {
            const step = Math.min(1, Math.abs(lines ? e.deltaY * 33 : e.deltaY) / 100) * 0.75;
            g.dz -= Math.sign(e.deltaY) * step;          // Mausrad: zoomen
          } else {
            g.dx += e.deltaX; g.dy += e.deltaY;           // Trackpad: zwei Finger verschieben
          }
        }
        if (!g.frame) g.frame = requestAnimationFrame(apply);
      }, { passive: false });
    },

    startPlace(onDone, onCancel) {
      this.mode = { kind: 'place', onDone, onCancel };
      this.map.getContainer().classList.add('is-drawing');
      this.handlers.onModeChange();
    },
    cancelMode() {
      if (!this.mode) return;
      const cb = this.mode.onCancel;
      this._endMode();
      if (cb) cb();
    },
    _endMode() {
      this.mode = null;
      this._preview = null;
      this.layers.draw.clearLayers();
      this.map.getContainer().classList.remove('is-drawing');
      this.handlers.onModeChange();
      this.render();
    },
    _renderDraw() {
      const g = this.layers.draw;
      g.clearLayers();
      if (!this.mode || !this.mode.points) return;
      const pts = this.mode.points.map(toLL);
      if (this._preview && pts.length) {
        L.polyline([pts[pts.length - 1], toLL(this._preview)], { color: '#1b2a1e', weight: 2, dashArray: '6 5', interactive: false }).addTo(g);
      }
      if (this.mode.kind === 'line') {
        if (pts.length === 1) L.circleMarker(pts[0], { radius: 6, color: '#b3402e', weight: 2, fillColor: '#fff', fillOpacity: 1, interactive: false }).addTo(g);
        return;
      }
      const fill = this.mode.color || '#e0a526';
      if (pts.length >= 3) L.polygon(pts, { color: '#1b2a1e', weight: 2, fillColor: fill, fillOpacity: 0.35, interactive: false }).addTo(g);
      else if (pts.length === 2) L.polyline(pts, { color: '#1b2a1e', weight: 2, interactive: false }).addTo(g);
      pts.forEach((ll, i) => L.circleMarker(ll, {
        radius: i === 0 ? 7 : 5, color: '#1b2a1e', weight: 2, fillColor: i === 0 ? fill : '#fff', fillOpacity: 1, interactive: false,
      }).addTo(g));
    },

    mapCenter() { return fromLL(this.map.getCenter()); },
  };

  // Ecken leicht abrunden (r in Kartenpixeln, 1 px = 0,2 m; höchstens 40 % der kürzeren Nachbarkante)
  function roundCorners(pts, r) {
    const n = pts.length, out = [];
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
      const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
      const rr = Math.min(r, la * 0.4, lb * 0.4);
      if (!la || !lb || rr < 0.3) { out.push(p); continue; }
      const s = [p[0] + (a[0] - p[0]) / la * rr, p[1] + (a[1] - p[1]) / la * rr];
      const e = [p[0] + (b[0] - p[0]) / lb * rr, p[1] + (b[1] - p[1]) / lb * rr];
      // quadratische Kurve s → p → e
      for (let k = 0; k <= 6; k++) {
        const t = k / 6, u = 1 - t;
        out.push([u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1]]);
      }
    }
    return out;
  }

  // kleine Vektor-Helfer
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  const unit = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };

  // Fläche rechtwinklig schließen, auch wenn Start- und Endpunkt nicht genau getroffen wurden:
  // - letzte Kante parallel zur ersten (z. B. unten → links zurück): Startpunkt auf der ersten
  //   Kante so verschieben, dass die Schlusskante senkrecht steht
  // - letzte Kante läuft schon auf die erste Kante zu (z. B. links hoch zum Start): sie wird
  //   genau an der ersten Kante abgeschnitten bzw. verlängert, dieser Schnittpunkt wird die Ecke
  //   (sonst bleibt neben dem Start ein Zipfel stehen)
  function closeSquare(pts) {
    if (pts.length < 3) return;
    const A = pts[0], B = pts[1], P = pts[pts.length - 2], Lp = pts[pts.length - 1];
    const d = unit(sub(B, A));                 // Richtung der ersten Kante
    const e = unit(sub(Lp, P));                // Richtung der letzten Kante
    const cross = d[0] * e[1] - d[1] * e[0];
    if (Math.abs(cross) < 0.2) {
      // parallel: Schlusskante senkrecht durch den letzten Punkt, Start dorthin schieben
      const s = dot(sub(Lp, A), d);
      pts[0] = round1([A[0] + d[0] * s, A[1] + d[1] * s]);
    } else if (pts.length >= 4) {
      // Schnittpunkt der letzten Kante (P + t*e) mit der ersten Kante (A + s*d)
      const t = ((A[0] - P[0]) * d[1] - (A[1] - P[1]) * d[0]) / (e[0] * d[1] - e[1] * d[0]);
      pts[0] = round1([P[0] + e[0] * t, P[1] + e[1] * t]);
      pts.pop();
    }
    // doppelte Punkte entfernen
    for (let i = pts.length - 1; i > 0 && pts.length > 3; i--) {
      if (Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) < 0.5) pts.splice(i, 1);
    }
  }
  const round1 = (p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];

  const ICON_DOG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 3l1.6 2.2 2.4.5-.5 2.6-2.4.4-1 2.3V15l-1.5 6h-2l-.6-4.5H9.5L8.5 21h-2l-.3-5.6C4.6 14.6 4 13.2 4 11.5V9.7L2.6 8.4 3.8 7 6 8.6c.7-.4 1.5-.6 2.3-.6H14l1.4-2.4z"/></svg>';
  const ICON_PERSON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="6" r="3.6"/><path d="M5 22v-5.5C5 13.5 8 11 12 11s7 2.5 7 5.5V22z"/></svg>';
  // n Symbole nebeneinander (ab 5: "4+")
  function iconBadge(cls, icon, n, title) {
    const k = Math.min(n, 4);
    return `<span class="pb pb-icons ${cls}" title="${title}">${icon.repeat(k)}${n > 4 ? '<b>+</b>' : ''}</span>`;
  }

  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  MapView.icons = { dog: ICON_DOG, person: ICON_PERSON };
  window.MapView = MapView;
})();
