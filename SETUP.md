# Einrichtung: Datenbank & Login (Supabase) und Veröffentlichung (GitHub Pages)

Dauer: ca. 20 Minuten. Es fallen keine Kosten an (kostenloser Tarif von Supabase und GitHub).

Solange die Schritte 1–6 nicht erledigt sind, läuft die App im **lokalen Testmodus**
(keine Anmeldung, Daten nur im jeweiligen Browser).

---

## 1. Supabase-Projekt anlegen

1. Auf <https://supabase.com> registrieren und **„New project“** wählen.
2. Name z. B. `platzverwaltung`, **Region: „Central EU (Frankfurt)“** (Daten bleiben in Deutschland).
3. Ein Datenbank-Passwort vergeben und sicher aufbewahren (wird von der App nicht benötigt).
4. Warten, bis das Projekt bereit ist (1–2 Minuten).

## 2. Tabellen anlegen

1. Im Projekt links **„SQL Editor“** öffnen → **„New query“**.
2. Den kompletten Inhalt der Datei [`supabase/schema.sql`](supabase/schema.sql) einfügen → **„Run“**.
3. Eine neue Abfrage öffnen und die eigene E-Mail-Adresse freischalten:

   ```sql
   insert into public.team (email, name) values ('deine@email.de', 'Dein Name');
   ```

Nur E-Mail-Adressen in der Tabelle `team` können Daten sehen oder ändern – auch wenn
sich jemand anderes einen Zugang verschaffen sollte.

## 3. Selbst-Registrierung abschalten

**Authentication → Sign In / Providers** (bzw. „Providers → Email“):
**„Allow new users to sign up“ ausschalten.** Benutzer werden ausschließlich eingeladen.

## 4. Adresse der App hinterlegen

**Authentication → URL Configuration:**

- **Site URL:** `https://joelcode3.github.io/WCH-web-app-test/`
- **Redirect URLs:** dieselbe Adresse hinzufügen (optional zusätzlich `http://localhost:8000` zum lokalen Testen)

Wichtig für die Links in Einladungs- und „Passwort vergessen“-Mails.

## 5. Benutzer einladen

1. **Authentication → Users → „Add user“ → „Send invitation“**, E-Mail-Adresse eingeben.
2. Die Person zusätzlich in die Tabelle `team` eintragen (**Table Editor → team → Insert row**
   oder per SQL wie in Schritt 2).
3. Die Person bekommt eine E-Mail, klickt den Link und legt in der App ihr Passwort fest.

Für dich selbst genauso – oder unter „Add user“ → „Create new user“ direkt ein Passwort
vergeben (Haken bei „Auto Confirm User“ setzen).

### Spätere Datenbank-Updates

Wenn neue Felder dazukommen, liegt im Ordner `supabase/` ein Update-Skript (z. B. `update-2.sql`).
Es wird genauso wie oben im **SQL Editor** eingefügt und mit **Run** ausgeführt. Die Skripte
lassen sich gefahrlos mehrfach ausführen. Wer neu einrichtet, braucht nur `schema.sql`
(enthält alle Updates).

`update-5.sql` (To-Dos & Orte) legt zusätzlich den privaten Foto-Speicher **todo-fotos** an –
unter „Storage“ muss dafür nichts von Hand eingerichtet werden.

### Airbnb-Kalender einrichten (Ferienunterkünfte)

Die App zeigt die Belegung der Unterkünfte live aus den Airbnb-Kalendern. Weil der Browser Airbnb
nicht direkt abfragen darf, holt eine kleine Supabase-Funktion die Kalender ab (einmal einrichten):

1. `supabase/update-7.sql` im **SQL Editor** ausführen (falls noch nicht geschehen).
2. Im Supabase-Dashboard links **Edge Functions** → **Deploy a new function** → **Via Editor**.
3. Als Namen genau `airbnb-kalender` eintragen.
4. Den vorhandenen Beispieltext löschen und den kompletten Inhalt von
   `supabase/functions/airbnb-kalender/index.ts` einfügen → **Deploy function**.
5. Bei der Funktion unter **Details** den Schalter **Verify JWT** ausschalten und speichern.
   Das ist unbedenklich: Die Funktion liest die Unterkünfte mit dem Login der App, ohne Login
   und ohne Team-Eintrag gibt sie nichts heraus.

