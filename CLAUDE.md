# Zündball

Fußball-Partyspiel fürs Handy, auf Deutsch. Ein Ball mit brennender Lunte geht reihum, jeder nennt schnell eine passende Antwort, die noch keiner hatte; wer ihn beim Knall hat, verliert ein Herz. Vorbild und Konkurrenz: Modus „Rondo“ auf topbinz.io. Der vollständige Auftrag liegt in `docs/AUFTRAG.md`.

## Wer entscheidet was
- Der Auftraggeber entscheidet Aussehen und Spielgefühl. Technik entscheidet Claude und sagt sie in einem Satz.
- An jedem STOPP (Etappen unten) Ergebnis zeigen und auf Okay warten.
- Nie behaupten, etwas sei getestet, wenn es nicht getestet ist. Dazuschreiben, was nur ein echtes Handy zeigen kann.
- Nichts veröffentlichen (Deploy), bevor der Auftraggeber es ausdrücklich sagt.

## Feste Regeln
**Look A „Sonntagmorgen, Kreisliga“ (gewählt 2026-12-16).**
- Gezeichnete Figuren aus Teilen (Kopf, Frisur, Bart, Brille, Trikot, Nummer, Stutzen, Größe), kräftige Umrisse, große Köpfe. Kein Pixel-Look.
- Der Ball ist der Star: alter Lederball mit Lunte, eigener Charakter, wird nervöser, glüht, zittert, qualmt. Anders als der TopBinz-Ball.
- Eine einzige Signalfarbe heißt „du bist dran“ und kommt sonst nirgends vor: `--signal: #e4ff1a` (Leibchen-Gelb). Nicht für Trikots, Knöpfe oder Deko verwenden.
- Schrift: Frage mindestens 24 px, nichts unter 15 px. Text: Atkinson Hyperlegible Next. Titel/Knall je Look: Alfa Slab One (A), Bowlby One (B), Ultra (C).
- Verboten: dunkles Neon, Lila-Verläufe, graue Karten mit runden Ecken als Hauptlayout, Emojis als Grafik, Standard-Icons statt Zeichnungen, Platzhalter-Kreise als Figuren.
- Keine Grafiken, Texte, Namen oder Sounds von TopBinz. Keine echten Vereinswappen, keine Fotos/Karikaturen echter Spieler. Echte Namen nur als Text in Fragen und Antworten.
- Jede Grafik am gerenderten Bild prüfen, nicht am Code.

**Spiel**
- 2–10 Spieler. 3 Herzen, ab 8 Spielern 2.
- Lunte: Grundwert `12 + 4 × lebende Spieler` s, zufällig ±35 %, jede Runde 4 % kürzer; nach jedem Pass mindestens 4 s. Nur der Server kennt den Zeitpunkt; Ball und Ticken verraten ihn nicht genau.
- Falsche oder doppelte Antwort kostet nur Zeit; Grund sofort sichtbar („war schon“, „passt nicht“, „meinst du …?“).
- Seltene Antwort = Steilpass: Nächster wird übersprungen; bei zwei Spielern halbiert sich die Mindestzeit des Gegners.
- VAR: unbekannte Antwort, andere tippen „Gilt!“; bis 4 Spieler reicht 1 Stimme, sonst 2. Solche Antworten speichern.
- Frage leer gespielt: alle jubeln, niemand verliert ein Herz.
- Verbindung weg: wird übersprungen, 60 s Zeit, um mit demselben Platz zurückzukommen.
- Antworten: Nachname, Spitzname, fehlende Akzente, kleine Tippfehler zählen. Ab 3 Buchstaben bis zu 3 Vorschläge aus der **gesamten** Namensdatenbank (verrät nichts). Mehrdeutiger Name → Auswahl per Tipp.
- Ton: trocken, Kreisliga, nie beleidigend. Mindestens 15 Varianten je Situation.

**Technik**
- TypeScript, Vite, Phaser 4.3.0 für Platz und Figuren. Texte, Knöpfe, Eingabefeld sind HTML über der Szene. Phaser-Regeln: `node_modules/phaser/skills/` (zuerst `phaser4-core`).
- Server: Cloudflare Worker, ein Durable Object (SQLite) je Raum, WebSockets mit Hibernation, Lunte über Alarm. Seite und Server unter derselben Adresse. Lokal ohne Konto mit `wrangler dev`.
- Der Server entscheidet alles (Reihenfolge, Zeit, richtig/falsch). Handys bekommen weder Knallzeitpunkt noch Antwortliste.
- Spiellogik als reine Funktionen in eigenem Ordner, ohne Netz und Grafik, mit Tests.
- Keine direkte Verbindung zwischen Handys.
- iPhone zuerst: Spielansicht muss bei 390×400 sichtbarer Fläche komplett funktionieren (`visualViewport`). Fokus beim Tipp auf „Bereit“ setzen und Feld das ganze Spiel aktiv lassen. Ton erst nach Tipp, alles Wichtige auch sichtbar. Kein Vibrieren einplanen. Nach Sperre/App-Wechsel automatisch wieder drin.
- Fragen: Wikidata oder Listen mit zweiter Quelle abgeglichen, nichts aus dem Gedächtnis. Je Frage: Text, Stufe (Stammtisch/Kenner/Nerd), Antworten mit Schreibweisen, Stichtag, Quelle. Lieber weniger, dafür belegt. Rund 35–40 % Deutschland-Bezug (bis 2026-12-17: 60 %).
- Daten: nur Spitzname, Figur, Spielergebnisse. Keine Konten, kein Tracking, keine Werbung. Gruppen löschen sich nach 12 Monaten ohne Spiel.
- Nicht bauen: Shop, Münzen, Glücksrad, Chat mit Fremden, Rangliste mit Fremden außer der weltweiten Tagesaufgaben-Liste (seit 2026-12-18), App-Store-Version, Bezahlen mit echtem Geld (vorerst). Tütchen mit Aussehen und Sammelkarten gibt es seit 2026-12-17, aber nur erspielt, nie gekauft.

