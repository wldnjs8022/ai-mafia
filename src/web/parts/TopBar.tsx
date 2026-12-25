import type { Snapshot } from '../session.ts';
import { headcount } from './headcount.ts';

interface TopBarProps {
  snap: Snapshot;
  onSeeAll: (on: boolean) => void;
  onPause: (on: boolean) => void;
  onNotebook: () => void;
  onMenu: () => void;
}

const STICKS = 14;

/** 투표까지 남은 말을 성냥개비로 센다. 타 버린 것은 이미 오간 말이다 */
function Sticks({ left, limit }: { left: number; limit: number }) {
  // 성한 개비의 수가 곧 남은 말의 수다. 더 많이 남은 날에는 열네 개비가 다 성하다가 그때부터 탄다
  const count = Math.min(limit, STICKS);
  const burnt = count - Math.min(left, count);
  return (
    <span className="sticks">
      <span>{left > 0 ? `투표까지 ${left}마디` : '다음은 투표예요'}</span>
      <svg width={count * 8 + 4} height="22" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <g key={i} transform={`translate(${4 + i * 8} 2) rotate(${(i % 3) * 3 - 3})`}>
            <rect width="3" height="18" fill={i < burnt ? '#2B371D' : '#FBFAF5'} />
            <circle cx="1.5" cy="2" r="2.8" fill={i < burnt ? '#17120F' : '#FF5A4A'} />
          </g>
        ))}
      </svg>
    </span>
  );
}

export function TopBar({ snap, onSeeAll, onPause, onNotebook, onMenu }: TopBarProps) {
  const { view, scene } = snap;
  const { alive, mafia } = headcount(view);
  return (
    <header className="top">
      <div className="top-facts">
        <h1>
          {view.day}일째 {scene === 'day' ? '낮' : '밤'}
        </h1>
        {snap.talkLeft !== null && <Sticks left={snap.talkLeft} limit={view.talk.limit} />}
        <span>
          <span className="top-left">남은 </span>
          {alive}명 중 마피아 {mafia}명
        </span>
        {snap.scripted && (
          <span className="top-tag">
            연습<span className="top-mode"> 모드</span>
          </span>
        )}
      </div>
      <div className="top-tools">
        {snap.canSeeAll && (
          <button
            type="button"
            className="switch"
            role="switch"
            aria-checked={snap.seeAll}
            onClick={() => onSeeAll(!snap.seeAll)}
          >
            속마음 보기
            <i />
          </button>
        )}
        <button type="button" className={`top-tool ${snap.paused ? 'on' : ''}`} onClick={() => onPause(!snap.paused)}>
          {snap.paused ? '계속하기' : '잠깐 멈춤'}
        </button>
        <button type="button" className="top-tool" onClick={onNotebook}>
          수첩
        </button>
        <button type="button" className="top-tool" onClick={onMenu}>
          메뉴
        </button>
      </div>
    </header>
  );
}
