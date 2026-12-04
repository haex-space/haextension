# haex-mail Anhänge: Implementierungsplan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Betreff und Anhangs-Dropdown im Header von haex-mail, Anzeige aller Dateitypen über den Host, "Alle herunterladen" in einen Ordner ohne ZIP, `.pkpass` öffnet den Wallet-Import.

**Architecture:** Der Host (holzi) übernimmt Typ-Erkennung (MIME → Endung), `.pkpass`-Übergabe an Wallet und das Speichern mehrerer Dateien in einen gewählten Ordner (neuer Befehl `save_files`). Das SDK bekommt `saveFilesAsync`. haex-mail wird dünn: ein Header in `MessageView`, ein Anhangs-Menü, `openFileAsync` für alles.

**Tech Stack:** Rust/Tauri (holzi), TypeScript/tsup/vitest (haex-vault-sdk), Nuxt 4 / Vue 3 / vitest / Shadcn (haex-mail).

**Design:** [2026-12-03-haex-mail-attachments-design.md](2026-12-03-haex-mail-attachments-design.md)

**Reihenfolge:** Teil A (holzi) → Teil B (SDK) → Teil C (haex-mail). Jedes Repo hat einen eigenen Worktree und eigene Commits.

**Regeln:** Commit-Messages englisch und kurz, ohne Claude-Hinweise (globale CLAUDE.md und SDK-CLAUDE.md). Kein Nix: `cargo` und `pnpm` direkt aufrufen.

**Abweichung vom Design:** "Alle herunterladen" speichert genau die Anhänge, die die Liste unter dem Body zeigt (alle `attachments`). Die geplante Sonderbehandlung für `cid:`-Teile entfällt, damit Liste und Download dasselbe meinen.

---

## Vorbereitung

**Step 1: Worktrees für holzi und SDK anlegen**

```bash
# Im Root des haex-vault-Repositories:
git check-ignore .worktrees || echo ".worktrees/" >> .git/info/exclude
git worktree add .worktrees/extension-open-save -b feat/extension-open-and-save-files
# Im Root des haex-vault-sdk-Repositories:
git check-ignore .worktrees || echo ".worktrees/" >> .git/info/exclude
git worktree add .worktrees/save-files -b feat/filesystem-save-files
```

Der haex-mail-Worktree liegt im Repository unter `.worktrees/haex-mail-attachments`.

---

# Teil A: holzi (Host)

Arbeitsverzeichnis: `src-tauri` im Worktree `.worktrees/extension-open-save` des haex-vault-Repositories. Tests: `cargo test extensions::fs::`. Beim ersten Lauf baut Tauri lange; fehlen Systembibliotheken (webkit2gtk), meldet `cargo` das sofort.

### Task A1: Endung aus dem MIME-Typ für `open_file`

**Files:**
- Modify: `src/extensions/fs/dialogs.rs` (`VIEWABLE`, neue Funktionen vor `open_file`, `open_file` selbst)
- Test: `src/extensions/fs/fs_tests.rs` (nach `the_viewer_opens_documents_and_media_but_no_programs_or_pages`)

**Step 1: Failing test schreiben**

```rust
#[test]
fn the_viewer_takes_its_ending_from_the_type_when_the_name_has_none() {
    let s = setup();
    let ctx = s.frame("good-notes-like.xt");
    let open = |name: &str, mime: &str| {
        call(
            &ctx,
            "extension_filesystem_open_file",
            &json!({ "data": [1], "fileName": name, "mimeType": mime }),
        )
    };
    assert_eq!(open("scan", "application/pdf").unwrap()["success"], true);
    assert_eq!(open("photo", "image/jpeg").unwrap()["success"], true);
    assert_eq!(open("notes", "text/plain; charset=utf-8").unwrap()["success"], true);
    assert_eq!(open("server.log", "application/octet-stream").unwrap()["success"], true);
    // A viewable ending of the name stays as it is.
    assert_eq!(open("report.pdf", "application/octet-stream").unwrap()["success"], true);
    // A name with a foreign ending gets the type's ending after it, so the system never
    // sees `.bin` as the ending.
    assert_eq!(open("report.bin", "application/pdf").unwrap()["success"], true);
    let opened = lock(&s.dialogs.opened).clone();
    let last = opened.last().unwrap().file_name().unwrap().to_string_lossy().into_owned();
    assert_eq!(last, "report.bin.pdf");

    let validation = ExtensionErrorCode::Validation.as_u16();
    assert_eq!(code(open("page", "text/html")), validation);
    assert_eq!(code(open("image", "image/svg+xml")), validation);
    assert_eq!(code(open("blob", "application/octet-stream")), validation);
    assert_eq!(code(open("tool", "application/x-msdownload")), validation);
    assert_eq!(code(open("evil:x", "application/pdf")), validation);
}
```

**Step 2: Test laufen lassen**

Run: `cargo test extensions::fs::fs_tests::the_viewer_takes_its_ending_from_the_type_when_the_name_has_none`
Expected: FAIL (`open("scan", "application/pdf")` liefert Validation, "this file type cannot be opened").

**Step 3: Implementieren**

In `VIEWABLE` `"log"` hinter `"txt"` ergänzen. Vor `open_file` einfügen:

```rust
/// The ending the viewer knows for a type a sender names; `None` for types it does not take.
fn viewable_extension(mime: &str) -> Option<&'static str> {
    let mime = mime.split(';').next().unwrap_or("").trim().to_ascii_lowercase();
    Some(match mime.as_str() {
        "application/pdf" => "pdf",
        "text/plain" => "txt",
        "text/markdown" => "md",
        "text/csv" => "csv",
        "text/tab-separated-values" => "tsv",
        "application/json" => "json",
        "text/calendar" => "ics",
        "text/vcard" | "text/x-vcard" => "vcf",
        "application/epub+zip" => "epub",
        "application/vnd.oasis.opendocument.text" => "odt",
        "application/vnd.oasis.opendocument.spreadsheet" => "ods",
        "application/vnd.oasis.opendocument.presentation" => "odp",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document" => "docx",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" => "xlsx",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation" => "pptx",
        "image/png" => "png",
        "image/jpeg" => "jpg",
        "image/gif" => "gif",
        "image/webp" => "webp",
        "image/bmp" => "bmp",
        "image/tiff" => "tiff",
        "image/heic" => "heic",
        "image/avif" => "avif",
        "audio/mpeg" => "mp3",
        "audio/mp4" => "m4a",
        "audio/ogg" => "ogg",
        "audio/wav" | "audio/x-wav" => "wav",
        "audio/flac" => "flac",
        "video/mp4" => "mp4",
        "video/webm" => "webm",
        "video/quicktime" => "mov",
        "video/x-matroska" => "mkv",
        _ => return None,
    })
}

/// `name` as the viewer gets it: unchanged when its ending is viewable, otherwise the ending of
/// `mime` is added. The extension passes the type it knows and needs no list of endings.
fn viewer_name(name: &str, mime: Option<&str>) -> String {
    if viewable(name) {
        return name.to_owned();
    }
    match mime.and_then(viewable_extension) {
        Some(extension) => format!("{}.{extension}", name.trim_end_matches(['.', ' '])),
        None => name.to_owned(),
    }
}
```

