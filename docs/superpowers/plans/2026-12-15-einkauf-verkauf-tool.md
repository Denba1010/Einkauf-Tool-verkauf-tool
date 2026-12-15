# Einkauf-/Verkauf-Tool Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Offline-fähige iPhone-Web-App (PWA) zum Erfassen von Einkäufen per Screenshot, Bestand, Vinted-Verkäufen, Gewinnübersicht und Steuer-Export.

**Architecture:** Statische Vite-App ohne Server. Reine Logik (Geld, Kostenaufteilung, Screenshot-Parser, Statistik, Export) liegt in `src/lib/` und ist mit Vitest getestet. Daten in IndexedDB (`src/db/`). Oberfläche in Preact-Komponenten im iOS-Stil (`src/ui/`, `src/screens/`). Deployment per GitHub Action auf GitHub Pages.

**Tech Stack:** Vite 6, TypeScript (strict), Preact 10, `idb`, `tesseract.js` 5 (lazy), `jszip`, `vite-plugin-pwa`, Vitest + `fake-indexeddb`, Playwright (vorinstalliert) für den Abschlusscheck.

**Spec:** `docs/superpowers/specs/2026-12-15-einkauf-verkauf-tool-design.md`

## Global Constraints
- Oberfläche komplett Deutsch, Währung Euro, Anzeige `1.234,56 €`.
- Beträge intern als ganze Cent (`number`, Integer). Nie Floats speichern.
- Keine externen Dienste/Netzwerkaufrufe außer Laden der App selbst und Tesseract-Sprachdaten (werden gecacht).
- Erkannte Werte werden immer im Prüfformular angezeigt, nie direkt gespeichert.
- Status-Reihenfolge exakt: `bestellt`, `angekommen`, `online`, `verkauft`, `retoure`; Labels: Bestellt, Angekommen, Online, Verkauft, Retoure.
- Start-Kategorien exakt: Hoodies, Sweater, Sneaker, Hosen, T-Shirts, Sonstiges.
- Standard-Plattform Einkauf: „TikTok Shop“; Verkauf: „Vinted“.
- Backup-Erinnerung, wenn letztes Backup > 30 Tage oder nie (und mindestens 1 Einkauf existiert).
- Vite `base: './'`, damit die App unter `/<repo>/` auf Pages läuft.
- Keine persönlichen Daten (Namen, Adressen, Telefonnummern) in Code, Tests oder Fixtures; Testtexte anonymisiert.

## Review Focus
1. Deutsche Zahlenformate aus OCR (`26,82 €`, `1.234,50 €`, `35 €`, `7,14€`, `€` als `E`/`€` fehlt) → korrekt in Cent oder leer, nie falsch. Tests in Task 1 + 3.
2. OCR-Fehler in Bestell-IDs (`O`/`o` statt `0`, `l`/`I` statt `1`, Leerzeichen) → normalisiert auf reine Ziffern. Test in Task 3.
3. Bundle-Aufteilung mit Rundung (1000 Cent auf 3 Artikel) → Summe der Anteile = Gesamt exakt. Test in Task 2.
4. Gleiche Bestell-ID zweimal → Warnung im Prüfformular, kein stilles Duplikat. Test `findPurchaseByOrderId` in Task 2.
5. Backup wiederherstellen → ersetzt Daten vollständig, inkl. Bilder; kaputte Datei → Fehlermeldung, vorhandene Daten bleiben. Test in Task 5.

---

