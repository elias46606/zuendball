# Auftrag: „Zündball“, das beste Fußball-Partyspiel fürs Handy

Du baust mit mir ein Browserspiel für mich und meine Freunde. Vorbild und Konkurrenz ist der Modus „Rondo“ auf https://topbinz.io. Wir wollen in genau diesem einen Modus besser sein: schöner, schneller zu starten, lustiger, auf Deutsch.

Das Spiel in einem Satz: Ein Ball mit brennender Lunte geht reihum, jeder nennt schnell eine passende Antwort, die noch keiner hatte, und wer ihn beim Knall hat, verliert ein Herz.

Ich entscheide über Aussehen und Spielgefühl. Technische Entscheidungen triffst du und sagst sie mir in einem Satz.

## 1. So arbeiten wir

1. Lies diesen Auftrag ganz und schau dir alles in `referenz/` an (meine Screenshots, falls vorhanden) sowie `alt/index.html` (Vorversion, falls vorhanden).
2. Öffne topbinz.io selbst im Browser, Handyformat 390×844. Geh auf die Startseite, in den Modus Rondo und in einen eigenen leeren Raum. Nutze nicht „Quick Play“, dort spielen Fremde.
3. Stell mir höchstens fünf Fragen, nur solche, deren Antwort das Ergebnis ändert. Dann schreib einen kurzen Plan.
4. Arbeite in den Etappen aus Abschnitt 9. An jedem **STOPP** zeigst du mir das Ergebnis und wartest auf mein Okay.
5. Leg eine `CLAUDE.md` an mit den festen Regeln aus diesem Auftrag, den Befehlen und den Entscheidungen, die wir treffen.
6. Sag nie, etwas sei getestet, wenn du es nicht getestet hast. Schreib dazu, was nur ein echtes Handy zeigen kann.

## 2. Was die Konkurrenz gut macht

- Es gibt immer eine lebendige Szene. Im Raum stehen echte Figuren auf einem Trainingsplatz, die Herzen schweben über dem Kopf.
- Der Ball ist eine Figur. Er hat Augen und starrt den an, der dran ist.
- Beim Antworten sieht man nur Frage, Feld und Zeitbalken.
- Antworten haben Stufen, von gewöhnlich bis extrem selten. Nach der Antwort erfährt man, wie selten sie war („etwa 1 von 39“).
- Ein Raum ist ein Link oder vier Buchstaben. Ein Konto braucht man nicht.

Dieses Niveau an Leben und Rückmeldung ist unsere Untergrenze.

## 3. Wo wir sie schlagen

| Schwäche dort | Bei uns |
|---|---|
| Nur Englisch, Fragen ohne deutschen Schwerpunkt | Deutsch, mit Bundesliga, DFB-Elf und 2. Liga als Kern |
| Beim ersten Besuch deckt ein Anmeldefenster alles zu | Kein Konto, kein Fenster, sofort spielen |
| Startseite mit rund zehn Modi, einer davon pausiert | Ein Spiel, ein großer Knopf |
| Im Raum liegt der Code auf dem Handy weit unten, Erfolgsmeldungen verdecken ihn | Einladen ist im Raum das Auffälligste und ohne Scrollen sichtbar |
| Kleine, weit gesperrte Pixelschrift | Schrift, die man auch auf einer Party aus Armlänge liest |
| Wer raus ist, hat wenig zu tun | Wer raus ist, spielt von der Bank aus weiter mit |
| Nach dem Spiel bleibt wenig übrig | Spielbericht zum Teilen und eine ewige Tabelle für unsere Gruppe |

## 4. Was an der Vorversion schlecht war

Nicht wiederholen, nichts vom Aussehen übernehmen:

- Namensschilder auf leerer Fläche statt Figuren. Es sah nach Formular aus, nicht nach Spiel.
- Ein gelber Pfeil zeigte auf den Nächsten. Der Ball selbst bewegte sich nie zu jemandem.
- Richtig, falsch und Knall fühlten sich fast gleich an.
- Die Startseite hatte zu viele gleich wichtige Knöpfe und einen Block Regeltext.
- Online-Räume gingen in der Testversion gar nicht, dabei sind sie der Kern.

Brauchbar sind nur die Antwortlisten (`KATEGORIEN`) und die Tippfehler-Erkennung (`norm`, `dist`, `finde`). Prüfe beides, bevor du es übernimmst.