In `open_file` die Zeilen `let name = text(...)…?;` und `if !viewable(&name)` ersetzen durch:

```rust
    let name = text(params, "fileName").ok_or_else(|| invalid("fileName is missing"))?;
    let name = viewer_name(&name, text(params, "mimeType").as_deref());
    if !viewable(&name) {
        return Err(invalid("this file type cannot be opened"));
    }
```

Doc-Kommentar von `open_file` anpassen: `{data, fileName, mimeType?}`: … "the ending of `mimeType` is used when the name has none".

**Step 4: Tests laufen lassen**

Run: `cargo test extensions::fs::`
Expected: PASS, auch `the_viewer_opens_documents_and_media_but_no_programs_or_pages` (ohne MIME unverändert).

**Step 5: Commit**

```bash
git add src/extensions/fs/dialogs.rs src/extensions/fs/fs_tests.rs
git commit -m "feat(extensions): open_file takes the file ending from the mime type"
```

### Task A2: `.pkpass` in `open_file` an Wallet übergeben

**Files:**
- Modify: `src/extensions/fs/dialogs.rs` (Trait `FileDialogs`, `TauriDialogs`, `open_file`, Imports)
- Modify: `src/extensions/fs/test_support.rs` (`FakeDialogs`)
- Test: `src/extensions/fs/fs_tests.rs`

**Step 1: Failing test schreiben**

```rust
#[test]
fn a_pass_file_goes_to_wallet_and_not_to_the_system_viewer() {
    let s = setup();
    let ctx = s.frame("good-notes-like.xt");
    let open = |name: &str, mime: Option<&str>| {
        call(
            &ctx,
            "extension_filesystem_open_file",
            &json!({ "data": [1, 2], "fileName": name, "mimeType": mime }),
        )
    };
    assert_eq!(open("Ticket.PKPASS", None).unwrap()["success"], true);
    assert_eq!(
        open("../ticket", Some("application/vnd.apple.pkpass")).unwrap()["success"],
        true
    );
    assert_eq!(
        *lock(&s.dialogs.passes),
        vec![
            ("Ticket.PKPASS".to_owned(), vec![1, 2]),
            ("ticket".to_owned(), vec![1, 2]),
        ]
    );
    assert!(lock(&s.dialogs.opened).is_empty(), "no system viewer for a pass");
}

#[test]
fn a_pass_file_wallet_refuses_is_reported_as_not_opened() {
    let s = setup();
    *lock(&s.dialogs.pass_refused) = true;
    let ctx = s.frame("good-notes-like.xt");
    let opened = call(
        &ctx,
        "extension_filesystem_open_file",
        &json!({ "data": [1], "fileName": "a.pkpass" }),
    )
    .unwrap();
    assert_eq!(opened["success"], false);
}
```

**Step 2: Test laufen lassen**

Run: `cargo test extensions::fs::fs_tests::a_pass_file`
Expected: FAIL (Compile-Fehler: `passes`, `pass_refused` fehlen).

**Step 3: Implementieren**

`test_support.rs`, `FakeDialogs` um zwei Felder erweitern und im Trait-Impl ergänzen:

```rust
    pub(crate) passes: Mutex<Vec<(String, Vec<u8>)>>,
    pub(crate) pass_refused: Mutex<bool>,
```

```rust
    fn offer_pass(&self, name: &str, data: &[u8]) -> Result<(), String> {
        if *lock(&self.pass_refused) {
            return Err("refused".to_owned());
        }
        lock(&self.passes).push((name.to_owned(), data.to_vec()));
        Ok(())
    }
```

`dialogs.rs`, Trait `FileDialogs` ergänzen:

```rust
    /// Offers a pass file to Wallet: the import dialog opens and the person confirms there.
    fn offer_pass(&self, name: &str, data: &[u8]) -> Result<(), String>;
```

`TauriDialogs`-Impl (Imports oben: `use tauri::{AppHandle, Emitter, Manager, Runtime};`, `use crate::shared_files::{self, Incoming, SharedFiles};`):

```rust
    /// A copy in the folder of shared files, parked like one of the share target; the window takes
    /// it, queues it for the import dialog and opens Wallet (`useSharedFile`).
    fn offer_pass(&self, name: &str, data: &[u8]) -> Result<(), String> {
        let shared = self.0.try_state::<SharedFiles>().ok_or("no folder for shared files")?;
        std::fs::create_dir_all(shared.directory()).map_err(|e| e.to_string())?;
        let path = shared
            .directory()
            .join(format!("{}.pkpass", uuid::Uuid::new_v4()));
        std::fs::write(&path, data).map_err(|e| e.to_string())?;
        let incoming = Incoming {
            path: path.to_string_lossy().into_owned(),
            name: name.to_owned(),
            mime: "application/vnd.apple.pkpass".to_owned(),
        };
        // `park` removes the copy when it refuses it (too large, list full).
        shared.park(incoming).ok_or("Wallet did not take the file")?;
        self.0.emit(shared_files::EVENT, ()).map_err(|e| e.to_string())
    }
```

`open_file`: vor der `viewer_name`-Zeile aus Task A1 einfügen:

```rust
    let mime = text(params, "mimeType");
    if is_pass(&name, mime.as_deref()) {
        let shown = Path::new(&name)
            .file_name()
            .ok_or_else(|| invalid("fileName must name a file"))?
            .to_string_lossy()
            .into_owned();
        let offered = environment.dialogs.offer_pass(&shown, &data);
        if let Err(error) = &offered {
            log::warn!("extensions: Wallet did not take a pass file: {error}");
        }
        return Ok(json!({ "success": offered.is_ok() }));
    }
```

und `viewer_name(&name, mime.as_deref())` nutzt die neue Variable `mime`. Hilfsfunktion:

```rust
/// Whether the file is a pass file (Apple Wallet): by its ending or by its type.
fn is_pass(name: &str, mime: Option<&str>) -> bool {
    Path::new(name)
        .extension()
        .is_some_and(|e| e.eq_ignore_ascii_case("pkpass"))
        || mime.is_some_and(|m| {
            m.split(';').next().unwrap_or("").trim().eq_ignore_ascii_case("application/vnd.apple.pkpass")
        })
}
```

