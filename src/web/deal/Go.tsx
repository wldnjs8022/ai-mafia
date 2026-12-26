import type { MouseEvent } from 'react';
import { glide, useMore } from '../parts/more.ts';
import { useSecondPress } from '../parts/second.ts';

interface GoProps {
  /** 단추에 적는 말 */
  label: string;
  /** 아래에 더 있다고 알리는 말. 카드가 뒤집히기 전에는 null */
  below: string | null;
  onDone: () => void;
}

/** 화면 아래에 붙어 있는 단추. 창이 작아 그 뒤로 넘어간 것이 있으면 선반이 깔리고 알림이 솟는다 */
export function Go({ label, below, onDone }: GoProps) {
  const { end, more } = useMore();
  // 앞 화면의 들어가기 단추가 바로 이 자리에 있었다. 두 번 누른 사람이 제 카드를 못 보고 지나가지 않게 한다
  const isSecond = useSecondPress(null, 700);
  return (
    <>
      <div className={`deal-go ${more ? 'more' : ''}`}>
        {more && below && <Below text={below} />}
        <button type="button" className="btn red" onClick={(event) => !isSecond(event) && onDone()}>
          <span className="sprigs">{label}</span>
        </button>
      </div>
      <span className="deal-end" ref={end} />
    </>
  );
}

/** 누르면 한 화면 내려간다. 글을 차례대로 읽어 주는 프로그램에는 필요 없는 말이다 */
function Below({ text }: { text: string }) {
  const goDown = ({ currentTarget }: MouseEvent<HTMLButtonElement>) => {
    // offsetHeight는 화면을 키우기(zoom) 전의 길이이고, 창의 높이와 scrollBy는 키운 뒤의 길이다
    const zoom = Number(getComputedStyle(document.documentElement).getPropertyValue('--zoom')) || 1;
    const shelf = currentTarget.offsetHeight + currentTarget.parentElement!.offsetHeight;
    // 선반에 걸려 반만 보이던 줄은 다음 화면에서 다시 보인다
    window.scrollBy({ top: window.innerHeight - (shelf + 40) * zoom, behavior: glide() });
  };
  return (
    <button type="button" className="deal-below" tabIndex={-1} aria-hidden="true" onClick={goDown}>
      <span className="label">{text}</span>
    </button>
  );
}
