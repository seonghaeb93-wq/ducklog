// 새로 배포되면 오른쪽 위에 "업데이트"를 띄운다. 누르면 새 버전으로 바꾸고 새로고침한다.
// 누르기 전에는 바꾸지 않는다(필기 중 새로고침 방지).
import { Download, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { config } from '../../diary.config';
import { isNative } from '../store/standalone';

/** 켜 둔 채로도 새 버전을 알 수 있게 살피는 간격(ms) */
const EVERY = 10 * 60_000;

export const UpdateButton = () => (isNative ? <AppUpdater /> : <Updater />);

/** 안드로이드 앱은 스스로 바꾸지 못하므로, 새 앱(APK)이 올라와 있으면 받는 단추를 띄운다. */
function AppUpdater() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      fetch(`${config.site}version.json`, { cache: 'no-store' })
        .then((response) => response.json())
        .then((latest: { build?: number }) => setReady(Number(latest.build) > __BUILD__))
        // 오프라인이면 실패하는 것이 정상이다.
        .catch(() => {});
    };
    check();
    document.addEventListener('visibilitychange', check);
    const timer = window.setInterval(check, EVERY);
    return () => {
      document.removeEventListener('visibilitychange', check);
      clearInterval(timer);
    };
  }, []);

  if (!ready) return null;
  return (
    // 앱 밖의 주소라 휴대폰의 브라우저가 열려 내려받는다.
    <button className="update" onClick={() => (location.href = `${config.site}DUCKLOG.apk`)}>
      <Download size={16} aria-hidden />
      새 버전 받기
    </button>
  );
}

function Updater() {
  const [ready, setReady] = useState(false);
  const apply = useRef<(() => void) | null>(null);

  useEffect(() => {
    let registration: ServiceWorkerRegistration | undefined;
    const update = registerSW({
      onNeedRefresh: () => setReady(true),
      onRegisteredSW: (_url, found) => {
        registration = found;
      },
    });
    apply.current = () => void update(true);
    // 오프라인이면 실패하는 것이 정상이다.
    const check = () => {
      if (document.visibilityState === 'visible') registration?.update().catch(() => {});
    };
    document.addEventListener('visibilitychange', check);
    const timer = window.setInterval(check, EVERY);
    return () => {
      document.removeEventListener('visibilitychange', check);
      clearInterval(timer);
    };
  }, []);

  if (!ready) return null;
  return (
    <button className="update" onClick={() => apply.current?.()}>
      <RefreshCw size={16} aria-hidden />
      업데이트
    </button>
  );
}
