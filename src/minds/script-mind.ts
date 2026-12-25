// AI 없이 규칙으로 움직이는 머리. 연습 모드의 등장인물이고, AI가 답을 못 한 차례도 대신한다.
//
// 듣고(hear) 적어 두고(notes) 의심하고(suspect) 말하거나(talk) 움직인다(act).
// view에 있는 것만 보고, 같은 view에는 언제나 같은 답을 한다.

import { teamOf } from '../core/rules.ts';
import type { Answer, GameView, Inner, Request, Utterance } from '../core/types.ts';
import type { Mind } from './mind.ts';
import { check, judge, kill, nominate, protect } from './script/act.ts';
import { takeNotes, type Notes } from './script/notes.ts';
import { dangers, readRoom, toLevels } from './script/suspect.ts';
import { plead, talk } from './script/talk.ts';
import { firesideLine, type Spoken } from './script/voice.ts';

function innerOf(notes: Notes, aside: string, lie: string | null = null): Inner {
  const levels = toLevels(notes.role === 'mafia' ? dangers(notes) : readRoom(notes, true));
  return { aside, lie, suspicion: levels };
}

function decide(request: Request, view: GameView): Answer {
  const notes = takeNotes(request, view);
  const { playerId } = request;
  switch (request.kind) {
    case 'speak':
      return utter(notes, 'speak', talk(notes, request.cue));
    case 'defend':
      return utter(notes, 'defend', plead(notes));
    case 'nominate': {
      const { choice, line, aside } = nominate(notes, request.options);
      return { kind: 'nominate', playerId, targetId: choice, line, inner: innerOf(notes, aside) };
    }
    case 'judge': {
      const { choice, line, aside } = judge(notes, request.nomineeId);
      return { kind: 'judge', playerId, guilty: choice, line, inner: innerOf(notes, aside) };
    }
    case 'kill': {
      const { targetId, text, aside } = kill(notes, request.options);
      return { kind: 'kill', playerId, targetId, text, inner: innerOf(notes, aside) };
    }
    case 'check':
    case 'protect': {
      const { targetId, aside } = (request.kind === 'check' ? check : protect)(notes, request.options);
      return { kind: request.kind, playerId, targetId, inner: innerOf(notes, aside) };
    }
    case 'epilogue': {
      const won = view.winner === teamOf(notes.role);
      const side = notes.role === 'mafia' ? 'mafia' : 'town';
      const line = firesideLine(notes, `${won ? 'won' : 'lost'}_${side}`);
      const { text, gesture, emotion } = line ?? { text: '', gesture: '', emotion: 'calm' as const };
      return { kind: 'epilogue', playerId, utterance: { text, gesture, emotion, toId: null, confess: false } };
    }
  }
}

function utter(notes: Notes, kind: 'speak' | 'defend', spoken: Spoken | null): Answer {
  const playerId = notes.me.id;
  // 대본이 없는 사람이면 말을 고르지 못한 것으로 친다
  if (!spoken) {
    const utterance: Utterance = { text: '……', gesture: '', emotion: 'calm', toId: null, confess: false };
    return { kind, playerId, utterance, inner: innerOf(notes, '') };
  }
  const { plan, text, gesture, emotion, aside } = spoken;
  const confess = plan.move === 'flip' || plan.move === 'plead_flip';
  return {
    kind,
    playerId,
    utterance: { text, gesture, emotion, toId: plan.toId ?? null, confess },
    inner: innerOf(notes, aside, plan.lie ?? null),
  };
}

export function createScriptMind(): Mind {
  return { decide: async (request, view) => decide(request, view) };
}
