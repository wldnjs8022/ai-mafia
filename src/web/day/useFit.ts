import { useLayoutEffect, useRef } from 'react';

/** 글자를 줄이고(1~2), 패를 좁히고(3), 그래도 모자라면 무대를 키운다(4) */
const LAST = 4;
/** 무대가 자라도 아래에 남겨 둘 높이 */
const KEEP_BELOW = 248;

/** 종이 안에 아직 안 보이는 글이 있는지 보고, 있으면 더 있다고 알린다 */
function tellMore(stage: HTMLElement, words: HTMLElement): boolean {
  const more = words.scrollHeight - words.clientHeight > 1;
  words.tabIndex = more ? 0 : -1;
  stage.toggleAttribute('data-more', more);
  return more;
}

/** 종이에 글이 다 들어갈 때까지 한 단계씩 좁힌다. 끝까지 안 되면 종이 안에서 굴려 본다 */
function squeeze(stage: HTMLElement, from: number): void {
  const words = stage.querySelector<HTMLElement>('.words');
  stage.style.setProperty('--grow', '0px');
  stage.dataset.fit = String(from);
  if (!words) return;
  const over = () => words.scrollHeight - words.clientHeight;
  for (let level = from + 1; level <= LAST && over() > 1; level += 1) stage.dataset.fit = String(level);
  if (over() > 1) {
    const room = (stage.parentElement?.clientHeight ?? 0) - stage.offsetHeight - KEEP_BELOW;
    stage.style.setProperty('--grow', `${Math.max(0, Math.min(over() + 2, room))}px`);
  }
  tellMore(stage, words);
}

/**
 * 장면(scene)이 바뀌면 처음부터 맞춘다. 같은 장면에서 글만(detail) 늘면 넓히지는 않는다.
 * 표를 한 장씩 여는 동안 종이가 커졌다 작아졌다 하면 어지럽다
 */
export function useFit(scene: string, detail: string) {
  const ref = useRef<HTMLElement>(null);
  const last = useRef('');
  useLayoutEffect(() => {
    const stage = ref.current;
    if (!stage) return;
    squeeze(stage, last.current === scene ? Math.min(3, Number(stage.dataset.fit ?? 0)) : 0);
    // 방금 연 표는 맨 아래에 있다. 좁혀도 넘치면 거기부터 보여 준다
    if (scene.endsWith('-counting')) stage.querySelector('.words')?.scrollTo(0, 9999);
    last.current = scene;
  }, [scene, detail]);
  useLayoutEffect(() => {
    const stage = ref.current;
    const room = stage?.parentElement;
    if (!stage || !room) return;
    let size = '';
    const watch = new ResizeObserver(() => {
      const next = `${room.clientWidth}x${room.clientHeight}`;
      if (next === size) return;
      size = next;
      squeeze(stage, 0);
    });
    watch.observe(room);
    // 전화기에서는 내 차례가 와서 내 자리가 자라면 종이가 줄어든다. 넘칠 때만 더 좁힌다
    const mine = room.querySelector('.my-room');
    const tighten = new ResizeObserver(() => {
      const words = stage.querySelector<HTMLElement>('.words');
      if (!words || !tellMore(stage, words)) return;
      squeeze(stage, Math.min(3, Number(stage.dataset.fit ?? 0)));
    });
    if (mine) tighten.observe(mine);
    // 글꼴이 늦게 오면 글의 길이가 달라진다
    void document.fonts?.ready.then(() => ref.current && squeeze(ref.current, 0));
    return () => {
      watch.disconnect();
      tighten.disconnect();
    };
  }, []);
  return ref;
}
