import { reviseQuizStages } from './quiz-content.js'
import { nextReviewCount, choiceOrder, MAX_REVIEWS } from './quiz-review.js'
// 12종 감염병 × 3문항 = 36문항 퀴즈 퀘스트 + S코인 + 무지개 12단계 그래프 + 2줄 상장
// + 보건왕 축포·풍선·효과음 + 코인 주머니(고유 꽃 아이콘) + 실시간 순위

import { getFlowerSvg } from './flower-icons.js'

const RAINBOW_BAR_GRADIENTS = [
  'linear-gradient(180deg, #ff6b6b 0%, #ef4444 100%)',
  'linear-gradient(180deg, #fb923c 0%, #f97316 100%)',
  'linear-gradient(180deg, #fbbf24 0%, #f59e0b 100%)',
  'linear-gradient(180deg, #a3e635 0%, #65a30d 100%)',
  'linear-gradient(180deg, #34d399 0%, #10b981 100%)',
  'linear-gradient(180deg, #2dd4bf 0%, #0d9488 100%)',
  'linear-gradient(180deg, #38bdf8 0%, #0284c7 100%)',
  'linear-gradient(180deg, #60a5fa 0%, #2563eb 100%)',
  'linear-gradient(180deg, #818cf8 0%, #4f46e5 100%)',
  'linear-gradient(180deg, #a78bfa 0%, #7c3aed 100%)',
  'linear-gradient(180deg, #e879f9 0%, #c026d3 100%)',
  'linear-gradient(180deg, #fb7185 0%, #e11d48 100%)',
]

