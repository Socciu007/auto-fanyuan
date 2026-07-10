# Design: File Upload Tab in Electron UI

**Date:** 2026-07-09
**Status:** Approved (draft) — pending user review of written spec
**Project:** EKMTC-AUTO-TOOL (Electron desktop app for KMTC/IAL automation)

## 1. Purpose

Add a new top-level tab **"File"** to the Electron UI that lets operators select one or more files (Excel / PDF / images) from disk and upload them to a generic multipart HTTP API. The tab shows an in-session history table of uploads with status and lets the user delete individual rows.

## 2. Scope

**In scope:**
- New `#tab6` in [index.html](../../index.html) titled "File".
- IPC channel `upload-files`.
- File picker (multi-select), validation, parallel upload (concurrency = 2), history table.
- Configuration via `.env` (`FILE_UPLOAD_URL`).
- Friendly per-file error states (network, size, MIME, server, missing config).

**Out of scope (YAGNI):**
- Persistent history (no localStorage or disk log).
- File preview, drag-and-drop, cron-style batch uploads.
- Per-user audit logging or roles.
- Encryption or progress-percentage UI (status badges only).

## 3. Architecture

```
┌─────────────────────────────────────────────────────────┐
│  Renderer (index.html + renderer.js)                    │
│  ┌────────────┐    ┌─────────────────────────────┐     │
│  │ #tab6      │───▶│ fileHistory (Array in JS)    │     │
│  │ "File"     │    │ [{id,name,size,time,status,  │     │
│  └────────────┘    │   message}]                 │     │
│         │          └─────────────┬───────────────┘     │
│         │ click "选择文件"        │                       │
│         ▼                        │                       │
│  dialog.showOpenDialog ──────────▶│                       │
│                                   │ uploadFiles(files)   │
└───────────────────────────────────┼───────────────────────┘
                                    │ IPC invoke
                                    ▼
┌─────────────────────────────────────────────────────────┐
│  Preload (preload.js)                                  │
│    uploadFiles(files) → ipcRenderer.invoke('upload-...')│
└───────────────────────────────────┬─────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────┐
│  Main process (main.js)                                │
│  ipcMain.handle('upload-files', ...)                    │
│   ├─ Validate FILE_UPLOAD_URL (env)                    │
│   ├─ Read each file via fs.readFile                    │
│   ├─ POST multipart/form-data via axios                │
│   ├─ Concurrency cap = 2 (manual queue)                │
│   └─ Return [{fileName, ok, status, message}]          │
└─────────────────────────────────────────────────────────┘
```

**Responsibilities:**
- **Renderer:** UI, dialog, history table, in-memory state.
- **Preload:** thin IPC bridge, no business logic.
- **Main:** filesystem access, HTTP call, URL validation, concurrency control.

## 4. UI Components (tab6)

Located inside `<div id="tab6" class="tab-content">` in [index.html](../../index.html):

### 4.1 Header row
- Title `<h3>File Upload</h3>` (or `文件上传` to match Chinese UI tone).
- Button `选择文件` → opens `dialog.showOpenDialog({ properties:['openFile','multiSelections'], filters:[...] })`.
- Filters: `xlsx`, `xls`, `pdf`, `png`, `jpg`, `jpeg`.
- Loading indicator next to button when at least one row is `uploading`.

### 4.2 History table

Columns (reuse `.table` + `.table-container` styles already in project):

| # | Tên file | Kích thước | Thời gian | Trạng thái | Thông báo | Hành động |
|---|----------|-------------|-----------|-------------|-----------|-----------|
| STT | filename.xxxx | KB/MB | HH:mm:ss DD/MM/YYYY | badge: `uploading` / `success` / `error` | error text | nút `xóa` |

Reuse existing pattern (each tab already has `<table id="headerTable">` inside `<div class="table-container">`); add a new id like `fileHistoryTable` to avoid duplicate-id confusion.

### 4.3 State management
`fileHistory` array in renderer memory; each entry:
```js
{ id: string, name: string, sizeBytes: number, time: string, status: 'uploading'|'success'|'error', message: string }
```

## 5. IPC Contract