Falls `Incoming` Felder nicht `pub` sind: sie sind `pub` (`shared_files.rs:81`).

**Step 4: Tests laufen lassen**

Run: `cargo test extensions::fs::`
Expected: PASS. `cargo clippy --all-targets` ohne neue Warnungen.

**Step 5: Commit**

```bash
git add src/extensions/fs
git commit -m "feat(extensions): open_file offers pass files to Wallet"
```

**Hinweis:** `TauriDialogs::offer_pass` braucht eine laufende App und ist nicht unit-getestet. Es wird in Task D1 manuell geprüft.

### Task A3: `save_files`

**Files:**
- Modify: `src/extensions/fs/dialogs.rs` (neue Funktionen nach `save_file`, Imports `std::collections::HashSet`, `std::io::Write`)
- Modify: `src/extensions/bridge/allowlist.rs` (Eintrag nach `extension_filesystem_save_file`)
- Test: `src/extensions/fs/dialogs_tests.rs` (Dedup), `src/extensions/fs/fs_tests.rs` (Befehl)

**Step 1: Failing tests schreiben**

`dialogs_tests.rs`:

```rust
#[test]
fn a_free_name_keeps_the_name_and_numbers_a_taken_one() {
    let taken = |taken: &'static [&'static str]| move |name: &str| taken.contains(&name);
    assert_eq!(free_name("a.txt", taken(&[])), "a.txt");
    assert_eq!(free_name("a.txt", taken(&["a.txt"])), "a (2).txt");
    assert_eq!(free_name("a.txt", taken(&["a.txt", "a (2).txt"])), "a (3).txt");
    assert_eq!(free_name("archive", taken(&["archive"])), "archive (2)");
    assert_eq!(free_name("x.tar.gz", taken(&["x.tar.gz"])), "x.tar (2).gz");
}

#[test]
fn a_saved_name_is_a_plain_file_name() {
    assert_eq!(safe_name("../../x.txt").as_deref(), Some("x.txt"));
    assert_eq!(safe_name("Rechnung 12:30.pdf").as_deref(), Some("Rechnung 12_30.pdf"));
    assert_eq!(safe_name("a\u{0007}b.txt").as_deref(), Some("a_b.txt"));
    assert_eq!(safe_name("name. ").as_deref(), Some("name"));
    assert_eq!(safe_name(".."), None);
    assert_eq!(safe_name(""), None);
}
```

`fs_tests.rs`:

```rust
fn save_files(ctx: &CallContext, files: Value) -> Result<Value, BridgeError> {
    call(ctx, "extension_filesystem_save_files", &json!({ "files": files }))
}

fn b64(data: &[u8]) -> String {
    base64::engine::general_purpose::STANDARD.encode(data)
}

#[test]
fn saving_files_puts_each_one_in_the_chosen_folder_without_packing_them() {
    let s = setup();
    let folder = s.outside.join("downloads");
    std::fs::create_dir_all(&folder).unwrap();
    *lock(&s.dialogs.choice) = Some(folder.clone());
    let ctx = s.frame("good-notes-like.xt");

    let saved = save_files(
        &ctx,
        json!([
            { "fileName": "a.txt", "data": b64(b"eins") },
            { "fileName": "b.pdf", "data": b64(b"zwei") },
        ]),
    )
    .unwrap();

    assert_eq!(std::fs::read(folder.join("a.txt")).unwrap(), b"eins");
    assert_eq!(std::fs::read(folder.join("b.pdf")).unwrap(), b"zwei");
    assert_eq!(saved["saved"].as_array().unwrap().len(), 2);
    assert_eq!(saved["failed"], json!([]));
    assert_eq!(std::fs::read_dir(&folder).unwrap().count(), 2, "no archive");
}

#[test]
fn saving_files_never_overwrites_and_numbers_equal_names() {
    let s = setup();
    let folder = s.outside.join("downloads");
    std::fs::create_dir_all(&folder).unwrap();
    std::fs::write(folder.join("a.txt"), "alt").unwrap();
    *lock(&s.dialogs.choice) = Some(folder.clone());
    let ctx = s.frame("good-notes-like.xt");

    let saved = save_files(
        &ctx,
        json!([
            { "fileName": "a.txt", "data": b64(b"neu1") },
            { "fileName": "a.txt", "data": b64(b"neu2") },
            { "fileName": "../../b.txt", "data": b64(b"b") },
        ]),
    )
    .unwrap();

    assert_eq!(std::fs::read(folder.join("a.txt")).unwrap(), b"alt");
    assert_eq!(std::fs::read(folder.join("a (2).txt")).unwrap(), b"neu1");
    assert_eq!(std::fs::read(folder.join("a (3).txt")).unwrap(), b"neu2");
    assert_eq!(std::fs::read(folder.join("b.txt")).unwrap(), b"b");
    let names: Vec<_> = saved["saved"]
        .as_array()
        .unwrap()
        .iter()
        .map(|f| f["fileName"].as_str().unwrap().to_owned())
        .collect();
    assert_eq!(names, ["a (2).txt", "a (3).txt", "b.txt"]);
}

#[test]
fn saving_files_writes_nothing_when_one_entry_is_invalid_or_the_user_cancels() {
    let s = setup();
    let folder = s.outside.join("downloads");
    std::fs::create_dir_all(&folder).unwrap();
    *lock(&s.dialogs.choice) = Some(folder.clone());
    let ctx = s.frame("good-notes-like.xt");
    let validation = ExtensionErrorCode::Validation.as_u16();

    assert_eq!(
        code(save_files(
            &ctx,
            json!([
                { "fileName": "a.txt", "data": b64(b"x") },
                { "fileName": "b.txt", "data": "***" },
            ])
        )),
        validation
    );
    assert_eq!(code(save_files(&ctx, json!([]))), validation);
    assert_eq!(std::fs::read_dir(&folder).unwrap().count(), 0);

    *lock(&s.dialogs.choice) = None;
    assert_eq!(
        save_files(&ctx, json!([{ "fileName": "a.txt", "data": b64(b"x") }])).unwrap(),
        Value::Null
    );
}

#[test]
fn saving_files_refuses_the_protected_places_of_haex_vault() {
    let s = setup();
    *lock(&s.dialogs.choice) = Some(s.protected.clone());
    let ctx = s.frame("good-notes-like.xt");
    assert!(save_files(&ctx, json!([{ "fileName": "a.txt", "data": b64(b"x") }])).is_err());
    assert!(!s.protected.join("a.txt").exists());
}
```

(`fs_tests.rs` importiert bereits `base64`/`json`/`Value`; sonst `use base64::Engine;` ergänzen.)

**Step 2: Tests laufen lassen**