export const QUIZ_STAGES = [
  {
    id: 'flu',
    name: '인플루엔자',
    questions: [
      {
        q: '인플루엔자의 원인 병원체와 주요 전파 경로로 옳은 것은?',
        choices: ['인플루엔자 바이러스 · 호흡기 비말 및 오염된 손', '백일해균 · 오염된 식수 섭취', '연쇄상구균 · 모기 매개 전파', '결핵균 · 혈액 직접 접촉'],
        answer: 0,
        explain: '인플루엔자는 인플루엔자 바이러스가 원인이며 주로 기침·재채기 등 호흡기 비말과 오염된 손·표면을 통해 전파됩니다.',
      },
      {
        q: '일반 감기나 백일해와 비교할 때 인플루엔자에서 함께 살필 주요 관찰 단서는?',
        choices: ['손바닥과 발바닥의 물집', '기침과 함께 갑작스러운 고열·근육통 등 전신 증상', '눈과 피부가 노래지는 황달', '귀밑샘이 붓고 씹을 때 심한 통증'],
        answer: 1,
        explain: '인플루엔자는 호흡기 증상(기침·인후통)뿐 아니라 갑작스러운 발열과 근육통 같은 전신 증상을 함께 관찰하는 것이 중요합니다.',
      },
      {
        q: '교실에서 인플루엔자 의심 증상 학생이 늘었을 때 가장 적절한 예방·보고 행동은?',
        choices: ['증상만으로 확진 이름을 단정해 반 단톡방에 올린다', '특정 학생을 비난하며 교실 출입을 막는다', '관찰 사실을 보건교사에게 보고하고 손씻기·기침예절·환기를 실천한다', '해열제를 친구끼리 임의로 나누어 먹는다'],
        answer: 2,
        explain: '낙인을 방지하면서 관찰한 증상 사실을 보건교사에게 보고하고 손씻기·기침예절·주기적 환기를 함께 실천합니다.',
      },
    ],
  },
  {
    id: 'pertussis',
    name: '백일해',
    questions: [
      {
        q: '백일해의 원인 병원체와 현미경 관찰 특징으로 옳은 것은?',
        choices: ['바퀴 모양의 로타바이러스', '그람 염색에서 관찰되는 세균인 백일해균(Bordetella pertussis)', '사슬 모양의 A군 연쇄상구균', '외피가 있는 수두 바이러스'],
        answer: 1,
        explain: '백일해는 세균인 백일해균(Bordetella pertussis)에 의해 발생하며 호흡기 분비물로 전파됩니다.',
      },
      {
        q: '백일해를 초기 증상만으로 일반 감기와 구별하기 어려운 이유와 추가 관찰 단서는?',
        choices: ['초기에는 콧물·가벼운 기침으로 시작해 점차 발작적인 기침이나 기침 후 구토가 이어질 수 있어서', '처음부터 심한 황달만 나타나서', '발진이 손발에만 생겨서', '증상이 하루 만에 완전히 사라져서'],
        answer: 0,
        explain: '백일해는 처음엔 감기처럼 보일 수 있으나 발작적인 기침이 오래 이어지거나 기침 후 구토가 동반될 수 있어 경과 관찰이 중요합니다.',
      },
      {
        q: '백일해 예방과 학교·가정 대응으로 옳은 것은?',
        choices: ['세균 질환이므로 손씻기와 기침예절은 필요 없다', '예방접종력을 확인하고 오래 지속되는 발작성 기침은 의료진 진료를 안내한다', '기침이 심해도 단체 합창 활동을 그대로 진행한다', '학생 실습생이 직접 항생제를 처방한다'],
        answer: 1,
        explain: '기침예절과 예방접종력을 확인하고 의심 증상 시 보건교사 보고 및 의료진 진료를 안내합니다.',
      },
    ],
  },
  {
    id: 'measles',
    name: '홍역',
    questions: [
      {
        q: '홍역의 전파 특성으로 접촉 환경 확인이 특히 중요한 이유는?',
        choices: ['음식물로만 전파되기 때문', '공기 전파가 가능하여 전염력이 매우 높기 때문', '토양 속 포자로만 감염되기 때문', '사람 간 전파가 전혀 없기 때문'],
        answer: 1,
        explain: '홍역 바이러스는 공기 전파가 가능할 정도로 전파력이 높아 접촉 환경과 예방접종력 확인이 매우 중요합니다.',
      },
      {
        q: '홍역 의심 사례에서 피부 발진 외에 함께 연결해 관찰할 증상 조합은?',
        choices: ['발열 · 기침 · 콧물 · 결막염과 발진의 발생 순서', '심한 설사와 탈수만 단독 발생', '귀밑샘 부종만 단독 발생', '딸기혀와 손톱 빠짐만 발생'],
        answer: 0,
        explain: '홍역은 발열, 기침, 콧물, 결막염 등 호흡기·점막 증상과 발진이 나타나는 순서를 함께 살펴봅니다.',
      },
      {
        q: '생활관에서 발열과 발진을 호소하는 학생을 발견했을 때 우선 행동은?',
        choices: ['공용 물건을 계속 함께 쓰게 한다', '예방접종력과 동반 증상을 살피고 즉시 교사·의료진에게 보고해 안내를 따른다', '연고를 임의로 발라 주고 숨긴다', '수두라고 단정하고 자가 격리만 지시한다'],
        answer: 1,
        explain: '발진 질환은 육안만으로 단정하지 않고 동반 증상·접촉 환경·예방접종력을 확인해 교사와 의료진에게 즉시 알립니다.',
      },
    ],
  },
  {
    id: 'varicella',
    name: '수두',
    questions: [
      {
        q: '수두의 원인 병원체와 주요 전파 경로는?',
        choices: ['수두·대상포진 바이러스(VZV) · 호흡기 전파 및 수포액 직접 접촉', '노로바이러스 · 오염된 굴 섭취', '결핵균 · 오염된 주사기', '엔테로바이러스 · 모기 물림'],
        answer: 0,
        explain: '수두는 수두·대상포진 바이러스(VZV)가 원인이며 호흡기 분비물과 물집(수포액) 직접 접촉으로 전파될 수 있습니다.',
      },
      {
        q: '홍역이나 수족구병과 비교할 때 수두 피부 병변의 대표적인 관찰 단서는?',
        choices: ['통증 없는 노란 황달만 나타남', '가려움을 동반한 물집(수포)과 여러 단계의 피부 병변이 함께 관찰됨', '발바닥에만 반점이 1개 생김', '피부 변화 없이 기침만 2주 지속됨'],
        answer: 1,
        explain: '수두는 가려움을 동반한 물집성 발진과 반점·구진·수포·가피 등 서로 다른 단계의 병변이 함께 보이는 특징이 있습니다.',
      },
      {
        q: '수두 의심 물집이 있는 학생을 도울 때 지켜야 할 예방 수칙은?',
        choices: ['물집을 손으로 터뜨려 소독한다', '병변(수포액) 직접 접촉을 피하고 손위생 후 보건교사에게 알린다', '수건을 친구들과 함께 사용한다', '가려워도 긁도록 권장한다'],
        answer: 1,
        explain: '수포액과의 직접 접촉을 피하고 개인 물품을 구분하며 보건교사·의료진의 등교 및 진료 안내를 따릅니다.',
      },
    ],
  },
  {
    id: 'covid',
    name: '코로나19',
    questions: [
      {
        q: '코로나19의 원인 병원체 이름으로 옳은 것은?',
        choices: ['SARS-CoV-2 바이러스', 'A형간염 바이러스(HAV)', '마이코박테리움 투베르쿨로시스', '보르데텔라 퍼투시스'],
        answer: 0,
        explain: '코로나19는 코로나바이러스 계열인 SARS-CoV-2 바이러스 감염에 의해 발생합니다.',
      },
      {
        q: '코로나19와 인플루엔자를 증상만으로 확실히 구분하기 어려운 이유는?',
        choices: ['두 질환 모두 증상이 전혀 없기 때문', '발열·기침·인후통·근육통·피로 등 호흡기 및 전신 증상이 서로 많이 겹치기 때문', '둘 다 황달만 일으키기 때문', '둘 다 세균 질환이기 때문'],
        answer: 1,
        explain: '코로나19와 인플루엔자는 발열·기침·인후통·근육통 등 공통 증상이 많아 노출 상황과 의료기관 검사 확인이 함께 필요합니다.',
      },
      {
        q: '밀폐된 교실에서 호흡기 입자 전파를 줄이기 위한 핵심 환경·위생 수칙은?',
        choices: ['창문을 하루 종일 닫아 둔다', '주기적인 실내 환기, 올바른 손씻기, 기침예절 실천', '공용 컵으로 물을 마신다', '아픈 친구의 이름을 칠판에 적어 공개한다'],
        answer: 1,
        explain: '호흡기 입자 전파 질환은 밀폐 환경에서 위험이 커지므로 주기적 환기, 손씻기, 기침예절이 핵심 예방 행동입니다.',
      },
    ],
  },
  {
    id: 'tuberculosis',
    name: '결핵',
    questions: [
      {
        q: '결핵의 원인 병원체와 형태적 특징으로 옳은 것은?',
        choices: ['막대 모양의 세균인 결핵균(Mycobacterium tuberculosis)', '바퀴 모양의 로타바이러스', '공 모양의 노로바이러스', '나선형의 기생충'],
        answer: 0,
        explain: '결핵은 막대 모양의 세균인 결핵균(Mycobacterium tuberculosis)이 공기 중으로 배출·흡입되어 감염될 수 있습니다.',
      },
      {
        q: '일반 감기와 구별하여 결핵 검진·진료를 안내해야 하는 주요 관찰 단서는?',
        choices: ['하루 재채기 후 바로 호전됨', '2주 이상 오래 지속되는 기침·가래와 야간 발한, 체중 감소 및 접촉력', '식후 일시적인 트림', '운동 직후 10분간의 갈증'],
        answer: 1,
        explain: '오래 지속되는 기침과 가래, 야간 발한, 체중 감소, 접촉력을 함께 확인하며 잠복결핵과 활동성 결핵도 구분해 이해합니다.',
      },
      {
        q: '학교에서 결핵 접촉자 검진이나 관리가 필요할 때 올바른 태도는?',
        choices: ['소문을 내어 대상 학생을 고립시킨다', '환기와 기침예절을 지키고 보건교사 및 보건당국의 공식 검진 안내를 따른다', '증상이 없으면 검진 안내를 무시한다', '민간요법으로 자체 치료한다'],
        answer: 1,
        explain: '낙인을 예방하고 실내 환기·기침예절을 실천하며 접촉자 검진은 보건당국과 학교 보건실의 공식 안내를 따릅니다.',
      },
    ],
  },
  {
    id: 'scarlet',
    name: '성홍열',
    questions: [
      {
        q: '성홍열의 원인 병원체로 광학현미경에서 사슬 모양 배열이 관찰되는 세균은?',
        choices: ['A군 베타용혈성 연쇄상구균(Streptococcus pyogenes)', '인플루엔자 바이러스', '수두 바이러스', 'A형간염 바이러스'],
        answer: 0,
        explain: '성홍열은 세균인 A군 연쇄상구균(Streptococcus pyogenes)에 의해 발생합니다.',
      },
      {
        q: '발진만 보고 홍역·수두로 단정하지 않고 성홍열에서 함께 관찰해야 할 특징적 단서는?',
        choices: ['발열·심한 인후통과 함께 나타나는 잔잔한 발진 및 딸기 모양 혀 변화', '심한 물설사와 탈수만 발생', '귀밑샘만 붓고 열은 전혀 없음', '눈동자가 노래지는 황달'],
        answer: 0,
        explain: '성홍열은 발열, 인후통과 함께 작은 발진과 혀의 변화(딸기혀 등)를 함께 관찰하며 의료진 진료로 정확히 구분합니다.',
      },
      {
        q: '성홍열 의심 학생에 대한 학교 보건 대응으로 적절한 것은?',
        choices: ['손씻기·기침예절을 지키고 진료 및 등교 기준을 의료진·교사에게 확인한다', '바이러스 질환이라 치료가 전혀 없다고 안내한다', '물집을 바늘로 터뜨린다', '개인 식기를 친구들과 돌려 쓴다'],
        answer: 0,
        explain: '호흡기 분비물·접촉 전파를 막기 위해 손씻기·기침예절을 실천하고 치료 및 등교 기준은 의료진과 교사에게 확인합니다.',
      },
    ],
  },
  {
    id: 'mumps',
    name: '유행성이하선염(볼거리)',
    questions: [
      {
        q: '유행성이하선염(볼거리)에서 주로 붓고 통증이 나타나는 관찰 부위는?',
        choices: ['손바닥과 발가락 사이', '귀밑샘(이하선) 부위의 부종과 씹을 때 통증', '무릎 관절의 물집', '눈 흰자위의 황달'],
        answer: 1,
        explain: '유행성이하선염은 발열과 함께 귀밑샘(침샘)이 붓고 음식을 씹거나 삼킬 때 통증이 나타나는 것이 주요 단서입니다.',
      },
      {
        q: '유행성이하선염 바이러스의 주요 전파 경로는?',
        choices: ['침과 호흡기 분비물, 밀접 접촉', '모기나 진드기 매개', '흙먼지 흡입', '자외선 노출'],
        answer: 0,
        explain: '침과 호흡기 분비물, 밀접 접촉이나 오염된 식기 공유 등을 통해 전파될 수 있습니다.',
      },
      {
        q: '볼거리가 의심되는 상황에서 실천할 올바른 예방 행동은?',
        choices: ['음료수 병과 수저를 친구들과 나눠 쓴다', '부은 귀밑을 세게 주무른다', '개인 식기를 구분해 사용하고 손씻기·기침예절 실천 후 진료를 안내한다', '아무에게도 알리지 않고 참는다'],
        answer: 2,
        explain: '예방접종력을 확인하고 손씻기·기침예절을 지키며 개인 식기·물품을 함께 사용하지 않고 의료진 진료를 받도록 안내합니다.',
      },
    ],
  },
  {
    id: 'hfmd',
    name: '수족구병',
    questions: [
      {
        q: '수족구병의 주요 원인 병원체군으로 옳은 것은?',
        choices: ['엔테로바이러스군(콕사키바이러스, 엔테로바이러스 A71 등)', '결핵균', '백일해균', 'A군 연쇄상구균'],
        answer: 0,
        explain: '수족구병은 콕사키바이러스나 엔테로바이러스 A71 등 다양한 엔테로바이러스에 의해 발생합니다.',
      },
      {
        q: '수두의 전신 물집과 비교할 때 수족구병에서 중요하게 살필 병변 위치와 추가 단서는?',
        choices: ['머리카락 속 비듬만 확인', '손·발·입안의 수포성 발진 위치와 입안 통증으로 인한 수분·음식 섭취량 감소 여부', '귀밑샘 부종만 확인', '2주 이상 야간 발한만 확인'],
        answer: 1,
        explain: '손·발·입안의 병변 분포와 함께 입안 통증 때문에 잘 먹지 못해 생기는 탈수 위험을 함께 살피는 것이 중요합니다.',
      },
      {
        q: '수족구병 전파를 막기 위한 위생 관리로 옳은 것은?',
        choices: ['대변·침·수포액·오염된 손과 생활도구로 전파되므로 비누로 꼼꼼히 손을 씻고 공용 물품을 소독한다', '알코올 손소독제만 쓰면 비누 손씻기는 전혀 필요 없다', '수포를 터뜨려 공용 수건으로 닦는다', '증상이 심해도 영유아와 밀접 접촉한다'],
        answer: 0,
        explain: '비누와 흐르는 물로 손을 깨끗이 씻고 장난감·생활도구를 청결히 관리하며 단체생활 여부는 의료진·교사에게 확인합니다.',
      },
    ],
  },
  {
    id: 'norovirus',
    name: '노로바이러스 감염증',
    questions: [
      {
        q: '겨울철에도 집단 발생이 잦은 노로바이러스 감염증의 주요 증상과 전파 경로는?',
        choices: ['기침·딸기혀 · 공기 전파', '구토·설사·복통·발열 · 오염된 음식·물이나 환자 구토물·분변에 오염된 손·표면', '귀밑샘 부종 · 모기 전파', '황달 단독 · 혈액 전파'],
        answer: 1,
        explain: '노로바이러스는 오염된 음식·물 섭취뿐 아니라 환자의 구토물이나 대변으로 오염된 손과 환경 표면을 통해서도 쉽게 전파됩니다.',
      },
      {
        q: '급식·생활관에서 구토와 설사 환자가 발생했을 때 함께 확인해야 할 역학적 단서는?',
        choices: ['최근 좋아하는 음악 장르', '증상 시작 시점, 함께 섭취한 음식·물, 주변 동일 증상자 유무와 탈수 징후', '시력 검사 결과', '손톱 길이'],
        answer: 1,
        explain: '구토·설사의 시작 시점과 공동 섭취 음식, 주변 발생 상황, 수분 섭취·탈수 단서를 함께 파악해 보고합니다.',
      },
      {
        q: '노로바이러스 예방을 위한 핵심 위생 수칙으로 가장 적절한 것은?',
        choices: ['비누로 30초 이상 흐르는 물에 손씻기, 음식 충분히 익혀 먹기, 구토물 안전 소독 지침 준수', '굴·조개류를 날것으로 단체 시식하기', '구토물을 맨손과 마른 빗자루로 쓸어내기', '설사 증상이 있어도 조리 실습에 참여하기'],
        answer: 0,
        explain: '비누 손씻기와 가열 조리가 필수이며 구토물 처리는 보호구를 갖춘 담당자의 안전한 소독 지침을 따릅니다.',
      },
    ],
  },
  {
    id: 'rotavirus',
    name: '그룹 A형 로타바이러스 감염증',
    questions: [
      {
        q: '전자현미경에서 바퀴(wheel) 모양 입자로 관찰되는 그룹 A형 로타바이러스가 특히 주의되는 대상과 증상은?',
        choices: ['영유아의 구토·물 같은 설사와 이로 인한 탈수 위험', '성인의 만성 요통', '청소년의 손발톱 무좀', '고령자의 난청'],
        answer: 0,
        explain: '로타바이러스 감염증은 영유아에게 구토, 발열, 물 같은 설사를 일으켜 빠른 탈수로 이어질 수 있으므로 세심한 관찰이 필요합니다.',
      },
      {
        q: '영유아 설사 질환에서 탈수 여부를 파악하기 위해 우선 관찰할 단서는?',
        choices: ['머리카락 색깔', '먹고 마시는 양, 소변량(기저귀 젖는 횟수) 감소, 입마름·처짐 여부', '신발 크기', '목소리 톤'],
        answer: 1,
        explain: '수분 섭취량과 소변량 감소, 기력 저하 등 탈수 단서를 먼저 살피고 의심 시 즉시 진료를 안내합니다.',
      },
      {
        q: '로타바이러스와 노로바이러스 비교 및 예방법으로 옳은 것은?',
        choices: ['증상이 겹칠 수 있어 설사만으로 단정하지 않으며, 로타바이러스는 국가예방접종 대상 백신이 있다', '두 질환 모두 예방접종이 전혀 없고 손씻기도 무의미하다', '로타바이러스는 세균이므로 항생제로 예방한다', '기저귀 교체 후 손을 씻지 않아도 된다'],
        answer: 0,
        explain: '두 질환은 구토·설사 증상이 겹칠 수 있으며, 비누 손씻기·환경 위생과 함께 로타바이러스 예방접종 여부를 확인합니다.',
      },
    ],
  },
  {
    id: 'hepatitis-a',
    name: 'A형간염',
    questions: [
      {
        q: 'A형간염의 원인 병원체와 주요 전파 경로는?',
        choices: ['A형간염 바이러스(HAV) · 주로 분변에 오염된 물·음식 섭취 또는 밀접 접촉', '결핵균 · 공기 흡입', '백일해균 · 기침 비말', '수두 바이러스 · 수포 접촉'],
        answer: 0,
        explain: 'A형간염 바이러스(HAV)는 주로 오염된 물이나 음식을 섭취하거나 환자와의 밀접 접촉 과정에서 전파됩니다.',
      },
      {
        q: '단순 위장관염과 비교할 때 A형간염에서 추가로 연결해 살펴야 할 특징적 전신·관찰 단서는?',
        choices: ['피로·식욕부진·복통에 이어 눈 흰자위나 피부가 노래지는 황달과 진한 소변 색 변화', '발작성 기침 후 구토만 발생', '손발바닥 수포만 발생', '딸기혀만 발생'],
        answer: 0,
        explain: '초기 발열·피로·식욕부진·복통 뒤 눈·피부의 황달이나 소변 색 변화가 동반되는지 함께 관찰합니다.',
      },
      {
        q: 'A형간염을 예방하기 위한 일상 실천으로 옳은 것은?',
        choices: ['비누로 손씻기, 끓인 물과 충분히 익힌 음식 섭취, 위생적인 조리 및 예방접종 확인', '출처 불명의 약수터 물을 끓이지 않고 마시기', '익히지 않은 조개류를 상온 보관 후 섭취하기', '식사 전 손씻기 생략하기'],
        answer: 0,
        explain: '올바른 손씻기, 안전한 물·음식 섭취, 위생 관리 실천과 함께 의료진을 통한 예방접종 확인이 도움이 됩니다.',
      },
    ],
  },
]