Die Kalender-Links (Airbnb → Inserat → Verfügbarkeit → Kalender verbinden → **Kalender exportieren**)
trägt man in der App ein: Karte → Unterkunft antippen → **Bearbeiten** → „Airbnb-Kalender-Link“.
Sie stehen nur in der geschützten Datenbank, nicht im öffentlichen GitHub-Projekt.

### Stromausfall- und Frostwarnung (Londonbusse, Hue Bridge, SMS)

Die Supabase-Funktion `hue-waechter` prüft alle 5 Minuten jede verbundene Hue Bridge:
ist sie länger als 30 Minuten nicht erreichbar (Strom oder Internet weg; beginnt der Ausfall nachts
zwischen 22 und 8 Uhr, erst nach 3 Stunden – nächtliche Hue-/Router-Aussetzer), fällt ein
Hue-Bewegungsmelder unter 6 °C (Frostgefahr, sofort, Entwarnung ab 8 °C) oder wird eine Melder-Batterie
schwach, kommt eine SMS – und eine Entwarnung, sobald alles wieder in Ordnung ist.
Seit 10.12.2026 ist die SMS bei „Bridge nicht erreichbar“ aus (zu viele SMS; Schalter `OFFLINE_SMS` in der
Funktion) – der Ausfall steht nur noch in der App. Frost-SMS gehen an alle, Technik-Hinweise an `SMS_ADMIN`.
In der App steht der Zustand beim Bus (Map → Bus antippen) und im Reiter **airbnb**.

Einmal einrichten (ca. 45 Minuten):

1. **Datenbank:** `supabase/update-9.sql` im **SQL Editor** ausführen.
2. **SMS-Dienst (seven.io):** auf seven.io ein Konto anlegen, Guthaben aufladen (z. B. 10 €),
   dann unter **Developer → API Keys** einen Schlüssel erzeugen und kopieren.
3. **Hue-Entwicklerzugang:** auf developers.meethue.com anmelden (kostenlos registrieren),
   oben **Remote Hue API appids** → **Add new Remote Hue API appid**:
   - App name: `Platzverwaltung Waldcamping`
   - Callback URL: `https://erobbkjhfauwvzfegeiw.supabase.co/functions/v1/hue-waechter`
   - Application description: `Stromausfall- und Frostwarnung`
   → **Submit**. Angezeigt werden **ClientId** und **ClientSecret** – gleich gebraucht.
4. **Funktion anlegen:** Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor**,
   Name genau `hue-waechter`, Beispieltext löschen, kompletten Inhalt von
   `supabase/functions/hue-waechter/index.ts` einfügen → **Deploy function**.
   Danach bei der Funktion unter **Details** den Schalter **Verify JWT** ausschalten und speichern
   (die Hue-Anmeldung springt ohne Login zur Funktion zurück; alle Knöpfe prüfen selbst das Team-Login).
5. **Geheime Einstellungen:** Supabase → **Edge Functions** → **Secrets** → je **Add new secret**:
   - `HUE_CLIENT_ID` = ClientId aus Schritt 3
   - `HUE_CLIENT_SECRET` = ClientSecret aus Schritt 3
   - `SEVEN_API_KEY` = Schlüssel aus Schritt 2
   - `SMS_EMPFAENGER` = Handynummern, mit Komma getrennt, z. B. `0171 1234567, 0160 7654321`
   - optional `SMS_ABSENDER` = Absendername (max. 11 Zeichen, Standard `WCHesedorf`)
   Diese Werte stehen nur bei Supabase, nicht im öffentlichen GitHub-Projekt.
   - `SMS_ADMIN` (optional): deine eigene Handynummer – Technik-Hinweise (Batterie schwach, Hue- bzw. Tuya-Zugang
     abgelaufen) gehen dann nur an diese Nummer statt an alle. Warnungen zu Stromausfall/Frost gehen weiter an alle.
6. **5-Minuten-Takt:** `supabase/waechter-zeitplan.sql` im **SQL Editor** ausführen.
7. **Busse verbinden:** In der App Map → Londonbus 1 antippen → **Mit Hue verbinden** → mit dem
   Hue-Konto anmelden, bei mehreren Bridges **die Bridge von Bus 1** wählen, erlauben → die App
   meldet „Hue verbunden“. Dasselbe für Londonbus 2 (dort die andere Bridge wählen).
8. **Test-SMS** im selben Fenster antippen – die SMS sollte in wenigen Sekunden ankommen.

Temperatur: Hue-Bewegungsmelder (innen) ganz normal in der Hue-App an der Bridge des Busses
anmelden und sinnvoll benennen (z. B. „Bad Bus 1“). Er erscheint dann automatisch beim Bus.
Im kalten Bus Lithium-AAA-Batterien verwenden.

