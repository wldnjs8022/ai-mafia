// 종이 무대의 깊이. 마우스를 움직이면 앞에 선 종이일수록 더 많이 밀려서, 겹겹이 세운 상자를 들여다보는 것 같다.
// 얼마나 밀릴지는 저마다의 --deep이 정하고(base.css의 .deep) 여기서는 마우스가 어디 있는지만 적는다.

/** 한 번 그릴 때마다 남은 거리의 이만큼씩 따라간다 */
const PULL = 0.1;

/** 종이를 겹겹이 세운 상자의 ref에 그대로 건다. 그 안에 있는 .deep만 밀린다 */
export function watchDepth(box: HTMLElement | null): (() => void) | undefined {
  if (!box) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const aim = { x: 0, y: 0 };
  const now = { x: 0, y: 0 };
  let frame = 0;

  const follow = () => {
    now.x += (aim.x - now.x) * PULL;
    now.y += (aim.y - now.y) * PULL;
    const there = Math.abs(aim.x - now.x) + Math.abs(aim.y - now.y) < 0.004;
    box.style.setProperty('--look-x', now.x.toFixed(3));
    box.style.setProperty('--look-y', now.y.toFixed(3));
    frame = there ? 0 : requestAnimationFrame(follow);
  };
  const onMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || still.matches) return;
    // 오른쪽을 보면 앞의 것이 왼쪽으로 비켜난다
    aim.x = 1 - (2 * event.clientX) / innerWidth;
    aim.y = 1 - (2 * event.clientY) / innerHeight;
    frame ||= requestAnimationFrame(follow);
  };

  addEventListener('pointermove', onMove, { passive: true });
  return () => {
    removeEventListener('pointermove', onMove);
    cancelAnimationFrame(frame);
  };
}
