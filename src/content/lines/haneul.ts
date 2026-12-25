import type { CharacterScript } from './moves.ts';

export const haneul: CharacterScript = {
  calls: {
    bokja: '복자 님',
    duchil: '두칠 님',
    sera: '세라 님',
    doyun: '도윤 님',
    manseok: '만석 님',
    changsik: '창식 님',
    eunsu: '은수 님',
  },
  guest: '{name} 님',
  stranger: '손님',
  speak: {
    open_first: [
      { text: '여기… 어제보다 딱 한 사람만큼 추워요… 주인분 온도가… 빠졌네…', aside: '사람 하나가 이렇게 따뜻한 거였구나… 이제야 알면 어떡해…', gesture: '', emotion: 'sad' },
      { text: '눈이… 길을 다 지웠네요… 그럼 그 사람도… 아직 여기서 같이 떨고 있는 거예요…?', aside: '무서운데 하품은 또 나와… 나 정말 어디 고장 났나 봐…', gesture: '창문에 이마를 대며', emotion: 'nervous' },
      { text: '음… 꿈인 줄 알고 다시 누웠는데… 일어나도 그대로네…', aside: '한 번만 더 자고 일어나면… 주인분이 아침 먹으라고 깨워 주지 않을까…', gesture: '눈을 비비며', emotion: 'sad' },
    ],
    open_death: [
      { text: '{target:은/는}… 이제 안 추울까요… 저는… 그게 제일 궁금한데…', aside: '대답해 줄 사람이 없는 질문을 해 버렸네…', gesture: '', emotion: 'sad' },
      { text: '{target} 색이 없으니까… 이 방이… 물감 하나 굳어 버린 그림 같아요…', aside: '무슨 색이었는지 지금 말해 두지 않으면… 내일은 흐려질까 봐…', gesture: '빈자리를 보며', emotion: 'sad' },
      { text: '{target} 방문 앞에서… 누가 숨 참았어요…? 여기 아직도… 숨 참는 사람이 있는데…', aside: '방금 숨 고른 쪽이 어디였더라… 눈 감고 다시 들어 봐야지…', gesture: '눈을 감은 채', emotion: 'nervous' },
    ],
    open_saved: [
      { text: '한 명… 두 명… 세다가 졸았는데… 어제보다… 안 줄었어요…', aside: '사실 세 번 셌어… 누가 빠질까 봐 눈을 못 감겠더라고…', gesture: '손가락을 꼽으며', emotion: 'calm' },
      { text: '음… 실패한 사람은… 오늘 아침밥이 모래 같겠다…', aside: '숟가락을 제일 천천히 드는 사람… 그 옆에 앉아 봐야지…', gesture: '', emotion: 'calm' },
      { text: '누가 밤새… 이불 밖으로 나온 발을… 덮어 줬나 봐요… 고마워라…', aside: '오늘 밤에는 발을 꼭 넣고 자야지… 이런 아침이 두 번 올지는 모르니까…', gesture: '발끝을 모으며', emotion: 'calm' },
    ],
    open_keys: [
      { text: '다… 있네요… 근데 열쇠 걸려 있던 자리가… 하얗게 비었어요…', aside: '벽도… 뭘 잃어버리면 티가 나는구나…', gesture: '벽을 쓸어 보며', emotion: 'calm' },
      { text: '문 잠그고 자서… 좋은 꿈 꿨는데… 오늘 밤은… 문이 있어도 없는 거네요…', aside: '이불 끌고 누구 옆에 가서 자면… 그 사람이 그 사람이면 어떡하지…', gesture: '', emotion: 'nervous' },
    ],
    open_brink: [
      { text: '졸리다… 근데 오늘 자면… 깨워 줄 사람이… 없을지도 몰라요…', aside: '그래서 허벅지를 꼬집고 있어… 멍들겠다…', gesture: '', emotion: 'nervous' },
      { text: '이제… 말하면 목소리가 벽에 닿고 와요… 사람이 이만큼밖에… 안 남아서…', aside: '틀리는 게 무서웠던 적은 별로 없는데… 손끝이 차네…', gesture: '빈 의자를 세며', emotion: 'sad' },
    ],

    trace_ask: [
      { text: '{place}요… 거기만 공기가… 덜 식었어요… 누가 마음을… 놓고 갔죠…?', aside: '혼내려는 거 아닌데… 누가 발가락을 오므리나 보고 있어…', gesture: '', emotion: 'calm' },
      { text: '{place} 다녀온 분… 지금 잠 모자라죠…? 하품 참는 거… 저는 다 보여요…', aside: '다른 건 몰라도 졸린 걸로는… 아무도 나를 못 속이지…', gesture: '하품을 하며', emotion: 'smug' },
      { text: '음… {place} 얘기만 나오면… 다들 난로를 보네… 난로는… 아무 말도 안 했는데…', aside: '피하는 모양이 사람마다 달라… 조금 재미있다고 하면 혼나겠지…', gesture: '', emotion: 'calm' },
    ],
    trace_mine: [
      { text: '네, {place} 사연 잘 들었고요. 저도 오늘 처음 듣는 이야기네요. 다음 분 모셔 볼게요.', aside: '아… 목소리가 저 혼자 켜졌다… 창피한 날엔 꼭 이러더라…', gesture: '', emotion: 'smug' },
      { text: '자, {place} 많이들 궁금하시죠? 저도 여러분과 똑같이 궁금하답니다.', aside: '하나도 안 궁금해… 어질러 놓은 게 나라서…', gesture: '방긋 웃으며', emotion: 'smug' },
      { text: '많은 관심 감사드리고요, {place} 건은 저와 상관이 없습니다. 자, 넘어가 볼까요?', aside: '베개에 얼굴 묻고 소리 지르고 싶다… 그걸 어떻게 사람들 앞에서 말해…', gesture: '', emotion: 'nervous' },
    ],
    saw: [
      { text: '{target}… 간밤에 {place} 쪽에 있었죠… 봤어요… 되게 추워 보였는데…', aside: '꿈이길 바랐는데… 꿈은 이렇게 발이 시리지 않으니까…', gesture: '', emotion: 'calm' },
      { text: '음… 말할까 말까 했는데… 밤에 {place} 쪽에서 {target:을/를} 봤어요… 왜 안 잤어요…?', aside: '잠이 안 오는 밤이었는지… 자면 안 되는 밤이었는지… 그게 많이 다른데…', gesture: '소매를 당기며', emotion: 'nervous' },
      { text: '{place} 쪽에… 등이 하나 있었어요, 간밤에… {target} 등이요… 부르려다… 못 불렀어요…', aside: '그때 불렀으면 뭐가 달라졌을까… 그게 자꾸 목에 남아…', gesture: '', emotion: 'sad' },
    ],
    saw_fake: [
      { text: '자, 제보 하나 나갑니다. 간밤에 {place} 쪽, 제 눈으로 {target:을/를} 똑똑히 봤고요.', aside: '본 게 아니라 들었지… 문 너머에서 새근새근 자는 소리…', gesture: '손뼉을 한 번 치며', emotion: 'smug' },
      { text: '네, 이번엔 {target} 사연입니다. 어젯밤 {place} 쪽에 계셨죠? 제가 다 봤거든요.', aside: '미안해… 어젯밤에 안 자고 돌아다닌 발은… 내 발인데…', gesture: '', emotion: 'smug' },
    ],
    vote_odd: [
      { text: '{target}… 전에 {other:을/를} 골랐잖아요… 그때 손… 안 무거웠어요…?', aside: '가벼웠다고 하면 무섭고… 무거웠다고 하면 옆에 가서 앉고 싶고…', gesture: '', emotion: 'calm' },
      { text: '{other}한테 간 그 표요… 식은 죽 같았어요… 아무 맛이 없어… {target}, 왜 그랬어요…?', aside: '미워서 준 표는 뜨겁던데… 그건 그냥 치우는 손 같았어…', gesture: '고개를 기울이며', emotion: 'calm' },
      { text: '음… {target} 표가 {other} 쪽으로 간 게… 자꾸 꿈에 나와요… 이유를 들으면… 깰 것 같은데…', aside: '이유가 너무 예쁘면… 그게 더 못 믿을 것 같아서 큰일이야…', gesture: '', emotion: 'nervous' },
    ],
    suspect: [
      { text: '{target}한테서… 소나기 오기 전 냄새가 나요… 뭐가… 쏟아질 것 같은데…', aside: '쏟아지기 전에 누가 우산이라도 쥐여 줬으면…', gesture: '코를 킁킁거리며', emotion: 'calm' },
      { text: '{target}… 얼굴은 웃는데… 어깨는 안 웃네요… 어깨가… 뭐 들고 있어요…?', aside: '나도 그런 어깨로 다녀 봐서… 얼마나 무거운지는 조금 알아…', gesture: '', emotion: 'calm' },
      { text: '저는… 갑자기 포근한 날이 제일 무서워요… 오늘 {target:이/가}… 딱 그런 날씨네…', aside: '그런 날 다음엔 꼭 얼더라… 길도… 사람도…', gesture: '', emotion: 'nervous' },
      { text: '{target}… 잘 잤어요…? 그냥… 너무 잘 잔 얼굴이라서요…', aside: '사람이 죽은 집에서 푹 자는 건… 나 하나로 충분한데…', gesture: '얼굴을 들여다보며', emotion: 'smug' },
      { text: '{target}… 딱 한 사람만 안 쳐다봐요… 그냥… 그래 보여요…', aside: '그 한 사람이 누군지도 봤는데… 그건 아직 혀 밑에 넣어 둘래…', gesture: '', emotion: 'calm' },
      { text: '졸려서 그런가… {target} 그림자만… 한 박자 늦게 앉는 것 같아요…', aside: '눈 비비고 다시 봐도 그러면… 그때부터 진짜 무서워해야지…', gesture: '바닥을 내려다보며', emotion: 'surprised' },
      { text: '지금 {target:은/는}… 빨아도 안 지는 얼룩색이에요… 어디서… 묻었어요…?', aside: '말하고 보니 좀 심했네… 근데 그 색인 걸 어떡해…', gesture: '', emotion: 'calm' },
    ],
    join: [
      { text: '저도… {target} 쪽이 제일 시려요… 여기 앉아 있으면… 무릎부터 와요…', aside: '남들 따라가는 거 아닌데… 하필 같은 데가 시리네…', gesture: '무릎을 끌어안으며', emotion: 'calm' },
      { text: '방금 그 얘기에… {target} 눈썹만 깼어요… 나머지는 다… 자는 척하고…', aside: '눈썹은 거짓말을 못 배운 것 같아… 조금 불쌍하게…', gesture: '', emotion: 'smug' },
      { text: '다들 목소리가 커져서 싫은데… 싫은데… {target} 얘기는… 저도 그래요…', aside: '큰 소리에 섞이니까 내 말이 내 말 같지가 않아…', gesture: '귀를 살짝 막으며', emotion: 'nervous' },
    ],
    shield: [
      { text: '{target} 앞을 막고 서니까… 난롯불이 안 가잖아요… 조금만… 비켜 줘요…', aside: '맞는지는 나도 몰라… 그냥 저기 혼자 두기 싫어서…', gesture: '', emotion: 'sad' },
      { text: '{target} 말고요… 지금 막 마음 놓은 사람… 저는 그쪽이 더 궁금한데…', aside: '방금 숨을 길게 내쉰 사람… 자기가 그런 줄도 모를 거야…', gesture: '반대쪽을 보며', emotion: 'calm' },
      { text: '저는 {target} 옆에 앉을래요… 담요도… 반 나눠 줄 거예요…', aside: '틀렸으면 제일 먼저 당하는 것도 나겠다… 자리는 가깝네…', gesture: '담요를 끌고 가며', emotion: 'calm' },
    ],
    trust: [
      { text: '{target:은/는}… 그림자가 얌전해요… 저는 그런 사람 옆이… 덜 춥더라고요…', aside: '얌전한 그림자가 제일 길 때도 있는데… 오늘은… 생각 안 할래…', gesture: '', emotion: 'calm' },
      { text: '음… {target} 쪽에서는… 아무 소리도 안 나요… 시끄러운 건… 딴 데예요…', aside: '딴 데가 어디냐고 물으면… 하품해야지… 나도 아직 모르니까…', gesture: '귀를 기울이며', emotion: 'calm' },
      { text: '{target} 색은… 비 그친 다음 날 같아요… 조금 젖었는데… 맑아요…', aside: '젖은 데는… 걱정한 자리겠지… 나도 거기가 젖어 있으니까…', gesture: '', emotion: 'calm' },
    ],
    idle: [
      { text: '눈은 좋겠다… 떨어지고 나면… 그냥 누워 있으면 되잖아요…', aside: '아무도 눈한테는 어젯밤에 뭐 했냐고 안 묻고…', gesture: '창밖을 보며', emotion: 'calm' },
      { text: '그 건배사요… 한 번만 더 들으면… 푹 잘 수 있을 것 같은데…', aside: '무서워서 못 자는 거라고는… 말 안 할래…', gesture: '', emotion: 'calm' },
      { text: '화투 치던 날… 웃음소리가 이불 속까지 왔어요… 저도 거기서… 같이 웃었는데…', aside: '내려가서 끼워 달라고 할걸… 그 판은 이제 다시 안 모이잖아…', gesture: '', emotion: 'sad' },
      { text: '양말이… 한 짝 없어졌어요… 이건… 사건 아니죠…?', aside: '이런 것만 사건이면 얼마나 좋을까…', gesture: '맨발을 내밀며', emotion: 'surprised' },
      { text: '창문에 입김으로 얼굴을 그렸는데… 금방 지워지네… 사람 같다…', aside: '지워지기 전에 이름이라도 불러 줄 걸 그랬나…', gesture: '', emotion: 'sad' },
      { text: '벽난로가 자꾸… 배고픈 소리를 내요… 장작 말고… 노래 같은 거 주면 안 되나…', aside: '조용해지면 닫힌 방문이 생각나서 그래…', gesture: '난로에 손을 쬐며', emotion: 'nervous' },
    ],
    nudge: [
      { text: '{target}… 오늘 목소리를… 한 번도 못 들었어요… 지금… 누구 생각해요…?', aside: '조용한 사람 옆이 제일 시끄러워… 안 한 말이… 다 들려서…', gesture: '고개를 갸웃하며', emotion: 'calm' },
      { text: '말 안 한 사람 카드가… 자꾸 먼저 나와요… {target}… 누가 무서운지… 그것만 말해 줘요…', aside: '사실 카드는 방에 두고 왔는데… 그건 말 안 할래…', gesture: '', emotion: 'calm' },
    ],

    deny_seen: [
      { text: '{place}요…? 저 추워서… 화장실도 참고 잤는데…', aside: '억울한데… 안 해도 될 말까지 해 버렸어…', gesture: '', emotion: 'surprised' },
      { text: '저 아닌데… {place}에 갔다는 그 저요… 양말은 신었어요…? 저는 지금도 맨발인데…', aside: '누가 나인 척한 걸까… 그게 더 추운데…', gesture: '발가락을 꼼지락대며', emotion: 'nervous' },
      { text: '음… 저는 한번 누우면… 업어 가도 몰라요… {place}까지 걸어갔으면… 기적이에요…', aside: '말하고 나니까… 정말 누가 업어 갔을까 봐 걱정되네…', gesture: '', emotion: 'calm' },
    ],
    deny_seen_lie: [
      { text: '네, {place} 목격담 감사하고요. 아쉽지만 저는 아니었습니다.', aside: '나 맞아… 근데 까닭이 너무 쭈글쭈글해서 못 보여 주겠어…', gesture: '', emotion: 'smug' },
      { text: '자, 제가 {place}에 있었다는 말씀이신데요. 그 시간에 저는 꿈나라였답니다.', aside: '꿈나라는 무슨… 발가락이 아직도 안 녹았는데…', gesture: '손을 살랑 흔들며', emotion: 'smug' },
    ],
    admit_seen: [
      { text: '{place}… 맞아요… 저 거기 있었어요… 왜냐고는… 안 물어보면 안 돼요…?', aside: '물어보면 울 것 같은데… 울면 더 이상하게 보겠지…', gesture: '', emotion: 'nervous' },
      { text: '그 등… 제 등이에요… {place}에 갔어요… 나머지는… 주머니에 넣어 둘래요…', aside: '넣어도 자꾸 삐져나와… 이런 건 왜 접히지도 않아…', gesture: '주머니에 손을 넣으며', emotion: 'sad' },
    ],
    caught_admit: [
      { text: '아… 맞구나… 근데 {target}… 제가 봤다고 하기 전에는… 왜 조용했어요…?', aside: '먼저 말하면… 혼자 서 있게 되니까… 그게 무서웠던 거면 좋겠다…', gesture: '느리게 눈을 깜빡이며', emotion: 'calm' },
      { text: '맞다고 하니까… 조금 덜 춥네요… 근데 그 말은… 제가 깨울 때까지… 계속 자고 있었잖아요…', aside: '늦게 일어났다고 다 나쁜 건 아닌데… 나도 맨날 늦으니까…', gesture: '', emotion: 'calm' },
    ],
    caught_deny: [
      { text: '제가 맨날 졸아서… 잘못 본 줄 아는 거죠… 근데 그때는 깨어 있었어요… {target} 맞아요…', aside: '우기는 건 싫은데… 여기서 끄덕이면… 본 게 다 꿈이 돼 버리니까…', gesture: '눈을 크게 떠 보이며', emotion: 'nervous' },
      { text: '{target:이/가} 아니면… 저는 누구를 본 거죠…? 아무리 다시 떠올려도… {place} 쪽에… {target:이/가} 있어요…', aside: '저렇게 말하면… 내 눈이 미안해지잖아… 본 것밖에 없는데…', gesture: '', emotion: 'sad' },
    ],
    answer: [
      { text: '음… 그래 보여요…? 오늘 제 색이… 좀 흐린가 봐요…', aside: '의심받는 건 참겠는데… 목소리 커지는 건 싫다…', gesture: '제 손을 들여다보며', emotion: 'calm' },
      { text: '묻는 건 저한테 물었는데… 왜… 그쪽 목소리가 떨려요…?', aside: '화난 게 아니라 겁난 거구나… 나랑 똑같네…', gesture: '', emotion: 'smug' },
      { text: '저 의심하는 동안은… 덜 무섭죠…? 그럼… 조금만 더 해요…', aside: '너무 오래는 말고… 나도 무서우니까…', gesture: '', emotion: 'sad' },
      { text: '아니에요… 길게 말하면 거짓말 같고… 짧게 말하면 더 그렇고… 아무튼… 아니에요…', aside: '말이 원래 이렇게 작은 이불이었나… 하나도 안 덮이네…', gesture: '', emotion: 'nervous' },
      { text: '지금은… 뭐라고 해도 안 들리죠… 눈 그치면… 그때 다시 말할게요…', aside: '눈이 그칠 때까지는… 살아 있어야 할 텐데…', gesture: '무릎에 턱을 괴며', emotion: 'sad' },
    ],
    answer_lie: [
      { text: '네, 날카로운 질문이고요. 저는 아무도 해치지 않았습니다. 다음 질문 받을게요.', aside: '또 그 목소리다… 밤에 문 열 때는 이렇게 밝지 않았는데…', gesture: '', emotion: 'smug' },
      { text: '많이들 오해하시는데요, 저는 누구도 다치게 한 적이 없답니다. 자, 오해 풀리셨죠?', aside: '풀리지 마… 풀리면 내가 더 나쁜 사람 같잖아…', gesture: '방긋 웃으며', emotion: 'smug' },
      { text: '자, 정리해 드릴게요. 하늘이는 사람을 안 죽였고요, 오늘도 여러분 편입니다.', aside: '하늘이는 안 그랬대… 그럼 어젯밤 그 손은 누구 손이지…', gesture: '', emotion: 'calm' },
      { text: '소중한 의견 감사합니다. 저는 아무에게도 손대지 않았고요, 댓글은 꼭 읽어 보겠습니다.', aside: '댓글창이 없어서 다행이다… 벌써 알아챈 얼굴이 있는데…', gesture: '고개를 꾸벅하며', emotion: 'nervous' },
      { text: '네, 그런 말씀 들으면 마음이 아프고요. 보시다시피 제 손은 깨끗합니다. 자, 웃어 볼까요?', aside: '찬물에 오래 씻으면 손끝이 쪼글쪼글해져… 가까이서 보자고 하면 어떡하지…', gesture: '두 손을 흔들며', emotion: 'smug' },
    ],
    strike_back: [
      { text: '{target}… 저한테 그 말 하고 나서… 누구 쪽 봤어요…? 칭찬 기다리는 얼굴로…', aside: '그 눈길 끝에 앉은 사람… 그 사람이 진짜일지도 몰라…', gesture: '', emotion: 'smug' },
      { text: '따갑네… 근데 그 가시… {target} 목에 있던 거잖아요… 뱉으니까… 좀 편해요…?', aside: '가짜라는 말보다는 덜 아프다… 그렇게 재 보는 중이야…', gesture: '목을 만지며', emotion: 'sad' },
      { text: '음… 저를 의심할 때만… {target} 얼굴에 해가 떠요… 신기하다…', aside: '하나도 안 신기해… 나는 지금 손이 어는데…', gesture: '', emotion: 'calm' },
    ],
    alibi: [
      { text: '방이요… 베개가 봤는데… 걔가 말을 못 해서…', aside: '사람이 봤다고 말할 수 있으면 좋을 텐데… 나는 맨날 베개네…', gesture: '베개를 안아 보이며', emotion: 'sad' },
      { text: '그냥 누워 있었어요… 눈 쌓이는 소리 듣다가… 어디까지 들었더라…', aside: '하필 아무도 안 찾아온 밤이라… 말해 줄 사람이 없네…', gesture: '', emotion: 'calm' },
    ],
    alibi_lie: [
      { text: '네, 어젯밤 제 일과 궁금하셨죠? 방에서 한 발짝도 안 나갔습니다.', aside: '한 발짝이 뭐야… 양말 바닥이 새까맣도록 다녔으면서… 창피해…', gesture: '', emotion: 'smug' },
      { text: '자, 어젯밤은 일찍 방송 종료했고요. 제 방에서 아침까지 푹 잤답니다.', aside: '종료는 무슨… 그 우스운 꼴은 아무도 못 봤어야 하는데…', gesture: '손바닥을 딱 붙이며', emotion: 'nervous' },
    ],
    keep_secret: [
      { text: '있어요… 근데 꺼내면… 고드름처럼 녹을 것 같아서… 그냥 둘래요…', aside: '녹는 게 아니라 다들 웃겠지… 어떤 웃음은 눈보다 차던데…', gesture: '', emotion: 'calm' },
      { text: '음… 맞아요, 하나 있어요… 서랍 맨 밑에 있는 거라… 열면 먼지 나요…', aside: '먼지보다 내 얼굴이 먼저 빨개질걸…', gesture: '소매를 만지작대며', emotion: 'nervous' },
    ],
    voted_wrong: [
      { text: '그때는 {target:이/가}… 제일 추워 보였어요… 뭘 숨겨서 추운 줄 알았는데… 그냥… 무서워서 추운 거였네…', aside: '미안하다는 말은… 빈 의자한테 해도 닿나…', gesture: '', emotion: 'sad' },
      { text: '보내자고 손 들었어요… {target:이/가} 그래 보여서… 보이는 게 다 맞는 건 아닌데… 그걸 깜빡했어요…', aside: '누가 가짜라고 하면… 오늘은 그냥 맞다고 할래…', gesture: '들었던 손을 감추며', emotion: 'nervous' },
    ],
    voted_right: [
      { text: '그때는 그냥… 그래 보였어요… 근데 {target:은/는}… 정말 마피아였네요… 맞히면 개운할 줄 알았는데… 잠만 깼어요…', aside: '다들 이제 나를 보네… 다음에도 맞히라는 눈으로…', gesture: '베개를 고쳐 안으며', emotion: 'sad' },
      { text: '{target:은/는}… 눈 덮인 얼음판 같았어요… 하얀데… 이상하게 발이 안 놓여서… 손 들었어요… 진짜 얼음이었네…', aside: '얼음도 깨질 때는 아팠을 텐데… 그 말은 아무한테도 못 하겠다…', gesture: '', emotion: 'calm' },
    ],
    keep_role: [
      { text: '제가 뭔지요…? 아직… 덜 마른 그림이라… 지금 만지면 번져요…', aside: '말하는 순간… 밤이 내 방부터 찾아올 것 같아서…', gesture: '', emotion: 'nervous' },
      { text: '그건… 안 뒤집을래요… 지금 말하면… 속으로 웃을 사람이 하나 있어서…', aside: '그 웃는 얼굴이 반쯤 떠올랐는데… 아직 코랑 입이 흐려…', gesture: '카드를 엎어 두며', emotion: 'calm' },
    ],

    flip: [
      { text: '여기요… 저는 잠깐 담요 속에 있을게요… 다 읽어도… 깨우지 마세요…', aside: '웃음소리가 나면 어떡하지… 안 나면 그건 또 어떡하지…', gesture: '담요를 뒤집어쓰며', emotion: 'nervous' },
      { text: '제 속… 이렇게 생겼어요… 좀 구겨졌죠…', aside: '남의 속은 잘만 들여다봤으면서… 벌 받네…', gesture: '', emotion: 'sad' },
    ],
    see_flip: [
      { text: '그걸 보여 준 {target}보다… 지금 혼자 안 웃는 사람이… 저는 더 신경 쓰여요…', aside: '부러운 얼굴인 걸까… 자기 것도 곧 들킬까 봐 그런 걸까…', gesture: '옆을 힐끔 보며', emotion: 'calm' },
      { text: '음… 웃으면 안 되는데… {target}… 저 이불 속에서만… 조금 웃을게요…', aside: '미워서 웃는 거 아닌데… 사람 같아서… 마음이 놓여서 그런 건데…', gesture: '', emotion: 'surprised' },
      { text: '아… {target} 볼이 빨개졌다… 이제야… 사람 온도네요…', aside: '창피한 걸 꺼낸 손은… 잡아 줘도 되는 건가…', gesture: '', emotion: 'calm' },
    ],
    police_hit: [
      { text: '저… 경찰이에요… 안 어울리죠… {target}… 마피아 맞아요…', aside: '틀렸으면 좋겠다고 빌면서 봤는데… 왜 이런 건 맞아…', gesture: '', emotion: 'sad' },
      { text: '저 경찰이라서… 다들 자는 동안 {target} 뒤를 따라가 봤어요… 마피아… 맞더라고요…', aside: '이제 오늘 밤엔… 내 문 앞에 멈추는 발소리를 세게 되겠네…', gesture: '두 손을 맞잡으며', emotion: 'nervous' },
    ],
    police_clear: [
      { text: '{target:은/는}… 마피아 아니에요… 제가 경찰이라… 밤에 보고 왔거든요… 그러니까 그만…', aside: '말하고 나니까… 등 뒤에서 문이 스르르 열린 것 같아…', gesture: '앞을 가로막으며', emotion: 'nervous' },
      { text: '경찰이… 이렇게 졸려도 되나… 아무튼 저 경찰이고… {target:은/는} 마피아 아니에요…', aside: '좋은 소식을 말해 본 게 얼마 만이지… 입이 어색하다…', gesture: '', emotion: 'calm' },
    ],
    police_fake: [
      { text: '자, 결과 발표할게요. 제가 경찰이고요, {target:이/가} 마피아로 나왔습니다.', aside: '나오긴 뭐가 나와… 손에 잡히는 이름을 집었을 뿐인데… 미안해라…', gesture: '', emotion: 'smug' },
      { text: '네, 화제의 주인공 {target} 모셨습니다. 저 경찰인데요, 마피아 맞으시죠?', aside: '진짜 경찰은 어디서 입술을 깨물고 있을 텐데… 아… 찾았다…', gesture: '손을 뻗어 가리키며', emotion: 'smug' },
    ],
    police_more_hit: [
      { text: '하나 더… 있어요… {target}… 마피아예요… 따라가 보고… 한참 못 움직였어요…', aside: '카드는 좋은 말도 섞어서 주는데… 이건 나쁜 말밖에 없네…', gesture: '', emotion: 'sad' },
      { text: '{target}… 눈 감지 마세요… 제가 봤어요… 마피아 맞잖아요…', aside: '이렇게 또렷하게 말해 본 거… 올해 처음인 것 같아…', gesture: '담요를 여미며', emotion: 'angry' },
    ],
    police_more_clear: [
      { text: '{target}도… 봤어요… 마피아 아니에요… 그러니까 오늘은… 푹 주무세요…', aside: '남한테 푹 자라고 하면서… 나는 오늘도 못 자겠네…', gesture: '', emotion: 'calm' },
      { text: '음… {target:은/는} 놔두세요… 제가 보고 왔는데… 마피아… 아니었어요…', aside: '아니라서 다행이다… 정말… 다행이다…', gesture: '작게 웃으며', emotion: 'calm' },
    ],
    police_more_fake: [
      { text: '네, 속보입니다. 이번 조사에서는 {target:이/가} 마피아로 확인됐습니다.', aside: '속보는 무슨… 방금 지었는데… 목소리만 멀쩡해…', gesture: '', emotion: 'smug' },
      { text: '자, 이어서 다음 결과 보시죠. {target}, 축하드립니다. 마피아이십니다.', aside: '축하는 왜 했지… 나 지금… 많이 무섭나 봐…', gesture: '허리를 곧게 펴며', emotion: 'smug' },
    ],
    police_counter: [
      { text: '{target}… 그 이름표… 제 건데요… 경찰은 저예요… 돌려주세요…', aside: '조용히 있고 싶었는데… 저러면 일어나야 되잖아…', gesture: '손바닥을 내밀며', emotion: 'angry' },
      { text: '음… 경찰이 둘이면… 하나는 꿈인데… 진짜 경찰은 저예요… {target:이/가} 꿈이에요…', aside: '맨날 졸던 게… 하필 이럴 때 불리하구나…', gesture: '', emotion: 'calm' },
    ],
    believe: [
      { text: '{target} 말은… 바람 없는 날 호수 같아요… 흔들리는 데가 없어… 믿을래요…', aside: '잔잔하면 깊다는 뜻이기도 한데… 아니야, 이번엔 그냥 믿자…', gesture: '', emotion: 'calm' },
      { text: '경찰이라고 하고 나서… {target} 입술이 하얘졌어요… 진짜 말은… 그렇더라고요…', aside: '지어낸 말이면 저렇게까지 무서워하진 않겠지… 그치…', gesture: '고개를 끄덕이며', emotion: 'sad' },
    ],
    doubt: [
      { text: '{target}… 경찰이라는 말에서만… 새 옷 냄새가 나요… 방금 꺼내 입은 것처럼…', aside: '진짜면 어떡하지… 내일 아침에 사과할 시간은 있을까…', gesture: '', emotion: 'smug' },
      { text: '경찰이 나왔는데… 왜 아무도… 덜 추워지지 않죠…? {target}… 정말 경찰이에요…?', aside: '틀린 의심이면… 제일 추운 사람을 더 춥게 만든 건데…', gesture: '팔을 문지르며', emotion: 'nervous' },
    ],

    plead: [
      { text: '저 진짜 아니에요… 크게 말해야 믿어 주는 거면… 저는 못 할 것 같아요… 이게… 제일 큰 소리예요…', aside: '한 명만 눈 마주쳐 주면 좋겠는데… 다들 바닥을 보네…', gesture: '', emotion: 'sad' },
      { text: '제가 없어지면… 내일 아침이 따뜻할까요…? 안 그럴 거예요… 추운 건… 저 때문이 아니라서…', aside: '그 아침을 나도 보고 싶은데… 늦잠 안 잘 테니까…', gesture: '담요를 개어 놓으며', emotion: 'calm' },
      { text: '남의 앞날은 봐 주면서… 제 건 못 봤네… 알았으면 양말이라도 신고 왔을 텐데… 저 아니에요…', aside: '이제 가짜라고 불려도 안 삐질 테니까… 누가 내 편 좀 들어 줘…', gesture: '맨발을 감추며', emotion: 'nervous' },
      { text: '졸려서 눈 감은 거 아니에요… 우는 거예요… 저 아무도 안 해쳤어요… 그것만 듣고… 정해 주세요…', aside: '우는 건 이불 속에서만 하기로 했는데… 약속 어겼다…', gesture: '', emotion: 'sad' },
    ],
    plead_lie: [
      { text: '네, 아쉽지만 마칠 시간이 다가왔는데요. 저는 아무도 해치지 않았습니다. 믿어 주시는 분들 덕분에 힘이 나네요.', aside: '힘은 무슨… 무릎이 없어진 것 같아… 누가 이 목소리 좀 꺼 줘…', gesture: '', emotion: 'smug' },
      { text: '자, 투표하시기 전에 잠깐만요. 저 하늘이는 결백하고요. 후회 없는 선택 부탁드립니다.', aside: '나라면 나를 골랐을 거야… 그래서 이렇게 웃고 있는 거고…', gesture: '두 손을 모으며', emotion: 'nervous' },
    ],
    plead_flip: [
      { text: '밤에 왜 나갔냐면… 이거예요… 좀 더 멋있는 이유였으면… 진작 보여 줬을 텐데…', aside: '못생긴 진짜랑 예쁜 거짓말이 있으면… 사람들은 뭘 집어 가더라…', gesture: '카드를 내밀며', emotion: 'sad' },
      { text: '밤에 나간 건… 이것 때문이에요… 앞으로 저 볼 때마다 떠올리겠죠… 그래도… 나쁜 사람인 것보단 나으니까…', aside: '읽는 동안 아무도 말이 없네… 눈 내리는 소리만 크다…', gesture: '', emotion: 'nervous' },
    ],
    plead_police: [
      { text: '저 경찰이에요… 다들 잘 때… 안 자는 게 제 일이에요… 저를 재우면… 그 사람만 깨어 있게 돼요…', aside: '잠 많은 내가 밤새우는 일을 맡았다니 웃기지… 누가 좀 웃어 줬으면…', gesture: '', emotion: 'nervous' },
      { text: '숨기고 싶었는데… 이제 숨을 이불이 없네… 제가 경찰이에요… 오늘 밤에… 일어나야 하는데…', aside: '말 안 하고 버틴 게 용기인 줄 알았는데… 그냥 겁이었나 봐…', gesture: '담요를 벗으며', emotion: 'sad' },
    ],
    plead_police_more: [
      { text: '저 진짜 경찰이에요… 말했잖아요… 잠도 안 자고 알아낸 거… 다 드렸는데… 더 드릴 게… 없어요…', aside: '말하면 편해질 줄 알았는데… 말하고 나니까… 더 춥다…', gesture: '', emotion: 'sad' },
      { text: '저 경찰 맞아요… 제가 없으면… 밤에 그 사람 뒤를… 아무도 안 따라가요… 그게 좀… 걱정이에요…', aside: '내 걱정을 해야 되는데… 왜 남 걱정이 먼저 나오지…', gesture: '담요를 내려놓으며', emotion: 'nervous' },
    ],
    plead_doctor: [
      { text: '저 의사예요… 잘 조는 의사… 그래도 남의 방 앞에서는… 안 졸 거예요… 오늘 밤에… 보여 줄 수 있는데…', aside: '오늘 지켜 주려던 사람이… 지금 나를 안 보네… 말 안 했으니까 당연한데… 좀 그렇다…', gesture: '', emotion: 'sad' },
      { text: '제가 없으면… 밤에 누가 쓰러져도… 다들 꿈인 줄 알 거예요… 의사가… 저거든요…', aside: '살려 달라는 말을 의사가 하니까… 순서가 좀 이상하네…', gesture: '손을 꼭 쥐며', emotion: 'nervous' },
    ],
  },
  ballots: {
    vote: [
      { line: '음… 이쪽이… 시려요…', aside: '틀리면 이 시린 게 다 내 거가 되겠지…' },
      { line: '미안해요… 여기요…', aside: '이름을 말하면 울 것 같아서 손가락만 폈어…' },
      { line: '저분… 냄새가 달라서…', aside: '비누 냄새 밑에 뭐가 하나 더 있었는데…' },
      { line: '눈이… 안 웃어서요…', aside: '나도 지금 눈은 안 웃고 있을 텐데…' },
      { line: '그냥… 거기요…', aside: '그냥 아닌데… 설명하면 다들 나를 볼까 봐…' },
    ],
    abstain: [
      { line: '손이… 안 들려요…', aside: '누굴 골라도 오늘 꿈에 나올 것 같아서…' },
      { line: '오늘은… 안개예요…', aside: '안 보이는데 보인다고 하는 건… 이제 하기 싫어…' },
    ],
    guilty: [
      { line: '이제… 쉬세요…', aside: '저 사람 자리… 내일부터 얼마나 추울까…' },
      { line: '음… 맞는 것 같아요…', aside: '것 같다는 말로 사람을 보내도 되나…' },
      { line: '불… 끌게요…', aside: '깜깜해지면 틀렸는지 안 보일 테니까…' },
      { line: '저도… 손 들었어요…', aside: '팔이 이렇게 무거운 줄은 오늘 알았네…' },
    ],
    spare: [
      { line: '아니에요… 이건…', aside: '무섭다고 아무나 내보내면… 다음은 누굴 내보내…' },
      { line: '추워서 떤 거예요…', aside: '겁난 사람은 저렇게 떨어… 숨긴 사람은 안 떨더라…' },
      { line: '한 밤만… 더 봐요…', aside: '그 한 밤에 누가 없어지면… 그건 내 탓인가…' },
      { line: '저는… 못 하겠어요…', aside: '손 안 든 사람이 나 하나면… 좀 외롭겠다…' },
    ],
  },
  night: {
    whisper: [
      { text: '음… {target:이/가} 없으면… 내일은 좀… 조용하겠죠…', aside: '이런 말을 자장가처럼 하다니… 나도 참 차갑다…' },
      { text: '{target} 방… 불 꺼졌어요… 오늘은… 거기로 해요…', aside: '잘 자는 사람 깨우는 건 싫은데… 안 깨우고 하면 되니까…' },
      { text: '오늘은 {target}… 어때요… 저를 너무 오래 쳐다봐서…', aside: '걱정해서 본 거였으면 어떡하지… 물어볼 수도 없고…' },
    ],
    whisper_agree: [
      { text: '{target}… 그래요… 그럼 저는… 문 잡고 있을게요…', aside: '안 보면 안 한 것 같을까 봐… 비겁하지…' },
      { text: '{target}… 알겠어요… 발 시리니까… 빨리 가요…', aside: '아까 웃던 얼굴이 생각나기 전에 가야 돼…' },
    ],
    whisper_alone: [
      { text: '{target}… 자요…? 대답하지 마요…', aside: '목소리를 들어 버리면… 내일 그 목소리가 없는 게 들릴 테니까…' },
      { text: '{target} 방은… 문고리도 따뜻하네… 곧… 식겠다…', aside: '발소리가 내 것 하나뿐이니까… 숨소리까지 너무 커…' },
    ],
    whisper_keys: [
      { text: '오늘은… 문들이 다 자고 있어요… 열쇠만 데려가고… 내일 {target}…', aside: '문도 잔다고 말하니까… 깨우기 미안해졌다…' },
      { text: '열쇠… 차갑다… {target} 방 건… 이거래요… 내일 써요…', aside: '내 손에서 벌써 따뜻해져 버렸네… 이러면 안 되는데…' },
    ],
    whisper_keys_agree: [
      { text: '{target}… 내일이요… 네… 그럼 오늘은… 그냥 자도 되죠…', aside: '내일이라고 하니까… 오늘은 착한 사람 같아…' },
    ],
    whisper_keys_alone: [
      { text: '열쇠가… 하나… 둘… {target} 방은… 셋째네… 내일 봐요…', aside: '같이 세어 줄 사람이 없어서… 자꾸 처음부터 다시 세게 돼…' },
    ],
    check: [
      { text: '', aside: '{target:은/는} 혼자 있을 때도 저 얼굴일까… 그것만 보고 와야지…' },
      { text: '', aside: '오늘은 {target} 그림자를 따라가 볼래… 들키면 잠꼬대라고 하지 뭐…' },
    ],
    protect: [
      { text: '', aside: '{target} 방 앞 마루가 제일 차네… 여기 누워 있으면 아무도 못 넘어가겠지…' },
      { text: '', aside: '오늘은 {target} 숨소리를 자장가로 삼을래… 끊기면 바로 일어날 거야…' },
    ],
    protect_self: [
      { text: '', aside: '오늘은 내 차례야… 문 잠그고 이불 덮고… 다들 미안해…' },
    ],
  },
  epilogue: {
    won_town: [
      { text: '끝났네… 이제 자도 되죠…? 내일은… 다 같이 일어나는 거… 맞죠…?', gesture: '소파에 스르르 누우며', emotion: 'calm' },
      { text: '신기 같은 거 아니에요… 오래 보고 있으면… 다들 말해 주거든요… 입 말고… 딴 데로…', gesture: '', emotion: 'smug' },
    ],
    lost_town: [
      { text: '알 것 같았는데… 너무 다정해서… 제가 모르는 척했나 봐요…', gesture: '', emotion: 'sad' },
      { text: '음… 카드를 거꾸로 들고 있었네… 어쩐지… 그림이 자꾸 저를 비웃더라…', gesture: '카드를 돌려 보며', emotion: 'surprised' },
    ],
    won_mafia: [
      { text: '제가 제일 많이 잔 줄 알았죠… 저… 한숨도 못 잤는데…', gesture: '눈을 비비며', emotion: 'smug' },
      { text: '담요 덮어 준 손이… 아직 어깨에 남아 있어요… 이겼다고 하려니까… 자꾸 무겁네…', gesture: '', emotion: 'sad' },
    ],
    lost_mafia: [
      { text: '들키니까… 이제 좀 졸려요… 계속 깨어 있느라… 힘들었거든요…', gesture: '길게 하품하며', emotion: 'calm' },
      { text: '제 목소리가… 저를 먼저 일렀네요… 말 잘하는 날은… 조심했어야 했는데…', gesture: '', emotion: 'sad' },
    ],
  },
  mafiaAsides: {
    stir: [
      '저 사람 위로 눈이 쌓이네… 내 발자국도 같이 덮이고…',
      '아무 말이나 툭 놓았는데… 다들 주워 가네… 착하게…',
      '저 사람 아픈 데가 어딘지 아니까… 거길 눌렀어… 미안하게도…',
      '손이 안 떨려… 그게 제일 이상해…',
      '다들 저쪽을 보네… 이제 하품해도 되겠다…',
      '저 사람 색이 자꾸 흐려지네… 물 탄 건 난데…',
      '겨우 말 몇 마디에… 사람은 떠밀리는구나…',
      '내일은 또 누구를 의심하는 척하지… 벌써 귀찮다…',
    ],
    pretend: [
      '걱정하는 척을 오래 하면… 진짜로 걱정이 돼… 참 이상하지…',
      '무서운 얼굴은 쉬워… 밤에 거울에서 본 걸 떠올리면 되니까…',
      '다들 나를 재우고 싶어 하는데… 밤에 제일 말똥말똥한 게 나인 줄도 모르고…',
      '이렇게 앉아 있으면 나도 그냥 손님 같아… 조금만 더 이러고 있을래…',
    ],
    cover: [
      '저 사람까지 없으면 밤에 혼자 걸어야 돼… 그건 싫은데…',
      '편든 것처럼 안 보이게… 하품을 하나 섞었어…',
    ],
    cut: [
      '같이 걷던 발소리 하나를… 여기 두고 가야겠네…',
      '미워서 버리는 게 아닌데… 말해 줄 수도 없고…',
    ],
  },
};