### Heizung in den Londonbussen (Klimaanlagen Kältebringer über Tuya)

Die Klimaanlagen (Kältebringer KB34 = TCL-Gerät) hängen in der App **Smart Life**. Das Smart-Life-Konto ist
mit dem Tuya-Cloud-Projekt **Platzverwaltung** (platform.tuya.com, Rechenzentrum **Central Europe**) verknüpft;
dort stehen beide Geräte mit Berechtigung **Controllable**. Die Supabase-Funktion `klima` liest stündlich
an/aus, Soll-Temperatur und Temperatur am Gerät (gemessen oben am Innengerät) und schaltet nach der
airbnb-Belegung: Abreisetag ab 11 Uhr Heizen auf 16 °C, Anreisetag ab 15 Uhr auf 22 °C (nur Oktober–April,
je Bus abschaltbar, Temperaturen im Bearbeiten-Modus der Map änderbar).

1. `supabase/update-14.sql` im **SQL Editor** ausführen (legt die Tabelle `klima` an und trägt die beiden
   Geräte-IDs für Londonbus 1 und 2 ein).
2. **Secrets:** Supabase → **Edge Functions** → **Secrets**: `TUYA_CLIENT_ID` und `TUYA_CLIENT_SECRET`
   (Tuya → Projekt → **Overview**: Access ID / Access Secret).
3. **Funktion anlegen:** **Edge Functions** → **Deploy a new function** → **Via Editor**, Name **klima**,
   Inhalt von `supabase/functions/klima/index.ts` einfügen → **Deploy function**. Danach bei der Funktion
   unter **Details** den Schalter **Verify JWT** ausschalten und speichern.
4. **Stundentakt:** `supabase/klima-zeitplan.sql` im **SQL Editor** ausführen.
5. **Tuya-Probezeitraum:** IoT Core ist ein kostenloser Probezugang, der regelmäßig verlängert werden muss
   (platform.tuya.com → Cloud → Cloud Services → IoT Core → View Details → **Extend Trial Period**).
   Läuft er ab, kommt eine SMS und die App zeigt „Tuya-Zugang abgelaufen“.

Koppeln einer Klimaanlage mit Smart Life (z. B. nach neuem WLAN-Passwort): Smart Life „+“ → Gerät hinzufügen →
Großes Haushaltsgerät → Klimaanlage, nur 2,4-GHz-WLAN. Kopplungsmodus: Klimaanlage 1 Minute stromlos und wieder
einschalten oder auf der Fernbedienung OPTION → DISPLAY mehrmals langsam schalten (bis es piept / „AP“);
die genaue Tastenfolge steht nicht in der Anleitung. Neue Geräte erscheinen automatisch im Tuya-Projekt; die Geräte-ID dann in der Tabelle
`klima` eintragen.

### Aufgaben aus Microsoft To Do übernehmen

Aufgaben in Microsoft To Do (privates Microsoft-Konto), deren Titel mit **„Camping“** beginnt, landen alle
15 Minuten in der To-Do-Liste (Kennzeichen „To Do“, das Wort „Camping“ fällt weg). Änderungen in To Do
(Titel, Notiz, Fälligkeit, erledigt) kommen mit; in der App auf „Erledigt“ gesetzt → in To Do abgehakt.
Sonst wird nichts nach To Do geschrieben.

1. **App-Registrierung bei Microsoft** (kostenlos): https://entra.microsoft.com mit einem Microsoft-Konto
   anmelden (Microsoft verlangt evtl. ein kostenloses Azure-Konto) → **App registrations** → **New registration**:
   - Name: `Platzverwaltung`
   - Supported account types: **Personal Microsoft accounts only**
   - Redirect URI: **Web** → `https://erobbkjhfauwvzfegeiw.supabase.co/functions/v1/ms-todo`
   - **Register**. Auf der Übersicht die **Application (client) ID** kopieren.
   - **Certificates & secrets** → **New client secret** (Laufzeit 24 Monate) → den **Value** kopieren
     (wird nur einmal angezeigt).
   - **API permissions** → **Add a permission** → Microsoft Graph → **Delegated** → `Tasks.ReadWrite`
     und `offline_access` hinzufügen.
2. **Secrets** in Supabase (Edge Functions → Secrets): `MS_CLIENT_ID` (Application ID) und
   `MS_CLIENT_SECRET` (Value des Client Secrets).
