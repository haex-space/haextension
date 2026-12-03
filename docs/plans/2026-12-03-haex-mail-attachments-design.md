# haex-mail: Anhänge im Header, Ansicht und Speichern über den Host

Stand: 2026-12-03. Betrifft drei Repos: `haextension` (haex-mail), `haex-vault-sdk` (SDK), `holzi` (Host, früher HaexVault; hier laufen die Erweiterungen).

## Ziel

1. Betreff steht im Header neben Antworten / Mehr / Löschen.
2. Alle Anhänge sind über ein Dropdown im Header erreichbar.
3. Anhänge lassen sich direkt ansehen. Typ-Erkennung und Anzeige liegen im Host, nicht in der Erweiterung.
4. Alle Anhänge lassen sich auf einmal in einen vom Nutzer gewählten Ordner speichern, ohne ZIP.
5. Öffnet der Nutzer eine `.pkpass`-Datei, schlägt der Host den Import in Wallet vor.

## Befunde

- Host `open_file` (`holzi/src-tauri/src/extensions/fs/dialogs.rs`) öffnet nur Dateien, deren **Dateiname** eine Endung aus `VIEWABLE` hat. Jede Erweiterung muss MIME-Typ und Endung selbst abgleichen. haex-mail tut das in `useMessageAttachments.ts` (`EXT_TO_TYPE`, `effectiveType`, `fileNameOf`).
- `select_folder` gibt dem Frame nur **Lesezugriff** auf den Ordner. Ein `writeFile` pro Anhang liefe in Berechtigungsabfragen, daher taugt das nicht für "alle speichern".
- Wallet-Import besteht bereits: `SharedFiles::park` legt eine Datei in die Warteschlange und löst `shared-files-changed` aus. `useSharedFile.ts` nimmt sie, reiht sie in `walletImport` ein und öffnet Wallet. Dort bestätigt der Nutzer im Import-Dialog; nichts wird ohne Bestätigung importiert.
- Der Header ist dreifach dupliziert: `MessageView.vue` (Desktop), Fullscreen-Overlay und Mobile in `pages/index.vue`.

## Host (holzi)

**`open_file` erweitern.** Der Host ermittelt die Endung aus dem MIME-Typ, wenn `fileName` keine erlaubte hat. Ein generisches `application/octet-stream` wird anhand der Endung des Namens eingeordnet. `VIEWABLE` bleibt die Sicherheitsgrenze (kein `html`, `svg`, `xml`, Ausführbares). `log` kommt dazu.

**`.pkpass` in `open_file`.** Erkennt der Host eine Pass-Datei (Endung `pkpass` oder `application/vnd.apple.pkpass`), schreibt er die Bytes in `SharedFiles::directory()`, ruft `park` auf und sendet `EVENT`. Er öffnet keinen System-Viewer. Das Frontend zeigt den Wallet-Import-Dialog. Der Rückgabewert bleibt `{ success }`.

**Neuer Befehl `extension_filesystem_save_files`.** Parameter: `{ files: [{ fileName, data(base64) }], title? }`.
- Der Host zeigt den Ordner-Dialog und schreibt jede Datei selbst in den gewählten Ordner. Es entsteht kein ZIP und der Frame bekommt keinen Ordner-Schreibzugriff.
- Dateinamen werden auf den reinen Namen reduziert (`Path::file_name`). Existiert der Name oder kommt er doppelt vor, wird `name (2).ext` verwendet. Bestehende Dateien werden nie überschrieben.
- Grenzen wie `save_file`: `max_bytes` je Datei, dazu eine Obergrenze für die Dateianzahl.
- Rückgabe `{ folder, saved: [{ fileName, path }] }` oder `null` bei Abbruch. Schlägt eine Datei fehl, melden `saved` und ein `failed`-Feld, was durchging.

## SDK (haex-vault-sdk)

- `filesystem.saveFilesAsync(files, { title? })` mit `timeout: null` wie `saveFileAsync`. Neuer Eintrag in `FILESYSTEM_COMMANDS`.
- `openFileAsync` behält die Signatur. Docs: `mimeType` genügt, `fileName` braucht keine Endung mehr.
- Version anheben, damit haex-mail die neuen Aufrufe nutzen kann.

## haex-mail

- `MessageView.vue` bekommt den einzigen Header: optionaler Slot `leading` für den Zurück-Button, dann Betreff (`truncate`), Büroklammer-Dropdown mit Zähler, Antworten, Mehr, Löschen. Die Header in `pages/index.vue` (Fullscreen, Mobile) entfallen, `showActions` wird überflüssig.
- Anhangs-Dropdown: pro Eintrag Name und Größe, Klick öffnet den Anhang, daneben ein Download-Icon. Unten "Alle herunterladen" bei zwei oder mehr Anhängen. Die Liste unter dem Body bleibt.
- `useMessageAttachments.ts`: Inline-Viewer (`viewer`, `ViewerState`, `UiDrawerModal` in `MessageView.vue`), `EXT_TO_TYPE`, `effectiveType` und `fileNameOf` entfallen. `openAttachmentAsync` ruft nur `openFileAsync(bytes, { fileName, mimeType })`. Die `cid:`-Inline-Bilder im HTML-Body bleiben.
- `downloadAllAsync`: lädt alle Teile (nicht `cid:`-Bilder ohne Dateinamen mit `Content-Disposition: inline`), ruft `saveFilesAsync`, zeigt einen Toast mit der Anzahl. Der Fortschritt läuft über `busyPart`.
- `.pkpass`: nichts Eigenes. `openFileAsync` genügt, der Host übernimmt.

## Folgen und Risiken

- Bilder und Text öffnen sich in der System-App statt im Dialog. `svg`, `html` und `xml` lassen sich nicht mehr ansehen, nur speichern. Das ist gewollt (Host-Sicherheitsgrenze).
- Wallet-Import existiert nur im Host. Läuft eine Erweiterung in einer Umgebung ohne Wallet, liefert `open_file` für `.pkpass` `success: false` und haex-mail zeigt den Fehler-Toast.
- Die Host-Änderung muss vor haex-mail ausgeliefert werden. Reihenfolge: holzi, SDK, haex-mail.

## Tests

- Host (Rust): Endung aus MIME, Namens-Deduplizierung, Pfad-Traversal in `fileName`, `.pkpass` landet in der Warteschlange und löst das Event aus, Abbruch des Dialogs.
- SDK: Anfrage-Form von `saveFilesAsync`.
- haex-mail (vitest): Auswahl der herunterzuladenden Teile, Aufruf mit richtigen Namen und Typen.
