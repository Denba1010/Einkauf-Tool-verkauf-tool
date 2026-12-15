# Einkauf & Verkauf

iPhone-Web-App zum Erfassen von Einkäufen (per Screenshot), Bestand und Vinted-Verkäufen –
mit Gewinnübersicht und Steuer-Export. Alle Daten bleiben auf dem iPhone.

## Auf dem iPhone installieren

1. In **Safari** öffnen: `https://denba1010.github.io/Einkauf-Tool-verkauf-tool/`
2. Unten auf **Teilen** (Quadrat mit Pfeil) tippen.
3. **Zum Home-Bildschirm** wählen und **Hinzufügen** tippen.
4. Die App startet jetzt vom Home-Bildschirm und funktioniert auch offline.

Beim **ersten Scan** lädt die App die Texterkennung (ca. 9 MB, einmalig), danach geht es offline.

## Wichtig: Backup

Die Daten liegen nur auf diesem iPhone. Unter **Mehr → Backup erstellen** regelmäßig sichern
(z. B. in iCloud Drive). Die App erinnert, wenn das letzte Backup älter als 30 Tage ist.
Mit **Backup wiederherstellen** kommen alle Daten inkl. Belegfotos auf ein neues Gerät.

## Steuer

**Mehr → Steuer-Export** erzeugt pro Jahr eine ZIP-Datei mit einer CSV-Tabelle (öffnet in Excel/Numbers)
aller Einkäufe und Verkäufe sowie allen Belegbildern.

## Entwicklung

```bash
npm install
npm run dev     # lokal starten
npm test        # Tests
npm run build   # Produktions-Build nach dist/
```

Jeder Push auf `main` veröffentlicht die App automatisch über GitHub Pages
(Einstellung: Settings → Pages → Source: **GitHub Actions**).
