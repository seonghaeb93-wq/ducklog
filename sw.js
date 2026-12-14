// 옛 앱의 일꾼(service worker)을 대신해, 저장해 둔 옛 화면을 지우고 물러난다.
// 일기(IndexedDB)는 건드리지 않는다. 같은 도메인의 다른 사이트 저장본도 두고, ducklog 것만 지운다.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      const old = names.filter((name) => name.includes('/ducklog/'));
      await Promise.all(old.map((name) => caches.delete(name)));
      await self.registration.unregister();
      // 옛 화면이 열려 있으면 안내 화면으로 새로 연다. 지울 것이 없었으면(이미 안내 화면) 그대로 둔다.
      if (old.length) for (const client of await self.clients.matchAll({ type: 'window' })) client.navigate(client.url);
    })(),
  );
});
