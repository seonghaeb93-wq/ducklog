// 테스트와 빌드를 한 뒤 결과(dist)를 gh-pages 브랜치에 올린다. 사용법: npm run deploy
// 안드로이드 도구가 있으면 앱(DUCKLOG.apk)도 새로 만들어 함께 올린다. 커밋한 뒤에 실행해야 버전 번호가 맞는다.
import { execFileSync, execSync } from 'node:child_process';
import { copyFileSync, rmSync, writeFileSync } from 'node:fs';
import { APK, buildApk, buildNumber, canBuildApk } from './apk.mjs';

const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();

execSync('npm test', { stdio: 'inherit' });
if (canBuildApk) {
  buildApk();
  // 앱에 담은 것과 같은 빌드를 사이트로 쓰고, 그 옆에 APK와 버전 번호를 둔다.
  copyFileSync(APK, 'dist/DUCKLOG.apk');
  writeFileSync('dist/version.json', JSON.stringify({ build: buildNumber() }));
} else {
  console.warn('안드로이드 도구가 없어 앱(APK) 없이 사이트만 올립니다.');
  execSync('npm run build', { stdio: 'inherit' });
}

const remote = git(['remote', 'get-url', 'origin']);
const name = git(['config', 'user.name']);
const email = git(['config', 'user.email']);

// Jekyll 처리를 끈다.
writeFileSync('dist/.nojekyll', '');
git(['init', '-q', '-b', 'gh-pages'], 'dist');
git(['config', 'user.name', name], 'dist');
git(['config', 'user.email', email], 'dist');
git(['config', 'core.autocrlf', 'false'], 'dist');
git(['add', '-A'], 'dist');
git(['commit', '-q', '-m', 'deploy'], 'dist');
// gh-pages에는 빌드 결과만 있으므로 매번 덮어쓴다.
git(['push', '-f', remote, 'gh-pages'], 'dist');
rmSync('dist/.git', { recursive: true, force: true });
console.log('올렸습니다. 사이트에 반영되기까지 1~2분 걸립니다.');
