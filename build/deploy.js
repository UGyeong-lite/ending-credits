// 한 번에 배포: GitHub Pages(gh-pages 브랜치) + Google Apps Script(같은 주소로 재배포)
// 사용: npm run deploy            (둘 다)
//       npm run deploy -- --web   (GitHub Pages만)
//       npm run deploy -- --gas   (Apps Script만)
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'web-dist');
const DEPLOYMENT_ID = 'AKfycbxTbhPzXlIkYedjzHeXHdX8jM5vCx2QC5YaDprVpLrO2AQpD2sr7kt9i2zeOY4CBoz3';
const args = process.argv.slice(2);
const doWeb = !args.includes('--gas');
const doGas = !args.includes('--web');
const run = (cmd, cwd = ROOT) => { console.log('$ ' + cmd); return execSync(cmd, { cwd, stdio: 'inherit' }); };
const out = (cmd, cwd = ROOT) => execSync(cmd, { cwd }).toString().trim();

if (doGas) {
  console.log('\n▶ Google Apps Script 배포');
  run('clasp push --force');
  run(`clasp deploy -i ${DEPLOYMENT_ID} --description "${new Date().toISOString().slice(0, 16)} 배포"`);
}

if (doWeb) {
  console.log('\n▶ GitHub Pages 배포 (gh-pages 브랜치)');
  const remote = out('git remote get-url origin');
  const rev = out('git rev-parse --short HEAD');
  run('node build/build-web.js web-dist');
  fs.rmSync(path.join(OUT, '.git'), { recursive: true, force: true });
  run('git init -q -b gh-pages', OUT);
  run('git add -A', OUT);
  run(`git -c user.name="deploy" -c user.email="deploy@users.noreply.github.com" commit -q -m "Pages 배포 (${rev})"`, OUT);
  run(`git push -q -f ${remote} gh-pages`, OUT);
  fs.rmSync(path.join(OUT, '.git'), { recursive: true, force: true });
}
console.log('\n✅ 배포 완료');
