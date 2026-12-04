// 로컬 테스트용: 실제 Code.gs를 Google 서비스 목(mock)과 함께 실행하는 개발 서버
// 실행: node dev/server.js  →  http://localhost:3200/exec
const http = require('http');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const SRC = path.join(__dirname, '..', 'src');
const PORT = Number(process.env.PORT) || 3200;
const BASE = `http://localhost:${PORT}/exec`;

/* ---------- Google 서비스 목 ---------- */
class Range {
  constructor(sh, r, c, nr = 1, nc = 1) { Object.assign(this, { sh, r, c, nr, nc }); }
  getValues() {
    const out = [];
    for (let i = 0; i < this.nr; i++) {
      const row = this.sh.data[this.r - 1 + i] || [];
      out.push(Array.from({ length: this.nc }, (_, j) => (row[this.c - 1 + j] ?? '')));
    }
    return out;
  }
  setValues(v) {
    if (this.r + this.nr - 1 > this.sh.maxRows) throw new Error('범위가 시트를 벗어남');
    v.forEach((row, i) => {
      const t = (this.sh.data[this.r - 1 + i] ||= []);
      row.forEach((x, j) => { t[this.c - 1 + j] = x; });
    });
    for (let i = 0; i < this.sh.data.length; i++) this.sh.data[i] ||= [];
    return this;
  }
  setValue(x) { return this.setValues([[x]]); }
  setNumberFormat() { return this; }
}
class Sheet {
  constructor(name) { this.name = name; this.data = []; this.maxRows = 1000; }
  getName() { return this.name; }
  getLastRow() { return this.data.length; }
  getMaxRows() { return this.maxRows; }
  getMaxColumns() { return 26; }
  insertRowsAfter(_, n) { this.maxRows += n; }
  getRange(r, c, nr, nc) { if (r > this.maxRows) throw new Error('범위가 시트를 벗어남'); return new Range(this, r, c, nr, nc); }
  deleteRow(r) { this.data.splice(r - 1, 1); }
  setFrozenRows() {}
}
const sheets = {};
const ss = {
  getId: () => 'SS1', getUrl: () => 'mock://ss',
  getSheetByName: (n) => sheets[n] || null,
  insertSheet: (n) => (sheets[n] = new Sheet(n)),
};
const files = {};
const props = {};
const mock = {
  SpreadsheetApp: { getActiveSpreadsheet: () => null, create: () => ss, openById: () => ss },
  DriveApp: {
    createFolder: () => folder, getFolderById: () => folder,
    getFileById: (id) => { if (!files[id]) throw new Error('no file'); return files[id]; },
  },
  Utilities: {
    newBlob: (bytes, mime, name) => ({ bytes, mime, name, getBytes: () => bytes, getContentType: () => mime }),
    base64Decode: (s) => [...Buffer.from(s, 'base64')],
    base64Encode: (b) => Buffer.from(b.map((x) => x & 255)).toString('base64'),
    computeDigest: (_, s) => [...crypto.createHash('sha256').update(s, 'utf8').digest()].map((b) => (b > 127 ? b - 256 : b)),
    DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
    getUuid: () => crypto.randomUUID(),
  },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
  ScriptApp: { getService: () => ({ getUrl: () => BASE }) },
  Logger: { log: console.log },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ setMimeType() { return this; }, getContent: () => t }) },
  HtmlService: {
    XFrameOptionsMode: { ALLOWALL: 1 },
    createHtmlOutputFromFile: (name) => ({ getContent: () => readSrc(name) }),
    createTemplateFromFile: (name) => {
      const t = {
        evaluate() {
          const html = readSrc(name).replace(/<\?!=\s*([\s\S]*?)\s*\?>/g, (_, expr) => vm.runInContext(expr, Object.assign(ctx, { config: t.config })));
          const out = { html, setTitle: () => out, addMetaTag: () => out, setXFrameOptionsMode: () => out, getContent: () => html };
          return out;
        },
      };
      return t;
    },
  },
};
const folder = {
  getId: () => 'FOLDER1',
  createFile: (blob) => {
    const id = 'F' + crypto.randomUUID().slice(0, 8);
    files[id] = { getId: () => id, getBlob: () => blob, setTrashed: () => { delete files[id]; } };
    return files[id];
  },
};
function readSrc(name) {
  const p = path.join(SRC, name.endsWith('.html') ? name : name + '.html');
  return fs.readFileSync(p, 'utf8');
}

const ctx = vm.createContext({ ...mock, console });
vm.runInContext(fs.readFileSync(path.join(SRC, 'Code.gs'), 'utf8'), ctx, { filename: 'Code.gs' });

/* ---------- google.script.run 대체 ---------- */
const SHIM = `<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"><script>
window.google = { script: { run: (function make(ok, fail) {
  return new Proxy({}, { get(_, fn) {
    if (fn === 'withSuccessHandler') return (f) => make(f, fail);
    if (fn === 'withFailureHandler') return (f) => make(ok, f);
    return (...args) => fetch('/rpc', { method: 'POST', body: JSON.stringify({ fn, args }) })
      .then((r) => r.json()).then((d) => d.error ? (fail && fail(new Error(d.error))) : (ok && ok(d.result)));
  } });
})() } };
</script>`;

http.createServer((req, res) => {
  const url = new URL(req.url, BASE);
  if (url.pathname === '/rpc' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      // 실제 배포와 같은 경로(doPost)로 처리
      const out = ctx.doPost({ postData: { contents: body } }).getContent();
      res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      res.end(out);
    });
    return;
  }
  if (url.pathname === '/exec') {
    const e = { parameter: Object.fromEntries(url.searchParams) };
    const out = ctx.doGet(e);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(out.html.replace('<head>', '<head>' + SHIM));
    return;
  }
  if (url.pathname.startsWith('/web/')) { // build 결과물(GitHub Pages 화면) 미리보기
    const f = path.join(__dirname, '..', 'web-dist', url.pathname.slice(5) || 'index.html');
    if (fs.existsSync(f) && fs.statSync(f).isFile()) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(fs.readFileSync(f)); return; }
  }
  if (url.pathname === '/dump') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ sheets, props }, null, 1)); return; }
  res.writeHead(302, { Location: '/exec' }); res.end();
}).listen(PORT, () => console.log('dev server ' + BASE));