## 5. Look

**Grundidee: Sonntagmorgen, Kreisliga.** Dorfplatz im Sauerland, tiefe Sonne, nasser Rasen, Vereinsheim, Bratwurststand, Ersatzbank, Fichten dahinter. Warmes Tageslicht statt Neon bei Nacht. So erkennt man auf den ersten Blick, dass es nicht TopBinz ist.

- **Figuren:** gezeichnet, kräftige Umrisse, große Köpfe, klar lesbare Silhouetten, kein Pixel-Look. Zusammengesetzt aus Teilen (Kopf, Frisur, Bart, Brille, Trikot, Nummer, Stutzen, Größe), damit jeder in zehn Sekunden sich selbst baut.
- **Bewegungen je Figur:** stehen und atmen, Ball annehmen, passen, Panik, jubeln, vom Knall umfallen, auf der Bank sitzen.
- **Der Ball** ist der Star: alter Lederball mit Lunte und eigenem Charakter. Er wird sichtbar nervöser, glüht, zittert und qualmt. Er soll anders aussehen als der Ball mit den Glotzaugen bei TopBinz.
- **Farben:** Rasen, Kreideweiß, Morgenlicht und kräftige Trikotfarben. Eine einzige Signalfarbe heißt immer „du bist dran“ und kommt sonst nirgends vor.
- **Schrift:** eine markante Schrift für Titel und Knall, eine sehr gut lesbare für den Rest. Frage mindestens 24 px, nichts unter 15 px.

**Verboten:** dunkles Neon, Lila-Verläufe, graue Karten mit runden Ecken als Hauptlayout, Emojis als Grafik, Standard-Icons als Ersatz für Zeichnungen, Platzhalter-Kreise als Figuren.

**Woher die Grafik kommt:** Wenn dir ein Bildwerkzeug zur Verfügung steht (z. B. Higgsfield), schlag mir vor, Hintergrund und Figurenteile damit zu erzeugen, und nenn vorher die Kosten. Sonst zeichnest du in SVG, mit Licht, Schatten und mehreren Ebenen. Prüfe jede Grafik am gerenderten Bild, nicht am Code.

**Eigenständig bleiben:** keine Grafiken, Texte, Namen oder Sounds von TopBinz. Keine echten Vereinswappen und keine Fotos oder Karikaturen echter Spieler. Spieler- und Vereinsnamen kommen nur als Text in Fragen und Antworten vor.

## 6. Ablauf und Bildschirme

**Start.** Szene füllt den Bildschirm. Ein großer Knopf „Raum aufmachen“, darunter klein „Code eingeben“ und „Alleine üben“. Keine Regeln als Text. Wer alleine übt, lernt das Spiel gegen drei Bots.

**Beitreten über Link.** Name eintippen, Figur antippen oder würfeln, „Bereit“. Mehr nicht. Name und Figur merkt sich das Gerät.

**Kabine (Warteraum).** Alle stehen schon als Figuren auf dem Platz und können sich anstupsen, den Ball hochhalten und Reaktionen schicken. „Freunde einladen“ öffnet das Teilen-Menü des Handys. QR-Code für Leute im selben Raum. Einstellungen liegen hinter einem Knopf und haben gute Vorgaben.

**Runde.** Frage groß oben. Ich stehe vorne unten, die anderen im Kreis. Der Ball fliegt wirklich von Figur zu Figur. Komme ich dran: Kamera rückt heran, die Signalfarbe rahmt den Bildschirm, das Feld ist bereit. Ist jemand anderes dran, sehe ich live, was er tippt, und kann meine Antwort vorschreiben.

**Knall.** Kurze Stille, dann Explosion, Zeitlupe, Figur fliegt, Herz platzt, ein Spruch. Danach drei bis fünf Antworten, die noch gegangen wären. Nach spätestens fünf Sekunden läuft die nächste Runde.

**Bank.** Wer raus ist, sitzt sichtbar am Rand. Er stimmt beim VAR ab, schickt Reaktionen und tippt vor jeder Runde, wen es erwischt. Drei richtige Tipps bringen ihn einmal pro Spiel mit einem Herz zurück.

**Ende.** Sieger jubelt auf dem Vereinsheim-Tisch. Dazu ein Spielbericht als Bild im Stil der Lokalzeitung, mit Überschrift, Ergebnis, seltenster Antwort und peinlichstem Moment. Ein Tipp zum Teilen in WhatsApp, ein Tipp für „Nochmal“ mit allen.

