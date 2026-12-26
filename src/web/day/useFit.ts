import { useLayoutEffect, useRef } from 'react';
import { whenFontsCome } from '../parts/ready.ts';

/** 글자를 이만큼까지 줄여 본다. 그래도 모자라면 판 안에서 굴려 본다 */
const LAST = 3;

/** 이름판이 대사판 위로 올라온 만큼 */
const SIGN = 24;

/** 판 안에 아직 안 보이는 글이 있는지 보고, 있으면 더 있다고 알린다 */
function tellMore(stage: HTMLElement, words: HTMLElement): void {
  const more = words.scrollHeight - words.clientHeight > 1;
  words.tabIndex = more ? 0 : -1;
  stage.toggleAttribute('data-more', more);
}

/**
 * 글이 다 들어갈 때까지 한 단계씩 글자를 줄이고 판의 높이를 정한다.
 * 높이는 세 가지뿐이다. 말마다 높이가 다르면 그 위에 선 인형들이 쉴 새 없이 들썩인다
 */
function squeeze(stage: HTMLElement, from: number): void {
  const line = stage.querySelector<HTMLElement>('.line');
  const words = stage.querySelector<HTMLElement>('.words');
  if (!line || !words) return;
  line.removeAttribute('style');
  const { minHeight, maxHeight } = getComputedStyle(line);
  // 작은 전화기에 자판까지 올라오면 무대가 판보다 낮다
  const high = Math.min(Number.parseFloat(maxHeight) || Infinity, stage.clientHeight - SIGN);
  const low = Math.min(Number.parseFloat(minHeight) || 0, high);
  Object.assign(line.style, { minHeight: `${low}px`, maxHeight: `${high}px` });
  for (let level = from; level <= LAST; level += 1) {
    stage.dataset.fit = String(level);
    if (words.scrollHeight - words.clientHeight <= 1) break;
  }
  const tall = line.offsetHeight;
  const step = [low, (low + high) / 2, high].find((height) => height >= tall - 1) ?? high;
  line.style.height = `${step}px`;
  // 전화기에서는 내 카드가 대사판의 오른쪽 어깨에 걸터앉는다. 판의 높이를 알아야 앉힐 수 있다
  stage.parentElement?.style.setProperty('--panel', `${step}px`);
  tellMore(stage, words);
}

/**
 * 장면(scene)이 바뀌면 처음부터 맞춘다. 같은 장면에서 글만(detail) 늘면 글자를 도로 키우지는 않는다.
 * 표를 한 장씩 여는 동안 글자가 커졌다 작아졌다 하면 어지럽다
 */
export function useFit(scene: string, detail: string) {
  const ref = useRef<HTMLElement>(null);
  const last = useRef('');
  useLayoutEffect(() => {
    const stage = ref.current;
    if (!stage) return;
    squeeze(stage, last.current === scene ? Number(stage.dataset.fit ?? 0) : 0);
    // 방금 연 표는 맨 아래에 있다. 줄여도 넘치면 거기부터 보여 준다
    if (scene.endsWith('-counting')) stage.querySelector('.words')?.scrollTo(0, 9999);
    last.current = scene;
  }, [scene, detail]);
  useLayoutEffect(() => {
    const stage = ref.current;
    if (!stage) return;
    let size = '';
    const watch = new ResizeObserver(() => {
      const next = `${stage.clientWidth}x${stage.clientHeight}`;
      if (next === size) return;
      size = next;
      squeeze(stage, 0);
    });
    watch.observe(stage);
    const forget = whenFontsCome(() => squeeze(stage, 0));
    return () => {
      watch.disconnect();
      forget();
    };
  }, []);
  return ref;
}