Run: `cargo test extensions::fs::`
Expected: FAIL (Compile-Fehler: `free_name`, `safe_name` fehlen; Befehl nicht in der Allowlist).

**Step 3: Implementieren**

`dialogs.rs`, nach `save_file`:

```rust
/// The most files one `save_files` call writes.
const MAX_SAVE_FILES: usize = 200;

/// `name` reduced to a plain file name that every system accepts: no folders, no `:` (an alternate
/// data stream on Windows), no control characters, no trailing dot or space. `None` when nothing
/// is left.
fn safe_name(name: &str) -> Option<String> {
    let plain = Path::new(name).file_name()?.to_string_lossy().into_owned();
    let cleaned: String = plain
        .chars()
        .map(|c| if c == ':' || c.is_control() { '_' } else { c })
        .collect();
    let cleaned = cleaned.trim_end_matches(['.', ' ']);
    (!cleaned.is_empty()).then(|| cleaned.to_owned())
}

/// `name`, or `name (2)`, `name (3)`, … before the last ending, the first one `taken` does not
/// know.
fn free_name(name: &str, taken: impl Fn(&str) -> bool) -> String {
    if !taken(name) {
        return name.to_owned();
    }
    let path = Path::new(name);
    let stem = path.file_stem().map_or(name.to_owned(), |s| s.to_string_lossy().into_owned());
    let ending = path.extension().map(|e| e.to_string_lossy().into_owned());
    (2..)
        .map(|n| match &ending {
            Some(ending) => format!("{stem} ({n}).{ending}"),
            None => format!("{stem} ({n})"),
        })
        .find(|candidate| !taken(candidate))
        .unwrap_or_else(|| name.to_owned())
}

/// Writes `data` into a new file; an existing one is never touched, even when it appeared a moment
/// ago.
fn write_new(path: &Path, data: &[u8]) -> std::io::Result<()> {
    use std::io::Write;
    std::fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(path)?
        .write_all(data)
}

/// `{files: [{fileName, data (base64)}], title?}` → `{folder, saved: [{fileName, path}], failed:
/// [{fileName, error}]}`, or `null` when the user cancels. The user chooses one folder; each file
/// goes straight into it under its own name (numbered when the name is taken). The frame gets no
/// access to the folder: the files are written here, in the same call.
pub fn save_files(ctx: &CallContext, params: &Value) -> Result<Value, BridgeError> {
    BridgeError::unless(crate::platform::capabilities().folder_pick)?;
    let environment = ctx.host.fs.environment()?;
    let files = params
        .get("files")
        .and_then(Value::as_array)
        .filter(|files| !files.is_empty() && files.len() <= MAX_SAVE_FILES)
        .ok_or_else(|| invalid("files must hold between 1 and 200 entries"))?;
    let max = max_bytes(ctx)?;
    // Everything is read before the dialog opens, so an invalid entry writes nothing.
    let mut decoded = Vec::with_capacity(files.len());
    for file in files {
        let name = file
            .get("fileName")
            .and_then(Value::as_str)
            .and_then(safe_name)
            .ok_or_else(|| invalid("fileName must name a file"))?;
        let data = file
            .get("data")
            .and_then(Value::as_str)
            .and_then(|d| base64::engine::general_purpose::STANDARD.decode(d).ok())
            .ok_or_else(|| invalid("data must be base64"))?;
        if data.len() > max {
            return Err(BridgeError::new(
                ExtensionErrorCode::LimitExceeded,
                "data too large",
            ));
        }
        decoded.push((name, data));
    }
    let request = DialogRequest {
        title: text(params, "title"),
        ..DialogRequest::default()
    };
    let Some(chosen) = environment.dialogs.pick_folder(request) else {
        return Ok(Value::Null);
    };
    let folder = resolve(&chosen.to_string_lossy())?;
    if touches_denied(&environment, &folder, Reach::Tree) {
        return Err(super::protected());
    }
    let mut used = std::collections::HashSet::new();
    let (mut saved, mut failed) = (Vec::new(), Vec::new());
    for (name, data) in decoded {
        let final_name = free_name(&name, |candidate| {
            used.contains(&candidate.to_lowercase()) || folder.join(candidate).exists()
        });
        used.insert(final_name.to_lowercase());
        let path = folder.join(&final_name);
        match write_new(&path, &data) {
            Ok(()) => saved.push(json!({ "fileName": final_name, "path": path.to_string_lossy() })),
            Err(error) => failed.push(json!({ "fileName": name, "error": error.to_string() })),
        }
    }
    Ok(json!({ "folder": folder.to_string_lossy(), "saved": saved, "failed": failed }))
}
```

`allowlist.rs`, nach dem Eintrag `extension_filesystem_save_file`:

```rust
    Method {
        name: "extension_filesystem_save_files",
        handler: fs::dialogs::save_files,
        module: fs::dialogs::MODULE,
    },
```

**Step 4: Tests laufen lassen**

Run: `cargo test extensions::`
Expected: PASS, auch der Allowlist-Vertragstest (`FR-009`). Schlägt ein Test zur Methodenliste fehl, die Liste dort um `extension_filesystem_save_files` ergänzen. Danach `cargo clippy --all-targets`.

**Step 5: Commit**

```bash
git add src/extensions
git commit -m "feat(extensions): save_files writes several files into a folder the user chose"
```

### Task A4: Vertrag und Dokumentation

**Files:**
- Modify: `specs/017-extension-host/contracts/bridge.md` (Zeile 108, `filesystem`)

**Step 1:** In der Methodenliste `extension_filesystem_save_files` hinter `extension_filesystem_save_file` einfügen. In der Beschreibungsspalte ergänzen: "`open_file` nimmt die Endung notfalls aus `mimeType` und reicht `.pkpass` an Wallet weiter; `save_files` schreibt mehrere Dateien in einen gewählten Ordner, nummeriert gleiche Namen, überschreibt nie; Ordner-Auswahl nur wo `folder_pick` gilt (nicht Android/iOS)."

**Step 2: Commit**

```bash
git add specs/017-extension-host/contracts/bridge.md
git commit -m "docs(extensions): document save_files and the new open_file behaviour"
```

---

# Teil B: haex-vault-sdk

Arbeitsverzeichnis: Worktree `.worktrees/save-files` des haex-vault-sdk-Repositories. Erst `pnpm install`. Tests: `pnpm vitest run src/api/__tests__/filesystem.test.ts`. Das Repo nutzt release-please: die Version nicht von Hand ändern, ein `feat:`-Commit genügt.

### Task B1: `saveFilesAsync`

**Files:**
- Modify: `src/commands/filesystem.ts`
- Modify: `src/api/filesystem.ts`
- Test: `src/api/__tests__/filesystem.test.ts`

**Step 1: Failing test** (in den bestehenden `describe`-Block)

```ts
  it("send the files of saveFilesAsync as base64 and wait for the user", async () => {
    const host = await connectedAsync({ timeout: 20 });
    const nextRequest = host.nextRequest();
    const pending = sdk!.filesystem.saveFilesAsync(
      [
        { fileName: "a.txt", data: new Uint8Array([104, 105]) },
        { fileName: "b.bin", data: new Uint8Array([0, 255]) },
      ],
      { title: "Save" },
    );
    const request = await nextRequest;
    expect(request.method).toBe("extension_filesystem_save_files");
    expect(request.params).toEqual({
      files: [
        { fileName: "a.txt", data: "aGk=" },
        { fileName: "b.bin", data: "AP8=" },
      ],
      title: "Save",
    });
    await waitAsync(80);
    const result = { folder: "/docs", saved: [{ fileName: "a.txt", path: "/docs/a.txt" }], failed: [] };
    host.channel.port1.postMessage({ id: request.id, result });
    await expect(pending).resolves.toEqual(result);
  });
```

Prüfe in `iframeHost.ts`, wie das Request-Objekt das Feld für den Befehlsnamen nennt (`method` oder `command`), und passe die Zeile an.

**Step 2:** Run: `pnpm vitest run src/api/__tests__/filesystem.test.ts` → Expected: FAIL (`saveFilesAsync is not a function`).

**Step 3: Implementieren**

`src/commands/filesystem.ts`, nach `saveFile`:

```ts
  /** Show folder dialog and save several files into the chosen folder */
  saveFiles: "extension_filesystem_save_files",
```

`src/api/filesystem.ts`, bei den Typen:

```ts
export interface SaveFilesItem {
  /** Name of the file; folders in it are dropped, a taken name gets " (2)" */
  fileName: string;
  data: Uint8Array;
}

export interface SaveFilesOptions {
  /** The title of the folder dialog */
  title?: string;
}

export interface SaveFilesResult {
  /** The folder the user chose */
  folder: string;
  saved: Array<{ fileName: string; path: string }>;
  /** Files that could not be written; the others were saved */
  failed: Array<{ fileName: string; error: string }>;
}
```

In der Klasse, nach `saveFileAsync`:

```ts
  /**
   * Lets the user choose one folder and saves every file into it under its own name (numbered
   * when the name is taken, existing files are never overwritten). Nothing is packed.
   * Waits for the user without the request timeout.
   * Not available where there is no folder dialog (Android, iOS).
   * @returns what was saved, or null if cancelled
   */
  async saveFilesAsync(
    files: SaveFilesItem[],
    options: SaveFilesOptions = {}
  ): Promise<SaveFilesResult | null> {
    return this.client.request<SaveFilesResult | null>(
      FILESYSTEM_COMMANDS.saveFiles,
      {
        files: files.map((file) => ({
          fileName: file.fileName,
          data: arrayBufferToBase64(file.data),
        })),
        title: options.title,
      },
      { timeout: null },
    );
  }
```

Ebenfalls: Doc von `OpenFileOptions.fileName` auf "The filename; its ending may be missing when `mimeType` names a type the host can show" und `mimeType` auf "The type of the file; the host takes the ending from it when the name has none. A `.pkpass` is offered to Wallet." ändern. `grep -rn "saveFileAsync" README.md docs 2>/dev/null` zeigt, ob eine API-Doku zu ergänzen ist.

Falls `SaveFilesItem` & Co. aus `src/index.ts` exportiert werden müssen (so wie `SaveFileOptions`): `grep -n "SaveFileOptions" src/index.ts` und analog ergänzen.

**Step 4:** Run: `pnpm vitest run && pnpm tsc --noEmit` → Expected: PASS.

**Step 5: Commit**

```bash
git add src
git commit -m "feat(filesystem): saveFilesAsync saves several files into a folder"
```

Danach pushen, PR öffnen, mergen, Release abwarten (release-please). Die veröffentlichte Version heißt im Folgenden `<SDK-VERSION>`.

---

# Teil C: haex-mail

Arbeitsverzeichnis: `apps/haex-mail` im haextension-Worktree `.worktrees/haex-mail-attachments`. Erst im haextension-Repository-Root `pnpm install`. Bis das SDK veröffentlicht ist: den SDK-Worktree `.worktrees/save-files` über einen lokal aufgelösten Pfad mit `pnpm link <SDK-save-files-worktree>` in `apps/haex-mail` verknüpfen (nach `pnpm build` im SDK). Diese Verlinkung nicht committen. Tests: `pnpm vitest run`.

### Task C1: Dateiname eines Anhangs

**Files:**
- Create: `app/lib/attachments.ts`
- Test: `app/lib/attachments.test.ts`

**Step 1: Failing test**

```ts
import { describe, expect, it } from "vitest";
import { attachmentFileName, canSaveAllAttachments } from "./attachments";

describe("canSaveAllAttachments", () => {
  it("is false where the host has no folder dialog (Android, iOS)", () => {
    expect(canSaveAllAttachments("android")).toBe(false);
    expect(canSaveAllAttachments("ios")).toBe(false);
  });
  it("is true on desktop platforms and while the platform is still unknown", () => {
    for (const platform of ["linux", "macos", "windows", undefined] as const) {
      expect(canSaveAllAttachments(platform)).toBe(true);
    }
  });
});

const part = (filename: string | undefined, partIndex = 3) => ({
  partIndex,
  filename,
  contentType: "application/pdf",
  size: 10,
  isInline: false,
});

describe("attachmentFileName", () => {
  it("uses the name of the part", () => {
    expect(attachmentFileName(part("Rechnung.pdf"))).toBe("Rechnung.pdf");
  });
  it("adds the extension for an unnamed attachment based on its content type", () => {
    expect(attachmentFileName(part(undefined))).toBe("attachment-3.pdf");
  });
  it("adds the extension to an explicit name that has no extension", () => {
    expect(attachmentFileName(part("Rechnung"))).toBe("Rechnung.pdf");
  });
  it("falls back to the part index for a part without a usable name", () => {
    expect(attachmentFileName(part("  "))).toBe("attachment-3.pdf");
  });
});
```

**Step 2:** Run: `pnpm vitest run app/lib/attachments.test.ts` → Expected: FAIL (Modul fehlt).

**Step 3:**

```ts
import type { AttachmentJson } from "~/database/schemas";

const MIME_TYPE_TO_EXTENSION: Record<string, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/svg+xml": "svg",
  "image/bmp": "bmp",
  "text/plain": "txt",
  "text/csv": "csv",
  "text/markdown": "md",
};