## Etappen
1. Look: drei Standbilder A/B/C, 390×844 und mit Tastatur. **STOPP: Auftraggeber wählt.**
2. Ein perfekter Moment: eine Runde gegen Bots, alle Animationen und Ton, fünf Fragen. **STOPP: er spielt.**
3. Online: Räume, Link, Kabine, Wiederverbinden, 2–10 Spieler. **STOPP: Test mit Freund auf zwei Handys.**
4. Alles drumherum: Hauptmenü (Spind mit Figur und Lieblingsteam, Tagesaufgabe, Spielerpass, Tütchen und Album), Bank, VAR, Ende, Spielbericht, alle Fragen, eigene Fragen. **STOPP: Menü-Look zeigen (`docs/etappe4/`).**
5. Dranbleiben: feste Gruppe („Truppe“), ewige Tabelle, Titel/Pokale, weltweite Tagesaufgaben-Liste. **STOPP: Entwürfe zeigen (`docs/etappe5/`), STOPP vor dem Veröffentlichen.**

## Befehle
- `npm run dev` – Vite auf http://127.0.0.1:5173 (`/stills.html?look=a|b|c&kb=0|1`, `/lab.html` Figuren, `/lab-ball.html` Ball)
- `npm run stills` – rendert die Standbilder nach `docs/etappe1/`
- `node tools/pruef/menue.mjs <ordner> [chromium|webkit] [basis]` – klickt das echte Hauptmenü durch (Name, Spind alle Reiter, Teams, Pass, Album, Tütchen, ganze Tagesaufgabe, Üben mit eigener Figur), 24 Bilder; `HOEHE=400` für offene Tastatur, `HOEHE=667` kleines iPhone (Dev-Server muss laufen)
- `node tools/pruef/menue-start.mjs <ordner> [chromium|webkit]` – Startseite mit Server (Freunde, Code) bei 844/667/400, prüft, dass alles im Bild ist (`npm run dev` + `npm run server`)
- `node tools/menue-bilder.mjs [ordner]` – rendert die Menü-Entwürfe (`/menue.html?s=start|spind|team|tag|pass|tuete`) nach `docs/etappe4/`
- `npm test` – Vitest
- `npm run typen` – Typprüfung (Seite und Server)
- `npm run veroeffentlichen` – Einzeldatei bauen und mit `wrangler deploy` hochladen (nur mit Okay des Auftraggebers; hier mit `CLOUDFLARE_API_TOKEN=proxy-injected CLOUDFLARE_ACCOUNT_ID=3f41f92ae7a0bcda6f3798f0e504c091 WRANGLER_SEND_METRICS=false`, der echte Token kommt vom Proxy)
- `npm run server` – baut die Einzeldatei und startet Seite + Server lokal mit `wrangler dev` auf http://127.0.0.1:8787 (Raum-Link: `/r/CODE`). Für Vite mit Hot Reload: `npm run dev` zusätzlich, `/api` wird an 8787 weitergereicht.
- `node tools/pruef/netz.mjs` – Server ohne Browser: Raum, zwei Leute + Bot, Wegfall/Rückkehr, Spiel bis Abpfiff
- `node tools/pruef/mehr.mjs <ordner>` – drei Browser (Chromium, WebKit, Chromium 390×400): aufmachen, per Link und per Code rein, Neuladen mitten im Spiel, Bilder
- `node tools/pruef/zehn.mjs <ordner>` – zehn Leute auf dem Platz, Bilder bei 844 und 400
- `npm run einzeldatei` – ganzes Spiel als eine Datei nach `dist-einzel/index.html` (läuft per Doppelklick, ohne Server)
- `node tools/pruef/spiel.mjs <chromium|webkit> <höhe> <sekunden> <ordner>` – spielt automatisch und macht Bilder (Dev-Server muss laufen; `NUR_KNALL=1`, `URL=` für andere Adresse)
- `python3 -I tools/daten/baue_fragen.py` / `baue_namen.py` – Fragen und Namensdatenbank neu aus Wikipedia/Wikidata bauen. Fragen stehen in `tools/daten/katalog.py` (je Frage eine de- und eine en-Quelle). `NUR=id1,id2` baut nur diese und behält den Rest, `RAUS=1` zeigt aussortierte Einträge, `FRISCH=1` umgeht den Zwischenspeicher `tools/daten/.cache/`. Danach immer `baue_namen.py`.
- `python3 -I tools/daten/erkunde.py 'de.wikipedia.org|Seite'` – zeigt die Tabellen einer Seite (`BSP=1` Beispielzeile, `ROH=1` auch Tabellen ohne wikitable-Klasse)
- `node tools/pruef/bank.mjs <ordner> [chromium|webkit]` – Übung mit 1 Herz (`/?herzen=1&runden=N`), sitzt auf der Bank, tippt, schickt Reaktion, spielt bis zum Abpfiff, lädt das Spielbericht-Bild herunter (`RUNDEN=`, `HOEHE=`; Dev-Server)
- `node tools/pruef/var.mjs <ordner>` – zwei echte Leute (Chromium 844, WebKit 400): eigene Fragen in der Kabine an/aus, jeder nennt einmal eine unbekannte Antwort, der andere tippt „Gilt!“, prüft `/api/var` (`npm run server`)
- `node tools/pruef/eigene.mjs <ordner> [chromium|webkit]` – Menü „Eigene Fragen“: anlegen, ändern, damit üben (`HOEHE=400`; Dev-Server)
- Dev-Adresse: `/?frage=ID` eine Frage, `/?runden=N` kurze Übung, `/?herzen=N` eigene Herzen in der Übung
- `curl https://…/api/var` – alle per VAR anerkannten Antworten (Frage, Text, wie oft, zuletzt), zum späteren Aufnehmen in die Listen
- `node tools/pruef/tabelle.mjs <ordner>` – Bestenliste mit echtem Server: drei Leute (Chromium, WebKit, Chromium mit 400 hoch), Truppe gründen, per Link `/t/CODE` und per Code beitreten, Tagesaufgabe verschieden gut, Truppe/Weltweit/Pokale, Austreten, zum Schluss Bilder mit vorgegebenen Pokalen (`npm run server` + `npm run dev`). Lokale Server-Daten löschen: `.wrangler/state/v3/do` (Worker vorher stoppen)
- `node tools/pruef/raus.mjs <ordner> [chromium|webkit]` – Knopf „zurück ins Hauptmenü“ im Spiel (zweimal tippen) bei 844 und 400, danach wieder üben (Dev-Server)
- `node tools/pruef/ipad.mjs <ordner> [webkit|chromium]` – Spiel auf iPad-Maßen mit offener Tastatur (quer 1194×300, 1180×330, 1133×290; hochkant 834×760; quer ohne Tastatur), meldet, was aus dem Bild ragt (`MASSE=BxH,…`, `FRAGE=id`; Dev-Server)
- `node tools/tiktok/aufnahme.mjs <frage-id> <ziel.mp4> "Name1,Name2" ["Zeile oben"]` – TikTok-Video 1080×1920: Vorspann (`tools/tiktok/karte.html?art=hook`), echte Übungsrunde mit 1 Runde (ich tippe die Namen, wenn ich dran bin), Abspann (`?art=ende`, „Link in Bio“, keine Adresse). Nur Chromium (CDP-Screencast, Playwrights Videoaufnahme ignoriert die Pixeldichte), ohne Ton, Spielteil mit `TEMPO` (Standard 1,25) schneller. Videos landen in `tiktok/` (nicht im Repo), Texte in `tiktok/TEXTE.md`. `node tools/tiktok-start.mjs <png>` = Startbild Ball auf Look-A-Platz fürs KI-Video
- `node tools/tiktok/film.mjs <szene> <ziel.mp4> [t1,t2,…]` – gezeichneter TikTok-Kurzfilm Bild für Bild (30 fps, 1080×1920) mit Spielton (gleiche Rezepte wie `ton.ts`, offline gerendert, auf −1 dB Spitze). Drehbücher in `tools/tiktok/szenen.ts` (`neuer`, `igor`, `schluss` = nur Abspann); Seite `tools/tiktok/film.html`. Mit Zeiten am Ende nur Standbilder `<ziel>-t.png`; `NUR_TON=1` mischt nur den Ton neu (braucht `<ziel>.bild.mp4`). Dev-Server muss laufen. `node tools/tiktok/ki-tisch.mjs <png>` = Startbild Biertisch fürs KI-Video
- `node tools/pruef/frage.mjs <ordner> [chromium|webkit] id1,id2` – spielt einzelne Fragen in der Übung an (Dev: `/?frage=ID`), Bilder bei 844 und 400, meldet, wenn etwas aus dem Bild ragt

