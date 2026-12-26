# Farsi-Voc

Karteikarten-Trainer für Farsi-Vokabeln aus dem Kurs „Ba ham“. Läuft als Web-App (PWA) auf dem Home-Bildschirm.

## Starten
1. Repo auf GitHub: Settings → Pages → Source: „Deploy from a branch“, Branch `main`, Ordner `/ (root)`.
2. Nach kurzer Zeit ist die App unter `https://mkoebrich.github.io/Farsi-Voc/` erreichbar.
3. Auf dem iPhone in Safari öffnen → Teilen → „Zum Home-Bildschirm“.

## Dateien
- `index.html`, `style.css`, `app.js`: die App
- `konj.js` und `data/verben.json`: die Konjugation (siehe Abschnitt „Verben konjugieren“)
- `data/vocab.json`: Vokabelliste, 916 Einträge (`id`, `fa`, `fin`, `de`, `bsp`, `quelle`, `manuell`). `bsp` ist eine Liste von Beispielsätzen mit `fa`, `fin`, `de`, `quelle`.
- In `vocab.json`, `vocab-kurs.json`, `vocab-ergaenzung.json` und `extra.json` hat jedes Wort und jeder Satz ein Feld `tts` (Vorlesetext mit Vokalzeichen), erzeugt mit dem Skript `tts_vokalisieren.py` aus der Umschrift (`fin`). Das Skript liegt nicht im Repo. Neue Wörter bekommen ihr `tts` damit, siehe Skript-Kopf.
- `data/vocab-kurs.json`: Vokabeln aus den Tafelbildern des Kurses (IDs ab 4101, derzeit 164 Wörter), die in der Liste noch fehlten. Weitere Kursdokumente kommen hier oder in eine weitere Ergänzungsdatei.
- `flag-iran.svg`, `flag-de.svg`: die beiden Flaggen im Sprachschalter (Löwe-und-Sonne-Flagge von 1964 bis 1980 für Farsi, Deutschlandflagge für Deutsch)
- `data/vocab-ergaenzung.json`: zusätzliche Wörter im gleichen Format wie `vocab.json` (IDs ab 4001), derzeit 55 Läden. Wird beim Laden angehängt, `vocab.json` bleibt unverändert.
- Optionales Feld `stamm` an einem Wort (in `vocab.json`, `vocab-ergaenzung.json`, `vocab-kurs.json`): der Wortstamm in Umschrift, ohne Bindestrich und Hochkomma (z. B. `bāzi` bei „bāzi“ und „bāzi kardan“). Es steht nur bei Wörtern, die sich einen Stamm mit mindestens einem weiteren Wort teilen.
- `data/stamm-de.json`: pro Stamm Farsi-Schrift (`fa`), Vorlesetext (`tts`) und deutsche Bedeutung (`stammDe`), aus dem Grundwort mit der kürzesten deutschen Übersetzung.
- `data/extra.json`: Zusatzdaten pro Wort-ID: Niveau (`n`), Themen (`t`) und Synonyme (`s`) mit Hinweis und Beispielsatz. Ein Entwurf, nicht aus dem Kurs: Niveau, Themen und besonders die Farsi-Sätze der Synonyme sollte jemand mit Farsi-Kenntnissen gegenlesen. Nicht jedes Wort hat Synonyme. Ohne diese Datei läuft die App weiter, nur Filter und Synonyme fehlen.
- `sw.js`: Offline-Nutzung (Cache `farsi-voc-v65`; bei jeder Änderung an Dateien die Versionsnummer erhöhen)
- `widget/wort-des-tages.js`: Scriptable-Widget für den Home-Bildschirm (zufälliges Wort mit zufälligem Beispielsatz)

## Verben konjugieren
Auf der Startseite (Knopf „Verben konjugieren“) und auf der aufgedeckten Karte eines Verbs (Knopf „Konjugieren“). Alle Verben der App sind dabei, auch Komplexverben wie `kār kardan`.

