// 안드로이드 앱(APK)을 만든다. 사용법: npm run apk   (결과: android/app/build/outputs/apk/release/app-release.apk)
// 자바(JDK 21)와 안드로이드 SDK 위치는 JAVA_HOME, ANDROID_HOME 환경변수로 알려 준다.
// 없으면 C:\Users\<이름>\dev-tools 아래 기본 위치를 찾는다.
import { execSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const APK = 'android/app/build/outputs/apk/release/app-release.apk';

const tools = join(homedir(), 'dev-tools');
const jdk = process.env.JAVA_HOME ?? (existsSync(join(tools, 'jdk21')) ? join(tools, 'jdk21', readdirSync(join(tools, 'jdk21'))[0]) : '');
const sdk = process.env.ANDROID_HOME ?? join(tools, 'android-sdk');
/** APK를 만들 도구가 이 컴퓨터에 있는지 */
export const canBuildApk = !!jdk && existsSync(join(jdk, 'bin')) && existsSync(sdk);

/** 몇 번째 판인지. 웹 빌드(vite.config.ts)와 같은 수 */
export const buildNumber = () => Number(execSync('git rev-list --count HEAD', { encoding: 'utf8' }).trim());

export function buildApk() {
  if (!canBuildApk) throw new Error('JDK 21이나 안드로이드 SDK를 찾지 못했습니다. JAVA_HOME, ANDROID_HOME을 알려 주세요.');
  // 윈도에서는 변수 이름의 대소문자가 섞여 들어올 수 있어, 있는 이름 그대로 고친다.
  const pathKey = Object.keys(process.env).find((key) => key.toLowerCase() === 'path') ?? 'PATH';
  const env = { ...process.env, JAVA_HOME: jdk, ANDROID_HOME: sdk, ANDROID_SDK_ROOT: sdk, [pathKey]: `${join(jdk, 'bin')}${delimiter}${process.env[pathKey] ?? ''}` };
  const run = (command, cwd) => execSync(command, { stdio: 'inherit', env, cwd });

  run('npm run build');
  run('npx cap sync android');
  run(`${process.platform === 'win32' ? '.\\gradlew.bat' : './gradlew'} assembleRelease -PbuildNumber=${buildNumber()}`, 'android');
  console.log(`\n완성: ${APK}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) buildApk();
