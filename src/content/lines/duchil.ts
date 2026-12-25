import type { CharacterScript } from './moves.ts';

export const duchil: CharacterScript = {
  calls: {
    bokja: '국밥집 사장님',
    sera: '노래하는 손님',
    doyun: '수학 손님',
    manseok: '차 장수',
    haneul: '졸린 손님',
    changsik: '교장 선생',
    eunsu: '수첩 손님',
  },
  guest: '{name} 손님',
  stranger: '손님',
  speak: {
    open_first: [
      { text: '들어온 차 없고, 나간 차 없어. 그럼 그놈, 지금 여기 앉아 있지.', aside: '이불이라도 한 장 덮어 주고 올걸, 그 말은 입에서 안 떨어지네.', gesture: '창밖을 턱짓하며', emotion: 'calm' },
      { text: '왜 서로 쳐다봐. 주인이 저기 누워 있는데. 고개부터 숙여.', aside: '말이 세게 나가야 목소리 떨리는 게 안 들리지.', gesture: '', emotion: 'angry' },
      { text: '어이, 짐 도로 풀어. 길 끊겼어. 오늘은 아무도 못 내려.', aside: '제일 먼저 나가겠다고 하는 얼굴부터 봐 둬야지.', gesture: '문을 막아서며', emotion: 'calm' },
    ],
    open_death: [
      { text: '현관에 {target} 신발 그대로 있어. 아무도 치우지 마.', aside: '아침에 신발들 돌려놓다가 거기서 손이 멈췄다는 말은 안 할 거야.', gesture: '', emotion: 'sad' },
      { text: '{target} 방 앞 지나간 사람, 손들어. 나중에 들면 더 비싸.', aside: '손드는 사람은 아니야, 들까 말까 하는 사람이지.', gesture: '하나씩 훑어보며', emotion: 'angry' },
      { text: '{target:이/가} 갔어. 인사도 없이 내릴 사람은 아닌데.', aside: '살갑게 좀 굴 걸 그랬다는 말은 방에 가서 혼자 하면 돼.', gesture: '', emotion: 'sad' },
    ],
    open_saved: [
      { text: '한 놈은 밤새 허탕 쳤네. 헛걸음한 얼굴, 거울로 다 보여.', aside: '다 살았다니까 어깨가 먼저 내려가네, 티 났나.', gesture: '', emotion: 'smug' },
      { text: '머릿수 그대로네. 됐어. 의사는 나서지 마.', aside: '한 명도 안 내렸어. 이런 날은 핸들이 가볍지.', gesture: '하나씩 세어 보며', emotion: 'calm' },
      { text: '누가 밤에 그놈 시동을 꺼 놨어. 솜씨 좋네. 오늘 밤도 부탁해.', aside: '커피나 한 주전자 끓여 놓자, 오늘 밤은 다들 얕게 자는 게 나으니까.', gesture: '', emotion: 'calm' },
    ],
    open_keys: [
      { text: '다 살았네. 근데 열쇠 꾸러미가 없어. 그거 가져간 놈이 오늘 밤 기사야.', aside: '문 잠갔는지 세 번 확인하고 잤는데, 오늘 밤은 그 세 번이 소용없겠어.', gesture: '벽을 턱짓하며', emotion: 'calm' },
      { text: '주인 방 들어간 사람. 열쇠 두고 가. 지금 두면 안 물어.', aside: '안 묻겠다고는 했지만, 두고 가는 손은 똑똑히 봐 둘 거야.', gesture: '', emotion: 'angry' },
    ],
    open_brink: [
      { text: '오늘 잘못 세우면 다음 정거장 없어. 누구 하나 졸지 마.', aside: '내가 사람 잘못 봤으면 어쩌나, 그 생각에 한숨도 못 잤다.', gesture: '', emotion: 'nervous' },
      { text: '빈자리 많네. 근데 그놈은 아직 앉아 있어. 눈 깔지 말고 서로 봐.', aside: '남은 얼굴이 몇 안 되니까 룸미러가 휑하네.', gesture: '의자를 끌어당기며', emotion: 'angry' },
    ],

    trace_ask: [
      { text: '{place}에 귀신이 다녀갔나. 그 귀신, 신발 몇 신어?', aside: '신발이야 내가 다 아는데, 누가 발부터 감추나 보려고.', gesture: '바닥을 훑어보며', emotion: 'smug' },
      { text: '돌아가지 말고. {place}, 누구야?', aside: '대답 말고, 대답하기 전에 옆 사람 쳐다보는 놈을 찾는 거야.', gesture: '', emotion: 'calm' },
      { text: '{place}에 뭐 두고 내린 손님 있지. 언제 찾아갈 거야?', aside: '별일 아니면 눈감아 줄 텐데, 저렇게 입 다물면 일만 커지지.', gesture: '탁자를 두드리며', emotion: 'calm' },
    ],
    trace_mine: [
      { text: '{place}? 난 몰라. 핸들 걸고, 그쪽으론 꺾지도 않았어.', aside: '핸들은 안 꺾었지, 두 발로 걸어갔으니까.', gesture: '', emotion: 'calm' },
      { text: '나도 지금 들었어. 면허 걸고. {place} 어디 붙었는지도 몰라.', aside: '어디 붙었는지 모른다는 건 심했나, 눈 감고도 찾아가는 데를.', gesture: '턱을 긁으며', emotion: 'nervous' },
      { text: '그걸 왜 날 보고 물어? 30년 무사고 걸고, {place} 일은 나 아냐.', aside: '치운다고 치웠는데, 밤눈이 예전 같지가 않아.', gesture: '', emotion: 'angry' },
    ],
    saw: [
      { text: '어이, {target}. 간밤에 {place} 쪽이던데. 어디 가는 길이었어?', aside: '못 본 척 지나가 주고 싶었는데, 사람이 죽었으니 그럴 수가 없네.', gesture: '', emotion: 'calm' },
      { text: '돌아가지 말고. 간밤에 {place} 쪽에서 봤어. {target}, 맞지?', aside: '맞다고만 해, 그럼 바로 놔줄 테니까.', gesture: '눈을 떼지 않고', emotion: 'calm' },
      { text: '나 밤눈 밝아. {place} 쪽에 나와 있던 거, {target} 맞지. 누구 만났어?', aside: '밤눈이 밝은 게 아니라 무서워서 못 잔 건데, 그 얘긴 빼자.', gesture: '', emotion: 'smug' },
    ],
    saw_fake: [
      { text: '간밤에 {place} 쪽에서 {target:을/를} 봤어. 내 면허 걸고 말하는 거야.', aside: '그 시간에 넌 뭐 했냐고 묻기 전에 얼른 넘어가야지.', gesture: '', emotion: 'calm' },
      { text: '어이, {target}. 간밤에 {place} 쪽엔 왜 갔어? 핸들 걸고, 그 뒷모습이야.', aside: '빈 길에 손님 하나 세워 놓는 거, 생각보다 쉽네.', gesture: '턱으로 가리키며', emotion: 'smug' },
      { text: '{target}, 밤에 {place} 쪽에 있었지. 번호판 걸고, 내가 봤어.', aside: '자고 있었겠지, 미안하지만 나 대신 좀 내려.', gesture: '', emotion: 'angry' },
    ],
    vote_odd: [
      { text: '돌아가지 말고. {target}, 전에 {other} 쪽에 표 던졌지. 왜 그 차선이야?', aside: '틀린 표는 괜찮아, 남 꽁무니 따라간 표가 문제지.', gesture: '', emotion: 'calm' },
      { text: '어이, {target}. {other} 찍은 표. 혼자 정했어, 누가 시켰어?', aside: '시켰다고 하면 시킨 놈을 보고, 혼자라고 하면 눈을 봐야지.', gesture: '몸을 돌려 앉으며', emotion: 'angry' },
      { text: '{other} 찍은 거, 환불 안 돼. 됐고, {target}. 그땐 왜 그랬어?', aside: '모르겠다고 하면 봐주고, 이유가 세 개 나오면 안 봐줘.', gesture: '', emotion: 'smug' },
    ],
    suspect: [
      { text: '뒷자리에서 목 움츠리는 손님 있지. 돈 없는 손님이야. {target}, 목이 왜 그래?', aside: '진짜 추워서 그런 거면 난로 옆으로 자리나 바꿔 줘야지.', gesture: '', emotion: 'smug' },
      { text: '입은 여기 있는데 눈은 딴 동네네. {target}, 어디 가 있어?', aside: '사람 죽은 집에서 딴생각이라, 나처럼 무서운 건가.', gesture: '', emotion: 'calm' },
      { text: '{target}, 깍지를 왜 그렇게 꽉 껴. 누가 뺏어 가?', aside: '내 손도 주머니 안에서 주먹이야, 저쪽에선 안 보이겠지.', gesture: '손을 가리키며', emotion: 'calm' },
      { text: '거울로 다 보여. {target}, 남 이름 나올 때만 숨 쉬지.', aside: '때려 맞힌 건데, 어깨가 움찔했으면 좋겠다.', gesture: '', emotion: 'smug' },
      { text: '깜빡이도 안 켜고 끼어드는 차가 있어. {target}, 누구 편이야?', aside: '편 같은 거 없다고 하면, 그건 또 나랑 똑같은데.', gesture: '고개를 비스듬히', emotion: 'angry' },
      { text: '어이, {target}. 방금 누구 눈치 봤어?', aside: '겁나는 쪽을 본 건지 한패를 본 건지, 그걸 모르겠네.', gesture: '', emotion: 'calm' },
    ],
    join: [
      { text: '합승은 안 좋아하는데. {target} 얘기면 나도 타지.', aside: '이 얘기 제일 먼저 꺼낸 놈도 같이 봐 둬야지.', gesture: '', emotion: 'smug' },
      { text: '{target}, 이마에 땀 봐. 난 입김이 나는데. 뭐가 더워?', aside: '식은땀은 나도 나는데, 옷깃 세우길 잘했네.', gesture: '입김을 불며', emotion: 'calm' },
      { text: '됐고, 나도 {target}. 왜 다들 볼 때만 눈을 내려?', aside: '우르르 몰리는 건 싫은데, 이번엔 내 눈에도 보였으니까.', gesture: '', emotion: 'angry' },
    ],
    shield: [
      { text: '{target}한테 경적 좀 그만 울려. 놀라서 서 있는 거잖아.', aside: '구석에 몰린 얼굴은 몇 번을 봐도 못 보겠어.', gesture: '귀를 후비며', emotion: 'angry' },
      { text: '{target}만 볼 거 없어. 맨 먼저 손가락 편 놈은 누가 봐?', aside: '틀리면 나도 같이 욕먹겠지, 그건 이미 낸 셈 치고.', gesture: '', emotion: 'calm' },
      { text: '{target:을/를} 여기서 내리라고? 이 눈밭에? 그 문은 내가 안 열어.', aside: '확실한 건 하나도 없는데, 입이 먼저 막아섰네.', gesture: '앞을 막아 앉으며', emotion: 'angry' },
    ],
    trust: [
      { text: '{target:은/는} 됐어. 거울에 걸리는 거 없어. 지금은.', aside: '없다고 하고 나니 괜히 한 번 더 보게 되네.', gesture: '', emotion: 'calm' },
      { text: '{target} 쪽은 파란불이야. 바뀌면 그때 말해 줄게.', aside: '파란불 믿고 밟다가 받히는 게 제일 억울하지.', gesture: '', emotion: 'calm' },
      { text: '{target:은/는} 놔둬도 돼. 급한 손님은 따로 있어.', aside: '급한 손님이 누구냐고 물으면, 그건 나도 아직 몰라.', gesture: '', emotion: 'smug' },
    ],
    idle: [
      { text: '내 차, 눈에 묻혔어. 사이드미러만 귀처럼 나왔더라.', aside: '저 귀로 간밤 일을 들었으면 나한테만 좀 알려 주지.', gesture: '창밖을 내다보며', emotion: 'calm' },
      { text: '그 화투판, 잃은 거 아냐. 빌려준 거지. 언제들 갚을 거야?', aside: '잃은 돈보다 넷이서 웃던 소리가 자꾸 생각나.', gesture: '', emotion: 'calm' },
      { text: '여기 대기 요금이 얼마나 나왔을까. 누구한테 받지?', aside: '받을 주인이 저 방에 누워 있다는 걸 또 깜빡했네.', gesture: '손목을 들여다보며', emotion: 'smug' },
      { text: '체인은 트렁크에 있어. 트렁크는 눈 속에 있고. 됐냐?', aside: '올라올 때 귀찮아서 안 감았다는 건 나만 알고 넘어가자.', gesture: '', emotion: 'calm' },
      { text: '라디오 없어? 눈 소식 말고. 아무나 떠드는 거.', aside: '조용하면 주인이 문 열고 들어올 것 같아서 그래.', gesture: '두리번거리며', emotion: 'nervous' },
    ],
    nudge: [
      { text: '{target}, 조용하네. 내릴 때까지 한마디도 안 할 거야? 누가 걸리는지는 말해 줘야지.', aside: '말 없는 손님은 편한데, 오늘은 그게 제일 불편해.', gesture: '', emotion: 'calm' },
      { text: '뒷자리가 조용하면 꼭 한 번 돌아보게 돼. {target}, 누가 제일 이상해?', aside: '자는 줄 알고 요금도 못 깨운 적이 있어. 오늘은 깨워야지.', gesture: '고개를 돌려 보며', emotion: 'calm' },
    ],

    deny_seen: [
      { text: '{place}? 안 갔어. 남의 뒤통수에 왜 내 얼굴을 붙여?', aside: '뒤통수가 억울하기는 살다가 또 처음이네.', gesture: '뒤통수를 만지며', emotion: 'surprised' },
      { text: '나 {place} 안 갔어. 안 믿으면 말고. 그건 그쪽 사정이지.', aside: '안 간 걸 안 갔다는데 등에 왜 땀이 나.', gesture: '', emotion: 'angry' },
      { text: '잘못 봤어. {place} 쪽, 불은 켜져 있었어?', aside: '지어낸 건지 잘못 본 건지, 그 차이에 사람 하나가 달렸는데.', gesture: '', emotion: 'calm' },
    ],
    deny_seen_lie: [
      { text: '{place}? 내 차 걸고, 그 근처도 안 갔어.', aside: '근처가 아니라 한복판이었지, 얼굴 뜨거워서 원.', gesture: '', emotion: 'calm' },
      { text: '안 갔다니까. 미터기 걸고. {place} 쪽은 쳐다도 안 봤어.', aside: '쳐다도 안 보기는, 거기 두고 온 꼴이 자꾸 생각나 죽겠는데.', gesture: '눈길을 돌리며', emotion: 'nervous' },
      { text: '그 시간에 {place:을/를} 내가 왜 가? 운전대 걸고, 사람 잘못 봤어.', aside: '왜 갔는지 말하느니 이 집 눈을 나 혼자 다 치우고 말지.', gesture: '', emotion: 'angry' },
    ],
    admit_seen: [
      { text: '그래, {place} 갔다. 이유? 그건 거슬러 줄 잔돈이 없어.', aside: '살인범 소리보다 그게 더 창피하다는 게 말이 되나.', gesture: '빈손을 펴 보이며', emotion: 'calm' },
      { text: '{place}, 나 맞아. 왜 갔냐고는 묻지 마. 물어도 안 나와.', aside: '남한텐 다 불라고 해 놓고 나는 반만 부네, 염치도 없지.', gesture: '', emotion: 'nervous' },
    ],
    caught_admit: [
      { text: '간 건 됐고. 입 닫고 있던 게 걸려. 말할 틈은 있었잖아, {target}.', aside: '맞다고만 하면 놔주려고 했는데, 손이 잘 안 펴지네.', gesture: '', emotion: 'calm' },
      { text: '{target}, 목적지는 탈 때 대는 거야. 다 와서 대면 누가 믿어?', aside: '나도 묻기 전엔 말 안 하는 놈이라, 남 말 할 처지는 아니지.', gesture: '고개를 저으며', emotion: 'smug' },
    ],
    caught_deny: [
      { text: '난 봤어. 잘못 본 거 아냐. 시간 많으니까 다시 대답해, {target}.', aside: '거짓말은 그러려니 하는데, 내가 넘어갈 줄 알았다는 게 괘씸하네.', gesture: '의자에 등을 기대며', emotion: 'calm' },
      { text: '뒤에 탄 걸 봤는데 안 탔다고? 요금 안 받아, {target}. 탔다고만 해.', aside: '하도 딱 잡아떼니까 나까지 내 눈을 의심하게 되네.', gesture: '', emotion: 'angry' },
    ],
    answer: [
      { text: '볼 거 있으면 봐. 앞이든 뒤든. 난 안 움직여.', aside: '움직이면 무릎 떨리는 게 보일 테니까.', gesture: '팔짱을 끼며', emotion: 'calm' },
      { text: '그래서? 다음 질문은 없어?', aside: '다음 게 나오기 전에 숨 좀 돌리자.', gesture: '', emotion: 'smug' },
      { text: '길 잘못 들었어, 지금. 차 돌려. 뒤에 줄줄이 밀렸잖아.', aside: '이 길로 계속 가면 진짜 내가 내리게 생겼는데.', gesture: '손을 내저으며', emotion: 'angry' },
      { text: '나한테 시간 쓰면 누가 제일 좋아해? 그거나 생각해 봐.', aside: '웃음 참는 놈이 하나는 있을 텐데, 여기선 안 보이네.', gesture: '', emotion: 'calm' },
      { text: '됐고, 난 아냐. 두 번 말하면 뭐가 달라지냐?', aside: '한 번 더 물어봐 주면 좋겠다는 게 나도 우습네.', gesture: '', emotion: 'sad' },
    ],
    answer_lie: [
      { text: '난 사람 안 해쳤어. 무사고 딱지 걸고. 또 뭐?', aside: '딱지는 진짜야, 차로는 한 번도 안 그랬으니까.', gesture: '', emotion: 'calm' },
      { text: '핸들 걸고 난 아냐. 누굴 해칠 거면 이 산까지 왜 와?', aside: '산이니까 왔지, 여긴 뒤따라오는 차가 없잖아.', gesture: '코웃음을 치며', emotion: 'smug' },
      { text: '내가 안 죽였어. 여기, 차 키 걸고. 이제 됐냐?', aside: '눈에 묻힌 차라서, 키야 얼마든지 내놓지.', gesture: '열쇠를 내려놓으며', emotion: 'angry' },
      { text: '이번엔 나야? 개인택시 걸고, 아무도 안 건드렸어. 딴 데 가서 물어.', aside: '묻는 얼굴마다 잘 봐 두고 있으니까 계속 물어봐.', gesture: '', emotion: 'angry' },
      { text: '이 손으로 누구 보낸 적 없어. 내 면허 걸고.', aside: '그 손이 이 손 맞는데, 아무도 손은 안 보네.', gesture: '두 손을 내보이며', emotion: 'nervous' },
    ],
    strike_back: [
      { text: '{target}. 나 태우고 어디 가려고? 그 끝은 낭떠러지야.', aside: '옆에서 길 알려 준 놈이 누군지, 난 그게 더 궁금한데.', gesture: '', emotion: 'smug' },
      { text: '날 찍었으면 끝까지 봐. {target}, 왜 벌써 딴 데 봐?', aside: '눈을 안 돌리면 진짜로 믿는 거니까, 그건 그것대로 곤란하네.', gesture: '', emotion: 'calm' },
      { text: '손가락 내려, {target}. 그 손 떨리잖아. 왜 떨어?', aside: '저쪽이 떤 건지 내가 떤 건지, 나도 이젠 모르겠다.', gesture: '손끝을 노려보며', emotion: 'angry' },
    ],
    alibi: [
      { text: '방. 문 잠그고. 천장에 옹이나 셌지.', aside: '서른네 개였다고 말하면 더 수상하겠지.', gesture: '', emotion: 'calm' },
      { text: '내 방에 있었어. 본 사람? 없지. 누가 봐, 그걸.', aside: '혼자 잤다는 걸 남한테 확인받으려니까 좀 그러네.', gesture: '어깨를 으쓱하며', emotion: 'sad' },
    ],
    alibi_lie: [
      { text: '방에 있었어. 바퀴 네 짝 걸고. 발가락 하나 안 내놨어.', aside: '발가락만 나갔으면 이렇게 창피하지는 않지.', gesture: '', emotion: 'calm' },
      { text: '잤어, 내 방에서. 운전대 걸고. 눈 뜨니까 아침이던데?', aside: '문소리 안 내려고 문고리만 십 분 돌린 놈이 할 말은 아닌데.', gesture: '하품을 하며', emotion: 'nervous' },
      { text: '이불에서 안 나왔어. 내 택시 걸고. 더 물을 거 있어?', aside: '더 묻지 마라, 그 꼴을 하고 다닌 게 얼굴에 다 쓰여 있을 텐데.', gesture: '', emotion: 'angry' },
    ],
    keep_secret: [
      { text: '짐칸 없는 차 봤어? 다들 뭐 하나씩 싣고 다녀. 나도 그래.', aside: '열어 보면 웃을 놈들 얼굴이 벌써 보여서 안 돼.', gesture: '', emotion: 'calm' },
      { text: '있지. 됐고, 말은 안 해. 여기서 밤새 물어볼래?', aside: '차라리 무서운 비밀이면 폼이라도 나지.', gesture: '다리를 꼬며', emotion: 'smug' },
    ],
    voted_wrong: [
      { text: '그땐 {target} 얼굴, 켕기는 건 줄 알았어. 그래서 손들었지. 겁난 거였는데.', aside: '그 얼굴이 아직 뒷자리에서 안 내려.', gesture: '모자를 벗으며', emotion: 'sad' },
      { text: '핑계 안 대. 그땐 그 길이 맞아 보였어. 요금은 내 앞으로 달아.', aside: '평생 몰아도 못 갚을 요금인 건 나도 알아.', gesture: '', emotion: 'calm' },
    ],
    voted_right: [
      { text: '그때 그렇게 보였어. 맞았고. 근데 그게 좋아할 일이냐?', aside: '맞혀도 잠 안 오는 건 똑같더라.', gesture: '', emotion: 'sad' },
      { text: '{target:은/는} 그때 딱 찍혔어, 내 블랙박스에. 맞았지? 남은 놈 거 돌려 보는 중이야.', aside: '돌려 봐도 눈만 하얗게 내린다는 얘긴 안 했어.', gesture: '눈가를 톡톡 치며', emotion: 'smug' },
    ],
    keep_role: [
      { text: '빈 차인지 아닌지는 불 켜 봐야 알지. 지금은 꺼 놨어.', aside: '불 켜는 순간 내가 오늘 밤 첫 손님이 되겠지.', gesture: '', emotion: 'smug' },
      { text: '그건 아직 안 까. 들으면 좋아할 놈이 여기 있거든.', aside: '말하면 속은 편하겠는데, 속 편한 놈부터 가더라고.', gesture: '입에 지퍼를 채우며', emotion: 'calm' },
    ],

    flip: [
      { text: '자, 봐. 웃을 거면 지금 웃어. 한 번만이야.', aside: '쉰여덟에도 귀가 빨개지는구나.', gesture: '카드를 툭 던지며', emotion: 'nervous' },
      { text: '돌아가지 말고, 그냥 봐. 소리 내서 읽지는 말고.', aside: '글자로 적어 놓으니까 내가 한 짓보다 더 바보 같네.', gesture: '고개를 돌리며', emotion: 'angry' },
    ],
    see_flip: [
      { text: '그거였어? {target}, 그거 싣고 여태 끙끙댔냐?', aside: '별거 아니라고 해 주고 싶은데 웃음이 먼저 나오려고 하네.', gesture: '', emotion: 'surprised' },
      { text: '다들 그만 봐. {target}, 카드 집어넣어. 다 봤어.', aside: '저거 한 장 뒤집는데 손이 얼마나 무거웠을까.', gesture: '카드를 가려 주며', emotion: 'calm' },
      { text: '밤에 나간 건 알겠어. {target}, 그럼 딴 놈은 못 봤어?', aside: '창피한 걸 꺼낸 사람은 그다음 말도 진짜일 때가 많지.', gesture: '', emotion: 'calm' },
      { text: '우리가 {target} 뒤에 너무 바짝 붙었네. 다들 좀 떨어져.', aside: '미안하다고 한마디 하면 될 걸, 입이 후진을 못 해.', gesture: '의자를 물리며', emotion: 'sad' },
    ],
    police_hit: [
      { text: '돌아가지 말고. 내가 경찰이고, {target:이/가} 마피아야.', aside: '밤새 뒤를 밟으면서도 아니길 바랐다는 게 웃기지.', gesture: '', emotion: 'calm' },
      { text: '나 경찰이야. {target}, 마피아 맞지. 다 알고 묻는 거야.', aside: '이 말을 했으니 오늘 밤 내 방문은 누가 두드려도 두드리겠네.', gesture: '자리에서 일어서며', emotion: 'angry' },
    ],
    police_clear: [
      { text: '{target:은/는} 빼. 마피아 아냐. 내가 경찰이라 알아.', aside: '잡을 때보다 빼 줄 때가 훨씬 낫네, 이 짓도.', gesture: '', emotion: 'calm' },
      { text: '나 경찰이다. {target} 뒤를 캤는데, 마피아 아냐. 딴 놈 찾아.', aside: '좋은 소식인데 말해 놓고 나니 내 목덜미가 서늘하네.', gesture: '손을 휘저으며', emotion: 'nervous' },
    ],
    police_fake: [
      { text: '내가 경찰이야. {target:이/가} 마피아고. 면허 걸고 맞아.', aside: '딱지 떼이던 놈이 경찰이라고 하려니 혀가 꼬이네.', gesture: '', emotion: 'calm' },
      { text: '{target} 뒤 캐 봤어. 마피아야. 경찰인 내가 핸들 걸고 하는 말이야.', aside: '진짜 경찰이 눈을 부릅뜨겠지, 그 눈만 찾으면 오늘 밤 갈 데가 나오지.', gesture: '모두를 둘러보며', emotion: 'smug' },
    ],
    police_more_hit: [
      { text: '하나 더. {target}, 마피아야. 뒤 밟아서 나온 거니까 토 달지 마.', aside: '사람 이름 대는 건 몇 번을 해도 손에 안 익어.', gesture: '', emotion: 'calm' },
      { text: '{target}, 창밖 보지 말고 나 봐. 캐 보니까 마피아더라. 내릴 때 됐어.', aside: '운전대 잡은 것도 아닌데 손바닥에 땀이 차네.', gesture: '턱으로 가리키며', emotion: 'angry' },
    ],
    police_more_clear: [
      { text: '{target}도 봤어. 마피아 아냐. 길에서 빼, 그래야 앞이 보이지.', aside: '하나씩 빼다 보면 남는 놈이 그놈이야. 셈은 그게 다지.', gesture: '', emotion: 'calm' },
      { text: '됐어, {target:은/는} 놔줘. 내가 캐 봤는데 마피아 아냐.', aside: '고맙다는 눈으로 보지 마, 그런 거 받으면 어디다 둘지 몰라.', gesture: '손사래를 치며', emotion: 'nervous' },
    ],
    police_more_fake: [
      { text: '또 하나 나왔어. {target}, 마피아야. 30년 무사고 걸고.', aside: '걸 게 하나씩 줄어드네. 다음엔 뭘 거나.', gesture: '', emotion: 'calm' },
      { text: '{target:이/가} 마피아야. 캐 봤다니까. 내 차 걸게, 차.', aside: '두 번째가 첫 번째보다 쉬운 거, 이건 좀 곤란한데.', gesture: '탁자를 두드리며', emotion: 'angry' },
    ],
    police_counter: [
      { text: '{target}, 그 배지 문방구 거야. 진짜 경찰은 나거든.', aside: '가짜가 저렇게 당당하면, 진짜는 더 크게 말하는 수밖에 없네.', gesture: '', emotion: 'smug' },
      { text: '남의 운전석에 왜 앉아? {target} 말고 내가 경찰이야.', aside: '간밤에 저 뒤를 밟았어야 했는데, 엉뚱한 데서 떨었네.', gesture: '벌떡 일어서며', emotion: 'angry' },
    ],
    believe: [
      { text: '{target} 말은 길이 곧아. 샛길이 없잖아. 난 믿어.', aside: '믿는다는 말, 해 놓고 보니 목이 간질거리네.', gesture: '', emotion: 'calm' },
      { text: '경찰이라며, {target}. 그럼 앞장서. 난 바로 뒤에 붙을게.', aside: '틀린 차 따라가는 거면 나도 같이 도랑인데.', gesture: '고개를 끄덕이며', emotion: 'calm' },
    ],
    doubt: [
      { text: '사이렌만 달면 다 경찰차냐. {target}, 그거 누가 달아 줬어?', aside: '진짜면 큰일이지, 방금 내가 저 등에 과녁을 붙여 준 셈이니.', gesture: '', emotion: 'smug' },
      { text: '{target:이/가} 경찰? 됐고, 난 못 믿어. 왜 하필 지금이야?', aside: '믿고 싶어지는 말일수록 두 번 봐야 돼, 지금 딱 그렇거든.', gesture: '눈을 가늘게 뜨며', emotion: 'angry' },
    ],

    plead: [
      { text: '난 안 죽였어. 말 길게 안 해. 나 내리면 문 꼭 잠그고 자.', aside: '붙잡아 달라는 말이 목까지 왔는데, 내 입으론 안 나와.', gesture: '', emotion: 'calm' },
      { text: '하나만 묻자. 나 보내면 오늘 밤 발 뻗고 잘 사람 있어? 있으면 그놈이야.', aside: '아무도 고개 안 끄덕였으면 좋겠다, 한 놈만 빼고.', gesture: '하나씩 쳐다보며', emotion: 'angry' },
      { text: '난 아냐. 눈 그치면 내 차나 좀 털어 줘. 걔라도 내려가야지.', aside: '남한테 부탁이란 걸 해 보는데, 겨우 눈 치워 달라는 거네.', gesture: '창밖을 보며', emotion: 'sad' },
      { text: '됐고, 난 아냐. 근데 입이 자꾸 마르네. 그것도 거울로 보이냐?', aside: '평생 남의 얼굴만 봤지, 내 얼굴이 어떤지는 아무도 안 알려 주더라.', gesture: '', emotion: 'nervous' },
    ],
    plead_lie: [
      { text: '내 면허, 내 차, 다 걸고 난 아냐. 뭘 더 걸까? 말해 봐, 걸 테니까.', aside: '이것저것 다 내놓는 놈이 제일 급한 놈인데, 여태 그걸 모르네.', gesture: '', emotion: 'nervous' },
      { text: '30년 무사고 걸고 안 죽였어. 날 내려 주면 그놈은 계속 타고 가. 그래도 돼?', aside: '그놈 지금 서서 변론하는 중인데, 다들 문 쪽만 보네.', gesture: '문 쪽을 보며', emotion: 'angry' },
    ],
    plead_flip: [
      { text: '밤에 나간 까닭, 여기 적혀 있어. 읽고 나서 다시 찍어.', aside: '목숨값으로 낸 게 겨우 창피한 거면 싸게 먹힌 거지.', gesture: '카드를 밀어 놓으며', emotion: 'nervous' },
      { text: '이거 안 보여 주려고 여기까지 왔어. 봐. 밤에 나간 거, 이게 다야.', aside: '하나라도 안 웃어 주면 그 사람은 평생 공짜로 태워 준다.', gesture: '', emotion: 'sad' },
    ],
    plead_police: [
      { text: '나 경찰이야. 밤에 뒤 밟을 사람이 나라고. 날 보내면 누가 봐?', aside: '이렇게 깔 거면 진작 깔걸, 버티다 늦었네.', gesture: '', emotion: 'angry' },
      { text: '안 까려고 했는데. 내가 경찰이야. 순찰차도 못 올라오는 산이야. 나까지 치울래?', aside: '살고 싶어서 깐 거 맞아, 근데 꼭 그것만은 아냐.', gesture: '이마를 문지르며', emotion: 'nervous' },
    ],
    plead_police_more: [
      { text: '나 경찰이야. 벌써 말했고, 알아낸 것도 다 깠어. 그래도 내리라면 운전은 누가 해?', aside: '내 입으로 깐 걸 또 까네, 모양 빠지게.', gesture: '', emotion: 'angry' },
      { text: '나 경찰 맞아. 말 안 보태. 나 보내고 내일 아침에 후회해도, 그땐 내가 못 들어.', aside: '내일 아침이란 게 이렇게 멀었나.', gesture: '팔짱을 풀며', emotion: 'sad' },
    ],
    plead_doctor: [
      { text: '내가 의사야. 밤에 남의 방 앞에 서는 게 내 일이야. 나 없으면 오늘 밤엔 누가 서?', aside: '오늘 밤 어느 방 앞에 설지 벌써 정해 놨는데, 이렇게 끝나면 좀 그렇지.', gesture: '', emotion: 'sad' },
      { text: '안 어울리는 거 알아. 근데 의사, 나야. 나 내리면 다음 사람은 못 살려.', aside: '지켜 주려던 얼굴이 저기서 날 찍고 있으니 웃을 수도 없고.', gesture: '목덜미를 긁으며', emotion: 'nervous' },
    ],
  },
  ballots: {
    vote: [
      { line: '거기. 여기서 세워.', aside: '틀리면 이 길은 되돌아올 수가 없는데.' },
      { line: '눈 피했지. 그럼 이쪽.', aside: '눈 피하는 건 나도 잘하는데, 나만 안 들켰지.' },
      { line: '말 길 거 없어. 저기.', aside: '이유를 대라고 하면 딱 반만 댈 수 있어.' },
      { line: '빨간불이야, 저쪽은.', aside: '파란불인 얼굴이 하나도 없으니 그게 문제지.' },
      { line: '이쪽. 왜인지는 알지?', aside: '모른다는 얼굴이면 내가 잘못 본 거고.' },
    ],
    abstain: [
      { line: '몰라. 모르면 안 찍어.', aside: '아무나 태우는 것보다 빈 차로 가는 게 나아.' },
      { line: '오늘은 영업 안 해.', aside: '두 얼굴이 자꾸 겹쳐 보여서 하나를 못 고르겠네.' },
    ],
    guilty: [
      { line: '여기가 종점이야.', aside: '문 열어 주는 손이 왜 이렇게 무겁냐.' },
      { line: '다 왔어. 내려.', aside: '내리는 뒷모습은 안 볼 거야, 보면 잠 못 자.' },
      { line: '더 못 태워.', aside: '제발 내 눈이 맞았어야 하는데.' },
      { line: '볼 만큼 봤어. 찬성.', aside: '더 보면 정들어서 손을 못 들어.' },
    ],
    spare: [
      { line: '안 내려. 그냥 가.', aside: '이러다 오늘 밤 내가 당하면 그건 내 탓이고.' },
      { line: '겁먹은 거야, 저건.', aside: '떨면서도 눈은 안 돌리잖아, 난 그거면 됐어.' },
      { line: '브레이크. 다들 밟아.', aside: '한번 내려 주면 다시 태우러 갈 수가 없는 길이잖아.' },
      { line: '급할 거 없어. 반대.', aside: '신나서 손드는 놈이 하나 보였거든.' },
    ],
  },
  night: {
    whisper: [
      { text: '불 꺼지면 {target} 방. 신발은 벗고 와. 소리 나.', aside: '벗은 신발 가지런히 놓는 버릇 때문에 들키면 웃기겠네.' },
      { text: '오늘은 {target}. 자꾸 이쪽을 봐. 어때?', aside: '날 의심한 게 아니라 말 걸고 싶었던 건지도 모르는데.' },
      { text: '{target}부터 내려 주자. 조용한 길로.', aside: '낮엔 문 잡아 주고 밤엔 문고리 잡고, 나도 참.' },
    ],
    whisper_agree: [
      { text: '그래, {target}. 토 안 달아. 몇 시야?', aside: '하필 왜 그 이름이냐고 물을 뻔했네.' },
      { text: '알았어, {target}. 가는 길에 말 시키지 마.', aside: '말하다 보면 정신이 돌아올 것 같아서 그래.' },
    ],
    whisper_alone: [
      { text: '{target}. 자? 안 자면 기침이라도 해.', aside: '기침 한 번만 들리면 그냥 돌아갈 텐데.' },
      { text: '문은 잠갔네, {target}. 창문도 잠갔어야지.', aside: '혼자 걸으니까 내 발소리가 두 배로 들려.' },
    ],
    whisper_keys: [
      { text: '오늘은 열쇠만. 내일 첫 손님은 {target}.', aside: '손님이라는 말이 이렇게 들릴 줄은 몰랐네.' },
      { text: '문 다 잠겼어. 꾸러미만 챙겨. {target}부터 가자, 내일.', aside: '하루 벌었다고 좋아하는 게 그쪽이 아니라 나야.' },
    ],
    whisper_keys_agree: [
      { text: '그래, 내일 {target}. 열쇠는 내가 들게. 걸을 때 소리 나니까.', aside: '내가 들고 있어야 마음 바뀌면 눈밭에 던져 버리지.' },
    ],
    whisper_keys_alone: [
      { text: '문 잠갔지, {target}. 잘했어. 오늘까지는.', aside: '꾸러미에서 그 방 열쇠를 골라냈다가 도로 끼워 넣었어.' },
    ],
    check: [
      { text: '', aside: '{target} 뒤에 붙어 보자, 전조등은 끄고.' },
      { text: '', aside: '오늘 밤은 {target}, 제발 아니라고 나와라, 내일도 얼굴 봐야 되니까.' },
    ],
    protect: [
      { text: '', aside: '{target:은/는} 모르는 게 나아, 알면 고맙다고 할 거 아냐.' },
      { text: '', aside: '{target} 방 앞에 의자 하나 놓자, 버티고 앉았으면 그놈도 돌아가겠지.' },
    ],
    protect_self: [
      { text: '', aside: '오늘은 내 방 문고리나 붙들자, 나 없으면 저것들은 누가 봐.' },
    ],
  },
  epilogue: {
    won_town: [
      { text: '내려가는 길은 내가 몰아. 요금? 됐어. 문이나 살살 닫아.', gesture: '열쇠를 돌리며', emotion: 'smug' },
      { text: '거울로 다 보였냐고? 반은 찍었어. 어디 가서 말하지 마.', gesture: '', emotion: 'calm' },
      { text: '주인 방에 불 하나 켜 두고 왔어. 이제 꺼도 되겠지?', gesture: '계단을 올려다보며', emotion: 'sad' },
    ],
    lost_town: [
      { text: '내 거울에도 사각이 있네. 딱 거기 앉아 있었어, 그놈.', gesture: '', emotion: 'sad' },
      { text: '나보고 사람 잘 본다고 한 놈 누구야. 나지. 에이.', gesture: '얼굴을 쓸어내리며', emotion: 'angry' },
    ],
    won_mafia: [
      { text: '다들 뒷자리만 보더라. 운전은 내가 했는데.', gesture: '모자를 눌러쓰며', emotion: 'smug' },
      { text: '속이는 거 쉽던데. 그게 좀 그렇네. 누가 화 좀 내 봐.', gesture: '', emotion: 'sad' },
    ],
    lost_mafia: [
      { text: '들켰네. 누가 먼저 봤어? 눈 좋네. 내 자리 앉아도 되겠어.', gesture: '두 손을 들며', emotion: 'calm' },
      { text: '입이 샜지, 내가. 어디서 샜는지는 나도 알아. 안 알려 줘.', gesture: '', emotion: 'smug' },
    ],
  },
  mafiaAsides: {
    stir: [
      '이정표만 슬쩍 돌려놓으면 줄줄이 따라가게 돼 있어.',
      '애먼 손님한테 덤터기 씌우는 거, 한 번이 어렵지.',
      '저 얼굴이 억울한 얼굴인 건 여기서 내가 제일 잘 알지.',
      '다들 저기 쳐다보는 동안 난 앞만 보면 돼.',
      '말수 적은 놈이 한마디 하면 다들 믿더라고.',
      '약한 사람 몰리는 꼴은 못 보는데, 오늘은 안 보면 되지.',
      '핸들은 내가 꺾고 멀미는 저쪽이 하고.',
      '미안하단 말은 내릴 때 하지 뭐, 저쪽이 먼저 내리겠지만.',
    ],
    pretend: [
      '걱정하는 얼굴, 룸미러 보고 연습한 보람이 있네.',
      '주인 방 쪽은 안 보는 게 나아, 발이 길을 기억하니까.',
      '다음이 누군지 아는 놈이 너무 태평해 보여도 안 되지.',
      '나도 손님인 척 뒷자리에 앉아 있으려니 엉덩이가 배기네.',
    ],
    cover: [
      '저놈 바퀴 빠지면 나도 길바닥에 서야 되니까.',
      '여기서 한마디 더 거들면 둘 다 내려야 돼, 딱 여기까지.',
    ],
    cut: [
      '남은 자리가 하나면 그건 내 자리지, 먼저 가라.',
      '밤길 같이 다닌 값은 이름 안 부는 걸로 끝내자.',
    ],
  },
};
