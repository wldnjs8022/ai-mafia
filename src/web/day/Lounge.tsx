import { Pic } from '../parts/Pic.tsx';
import { Snowfall } from '../parts/Snowfall.tsx';

/** 산장 거실. 창밖에는 눈이 내리고 벽난로와 전구가 일렁인다. 화면 크기가 달라져도 그림과 빛이 어긋나지 않게 한 판에 붙여 둔다 */
export function Lounge() {
  return (
    <div className="lounge" aria-hidden="true">
      <div className="lounge-set deep">
        <Pic name="bg/lounge" />
        <Snowfall className="lounge-window" flakes={46} />
        <span className="glow tree" />
        <span className="glow fire" />
        <span className="glow lantern" />
      </div>
      <span className="gloom" />
    </div>
  );
}
