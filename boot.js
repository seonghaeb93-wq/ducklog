// 앱이 뜨기 전에 다크 모드를 입혀, 새로고침할 때 밝게 번쩍이지 않게 한다.
try {
  if (JSON.parse(localStorage.getItem('diary.prefs')).dark) document.documentElement.classList.add('dark');
} catch {
  // 설정이 없으면 기본(화이트)
}