/** The name an attachment is opened and saved under. */
export const attachmentFileName = (att: AttachmentJson) => {
  const name = att.filename?.trim() || `attachment-${att.partIndex}`;
  if (name.includes(".")) return name;

  const mediaType = att.contentType.split(";", 1)[0]?.trim().toLowerCase();
  const extension = mediaType ? MIME_TYPE_TO_EXTENSION[mediaType] : undefined;
  return extension ? `${name}.${extension}` : name;
};

/**
 * Whether "download all" is offered: it needs the host's folder dialog, which Android and iOS
 * lack. On those platforms the entry is left out, attachments are saved one at a time.
 */
export const canSaveAllAttachments = (
  platform: ApplicationContext["platform"],
) => platform !== "android" && platform !== "ios";
```

(`import type { ApplicationContext } from "@haex-space/vault-sdk";` oben ergänzen. Existiert der Typ nicht im Export des Pakets, `type Platform = "android" | "ios" | "linux" | "macos" | "windows" | undefined` lokal definieren.)

**Step 4:** Test erneut laufen lassen → PASS.

**Step 5:**

```bash
git add app/lib/attachments.ts app/lib/attachments.test.ts
git commit -m "feat(haex-mail): name for attachments without a file name"
```

### Task C2: `useMessageAttachments` auf Host-Anzeige und "Alle herunterladen" umbauen

**Files:**
- Modify: `app/composables/useMessageAttachments.ts`
- Modify: `app/locales/de.json`, `app/locales/en.json`
- Modify: `package.json` (SDK-Version `^<SDK-VERSION>`)

Das Composable benutzt Nuxt-Auto-Imports und Stores und hat keinen Unit-Test. Es wird über `vue-tsc` und die manuelle Prüfung in Task D1 abgesichert.

**Step 1: SDK-Version anheben**

```bash
pnpm add @haex-space/vault-sdk@^<SDK-VERSION>
```

**Step 2: Locales ergänzen** (`mail.errors` und neuer Schlüssel `mail.attachmentsSaved`)

`de.json`: in `errors` nach `openAttachmentFailed`:
`"saveAttachmentsFailed": "{count} Anhang/Anhänge konnten nicht gespeichert werden.",`
und neben `forwardAttachmentsFailed`: `"attachmentsSaved": "{count} Anhang/Anhänge gespeichert.",`

`en.json`: `"saveAttachmentsFailed": "{count} attachment(s) could not be saved.",` und `"attachmentsSaved": "{count} attachment(s) saved.",`

**Step 3: Composable umbauen**

Ersetze den Abschnitt von `// Many servers label attachments …` bis einschließlich `onViewerOpenChange` und den `return` wie folgt (die `inlineImages`-Logik und `base64ToBytes` bleiben unverändert):