- Zeitformen: Präsens (Gegenwart), Progressiv Präsens (Verlaufsform Gegenwart), Präteritum (abgeschlossene Vergangenheit), Imperfekt (durative Vergangenheit), Progressiv Imperfekt (Verlaufsform Vergangenheit), Perfekt (vollendete Gegenwart), Plusquamperfekt (Vorvergangenheit), Futur I (unvollendete Zukunft), Futur II (Vorzukunft), Konjunktiv Präsens (Möglichkeitsform Gegenwart), Konjunktiv Perfekt (Möglichkeitsform Vergangenheit), Imperativ (Befehlsform, du / ihr). Jeweils bejaht und verneint.
- Die Formen werden per Regel erzeugt (`konj.js`). `data/verben.json` enthält pro Grundverb nur zwei Stämme (Präteritalstamm, Präsensstamm) mit Umschrift und `tts` sowie Sonderkennzeichen (z. B. `dāshtan` ohne mi-, `budan` mit Kopula hastam/nistam).
- Ein neues Verb, dessen Grundverb schon in `verben.json` steht, ist automatisch dabei, sobald es in der Vokabelliste steht (Farsi und Umschrift enden auf dem Grundverb). Ein neues Grundverb braucht einen Eintrag in `verben.json`.
- Unter der Tabelle stehen Hinweise zur Zeitform (z. B. ugs. Formen, Etiketten wie „literarisch“ oder „selten“) und eingeklappt alle gleich geschriebenen Formen anderer Verben oder Zeitformen. Diese Liste entsteht automatisch aus den Regeln.
- Passiv mit shodan (Partizip + shodan, nur 3. Person) bei Verben mit Objekt; Komplexverben und Verben ohne Objekt haben es nicht.
- Schriftsprache und Alltagssprache: Zwei Kacheln über der Tabelle wechseln die Ansicht (sie sind immer sichtbar). „Schriftsprache“ zeigt die geschriebene Form (bei budan mit Nominalteil zusätzlich die „kurz“-Zeilen). „Alltagssprache“ zeigt die gesprochene Teheraner Form: kurzer Stamm (mi-ram), 3. Sg. -e, 2./3. Pl. -in/-an, ā vor n wird u (khundam, tunestam, umadam), Perfekt wie Präteritum (raftam, 3. Sg. rafte), Imperativ Plural -in (berin), Passiv mi-she, Verlaufsformen dāri mi-ri. Bei Komplexverben wird der Nominalteil mit gesprochen (tamum, dandun, mehrabun). Gibt es für eine Zeitform keine eigene Alltagsform (z. B. Futur), steht ein Hinweis darüber, welche Formen man stattdessen nimmt.
- Hinweise mit „Unter Vorbehalt“ (z. B. shemordan, neveshtan, shekastan, istādan, Passiv Futur) sind noch nicht gesichert und sollten mit der Lehrkraft geklärt werden. Die Umschrift in den Beispielsätzen schreibt mi-/nemi- immer mit Bindestrich (mi-khāham).
- `node tools/check.js` prüft Daten (IDs, Pflichtfelder, extra.json), alle erzeugten Formen und Hinweistexte sowie die PWA-Dateiliste (Cache-Version gleich BUILD). Vor jedem Commit ausführen.
- Neue Grammatik-Kategorien im Filter: Ezafe, Plural, Superlativ, Possessivsuffixe, Objektmarker rā, Unbestimmtes -i (Zuordnung ist ein Entwurf und noch nicht von einer Lehrkraft geprüft).
- `vorlesetest.html`: Testseite zum Vergleich des Vorlesens mit und ohne Vokalzeichen.
- Die Verlaufsformen haben keine Verneinung (verneint wird das einfache Präsens bzw. das Imperfekt). Die Umschrift des Imperativs Singular folgt der gesprochenen Form (besho, bede, bekhā).
- Alle Formen sind regelbasiert erzeugt und wurden durch eine KI-Prüfung (Korrekturen vom 19.12.2026) überarbeitet, aber noch nicht von einer Lehrkraft durchgesehen. Besonders prüfen: Konjunktiv/Imperativ von Komplexverben (be- ja oder nein) und unregelmäßige Stämme.