## 7. Regeln

- 2 bis 10 Spieler. 3 Herzen, ab 8 Spielern 2 Herzen.
- **Lunte:** Grundwert `12 + 4 × lebende Spieler` Sekunden, zufällig ±35 %, jede Runde 4 % kürzer. Nach jedem Pass bleiben mindestens 4 Sekunden. Nur der Server kennt den Zeitpunkt. Ball und Ticken steigern sich, verraten ihn aber nicht genau.
- Eine falsche oder schon genannte Antwort kostet nur Zeit. Der Grund steht sofort da: „war schon“, „passt nicht“, „meinst du …?“.
- **Seltene Antwort = Steilpass:** Der Nächste wird übersprungen. Bei zwei Spielern halbiert sich stattdessen die Mindestzeit des Gegners.
- **VAR:** Kennt das Spiel eine Antwort nicht, können die anderen „Gilt!“ tippen. Bis vier Spieler reicht eine Stimme, sonst zwei. Diese Antworten werden gespeichert, damit ich sie später in die Liste aufnehmen kann.
- Frage leer gespielt: Alle jubeln, niemand verliert ein Herz.
- Wer die Verbindung verliert, wird übersprungen und hat 60 Sekunden, um mit demselben Platz zurückzukommen.

**Antworten tippen muss leicht sein:**

- Nachname, Spitzname, fehlende Akzente und kleine Tippfehler zählen.
- Ab drei Buchstaben erscheinen bis zu drei Vorschläge zum Antippen. Sie kommen aus der **gesamten** Namensdatenbank, nicht aus den richtigen Antworten, damit sie nichts verraten.
- Passt ein Name auf mehrere Personen, wähle ich per Tipp aus.

**Ton der Texte:** trocken, Kreisliga, nie beleidigend. Beispiele:

- „Den hätte meine Oma auch gewusst. Zählt.“
- „Feinster Steilpass. Linus guckt zu.“
- „War schon. Hör halt zu.“
- „Der Linienrichter hebt die Fahne. Gibt’s nicht.“
- „Elias fliegt bis zum Bratwurststand.“

Schreib mindestens 15 Varianten je Situation, damit sich an einem Abend wenig wiederholt.

## 8. Technik

- **Aufbau:** TypeScript, Vite. Platz und Figuren mit Phaser 4 (aktuelle stabile Version). Nutze die Anleitungen im Ordner `skills/` des Phaser-Repos. Texte, Knöpfe und Eingabefeld sind normales HTML über der Szene.
- **Server:** Cloudflare Worker mit einem Durable Object je Raum (SQLite-Variante, läuft im kostenlosen Tarif) und WebSockets mit Hibernation. Lunte über Alarm. Webseite und Server liegen unter derselben Adresse. Lokal muss alles ohne Konto mit `wrangler dev` laufen.
- **Der Server entscheidet alles:** Reihenfolge, Zeit, richtig oder falsch. Handys bekommen weder den Knallzeitpunkt noch die Antwortliste.
- **Spiellogik** als reine Funktionen in einem eigenen Ordner, ohne Netz und ohne Grafik, damit man sie testen kann.
- **Keine Verbindung direkt zwischen den Handys.** Das scheitert in manchen Netzen.

**iPhone zuerst (Safari, auch aus WhatsApp geöffnet):**

- Die Tastatur verdeckt fast die halbe Höhe. Die Spielansicht muss bei 390×400 sichtbarer Fläche komplett funktionieren: Frage, Ball, wer dran ist, Feld. Nutze `visualViewport`.
- iOS öffnet die Tastatur nur direkt nach einem Tippen. Setz den Fokus deshalb beim Tipp auf „Bereit“ und lass das Feld das ganze Spiel über aktiv.
- Ton startet erst nach einem Tipp und kann stumm sein. Alles Wichtige muss man auch sehen.
- Safari kann nicht vibrieren. Plane nichts, was davon abhängt.
- Nach Bildschirmsperre oder App-Wechsel ist man ohne Zutun wieder im Spiel.

**Fragen:**

