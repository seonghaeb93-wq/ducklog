import { execSync } from 'node:child_process';
import { defineConfig, type Plugin } from 'vite';
import { config } from './diary.config.ts';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/** 몇 번째 판인지(커밋 수). 안드로이드 앱이 새 버전을 알아보는 데 쓴다 */
const BUILD = (() => {
  try {
    return Number(execSync('git rev-list --count HEAD', { encoding: 'utf8' }).trim());
  } catch {
    return 0;
  }
})();

/**
 * 배포본에만 넣는 보안 정책: 이 사이트의 파일만 실행하고 어디로도 보내지 않는다.
 * (앱은 새 버전이 있는지 보려고 배포한 사이트에서 번호를 읽기만 한다.)
 * (개발 서버는 인라인 스크립트와 웹소켓을 쓰므로 넣지 않는다.)
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  `connect-src 'self' ${new URL(config.site).origin}`,
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const securityPolicy = (): Plugin => ({
  name: 'security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
    { tag: 'meta', attrs: { name: 'referrer', content: 'no-referrer' }, injectTo: 'head-prepend' },
  ],
});

export default defineConfig({
  // 상대 경로: 깃허브 Pages의 어떤 저장소 이름에서도 동작한다.
  base: './',
  define: { __BUILD__: BUILD },
  plugins: [
    react(),
    securityPolicy(),
    // 홈 화면 설치와 오프라인 사용. 새 버전은 오른쪽 위 '업데이트'를 누르면 적용된다(필기 중 새로고침 방지).
    VitePWA({
      registerType: 'prompt',
      // 그림 스티커도 인터넷 없이 보이게 함께 저장한다.
      // 앱 파일 주소를 눌렀을 때 화면 대신 파일이 내려와야 한다.
      workbox: { globPatterns: ['**/*.{js,css,html,png,webp}'], navigateFallbackDenylist: [/\.apk$/, /version\.json$/] },
      manifest: {
        name: 'DUCKLOG',
        short_name: 'DUCKLOG',
        lang: 'ko',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'landscape',
        background_color: '#eceae6',
        theme_color: '#eceae6',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