## Umschrift-Regeln
Damit neue Einträge zur vorhandenen Schreibweise passen:
- Die Umschrift zeigt die gesprochene Teheraner Form. Jedes Wort hat genau eine Umschrift (z. B. überall `bache`).
- Personalendung und Possessivsuffix -am sind immer kurz (`beforusham`, `sābegham`). -ām nur, wenn das Wort selbst darauf endet (salām, tamām).
- Ezafe nach Vokal: `-ye` mit Bindestrich (`ghazā-ye`, `khāne-ye`, `gol-hā-ye`).
- Gleitlaut y zwischen zwei Vokalen wird geschrieben (`miyām`, `biyāvar`).
- ow am Wortende wird o (`no`, `ābjo`, `boro`). Ausnahme: Eigennamen.
- Verbformen im Wortschatz folgen der Konjugationstabelle (`beneshin`, `beist`, `begu`, `mi-daham`).

## Lernlogik
- „Gewusst“: Wort kommt erst nach 8 bis 20 Sessions wieder. Sind keine Wörter mehr fällig, geht es trotzdem weiter: Dann kommen die gewussten Wörter dran, deren Pause als Nächstes endet. Ein Tageslimit gibt es nicht.
- „Nicht gewusst“: Wort wird in dieser Session nicht wiederholt und landet im Stapel „nicht gewusst“.
- Eine Session hat 20 zufällig gewählte Wörter, danach folgt das Ergebnis (z. B. 16 gewusst, 4 nicht gewusst).
- Auf der Rückseite der Karte stehen die Beispielsätze (Farsi, Umschrift, Deutsch).
- Die Zähler auf der Karte (offen, ✓, ✗) ändern sich bei jedem Klick. Auf der Startseite stehen zwei Kästen: „gewusst“ (wie viele Wörter du sicher kannst, von allen) und „nicht gewusst“ (Stapel, antippen zum Üben).
- Auf jeder Karte ab Nummer 2 gibt es „Zurück“ und „Vor“. Die Kästchen über der Karte und der große Kartenrahmen zeigen den Stand: noch nicht bearbeitet = durchgehender Rand, bearbeitet = gestrichelt (grün gewusst, orange nicht gewusst).
- Am Ende einer Session: „Nächste Session“ oder „Fertig“.
- Der Stapel „nicht gewusst“ auf der Startseite ist anklickbar, sobald mindestens ein Wort im Stapel liegt. Er startet eine eigene Session mit allen Wörtern aus dem Stapel (beliebig viele).
- Hell/Dunkel: Schalter oben rechts, die Wahl wird gemerkt (am ersten Start gilt die iPhone-Einstellung).

## Session-Größe und Vorlesen
- Auf der Startseite wählst du die Karten pro Session: 5, 10, 15 oder 20 (Standard 20). Die Wahl steht im Browser unter `farsi-voc-einstellungen`, getrennt vom Lernfortschritt, und wird beim Sichern nicht mitgespeichert. „Karte 1 von N“ richtet sich danach. Sind weniger Karten fällig, zeigt die App alle und nennt die Anzahl („Nur 7 Karten fällig“). Das Wort des Tages und der Stapel „nicht gewusst“ sind nicht auf N begrenzt.
- 🔊 liest die Farsi-Schrift vor (Web Speech API, `fa-IR`, Tempo 0,8), nie die Umschrift. Vorgelesen wird das Feld `tts`: derselbe Farsi-Text mit kurzen Vokalzeichen (Fatha, Kasra, Damma), damit die Stimme richtig ausspricht. Auf dem Bildschirm steht weiter der normale Text (`fa`). Fehlt `tts`, wird `fa` gelesen. Es steht neben dem Farsi-Wort auf der Karte und im Wort des Tages, neben jedem Farsi-Satz und neben Synonymen und Gegenteilen.
- Auf dem iPhone muss eine persische Stimme installiert sein: Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → Persisch. Auf Android: Einstellungen → System → Sprachen & Eingabe → Sprachausgabe → Google Text-in-Sprache → ⚙ → Sprachdaten installieren → Persisch (nicht auf jedem Gerät verfügbar). Der Hinweis „Keine persische Stimme gefunden“ erscheint nur, wenn das Vorlesen wirklich nicht startet, und enthält je nach Gerät die passende Anleitung (iPhone, Android oder anderes Gerät). Ein Tipp auf den Hinweis schließt ihn. Auf dem iPhone entscheidet nur, ob das Vorlesen wirklich läuft (die Stimmenliste des iPhones ist unvollständig). Zur Fehlersuche zeigt die Adresse `…/Farsi-Voc/?voices=1` alle vom Browser gemeldeten Stimmen. Hat es einmal geklappt, merkt sich die App das und zeigt den Hinweis nicht mehr.

