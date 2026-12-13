import { createRoot } from 'react-dom/client';
import { App } from './App';
import { Rescue } from './components/Rescue';
import { assets } from './store/assets';
import './store/install';
import { store } from './store/surfaces';
import './styles/base.css';
import './styles/color.css';
import './styles/book.css';
import './styles/decor.css';
import './styles/binder.css';
import './styles/text.css';
import './styles/exchange.css';
import './styles/stand.css';
import './styles/phone.css';
import { TEXT_CSS } from './text/html';

document.head.appendChild(document.createElement('style')).textContent = TEXT_CSS;

// 저장해 둔 표지 사진과 필기를 읽기 전에 그리면, 기본 표지가 먼저 보였다가 바뀌어 깜빡인다.
const stored = Promise.all([
  assets.ready.then(() => Promise.allSettled(assets.list('cover').map((asset) => Object.assign(new Image(), { src: asset.data }).decode()))),
  store.loadAll(),
]);
// 읽기가 멈춰 있어도 화면은 뜨게 한다.
Promise.race([stored, new Promise((resolve) => setTimeout(resolve, 2000))]).finally(() => {
  createRoot(document.getElementById('root')!).render(
    <Rescue>
      <App />
    </Rescue>,
  );
});
