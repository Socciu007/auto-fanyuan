// Shared MIME / extension allow-list for the File Upload feature.
// Single source of truth — main process, preload bridge, and renderer all derive from this.
//
// Exposed as CommonJS so both the Electron main process (Node) and the preload script
// (limited Node) can require() it. The renderer receives it through contextBridge.

const EXT_TO_MIME = {
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.xls':  'application/vnd.ms-excel',
  '.pdf':  'application/pdf',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
};

const ALLOWED_EXTENSIONS = Object.keys(EXT_TO_MIME).map(ext => ext.slice(1));
// ['xlsx', 'xls', 'pdf', 'png', 'jpg', 'jpeg']

const ALLOWED_MIME = new Set(Object.values(EXT_TO_MIME));
// 5 unique entries (jpg/jpeg collapse to the same MIME).

function mimeOf(filePath) {
  const ext = require('node:path').extname(filePath).toLowerCase();
  return EXT_TO_MIME[ext] || '';
}

module.exports = { EXT_TO_MIME, ALLOWED_EXTENSIONS, ALLOWED_MIME, mimeOf };
