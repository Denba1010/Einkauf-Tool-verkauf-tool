# Einkauf-/Verkauf-Tool – Design

## Zweck
Der Nutzer kauft Ware (Hoodies, Sneaker, …) überwiegend über TikTok-Shop-Live-Auktionen
und verkauft sie über Vinted weiter. Die App erfasst Einkäufe (per Screenshot),
den Bestand und Verkäufe, rechnet Gewinn pro Artikel und Monat und liefert einen
Export für die Steuer (EÜR / Steuerberater). Nur eine Person nutzt die App, auf dem iPhone.

## Ziele
- Einkauf per Screenshot erfassen: App liest Artikelname, Preis, Versand, Bestell-ID,
  Größe, Händler, Datum aus; Nutzer prüft/korrigiert, speichert. Screenshot bleibt als Beleg.
- Bundles: ein Einkauf mit mehreren Artikeln; Kosten (Preis + Versand) werden auf die
  Artikel verteilt – standardmäßig gleichmäßig, manuell anpassbar.
- Bestand manuell hinzufügen (ohne Screenshot, Beleg optional).
- Kategorien (vorgegeben: Hoodies, Sweater, Sneaker, Hosen, T-Shirts, Sonstiges; erweiterbar).
- Status je Artikel: Bestellt → Angekommen → Online (Vinted) → Verkauft → Retoure.
- Verkauf erfassen: Verkaufspreis, Datum, Plattform (Standard Vinted), optionale Kosten
  (Versand/Gebühren). Gewinn = Verkaufspreis − Kosten − anteiliger Einkaufspreis.
- Übersicht: Ausgaben, Einnahmen, Gewinn pro Monat und gesamt; Bestandswert (Einkaufswert
  nicht verkaufter Artikel); Anzahl je Status.
- Steuer-Export pro Jahr: CSV (Excel-tauglich, `;`-getrennt, deutsches Zahlenformat)
  mit Einkäufen und Verkäufen + ZIP mit allen Belegbildern, Dateinamen mit Belegnummer.
- Backup: komplette Datensicherung als Datei exportieren/importieren (z. B. in iCloud Drive).

## Nicht-Ziele
- Kein Login, keine Mehrbenutzer, keine Cloud-Synchronisierung.
- Keine Anbindung an TikTok-/Vinted-APIs.
- Keine Steuerberechnung (nur Daten-Export).
- Keine App-Store-App.

## Anti-Ziele
- Daten (Adresse, Telefonnummer auf Belegen) dürfen nicht öffentlich werden.
- Die App darf Zahlen nicht stillschweigend falsch übernehmen – erkannte Werte werden
  immer zur Prüfung angezeigt, bevor gespeichert wird.
- Datenverlust ohne Backup-Möglichkeit.

## Rahmenbedingungen
- Läuft als Web-App (PWA) auf dem iPhone, über Safari „Zum Home-Bildschirm“ installiert,
  funktioniert offline.
- Daten bleiben auf dem Gerät (IndexedDB, inkl. Bilder). Installierte Home-Screen-Apps
  sind von Safaris 7-Tage-Löschregel ausgenommen; trotzdem regelmäßiges Backup empfohlen
  (App erinnert, wenn letztes Backup > 30 Tage alt).
- Hosting der App über GitHub Pages. Das Repo ist privat; Pages für private Repos braucht
  GitHub Pro. Entscheidung: Repo öffentlich (enthält nur Code, keine Daten).
- Texterkennung auf dem Gerät (Tesseract.js, Sprache Deutsch+Englisch), keine externen Dienste.
- Sprache der Oberfläche: Deutsch. Währung: Euro.

## Ansätze
**Texterkennung**
- A) Tesseract.js auf dem Gerät + Regeln für das TikTok-Shop-Format – **gewählt**:
  kostenlos, offline, privat; reicht für saubere Screenshots.
- B) Claude-API (Vision) – genauer, aber Kosten, API-Schlüssel und Belege gehen an
  externen Dienst. Verworfen.

**Speicherung**
- Nur auf dem Gerät + Backup-Datei – **gewählt** (Nutzer: „kann auch auf dem Handy gespeichert werden“).
- Sync in privates GitHub-Repo per Token – verworfen, mehr Aufwand ohne Bedarf.

**Technik (Entscheidung Claude)**
- Statische PWA ohne Server: Vite + TypeScript + Preact, IndexedDB über `idb`,
  Service Worker für Offline, Tesseract.js lazy geladen (Sprachdaten beim ersten Scan,
  danach gecacht), JSZip für Export. Deployment per GitHub Action auf Pages.

## Erkennungsregeln (TikTok-Shop-Screenshots)
Zwei bekannte Layouts:
1. „Einzelheiten des Auftrags“: Händlername (Zeile mit `>`), Artikelname, Größe (Zeile
   unter dem Namen), Artikelpreis (`35 €`), `Total`, `Lieferung`, `Bestell-ID`.
2. Händler-Chat „Bestellbestätigung“: Artikelname (z. B. `FAVELA-SWEATER 09.12`),
   `1 Artikel · 26,82 €`, `Bestellnummer`.
Bei mehreren Bestellbestätigungen auf einem Screenshot werden alle erkannt und als
Liste zur Auswahl angezeigt. Nicht erkannte Felder bleiben leer. Händler im Chat-Layout:
aus Kopfzeile (`Bibo Deals GmbH`), sonst manuell. Datum: falls nicht erkennbar, heute.
Doppelte Bestell-IDs werden beim Speichern gewarnt.

## Datenmodell
- **Einkauf**: id, Datum, Händler, Plattform (Standard TikTok Shop), Bestell-ID,
  Artikelsumme, Versand, Gesamt, Belegbilder[], Notiz.
- **Artikel**: id, einkaufId, Name, Kategorie, Größe, anteiliger Einkaufspreis, Status,
  Statusdatum, Verkauf {Preis, Datum, Plattform, Kosten} optional, Fotos optional.
- **Einstellungen**: Kategorien, letztes Backup.
Beträge intern in Cent (Ganzzahlen).

## Oberfläche (iOS-Stil)
Tab-Leiste unten: **Übersicht · Bestand · + (Erfassen) · Verkäufe · Mehr**.
- Übersicht: Monatskarte (Ausgaben/Einnahmen/Gewinn), Bestandswert, Status-Zähler, Monatsverlauf.
- Bestand: durchsuchbare Liste, Filter nach Status/Kategorie, Artikeldetail mit Statuswechsel
  und „Als verkauft markieren“.
- Erfassen: Sheet „Screenshot scannen“ / „Manuell hinzufügen“; Prüfformular mit Bild-Vorschau.
- Verkäufe: Liste nach Monat mit Gewinn je Artikel.
- Mehr: Kategorien, Steuer-Export (Jahr wählen), Backup/Wiederherstellen.
Große Titel, gruppierte Listen, SF-Systemschrift, Hell/Dunkel automatisch, Safe-Area,
Swipe-Aktionen in Listen.

## Dem Builder überlassen
Genaue Bildschirmgestaltung, Animationen, Icons, Diagrammform, Komponentenstruktur,
Teststrategie (Parser mit echten Screenshot-Texten testen).
