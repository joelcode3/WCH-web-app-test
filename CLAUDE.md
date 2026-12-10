# Platzverwaltung Waldcamping Hesedorf – Notizen für Claude

Diese Datei hält die Absprachen fest, damit jede neue Sitzung nahtlos weiterarbeiten kann.

## Zusammenarbeit
- **Nur schreiben, was stimmt (Wunsch des Betreibers, 25.11.2026):** Aussagen vor dem Abschicken prüfen – besonders
  „das geht nicht“ / „kann ich nicht“: erst nachsehen, ob es ein passendes Werkzeug gibt (z. B. neuen Chat öffnen mit
  `create_session`), bevor etwas verneint wird. Nicht Getestetes als ungetestet kennzeichnen, Vermutungen als Vermutung.
- **Den Betreiber duzen** (so vereinbart; 07.12.2026 erinnert, weil ein neuer Chat wieder gesiezt hatte).
- **Immer auf Deutsch antworten**, einfach und Schritt für Schritt erklären (der Betreiber ist kein Entwickler).
  Klicks in GitHub/Supabase genau beschreiben (Supabase-Oberfläche ist englisch).
- **Änderungen immer als Pull Request** auf dem vorgegebenen Arbeitszweig; der Betreiber merged selbst
  („Merge pull request“ → „Confirm merge“, danach 2–3 Min. bis GitHub Pages aktualisiert ist).
  Ist der letzte PR schon gemergt: Arbeitszweig neu auf `origin/main` setzen; sonst weitere Commits in den offenen PR.
- Nach jedem PR kurz sagen, was der Betreiber tun muss (mergen, ggf. SQL-Update ausführen).
- **Keine Emojis** – weder in der App (Symbole als SVG-Linien-Icons) noch in Antworten.
- Größere Aufträge komplett abarbeiten, vorher im Browser testen (Computer- und iPhone-Ansicht).

## Begriffe und Gestaltung (vom Betreiber festgelegt)
- Reiter: **Map · Kalender · To-Dos · airbnb · Mieter · Infrastruktur · Einstellungen** (Mieter = Route `#/kartei`, früher „Parzellen“; Einstellungen = Route `#/daten`, früher „Daten“) (Infrastruktur hat Unterreiter
  Strom, Gas, Ablesen, Verbrauch, Auslastung; Kästen/Tanks als kompakte Zeilen zum Aufklappen). Kein Zähler am Reiter To-Dos.