```ts
  // Anzeige und Typ-Erkennung übernimmt der Host: er nimmt die Endung notfalls aus dem
  // MIME-Typ, zeigt Bilder, Text und PDFs und bietet `.pkpass` dem Wallet an.
  // partIndex currently being fetched (drives the per-row spinner).
  const busyPart = ref<number | null>(null);
  // "Save all" is running (one fetch per attachment, then one folder dialog).
  const busyAll = ref(false);
  let openGeneration = 0;
  let openPending = false;
  let disposed = false;

  watch(() => mailStore.selectedMessageId, () => {
    openGeneration++;
    if (openPending) {
      openPending = false;
      busyPart.value = null;
    }
  });
  onBeforeUnmount(() => {
    disposed = true;
    openGeneration++;
    if (openPending) {
      openPending = false;
      busyPart.value = null;
    }
  });

  const saveAttachmentAsync = async (att: AttachmentJson, b64: string) => {
    await haexVault.client.filesystem.saveFileAsync(base64ToBytes(b64), {
      defaultPath: attachmentFileName(att),
    });
  };

  const openAttachmentAsync = async (att: AttachmentJson) => {
    const row = currentRow.value;
    if (!row || busyPart.value !== null || busyAll.value) return;
    const generation = ++openGeneration;
    openPending = true;
    busyPart.value = att.partIndex;
    try {
      const b64 = await mailStore.fetchAttachmentBase64Async(row, att.partIndex);
      if (
        disposed ||
        generation !== openGeneration ||
        currentRow.value?.id !== row.id
      ) return;

      const { success } = await haexVault.client.filesystem.openFileAsync(
        base64ToBytes(b64),
        { fileName: attachmentFileName(att), mimeType: att.contentType },
      );
      if (!success) toast.error($i18n.t("mail.errors.openAttachmentFailed"));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      if (generation === openGeneration) {
        openPending = false;
        busyPart.value = null;
      }
    }
  };

  const downloadAttachmentAsync = async (att: AttachmentJson) => {
    const row = currentRow.value;
    if (!row || busyPart.value !== null || busyAll.value) return;
    busyPart.value = att.partIndex;
    try {
      const b64 = await mailStore.fetchAttachmentBase64Async(row, att.partIndex);
      await saveAttachmentAsync(att, b64);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      busyPart.value = null;
    }
  };

  // All attachments of the open message into one folder, no archive. Fetched one after the other
  // so a message with many large parts does not hold them all in flight at once.
  const downloadAllAsync = async () => {
    const row = currentRow.value;
    const body = mailStore.messageBody;
    if (!row || !body || body.attachments.length === 0) return;
    if (busyPart.value !== null || busyAll.value) return;
    busyAll.value = true;
    try {
      const files: { fileName: string; data: Uint8Array }[] = [];
      for (const att of body.attachments) {
        const b64 = await mailStore.fetchAttachmentBase64Async(row, att.partIndex);
        files.push({ fileName: attachmentFileName(att), data: base64ToBytes(b64) });
      }
      const result = await haexVault.client.filesystem.saveFilesAsync(files);
      if (!result) return; // cancelled
      if (result.failed.length > 0) {
        toast.error($i18n.t("mail.errors.saveAttachmentsFailed", { count: result.failed.length }));
      } else {
        toast.success($i18n.t("mail.attachmentsSaved", { count: result.saved.length }));
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      busyAll.value = false;
    }
  };
```

`return`:

```ts
  // The host has no folder dialog on Android and iOS: no "download all" there.
  const canDownloadAll = computed(() =>
    canSaveAllAttachments(haexVault.state.context?.platform),
  );

  return {
    busyPart,
    busyAll,
    canDownloadAll,
    inlineImages,
    openAttachmentAsync,
    downloadAttachmentAsync,
    downloadAllAsync,
  };
```

Entfernen: `GENERIC_TYPES`, `EXT_TO_TYPE`, `effectiveType`, `TYPE_TO_EXT`, `fileNameOf`, `ViewerState`, `viewer`, `viewSeq`, `closeViewer`, `onViewerOpenChange`. Import ergänzen: `import { attachmentFileName, canSaveAllAttachments } from "~/lib/attachments";`. Der Doc-Kommentar oben lautet dann "Attachments of the open message: open via the host, save one or all."