## Aufbau
- `shared/raum.ts` – ein Spielraum: Kabine, Plätze, Chef, Bots, Spielablauf, 60-s-Rückkehr. Keine Timer: `frist()` sagt, wann `zeit(jetzt)` dran ist; Zustand ist reines JSON (`stand()`). Läuft auf dem Server und genauso in der Übungsrunde.
- `server/index.ts` – Worker (`/api/neu`, `/api/raum/CODE` als WebSocket, `/api/tabelle/*` Bestenliste, sonst statische Seite) und `RaumDO` (Durable Object, SQLite, Hibernation, Alarm = nächste Frist); `wrangler.jsonc`
- `server/tabelle.ts` – `WeltDO` (ein Objekt `welt`: Tagesergebnisse 60 Tage, Summe je Gerät, Serien, bester Platz, Sperre je Anschluss) und `TruppeDO` (je Truppen-Code: Mitglieder, Tage 400 Tage, Pokale werden beim Lesen ausgerechnet, löscht sich nach einem Jahr ohne Spiel per Alarm). Antwort-Typen in `shared/tabelle-typen.ts`
- `shared/tag.ts` – Tagesaufgabe für Handy und Server: Fragen des Tages (deutscher Kalendertag), Punkte, `werteTag` (Server rechnet nach), Kalenderwochen, `truppenPokale`, `fuehrung`, `tabellenName` (Spitznamen-Filter)
- `src/netz/tabelle.ts` – Aufrufe der Bestenliste; Geräteschlüssel in localStorage `zb-ich` (der Server speichert nur den Hash)
- `src/netz/verbindung.ts` – online (WebSocket, Neuverbinden, Token je Raum in localStorage `zb-platz-CODE`) und Übung (Raum im Browser mit 3 Bots)
- `shared/logik/` – reine Spiellogik mit Tests (`text`, `erkennen`, `lunte`, `runde`, `bots`, `simulation`); `shared/protokoll.ts` Nachrichten Server↔Handy; `shared/sprueche.ts` Sprüche
- `data/fragen.json` (210 Fragen mit Quellen + Revision), `data/namen.json` (Vorschlags-Namen je Art: person, verein, land, stadion), `data/abweichungen.json` (Quellen-Widersprüche); erzeugt von `tools/daten/` (`katalog.py` Fragen, `baue_fragen.py` Abgleich, `quelle.py` Wikipedia/Wikidata mit Zwischenspeicher)
- `src/main.ts` – HTML-Oberfläche und Ablauf (Start, Kabine, Spiel, Ende); `src/scene/Spiel.ts` – Phaser-Spielszene (ab 6 Leuten zwei Reihen + Seiten, mit Tastatur Zickzack)
- `src/spiel/kader.ts` – zehn Trikots/Figuren, Platz-Nummer → Figur; `shared/bots.ts` – zehn Bot-Namen mit Profil; `src/spiel/ton.ts` WebAudio-Töne
- `src/art/figure.ts` – Figur aus Teilen → SVG-Text (Posen: stehen, annehmen, passen, panik, jubeln, umfallen, bank; Ansicht vorne/hinten; Stil kreis/sticker/blech)
- `src/art/ball.ts` – Lederball mit Lunte, Nervosität 0–3
- `src/scene/Platz.ts` – Phaser-Szene: Hintergrund, Figurenkreis, Ball
- `src/menue/menue.ts` – Hauptmenü (Start, Spind, Spielerpass, Album, Tütchen, Tagesaufgabe, Eigene Fragen, Tabelle mit Reitern Truppe/Weltweit/Pokale); `src/menue/zeichnungen.ts` gezeichnete Symbole; `src/styles/menue.css`
- `src/profil/` – `profil.ts` (Profil in localStorage `zb-profil`: Figur, Teams, Punkte, Freigeschaltetes, Karten, Tütchen, Tagesergebnisse), `katalog.ts` (Farben, Teile, Pass-Stufen und Belohnungen, 40 erfundene Karten, Vereine/Länder mit Farben), `tag.ts` (Tagesaufgabe: Fragen des Tages, Punkte)
- `shared/eigene.ts` – eigene Fragen prüfen/säubern (`pruefeEigene`), in Spielfragen (Art `frei`) umbauen; `src/profil/eigene.ts` speichert sie im Gerät (`zb-eigene`)
- `src/spiel/bericht.ts` – Spielbericht als Lokalzeitungs-Bild („Kreisbote“, Canvas → PNG); `src/art/tisch.ts` – Bierzelttisch, auf dem der Sieger jubelt
- `shared/aussehen.ts` – erlaubte Figurenteile, `pruefeAussehen` (Server säubert die Figur aus `hallo`), `istSignalNah` (kein Leibchen-Gelb in Trikots)
- `src/styles/` – HTML-Oberfläche je Look; `src/ui/tastatur.ts` nur Attrappe für Standbilder
- `src/assets/kabine.jpg` – Spind-Hintergrund (eingebettet, weil der Worker nur die Einzeldatei ausliefert); `public/bg/` – Hintergründe (Higgsfield, nano_banana_3); Originale lokal in `art-quellen/` (nicht im Repo)
- `alt/index.html` – Vorversion: nur `KATEGORIEN` und `norm`/`dist`/`finde` sind brauchbar, Aussehen nicht übernehmen

