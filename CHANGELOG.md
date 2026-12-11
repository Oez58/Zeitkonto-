# Änderungen

## 1.1.0 (11.12.2026)

Reisekonto und Ausblick.

- **Reisekonto (inoffiziell):** Reisen mit Übernachtung erfassen, von der Abfahrt zuhause bis zur Ankunft zuhause. Die App rechnet die Zeit weg von zuhause minus die gestempelte Arbeitszeit.
- Zwei Werte pro Reise: "mit Nacht" (alles) und "ohne Nachtruhe" (Nachtruhe einstellbar, Standard 23 bis 7 Uhr)
- **Umbuchen:** Stunden "ohne Nachtruhe" lassen sich aufs Überstundenkonto umbuchen. Nie mehr als verfügbar. Jede Umbuchung steht mit Datum und Notiz in einer Liste und lässt sich wieder löschen.
- Kachel "Reisekonto" auf **Heute**. Tippen öffnet Reisen, Umbuchungen und Stand.
- In **Tag bearbeiten**: Knopf "Reise mit Übernachtung ab diesem Tag"
- **Ausblick in Monat und Jahr:** Soll für den ganzen Zeitraum, schon gearbeitet, noch zu arbeiten. Einmal nur für den Zeitraum, einmal verrechnet mit Überstunden und Umbuchungen. Bei genug Überstunden "Ziel erreicht" mit Puffer.
- Monatsansicht zeigt die Reisen und Umbuchungen des Monats
- **Excel:** neue Blätter "Reisen" und "Umbuchungen", neue Spalte "davon aus Reisekonto" in "Tage" und "Monate"
- Saldo enthält Umbuchungen ab ihrem Datum
- Datenformat Version 3 (alte Backups werden beim Einlesen automatisch angehoben)

## 1.0.6 (06.11.2026)

- Hinweis auf "Heute", wenn Android den Speicher nicht dauerhaft schützt, mit Knopf "Schutz anfordern"
- Backup-Erinnerung bietet beide Dateien an: 1. Backup aufs Handy, 2. verschlüsselte Datei für OneDrive
- Verschlüsselte Datei auch direkt unter Backup, mit Datum im Dateinamen
- Statusanzeige oben rechts zeigt "Offline", wenn kein Netz da ist
- Tipp auf die Statusanzeige zeigt, wo die Daten liegen, Schutzstatus und letzte Sicherungen

## 1.0.5 (02.11.2026)

- Fehler behoben: Der Zähler startete beim Einstempeln nicht bei 0, sondern mit den schon vergangenen Sekunden der angefangenen Minute. Gilt auch für Pausen.

## 1.0.4 (29.10.2026)

- "Heute" zeigt bei jeder Pause die Dauer in Minuten, laufende Pausen mit "bisher"
- Lücken zwischen ausgestempelten Blöcken erscheinen als Pause
- Bei mehreren Pausen steht die Summe darunter

## 1.0.3 (27.10.2026)

- Ort "Büro LE" (Leinfelden) wird auch bei bestehenden Einrichtungen automatisch ergänzt
- "HQ" heißt jetzt "HQ MUC", alte Einträge werden mit umbenannt
- Datenformat Version 2 (alte Backups werden beim Einlesen automatisch angehoben)

## 1.0.2 (27.10.2026)

- Neuer Ort "Büro Leinfelden" für neue Einrichtungen (in 1.0.3 zu "Büro LE" gekürzt)

## 1.0.1 (18.10.2026)

- Backup-Erinnerung auf "Heute", wenn das letzte Backup älter als 14 Tage ist
- Monatsabschluss bietet Excel-Bericht und Backup direkt nacheinander an

## 1.0.0 (18.10.2026)

Erste Version.

- Stempeluhr mit Pausen und mehreren Blöcken pro Tag
- Ort und Kunde optional, auch nachträglich
- Woche, Monat, Jahr mit Saldo-Verlauf
- Feiertage Baden-Württemberg, Heiligabend und Silvester einstellbar
- Urlaubskonto mit zusätzlichen Tagen, Übertrag und Anspruch pro Jahr
- Abwesenheiten: Urlaub, Krank, Freizeitausgleich, Firmenfrei
- Prüfung von Tagesmaximum, Pausen und Ruhezeit
- Spesen-Hinweis und Kilometer
- Kunden-Auswertung
- Soll-Historie und Monatsabschluss
- Excel-Export, Backup mit Import
- Verschlüsselter OneDrive-Sync im App-Ordner, stille Neuanmeldung
- Offline-fähig mit Update-Hinweis