### 5.1 preload.js additions
```js
uploadFiles: (files) => ipcRenderer.invoke('upload-files', files),
```

### 5.2 main.js handler
```js
ipcMain.handle('upload-files', async (event, files) => {
  // files: [{ path: string, name: string, size: number, mime?: string }]
  const url = process.env.FILE_UPLOAD_URL;
  if (!url) {
    return files.map(f => ({ fileName: f.name, ok: false, status: 0, message: 'Chưa cấu hình FILE_UPLOAD_URL' }));
  }
  // run with concurrency = 2 (manual queue)
  // for each: fs.readFile → Buffer → axios.post(url, formData)
  // map result → { fileName, ok, status, message }
});
```

### 5.3 Form data shape
`multipart/form-data` with field name `file` (single per request), preserving original filename.

## 6. Validation & Limits

- **Allowed MIME types:** `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `application/vnd.ms-excel`, `application/pdf`, `image/png`, `image/jpeg`.
- **Max file size per file:** 50 MB. Files exceeding this are rejected at renderer with row error `"File vượt quá 50MB"` — never sent to server.
- **Max files per batch:** 20 (enforced by limiting dialog selection and re-checking in renderer).
- **Concurrency:** ≤ 2 simultaneous uploads. Remaining files queued (FIFO).
- Mismatch mime → reject row, do not call server.

## 7. Error Handling

| Situation | Behaviour |
|---|---|
| Missing `FILE_UPLOAD_URL` | Every row fails with `"Chưa cấu hình FILE_UPLOAD_URL"`; show a one-time `dialog.showMessageBox`. |
| User cancels dialog | No rows created. |
| File > 50 MB | Renderer rejects row; no IPC call. |
| Wrong MIME type | Renderer rejects row; no IPC call. |
| Server 4xx/5xx | Show message like `"status 500: <server message>"` in `Thông báo` column. |
| Network failure | Show `"Lỗi mạng"`. |
| File unreadable (`EACCES`) | Show `"Không đọc được file"`. |

Errors never throw back to the UI as a single failure — they are mapped per-row.

## 8. Configuration (.env)

Add to [`.env`](../../../.env):
```
FILE_UPLOAD_URL=https://your-server.com/api/upload
```

`dotenv` (already a dependency, used by `main.js`) loads it on app start.

## 9. File Touch List

| File | Change |
|---|---|
| `.env` | Add `FILE_UPLOAD_URL`. |
| `index.html` | Add `File` tab button + `<div id="tab6">` with header + history table. Extend `showTab()` switch (no change — it already iterates all `.tab`). |
| `renderer.js` | Add `fileHistory` state, `chooseAndUploadFiles()`, `renderFileHistory()`, `removeFileRow()` helpers. Register DOMContentLoaded hook to render initial empty table. |
| `preload.js` | Expose `uploadFiles`, `chooseFiles`. |
| `main.js` | Add `require('./upload/runWithConcurrency')`, plus `ipcMain.handle('choose-files', ...)` and `ipcMain.handle('upload-files', ...)`. |
| `upload/runWithConcurrency.js` | New file: pure-Node FIFO queue helper. |
| `tests/upload/runWithConcurrency.test.js` | New file: pure-Node smoke test. |

No new npm dependencies. `axios` and `dotenv` are already installed.

## 10. Manual Test Plan

1. Set `FILE_UPLOAD_URL=https://httpbin.org/post` in `.env`.
2. Select 1 Excel + 1 PDF + 1 PNG → all rows reach `success`.
3. Select a `.txt` → row error `"Sai định dạng"` (or similar), no network call.
4. Disconnect network → select 1 file → row error `"Lỗi mạng"`.
5. Select 3 files → confirm only 2 are in-flight at once (status `uploading` for 1 at first).
6. Click `xóa` on a row → row disappears; other rows unaffected.
7. Reload app → history cleared (in-memory only, as designed).

## 11. Open Questions / Follow-ups

- Should upload history survive an in-app navigation (i.e. switch tabs and back) or only within current session? **Answer:** in-memory only; loses on reload, per YAGNI.
- Should we add a `gmail-style` paperclip attachment pattern that other tabs (Booking, VGM...) can also call? **Answer:** No, out of scope for this iteration.