3. `supabase/update-15.sql` im **SQL Editor** ausführen.
4. Funktion **ms-todo** anlegen (Deploy a new function → Via Editor, Inhalt von
   `supabase/functions/ms-todo/index.ts`), danach **Verify JWT** ausschalten.
5. `supabase/ms-todo-zeitplan.sql` im **SQL Editor** ausführen.
6. In der App **Einstellungen → Microsoft To Do → Mit Microsoft verbinden** und mit dem Konto anmelden,
   dessen To-Do-Liste übernommen werden soll (z. B. der Kollege meldet sich kurz am eigenen Gerät an).
   Das Client Secret läuft nach 24 Monaten ab – dann neues Secret anlegen und in Supabase ersetzen.

### Pausieren verhindern (kostenloses Supabase-Paket)

Supabase pausiert kostenlose Projekte nach 7 Tagen ohne Nutzung. Die GitHub-Aufgabe
`.github/workflows/supabase-wachhalten.yml` fragt deshalb alle 3 Tage kurz bei der Datenbank an
(ohne Daten zu lesen). Läuft automatisch; unter GitHub → **Actions** sieht man die Durchläufe.
Hinweis: GitHub stoppt geplante Aufgaben, wenn im Repository 60 Tage lang nichts passiert
(GitHub schickt vorher eine E-Mail) – dann unter Actions einmal „Enable workflow“ klicken.

## 6. Zugangsdaten in die App eintragen

**Project Settings → API Keys** (oder oben der Button **„Connect“**):

- **Project URL** (z. B. `https://abcdefgh.supabase.co`)
- **Publishable key** (ältere Projekte: **„anon public“**)

Beide Werte in [`js/config.js`](js/config.js) unter `supabase` eintragen – oder einfach an
Claude schicken, dann wird es erledigt. Diese beiden Werte dürfen öffentlich sein;
**niemals** den `service_role`/„secret“-Key verwenden!

```js
supabase: {
  url: 'https://abcdefgh.supabase.co',
  anonKey: 'sb_publishable_…',
},
```

Ab jetzt erscheint beim Öffnen der App die Anmeldung, und alle Geräte arbeiten mit
demselben Datenbestand. Die leere Datenbank kann unter **Daten → Sicherung importieren**
(z. B. mit einer Sicherung aus dem Testmodus) oder **Daten → Demo-Daten laden** befüllt werden.

## 7. GitHub Pages einschalten

1. Im Repository **Settings → Pages**.
2. **Source:** „Deploy from a branch“.
3. **Branch:** den Branch mit der App wählen (aktuell `claude/wonderful-mendel-xsvwgh`,
   nach dem Zusammenführen `main`), Ordner **`/ (root)`** → **Save**.
4. Nach 1–2 Minuten ist die App erreichbar unter
   <https://joelcode3.github.io/WCH-web-app-test/>.

Auf dem iPhone in Safari öffnen → **Teilen → „Zum Home-Bildschirm“** – dann startet sie wie eine App.

---

## Gut zu wissen

- **Pausierung im Gratis-Tarif:** Supabase pausiert kostenlose Projekte nach ca. 7 Tagen
  ohne Nutzung. Im Dashboard lässt sich das Projekt mit einem Klick wieder starten.
  Bei regelmäßiger Nutzung passiert das nicht.
- **Datensicherung:** Der Gratis-Tarif enthält keine herunterladbaren Backups.
  Deshalb regelmäßig in der App **Daten → Sicherung exportieren** (z. B. nach jeder Ablesung).
- **E-Mails:** Der eingebaute Mailversand von Supabase ist auf wenige Mails pro Stunde begrenzt –
  für ein kleines Team ausreichend. Für eigene Absenderadresse: Authentication → Emails → SMTP.
- **Datenschutz:** Mieterdaten sind personenbezogen. Supabase bietet einen
  Auftragsverarbeitungsvertrag (DPA) an; mit Region Frankfurt liegen die Daten in der EU.
- **Wer hat was geändert:** Jede Zeile in der Datenbank speichert Zeitpunkt (`updated_at`)
  und Benutzer (`updated_by`) der letzten Änderung.
- **Kalender und airbnb-Belegungsverlauf:** Einmal `supabase/update-10.sql` im **SQL Editor** ausführen.
  Danach speichert die App eigene Kalender-Einträge und merkt sich vergangene airbnb-Buchungen
  (airbnb liefert diese später nicht mehr mit). Die Wettervorhersage kommt von Open-Meteo (kostenlos, ohne Anmeldung).