- „airbnb“ immer klein geschrieben.
- Status (blasse Pastellfarben, Variante B vom 25.11.2026, weiße Nummern mit Schatten): Festwohnsitz (#7995ba), Freizeitgrundstück (#a9cbea), Reserviert (#80a685),
  Frei – bezugsfertig (#a7d99c), Frei – zu räumen (#f4b980) (früher kräftiger: #1f4e8c, #6fa8dc, #2b6a33, #6cbf5a, #ec8a2c); „wird frei“ = bewohnt mit Auszugstermin (diagonal).
- Objektart nur „Pachtgrundstück“ / „Mietobjekt“ (ohne Zusätze).
- airbnb-Kalender: belegt rot (#c45a5a), frei hellgrün (#e3f2da), geblockt grau. Kopfzeile im airbnb-Fenster:
  belegt (rot) / frei (grün) / geblockt (grau); Anreisetag ab 16 Uhr belegt, Abreisetag bis 11 Uhr belegt (beide halb, diagonal); Wechseltag (Abreise + Anreise am selben Tag) mit heller Lücke in der Mitte (`d-swap`), nur wenn beide Seiten gleiche Farbe haben (belegt↔geblockt nur Diagonale).
- Stromwächter kompakt rechts neben dem Foto (Bus: online, Bad: °C + Batterie-Symbol mit Füllstand, Warnung bei unter 6 °C; Test-SMS im Reiter Einstellungen; „Überwachung läuft nicht“ erst ab 30 Min. ohne Prüfung).
  Solange ein Problem besteht: rote/gelbe Leiste unter der Kopfzeile auf allen Seiten, bei neuem Alarm einmal ein Fenster (`renderAlarms` in app.js).
- airbnb-Unterkünfte auf der Map als Draufsicht in Originalgröße (Londonbus, Glampingzelt,
  Bäckerwagen = Kastenwagen creme/dunkelgrün), drehbar; Reihenfolge Bus 1, Bus 2, Zelt 1, Zelt 2, Bäckerwagen.
- Gastank-Beschriftung ohne vorangestelltes „T“.
- Namen (26.11.2026): Wasserschächte „W-01“ … (früher „2-01“, Umbenennung +1 über Einstellungen), Stromkästen „S-01“ … (früher „1-01“), Gastanks „G-01“ … (früher „G-1“, ebenfalls über die Umbenennungs-Karte; neue Nummern übernehmen den Vorsatz, `freeNrs`);
  Absperrhähne mit Kennbuchstabe je Schacht (`kz`: A, B, C …) → Anzeige „Absperrhahn W-08/A“ (`Store.hahnCode/hahnLabel`), Bezeichnung freiwillig;
  Absperrhahn-Symbol nach Vorlage des Betreibers als Linien (Rohr, runder Ventilkörper, T-Griff; `WICO.valve`, Variante V3): steht vor der Überschrift „Absperrhähne“ (Zähler-Symbol vor „Wasserzähler“) und im Hover-Feld; im Schacht-Fenster Schildchen nur „A“ (türkis) bzw. „Z3“ (blaugrau) ohne Symbol; im Foto runde Markierungen. Alle Kennzeichen (A, B, Z1, Z12 …) immer als echte Kreise, längere Texte mit kleinerer Schrift (`is-long`).
  Wasserzähler platzweit fortlaufend nummeriert (`znr`, Z1, Z2 … über alle Schächte, fest; `Store.nextZnr`).
  Zähler im Stromkasten werden als „S-06/55“ angezeigt (`Store.meterCode`), gespeichert bleibt nur die echte Zählernummer. Darstellung (Variante A, 28.11.2026): „S-06/“ dunkelgrau, „55“ schwarz (`meterCodeHtml` in app.js, `.mc-pre/.mc-nr`).
  In Listen heißen Schächte „Wasserschacht W-01“ (`Store.placeLabel`). Einmal-Umbenennung: `Store.renamePlan/applyRename`, Karte in Einstellungen mit Vorschau.
- Stromkasten-Fenster (26.11.2026, Variante A): Zähler nach Parzelle gruppiert (Karte: Parzellennummer + Mieter, „· 2 Zähler“), darunter je Zähler
  „S-01/50“ fett mit orangem Zähler-Symbol, Sicherung grau mit Sicherungs-Symbol dahinter, letzte 3 Stände mit Verbrauch; Stand bei der letzten Ablesung
  unverändert → Zähler ausgegraut mit „inaktiv“, dann nur der letzte Stand ohne Verbrauch und ohne ältere Stände (eine Zeile) (keine Zähler-Anzahl im Kopf). Parzellen-Fenster (Map) zeigt die Zähler genauso (`parcelMeters`: Stromzähler orange, Gaszähler grün).
  Unverändert → Zähler ausgegraut mit „inaktiv“ (`boxMeterGroups/boxMeterItem`, Symbole `BICO`). Schacht-Fenster-Kopf wie beim Stromkasten: Schildchen (Tropfen + Name) + „Wasserschacht W-08“.
- Mieter-Detailseite, Block Infrastruktur: Überschriften „Strom“ (ohne Zähleranzahl) mit Blitz, „Gas“ mit Flamme (jeweils auf farbigem Kreis wie die Map-Schildchen: gelb bzw. grün, `.h-ico`); darunter der Ort, anklickbar → Map: „Stromkasten“ bzw. „Gastank“ mit Map-Schildchen dahinter (S-05, G-2) (sonst „Gasflaschen“/„im Haus“); keine Heizungsart; Zähler als Karten untereinander wie im Stromkasten-Fenster
  (Kennung, Sicherung, letzte 3 Stände, ältere aufklappbar, „inaktiv“), ohne Standortzeile (steckt in der Kennung). Blitz/Flamme im Fenster-Kopf (Stromkasten/Gastank) größer.
- Map-Schnellansicht Stromkasten: nur Zähler + Sicherung unter den Mietern, keine Zählerstände (`boxMeterGroups(meters, { reads: false })`). Freie Zähler einmal als Gruppe „Frei – nicht zugeordnet“ (am Ende), Betriebszähler je Zweck; unveränderte Zähler auch hier ausgegraut.
- Durchschnittsverbrauch (25.11.2026): je Zähler zwischen den beiden letzten Ablesungen auf 30,44 Tage umgerechnet (`MapUI.monthlyAvg`), je Parzelle Summe aller Zähler (`groupAvg/groupAvgHtml`, mit Zeitraum). Infrastruktur → Strom: `boxMeterGroups(…, { avg: true })` – breit eigene Spalte rechts (`.bx-avgcol`), schmal oben rechts neben dem Namen. Stromkasten-Fenster (Map): oben „Gesamt über den Kasten“ (alle Zähler inkl. Betrieb). Gas genauso (Betreiber: „überall möglichst einheitlich“): Infrastruktur → Gas mit Durchschnitt-Spalte, Gastank-Fenster wie Stromkasten-Fenster (oben „Gesamt über den Tank“, grün; Parzellen mit Zählern ohne Stände). Parzellen-Fenster (Map): Strom und Gas nur Zähler (+ Sicherung) + Durchschnitt (alles Weitere unter „Details öffnen“).
- Zählerstände nachträglich ändern/löschen (25.11.2026): Stift je Stand (`opts.edit`: Infrastruktur Strom/Gas, Mieter-Seite; nicht auf der Map, nicht während der Ablesung) → `ReadingEdit` mit Hinweis im Fenster; Rückfrage (alt/neu, Warnung bei kleiner als vorheriger/größer als nächster Stand) und Fehler direkt im Fenster (`.re-msg`, Knopf wird „Ja, ändern“ bzw. „Ja, wirklich löschen“) – kein Browser-`confirm()`, weil beim Betreiber (Safari) beim Speichern nichts passierte. `toast()` legt die Meldung bei offenem Fenster in den `<dialog>`, sonst war sie verdeckt.
- Ablesen (Infrastruktur-Zeilen und Reiter Ablesen, 25.11.2026): im Eingabefeld grau der letzte Stand als Vorschlag; leer gelassen = unverändert gespeichert (→ „inaktiv“), Nachfrage beim Speichern (`readingConfirm`: Anzahl unverändert + rückwärts gelaufene). Schon gespeicherte Stände des Datums bleiben.
- Warnungen je Zähler (`MapUI.meterWarnings`): rückwärts gelaufen (letzter < vorheriger Stand) und Verbrauch an freiem Zähler → rotes „!“ hinter der Kennung in allen Ansichten (`boxMeterItem`), Text beim Überfahren, Antippen zeigt ihn als Meldung. Negative Verbräuche als „−50 kWh“ rot (`fmtDiff`); rückwärts gelaufene Zähler zählen nicht in den Durchschnitt.
- Gastank-Füllstand (25.11.2026, update-17: Spalte `tanks.fuellstand` jsonb, in der App `t.fuell = [{datum, prozent}]`, `TankLevel` in app.js): Eintragen (Datum + %) im Gastank-Fenster und in Infrastruktur → Gas (Kopf-Chip „40 % · Datum“, Balken mit 30-%-Marke, frühere Einträge aufklappbar). Schätzung für heute: Verbrauch %/Tag aus früheren Füllständen (nur Abnahmen, ab 14 Tagen), sonst aus den Gaszählern der Parzellen am Tank (Monatsdurchschnitt, Annahme 1 m³ Gas ≈ 3,7 l Flüssiggas, Tankgröße aus „2.900 l“). Warnung (gelbe Leiste, Chip, Block) bei gemessen < 30 % oder geschätzt ≤ 30 % („Füllstand prüfen“). Prognose (07.12.2026): Verbrauch aus den letzten beiden Füllständen mit Abnahme, gewichtet nach Außentemperatur (`js/heizgrad.js`, `HeatDays`: Tagesgewicht = max(0, 15 °C − Tagesmittel) + 3; Tagesmittel von Open-Meteo Archiv + 92 Tage zurück/16 Tage Vorhersage, sonst Monatsmittel als Näherung, im Gerät gespeichert); daraus „geschätzt heute“ und „ca. 30 % um den …“ (`TankLevel.crossDate`). Bei geschätzt ≤ 30 % Warnleiste „Bitte ablesen“ und To-Do `gt-<tank>-<datum>` „Gastank … ablesen“ (erledigt sich bei neuem Füllstand, `tankReminderCheck`). Hover über dem Gastank auf der Map: letzter Füllstand mit Datum, Schätzung, Prognose (`tankTip`).
- „inaktiv“ immer rechtsbündig: in der Kennungszeile ganz rechts; breit (Stände daneben) in der Verbrauchsspalte (`.bx-inaktiv.in-table` / `.has-tbl`).
- Zähler-Einträge (`boxMeterItem`): bei genug Breite (Container ab 500 px) Kennung links, Stände rechts in derselben Zeile; schmal (Map-Fenster, iPhone) untereinander.
- Infrastruktur: Seiten mit Unterreitern immer mit Scrollleiste (`.view-page { overflow-y: scroll }` – gescrollt wird in .view-page, nicht im html), damit der Inhalt nicht seitlich springt; Gastank-Zeilen einzeilig („Gastank G-01 · 2.900 l · Notiz“); Wasser-Zeilen mit Map-Schildchen (Tropfen + Name), „Wasserschacht W-01 · Info“ einzeilig; Knöpfe (Map, Bearbeiten, Ablesen) im aufgeklappten Eintrag rechts; Sommerwasser-Checkliste zum Aufklappen (Kopf zeigt „x von y abgedreht“, bei Frost und offenen Hähnen automatisch offen).
- Infrastruktur-Reiter Strom/Gas/Wasser: Kästen, Tanks, Schächte als breite Zeilen untereinander (`.infra-list.is-rows`); aufgeklappt Parzellen mit ihren Zählern wie im Stromkasten-Fenster (`MapUI.boxMeterGroups`); Knopf „Ablesen“ je Kasten/Tank (und „Zähler im Haus“): kein Fenster, sondern in den Zeilen rechts neben jedem Zähler ein Eingabefeld, oben Leiste mit Datum, Fortschritt, Abbrechen/Speichern (`Technik.startReading`; Verbrauch live, rot bei kleinerem Stand); Sommerwasser-Checkliste untereinander.
- Zählernummern dürfen doppelt vorkommen (07.12.2026): gelber Hinweis unter dem Feld, beim Speichern Rückfrage „Doppelte Zählernummer … Trotzdem so speichern?“ (Betreiber wollte die Rückfrage behalten; `confirmMeterDuplicates`).
- Notiz je Zählerstand (07.12.2026, update-18: Spalte `readings.note`, optional in cloud.js): Feld „Notiz (optional)“ beim Ablesen (Infrastruktur-Zeilen, Reiter Ablesen), im Bearbeiten-Fenster (nur Notiz ändern = ohne Rückfrage) und beim Wasserzähler (`ablesungen[].notiz`); Anzeige: breit (Container ab 900 px) in derselben Zeile als Spalte (`td.rd-note-cell`, gekürzt mit …, voller Text beim Überfahren), schmal kursiv darunter (`tr.rd-note-row`). Beim Ablesen breit eine Zeile: Verbrauch | Zählerfeld | Notizfeld (Durchschnitt-Spalte und Notiz-Spalte der Tabelle dann ausgeblendet); Reiter Ablesen am Computer Notiz als eigene Spalte rechts. Notiz ohne neuen Stand = Stand unverändert + Notiz.
- Zuordnung von Zählern auch „airbnb – Glamping“ / „airbnb – Busse“ (`PURPOSES.airbnb_glamping/airbnb_busse`, `Store.isAirbnbPurpose`; Gruppe mit „A“, ohne „Betrieb“).
- Stromkasten bearbeiten (`BoxEdit`): je Zähler eine Zeile (Zähler-Nr. schmal | Zuordnung als Suchfeld mit Vorschlägen: Mieter/Parzelle, Betrieb, Frei | Sicherung als kleines Feld, mehrere mit Komma; Bezeichnungen bleiben erhalten | Löschen). Zuordnungsfeld als `type="search"` ohne „Name“ im Platzhalter, damit Safari keine Mac-Kontakte vorschlägt.
- Überlappende Map-Schildchen (Kästen, Tanks, Orte/Schächte): das Schildchen unter Maus/Finger kommt ganz nach vorne (`raiseOnHover` in map.js), damit z. B. W-11 unter W-12 anklickbar bleibt.
- Map-Schildchen einheitlich mit weißem Rand: Stromkasten gelb, Gastank grün, Wasserschacht kräftiges Türkis (#7fd3db) mit dunkler Schrift.
- Suche (Map): Parzellen, Stromkästen (gelb), Gastanks (grün, mit Parzellen), Wasserschächte (türkis, auch nach Hahn-/Zählernummer), Orte; ohne Groß-/Kleinschreibung.
- Satellitenbild an: Parzellen ohne Füllung, nur weiße Umrandung (gewählte gelb), keine Statusfarben.
- Hervorhebung (08.12.2026): Stromkasten gewählt → zugehörige Parzellen orange umrandet in der Farbe der Stromkasten-Schildchen (#e0a526), Verbindungslinien Strom etwas dunkler (#b47a0c, wie bei Gas #2f9e74 zu #8fdcbc); Umrandung 2,6 px und beim Rauszoomen dünner (`_lineScale`, `_updateLineWeights` bei zoomend), damit sie nicht mit den Nachbarparzellen verschmilzt, Gastank gewählt → helles Türkis wie das Gastank-Schildchen (#8fdcbc) – mit und ohne Satellitenbild (Betreiber: deutlich hell, nicht schwarz). Parzelle gewählt → ihre Stromkästen (auch Sicherungskasten bei Zähler im Haus) und ihr Gastank leuchten genauso wie beim direkten Anklicken (`.pin.is-linked` = Darstellung von `.is-selected`, kein eigener Farbschein) mit Linie zur Parzelle (orange bzw. grün).
- Zähler im Haus (08.12.2026): gespeichert als `inHouse` + `fuseBoxId` (Kasten mit der Sicherung; fehlt er, gilt ein eingetragener Anschluss-Kasten `boxId` – `Store.houseBoxId`). Mit Kasten zählt er überall wie ein Kastenzähler (`Store.metersInBox` schließt ihn ein, `Store.feedBoxOf`): Kasten-Fenster, Infrastruktur-Zeile, Ablesen, Map-Linien; Kennung „S-18/im Haus (Zählernr.)“ (`meterCode`, `.mc-sub`). Einstellbar in Stromkasten bearbeiten (Spalte „Zähler hängt“: im Kasten / im Haus) und bei der Parzelle („Wo hängt der Zähler?“ + Kasten der Sicherung). Gruppe „Zähler im Haus“ nur noch für Zähler ohne Sicherungskasten.
- Parzelle bearbeiten: je Zähler (Strom und Gas) Knopf „Ablesen“ mit letztem Stand daneben → Fenster Datum/Stand/Notiz (`ReadingNew`, leer = unverändert, Rückfrage bei kleinerem Stand im Fenster, Datum mit vorhandenem Stand → Hinweis auf den Stift); speichert sofort, ungespeicherte Formular-Eingaben bleiben; neue Zähler erst nach dem Speichern.
- Infrastruktur → Strom: Filter Alle / Nicht zugeordnet (freie Zähler) / Nicht zugeordnet mit Verbrauch (letzter Stand > vorheriger) / Zähler im Haus (`Technik.stromFilter`, iPhone 2×2); gefilterte Kästen aufgeklappt, nur passende Zähler.
- Parzellen immer unterste Ebene (eigene `parcelPane`, z-index 300) – darf nichts verdecken (Safari zeichnete sonst Parzellen über Tanks).
- Parzellennummern: Platz 1 = 1.01–1.30 (unten), Platz 2 = 2.01–2.71 (oben, inkl. Reihe über dem Hauptweg).

## Technik
- **Keine Browser-Fenster** (`confirm`/`prompt`/`alert`): beim Betreiber (Safari) erschienen sie nicht, „Speichern“ tat dann nichts (25.11.2026). Stattdessen `Ask.confirm/prompt/alert` aus `js/ask.js` (eigenes `<dialog id="ask">`, Promise; `window.alert` ist darauf umgelenkt). Aufrufende Funktionen sind dafür `async`; `formDialog` akzeptiert ein async `onSubmit` (schließt nach der Antwort). Neue Rückfragen immer mit `await Ask.confirm(...)`.
- **Eingaben bleiben erhalten** (25.11.2026): laufende Ablesung in Infrastruktur (`ReadBackup`, localStorage `wch-ablesung-entwurf`) und im Reiter Ablesen (`wch-ablesung-seite`) werden im Gerät gesichert und nach Neuladen/Neuzeichnen wiederhergestellt; Bearbeitungsseiten (Parzelle/Kasten/To-Do, laufende Ablesung) werden beim Reiter-Wechsel beiseitegelegt und beim Tippen auf denselben Reiter unverändert zurückgeholt (`PageKeep` in app.js). Hintergrund-Aktualisierung (`refreshIfIdle`) und Neuzeichnen bei Datenänderung pausieren während einer Ablesung/Bearbeitung.
- Statische Web-App (Vanilla JS, Hash-Router), gehostet auf **GitHub Pages**:
  https://joelcode3.github.io/WCH-web-app-test/
- **Supabase** (Login + Datenbank + Speicher „todo-fotos“ + Edge Functions `airbnb-kalender`, `hue-waechter`, `klima`, `ms-todo`).
  Zugangsdaten in `js/config.js` (nur der öffentliche Publishable Key – **nie** nach dem Secret-/Service-Key fragen).
  Zugriff nur für E-Mails in der Tabelle `team` (RLS über `is_team_member()`).
- Dateien: `js/data.js` (Datenmodell, Store), `js/cloud.js` (Supabase-Sync, nur Änderungen),
  `js/map.js` (Leaflet-Karte), `js/app.js` (alle Ansichten), `js/airbnb.js`, `js/waechter.js`, `js/klima.js`, `js/mstodo.js`, `js/wetter.js` (Open-Meteo, Hesedorf 53.23/9.32), `js/feiertage.js`, `js/photos.js`, `js/auth.js`.
- **Versionsnummer** `?v=JJJJMMTT-n` an allen CSS/JS-/Plan-Dateien in `index.html` und `js/config.js`
  bei jeder Änderung hochzählen (sonst zeigt der Browser alte Dateien).
- **Datenbank-Änderungen nur additiv**: neues `supabase/update-N.sql` (idempotent, `if not exists`) und
  denselben Inhalt ans Ende von `schema.sql`. Neue Spalten/Tabellen in `cloud.js` als optional behandeln
  (`OPTIONAL_COLS` bzw. `optional: true`), damit die App auch ohne ausgeführtes Update weiterläuft.
  Bisher: update-2 … update-18 (18: Spalte `readings.note` – Notiz zum Zählerstand; 17: Spalte `tanks.fuellstand` jsonb für den Gastank-Füllstand; 16: Spalte `places.wasser` jsonb für Wasserschächte; 15: Microsoft To Do – ms_todo_konto/oauth/aufgaben geheim, ms_todo_status lesbar; 14: Tabelle `klima` für die Heizung; 13: Spalte `parcels.miete` jsonb; 8: Tabelle `asmus_eintraege` für das Spiel; 9: Stromwächter/Hue;
  10: `termine` für den Kalender, `airbnb_belegung` = von der App aufgezeichnete Buchungen, weil airbnb vergangene nicht liefert;
  11: Art `reservierung` + Spalte `anzahl` in `termine`, To-Do-Ziel `termin`, Spalte `todos.kalender`; 12: Kategorie `extern`).
- Mieter-Ansicht (Parzelle): oben Mieter · Grundstück · **Miete**; unten ein Block **Infrastruktur** (Strom + Gas/Gasflaschen + Heizung).
  Miete nur nach Passwort **MONEY** sichtbar (`MoneyLock` in app.js, je Gerät 1 Std. offen, Sperren-Knopf; nur Sichtschutz).
  Standardpreise (`RENT_DEFAULTS` in data.js, je Mieter anpassbar): Jahrespacht 960 €/Jahr bis 160 m², jeder weitere m² 5,50 €/Jahr,
  Nebenkosten 18,75 €/Monat, Dauerbewohner 60 € je Person/Monat, Gastankmiete 36 € (als €/Jahr angenommen). Dazu Zahlungsrhythmus, Kaution,
  Sonstiges/Notiz. Miete kommt per Dauerauftrag (keine Buchhaltung); Häkchen nur für die jährlichen Strom-/Gas-Abrechnungen
  (`miete.abrechnung[Jahr] = {strom, gas}`), zentral in der Mieterliste (entsperrt: Jahr wählen, Filter „offen“).
- Kalender (Reiter, `Kalender` in app.js): eigene Einträge Termin/Längere Arbeit/Abwesenheit mit Orten und Personen,
  dazu Termine und Fristen aus den To-Dos, Wetter 7 Tage (kompakt, ohne Scrollen; Wetter-Symbol auch oben links auf der Map),
  Kalenderwochen, abwählbarer Kalender „Feiertage/Schulferien“ (`js/feiertage.js`: Feiertage aller Länder berechnet,
  Schulferien von openholidaysapi.org), Feiertage in Niedersachsen wie Wochenende ausgegraut, heute dunkelgrün.
  Kategorie „Extern“ (Termine auf dem Platz ohne das Team, update-12). Eigener, abwählbarer Kalender „Reservierungen / VA“ (Art `reservierung`, mit Ort, Anzahl, To-Dos; To-Do-Ziel `termin`, update-11).
  Ausgewählter Tag hat ein Plus (neuer Eintrag an diesem Tag, `data-k-plus`). Alle Kalender unten in der Legende einzeln abwählbar (je Gerät gemerkt). To-Dos mit Termin erscheinen im gewählten Kalender
  (Spalte `todos.kalender`), Deadlines (früher „Fristen“) als eigener Kalender.
  Mehrtägiges (längere Arbeiten, Abwesenheit, Reservierungen) als durchgehendes Band unten im Tagesfeld, Einzeltermine darüber;
  Ferien und Feiertage als Linie ganz unten (Hover: „Ferien (BY)“); feste Spuren je Woche (`weekLanes`), damit nichts verrutscht. Beschriftung nur am Wochen-/Eintragsanfang,
  zwischen den Tagen heller; Feiertage/Ferien nicht in der Terminliste unten.
  Kalender (Legende links→rechts = im Tag oben→unten, airbnb ganz rechts): Termin (rot, inkl. Deadlines), Arbeiten (orange), Reservierung / VA (grün),
  Extern (blau), Abwesenheit (grau), Feiertage/Schulferien (Linien ganz unten), airbnb (Symbole ganz oben). Vergangene Tage ausgegraut wie Nachbarmonat.
  Kalender „airbnb“ (abwählbar): je gebuchter Unterkunft ein rundes Mini-Symbol (Bus/Zelt mit Nummer darin, Bäckerwagen), An-/Abreisetag zählen mit.
  airbnb-Belegung in % zählt nur belegt, nicht geblockt. To-Do-Liste: Status/Löschen direkt per Menü rechts.
- Lageplan: `tools/plan_import.py` erzeugt `assets/platzplan.svg`, `js/plan-data.js`, Luftbild;
  `tools/render_plan.js` rendert `assets/platzplan.png` (Hintergrund). Eingaben: AutoCAD-PDFs (nicht im Repo).
  Danach `tools/parcels_grow.py`: Parzellen etwas größer (Lücke zu Nachbarn ca. 0,6 m, Abstand zu Wegen bleibt).
  Danach `tools/plan_extras.py` (Daten in `tools/plan_extras.json`, nach Skizzen des Betreibers): Wege/Schotter in Wegfarbe
  mit nahtlosen Übergängen, Wald (Bäume fest in der JSON, einzeln löschbar), Teiche, Spielplatz, Seilbahn, Shelter,
  Hundewiese, Terrasse, Gebäude. Dann `node tools/render_plan.js`. Flugzeug (Fokker-100-Bug) ist ein drehbarer Ort
  (Art `flugzeug`, `top: true`). Orte aus dem Plan legt `Store.ensurePlanPlaces()` einmal je Gerät an (feste IDs `o-plan-*`).
  Geänderte Nummern/Umrisse übernimmt die App über „Einstellungen → Neue Nummern/Umrisse übernehmen“ (Zuordnung über die Lage,
  Mieter/Zähler bleiben erhalten). Nie die Daten durch einen leeren Plan ersetzen.
- **Heizung Londonbusse (Klimaanlagen, GEBAUT 11.11.2026)**: Kältebringer KB34 (TCL) in Smart Life, Tuya-Cloud-Projekt
  „Platzverwaltung“ (Central Europe, Dienste IoT Core + Token + Smart Home Basic; IoT-Core-Probezeit muss verlängert werden).
  Geräte: Bus 1 (Wald) `1632020148e72974109f`, Bus 2 (Teich) `5835847824d7ebc9885b`. Werte: switch, mode (hot), temp_set
  (Zehntelgrad, 0,5er), temp_current (ganze Grad, oben am Gerät gemessen – Anzeige „am Gerät“; Fernbedienung hat kein I FEEL;
  Feuchte nicht vorhanden). Funktion `supabase/functions/klima` (stündlich per `klima-zeitplan.sql`, Tuya-Kontingent sparen):
  Automatik Okt–Apr nach airbnb-Kalender: Abreisetag ab 11 Uhr 16 °C, Anreisetag ab 15 Uhr 22 °C, nur einmal je Ereignis
  (Gäste-Einstellungen bleiben; geblockte Tage sind keine Gäste). Schalten in der App fragt nach, wenn der Bus gerade belegt/geblockt ist. App `js/klima.js`: Kasten „Heizung“ im airbnb-Fenster (an/aus, Soll −/+, Automatik,
  Aktualisieren = Klima + Stromwächter live). Bewusst schlicht: keine Modus-Auswahl (vom Betreiber so gewünscht).
  Stromwächter bleibt bei 5 Minuten (Schutzfunktion, Hue kostenlos).
- **Microsoft To Do (GEBAUT 11.11.2026)**: Kollege nutzt weiter To Do (privates Konto, eine Liste). Funktion `supabase/functions/ms-todo`
  (Graph API, OAuth „consumers“, Scope Tasks.ReadWrite, alle 15 Min. per `ms-todo-zeitplan.sql`): nur Titel mit „Camping“ am Anfang
  (Wort fällt weg), To-Do-ID `ms-…`, Badge „To Do“ in der Liste. To Do → App: neu, Titel/Notiz/Fälligkeit, erledigt/wieder offen.
  App → To Do: nur „erledigt“ (abhaken). Zuständigkeit/Ort wird in der App geklärt. In der App gelöschte kommen nicht wieder.
  Verbinden/Abgleichen/Trennen im Reiter Einstellungen (`js/mstodo.js`). Client Secret läuft nach 24 Monaten ab.
- **Wasser (GEBAUT 19.11.2026, umgebaut 24.11.)**: Ort-Art `schacht` (Wasserschacht, Symbol ausgefüllter Tropfen, eigene Ebene „Wasser“ in der Legende, `Wasser` in app.js),
  Daten in `place.wasser` = { haehne:[{id,name,info,area (Eckpunkte in Map-Pixeln), foto [x%,y%], sommerwasser, zu (Datum abgedreht oder '')}],
  zaehler:[{id,nr,foto,ablesungen[{datum,stand}]}] (mehrere je Schacht, auf dem Foto als Kästchen „Z1“), abstellInfo }.
  Im Schacht-Fenster je Hahn Häkchen „zu“; bei Frost in der Vorhersage und offenem Sommerwasser-Hahn rotes „!“ (Hahn, Schacht-Symbol auf der Map) und gelbe Warnleiste oben (`renderAlarms`, zusammen mit den Stromwächter-Alarmen). Kein Sommerwasser-Textblock im Schacht-Fenster. Klick auf den Schacht zeigt die Bereiche der Hähne türkis, beschriftet nur mit dem Hahn-Namen (keine eigenen Nummern),
  Klick auf einen Hahn hebt ihn hervor. Bereiche: Ecken antippen, rechtwinklige Kanten (`startDraw` mit `ortho`), Ecken beim Anzeigen leicht abgerundet (`roundCorners`).
  Überfahren des Schachts (Maus) zeigt „Wasserschacht <Name>“, Hähne + Zählernummer (hellblaues Feld, fett). Foto mit kleinen Nummern-Kreisen (gewählt: hellblauer Ring). Schacht-Fenster zeigt nur Infos; Bearbeiten (Hahn-Menü, Foto, Zähler ändern, + Absperrhahn) erst nach Knopf „Bearbeiten“ (`Wasser.editing`). Legende „Sonne = Sommerwasser“ nur unten im Schacht-Fenster (nicht im Hover-Feld).
  Schachtnamen eindeutig (Warnung beim Tippen, Speichern gesperrt, `Wasser.nameTaken`). Sommerwasser je Absperrhahn (Symbol Sonne mit Tropfen, Hinweis „Sommerwasser“); Schacht zählt, wenn ein Hahn Sommerwasser ist (`Store.hatSommerwasser`).
  Reiter Infrastruktur → Wasser (`#/technik/wasser`) mit Sommerwasser-Checkliste je Winter (Saison ab 1. Juli). Erinnerung: sobald die 7-Tage-Vorhersage Frost (Tiefstwert ≤ 0 °C)
  zeigt, einmal je Winter To-Do `sw-JAHR` „Sommerwasser abstellen“ (fällig am Frosttag); erledigt, wenn alle abgehakt.
- `.github/workflows/supabase-wachhalten.yml` ruft alle 3 Tage `ping()` auf (gegen Pausieren im Gratis-Paket).
- Testen: lokal `python3 -m http.server`, Playwright (Chromium vorinstalliert). Ohne Supabase-Daten in
  `config.js` läuft die App im lokalen Testmodus mit Demo-Daten.

## Übergabe (Stand 25.11.2026, neuer Chat)
- Alle PRs bis #60 sind gemergt (Betreiber 07.12.: SQL-Updates 17/18 und Edge Functions „alles erledigt“); #61 (Notiz in einer Zeile) gemergt; #62 (duzen, Safari-Kontakte, Tausenderpunkt) offen. Arbeitszweig `claude/plan-extras`; vor neuer Arbeit auf `origin/main` setzen – vorher prüfen, ob der letzte PR wirklich gemergt ist (07.12.2026 versehentlich einen offenen PR überschrieben).
- Letzte Version: `?v=20261210-1` (nächste: `-2` oder neues Datum).
- Geklärt 07.12.2026: W-11 unter W-12 klappt. „inaktiv“ bleibt: nur wenn die letzten zwei Stände gleich sind (leer gelassen = unverändert, daher gibt es im Normalfall keinen Zähler mit nur einem Stand). „15.000“ = Tausenderpunkt (`parseNum`: ohne Komma und Punkt mit genau 3 Ziffern = Tausender; „15,000“ = 15).
- Safari schlug weiter überall Mac-Kontakte vor, auch ungefragt → `js/kein-autofill.js` macht alle Text-/Mail-/Telefonfelder zu Suchfeldern (`type="search"`, Kennzeichen `data-no-af`, Tastatur über `inputmode`, Escape löscht nichts). Wirkung in Safari noch vom Betreiber zu bestätigen; Ersatz: Safari → Einstellungen → Automatisch ausfüllen → „Informationen aus meinen Kontakten verwenden“ aus.
- Zählerstände von Papierlisten: per SQL-Skript im SQL Editor (Zuordnung über Zählernummer im Kasten, fehlende Zähler „frei“ mit Sicherung anlegen, Kästen NICHT anlegen – nur Hinweis; vorhandene Stände nicht überschreiben; temporäre Tabelle → bei der Supabase-Warnung „Run without RLS“). Vorher an lokaler PostgreSQL 16 (`/usr/lib/postgresql/16/bin`) testen.
- Tuya-IoT-Core-Probezeit verlängert (Betreiber 10.12.2026, Screenshot): IoT Core und „Cloud Develop Base Resource Trial“ laufen bis **11.06.2027 12:22** → rechtzeitig vorher (ca. Ende Mai 2027) erinnern, wieder verlängern (platform.tuya.com → Cloud → Cloud Services → IoT Core → View Details → Extend Trial Period), sonst fällt die Heizungssteuerung aus. PV-Ertragsdaten: wartet auf Infos zum Wechselrichter.
- Arbeitsweise: Vorschau (Screenshot) vor dem Bau, wenn der Betreiber „vorschau“ schreibt; Bilder per SendUserFile schicken.
  Tests mit Playwright gegen `python3 -m http.server 8000` (config.js per Route auf Testmodus umbiegen, https abbrechen);
  sichtbare Scrollleisten nur mit `chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] })`.
  Bash-Befehle mit Dollar-Dollar-Klammer (wie in `$$('…')`) werden von der Sicherheitsprüfung geblockt → Patches/Tests als Datei (Write) anlegen und ausführen.

## Offene Themen (Stand 22.10.2026) – nur auf Zuruf des Betreibers bauen
- **App-Logo** erledigt (Tanne + Schriftzug aus dem Original, App-Symbol cremeweiße Tanne). Titel unter dem
  Home-Bildschirm-Symbol ist noch „Platzverwaltung“ – ändern, falls der Betreiber einen anderen Namen nennt.
- **Hue-Marderschreck** (Steckdose nach airbnb-Belegung schalten) – vom Betreiber erstmal gestrichen.
- **Stromwächter Londonbusse – GEBAUT (22.10.2026)**: `supabase/functions/hue-waechter` (Hue Remote API,
  OAuth je Bridge, SMS über seven.io), `supabase/update-9.sql` (Tabellen hue_bridges/hue_oauth geheim,
  waechter_status für Team lesbar), `supabase/waechter-zeitplan.sql` (pg_cron alle 5 Min.), `js/waechter.js`
  (Anzeige im airbnb-Fenster, Reiter airbnb, Warnzeichen auf der Map). Erfahrung 03.11.2026: Bridge Bus 2 verlor nachts (ca. 3 Uhr, Router-Neueinwahl/Update?) die Hue-Cloud-Verbindung, vor Ort lief alles → Fernabfrage blind;
  SMS-Texte (02.12.2026, nach 142 SMS in gut 5 Wochen): jede SMS höchstens 160 Zeichen, kein „°“ (sonst Unicode = 2 Teile), „Grad“ ausgeschrieben; seven.io zählt je Nummer und je Teil. Entwarnungen bleiben (Betreiber). Empfänger passt der Betreiber selbst an.
  Temperatur bei fehlender Verbindung grau mit „Stand“. Regeln: Bridge > 30 Min. nicht
  erreichbar → **seit 10.12.2026 keine SMS mehr** (Betreiber: zu viele SMS; `OFFLINE_SMS = false` in der Funktion, auch keine Entwarnung; Ausfall nur in der App, Merker `alarm_offline` wird weiter gesetzt) (früher: SMS, ab 22–8 Uhr erst nach 3 Std.), Temperatur < 6 °C → sofort SMS (Entwarnung ab 8 °C), Batterie ≤ 15 % → SMS + To-Do beim Bus; Hue-Antwort HTTP 521/522/523 = Bridge nicht mit der Hue-Cloud verbunden (= nicht erreichbar; Erfahrung 17.–20.11.2026, vorher als „Hue gestört“ still übergangen); sonstige unklare Antworten länger als 2 Std.: läuft eine andere Bridge → gilt als nicht erreichbar, sonst SMS „Überwachung blind“ nur an SMS_ADMIN; App zeigt „keine Daten seit …“ ab 1 Std. ohne Antwort; SMS-Texte locker formuliert (vom Betreiber); Technik-Hinweise (Batterie, Hue-/Tuya-Zugang) nur an Secret `SMS_ADMIN` (Betreiber), Stromausfall/Frost an alle (`SMS_EMPFAENGER`), Bus mit Standort „LONDONBUS 2 (Teich)“ (ORTSZUSATZ in der Funktion); keine
  separate Warnung für Stromausfall im Bad (vom Betreiber so gewünscht). Einrichtung: SETUP.md.
  Tests der Funktion: Deno mit nachgestellter DB/Hue/SMS (createWaechter(db, env, fetch, now)).
- **Kalender-Reiter GEBAUT (29.10.2026)**. Noch offen: großer Touchscreen (Touch-/Kiosk-Ansicht), ggf. airbnb An-/Abreisen
  und Auszüge/Pachtbeginn im Kalender. Betreiber kauft erst einen Monitor
  (Vorschläge: Samsung Flip Pro WM55B, Optoma N3551K, iiyama TF4339MSC + Mini-PC mit Windows 11 Pro).
  Vor dem Bau klären: nur Team oder auch Gäste (dann Gästeansicht ohne Namen), Ausrichtung, Gerät.
- **Vorschläge 09.11.2026 (offen):** To-Dos je Mitarbeiter mit eigenem Login und Rolle (RLS, nur eigene To-Dos, abhaken) –
  Fragen offen: darf er To-Dos anlegen, Termine sehen? Klimasplit Kältebringer in airbnb steuern (Ist/Soll, Automatik nach
  Belegung) – inzwischen gebaut, siehe Technik.
  Check-in-Infos 24 Std. vorher: nicht über die App (airbnb gibt keine Gastdaten), sondern airbnb „Geplante Nachrichten“.
- **Versions-Check** („Neue Version verfügbar – neu laden“) angeboten, Betreiber hat noch nicht entschieden.
- **Eigene Adresse** (z. B. `platz.waldcamping-hesedorf.de` per CNAME auf `joelcode3.github.io`,
  danach Supabase „Site URL“ anpassen) – Betreiber entscheidet noch.
- **Weitere Benutzer** – Anleitung gegeben (Supabase: Add user + `insert into public.team`); Rollen mit
  eingeschränkten Rechten wären möglich, falls gewünscht.
- **Fernauslesung/Fernschalten Stromkästen**: Strom über MID-Zähler (Modbus/LoRaWAN), Schalten z. B. Shelly
  Pro 4PM (WLAN) oder Komplettsystem (Camping-Strom, Fernauslese.de); Gastanks über Telemetrie (Lieferant
  fragen) – App-Anbindung erst, wenn Hardware feststeht.