## Entscheidungen
- 2026-12-16: Gruppe 4–5 Leute, sehr fußballfest → Fragen starten standardmäßig auf Kenner und Nerd.
- 2026-12-16: Higgsfield für Hintergründe, Budget bis 100 Credits. Figuren und Ball in SVG (müssen aus Teilen gebaut und animiert werden). Verbraucht bis Etappe 1: 4,5 Credits.
- 2026-12-16: Signalfarbe Leibchen-Gelb `#e4ff1a`.
- 2026-12-16: Jeder Spieler trägt sein eigenes Trikot (Erkennbarkeit bei 10 Spielern).
- 2026-12-16: Ich stehe vorne unten in Rückenansicht (Nummer auf dem Rücken), die anderen schauen zum Ball.
- 2026-12-16: Hohe Pixeldichte: Phaser im Scale-Modus NONE mit Spielgröße × devicePixelRatio und zoom 1/dpr; Kamera-Zoom = dpr, Welt in CSS-Pixeln.
- 2026-12-16: SVG-Texturen als base64-data-URL laden (Phaser-Loader erwartet base64).
- Vorversion geprüft: `norm` macht ae/oe/ue → a/o/u auf beiden Seiten (passt), `finde` wählt bei mehrdeutigem Nachnamen still den ersten → muss nachfragen. Listen wirken aus dem Gedächtnis → jede gegen zwei Quellen prüfen.
- Repo ist öffentlich: TopBinz-Screenshots bleiben lokal (`referenz-topbinz/` ist in .gitignore).
- 2026-12-16: Look A „Kreisliga“ gewählt.
- 2026-12-16: Etappe 3: Server und Übung benutzen dieselbe Klasse `Raum`; die Übung simuliert 40–100 ms Latenz.
- 2026-12-16: Lunten-Anzeige absichtlich ungenau (Nervosität nach geschätzter Grundzeit, Seil nie leer, Ticken mit Zufall), damit sie den Knall nicht verrät.
- 2026-12-16: Seltenheit = Sprachversionen des Wikipedia-Artikels relativ zur bekanntesten Antwort; „etwa 1 von N“ = round(1,5 / b^1,6); Steilpass ab N ≥ 5.
- 2026-12-16: Quellen: de- und en-Wikipedia-Liste mit fester Revision, Abgleich per Wikidata-QID; Widersprüche in `data/abweichungen.json`, strittige Einträge raus.
- 2026-12-16: Töne werden mit WebAudio erzeugt, keine Audiodateien.
- 2026-12-16: WebKit-Tests brauchen die Umgebung „zuendball“ (erlaubt cdn.playwright.dev) und `npx playwright install-deps webkit`.
- 2026-12-16: Raumcode 4 Buchstaben ohne I/O; Link `/r/CODE`. Erster Mensch ist Chef (pfeift an, holt/entfernt Bots); geht er, wird der Nächste Chef. Max. 10 Plätze, wer während eines Spiels kommt, spielt ab dem nächsten.
- 2026-12-16: Wer weg ist, wird übersprungen (Ball springt mit Mindestzeit weiter, Meldung „weg“); nach 60 s ist er im Spiel raus, in der Kabine ist der Platz frei. Neu laden = mit Token zurück auf denselben Platz.
- 2026-12-16: In der Kabine tippt jeder auf „Bereit“ (setzt den Fokus fürs Eingabefeld, iPhone-Regel); der Chef mit „Anpfiff“.
- 2026-12-16: Vorschlag und Auswahl bei „meinst du“/„welcher?“ gehen nur an den Spieler selbst (sind Antworten); Mittippen wird nur von dem gezeigt, der dran ist.
- 2026-12-16: Server-Herzschlag: Handy schickt alle 20 s „ping“, das Durable Object antwortet automatisch ohne aufzuwachen; nach Sperre/App-Wechsel klopft das Handy an und verbindet neu, wenn nichts zurückkommt.
- 2026-12-16: Leerer Raum (niemand verbunden) wird nach 6 h gelöscht.
- 2026-12-16: Online auf Wunsch des Auftraggebers: https://zuendball.elihesse2008.workers.dev (Cloudflare Free, Worker „zuendball“).
- 2026-12-16: Die Seite steckt als Einzeldatei im Worker (Text-Modul), nicht als Workers Assets: der Asset-Upload braucht einen eigenen Upload-Schlüssel, den der Proxy dieser Umgebung durch den API-Token ersetzt (401). Seite mit ETag + no-cache, damit Updates sofort ankommen.
- 2026-12-17: Etappe 2 und 3 abgenommen: Test mit einem Freund auf zwei Handys über die echte Adresse, alles hat funktioniert. Stand in `main` übernommen.
- 2026-12-17: Themenwünsche für Fragen: alle Wettbewerbe (Bundesliga/Pokal, Nationalmannschaft, Europapokal, ausländische Ligen), dazu 2./3. Liga, Frauenfußball, Transfers/Trainer, Stadien/Geschichte. Ganze Geschichte gleichmäßig. Kein Lieblingsverein bevorzugt.
- 2026-12-17: Auftrag erweitert (Auftraggeber): richtiges Hauptmenü wie bei der Konkurrenz. Solo-Modus = Tagesaufgabe (5 Fragen, je eine Antwort, Punkte nach Seltenheit, Vergleich in der Gruppe). Tütchen mit Aussehen für die Figur und zufälligen Sammelkarten. Spielerpass mit Stufen, nur durchs Spielen, ohne Geld (Bezahlen bräuchte Stripe, Impressum, Widerruf, Konten; später nur auf ausdrücklichen Wunsch). Lieblingsverein und Nationalteam: nur Name und Farben, keine Wappen.
- 2026-12-17: Sammelkarten zeigen erfundene Kreisliga-Typen (Platzwart, ewiger Libero …), keine echten Spieler (Persönlichkeitsrechte, Regel „echte Namen nur in Fragen“). Stufen: Kreisliga, Bezirksliga, Landesliga, Legende.
- 2026-12-17: Menü-Farben: Vereinsrot `#c62f2b` für den Hauptknopf, Stempelblau `#2c4f9e` für den Spielerpass; Leibchen-Gelb bleibt allein „du bist dran“. Kabine-Hintergrund `src/assets/kabine.jpg` (Higgsfield, 1 Credit; gesamt 5,5).
- 2026-12-17: Profil (Figur, Teams, Pass, Album) zunächst im Gerät (localStorage), keine Konten.
- 2026-12-17: Menü-Look abgenommen („Look passt, einbauen“). Die Startseite ist jetzt das Hauptmenü; die alte Starttafel gibt es nur noch für Einladungslinks (`/r/CODE`).
- 2026-12-17: Eigene Figur geht im `hallo` an den Server, der sie mit `pruefeAussehen` säubert und an alle weitergibt; wer mit geänderter Figur zurückkommt, wird neu verteilt.
- 2026-12-17: Spielerpass: 200 Punkte je Stufe, 30 Stufen; Tagesaufgabe +100, Spiel zu Ende +50, Steilpass +10, doppelte Karte +20. Belohnungen: Stufe 3/6/…/30 ein Teil, 10 und 20 Legenden-Tütchen, sonst ein Tütchen. Neues Profil startet mit einem Tütchen.
- 2026-12-17: Tütchen: 3 Karten, Kreisliga 62 / Bezirksliga 26 / Landesliga 9 / Legende 3 %; 30 % Chance, dass die dritte ein Tütchen-Teil ist; Legenden-Tütchen hat mindestens eine Landesliga-Karte.
- 2026-12-17: Tagesaufgabe läuft im Handy (Fragen aus dem Datum gewürfelt, 30 s je Frage, Punkte = 100 + 100·log2(N) bei „etwa 1 von N“). „Ergebnis schicken“ teilt nur Punkte, nie Antworten. Vergleich in der Gruppe kommt mit der festen Gruppe (Etappe 5).
- 2026-12-17: Menü-Höhenstufen über `visualViewport` als `data-hoehe` am Menü: „knapp“ unter 720 px (kleines iPhone), „eng“ unter 540 px (Tastatur offen). CSS-Media-Queries reichen nicht, weil iOS bei Tastatur nur den sichtbaren Ausschnitt verkleinert.
- 2026-12-17: Hauptmenü online auf Wunsch des Auftraggebers („Online stellen“), Stand Zweig `etappe-4`, Worker-Version 7edd7b8e.
- 2026-12-17: 57 Fragen (52 neu) nach den Themenwünschen, je Frage de- und en-Wikipedia per Wikidata-QID abgeglichen; Antwort ist nur, was in beiden steht. Rund 54 % mit Deutschland-Bezug (31 von 57). Weggelassen, weil keine zweite vollständige Quelle: Meister der Frauen-Bundesliga, Champions-League-Siegertrainer, Rekordtransfers, Torschützenkönige der 2. Liga.
- 2026-12-17: Umbenannte Vereine/Staaten werden über Paare in `NACHFOLGER` (baue_fragen.py) zusammengeführt (z. B. 1. FFC Frankfurt ↔ Eintracht Frankfurt Frauen, Turbine Halle ↔ Hallescher FC, Vereinigte Arabische Republik ↔ Ägypten). Typprüfung: Personenfragen nur Menschen, Vereins-/Stadionfragen keine Orte (Einwohnerzahl) und keine Menschen.
- 2026-12-17: Neue Antwortart `stadion` (Erkennung wie Verein, Füllwörter Stadion/Arena/Park … fallen weg).
- 2026-12-17: Online-Spiele ziehen standardmäßig nur Kenner- und Nerd-Fragen (Stammtisch nur, wenn weniger als 12 übrig wären), leichtere eher zuerst, aber gemischt. Die Tagesaufgabe nimmt weiter alle Stufen.
- 2026-12-17: Test `tests/fragen.test.ts`: jede Antwort jeder Frage ist mit vollem Namen erreichbar, Nachnamen führen zur Antwort oder zur Auswahl.
- 2026-12-17: Auftraggeber fragt nach App-Store-Version, Werbung (Geld pro Einblendung) und TikTok-Werbung. Erklärt: Capacitor-Hülle, Kosten, Werbenetz, Recht (Einwilligung, Impressum, Gewerbe). Noch nicht beschlossen; der Auftrag verbietet bisher Werbung und App-Store-Version.
- 2026-12-17: 57 Fragen online auf Wunsch des Auftraggebers („Fragen online stellen“), Stand Zweig `etappe-4`, Worker-Version 14739d46.
- 2026-12-17: Spind-Reparatur allein online auf Wunsch des Auftraggebers („Reparatur online stellen“, iPad zeigte leere Kacheln): Commit 98f2d63, Worker-Version 1edf06fe. Bank/VAR/Bericht noch nicht online. Menü auf Tablets eine Spalte bis 600 px; Kachelbilder feste Größe.
- 2026-12-17: VAR: Nur eine unbekannte Antwort (nicht „passt nicht“) eines Menschen startet ihn. Abstimmen dürfen die anderen verbundenen Menschen, auch von der Bank; bis 4 Spieler 1 Stimme, sonst 2 (höchstens so viele, wie abstimmen können; ohne Abstimmer kein VAR). Der VAR endet, sobald der Ball weitergeht, beim Knall oder Abpfiff. Anerkannte Antworten zu Fußballfragen sammelt ein eigenes Durable Object (`__var__`, höchstens 3000), lesbar unter `/api/var`.
- 2026-12-17: Bank: Wer raus ist, sitzt sichtbar am Rand, tippt vor der Runde, wen es erwischt (gilt bis 6 s nach Rundenbeginn, sonst für die nächste), und schickt Reaktionen (9 feste Rufe, höchstens alle 1,5 s). 3 richtige Tipps bringen ihn einmal pro Spiel mit 1 Herz zurück. Bots auf der Bank tippen auch.
- 2026-12-17: Ende: Sieger jubeln auf dem Bierzelttisch vor dem Vereinsheim, darunter der „Kreisbote“ mit Überschrift, Tabelle, Antwort des Tages (seltenste), Szene des Spiels (peinlichster Moment), Steilpass-König, Videobeweis. „Bericht teilen“ schickt das Bild übers Teilen-Menü (sonst Download + WhatsApp-Link). Die Spiel-Adresse steht nicht im Bild. „Nochmal“ des Chefs holt alle zurück und pfeift sofort wieder an.
- 2026-12-17: Eigene Fragen: im Gerät (bis 40 Fragen, je bis 150 Antworten, Schreibweisen mit „/“). Der Chef schaltet sie in der Kabine dazu: Aus / Gemischt (zwischen die Fußballfragen gestreut) / Nur eigene (dann so viele Runden wie Fragen). Keine Vorschläge beim Tippen (würden Antworten verraten). Der Server nimmt Nachrichten mit eigenen Fragen bis 120 000 Zeichen an, alle anderen bis 2000.
- 2026-12-17: Prüfmaß Spieldauer laut Auftrag: 1000 simulierte Spiele, Median bei 5 Spielern 6–12 min (zuletzt 6,6).