## Schalter oben
Alle drei Schalter sind oval und wirken sofort, die Wahl wird gemerkt:
- Löwe-und-Sonne-Flagge / Deutschlandflagge: Vorderseite der Karte auf Farsi oder Deutsch.
- sh / š: Umschrift in Finglish (unsere Schreibweise, z. B. „khosh“) oder in der Schreibweise des Bā-ham-Buchs (z. B. „xoš“). Die Umrechnung erfolgt automatisch: kh→x, sh→š, ch→č, zh→ž, gh→ġ, j→ǧ, y→j, v→w, ei→ej.
- Sonne / Mond: Hell oder Dunkel.

## Filter und Synonyme
- Dropdown auf der Startseite (alphabetisch, mit Anzahl). Wortarten und Themen: Berufe, Familie, Kleidung, Kommunikation, Kultur, Läden, Lebensmittel und Speisen, Verben, Verkehr. Weitere Themen: Einkaufen und Geld, Farben, Freizeit und Hobbys, Gefühle und Befinden, Geografie und Himmelsrichtungen, Kalender (Wochentage, Monate, Jahreszeiten), Kochen und Küche, Körper und Gesundheit, Meinung äußern, Natur und Tiere, Reisen und Urlaub, Schule und Lernen, Wetter, Wohnung und Haus, Zahlen. Grammatik: Fragewörter, Imperativ, Komparativ, Komplexverben, Konjunktionen, Konjunktiv, Perfekt, Präpositionen, Präteritum, Reflexivpronomen, Temporaladverbien, Uhrzeit, Imperfekt (Verlaufsform der Vergangenheit), Verneinung, Zwillingswörter. Dazu „Onlinekurs 2026“ (alle Wörter, die aus den Kursdokumenten neu dazukamen).
- Der Filter gilt für „Session starten“. Die „nicht gewusst“-Session nimmt immer alle Wörter aus dem Stapel.
- Unter den Beispielsätzen stehen die Synonyme, jeweils mit Hinweis (austauschbar, formeller, anderer Kontext) und Beispielsatz.
- Darunter stehen, wo es sinnvoll ist, die Gegenteile (z. B. groß ↔ klein, kaufen ↔ verkaufen) mit Beispielsatz. Synonyme und Gegenteile erscheinen auf der aufgeklappten Karte und im Wort des Tages.

## Wort des Tages
- Nach dem zweiten Klick erscheinen „Nicht gewusst“ und „Gewusst“. Die Antwort zählt wie in einer Session: „gewusst“ = Pause von 8 bis 20 Sessions, „nicht gewusst“ = Stapel. Danach wechselt das Wort beim nächsten Öffnen.
- Zwei getrennte Klicks. Farsi-Modus: Umschrift, dann Übersetzung mit Beispielsatz. Deutsch-Modus: Farsi, dann Umschrift mit Beispielsatz.
- Nach dem zweiten Klick wechselt das Wort beim nächsten Öffnen.
- `?wod=1` in der Adresse (vom Widget) zeigt das Wort des Tages, ohne es zu wechseln. Mit `&id=<Wort-ID>` zeigt die App genau das Wort aus dem Widget.

