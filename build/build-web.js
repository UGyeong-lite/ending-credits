// GitHub Pages용 정적 화면 만들기
// src/의 Apps Script HTML을 그대로 쓰고, google.script.run 호출을 Apps Script JSON API(doPost) 호출로 바꿔 줍니다.
// 사용: node build/build-web.js [출력폴더=web-dist]   (환경변수 GAS_URL 로 API 주소 변경 가능)
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const OUT = path.resolve(ROOT, process.argv[2] || 'web-dist');
const conf = JSON.parse(fs.readFileSync(path.join(__dirname, 'web.config.json'), 'utf8'));
const GAS_URL = process.env.GAS_URL || conf.gasUrl;
if (!GAS_URL) throw new Error('web.config.json 에 gasUrl 이 없어요');

// Code.gs 에서 명장면 목록·제목 가져오기 (단일 출처)
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(SRC, 'Code.gs'), 'utf8'), ctx);
const SCENES = vm.runInContext('SCENES', ctx);
const TITLE = vm.runInContext('APP_TITLE', ctx);

const read = (name) => fs.readFileSync(path.join(SRC, name + '.html'), 'utf8');

const configExpr = (page) => `(function () {
  var q = new URLSearchParams(location.search);
  return {
    url: location.origin + location.pathname.replace(/[^/]*$/, ''),
    page: ${JSON.stringify(page)},
    classId: (q.get('class') || '').slice(0, 20),
    scenes: ${JSON.stringify(SCENES)},
    title: ${JSON.stringify(TITLE)}
  };
})()`;

// google.script.run 과 같은 모양의 호출을 fetch 로 처리
const SHIM = `<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<title>${TITLE}</title>
<script>
window.GAS_URL = ${JSON.stringify(GAS_URL)};
window.google = { script: { run: (function make(ok, fail) {
  return new Proxy({}, { get: function (_, fn) {
    if (fn === 'withSuccessHandler') return function (f) { return make(f, fail); };
    if (fn === 'withFailureHandler') return function (f) { return make(ok, f); };
    return function () {
      var args = Array.prototype.slice.call(arguments);
      fetch(window.GAS_URL, { method: 'POST', body: JSON.stringify({ fn: fn, args: args }) })
        .then(function (r) { return r.text(); })
        .then(function (t) {
          var d; try { d = JSON.parse(t); } catch (e) { throw new Error('서버 응답을 읽을 수 없어요. (구글 스크립트 권한 승인·배포 설정을 확인해 주세요)'); }
          if (d.error) throw new Error(d.error);
          ok && ok(d.result);
        })
        .catch(function (e) {
          var msg = e && e.message === 'Failed to fetch' ? '서버에 연결할 수 없어요. 인터넷 연결이나 구글 스크립트 배포 상태를 확인해 주세요.' : (e && e.message) || String(e);
          fail && fail(new Error(msg));
        });
    };
  } });
})() } };
</script>`;

// ?page=teacher / ?page=show 로 들어오면 해당 파일로 이동 (Apps Script 주소 규칙과 호환)
const ROUTER = `<script>(function () { var p = new URLSearchParams(location.search).get('page');
  if (p === 'teacher' || p === 'show') location.replace(p + '.html' + location.search); })();</script>`;

function build(page, file, extraHead = '') {
  let html = read(page);
  html = html.replace(/<\?!=\s*include\('(\w+)'\)\s*\?>/g, (_, n) => read(n));
  html = html.replace(/<\?!=\s*config\s*\?>/g, configExpr(page));
  if (/<\?/.test(html)) throw new Error(page + ': 처리되지 않은 템플릿 태그가 있어요');
  html = html.replace('<base target="_top">', '');
  html = html.replace('<head>', '<head>' + extraHead + SHIM);
  fs.writeFileSync(path.join(OUT, file), html);
  console.log('  ✓', file);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
build('Student', 'index.html', ROUTER);
build('Teacher', 'teacher.html');
build('Show', 'show.html');
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
console.log('완료 →', OUT, '\nAPI:', GAS_URL);