reviseQuizStages(QUIZ_STAGES)

export const STAGE_AWARDS = [
  { stage: 3, icon: '🥉', title: '도전왕' },
  { stage: 6, icon: '🥈', title: '탐구왕' },
  { stage: 9, icon: '🥇', title: '수호천사' },
  { stage: 12, icon: '👑', title: '보건왕' },
]

const PROGRESS_LABELS = [
  '미완료', '브론즈', '브론즈', '도전왕', '실버', '실버',
  '탐구왕', '골드', '골드', '수호천사', '마스터', '마스터', '보건왕',
]

export const quizProgressLabel = (completedStages) => PROGRESS_LABELS[completedStages] ?? PROGRESS_LABELS[0]

// Web Audio synthesizer for coin chime & 12-stage victory fanfare (no external audio files needed)
export function playQuizSound(kind = 'coin', muted = false) {
  if (muted) return
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  if (!AudioCtx) return
  try {
    const ctx = new AudioCtx()
    const now = ctx.currentTime

    const tone = (freq, start, dur, type = 'triangle', gainVal = 0.14) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = type
      osc.frequency.setValueAtTime(freq, now + start)
      gain.gain.setValueAtTime(0.001, now + start)
      gain.gain.exponentialRampToValueAtTime(gainVal, now + start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + start)
      osc.stop(now + start + dur + 0.03)
    }

    if (kind === 'coin') {
      tone(987.77, 0, 0.09, 'sine', 0.12) // B5
      tone(1318.51, 0.08, 0.22, 'sine', 0.14) // E6
    } else if (kind === 'stage') {
      tone(523.25, 0, 0.12, 'triangle', 0.13)
      tone(659.25, 0.1, 0.12, 'triangle', 0.13)
      tone(783.99, 0.2, 0.26, 'triangle', 0.16)
    } else if (kind === 'fanfare') {
      // Celebratory 12-stage completion fanfare!
      const notes = [
        [523.25, 0.0, 0.14],   // C5
        [659.25, 0.14, 0.14],  // E5
        [783.99, 0.28, 0.14],  // G5
        [1046.5, 0.44, 0.30],  // C6
        [783.99, 0.78, 0.12],  // G5
        [1046.5, 0.92, 0.55],  // C6 grand chord
        [1318.51, 0.92, 0.55], // E6
      ]
      for (const [f, s, d] of notes) tone(f, s, d, 'triangle', 0.15)
    }
    setTimeout(() => ctx.close().catch(() => {}), 2000)
  } catch {
    // Ignore audio policy restrictions if triggered without gesture
  }
}

