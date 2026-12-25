import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { Mishap } from './parts/Mishap.tsx';
import './styles/base.css';

// 글꼴을 다 받았으면 입힌다. index.html에 처리기를 적어 두면 그것을 막는 페이지에서는 글꼴이 나오지 않는다
const fonts = document.querySelector<HTMLLinkElement>('link[media="print"]');
const wear = () => fonts?.setAttribute('media', 'all');
if (fonts?.sheet) wear();
else fonts?.addEventListener('load', wear, { once: true });

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <Mishap>
      <App />
    </Mishap>,
  );
}