- 2026-12-17: Ganze Etappe 4 online auf Wunsch des Auftraggebers („Alles online stellen“): Bank, VAR, Spielbericht, eigene Fragen. Commit 616f0b1, Worker-Version 9ce4d463.
- 2026-12-18: Auftraggeber: „etwas zu Deutschland fokussiert, mehr internationale Fragen“. 25 neue internationale Fragen (Copa Libertadores/Sudamericana, Pokalsieger-Cup, Super Cup, Klub-WM, Premier-League-Vereine, Pokalsieger Spanien/Italien/Frankreich/Niederlande/Schottland, Meister Schottland/Belgien/Österreich/Türkei/Brasilien/Argentinien, Goldener Schuh, 30+ Champions-League-Tore, Afrikas/Südamerikas Fußballer des Jahres, EM-Gastgeber, Kader Frankreich 2018, Argentinien 2022, Portugal 2016). Jetzt 82 Fragen, 31 mit Deutschland-Bezug (38 %); Test prüft 30–45 %. Nicht genommen: Gold Cup, Konföderationen-Pokal, Asienmeister (zu wenige Antworten), Weltfußballerin (en-Liste nur bis 2009), Kader Spanien 2010/Brasilien 2002/Italien 2006 (keine de-Tabelle).
- 2026-12-18: 82 Fragen (25 international neu) online auf Wunsch des Auftraggebers („Fragen online stellen“). Commit e353250, Worker-Version 96a2a997.
- 2026-12-18: Auftraggeber: „viel mehr Fragen, auch über Clubs selbst, auch schwieriger“. 31 neue: Spieler mit 100+ Spielen für 18 Vereine (Bayern, BVB, HSV, Werder, Gladbach, Eintracht, VfB, Arminia, Real, Barça, Man United, Liverpool, Arsenal, Inter, Benfica, Leeds, Aston Villa, Leicester; Schwelle je nach Liste Liga- oder Pflichtspiele), Nationalspieler mit 50+ Länderspielen (England, Frankreich, Italien, Niederlande, Österreich, Schweiz; Schottland 40+), DFB-Spielerinnen 50+, Spieler mit 100+ Länderspielen bzw. 50+ Länderspieltoren, Torschützenkönige Landesmeister/Champions League, UEFA-Pokal/Europa League, Ligue 1. Jetzt 113 Fragen (Kenner 52, Nerd 52, Stammtisch 9), Deutschland-Bezug 35 %. Nicht genommen: Galatasaray (de-Liste ohne Spielzahlen), Trainerlisten der Vereine (keine de-Listen), Schalke/Köln/Leverkusen/Juventus/Milan/Chelsea (keine Liste in einer der Sprachen). Einzeldatei jetzt 3,6 MB (gzip 1,4 MB). `anz()` in katalog.py liest Spielzahlen (größte Zahl der Zelle, Spaltenname genau vor Anfang).
- 2026-12-18: 113 Fragen online auf Wunsch des Auftraggebers („Fragen online stellen“). Commit a10ac00, Worker-Version 3109191e.
- 2026-12-18: Auftraggeber will eine „all time high“-Bestenliste: beides, eure Gruppe und weltweit. Gezählt werden Tagesaufgabe und Titel/Pokale (nicht Siege). Damit ist eine weltweite Liste mit Fremden erlaubt, aber nur für die Tagesaufgabe, mit Spitznamen, ohne Konten. Dafür muss der Server die Tagesaufgabe nachrechnen (Antworten prüfen), sonst kann jeder Punkte erfinden. Entwürfe: `node tools/menue-bilder.mjs docs/etappe5` mit `NUR=tabelle,welt,vitrine`.
- 2026-12-18: Bestenliste eingebaut („Look passt, einbauen“). Vierter Reiter „Tabelle“ unten: Unsere Truppe (ewige Tabelle im Schaukasten), Weltweit (Heute/Ewig), Pokale (Vitrine). Technik: Der Server rechnet jede Tagesaufgabe nach (`werteTag`: der getippte Text muss die gewählte Antwort treffen, auch per „meinst du“/Auswahl), je Gerät und Tag nur ein Ergebnis, höchstens 30 Ergebnisse je Anschluss und Tag (Hash der IP mit Tagessalz). Wer die Antworten aus der Seite liest, kann trotzdem schummeln: die Antworten stecken in der Seite (Übung ohne Server). Keine Konten: Geräteschlüssel `zb-ich`, gespeichert wird nur sein Hash; neues Handy = neuer Eintrag.
- 2026-12-18: Tag der Tagesaufgabe ist jetzt der Kalendertag in Deutschland (gleiche Fragen weltweit). Ergebnis von gestern wird noch angenommen (wer kurz vor Mitternacht anfängt).
- 2026-12-18: Truppe: Code fünf Buchstaben ohne I/O, Link `/t/CODE`, höchstens 30 Leute, eine Truppe je Gerät (Wechseln möglich). Wer gründet oder beitritt, bringt sein Ergebnis von heute und gestern mit. Austreten löscht seine Tage in der Truppe; der Letzte raus löscht die Truppe. Pokale nur für abgeschlossene Wochen (Mo–So) und Monate und nur, wenn mindestens zwei gespielt haben; Gleichstand: alle Besten bekommen ihn. Wochenpokal = meiste Punkte der Woche, Monatsschale = meiste Punkte im Monat, Seltenheits-Wimpel = seltenste Antwort im Monat. Serien (7/30 Tage) und Welt-Wimpel (einmal Top 100 am Tag) zählt die Weltliste je Gerät.
- 2026-12-18: Spitznamen in Tabellen: 2–14 Zeichen, Buchstaben/Ziffern/Leerzeichen/. - _ ', kurze Sperrliste (Schimpfwörter, NS-Bezüge); sonst „Spieler 123“. Weltliste zeigt nur Spitzname und Schal-Farben (Verein, sonst Nationalteam), die Truppe auch die Figur.
- 2026-12-18: Migration `v2` in `wrangler.jsonc` legt `WeltDO` und `TruppeDO` an (beim ersten Deploy nötig, danach nicht mehr ändern).
- 2026-12-18: Bestenliste online auf Wunsch des Auftraggebers („Online stellen“), mit Migration v2 (WeltDO, TruppeDO). Danach Nachbesserung: eine gelöschte Truppe antwortete mit 500 statt 404 (Tabellen werden jetzt erst beim Gründen angelegt). Worker-Version 3f6025f0.
- 2026-12-18: Auftraggeber: „Wir brauchen mehr Fragen“. 27 neue: WM 2026 (Teilnehmer, Stadien, Kader Weltmeister Spanien, Deutschland, Argentinien, Frankreich, England, Brasilien, Portugal), laufende Saison 2026/27 (Vereine Bundesliga, 2. und 3. Liga, Premier League, LaLiga, Serie A, Ligue 1, Ligaphase Champions League), EM-2024-Teilnehmer, WM-Finalisten und -Finalstadien, Supercup, englischer Ligapokal, portugiesischer Pokal, Kroatien 50+, Nürnberg 100+ Spiele, Kader Spanien EM 2012 und 2024. Jetzt 140 Fragen (Stammtisch 14, Kenner 68, Nerd 58), Deutschland-Bezug 34 %. Saison-Fragen haben Stichtag und müssen zur nächsten Saison neu gebaut werden. Nicht genommen: Lautern (de-Liste verlinkt kaum Spieler), Torschützenkönige der Premier League (de-Tabelle nicht lesbar), Ajax/Atlético (keine de-Tabelle), Frauen-Bundesliga 2026/27 (keine de-Seite).
- 2026-12-18: Auftraggeber: „Knopf zurück zum Hauptmenü im Spiel“. Runder Knopf mit gezeichnetem Vereinsheim oben rechts in der Fragetafel (ersetzt die rechte Schraube), auch bei offener Tastatur sichtbar. Erster Tipp: wird rot mit „Raus?“, zweiter Tipp innerhalb von 3 s: zurück ins Hauptmenü (online sofort „tschuess“, der Platz wird frei; die anderen spielen weiter). Eingabefeld behält beim Tippen den Fokus.
- 2026-12-18: Auftraggeber: „Fragen zu bestimmten besonderen Spielen“. 16 neue: Wer spielte im 7:1, im Wunder von Bern, im Jahrhundertspiel 1970, in der Nacht von Sevilla, in den WM-Finals 1966/1990/2014/2022/2026 und den CL-Finals 1997/1999/2005/2012/2013/2020/2024. Quelle: Aufstellung im de-Spielbericht (nur Eingesetzte, dazu Trainer und Schiri) gegen die en-Aufstellungstabellen (auch Ersatzbank, Trainer hinter „Manager:“); der Abgleich lässt genau die Eingesetzten übrig. Helfer `A()` in katalog.py. Jetzt 156 Fragen (Stammtisch 14, Kenner 76, Nerd 66), Deutschland-Bezug 38,5 %. Test „Bank“ wählt den Bankspieler jetzt so, dass er nicht gerade den Ball hat (hing vom Fragenbestand ab).
- 2026-12-18: Knopf ins Hauptmenü und 156 Fragen online auf Wunsch des Auftraggebers („Ja stelle die Fragen online“). Commit 4606acc, Worker-Version 20bbfb07.
- 2026-12-18: iPad-Meldung (Freund): Tastatur verdeckt das Feld, Namensvorschläge lassen sich nicht immer antippen. Auf iPad-Maßen im Test passt alles; vermutete Ursache: Safari meldet die sichtbare Höhe beim Aufklappen der Tastatur zu früh und dann nicht mehr. Darum misst das Spiel nach Fokus, resize und Drehen bis 1,5 s lang nach, bis die Höhe 250 ms stabil ist. Vorschläge (Spiel und Tagesaufgabe) lösen schon beim Berühren aus und werden nur neu gezeichnet, wenn sich die Liste ändert (vorher konnte ein Neuzeichnen den Tipp verschlucken). Nur ein echtes iPad zeigt, ob es behoben ist. `menue.mjs` mit HOEHE=400 bricht schon vorher am ausgeblendeten Titel ab (Prüfskript, nicht das Spiel).
- 2026-12-18: Auftraggeber: „heute 200 Fragen schaffen“. Runde 5, 54 neue: Aufstellungen von 25 weiteren Endspielen (WM 1986/1998/2002/2006/2010/2018, EM 1980/1996/2004/2008/2016/2021/2024, CL 2001/2002/2008/2009/2010/2011/2014/2019/2022/2023/2025/2026), 25 Kader (WM 2014 Deutschland/Argentinien/Niederlande/Brasilien, WM 2018 Kroatien/Belgien, WM 2022 Frankreich/Marokko/Deutschland, EM 2021 Italien/England/Deutschland, EM 2024 England, WM 2026 Niederlande/Kroatien/Marokko/USA/Belgien/Japan/Mexiko/Österreich, EM 1988/2000/2012/2016 Deutschland), Vereine der Ligen Portugal/Niederlande/Türkei/Schottland 2026/27. Jetzt 210 Fragen (Stammtisch 15, Kenner 114, Nerd 81), Deutschland-Bezug 35,2 %. Nicht genommen: EM-Finals 1972/1976 und Landesmeister-Finals 1974/1983/1987 (keine de-Aufstellung), Kader WM 1990/1994/1998/1982 und EM 2004 Deutschland (keine de-Tabelle). Bei Aufstellungen fällt auf, wie viele Fragen jetzt „wer spielte in …“ sind (92 von 210 Kader/Aufstellungen); nächste Runden eher andere Arten.
- 2026-12-18: 210 Fragen und iPad-Reparatur online auf Wunsch des Auftraggebers („Online stellen“). Commit 8d1a6b0, Worker-Version 460f461e.
- 2026-12-19: TikTok angefangen (Auftraggeber): 3 Videos, er lädt selbst hoch und legt den Sound in der App drüber. Zwei Challenge-Videos aus echter Spielszene (7:1, Ballon d'Or) und ein KI-Video „Ball mit Lunte“ (Higgsfield MAGI-2, 8 s, 20 Credits, Higgsfield gesamt jetzt 25,5 von 100; Startbild ist unser eigener SVG-Ball auf dem Look-A-Platz, damit der Ball gleich aussieht). Keine Adresse im Bild, nur „Link in Bio“.
- 2026-12-19: Adresse soll ohne den Namen auskommen: Kontoname „elihesse2008“ → „zuendball“ (zuendball.zuendball.workers.dev; „zuendball.workers.dev“ allein geht bei Cloudflare nicht). Die API lehnt das Ändern eines bestehenden Kontonamens ab (Fehler 10036), das geht nur im Dashboard. Danach gehen alte Links (auch /r/ und /t/) nicht mehr; Truppen und Weltliste bleiben, weil der Worker gleich bleibt.
- 2026-12-19: Auftraggeber: Videos „tot langweilig“. Neu: zwei gezeichnete Kurzfilme mit unseren Figuren (Format „Kurzfilm mit Figuren“, 8–12 s, mit Spielton, er legt zusätzlich einen TikTok-Sound drunter): „Neuer war schon“ (wer doppelt nennt, fliegt) und „Igor wer?“ (seltene Antwort = Steilpass, Belanow etwa 1 von 17 laut data/fragen.json). Dazu ein wildes KI-Video „Bierzelt“ (MAGI-2, Startbild aus unseren Figuren am Biertisch). Die erste KI-Fassung färbte nach dem Knall alle Gesichter schwarz vor Ruß (wirkt wie Blackface) und wurde verworfen; neue Fassung mit „Gesichter bleiben sauber, kein Ruß“ im Prompt. In KI-Prompts nie Ruß/schwarze Gesichter verlangen. Higgsfield gesamt jetzt 65,5 von 100 Credits.