**Step 4: Typcheck**

Run: `pnpm exec vue-tsc --noEmit` (nach `pnpm exec nuxt prepare`)
Expected: Fehler nur noch in `MessageView.vue`, die in Task C3/C4 verschwinden (`closeViewer`, `viewer`, `effectiveType`, `onViewerOpenChange` nicht mehr vorhanden). In `useMessageAttachments.ts` selbst keine Fehler.

**Step 5: Commit** (zusammen mit C4, weil der Zwischenstand nicht kompiliert; hier nur `git add`).

### Task C3: Anhangs-Menü

**Files:**
- Create: `app/components/MessageAttachmentsMenu.vue`

**Step 1:** Komponente anlegen:

```vue
<script setup lang="ts">
import { Download, Loader2, Paperclip } from "@lucide/vue";
import type { AttachmentJson } from "~/database/schemas";
import { attachmentFileName } from "~/lib/attachments";

/**
 * Header dropdown listing the attachments of the open message: a click opens one through the
 * host, the download icon saves it, "download all" saves every attachment into one folder.
 */
defineProps<{
  attachments: AttachmentJson[];
  busyPart: number | null;
  busyAll: boolean;
  /** False on Android and iOS, where the host has no folder dialog. */
  canDownloadAll: boolean;
}>();
const emit = defineEmits<{
  open: [att: AttachmentJson];
  download: [att: AttachmentJson];
  downloadAll: [];
}>();

const { t } = useI18n();
</script>

<template>
  <ShadcnDropdownMenu v-if="attachments.length > 0">
    <ShadcnDropdownMenuTrigger as-child>
      <UiButton
        variant="ghost"
        size="icon-lg"
        :icon="Paperclip"
        :tooltip="t('attachments', { count: attachments.length })"
        :aria-label="t('attachments', { count: attachments.length })"
        class="relative"
      >
        <span
          class="absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-primary px-1 text-[10px] leading-4 text-primary-foreground text-center"
        >
          {{ attachments.length }}
        </span>
      </UiButton>
    </ShadcnDropdownMenuTrigger>
    <ShadcnDropdownMenuContent align="end" class="w-80 max-w-[calc(100vw-2rem)]">
      <ShadcnDropdownMenuItem
        v-for="att in attachments"
        :key="att.partIndex"
        :disabled="busyPart !== null || busyAll"
        class="gap-2"
        @select="emit('open', att)"
      >
        <span class="flex-1 min-w-0">
          <span class="block truncate font-medium">{{ attachmentFileName(att) }}</span>
          <span class="block text-xs text-muted-foreground">
            {{ Math.max(1, Math.round(att.size / 1024)) }} KB
          </span>
        </span>
        <Loader2
          v-if="busyPart === att.partIndex"
          class="size-4 shrink-0 animate-spin text-muted-foreground"
        />
        <button
          v-else
          type="button"
          class="shrink-0 rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
          :aria-label="t('download')"
          @click.stop.prevent="emit('download', att)"
        >
          <Download class="size-4" />
        </button>
      </ShadcnDropdownMenuItem>
      <template v-if="canDownloadAll && attachments.length > 1">
        <ShadcnDropdownMenuSeparator />
        <ShadcnDropdownMenuItem :disabled="busyPart !== null || busyAll" @select="emit('downloadAll')">
          <Loader2 v-if="busyAll" class="h-4 w-4 mr-2 animate-spin" />
          <Download v-else class="h-4 w-4 mr-2" />
          {{ t("downloadAll") }}
        </ShadcnDropdownMenuItem>
      </template>
    </ShadcnDropdownMenuContent>
  </ShadcnDropdownMenu>
</template>

<i18n lang="yaml">
de:
  attachments: "Anhänge ({count})"
  download: Anhang herunterladen
  downloadAll: Alle herunterladen
en:
  attachments: "Attachments ({count})"
  download: Download attachment
  downloadAll: Download all
</i18n>
```

Prüfe vorab, ob `ShadcnDropdownMenuSeparator` existiert (`ls ../../packages/haex-ui/components/shadcn | grep -i dropdown`) und ob `UiButton` Slot-Inhalt neben `:icon` rendert (`packages/haex-ui/components/ui/Button.vue`). Rendert es keinen Slot, den Zähler als eigenes `<span>` neben den Button in ein `relative inline-flex`-Wrapper-`div` legen.

**Step 2:** Noch kein Test, die Komponente wird in C4 eingebunden und in D1 geprüft.

### Task C4: Ein Header in `MessageView`, Seite aufräumen

**Files:**
- Modify: `app/components/MessageView.vue`
- Modify: `app/pages/index.vue`

**Step 1: `MessageView.vue`**

Script:
- Props: `showActions` samt `withDefaults`-Kommentar entfernen. `defineProps` entfällt, `props` wird nicht mehr gebraucht.
- Imports: `ChevronRight, Download, Loader2` entfernen; `Reply, Trash2` bleiben. `getAvatar…`, `formatAddressList` bleiben.
- `useMessageAttachments()` destrukturiert nur noch `busyPart, busyAll, canDownloadAll, inlineImages, openAttachmentAsync, downloadAttachmentAsync, downloadAllAsync`.
- Im Watcher auf `selectedMessageId` den Aufruf `closeViewer()` entfernen, ebenso `onBeforeUnmount(closeViewer)` samt Kommentar.

Template:
- Header immer rendern, sobald es etwas gibt (damit der Zurück-Button auch beim Laden da ist):

```vue
    <template v-if="mailStore.messageBody || mailStore.isLoadingMessage">
      <header class="h-14 shrink-0 border-b border-border flex items-center gap-1 px-2">
        <slot name="leading" />
        <h1
          v-if="mailStore.messageBody"
          class="flex-1 min-w-0 truncate px-2 text-base font-semibold"
          :title="mailStore.messageBody.envelope.subject ?? undefined"
        >
          {{ mailStore.messageBody.envelope.subject ?? t("noSubject") }}
        </h1>
        <span v-else class="flex-1" />
        <template v-if="mailStore.messageBody">
          <MessageAttachmentsMenu
            :attachments="mailStore.messageBody.attachments"
            :busy-part="busyPart"
            :busy-all="busyAll"
            :can-download-all="canDownloadAll"
            @open="openAttachmentAsync"
            @download="downloadAttachmentAsync"
            @download-all="downloadAllAsync"
          />
          <UiButton variant="ghost" size="icon-lg" :icon="Reply" :tooltip="t('reply')" :aria-label="t('reply')" @click="emit('reply')" />
          <MailMoreMenu @reply-all="emit('replyAll')" @forward="emit('forward')" />
          <UiButton variant="ghost" size="icon-lg" :icon="Trash2" :tooltip="t('delete')" :aria-label="t('delete')" @click="emit('delete')" />
        </template>
      </header>
    </template>
```

  Die Zweige `v-if="!messageBody && !isLoadingMessage"` / `v-else-if="isLoadingMessage"` / `v-else-if="messageBody"` bleiben; der Header gehört *vor* diese Kette als eigenes Geschwister (nicht in die `v-else-if`-Kette), die Inhalte danach. Der alte `<header v-if="props.showActions …">` entfällt.