## Lernstand
- Der Stand liegt im Browser (localStorage, Schlüssel `farsi-voc-v3`).
- „Sichern“ öffnet auf dem iPhone das Teilen-Menü (Web Share API, z. B. „In Dateien sichern“). Ohne Teilen-Menü wird die Datei heruntergeladen. Danach steht dort „Gesichert ✓“, bis du wieder lernst.
- „Wiederherstellen“ lädt eine Sicherung zurück. Sicherungen der alten Vokabelliste (ohne `dataVersion: 3`) werden abgelehnt, weil sich die Wort-Nummern geändert haben.
- Beim ersten Start nach dem Update zeigt die App einen Hinweis. Der alte Stand (`farsi-voc-v1`) wird nicht übernommen, kann aber vorher gesichert werden.

## Wörter suchen

Auf dem Startbildschirm öffnet „Wörter suchen“ eine Suche über alle Karten (Deutsch, Farsi-Schrift, Umschrift und Beispielsätze). Groß-/Kleinschreibung, Akzente, Umlaute, Vokalzeichen, Bindestriche und Leerzeichen spielen keine Rolle, ebenso Umschrift-Varianten (x/kh, q/gh, š/sh, o/u, e/i, doppelte Buchstaben). Dieselbe Regel gilt für „Verb suchen“ in der Konjugation. Reihenfolge: ganzes Wort, Wortanfang, Teil im Wort, zuletzt Treffer in Beispielsätzen. Filter: Kategorie, nur „nicht gewusst“, nur Verben. Antippen klappt die Karte zum Nachsehen auf (ohne Üben); bei Verben führt „Konjugieren“ direkt in die Konjugation.

## Wortstämme

Auf dem Startbildschirm öffnet „Wortstämme“ eine alphabetische Liste aller Stämme mit Bedeutung und Anzahl der Wörter. Antippen eines Stamms zeigt oben Farsi (mit 🔊), Umschrift und Bedeutung, darunter alle Wörter mit diesem Stamm. Eine Zeile antippen klappt die Karte zum Nachschlagen auf (ohne Lernlogik, wie bei „Wörter suchen“). „Stamm üben“ startet eine Session nur mit den Wörtern dieses Stamms. Es gilt die eingestellte Sitzungsgröße (5/10/15/20); hat der Stamm weniger Wörter, kommen alle dran und die Anzahl steht oben. Antworten zählen wie in jeder Session für „gewusst“ und „nicht gewusst“. Der Stamm wird nicht im Lernstand gespeichert, die Liste wird bei jedem Start aus den Daten abgeleitet. Die Umschrift-Auswahl oben (sh oder š) gilt auch für den Stamm. Im Filter „Filter für die nächste Session“ gibt es bewusst keinen Eintrag „Wortstamm“.

## Zwillingswörter und Echo-Wörter

Zwei Kategorien im Filter: „Zwillingswörter“ (feste Paare, meist mit „o“ = „und“, die zusammen einen Begriff bilden, z. B. pedar-o-mādar = Eltern, āb-o-havā = Klima) und „Echo-Wörter“ (m-/p-Echos wie ketāb-metāb, Reimpaare wie khert-o-pert, Wiederholungen wie tond-tond, Zahlenpaare wie do-se). Die Wörter stehen in `data/vocab-ergaenzung.json` (IDs ab 4301, 59 Zwillingswörter und 33 Echo-Wörter, dazu do-se unter „Zahlen“), die Zuordnung zur Kategorie in `data/extra.json`. Die Auswahl wurde mit Opus geprüft. Es wurden nur Paare übernommen, die als alltäglich gelten (neutral oder Umgangssprache). Seltene, gehobene oder unsichere Paare wurden bewusst weggelassen. Nur etwa die Hälfte der Einträge hat Beispielsätze. „bah bah“ ist ein Ausruf und gehört nicht dazu.