export function launchConfettiCannon(hostEl = document.body) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const overlay = document.createElement('div')
  overlay.className = 'quiz-confetti-overlay'
  overlay.setAttribute('aria-hidden', 'true')

  const colors = ['#f43f5e', '#3b82f6', '#eab308', '#10b981', '#a855f7', '#fb923c', '#ec4899']
  for (let i = 0; i < 84; i++) {
    const p = document.createElement('span')
    p.className = 'confetti-piece'
    const left = Math.random() * 100
    const delay = Math.random() * 0.45
    const dur = 1.9 + Math.random() * 1.4
    const drift = (Math.random() - 0.5) * 220
    const rot = Math.floor(Math.random() * 720)
    p.style.left = `${left}%`
    p.style.backgroundColor = colors[i % colors.length]
    p.style.animationDelay = `${delay}s`
    p.style.animationDuration = `${dur}s`
    p.style.setProperty('--drift', `${drift}px`)
    p.style.setProperty('--rot', `${rot}deg`)
    overlay.append(p)
  }

  // Rising celebratory balloons for 보건왕!
  const balloonColors = ['#ff6b6b', '#fb923c', '#facc15', '#34d399', '#38bdf8', '#a855f7', '#f472b6']
  for (let i = 0; i < 18; i++) {
    const b = document.createElement('span')
    b.className = 'balloon-piece'
    b.style.left = `${4 + (i * 5.2) + Math.random() * 3}%`
    b.style.backgroundColor = balloonColors[i % balloonColors.length]
    b.style.animationDelay = `${Math.random() * 0.7}s`
    b.style.animationDuration = `${2.6 + Math.random() * 1.4}s`
    overlay.append(b)
  }

  hostEl.append(overlay)
  setTimeout(() => overlay.remove(), 4400)
}

