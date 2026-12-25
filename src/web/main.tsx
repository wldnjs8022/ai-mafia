// 화면마다의 CSS가 이것을 고쳐 쓰므로 맨 먼저 부른다
import './styles/base.css';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { coverReady } from './parts/cover.ts';
import { Mishap } from './parts/Mishap.tsx';
import { measureZoom } from './parts/zoom.ts';

// 제목과 산장이 온 뒤에 글꼴을 입힌다. 그때까지는 기본 글꼴로 읽힌다.
// index.html에 처리기를 적어 두면 그것을 막는 페이지에서는 글꼴이 나오지 않는다
const fonts = document.querySelector<HTMLLinkElement>('link[media="print"]');
const wear = () => fonts?.setAttribute('media', 'all');
void coverReady.then(() => {
  if (fonts?.sheet) wear();
  else fonts?.addEventListener('load', wear, { once: true });
});

measureZoom();

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <Mishap>
      <App />
    </Mishap>,
  );
}
