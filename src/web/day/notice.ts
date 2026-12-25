// 내가 할 일이 없는 동안 내 자리에 적는 안내.

import type { PlayerId } from '../../core/types.ts';
import type { Snapshot } from '../session.ts';
import { sceneFrom } from './scene.ts';

export interface Notice {
  heading: string;
  text: string;
}

const RECORDED = '누가 어떤 표를 냈는지는 기록과 수첩에 남습니다.';

/** 지난 말을 다시 보는 중이어도 지금 벌어지는 일을 말한다. 표를 다 열기 전에는 결과를 비치지 않는다 */
export function noticeFor(snap: Snapshot, meId: PlayerId): Notice {
  const scene = sceneFrom(snap, null);
  if (scene.kind === 'choosing') return { heading: '표를 냈어요', text: '남은 사람이 다 고르면 한 장씩 엽니다.' };
  if (snap.counting) return { heading: '표를 여는 중이에요', text: RECORDED };

  const event = scene.kind === 'event' ? scene.event : null;
  if (event?.type === 'nominated' && event.nomineeId === meId) {
    return { heading: '내가 지목됐어요', text: '곧 마지막으로 변론할 차례가 옵니다.' };
  }
  if (event?.type === 'nominated' || event?.type === 'judged') return { heading: '개표가 끝났어요', text: RECORDED };
  if (event?.type === 'died' && event.cause === 'executed') {
    return { heading: '처형이 끝났어요', text: '드러난 역할과 비밀은 기록과 수첩에 남습니다.' };
  }
  if (snap.view.nomineeId === meId) {
    return { heading: '내 처형을 정하는 중이에요', text: '찬성이 더 많으면 처형됩니다. 같으면 살아남아요.' };
  }
  if (snap.phase === 'defense') {
    return { heading: '마지막 변론이에요', text: '지금은 끼어들 수 없습니다. 듣고 나서 처형할지 정해요.' };
  }
  if (snap.phase === 'verdict') return { heading: '마음을 정했어요', text: '남은 사람이 다 정하면 표를 엽니다.' };
  // 게임이 끝나는 아침에도 여기로 온다. 다시 말할 수 있다고 하면 거짓말이 된다
  return { heading: '지금은 듣는 때예요', text: '종이를 누르면 다음으로 넘어갑니다.' };
}