export function initQuizQuest({
  getClassProfile,
  getGroup,
  getSession,
  isServerConnected,
  apiRequest,
  notify,
}) {
  const root = document.querySelector('#view-quiz')
  if (!root) return { refresh() {}, stopPolling() {} }

  const $q = (sel) => root.querySelector(sel)
  let activeStageIdx = 0
  let soundMuted = false
  let rankingRequest = 0
  let rankingUser = null
  let rankingStatus = 'loading'
  let leaderboardData = { rankings: [], teamMembers: [] }
  let reviewBusy = false
  let reviewReady = !isServerConnected()
  let state = {
    reviewCount: 0,
    bestCoins: 0,
    coins: 0,
    cleared: {}, // stageId -> { score: 3, earnedCoins: number }
    answers: {}, // `${stageId}:${qIdx}` -> { selected: number, correct: boolean, attempts: number }
    celebrated12: false,
  }

  function storageKey() {
    const uid = getSession()?.user?.uid || 'guest'
    return `hq-quiz-quest-v4:${uid}`
  }

  function loadQuizState() {
    state = { reviewCount: 0, bestCoins: 0, coins: 0, cleared: {}, answers: {}, celebrated12: false }
    try {
      const uid = getSession()?.user?.uid || 'guest'
      const saved = JSON.parse(localStorage.getItem(storageKey()) || localStorage.getItem(`hq-quiz-quest-v3:${uid}`) || 'null')
      if (saved && typeof saved === 'object') {
        state = {
          reviewCount: Math.max(0, Math.min(MAX_REVIEWS, Number(saved.reviewCount || 0))),
          bestCoins: Number(saved.bestCoins || saved.coins || 0),
          coins: Number(saved.coins || 0),
          cleared: saved.cleared && typeof saved.cleared === 'object' ? saved.cleared : {},
          answers: saved.answers && typeof saved.answers === 'object' ? saved.answers : {},
          celebrated12: Boolean(saved.celebrated12),
          reviewHistory: Array.isArray(saved.reviewHistory) ? saved.reviewHistory : [],
        }
      }
    } catch {}
  }

  function saveQuizState() {
    state.bestCoins = Math.max(state.bestCoins || 0, state.coins || 0)
    try {
      localStorage.setItem(storageKey(), JSON.stringify(state))
    } catch {}
  }

  const completedCount = () => Object.keys(state.cleared).length
  const totalCorrectCount = () => Object.values(state.answers).filter((a) => a?.correct).length
  const myFlowerAlias = () => getClassProfile()?.alias || '해바라기'

  async function syncQuizToServer() {
    if (!isServerConnected()) return
    const clearedIds = Object.keys(state.cleared)
    const count = clearedIds.length
    const team = getGroup() || ''
    const label = quizProgressLabel(count)
    const summary = `퀴즈 성취: ${count}/12단계 완료 · ${state.coins}코인 획득${count ? ` · ${label}` : ''}`
    try {
      await apiRequest('records', {
        method: 'POST',
        body: {
          kind: 'quiz',
          disease: QUIZ_STAGES[activeStageIdx]?.name || '감염병 퀴즈',
          group: team,
          content: summary,
          meta: {
            completedStages: count,
            coins: state.coins,
            correctCount: totalCorrectCount(),
            clearedIds,
          },
        },
      })
    } catch {
      // Non-blocking sync
    }
  }

  async function fetchLeaderboard() {
    const userUid = getSession()?.user?.uid
    if (rankingUser !== userUid) {
      rankingUser = userUid
      leaderboardData = { rankings: [], teamMembers: [] }
    }
    const request = ++rankingRequest
    if (!isServerConnected()) {
      leaderboardData = { rankings: [], teamMembers: [] }
      rankingStatus = 'offline'
      renderCompetitionSection()
      return
    }

    rankingStatus = 'loading'
    renderCompetitionSection()
    const isCurrent = () => request === rankingRequest && getSession()?.user?.uid === userUid
    try {
      const profile = getClassProfile()
      const q = profile?.classNumber ? `?grade=${profile.grade || 2}&class=${profile.classNumber}` : ''
      const data = await apiRequest(`quiz-leaderboard${q}`)
      if (!isCurrent()) return
      if (!Array.isArray(data?.rankings)) throw new Error('Invalid rankings')
      leaderboardData = data
      rankingStatus = 'ready'
    } catch {
      if (!isCurrent()) return
      rankingStatus = 'error'
    }
    renderCompetitionSection()
  }

  function renderReviewButton() {
    const button = $q('#quiz-reset-review')
    if (!button) return
    button.textContent = `복습 ${state.reviewCount}/${MAX_REVIEWS}회 · 다시 풀기`
    button.disabled = reviewBusy || !reviewReady || state.reviewCount >= MAX_REVIEWS
    button.title = state.reviewCount >= MAX_REVIEWS ? '복습 3회를 모두 사용했습니다. 풀이와 해설은 계속 볼 수 있어요.' : '처음 풀이 후 최대 3회 복습할 수 있어요.'
  }

  function renderTop12Graph() {
    renderReviewButton()
    const done = completedCount()
    const pct = Math.round((done / 12) * 100)

    $q('#quiz-coin-count').textContent = `${state.coins}`
    $q('#quiz-stage-summary').textContent = `📍 현재 성취: ${done} / 12단계 (${pct}%)`
    $q('#quiz-current-award').textContent = done
      ? `🎯 현재 칭호: ${quizProgressLabel(done)}`
      : '🎯 3단계 달성 시 도전왕 획득'

    // Render 12-stage interactive rainbow bar graph
    const graphHost = $q('#quiz-12stage-graph')
    graphHost.replaceChildren()
    QUIZ_STAGES.forEach((st, idx) => {
      const isCleared = Boolean(state.cleared[st.id])
      const isCurrent = idx === activeStageIdx
      const answeredInStage = [0, 1, 2].filter((qi) => state.answers[`${st.id}:${qi}`]?.correct).length
      const heightPct = isCleared ? 100 : Math.max(26, Math.round((answeredInStage / 3) * 88))
      const grad = RAINBOW_BAR_GRADIENTS[idx % RAINBOW_BAR_GRADIENTS.length]

      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = `quiz-stage-bar-btn ${isCleared ? 'is-cleared' : ''} ${isCurrent ? 'is-current' : ''}`
      btn.setAttribute('aria-pressed', String(isCurrent))
      btn.title = `${idx + 1}단계 · ${st.name} (${answeredInStage}/3 완료)`
      btn.innerHTML = `
        <span class="qs-bar-track">
          <span class="qs-bar-fill" style="height:${heightPct}%;background:${grad}"></span>
          <span class="qs-bar-badge">${isCleared ? '✓' : ''}</span>
        </span>
        <span class="qs-bar-num">${idx + 1}단계</span>
        <span class="qs-bar-name">${st.name}</span>
      `
      btn.addEventListener('click', () => {
        activeStageIdx = idx
        renderTop12Graph()
        renderActiveStageQuestions()
      })
      graphHost.append(btn)
    })

    // Render 4 Award Milestones strip (strictly 2 lines each, zero exclamation marks)
    const awardsHost = $q('#quiz-awards-strip')
    awardsHost.replaceChildren()
    for (const aw of STAGE_AWARDS) {
      const unlocked = done >= aw.stage
      const chip = document.createElement('div')
      chip.className = `quiz-award-chip ${unlocked ? 'unlocked' : 'locked'}`
      chip.innerHTML = `
        <span class="qa-icon">${aw.icon}</span>
        <div class="qa-two-lines">
          <strong>${aw.stage}단계</strong>
          <small>${aw.title}</small>
        </div>
      `
      awardsHost.append(chip)
    }
  }

  function renderActiveStageQuestions() {
    const stage = QUIZ_STAGES[activeStageIdx]
    const stageCleared = Boolean(state.cleared[stage.id])
    $q('#quiz-stage-heading').textContent = `${activeStageIdx + 1}단계 / 12단계 · ${stage.name} 퀴즈 (3문항)`
    $q('#quiz-stage-pill').textContent = stageCleared ? '🎉 이 단계 완주 (+보너스 획득)' : '3문항을 모두 맞히면 단계 완주!'

    const listHost = $q('#quiz-questions-list')
    listHost.replaceChildren()

    stage.questions.forEach((item, qIdx) => {
      const key = `${stage.id}:${qIdx}`
      const record = state.answers[key]
      const card = document.createElement('article')
      card.className = `quiz-q-card ${record?.correct ? 'is-correct' : ''}`

      const qTitle = document.createElement('h3')
      qTitle.textContent = `Q${qIdx + 1}. ${item.q}`
      card.append(qTitle)

      const choicesWrap = document.createElement('div')
      choicesWrap.className = 'quiz-choices-grid'

      choiceOrder(activeStageIdx * 3 + qIdx, state.reviewCount).forEach((cIdx, displayIdx) => {
        const choiceText = item.choices[cIdx]
        const cBtn = document.createElement('button')
        cBtn.type = 'button'
        cBtn.className = 'quiz-choice-btn'
        if (record) {
          if (cIdx === item.answer && record.correct) cBtn.classList.add('correct')
          else if (cIdx === record.selected && !record.correct) cBtn.classList.add('wrong')
        }
        cBtn.textContent = `${displayIdx + 1}. ${choiceText}`
        cBtn.disabled = Boolean(record?.correct)
        cBtn.addEventListener('click', () => handleAnswer(stage, qIdx, cIdx))
        choicesWrap.append(cBtn)
      })
      card.append(choicesWrap)

      if (record) {
        const fb = document.createElement('div')
        fb.className = `quiz-q-feedback ${record.correct ? 'ok' : 'retry'}`
        fb.textContent = record.correct
          ? `⭕ 정답입니다! ${item.explain}`
          : `❌ 다시 생각해 볼까요? 힌트: 공식 자료의 원인·관찰 단서·예방 원칙을 떠올려 보세요!`
        card.append(fb)
      }

      listHost.append(card)
    })

    // Stage nav footer buttons
    $q('#quiz-prev-stage').disabled = activeStageIdx === 0
    $q('#quiz-next-stage').disabled = activeStageIdx >= QUIZ_STAGES.length - 1
  }

  function handleAnswer(stage, qIdx, choiceIdx) {
    const item = stage.questions[qIdx]
    const key = `${stage.id}:${qIdx}`
    const prev = state.answers[key] || { attempts: 0 }
    if (prev.correct) return

    const attempts = prev.attempts + 1
    const isCorrect = choiceIdx === item.answer
    state.answers[key] = { selected: choiceIdx, correct: isCorrect, attempts }

    if (isCorrect) {
      const gained = attempts === 1 ? 15 : 10
      state.coins += gained
      playQuizSound('coin', soundMuted)

      // Check if all 3 questions in this stage are now correct
      const all3 = [0, 1, 2].every((i) => state.answers[`${stage.id}:${i}`]?.correct)
      if (all3 && !state.cleared[stage.id]) {
        state.cleared[stage.id] = { clearedAt: new Date().toISOString(), bonus: 25 }
        state.coins += 25
        saveQuizState()

        const totalDone = completedCount()
        if (totalDone === 12) {
          state.celebrated12 = true
          saveQuizState()
          playQuizSound('fanfare', soundMuted)
          launchConfettiCannon(document.body)
          const banner = $q('#quiz-finale-banner')
          if (banner) banner.hidden = false
          notify('🎊 축하합니다! 12종 감염병 36문항 전체 완주! 보건왕을 달성했습니다.')
        } else {
          playQuizSound('stage', soundMuted)
          const milestone = STAGE_AWARDS.find((a) => a.stage === totalDone)
          if (milestone) {
            notify(`${milestone.icon} 축하합니다! ${totalDone}단계 달성으로 ${milestone.title}을 획득했습니다. (+25 보너스 코인)`)
          } else {
            notify(`🎉 ${stage.name} 단계 완주! 보너스 +25코인을 획득했습니다. (${totalDone}/12단계)`)
          }
        }
        void syncQuizToServer()
      } else {
        saveQuizState()
      }
    } else {
      saveQuizState()
    }

    renderTop12Graph()
    renderActiveStageQuestions()
    renderCompetitionSection()
  }

  function renderCompetitionSection() {
    const myAlias = myFlowerAlias()
    const myTeam = getGroup() || '우리 모둠'
    const myDone = completedCount()
    const myCoins = state.coins

    // 1. Personal vs Whole Team Achievement Graph
    let members = leaderboardData.teamMembers?.length
      ? leaderboardData.teamMembers.map((m) => (m.isMe || m.alias === myAlias
        ? { ...m, completedStages: Math.max(m.completedStages, myDone), coins: Math.max(m.coins, myCoins), isMe: true }
        : m))
      : []

    if (!members.length) {
      const profile = getClassProfile()
      const baseAliases = profile?.teammates?.length
        ? profile.teammates.map((t) => t.alias)
        : [myAlias, '목련', '진달래', '벚꽃', '민들레'].filter((v, i, a) => a.indexOf(v) === i).slice(0, 5)
      members = baseAliases.map((alias) => ({
        alias,
        team: myTeam,
        completedStages: alias === myAlias ? myDone : 0,
        coins: alias === myAlias ? myCoins : 0,
        isMe: alias === myAlias,
      }))
    }

    const teamAvgStages = members.length
      ? (members.reduce((s, m) => s + m.completedStages, 0) / members.length).toFixed(1)
      : '0.0'

    $q('#quiz-team-chart-title').textContent = '💰 코인 주머니'
    const dualHost = $q('#quiz-dual-chart')
    dualHost.replaceChildren()

    members.forEach((m, idx) => {
      const pct = Math.round((m.completedStages / 12) * 100)
      const grad = RAINBOW_BAR_GRADIENTS[(idx * 2) % RAINBOW_BAR_GRADIENTS.length]
      const row = document.createElement('div')
      row.className = `quiz-member-bar-row ${m.isMe ? 'is-me' : ''}`
      row.innerHTML = `
        <div class="qmb-label">
          <strong class="qmb-flower-name">${getFlowerSvg(m.alias, 18)} <span>${m.alias}${m.isMe ? ' (나)' : ''}</span></strong>
          <span class="qmb-coin-stat">${m.completedStages}/12단계 · <span class="s-coin-icon sm" aria-hidden="true">S</span> ${m.coins}</span>
        </div>
        <div class="qmb-track">
          <div class="qmb-fill" style="width:${Math.max(4, pct)}%;background:${grad}"></div>
        </div>
      `
      dualHost.append(row)
    })

    // 2. Best saved attempt per student
    let list = [...(leaderboardData.rankings || [])]
    const existingMeIdx = list.findIndex((r) => r.isMe)
    if (existingMeIdx >= 0) {
      const myBest = list[existingMeIdx]
      if (myCoins > myBest.coins || (myCoins === myBest.coins && myDone > myBest.completedStages)) {
        list[existingMeIdx] = { ...list[existingMeIdx], completedStages: myDone, coins: myCoins, team: myTeam, isMe: true }
      }
    } else if (myCoins > 0 || myDone > 0) {
      list.push({ rank: 1, alias: myAlias, team: myTeam, completedStages: myDone, coins: myCoins, isMe: true })
    }
    list.sort((a, b) => (b.coins - a.coins) || (b.completedStages - a.completedStages))
    list.forEach((item, idx) => { item.rank = idx + 1 })

    const rankHost = $q('#quiz-leaderboard-list')
    rankHost.replaceChildren()

    if (!list.length) {
      const empty = document.createElement('p')
      empty.className = 'muted'
      empty.textContent = {
        offline: '로그인하면 저장된 학급 순위를 볼 수 있습니다.',
        loading: '저장된 학급 순위를 불러오고 있습니다.',
        error: '학급 순위를 불러오지 못했습니다. 순위 새로고침을 눌러 주세요.',
        ready: '아직 학급에 저장된 퀴즈 결과가 없습니다.',
      }[rankingStatus]
      rankHost.append(empty)
      return
    }

    for (const entry of list) {
      const medal = entry.rank === 1 ? '🥇 1위' : entry.rank === 2 ? '🥈 2위' : entry.rank === 3 ? '🥉 3위' : `${entry.rank}위`
      const li = document.createElement('div')
      li.className = `quiz-rank-item ${entry.isMe ? 'is-me' : ''} ${entry.rank <= 3 ? `top-${entry.rank}` : ''}`
      li.innerHTML = `
        <span class="qr-medal">${medal}</span>
        <span class="qr-alias">${getFlowerSvg(entry.alias, 17)} <span></span></span>
        <span class="qr-stats">
          <span class="qr-progress" title="${entry.completedStages}/12단계">${quizProgressLabel(entry.completedStages)}</span>
          <strong class="qr-coins"><span class="s-coin-icon sm" aria-hidden="true">S</span> <span>${entry.coins}</span></strong>
        </span>
      `
      li.querySelector('.qr-alias > span').textContent = entry.alias
      rankHost.append(li)
    }
  }

  // Controls
  $q('#quiz-prev-stage')?.addEventListener('click', () => {
    if (activeStageIdx > 0) {
      activeStageIdx--
      renderTop12Graph()
      renderActiveStageQuestions()
    }
  })

  $q('#quiz-next-stage')?.addEventListener('click', () => {
    if (activeStageIdx < QUIZ_STAGES.length - 1) {
      activeStageIdx++
      renderTop12Graph()
      renderActiveStageQuestions()
    }
  })

  $q('#quiz-sound-toggle')?.addEventListener('click', () => {
    soundMuted = !soundMuted
    $q('#quiz-sound-toggle').textContent = soundMuted ? '🔇 효과음 꺼짐' : '🔊 효과음 켜짐'
    $q('#quiz-sound-toggle').setAttribute('aria-pressed', String(!soundMuted))
  })

  $q('#quiz-celebrate-again')?.addEventListener('click', () => {
    playQuizSound('fanfare', soundMuted)
    launchConfettiCannon(document.body)
  })

  $q('#quiz-reset-review')?.addEventListener('click', async () => {
    if (reviewBusy || !reviewReady || state.reviewCount >= MAX_REVIEWS) return
    if (!Object.keys(state.answers).length) { notify('먼저 퀴즈를 풀어본 뒤 복습을 시작해 주세요.'); return }
    if (!window.confirm(`복습 ${state.reviewCount + 1}/3회를 시작할까요? 현재 풀이 표시는 지우고 최고 코인은 보존합니다.`)) return
    const uid = getSession()?.user?.uid
    reviewBusy = true
    renderReviewButton()
    try {
      let count = nextReviewCount(state.reviewCount)
      if (isServerConnected()) {
        const result = await apiRequest('quiz-review', { method: 'POST' })
        if (getSession()?.user?.uid !== uid) return
        count = result.reviewCount
      }
      state.bestCoins = Math.max(state.bestCoins || 0, state.coins)
      state.reviewHistory = [...(state.reviewHistory || []), { reviewCount: state.reviewCount, coins: state.coins, cleared: structuredClone(state.cleared), answers: structuredClone(state.answers), finishedAt: new Date().toISOString() }]
      state.reviewCount = count
      state.answers = {}; state.cleared = {}; state.coins = 0; state.celebrated12 = false
      saveQuizState()
      if ($q('#quiz-finale-banner')) $q('#quiz-finale-banner').hidden = true
      activeStageIdx = 0
      renderTop12Graph(); renderActiveStageQuestions(); renderCompetitionSection()
      notify(`복습 ${count}/3회를 시작합니다. 보기 순서가 달라졌습니다.`)
    } catch (error) { notify(error.message || '복습 횟수를 확인하지 못했습니다. 다시 시도해 주세요.') }
    finally { reviewBusy = false; renderReviewButton() }
  })

  $q('#quiz-refresh-rank')?.addEventListener('click', () => {
    void fetchLeaderboard()
  })

  function stopPolling() {
    rankingRequest++
  }

  function refresh() {
    loadQuizState()
    reviewReady = !isServerConnected()
    if (isServerConnected()) {
      const uid = getSession()?.user?.uid
      void apiRequest('quiz-review').then(result => {
        if (getSession()?.user?.uid !== uid) return
        state.reviewCount = Math.max(state.reviewCount, result.reviewCount || 0)
        reviewReady = true
        saveQuizState(); renderReviewButton()
      }).catch(() => { reviewReady = false; renderReviewButton() })
    }
    if ($q('#quiz-finale-banner')) $q('#quiz-finale-banner').hidden = completedCount() < 12
    renderTop12Graph()
    renderActiveStageQuestions()
    void fetchLeaderboard()
  }

  return { refresh, stopPolling }
}
