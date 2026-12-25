import { Component, type ReactNode } from 'react';
import { clearGame } from '../storage.ts';

/** 화면을 그리다 탈이 나면 빈 화면 대신 돌아갈 길을 보여 준다. 하던 판은 이미 저장돼 있다 */
export class Mishap extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="mishap">
        <h1>화면이 멈췄어요</h1>
        <p>하던 판은 저장돼 있어요. 다시 열면 이어서 할 수 있어요. 또 멈추면 그 판은 버리고 새로 시작해 주세요.</p>
        <div>
          <button type="button" className="btn yellow" onClick={() => window.location.reload()}>
            다시 열기
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              clearGame();
              window.location.reload();
            }}
          >
            하던 판 버리고 열기
          </button>
        </div>
      </main>
    );
  }
}
