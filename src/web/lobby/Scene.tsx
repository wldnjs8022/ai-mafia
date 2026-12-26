import { Backdrop } from '../parts/Backdrop.tsx';
import { watchDepth } from '../parts/depth.ts';
import { Snowfall } from '../parts/Snowfall.tsx';

/** 눈 내리는 밤의 산장. 창과 등의 불빛이 그림에서 벗어나지 않게 배경과 한 판에 붙여 둔다 */
export function Scene() {
  const small = matchMedia('(max-width: 899px)').matches;
  return (
    <div ref={watchDepth} className="lodge" aria-hidden="true">
      <div className="lodge-set deep">
        <Backdrop wide="bg/title" tall="bg/title-tall" />
        <span className="lodge-night" />
        <span className="lodge-halo" />
        <span className="lodge-glow porch" />
        <span className="lodge-glow upstairs" />
        <span className="lodge-dark" />
        <span className="lodge-cloud" />
      </div>
      <span className="lodge-cloud west deep" />
      {!small && <Snowfall className="lodge-snow far" flakes={900} size={0.45} />}
      <Snowfall className="lodge-snow" flakes={small ? 190 : 380} size={small ? 1.05 : 1.5} />
      <span className="lodge-tree deep" />
    </div>
  );
}
