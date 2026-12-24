/* =====================================================================
   PROFILE — 여기만 고치면 페이지 내용이 바뀝니다.
   블록 종류: {p}, {h}, {kv:[[키,값]]}, {tags:[...]}, {loot:[{id,t,k,d,tags,href,imgs,when,team,role}]}
   tags에 적은 항목 하나하나가 맵 위의 "기술 룬" 수집품이 됩니다.
   ===================================================================== */
export const PROFILE = {
  name: 'KIKI',
  role: 'AI Native Designer',
  lead: '연필 한 자루로 시작해 삼각자를 얻고, 끝내 만든 것을 세상에 내놓기까지. 모닥불에서 일어나 길을 하나씩 열며 제 기록을 깨워 보세요.',
  /* 방(첫 화면)에서 쓰는 한 줄 소개와 알림 카드 */
  tagline: 'AI와 함께 생각하고, 끝까지 만들어 내는 디자이너',
  notice: { head: 'Behance에 공개', text: 'Walkple · AR 동네 탐험 앱', project: 'walkple' },
  /* 방 안을 돌아다니는 KIKI가 하는 말. 장소마다 한 줄, chat 은 캐릭터를 누를 때마다 차례로 나옵니다. */
  guide: {
    home: '안녕하세요, KIKI예요. 편하게 둘러보세요.',
    about: '주로 여기 앉아서 일해요.',
    projects: '벽에 붙인 게 제 작업이에요. 궁금한 걸 눌러 보세요.',
    skills: '배운 순서대로 꽂아 둔 책이에요.',
    game: '직접 만든 게임이에요. TV를 누르면 시작돼요.',
    contact: '같이 만들 일이 있으면 여기로 연락 주세요.',
    chat: ['반가워요!', '창문을 누르면 낮과 밤이 바뀌어요.', '스탠드를 누르면 불이 꺼져요.', '/ 키를 누르면 뭐든 바로 찾을 수 있어요.', '위쪽의 재생 버튼은 방을 한 바퀴 안내해 드려요.']
  },
  /* 벽의 분류 버튼. 프로젝트의 cat 값과 짝을 이룹니다. */
  cats: [['design', '디자인'], ['ai', 'AI · 코드'], ['edu', '교육']],
  /* 주인공의 생김새.
     hair: 머리 색 · fringe: 가운데서 갈라지는 볼륨 있는 앞머리 · glasses: 'wire'(얇은 금속 둥근테) | 'square' | 'round' | 'none'
     outfit: 'black' | 'original' · beard: 수염 · watch: 왼손목 시계 */
  look: { hair: '#241d1a', fringe: true, glasses: 'wire', outfit: 'black', beard: false, watch: true },
  /* 배움의 순서: 학교를 다니며 익힌 순서대로 적습니다. 이 순서대로 길 위에 "기술 룬"이 놓이고 일지에 번호가 붙습니다.
     when 은 선택 사항입니다(예: '1학년', '2023'). 지금 순서는 임시이니 실제 순서로 바꿔 주세요. */
  journey: [
    { tag: '컨셉 디자인', when: '' }, { tag: 'UX 설계', when: '' }, { tag: '인터랙션 디자인', when: '' }, { tag: 'Figma', when: '' },
    { tag: '프로토타이핑', when: '' }, { tag: '서비스 설계', when: '' }, { tag: 'Python', when: '' }, { tag: 'Node.js', when: '' },
    { tag: 'Flutter', when: '' }, { tag: 'Firebase', when: '' }, { tag: '프롬프트 설계', when: '' }, { tag: 'Claude', when: '' },
    { tag: 'Claude Code', when: '' }, { tag: 'AI 에이전트 설계', when: '' }, { tag: '교육 설계', when: '' }, { tag: 'three.js', when: '' }
  ],
  realms: [
    { id: 'about', label: '소개', place: '기원의 예배당', title: 'AI와 함께 생각하고, 끝까지 만들어 내는 디자이너',
      blocks: [
        { p: '화면을 그리는 데서 멈추지 않습니다. AI를 동료 삼아 아이디어를 기획하고, 디자인하고, 실제로 동작하는 제품까지 직접 완성합니다.' },
        { p: 'AR 동네 탐험 앱 Walkple과 일기 앱 해피리(Happily)를 그렇게 만들었고, 지금 보고 계신 이 방도 AI와 대화하며 지었습니다.' },
        { kv: [['역할', 'AI Native Designer'], ['일하는 방식', '기획 → 디자인 → 구현을 AI와 한 흐름으로'], ['관심', 'AI를 누구나 쓰는 일상 도구로 만드는 경험 설계']] }
      ] },
    { id: 'skills', label: '기술', place: '무기고의 대장간', title: '손에 익은 무기들',
      blocks: [
        { h: '디자인' }, { tags: ['UX 설계', '인터랙션 디자인', '컨셉 디자인', '프로토타이핑', 'Figma'] },
        { h: 'AI 협업' }, { tags: ['Claude', 'Claude Code', 'AI 에이전트 설계', '프롬프트 설계'] },
        { h: '구현' }, { tags: ['Flutter', 'Firebase', 'Python', 'Node.js', 'three.js'] }
      ] },
    { id: 'projects', label: '프로젝트', place: '전리품의 시장', title: '지금까지 얻은 전리품',
      blocks: [
        /* loot 항목: t 제목, k 한 줄 분류, d 설명, tags, href(공개 링크가 있을 때만) */
        { loot: [
          { id: 'walkple', cat: 'design', points: [['문제', '지도 앱은 목적지까지의 가장 빠른 길만 알려 줘서, 가는 길에 있는 동네의 이야기는 지나치게 됩니다.'], ['접근', '숨은 장소의 꿀팁을 와플에 빗대어 줍기(AR 탐험), 굽기(내 꿀팁 남기기), 모으기(레시피북)의 세 단계로 묶고, 로컬 베이커 캐릭터 Walkple Crew가 길을 안내하게 했습니다.'], ['결과', '권한 허용부터 튜토리얼, 홈, 와플 레이더, AR 촬영까지 앱 화면 전체와 캐릭터, 굿즈를 만들어 Behance에 공개했습니다.']], t: 'Walkple', k: 'AR 동네 탐험 앱 · 브랜드', when: '2026.03 – 06', team: '3인 팀', role: 'UI 100% · 영상 30%', d: '정해진 목적지로 데려다주는 지도 앱과 달리, 직접 걸으며 동네를 발견하게 하는 AR 플랫폼. 길거리의 꿀팁을 와플에 빗대어 줍고, 굽고, 레시피북에 모으는 경험과 캐릭터, 굿즈까지 설계했습니다.', tags: ['UX 설계', 'Figma', '컨셉 디자인'], href: 'https://www.behance.net/gallery/251751319/WALKPLE', hrefLabel: 'Behance에서 전체 보기', imgs: ['walkple-01-cover', 'walkple-02-home', 'walkple-03-ar', 'walkple-04-radar', 'walkple-05-crew'], paper: '#f3b6c8' },
          { id: 'bump', cat: 'design', points: [['문제', '카셰어링 이용자는 사고가 나면 수리비가 얼마나 나올지 몰라 불안해합니다.'], ['접근', '설문 49명과 FGD, 맥락 인터뷰로 불안이 커지는 지점을 찾고, 사진을 찍으면 손상 부위와 필요한 부품, 공임을 단계별로 분석해 보여 주는 흐름을 설계했습니다.'], ['결과', '홈, AI 분석 진행, 예상 수리비 결과까지 이어지는 앱 화면과 75쪽 분량의 UX 리서치 보고서.']], t: 'bump', k: 'AI 사고 수리비 예측 앱 · UX 연구', when: '2025년 2학기', team: 'UX Design 수업 · 5인 팀', role: '자료조사 · FGD 진행 · 인터뷰 · 시각화', d: '카셰어링 이용자가 사고 뒤 겪는 불안을 조사해, 사진 한 장으로 손상 부위와 예상 수리비를 알려 주는 앱으로 풀었습니다. 설문 49명과 FGD, 맥락 인터뷰를 거쳐 와이어프레임까지 팀으로 만들었습니다.', tags: ['UX 설계', '서비스 설계', '프로토타이핑'], imgs: ['bump-01-home', 'bump-02-analysis', 'bump-03-estimate'], tall: true, paper: '#bfe3d6' },
          { id: 'daangn', cat: 'design', points: [['문제', 'AI 글쓰기 기능이 있는 줄 모르고, 글을 쓴 뒤 AI를 켜면 쓰던 글이 사라지며, 사진을 올린 뒤 켜면 아무 일도 일어나지 않았습니다.'], ['접근', '혼란을 주던 토글을 없애고 AI가 켜진 상태를 기본으로 두었습니다. AI가 쓴 글은 내가 쓴 글과 충돌하지 않도록 다른 탭에 보여 줍니다.'], ['결과', '사진 선택부터 AI 작성 대기, 두 탭으로 나뉜 글쓰기 화면까지의 개선안.']], t: '당근 AI 글쓰기 사용성 개선', k: '사용성 연구 · 재설계', when: '2025년 1학기', team: 'Human Centered Design 수업 · 4인 팀 조사, 디자인은 개별', role: '자료조사 · 시각화 · UT 관찰', d: '판매글 AI 작성 기능이 있는 줄도 모르거나, 켜는 순간 쓰던 글이 사라지는 문제를 사용성 테스트로 확인했습니다. 토글을 없애고 AI 작성을 기본으로 두되, 내가 쓴 글과 AI가 쓴 글을 탭으로 나눠 충돌을 막았습니다.', tags: ['UX 설계', '인터랙션 디자인'], imgs: ['daangn-01-newdesign', 'daangn-03-problem'], paper: '#ffb37a' },
          { id: 'happily', cat: 'design', points: [['문제', '일기를 쓰려고 해도 빈 화면 앞에서 무엇을 쓸지 막막합니다.'], ['접근', '오늘의 감정을 먼저 고르게 하고, 자유일기·행복일기·감정일기 세 가지 테마로 쓸 거리를 좁혀 줍니다.'], ['결과', '감정 달력과 주간·월간 감정 분석, 이번 주 한마디로 자신의 변화를 돌아보는 앱.']], t: '해피리 (Happily)', k: 'SODA 8기 · 일기 앱', when: '3주', team: '4인 팀 (디자인 2 · 개발 2)', role: '디자이너', d: '일기를 통해 2030 세대의 건강한 내면 형성을 돕는 모바일 앱. 감정을 먼저 고르고 세 가지 일기 테마 중 하나로 이어 쓰게 해 기록의 진입 장벽을 낮추고, 감정 달력과 주간 분석으로 변화를 돌아보게 했습니다.', tags: ['UX 설계', 'Figma', 'Flutter'], href: 'https://www.youtube.com/watch?v=zNELEoYDQPE', hrefLabel: '시연 영상 보기', imgs: ['happily-02-home', 'happily-01-features', 'happily-03-diary', 'happily-04-analysis'], paper: '#cfe2f7' },
          { id: 'spotify', cat: 'design', points: [['대상', '노래 재생과 볼륨 조절, 그리고 재생 중인 곡을 플레이리스트에 추가하는 동작.'], ['접근', 'Figma로 화면을 그려 플러그인으로 내보내고, ProtoPie의 Chain, Range, Variable, Formula로 움직임을 구현했습니다.'], ['결과', '곡을 끌어다 놓으면 요술램프처럼 빨려 들어가는 효과로 추가되었음을 보여 줍니다.']], t: 'Spotify 드래그 앤 드롭', k: '마이크로 인터랙션 · 개인 작업', when: '2025년 2학기', team: '스마트 인터랙션 디자인 수업 · 개인', role: '디자인 · ProtoPie 구현', d: '재생 중인 곡을 끌어다 플레이리스트에 놓는 순간을 요술램프 효과로 보여 주는 마이크로 인터랙션. Figma로 디자인하고 ProtoPie의 Chain, Range, Variable, Formula로 구현했습니다.', tags: ['인터랙션 디자인', '프로토타이핑', 'Figma'], href: 'https://cloud.protopie.io/p/2680082691e10a2d4a105a79', hrefLabel: '프로토타입 열기', imgs: ['spotify-01-improved', 'spotify-02-process'], paper: '#9be3b0' },
          { id: 'jarvis', cat: 'ai', paper: '#e6d6a8', t: 'JARVIS', k: 'macOS AI 음성 비서', d: '말로 부르면 깨어나 캘린더, 메일, 메모, 브라우저, 음악을 대신 다뤄 주는 맥 전용 음성 비서. 대시보드와 음성 흐름까지 직접 설계했습니다.', tags: ['AI 에이전트 설계', 'Python'] },
          { id: 'localai', cat: 'ai', paper: '#c9d3e6', t: 'Local AI Smart Assistant', k: '로컬 우선 AI 비서', d: '내 맥 안에서만 도는 AI 비서 런타임. 메일, 일정, 알림을 로컬 모델로 처리하고, 권한이 없을 때는 안전하게 물러나도록 경계를 설계했습니다.', tags: ['AI 에이전트 설계', 'Python'] },
          { id: 'lecture', cat: 'edu', paper: '#f0c9a0', t: 'Claude Code 입문 특강', k: '여름방학 특강 · 직접 진행', d: '개발자가 아니어도 Claude Code로 자기 분야의 일을 맡길 수 있게 돕는 2차시 과정을 직접 기획하고 진행했습니다. 진행 대본을 쓰고, 트렌드를 From, Trend, To로 분석해 컨셉까지 뽑는 실습용 에이전트 6종을 묶어 나눠 주었습니다.', tags: ['교육 설계', 'Claude Code', 'AI 에이전트 설계'] },
          { id: 'hub', cat: 'edu', paper: '#d7c7ef', t: '스마트 인터랙션 디자인 제출 허브', k: '2026년 2학기 TA · 운영 도구', d: '스마트 인터랙션 디자인 수업의 TA로 일하며 만든 허브. 학생들이 낸 결과물 링크를 한 화면에서 열어 보고, 교수자 모드에서는 판단 기준을 옆에 두고 채점 내용을 적습니다. 실명과 성적은 저장소 밖에 두도록 설계했습니다.', tags: ['UX 설계', '서비스 설계'], href: 'https://github.com/KIKI0715/sid-hub' },
          { id: 'kit', cat: 'edu', paper: '#bfe0ea', t: '실습 아카이브 키트', k: '2026년 2학기 TA · 수강생용 템플릿', d: '같은 수업의 수강생을 위해 만든 것으로, 코드와 터미널 없이 Claude에게 말로 시켜 실습 97개를 자기 웹사이트에 올리게 해 주는 시작 키트와 안내서. 수강생이 막히는 지점을 줄이려고 만들었습니다.', tags: ['교육 설계', 'Claude Code'], href: 'https://github.com/KIKI0715/si-setup' },
          { id: 'blog', cat: 'ai', paper: '#e9e2cf', t: 'AI 대화 블로그 자동화', k: '모바일 우선 플랫폼', d: 'AI와 나눈 대화를 저장하고, 다듬어진 글로 바꾼 뒤 바로 발행하는 플랫폼. 대화가 글이 되는 흐름을 처음부터 끝까지 설계했습니다.', tags: ['서비스 설계', 'Claude', 'Flutter', 'Node.js'] },
          { id: 'emberfall', cat: 'ai', paper: '#ff8a3c', t: 'Emberfall Saga', k: '플레이하는 포트폴리오', d: '지금 이 페이지. 소개를 읽는 대신 직접 플레이하며 발견하게 만든 3인칭 액션 포트폴리오로, AI와 대화하며 기획, 연출, 구현했습니다.', tags: ['인터랙션 디자인', 'three.js', 'Claude Code'] },
          { id: 'lg', cat: 'design', paper: '#3a4152', t: 'LG 산학협력 프로젝트', k: '산학협력 · 비공개', d: '기업과 함께한 산학협력 프로젝트입니다. 보안 서약에 따라 세부 내용은 공개하지 않습니다.', tags: ['컨셉 디자인', '산학협력'] }
        ] }
      ] },
    { id: 'contact', label: '연락', place: '전령의 성', title: '전령을 보내려면',
      blocks: [
        { p: '함께 만들 일이 있다면 Behance나 GitHub로 찾아와 주세요.' },
        { kv: [['Behance', { href: 'https://www.behance.net/kinoeun', text: 'behance.net/kinoeun' }], ['GitHub', { href: 'https://github.com/kiki0715', text: 'github.com/kiki0715' }]] }
        /* 이메일을 넣으려면: ['Email', 'you@example.com'] 을 kv에 추가 */
      ] }
  ]
};