- Ziel zum Start: 120 Fragen mit je mindestens 15 Antworten, davon rund 60 % mit Deutschland-Bezug. Drei Stufen: Stammtisch, Kenner, Nerd.
- Je Frage: Text, Stufe, Antworten mit anderen Schreibweisen, Stichtag, Quelle.
- Daten aus Wikidata oder aus Listen, die du mit einer zweiten Quelle abgleichst. Nichts aus dem Gedächtnis. Keine Seiten auslesen, die das verbieten.
- Was du nicht belegen kannst, kommt nicht rein. Lieber 80 saubere Fragen als 120 wacklige.
- Seltenheit am Anfang über die Bekanntheit schätzen (z. B. Zahl der Wikipedia-Sprachversionen), später aus unseren echten Spielen.
- Eigene Fragen anlegen, auch ohne Fußball, zum Beispiel über unsere Schule.

**Daten:** nur Spitzname, Figur und Spielergebnisse. Keine Konten, kein Tracking, keine Werbung. Gruppen löschen sich nach zwölf Monaten ohne Spiel.

## 9. Etappen

**Etappe 1: Look.** Bau drei Standbilder der Spielszene mit fünf Figuren, Ball, Frage und Eingabefeld, jeweils 390×844 und mit offener Tastatur:

- A: Kreisliga-Sonntag wie oben
- B: Stickeralbum, die Figuren als ausgeschnittene Sticker
- C: Tischfußball mit lackierten Blechfiguren

Jedes soll aussehen wie ein Screenshot aus dem fertigen Spiel. **STOPP: Ich wähle.**

**Etappe 2: Ein perfekter Moment.** Eine Runde gegen Bots im gewählten Look: Ball kommt, ich tippe, Pass, Steilpass, falsche Antwort, Knall. Mit allen Animationen und Ton, dafür nur fünf Fragen. Es geht allein ums Gefühl. **STOPP: Ich spiele es.**

**Etappe 3: Online.** Räume, Link, Kabine, Wiederverbinden, 2 bis 10 Spieler. **STOPP: Ich teste mit einem Freund auf zwei Handys.**

**Etappe 4: Alles drumherum.** Figur bauen, Bank, VAR, Ende, Spielbericht, alle Fragen, eigene Fragen.

**Etappe 5: Dranbleiben.** Feste Gruppe mit eigenem Link, ewiger Tabelle und Titeln wie „Steilpass-König“ oder „Bombenleger“. **STOPP vor dem Veröffentlichen.** Online stellst du erst etwas, wenn ich es ausdrücklich sage.

**Nicht bauen:** Shop, Münzen, Kartenpakete, Glücksrad, Rangliste mit Fremden, Chat mit Fremden, App-Store-Version.

## 10. Wann es fertig ist

- Ein Freund ist nach dem Tipp auf den Link in unter 15 Sekunden in der Kabine und braucht nur Name und „Bereit“.
- Wer noch nie gespielt hat, versteht es in der ersten Runde ohne Erklärung.
- Man erkennt in einer halben Sekunde, wer dran ist, auch ohne Ton und bei zehn Spielern.
- Zwischen Absenden und sichtbarer Reaktion liegen unter 100 ms. Ist der Server noch nicht so weit, zeigt das Handy schon die Schussbewegung.
- Flüssig auf einem drei Jahre alten iPhone. Startseite im Mobilfunknetz in unter drei Sekunden bedienbar.
- Wer sein Handy 30 Sekunden sperrt, ist danach wieder drin.
- Bedienbar mit einer Hand. Kontraste gut lesbar. „Bewegung reduzieren“ wird beachtet.

**So prüfst du:**

1. Tests für Spiellogik und Antworterkennung. Dazu 1.000 simulierte Spiele mit 2 bis 10 Spielern: Keines hängt, keine Runde bricht, die mittlere Dauer liegt bei fünf Spielern zwischen 6 und 12 Minuten.
2. Playwright mit mehreren Browsern gleichzeitig, auch WebKit: ein ganzes Spiel, jemand fliegt raus, jemand verliert die Verbindung, jemand kommt spät.
3. Screenshots jedes Bildschirms bei 390×844, 390×400, 360×640 und 1440×900, mit 2, 5 und 10 Spielern und sehr langen Namen.
4. Bevor du mir etwas zeigst: Leg deinen Screenshot neben den passenden von TopBinz. Schreib die fünf schwächsten Stellen von unserem auf und behebe sie. Sieht unserer schlechter aus, ist die Etappe nicht fertig.

Fang jetzt mit Schritt 1 bis 3 aus Abschnitt 1 an.
