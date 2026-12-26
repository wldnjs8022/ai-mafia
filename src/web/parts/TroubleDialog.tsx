import type { TroubleChoice } from '../../core/runner.ts';
import type { LlmTrouble } from '../../llm/llm.ts';
import type { Trouble } from '../session.ts';
import { Dialog } from './Dialog.tsx';
import { Photo } from './Photo.tsx';
import './trouble.css';

const TITLES: Record<LlmTrouble, string> = {
  not_ready: '지금은 AI를 쓸 수 없어요',
  limited: '지금은 Claude에게 더 물을 수 없어요',
  unreachable: 'AI의 답을 받지 못했어요',
  refused: 'AI가 답하지 않았어요',
  bad_reply: 'AI의 답을 알아듣지 못했어요',
  cancelled: 'AI가 답을 멈췄어요',
};

interface TroubleDialogProps {
  trouble: Trouble;
  onChoose: (choice: TroubleChoice) => void;
  onLeave: () => void;
}

/** 무엇이 문제인지는 위에, 고를 수 있는 길 셋은 아래에 */
export function TroubleDialog({ trouble, onChoose, onLeave }: TroubleDialogProps) {
  return (
    <Dialog title={TITLES[trouble.code]} sign="잠깐 멈췄어요">
      <div className="trouble-sheet">
        <Photo className="trouble-pic" name="event/trouble" />
        <div className="trouble-what">
          <h2>{TITLES[trouble.code]}</h2>
          <p>{trouble.message}</p>
          <p className="dialog-note">판은 그대로 멈춰 있어요. 어떻게 할까요?</p>
        </div>
        <ul className="trouble-ways">
          <li>
            <button type="button" className="btn red" aria-describedby="way-retry" onClick={() => onChoose('retry')}>
              다시 시도하기
            </button>
            <p id="way-retry">멈춘 자리에서 AI에게 다시 물어봐요.</p>
          </li>
          <li>
            <button type="button" className="btn" aria-describedby="way-script" onClick={() => onChoose('script')}>
              대본으로 이어 가기
            </button>
            <p id="way-script">남은 이야기는 AI 대신 미리 써 둔 대사로 진행돼요.</p>
          </li>
          <li>
            <button type="button" className="btn" aria-describedby="way-leave" onClick={onLeave}>
              나갔다가 나중에 잇기
            </button>
            <p id="way-leave">이 판은 남아 있어요. 처음 화면에서 이어 할 수 있어요.</p>
          </li>
        </ul>
      </div>
    </Dialog>
  );
}