- Der `<h1>` im Scrollbereich entfällt (`mb-3`-Titel).
- Die Anhangs-`<details>`-Liste bleibt, nutzt aber `attachmentFileName(att)` statt `att.filename ?? t("unnamed")` und `att.contentType` statt `effectiveType(att)`; `:disabled="busyPart !== null || busyAll"`. `unnamed`-i18n-Schlüssel entfernen, wenn unbenutzt.
- Den `UiDrawerModal`-Block (Inline-Viewer) und die i18n-Schlüssel `attachment` löschen.
- Das Root-`<article>` bleibt `h-full flex flex-col relative`.

**Step 2: `pages/index.vue`**

- Fullscreen-Overlay: den kompletten `<header class="h-14 …">` entfernen. An `<MessageView>` das Slot-Template setzen und `:show-actions="false"` entfernen:

```vue
          <MessageView
            class="flex-1 min-h-0"
            @reply="onReplyFromView(); showFullscreenMessage = false"
            @reply-all="onComposeFromView('reply-all'); showFullscreenMessage = false"
            @forward="onComposeFromView('forward'); showFullscreenMessage = false"
            @delete="onDeleteFromView(); showFullscreenMessage = false"
          >
            <template #leading>
              <UiButton variant="ghost" size="icon-lg" :icon="ArrowLeft" :aria-label="t('back')" @click="showFullscreenMessage = false" />
            </template>
          </MessageView>
```

- Mobil: `<header v-else …>` zu `<header v-else-if="!mailStore.selectedMessageId" …>` ändern, den `<template v-if="mailStore.selectedMessageId">…</template>` und das `v-else` des Listen-Templates entfernen (der Listen-Inhalt steht dann direkt im Header). Der mobile `<MessageView>` bekommt:

```vue
      <MessageView
        v-else
        class="flex-1 min-h-0"
        @reply="onReplyFromView"
        @reply-all="onComposeFromView('reply-all')"
        @forward="onComposeFromView('forward')"
        @delete="onDeleteFromView"
      >
        <template #leading>
          <UiButton variant="ghost" size="icon-lg" :icon="ArrowLeft" :aria-label="t('back')" @click="mailStore.selectMessage(null)" />
        </template>
      </MessageView>
```

- Der Desktop-3-Spalten-`<MessageView>` bleibt ohne Slot und ohne `show-actions`.
- Imports: `Reply` und `Trash2` aus der `@lucide/vue`-Zeile entfernen, falls nur noch der i18n-Eintrag `reply: Reply` zutrifft (das ist YAML-Text, kein Import). ESLint zeigt Unbenutztes.

**Step 3: Prüfen**

Run: `pnpm exec nuxt prepare && pnpm exec vue-tsc --noEmit && pnpm vitest run && pnpm exec eslint app/components/MessageView.vue app/components/MessageAttachmentsMenu.vue app/composables/useMessageAttachments.ts app/pages/index.vue`
Expected: keine neuen Fehler (vorbestehende eslint-Schulden siehe `haex-notes`-Hinweis gelten nur dort).

**Step 4: Commit (C2 bis C4 zusammen)**

```bash
git add apps/haex-mail
git commit -m "feat(haex-mail): subject and attachment menu in the header, open and save through the host"
```

---

# Teil D: Abschluss

### Task D1: Manuelle Prüfung in holzi

Starte holzi mit dem lokalen Build und lade haex-mail (`pnpm ext:dev`). Prüfe mit einer Mail, die ein PDF, ein Bild, eine `.txt`, eine `.pkpass` und eine `.svg` enthält:

1. Der Betreff steht im Header (Desktop, Fullscreen, Mobil-Breite), ein langer Betreff wird gekürzt, der Tooltip zeigt ihn voll. Beim Laden einer Nachricht ist auf schmaler Breite der Zurück-Button sichtbar.
2. Das Büroklammer-Menü zeigt alle Anhänge mit Größe; Klick öffnet, das Download-Icon speichert nur diesen Anhang und schließt das Menü nicht ungewollt.
3. PDF, Bild und Text öffnen sich im System-Viewer.
4. `.pkpass`: Wallet öffnet den Import-Dialog; eine zweite Datei reiht sich ein.
5. `.svg`: Toast "Keine App zum Öffnen…", Speichern funktioniert.
6. "Alle herunterladen": ein Ordner-Dialog, alle Dateien liegen einzeln im Ordner, keine ZIP; zweiter Durchlauf legt `name (2).ext` an und überschreibt nichts.
7. Android/iOS: Der Eintrag "Alle herunterladen" fehlt im Menü, einzelne Anhänge lassen sich weiter öffnen und speichern.

Alles, was abweicht, vor dem Merge beheben.

### Task D2: Wissensdatenbank und Graph

**Step 1:** In `.claude/` (Worktree-Wurzel) `architecture.md` und `session-log.md` ergänzen: neue Host-Befehle (`save_files`, `open_file` mit MIME und `.pkpass`), SDK-Methode `saveFilesAsync`, ein Header in `MessageView`, Wallet-Übergabe über `SharedFiles`/`shared-files-changed`.

**Step 2:** `graphify update .` in jedem der drei Repos.

**Step 3: Commit**

```bash
git add .claude
git commit -m "docs: note host open/save files and the single message header"
```

### Task D3: Integration

Nutze `superpowers:finishing-a-development-branch` für jedes Repo. Reihenfolge der PRs: holzi, SDK (Release abwarten), haex-mail. PRs direkt von `origin` mit `haex-space` (`GH_TOKEN`), kein Fork.

---

## Bekannte Einschränkungen

- **Android/iOS:** `save_files` braucht einen Ordner-Dialog und fehlt dort. haex-mail lässt "Alle herunterladen" auf diesen Plattformen weg (Entscheidung des Nutzers), erkennbar an `haexVault.state.context.platform`.
- **Typen außerhalb der Host-Liste** (`svg`, `html`, `xml`, Ausführbares) lassen sich nur speichern, nicht ansehen.
- **`TauriDialogs::offer_pass`** ist nicht unit-getestet (braucht eine laufende App); Abdeckung über Task D1.