### Task 1: Projektgerüst + Geld-Hilfsfunktionen

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/lib/money.ts`
- Test: `src/lib/money.test.ts`

**Interfaces:**
- Produces: `parseEuro(text: string): number | null` (Cent), `formatEuro(cents: number): string` (`"1.234,56 €"`, negativ `"−5,00 €"`)

- [ ] **Step 1:** `npm create vite@latest`-äquivalent von Hand: Preact + TS, Scripts `dev`, `build`, `test` (`vitest run`), `preview`. Deps installieren.
- [ ] **Step 2: Failing tests**
```ts
expect(parseEuro('26,82 €')).toBe(2682)
expect(parseEuro('35 €')).toBe(3500)
expect(parseEuro('1.234,50 €')).toBe(123450)
expect(parseEuro('7,14€')).toBe(714)
expect(parseEuro('42,14 E')).toBe(4214)
expect(parseEuro('0 €')).toBe(0)
expect(parseEuro('abc')).toBeNull()
expect(formatEuro(123456)).toBe('1.234,56 €')
expect(formatEuro(-500)).toBe('−5,00 €')
```
- [ ] **Step 3:** `npm test` → FAIL. Implementieren (`formatEuro` per `Intl.NumberFormat('de-DE')`, Minus als `−`, Leerzeichen normalisieren auf normales Leerzeichen). `npm test` → PASS.
- [ ] **Step 4:** `npm run build` → erfolgreich. Commit.

### Task 2: Datenmodell, Kostenaufteilung, IndexedDB

**Files:**
- Create: `src/lib/types.ts`, `src/lib/split.ts`, `src/db/db.ts`
- Test: `src/lib/split.test.ts`, `src/db/db.test.ts`

**Interfaces:**
- Produces in `types.ts`:
```ts
type Status = 'bestellt'|'angekommen'|'online'|'verkauft'|'retoure'
interface Purchase { id: string; date: string /*YYYY-MM-DD*/; seller: string; platform: string; orderId: string; itemsCents: number; shippingCents: number; totalCents: number; imageIds: string[]; note: string; createdAt: number }
interface Sale { priceCents: number; date: string; platform: string; costsCents: number }
interface Item { id: string; purchaseId: string | null; name: string; category: string; size: string; costCents: number; status: Status; statusDate: string; sale: Sale | null; imageIds: string[]; createdAt: number }
interface Settings { categories: string[]; lastBackup: number | null }
const STATUSES: Status[]; const STATUS_LABEL: Record<Status,string>; const DEFAULT_CATEGORIES: string[]
```
- `splitCost(totalCents: number, n: number): number[]` — gleichmäßig, Rest-Cent auf die ersten Artikel.
- `itemProfit(item: Item): number | null` — `sale.priceCents - sale.costsCents - costCents`, null ohne Verkauf.
- `db.ts`: `openDb(name?)`, `savePurchaseWithItems(p: Purchase, items: Item[], images: {id:string; blob:Blob}[])`, `listPurchases()`, `listItems()`, `getItem(id)`, `putItem(item)`, `deleteItem(id)`, `deletePurchase(id)` (löscht zugehörige Artikel + Bilder), `getImage(id): Promise<Blob|undefined>`, `findPurchaseByOrderId(orderId): Promise<Purchase|undefined>`, `getSettings()`, `putSettings(s)`, `exportAll()`, `replaceAll(data)`. `newId()` via `crypto.randomUUID()`.

- [ ] **Step 1: Failing tests**
```ts
expect(splitCost(1000, 3)).toEqual([334, 333, 333])
expect(splitCost(4214, 1)).toEqual([4214])
expect(splitCost(999, 4).reduce((a,b)=>a+b)).toBe(999)
expect(itemProfit({...item, costCents: 2300, sale: {priceCents: 4000, costsCents: 0, date:'2026-12-01', platform:'Vinted'}})).toBe(1700)
// db (fake-indexeddb/auto): save purchase+2 items → listItems().length===2;
// findPurchaseByOrderId('577008420880751316') findet ihn; deletePurchase entfernt Artikel und Bilder
```
- [ ] **Step 2:** FAIL → implementieren → PASS. Commit.

### Task 3: Screenshot-Text-Parser

**Files:**
- Create: `src/lib/parse.ts`, `src/lib/fixtures/` (anonymisierte OCR-Texte beider Layouts)
- Test: `src/lib/parse.test.ts`

**Interfaces:**
- Produces: `interface Draft { seller: string; name: string; size: string; itemsCents: number|null; shippingCents: number|null; totalCents: number|null; orderId: string; date: string|null }`, `parseScreenshotText(text: string): Draft[]`, `normalizeOrderId(s: string): string`

Regeln (aus Spec): Layout „Einzelheiten des Auftrags“ (Händler = Zeile vor dem Artikel mit `>`/`›`, Name, Größe = nächste kurze Zeile, Preis, `Total`, `Lieferung`, `Bestell-ID`); Layout Chat „Bestellbestätigung“ (je Block: Name, `N Artikel · X €`, `Bestellnummer`; Händler aus Kopfzeile, `(3)`-Zähler und `LIVE` entfernen). Bestell-ID = 15–20 Ziffern nach Normalisierung. Fehlt `Total`, aber Preis+Versand vorhanden → Summe; Versand fehlt → 0 nur wenn Total = Preis.

- [ ] **Step 1: Failing tests** mit Fixtures, die die Screenshots nachbilden:
```ts
// Auftrag: seller 'PremiumSneakerClub', name 'item as shown', size '40', itemsCents 3500, shippingCents 714, totalCents 4214, orderId '577008420880751316'
// Chat mit 2 Blöcken → 2 Drafts: ('FAVELA-SWEATER 09.12', 2682, '577008367238355668'), ('FAVELA-SWEATER 09.12', 2300, '577008368640563924'), seller 'Bibo Deals GmbH'
expect(normalizeOrderId('5770O84 2O88O751316')).toBe('577008420880751316')
expect(parseScreenshotText('nur rauschen')).toEqual([])
```
- [ ] **Step 2:** FAIL → implementieren → PASS. Commit.

### Task 4: Statistik

**Files:** Create `src/lib/stats.ts`; Test `src/lib/stats.test.ts`

**Interfaces:**
- Produces: `monthlySummary(purchases: Purchase[], items: Item[], year: number): {month: number; spentCents: number; revenueCents: number; profitCents: number}[]` (12 Einträge; Ausgaben = `totalCents` nach Einkaufsdatum; Einnahmen = `sale.priceCents - sale.costsCents` nach Verkaufsdatum; Gewinn = Einnahmen − `costCents` der in dem Monat verkauften Artikel), `inventoryValue(items): number` (Summe `costCents` mit Status ≠ verkauft/retoure), `statusCounts(items): Record<Status, number>`.

- [ ] **Step 1:** Tests: 1 Einkauf Jan 4214, Artikel im März für 6000 verkauft (Kosten 500) → Jan spent 4214, März revenue 5500, profit 1286; Bestandswert ohne verkaufte. FAIL → implementieren → PASS. Commit.

### Task 5: Export & Backup

**Files:** Create `src/lib/export.ts`; Test `src/lib/export.test.ts`

**Interfaces:**
- Produces: `buildTaxCsv(purchases, items, year): string` — UTF-8 mit BOM, `;`-getrennt, Kopf `Typ;Datum;Belegnr;Händler/Plattform;Artikel;Kategorie;Betrag;Versand/Kosten;Gesamt;Gewinn;Belegdatei`, Beträge `26,82` (ohne €), Zeilen für Einkäufe (Typ `Einkauf`) und Verkäufe (Typ `Verkauf`) des Jahres, nach Datum sortiert. `buildTaxZip(year): Promise<Blob>` (CSV + `belege/<datum>_<orderId>_<n>.jpg`). `buildBackup(): Promise<Blob>` (ZIP mit `data.json` + `images/<id>`), `restoreBackup(file: Blob): Promise<void>` (validiert `data.json` mit `version: 1`, wirft `Error('Ungültige Backup-Datei')` vorher, ruft dann `replaceAll`).

- [ ] **Step 1:** Tests: CSV enthält BOM, Kopf, `26,82`; Backup → restore in leere DB ergibt gleiche Daten + Bilder; restore von Müll wirft und lässt DB unverändert. FAIL → implementieren → PASS. Commit.

### Task 6: OCR-Anbindung

**Files:** Create `src/lib/ocr.ts`

**Interfaces:**
- Produces: `recognize(image: Blob, onProgress?: (p: number) => void): Promise<string>` — dynamischer `import('tesseract.js')`, Sprachen `deu+eng`, Worker wiederverwenden. `prepareImage(file: File): Promise<Blob>` — per Canvas auf max. 1600 px Breite als JPEG 0.85 (behandelt HEIC über `createImageBitmap`, Safari kann das).

- [ ] **Step 1:** Node-Skript `scripts/ocr-check.mjs` lässt Tesseract auf einem selbst gerenderten Testbild (Playwright-Screenshot einer HTML-Nachbildung des Auftrags-Layouts) laufen und gibt `parseScreenshotText`-Ergebnis aus. Erwartet: Bestell-ID und Total korrekt. Commit.

### Task 7: iOS-UI-Grundgerüst

Vor dem Bauen Design-Skill (`design-taste-frontend`, ergänzend `mobile-native`) laden.

**Files:** Create `src/styles/ios.css`, `src/ui/TabBar.tsx`, `src/ui/NavBar.tsx` (großer Titel, kollabiert beim Scrollen), `src/ui/List.tsx` (gruppierte Inset-Liste, Zeilen mit Chevron), `src/ui/Sheet.tsx` (Bottom-Sheet), `src/ui/Segmented.tsx`, `src/app.tsx` (Tab-State + einfacher Stack-Router per Hash), `src/state.ts` (Preact-Signals-Store, lädt aus DB)

- Systemschrift `-apple-system`, iOS-Systemfarben als CSS-Variablen hell/dunkel per `prefers-color-scheme`, `env(safe-area-inset-*)`, `viewport-fit=cover`, `-webkit-tap-highlight-color: transparent`, kein Text-Zoom bei Inputs (`font-size: 16px`).
- Tabs: Übersicht · Bestand · + · Verkäufe · Mehr. „+“ öffnet Sheet mit „Screenshot scannen“ / „Manuell hinzufügen“.
- [ ] **Step 1:** Bauen, `npm run dev`, Playwright-Screenshot iPhone 15 (hell + dunkel) prüfen. Commit.

### Task 8: Screens

**Files:** Create `src/screens/Overview.tsx`, `Inventory.tsx`, `ItemDetail.tsx`, `Capture.tsx` (Scan → Fortschritt → Auswahl bei mehreren Drafts → Prüfformular mit Bildvorschau, Bundle: Artikel hinzufügen, Kosten per `splitCost` vorbelegt und editierbar, Duplikat-Warnung), `ManualItem.tsx`, `SellSheet.tsx`, `Sales.tsx`, `More.tsx` (Kategorien, Steuer-Export mit Jahr, Backup/Wiederherstellen, Hinweis „Zum Home-Bildschirm hinzufügen“)

- Bestand: Suche, Segment-Filter Status, Kategorie-Filter, Swipe/Langdruck nicht nötig — Tippen öffnet Detail; Statuswechsel im Detail.
- Übersicht: Monatskarte (aktueller Monat), Bestandswert, Status-Zähler, Balken pro Monat des Jahres (einfaches SVG), Backup-Hinweis-Banner.
- [ ] **Step 1:** Playwright-Durchlauf (iPhone 15): Einkauf manuell mit 2 Artikeln anlegen → Bestand zeigt 2 → einen verkaufen → Übersicht zeigt Gewinn; Scan mit Testbild aus Task 6 füllt Prüfformular. Commit.

### Task 9: PWA & Deployment

**Files:** Modify `vite.config.ts` (vite-plugin-pwa: Manifest Name „Einkauf & Verkauf“, short_name „Einkauf“, `display: standalone`, Theme-Farben, precache App + Tesseract-Worker/Core; Runtime-Cache CacheFirst für Sprachdaten), Create `public/icon-180.png`, `icon-512.png` (generiert), `public/apple-touch-icon.png`, `.github/workflows/pages.yml` (Build + `actions/deploy-pages`, Trigger push auf `main` und `workflow_dispatch`), Modify `README.md` (Installation am iPhone in 4 Schritten, Backup-Hinweis).

- [ ] **Step 1:** `npm run build && npm run preview`, Playwright: Manifest erreichbar, Service Worker registriert, nach Offline-Schalten lädt App. Commit + Push.

## Self-Review
Spec-Abdeckung: Erfassen/Bundles/Duplikat (2,3,8), Bestand/Status/Kategorien (2,8), Verkauf/Gewinn (2,4,8), Übersicht (4,8), Steuer-Export/Backup/Erinnerung (5,8), Offline/PWA/Pages (9), iOS-Design (7). Typen konsistent (`Purchase`, `Item`, `Draft`, Cent-Felder `*Cents`).
