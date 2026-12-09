// 실습 동화 v2: 고품질 무오버플로우 전자책 뷰어 + 결핵 모의상황실습 5장면 시나리오(모란·백합·동백·코스모스)
// + 무료 외부 그림책/이미지 도구 허브(Gemini Storybook · Book Creator · 투닝 · 미리캔버스 · 캔바) + EPUB 3 내보내기 + 음성 낭독 + 모둠대표 3회 제출

import { openEbookFlipModal } from './ebook-modal.js'
import { createStorybookEpubBlob } from './epub-export.js'
import { mountHardcoverFlipBook } from './flipbook-3d.js'
import { getFlowerSvg } from './flower-icons.js'

const DEFAULT_FALLBACK_ALIASES = ['모란', '백합', '동백', '코스모스', '해바라기']

const DEFAULT_SCENE_IMAGES = [
  '/storybook-scenes/scene-1.jpg',
  '/storybook-scenes/scene-2.jpg',
  '/storybook-scenes/scene-3.jpg',
  '/storybook-scenes/scene-4.jpg',
  '/storybook-scenes/scene-5.jpg',
]

// 5 distinct natural voice profiles so 5 speakers sound like 5 different people
const SPEAKER_VOICE_PROFILES = [
  { pitch: 0.90, rateMul: 0.97 },
  { pitch: 1.15, rateMul: 1.03 },
  { pitch: 1.00, rateMul: 1.00 },
  { pitch: 1.24, rateMul: 1.04 },
  { pitch: 0.84, rateMul: 0.95 },
]

// Clean dialogue so TTS reads like natural human conversation without reading symbols, roles, aliases, or page numbers
export function sanitizeSpokenDialogue(text = '') {
  return String(text || '')
    .replace(/(?:제\s*)?\d+\s*(?:장면|장|쪽)/g, '')
    .replace(/[~〜～]+/g, ' ')
    .replace(/[?!！？]+/g, '. ')
    .replace(/[·•ㆍ▪▫▶◀★☆👑🌸📖🎙️🔊⏹️]+/g, ' ')
    .replace(/[()[\]{}"'“”‘’]/g, ' ')
    .replace(/\n+/g, '. ')
    .replace(/\s{2,}/g, ' ')
    .replace(/\.\s*\./g, '.')
    .trim()
}

export const EXTERNAL_STORY_TOOLS = [
  {
    name: 'Google Gemini (Storybook · 이미지)',
    desc: '시나리오를 붙여넣어 고화질 동화 삽화와 스토리를 무료 생성',
    url: 'https://gemini.google.com/',
    tone: 'sky',
  },
  {
    name: 'Book Creator (북크리에이터)',
    desc: '브라우저에서 그림·글·음성 녹음 후 링크 공유 & EPUB 전자책 제작',
    url: 'https://app.bookcreator.com/',
    tone: 'coral',
  },
  {
    name: '투닝 (Tooning)',
    desc: '한국형 무료 AI 웹툰·역할극 캐릭터 시나리오 제작',
    url: 'https://tooning.io/',
    tone: 'lavender',
  },
  {
    name: '미리캔버스 (MiriCanvas)',
    desc: '무료 교육용 일러스트 템플릿으로 카드뉴스·그림책 제작',
    url: 'https://www.miricanvas.com/',
    tone: 'cream',
  },
  {
    name: '캔바 (Canva 스토리북)',
    desc: '모둠 공동 편집 가능한 디지털 그림책·발표 슬라이드 제작',
    url: 'https://www.canva.com/ko_kr/',
    tone: 'mint',
  },
]

// User's exact 5-scene Tuberculosis Nursing Simulation Scenario (모란 · 백합 · 동백 · 코스모스)
export function buildTuberculosisExemplarScenes(customAliases = []) {
  const names = customAliases.length >= 4 ? customAliases : ['모란', '백합', '동백', '코스모스']
  const teacherActor = names[0]
  const s1 = names[1]
  const s2 = names[2]
  const s3 = names[3]

  return [
    {
      title: '보건소 결핵 확진 통보와 위기 상황 공유',
      role: '선생님',
      actor: teacherActor,
      theme: 'alert',
      defaultImage: DEFAULT_SCENE_IMAGES[0],
      narration: '모둠 토의를 마친 뒤 학교 대량 결핵 발생 가상 모의실습이 시작되었습니다. 보건소로부터 긴급 연락이 도착합니다.',
      dialogue: '학교에 대량의 결핵 환자가 발생했어. 2학년 1반에 3명, 3반에 2명 확진환자가 발생했다고 보건소에서 연락왔어.',
    },
    {
      title: '초기 증상 단서 확인과 감염병 수업 앱 활용',
      role: '학급회장',
      actor: s1,
      theme: 'app',
      defaultImage: DEFAULT_SCENE_IMAGES[1],
      narration: '당황하기 쉬운 초기 상황에서 성급한 추측 대신 감염병 수업 앱의 공식 자료로 정확한 증상 단서를 먼저 확인합니다.',
      dialogue: '어떻게 해요? 선생님~ 바로 전체 학생들 마스크 쓰면 되나요? 아니면 체온을 잴까요? 증상이 기침, 미열, 그리고 뭐였지요? 빨리 감염병 수업 앱에 들어가서 확실하게 확인하고 전파할게요.',
    },
    {
      title: '법정감염병 역학조사 협조와 우선순위 검진 안내',
      role: '탐구조사 학생',
      actor: s2,
      theme: 'xray',
      defaultImage: DEFAULT_SCENE_IMAGES[2],
      narration: '법정감염병 관리 절차와 우선순위에 따라 확진자 귀가, 밀접 접촉자 흉부방사선 촬영·객담검사 및 단계적 검진을 체계적으로 계획합니다.',
      dialogue: '결핵은 법정감염병으로 보건소와 교육청에서 역학조사하게 되죠? 우리는 우선순위에 의해서 무엇을 먼저 해야 감염병 예방이 될지 토의하고 바로 실행에 옮겨야 하겠습니다. 결핵 확진 환자는 먼저 집으로 귀가하고, 결핵 확진 환자와 접촉했던 학생 중 밀접 접촉환자는 흉부방사선 촬영, 결핵 객담검사 실시를 안내하겠습니다. 그리고 밀접하게 접촉하지 않았다고 해도 표준주의 방침에 따라 의료진과 상의하여 단계적 흉부방사선 검사를 진행하고 증상이 나타나는 학생은 정밀검사를 실시하도록 전파하겠습니다.',
    },
    {
      title: '증상 면밀 기록 · 4대 예방 수칙과 낙인 방지 교육',
      role: '선생님',
      actor: s3,
      theme: 'shield',
      defaultImage: DEFAULT_SCENE_IMAGES[3],
      narration: '개인별 증상 기록과 유관기관 협조에 더해, 평상시 4대 예방 노력과 감염 학생에 대한 낙인·비난 방지 인식을 함께 강조합니다.',
      dialogue: '감염병은 초기대응 조치가 매우 중요합니다. 기침, 피로, 미열 등 증상을 구분하고 개인별 증상에 대해 면밀하고 정확하게 기록하며 선생님·의료진·교육청·보건소 지시에 적극 협조해야 합니다.\n평소 예방을 위한 우리의 노력 네 가지!\n첫째, 건강관리와 올바른 손씻기 등 개인위생입니다.\n둘째, 증상이 나타나면 개인 판단으로 행동하지 말고 병원에 방문해 의료진과 상담해야 합니다.\n셋째, 결핵 진단이 나오면 바로 선생님과 부모님께 알려야 합니다.\n넷째, 역학조사 대비 접촉자를 확인해 정리해 두되, 결핵 같은 감염병은 개인의 잘못이 아니므로 낙인을 찍고 비난하지 않도록 평상시 교육을 통해 바른 인식을 수용해야 합니다.',
    },
    {
      title: '교과서 · 공식 근거 기반 간호 및 보건 대책 종합',
      role: '종합정리 학생',
      actor: teacherActor,
      theme: 'harmony',
      defaultImage: DEFAULT_SCENE_IMAGES[4],
      narration: '모둠원 모두가 증상 발현부터 간호대책·예방대책·낙인 방지까지 교과서와 공식 자료 근거에 입각해 모의실습을 성공적으로 마무리합니다.',
      dialogue: '네. 지금까지 모의실습 상황이었지만 증상 발현, 간호대책, 예방대책 등 교과서 등 근거에 입각해 잘 조치했습니다. 앞으로도 서로 모둠원끼리 협조하여 근거에 입각한 간호 및 보건 대책을 세우도록 합시다. 수고했습니다!',
    },
  ]
}

// Clean, high-craft non-human-stick-head vector scene art (ZERO text inside SVG -> ZERO text overflow ever!)
export function renderCleanSceneArtworkSvg(sceneIndex, scene = {}) {
  const themeKey = scene.theme || ['alert', 'app', 'xray', 'shield', 'harmony'][sceneIndex % 5]
  const palettes = {
    alert:   { c1: '#e0f2fe', c2: '#dbeafe', ring: '#2563eb', soft: '#93c5fd' },
    app:     { c1: '#ede9fe', c2: '#fae8ff', ring: '#7c3aed', soft: '#c4b5fd' },
    xray:    { c1: '#dcfce7', c2: '#e0f2fe', ring: '#0284c7', soft: '#7dd3fc' },
    shield:  { c1: '#fef3c7', c2: '#fce7f3', ring: '#db2777', soft: '#f9a8d4' },
    harmony: { c1: '#e0e7ff', c2: '#dcfce7', ring: '#059669', soft: '#6ee7b7' },
  }
  const p = palettes[themeKey] || palettes.alert

  const artworks = {
    // 1. School Health Station & Public Health Alert Phone/Clipboard
    alert: `
      <rect x="46" y="34" width="136" height="112" rx="14" fill="#ffffff" stroke="${p.ring}" stroke-width="2.5"/>
      <rect x="62" y="50" width="48" height="36" rx="6" fill="#eff6ff" stroke="${p.soft}" stroke-width="2"/>
      <rect x="120" y="50" width="46" height="36" rx="6" fill="#eff6ff" stroke="${p.soft}" stroke-width="2"/>
      <rect x="62" y="98" width="104" height="14" rx="5" fill="#dbeafe"/>
      <circle cx="114" cy="24" r="15" fill="#ffffff" stroke="#ef4444" stroke-width="2.5"/>
      <path d="M114 17v14M107 24h14" stroke="#ef4444" stroke-width="3.5" stroke-linecap="round"/>
      <g transform="translate(230, 42)">
        <rect x="0" y="0" width="118" height="104" rx="16" fill="#ffffff" stroke="${p.ring}" stroke-width="2.5"/>
        <circle cx="34" cy="36" r="16" fill="#fee2e2"/>
        <path d="M29 31c2-3 8-3 10 0l3 5-4 3c2 4 5 7 9 9l3-4 5 3c3 2 3 8 0 10-5 4-15 1-22-6s-8-15-4-20Z" fill="#ef4444"/>
        <rect x="60" y="24" width="42" height="8" rx="4" fill="#93c5fd"/>
        <rect x="60" y="38" width="32" height="8" rx="4" fill="#bfdbfe"/>
        <rect x="18" y="68" width="82" height="10" rx="5" fill="#fde68a"/>
        <rect x="18" y="84" width="60" height="8" rx="4" fill="#e2e8f0"/>
      </g>`,
    // 2. Digital Health Quest Tablet + Thermometer + Mask Visual
    app: `
      <rect x="52" y="28" width="156" height="122" rx="18" fill="#1e293b" stroke="${p.ring}" stroke-width="3"/>
      <rect x="62" y="38" width="136" height="102" rx="10" fill="#ffffff"/>
      <rect x="74" y="48" width="66" height="14" rx="7" fill="#ddd6fe"/>
      <rect x="74" y="70" width="52" height="54" rx="10" fill="#eff6ff" stroke="#93c5fd" stroke-width="1.8"/>
      <circle cx="100" cy="92" r="11" fill="#60a5fa"/>
      <path d="M100 77v5M100 102v5M85 92h5M110 92h5" stroke="#2563eb" stroke-width="2.2" stroke-linecap="round"/>
      <rect x="136" y="70" width="50" height="14" rx="6" fill="#fce7f3"/>
      <rect x="136" y="90" width="50" height="14" rx="6" fill="#fef3c7"/>
      <rect x="136" y="110" width="50" height="14" rx="6" fill="#dcfce7"/>
      <g transform="translate(238, 48)">
        <rect x="0" y="22" width="108" height="62" rx="22" fill="#ffffff" stroke="#38bdf8" stroke-width="2.6"/>
        <path d="M16 40h76M16 53h76M22 66h64" stroke="#bae6fd" stroke-width="3" stroke-linecap="round"/>
        <path d="M0 40C-14 40,-14 68,0 68M108 40C122 40,122 68,108 68" stroke="#38bdf8" stroke-width="2.4" fill="none"/>
      </g>`,
    // 3. Chest X-Ray Lightboard & Epidemiology Priority Checklist
    xray: `
      <rect x="46" y="26" width="138" height="126" rx="16" fill="#0f172a" stroke="#0284c7" stroke-width="3"/>
      <rect x="58" y="38" width="114" height="102" rx="10" fill="#1e3a5f"/>
      <path d="M115 48v58" stroke="#bae6fd" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M111 60C86 60,72 82,75 116C77 126,101 125,111 114Z" fill="#38bdf8" fill-opacity="0.45" stroke="#7dd3fc" stroke-width="2"/>
      <path d="M119 60C144 60,158 82,155 116C153 126,129 125,119 114Z" fill="#38bdf8" fill-opacity="0.45" stroke="#7dd3fc" stroke-width="2"/>
      <path d="M82 74h24M80 88h26M82 102h22M124 74h24M124 88h26M126 102h22" stroke="#e0f2fe" stroke-width="1.8" stroke-linecap="round" opacity="0.7"/>
      <g transform="translate(216, 32)">
        <rect x="0" y="0" width="134" height="116" rx="16" fill="#ffffff" stroke="#059669" stroke-width="2.5"/>
        <circle cx="26" cy="30" r="10" fill="#10b981"/><path d="m21 30 3.5 3.5 6.5-7" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        <rect x="44" y="25" width="72" height="10" rx="5" fill="#a7f3d0"/>
        <circle cx="26" cy="58" r="10" fill="#3b82f6"/><path d="m21 58 3.5 3.5 6.5-7" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        <rect x="44" y="53" width="64" height="10" rx="5" fill="#bfdbfe"/>
        <circle cx="26" cy="86" r="10" fill="#f59e0b"/><path d="m21 86 3.5 3.5 6.5-7" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        <rect x="44" y="81" width="68" height="10" rx="5" fill="#fde68a"/>
      </g>`,
    // 4. 4-Step Prevention, Clean Handwashing Bubbles & Anti-Stigma Caring Heart Shield
    shield: `
      <g transform="translate(52, 26)">
        <path d="M68 8 L126 28 V72 C126 106, 98 130, 68 140 C38 130, 10 106, 10 72 V28 Z" fill="#ffffff" stroke="${p.ring}" stroke-width="3"/>
        <path d="M48 64c0-11 13-17 20-7 7-10 20-4 20 7 0 15-20 28-20 28S48 79 48 64Z" fill="#f43f5e"/>
      </g>
      <g transform="translate(216, 36)">
        <rect x="0" y="0" width="132" height="106" rx="18" fill="#ffffff" stroke="#f59e0b" stroke-width="2.4"/>
        <circle cx="38" cy="44" r="18" fill="#bae6fd" fill-opacity="0.75"/>
        <circle cx="64" cy="34" r="12" fill="#7dd3fc" fill-opacity="0.75"/>
        <circle cx="60" cy="60" r="14" fill="#a7f3d0" fill-opacity="0.85"/>
        <circle cx="94" cy="48" r="20" fill="#fde68a" fill-opacity="0.8"/>
        <path d="M88 48h12M94 42v12" stroke="#d97706" stroke-width="2.8" stroke-linecap="round"/>
        <rect x="22" y="84" width="88" height="9" rx="4.5" fill="#fbcfe8"/>
      </g>`,
    // 5. Evidence-Based Textbook, Stethoscope & Collaborative Nursing Star Emblem
    harmony: `
      <g transform="translate(54, 34)">
        <path d="M12 20 C42 8, 78 12, 98 26 V112 C78 98, 42 94, 12 106 Z" fill="#ffffff" stroke="#2563eb" stroke-width="2.6"/>
        <path d="M184 20 C154 8, 118 12, 98 26 V112 C118 98, 154 94, 184 106 Z" fill="#ffffff" stroke="#059669" stroke-width="2.6"/>
        <path d="M30 42h48M30 58h44M30 74h40M118 42h48M118 58h44M118 74h40" stroke="#93c5fd" stroke-width="3" stroke-linecap="round"/>
      </g>
      <g transform="translate(268, 38)">
        <circle cx="48" cy="52" r="44" fill="#ffffff" stroke="#10b981" stroke-width="3"/>
        <polygon points="48,20 56,39 77,41 61,55 66,75 48,64 30,75 35,55 19,41 40,39" fill="#facc15" stroke="#eab308" stroke-width="2"/>
      </g>`,
  }

  return `
  <svg class="ebook-scene-svg" viewBox="0 0 400 176" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${sceneIndex + 1}장면 일러스트">
    <defs>
      <linearGradient id="ebBg${sceneIndex}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${p.c1}"/>
        <stop offset="100%" stop-color="${p.c2}"/>
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="396" height="172" rx="18" fill="url(#ebBg${sceneIndex})" stroke="${p.soft}" stroke-width="2"/>
    <circle cx="34" cy="28" r="42" fill="#ffffff" fill-opacity="0.35"/>
    <circle cx="370" cy="148" r="52" fill="#ffffff" fill-opacity="0.35"/>
    ${artworks[themeKey] || artworks.alert}
  </svg>`
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function buildAutoScenesFromDrafts({ disease, caseInfo, discussion, practice, aliases }) {
  if (disease?.id === 'tuberculosis' && !practice.situation?.trim() && !discussion.observation?.trim()) {
    return buildTuberculosisExemplarScenes(aliases)
  }

  const names = aliases?.length ? aliases : DEFAULT_FALLBACK_ALIASES
  const pick = (i) => names[i % names.length]
  const place = caseInfo?.title || '학교 · 교실'

  const obs = practice.situation?.trim() || discussion.observation?.trim()
    || `${place}에서 유사 증상을 호소하는 학생이 발생해 보건소·보건실 안내에 따라 초기 대응을 시작했습니다.`
  const clue = practice.symptoms?.trim() || practice.cause?.trim() || disease.clue
    || `${disease.name}(${disease.pathogen})의 주요 증상(${disease.symptoms.join(', ')})과 구분 단서를 감염병 수업 앱과 교과서로 확인했습니다.`
  const report = practice.care?.trim() || discussion.plan?.trim()
    || `우선순위에 따라 관찰 사실과 미확인 정보를 구분해 보건교사·의료진에게 보고하고 접촉자 안내 절차를 실행했습니다.`
  const prevent = practice.evidence?.trim() || disease.prevention
    || `올바른 손씻기·환기·병원 진료를 실천하고, 감염병은 개인의 잘못이 아니므로 낙인이나 비난 없이 서로 배려하기로 약속했습니다.`

  return [
    {
      title: `${place} 감염병 발생 상황 공유`,
      role: '선생님 · 진행 역할',
      actor: pick(0),
      theme: 'alert',
      narration: `${place}에서 ${disease.name} 의심·확진 상황이 공유되며 모둠의 긴급 대응 토의가 시작됩니다.`,
      dialogue: obs,
    },
    {
      title: '증상 단서 확인과 감염병 수업 앱 근거 탐색',
      role: '증상·근거 확인 학생 1',
      actor: pick(1),
      theme: 'app',
      narration: '성급한 추측 대신 감염병 수업 앱과 질병관리청 공식 자료에서 정확한 증상과 전파 경로를 확인합니다.',
      dialogue: `${disease.name}의 주요 증상은 ${disease.symptoms.join(', ')}입니다. ${clue}`,
    },
    {
      title: '우선순위에 따른 보고 및 접촉자 관리 실행',
      role: '우선순위 대응 학생 2',
      actor: pick(2),
      theme: 'xray',
      narration: '법정감염병 관리 원칙과 표준주의에 따라 누가 무엇을 먼저 실행할지 우선순위를 정해 움직입니다.',
      dialogue: report,
    },
    {
      title: '평소 예방 수칙 실천과 낙인 방지 약속',
      role: '예방·낙인방지 학생 3',
      actor: pick(3),
      theme: 'shield',
      narration: '개인위생과 신속한 의료진 상담, 그리고 아픈 친구를 비난하지 않는 공동체 인식을 함께 다집니다.',
      dialogue: `${prevent} 감염병은 개인의 잘못이 아니므로 낙인을 찍지 않고 함께 예방 수칙을 지킵니다.`,
    },
    {
      title: '교과서 · 공식 근거 기반 간호 대책 종합 마무리',
      role: '선생님 · 종합 역할',
      actor: pick(0),
      theme: 'harmony',
      narration: '모둠원 모두가 교과서와 공식 근거에 입각한 간호·보건 대책을 완성하며 실습을 마무리합니다.',
      dialogue: `지금까지 ${disease.name} 모의실습 상황에서 증상 확인, 우선순위 간호대책, 낙인 없는 예방대책까지 근거에 입각해 잘 조치했습니다. 수고했습니다!`,
    },
  ]
}

export function formatStorybookRecordContent({ team, leaderAlias, diseaseName, caseTitle, storyTitle, externalUrl, scenes, attemptNumber }) {
  const header = [
    `HEALTH QUEST · 감염병 전자책 (${attemptNumber || 1}/3회 제출)`,
    `제출 모둠: ${team || '미지정 모둠'} (모둠 대표: ${leaderAlias || '미지정'})`,
    `학습 주제: ${diseaseName} · 상황: ${caseTitle}`,
    `동화 제목: ${storyTitle}`,
    ...(externalUrl ? [`외부 디지털 그림책 링크: ${externalUrl}`] : []),
  ].join('\n')

  const body = scenes.map((sc, idx) => [
    `[${idx + 1}장면] ${sc.title} (${sc.role} · 꽃별명: ${sc.actor})`,
    ...(sc.narration ? [`상황 해설: ${sc.narration}`] : []),
    `시나리오 대사: ${sc.dialogue}`,
  ].join('\n')).join('\n\n')

  return `${header}\n\n${body}`
}

export function initStorybook({
  getDisease,
  getCaseInfo,
  getGroup,
  getClassProfile,
  getDraftInputs,
  getRecords,
  isServerConnected,
  getSession,
  apiRequest,
  onSubmitted,
  notify,
}) {
  const root = document.querySelector('#view-storybook')
  if (!root) return { refresh() {} }

  let scenes = []
  let activePage = 0 // 0 = front cover, 1..scenes.length = open spread, scenes.length+1 = back cover
  let activeStep = 'leader'
  let isExemplarScenes = true
  let flipBookCtrl = null
  let speaking = false
  let speechSessionId = 0
  let speechRate = 1.0
  let localLeaderAlias = ''
  let mediaRecorder = null
  let recordedAudioUrl = ''
  let recordedAudioSize = 0
  let audioChunks = []

  const $s = (sel) => root.querySelector(sel)

  function switchStep(step) {
    activeStep = step
    for (const btn of root.querySelectorAll('[data-sb-step]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.sbStep === step))
    }
    for (const panel of root.querySelectorAll('[data-sb-panel]')) {
      panel.hidden = panel.dataset.sbPanel !== step
    }
    if (step === 'ebook') {
      syncEditorToScenes()
      renderPictureBook(true)
    } else if (step === 'submit') {
      renderLeaderPanel()
    }
  }

  for (const btn of root.querySelectorAll('[data-sb-step]')) {
    btn.addEventListener('click', () => switchStep(btn.dataset.sbStep))
  }

  $s('#sb-team-badge')?.addEventListener('click', () => {
    const grpInput = document.querySelector('#group')
    if (grpInput && !grpInput.closest('[hidden]')) {
      grpInput.focus()
      notify('상단 [모둠 별명] 칸에 우리 모둠 이름을 입력하면 제출 모둠에 바로 반영됩니다.')
    } else {
      notify(`현재 편성된 모둠은 '${getGroup() || '편성 대기'}'입니다.`)
    }
  })

  $s('#sb-attempt-badge')?.addEventListener('click', () => {
    switchStep('submit')
  })

  $s('#sb-leader-focus-btn')?.addEventListener('click', () => {
    const firstChip = $s('#sb-leader-chips button')
    firstChip?.focus()
    notify('아래 모둠원 꽃별명 중 모둠 대표로 선정할 학생을 클릭해 주세요.')
  })

  $s('#sb-go-ebook-btn')?.addEventListener('click', () => switchStep('ebook'))

  function availableAliases() {
    const profile = getClassProfile()
    if (profile?.teammates?.length) return profile.teammates.map((t) => t.alias)
    const my = profile?.alias
    if (my && !DEFAULT_FALLBACK_ALIASES.includes(my)) return [my, ...DEFAULT_FALLBACK_ALIASES.slice(0, 4)]
    return [...DEFAULT_FALLBACK_ALIASES]
  }

  function currentLeader() {
    return getClassProfile()?.teamLeaderAlias || localLeaderAlias || ''
  }

  function myAlias() {
    const profile = getClassProfile()
    if (profile?.alias) return profile.alias
    const sess = getSession()
    if (sess?.role === 'teacher') return currentLeader() || availableAliases()[0]
    return availableAliases()[0]
  }

  function teamStorybookSubmissions() {
    const diseaseName = getDisease().name
    const team = getGroup()
    return (getRecords() || [])
      .filter((r) => r.kind === 'storybook' && r.disease === diseaseName && (!team || r.group === team))
      .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')))
  }

  function defaultBookTitle() {
    const team = getGroup() || '우리 모둠'
    const disease = getDisease()
    if (isExemplarScenes) return `${team}의 결핵 예방 전자책`
    return `${team}의 ${disease.name} 예방 전자책`
  }

  function titlePlaceholder() {
    const team = getGroup() || '우리 모둠'
    const disease = getDisease()
    return isExemplarScenes
      ? `${team}의 결핵 예방 전자책 (예시 · 직접 제목을 입력하세요)`
      : `${team}의 ${disease.name} 예방 전자책 (직접 제목을 입력하세요)`
  }

  function effectiveScenesForBook() {
    ensureScenes()
    return scenes.map((sc, idx) => ({
      ...sc,
      title: sc.userTitle?.trim() || sc.title || `${idx + 1}쪽`,
      role: sc.userRole?.trim() || sc.role || `역할 ${idx + 1}`,
      narration: sc.userNarration?.trim() || sc.narration || '',
      dialogue: sc.userDialogue?.trim() || sc.dialogue || '',
    }))
  }

  function hasAnyUserEdit() {
    return scenes.some((sc) =>
      Boolean(sc.userTitle?.trim() || sc.userRole?.trim() || sc.userNarration?.trim() || sc.userDialogue?.trim()),
    )
  }

  function renderExemplarNotice() {
    const notice = $s('#sb-exemplar-notice')
    if (!notice) return
    const disease = getDisease()
    if (!isExemplarScenes) {
      notice.hidden = true
      return
    }
    notice.hidden = false
    if (disease.id === 'tb' || disease.name === '결핵') {
      notice.innerHTML = '📌 현재 아래 1~5쪽은 <strong>결핵 모의실습 예시</strong>가 흐린 글씨로 표시되어 있습니다. 각 칸에 바로 입력하면 예시가 사라집니다.'
    } else {
      notice.innerHTML = `📌 현재 아래 1~5쪽은 <strong>결핵 모의실습 예시</strong>입니다.<br>선택한 감염병(<strong>${escapeHtml(disease.name)}</strong>)에 맞게 각 칸에 직접 입력하거나 <strong>[🪄 우리 모둠토의·실습 내용 불러오기]</strong>를 눌러 보세요.`
    }
  }

  function ensureScenes() {
    if (scenes.length >= 4) return
    scenes = buildTuberculosisExemplarScenes(availableAliases()).map((sc) => ({
      ...sc,
      isExample: true,
      userTitle: '',
      userRole: '',
      userNarration: '',
      userDialogue: '',
    }))
    isExemplarScenes = true
    const titleInput = $s('#storybook-title')
    if (titleInput) {
      titleInput.placeholder = titlePlaceholder()
    }
  }

  function renderExternalToolsHub() {
    const host = $s('#sb-external-tools')
    if (!host || host.childElementCount) return
    for (const tool of EXTERNAL_STORY_TOOLS) {
      const a = document.createElement('a')
      a.href = tool.url
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
      a.className = `sb-tool-card tone-${tool.tone} laser-box-btn`
      a.innerHTML = `
        <strong>${escapeHtml(tool.name)} ↗</strong>
        <span>${escapeHtml(tool.desc)}</span>
      `
      host.append(a)
    }
  }

  function stopSpeech() {
    speechSessionId++
    speaking = false
    flipBookCtrl?.setSpeaking(false)
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel()
        window.speechSynthesis.resume()
        window.speechSynthesis.cancel()
      } catch {}
    }
    updateVoiceUi()
  }

  function updateVoiceUi() {
    const playBtn = $s('#sb-speak-btn')
    const stopBtn = $s('#sb-stop-btn')
    const voiceStopBtn = $s('#sb-voice-stop-btn')
    const status = $s('#sb-voice-status')
    if (playBtn) playBtn.disabled = speaking
    if (stopBtn) stopBtn.disabled = !speaking
    if (voiceStopBtn) voiceStopBtn.disabled = !speaking
    if (status) {
      const pageTxt = activePage === 0 ? '겉표지' : activePage > scenes.length ? '뒷표지' : `${activePage}/${scenes.length}쪽`
      status.textContent = speaking
        ? `🔊 ${pageTxt} 대사를 자연스러운 다중 화자 음성으로 낭독하며 책장을 넘기고 있습니다…`
        : '책 표지나 양쪽 페이지를 클릭하거나 음성 읽기를 누르면 입체 양장본 책장이 한 장씩 넘어갑니다.'
    }
  }

  function speakAllScenes(startSceneIdx = 0, singleOnly = false) {
    if (!('speechSynthesis' in window)) {
      notify('이 브라우저에서는 음성 합성을 지원하지 않습니다. Chrome 또는 Edge 브라우저를 이용해 주세요.')
      return
    }
    stopSpeech()
    syncEditorToScenes()
    if (!flipBookCtrl) renderPictureBook(true)
    const mySession = ++speechSessionId
    speaking = true
    flipBookCtrl?.setSpeaking(true)
    updateVoiceUi()

    const voices = window.speechSynthesis.getVoices()
    const koVoices = voices.filter((v) => v.lang?.toLowerCase().startsWith('ko'))

    const speakStep = (idx) => {
      if (!speaking || mySession !== speechSessionId) return
      if (idx >= scenes.length) {
        if (mySession === speechSessionId) {
          speaking = false
          flipBookCtrl?.setSpeaking(false)
          if (!singleOnly) {
            // Flip to Back Cover -> automatically returns to Front Cover!
            flipBookCtrl?.goToStep(scenes.length + 1)
            notify('전체 전자책 음성 읽기를 마쳤습니다. 책 뒷표지 확인 후 겉표지로 돌아옵니다.')
          }
          updateVoiceUi()
        }
        return
      }
      activePage = idx + 1
      flipBookCtrl?.goToStep(activePage)
      updateVoiceUi()

      const sc = scenes[idx]
      const spokenText = sanitizeSpokenDialogue(sc.dialogue)
      if (!spokenText) {
        if (!singleOnly) setTimeout(() => speakStep(idx + 1), 320)
        else { speaking = false; flipBookCtrl?.setSpeaking(false); updateVoiceUi() }
        return
      }

      const profile = SPEAKER_VOICE_PROFILES[idx % SPEAKER_VOICE_PROFILES.length]
      const utter = new SpeechSynthesisUtterance(spokenText)
      utter.lang = 'ko-KR'
      if (koVoices.length) utter.voice = koVoices[idx % koVoices.length]
      utter.rate = Math.max(0.75, Math.min(1.35, speechRate * profile.rateMul))
      utter.pitch = profile.pitch
      utter.onend = () => {
        if (!speaking || mySession !== speechSessionId) return
        if (singleOnly) {
          speaking = false
          flipBookCtrl?.setSpeaking(false)
          updateVoiceUi()
        } else {
          setTimeout(() => speakStep(idx + 1), 460)
        }
      }
      utter.onerror = () => {
        if (mySession !== speechSessionId) return
        speaking = false
        flipBookCtrl?.setSpeaking(false)
        updateVoiceUi()
      }
      window.speechSynthesis.speak(utter)
    }

    speakStep(startSceneIdx)
  }

  function renderLeaderPanel() {
    const aliases = availableAliases()
    const leader = currentLeader()
    const me = myAlias()
    const team = getGroup() || '모둠 미지정'
    const sess = getSession()
    const isTeacher = sess?.role === 'teacher'

    $s('#sb-team-badge').textContent = `제출 모둠: ${team}`
    const myAliasBadge = $s('#sb-my-alias-badge')
    if (myAliasBadge) {
      if (isTeacher) {
        myAliasBadge.hidden = true
      } else {
        myAliasBadge.hidden = false
        myAliasBadge.innerHTML = `내 꽃별명: ${getFlowerSvg(me, 15)} ${escapeHtml(me)}`
      }
    }
    $s('#sb-current-leader').innerHTML = leader
      ? `${getFlowerSvg(leader, 20)} <span>현재 모둠 대표: ${escapeHtml(leader)}</span>`
      : '현재 모둠 대표: 미선정 (아래 모둠원 꽃별명을 클릭하세요)'

    const chipHost = $s('#sb-leader-chips')
    chipHost.replaceChildren()
    for (const alias of aliases) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'sb-leader-chip laser-box-btn'
      btn.setAttribute('aria-pressed', String(alias === leader))
      btn.innerHTML = `${getFlowerSvg(alias, 18)} <span>${escapeHtml(alias)}${alias === leader ? ' (모둠 대표)' : ''}</span>`
      btn.addEventListener('click', async () => {
        btn.disabled = true
        try {
          if (isServerConnected() && sess?.classCode) {
            await apiRequest('team-leader', { method: 'POST', body: { leaderAlias: alias, team } })
            await onSubmitted?.({ reloadProfileOnly: true })
          } else {
            localLeaderAlias = alias
          }
          notify(`'${alias}' 학생을 우리 모둠 대표로 선정했습니다.`)
          refresh()
        } catch (err) {
          notify(err.message || '모둠 대표를 변경하지 못했습니다.')
        } finally {
          btn.disabled = false
        }
      })
      chipHost.append(btn)
    }

    const subs = teamStorybookSubmissions()
    const usedCount = subs.length
    const remaining = Math.max(0, 3 - usedCount)
    const canSubmitByRole = isTeacher || (!sess?.classCode && Boolean(leader)) || (Boolean(leader) && leader === me)

    const countBadge = $s('#sb-attempt-badge')
    countBadge.textContent = `제출 횟수: ${usedCount} / 3회`
    countBadge.dataset.done = usedCount > 0 ? 'true' : 'false'

    if ($s('#sb-submit-team-info')) {
      $s('#sb-submit-team-info').innerHTML = leader
        ? `제출 모둠: ${escapeHtml(team)} · 대표 ${getFlowerSvg(leader, 15)} ${escapeHtml(leader)}`
        : `제출 모둠: ${escapeHtml(team)}`
    }
    if ($s('#sb-submit-attempt-info')) {
      $s('#sb-submit-attempt-info').textContent = `제출 횟수: ${usedCount} / 3회`
      $s('#sb-submit-attempt-info').dataset.done = usedCount > 0 ? 'true' : 'false'
    }
    if ($s('#sb-submit-audio-info')) {
      $s('#sb-submit-audio-info').textContent = recordedAudioUrl
        ? '🎙️ 모둠 대표 직접 녹음 포함 (전자책 출간 반영)'
        : '🔊 AI 다중 화자 자동 음성 전자책'
    }

    const submitBtn = $s('#sb-submit-btn')
    const submitHint = $s('#sb-submit-hint')

    if (usedCount >= 3) {
      submitBtn.disabled = true
      submitBtn.textContent = '전자책 제출 마감 (3/3회 완료)'
      submitHint.textContent = '모둠당 최대 3회 제출을 모두 완료했습니다. 교사 화면에는 최종 제출본만 표시됩니다.'
    } else if (!leader) {
      submitBtn.disabled = true
      submitBtn.textContent = '모둠 대표를 먼저 선정해 주세요'
      submitHint.textContent = '1단계 [모둠 대표 선정]에서 모둠원 꽃별명을 클릭해 모둠 대표를 선정하세요.'
    } else if (!canSubmitByRole) {
      submitBtn.disabled = true
      submitBtn.textContent = `모둠 대표(${leader})만 제출 가능`
      submitHint.textContent = `현재 '${leader}' 학생이 모둠 대표입니다. 함께 시나리오를 완성한 뒤 모둠 대표가 제출해 주세요.`
    } else {
      submitBtn.disabled = false
      submitBtn.textContent = usedCount === 0
        ? `📖 ${team} 이름으로 전자책 제출하기 (1/3회)`
        : `✏️ 수정 후 다시 제출하기 (${usedCount + 1}/3회 · 남은 기회 ${remaining}회)`
      submitHint.textContent = usedCount === 0
        ? ''
        : `수정 후 다시 제출하면 교사 화면에는 제출 횟수(${usedCount + 1}회)와 최종 제출본만 표시됩니다.`
    }
  }

  function renderEditorList() {
    ensureScenes()
    const aliases = availableAliases()
    const host = $s('#sb-scenes-editor')
    host.replaceChildren()

    scenes.forEach((sc, idx) => {
      const card = document.createElement('article')
      card.className = 'sb-scene-edit-card'
      card.dataset.sceneIdx = String(idx)

      const aliasOptions = [...new Set([...aliases, sc.actor])]
        .map((a) => `<option value="${escapeHtml(a)}" ${a === sc.actor ? 'selected' : ''}>🌸 ${escapeHtml(a)}</option>`)
        .join('')

      const isEx = Boolean(sc.isExample)
      const valTitle = isEx ? (sc.userTitle || '') : (sc.title || '')
      const phTitle = `${sc.title} (예시)`
      const valRole = isEx ? (sc.userRole || '') : (sc.role || '')
      const phRole = `${sc.role} (예시)`
      const valNarration = isEx ? (sc.userNarration || '') : (sc.narration || '')
      const phNarration = sc.narration ? `${sc.narration} (예시)` : '장면 해설을 입력하세요 (예시)'
      const valDialogue = isEx ? (sc.userDialogue || '') : (sc.dialogue || '')
      const phDialogue = `${sc.dialogue} (예시)`

      card.innerHTML = `
        <div class="sb-scene-edit-head">
          <span class="sb-scene-num">${idx + 1}쪽${isEx && !valTitle && !valDialogue ? ' · 예시' : ''}</span>
          <input type="text" class="sb-in-title" value="${escapeHtml(valTitle)}" placeholder="${escapeHtml(phTitle)}" maxlength="80" aria-label="${idx + 1}쪽 제목">
          <label class="sb-img-upload-btn">
            🖼️ 장면 그림 넣기
            <input type="file" class="sb-in-image" accept="image/*" hidden>
          </label>
        </div>
        <div class="sb-scene-role-row">
          <label>역할 이름
            <input type="text" class="sb-in-role" value="${escapeHtml(valRole)}" placeholder="${escapeHtml(phRole)}" maxlength="40">
          </label>
          <label>발표 모둠원 (꽃별명)
            <select class="sb-in-actor">${aliasOptions}</select>
          </label>
        </div>
        <label>장면 해설 (내레이션)
          <input type="text" class="sb-in-narration" value="${escapeHtml(valNarration)}" placeholder="${escapeHtml(phNarration)}" maxlength="300">
        </label>
        <label>모둠 역할 시나리오
          <textarea class="sb-in-dialogue" rows="3" maxlength="1200" placeholder="${escapeHtml(phDialogue)}">${escapeHtml(valDialogue)}</textarea>
        </label>
      `

      card.querySelector('.sb-in-image')?.addEventListener('change', (ev) => {
        const file = ev.target.files?.[0]
        if (!file) return
        if (file.size > 4 * 1024 * 1024) {
          notify('장면 이미지는 4MB 이하 파일을 선택해 주세요.')
          return
        }
        const reader = new FileReader()
        reader.onload = () => {
          scenes[idx].customImage = String(reader.result || '')
          activePage = idx
          renderPictureBook()
          notify(`${idx + 1}장면에 직접 만든 그림을 적용했습니다!`)
        }
        reader.readAsDataURL(file)
      })

      card.addEventListener('input', (ev) => {
        if (ev.target.matches('.sb-in-image')) return
        syncEditorToScenes()
        isExemplarScenes = !hasAnyUserEdit() && scenes.every((s) => s.isExample)
        renderExemplarNotice()
        activePage = idx + 1
        renderPictureBook(true)
      })
      host.append(card)
    })
  }

  function syncEditorToScenes() {
    const cards = root.querySelectorAll('.sb-scene-edit-card')
    cards.forEach((card, idx) => {
      if (!scenes[idx]) return
      const cur = scenes[idx]
      const inTitle = card.querySelector('.sb-in-title')?.value || ''
      const inRole = card.querySelector('.sb-in-role')?.value || ''
      const inNarr = card.querySelector('.sb-in-narration')?.value || ''
      const inDial = card.querySelector('.sb-in-dialogue')?.value || ''
      const inActor = card.querySelector('.sb-in-actor')?.value || availableAliases()[0]
      if (cur.isExample) {
        scenes[idx] = {
          ...cur,
          actor: inActor,
          userTitle: inTitle,
          userRole: inRole,
          userNarration: inNarr,
          userDialogue: inDial,
        }
      } else {
        scenes[idx] = {
          ...cur,
          title: inTitle.trim() || `${idx + 1}쪽`,
          role: inRole.trim() || `역할 ${idx + 1}`,
          actor: inActor,
          narration: inNarr.trim(),
          dialogue: inDial.trim(),
        }
      }
    })
  }

  function syncBookNavUi(step) {
    activePage = step
    const maxStep = scenes.length + 1
    $s('#sb-page-indicator').textContent = step === 0 ? '겉표지' : step === maxStep ? '뒷표지' : `${step} / ${scenes.length}쪽`
    $s('#sb-prev-page').disabled = step === 0
    $s('#sb-next-page').disabled = false
    for (const d of $s('#sb-page-dots').querySelectorAll('button')) {
      d.setAttribute('aria-pressed', String(Number(d.dataset.step) === step))
    }
  }

  function renderPictureBook(remount = true) {
    ensureScenes()
    const maxStep = scenes.length + 1
    if (activePage > maxStep) activePage = 0
    const bookTitle = $s('#storybook-title')?.value.trim() || defaultBookTitle()
    const stage = $s('#sb-book-stage')

    const bookScenes = effectiveScenesForBook()
    const coverDisease = isExemplarScenes ? '결핵' : getDisease().name

    if (remount || !flipBookCtrl) {
      flipBookCtrl?.destroy?.()
      flipBookCtrl = mountHardcoverFlipBook(stage, {
        title: bookTitle,
        team: getGroup() || '우리 모둠',
        aliases: availableAliases(),
        disease: coverDisease,
        isExemplar: isExemplarScenes,
        scenes: bookScenes,
        initialStep: activePage,
        onStepChange: (step) => {
          syncBookNavUi(step)
          updateVoiceUi()
        },
      })
    } else {
      flipBookCtrl.goToStep(activePage)
    }

    const dots = $s('#sb-page-dots')
    dots.replaceChildren()
    const labels = ['겉표지', ...scenes.map((_, i) => `${i + 1}쪽`), '뒷표지']
    labels.forEach((lbl, i) => {
      const dot = document.createElement('button')
      dot.type = 'button'
      dot.className = 'sb-page-dot'
      dot.dataset.step = String(i)
      dot.setAttribute('aria-pressed', String(i === activePage))
      dot.textContent = lbl
      dot.addEventListener('click', () => flipBookCtrl?.goToStep(i))
      dots.append(dot)
    })
    syncBookNavUi(activePage)

    const recBar = $s('#sb-ebook-recorded-bar')
    const recAudio = $s('#sb-ebook-recorded-audio')
    if (recBar && recAudio) {
      recBar.hidden = !recordedAudioUrl
      if (recordedAudioUrl && recAudio.src !== recordedAudioUrl) recAudio.src = recordedAudioUrl
    }
  }

  // Load user's exemplary Tuberculosis 5-scene scenario (placeholder exemplar mode)
  $s('#sb-load-tb-exemplar')?.addEventListener('click', () => {
    scenes = buildTuberculosisExemplarScenes(availableAliases()).map((sc) => ({
      ...sc,
      isExample: true,
      userTitle: '',
      userRole: '',
      userNarration: '',
      userDialogue: '',
    }))
    isExemplarScenes = true
    const titleInput = $s('#storybook-title')
    if (titleInput) {
      titleInput.value = ''
      titleInput.placeholder = titlePlaceholder()
    }
    activePage = 0
    renderExemplarNotice()
    renderEditorList()
    renderPictureBook(true)
    notify('결핵 모의실습 예시 시나리오를 흐린 예시 글씨로 불러왔습니다. 각 칸에 바로 입력하면 예시가 사라집니다.')
  })

  // Auto-compose from student's own discussion + practice drafts
  $s('#sb-autofill-btn')?.addEventListener('click', () => {
    const disease = getDisease()
    scenes = buildAutoScenesFromDrafts({
      disease,
      caseInfo: getCaseInfo(),
      discussion: getDraftInputs().discussion,
      practice: getDraftInputs().practice,
      aliases: availableAliases(),
    }).map((sc, i) => ({ ...sc, isExample: false, defaultImage: DEFAULT_SCENE_IMAGES[i % DEFAULT_SCENE_IMAGES.length] }))
    isExemplarScenes = false
    const titleInput = $s('#storybook-title')
    if (titleInput) {
      titleInput.placeholder = titlePlaceholder()
      if (!titleInput.value.trim()) titleInput.value = `${getGroup() || '우리 모둠'}의 ${disease.name} 예방 전자책`
    }
    activePage = 0
    renderExemplarNotice()
    renderEditorList()
    renderPictureBook(true)
    notify(`${disease.name} 모둠토의·모의실습 내용으로 5쪽 전자책 시나리오를 자동 구성했습니다.`)
  })

  // Copy full scenario to clipboard for Gemini Storybook / Book Creator / Tooning
  $s('#sb-copy-scenario-btn')?.addEventListener('click', async () => {
    syncEditorToScenes()
    const textToCopy = formatStorybookRecordContent({
      team: getGroup() || '우리 모둠',
      leaderAlias: currentLeader() || myAlias(),
      diseaseName: getDisease().name,
      caseTitle: getCaseInfo().title,
      storyTitle: $s('#storybook-title')?.value.trim() || '감염병 전자책',
      externalUrl: $s('#sb-external-url')?.value.trim() || '',
      scenes,
      attemptNumber: teamStorybookSubmissions().length + 1,
    })
    try {
      await navigator.clipboard.writeText(textToCopy)
      notify('시나리오 전체를 복사했습니다! Gemini Storybook, 북크리에이터, 투닝 등에 바로 붙여넣어 활용하세요.')
    } catch {
      notify('클립보드 복사를 지원하지 않는 환경입니다. 아래 EPUB 전자책 내보내기를 이용해 보세요.')
    }
  })

  // Export real EPUB 3.0 e-book (.epub)
  $s('#sb-export-epub-btn')?.addEventListener('click', () => {
    syncEditorToScenes()
    const team = getGroup() || '우리모둠'
    const disease = getDisease()
    const title = $s('#storybook-title')?.value.trim() || `${team} ${disease.name} 전자책`
    const blob = createStorybookEpubBlob({
      title,
      team,
      leaderAlias: currentLeader() || myAlias(),
      diseaseName: disease.name,
      caseTitle: getCaseInfo().title,
      scenes,
      sceneSvgBuilder: (idx, sc) => renderCleanSceneArtworkSvg(idx, sc),
    })
    const safeName = `${team}_${disease.name}_전자책.epub`.replace(/[\\/:*?"<>|\s]+/g, '_')
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = safeName
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1200)
    notify(`표준 전자책 파일(${safeName})을 내려받았습니다! 북크리에이터·전자책 뷰어에서 바로 열 수 있어요.`)
  })

  $s('#storybook-title')?.addEventListener('input', renderPictureBook)

  $s('#sb-prev-page')?.addEventListener('click', () => flipBookCtrl?.prev())
  $s('#sb-next-page')?.addEventListener('click', () => flipBookCtrl?.next())

  $s('#sb-open-flip-modal')?.addEventListener('click', () => {
    syncEditorToScenes()
    openEbookFlipModal({
      title: $s('#storybook-title')?.value.trim() || defaultBookTitle(),
      team: getGroup() || '우리 모둠',
      aliases: availableAliases(),
      disease: isExemplarScenes ? '결핵' : getDisease().name,
      isExemplar: isExemplarScenes,
      scenes: effectiveScenesForBook(),
      externalUrl: $s('#sb-external-url')?.value.trim() || '',
      recordedAudioUrl,
      notify,
    })
  })

  $s('#sb-share-link-btn')?.addEventListener('click', async () => {
    const ext = $s('#sb-external-url')?.value.trim()
    const shareUrl = ext || `${window.location.origin}/?view=storybook&ebook=preview`
    try {
      await navigator.clipboard.writeText(shareUrl)
      notify(`전자책 공유 접속 주소를 복사했습니다: ${shareUrl}`)
    } catch {
      notify(`전자책 공유 접속 주소: ${shareUrl}`)
    }
  })

  $s('#sb-speak-btn')?.addEventListener('click', () => speakAllScenes(0, false))
  $s('#sb-speak-current-btn')?.addEventListener('click', () => speakAllScenes(Math.max(0, Math.min(scenes.length - 1, activePage > 0 ? activePage - 1 : 0)), true))
  $s('#sb-stop-btn')?.addEventListener('click', stopSpeech)
  $s('#sb-voice-preview-btn')?.addEventListener('click', () => speakAllScenes(0, false))
  $s('#sb-voice-stop-btn')?.addEventListener('click', stopSpeech)
  $s('#sb-rate-select')?.addEventListener('change', (e) => { speechRate = Number(e.target.value) || 1.0 })

  $s('#sb-record-mic-btn')?.addEventListener('click', async () => {
    const recBtn = $s('#sb-record-mic-btn')
    const audioEl = $s('#sb-recorded-audio')
    const micStatus = $s('#sb-mic-status')
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      mediaRecorder.stop()
      recBtn.textContent = '🎙️ 모둠 대표 직접 음성 녹음하기'
      return
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      notify('이 기기에서 마이크 녹음을 사용할 수 없습니다. AI 자동 음성 읽기를 이용해 주세요.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      audioChunks = []
      mediaRecorder = new MediaRecorder(stream)
      mediaRecorder.ondataavailable = (ev) => { if (ev.data.size > 0) audioChunks.push(ev.data) }
      mediaRecorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        if (recordedAudioUrl) URL.revokeObjectURL(recordedAudioUrl)
        const audioBlob = new Blob(audioChunks, { type: 'audio/webm' })
        recordedAudioSize = audioBlob.size
        recordedAudioUrl = URL.createObjectURL(audioBlob)
        if (audioEl) { audioEl.src = recordedAudioUrl; audioEl.hidden = false }
        if (micStatus) micStatus.textContent = `녹음 완료 (${Math.max(1, Math.round(recordedAudioSize / 1024))}KB) · 전자책 출간 및 최종 제출에 함께 포함됩니다.`
        renderLeaderPanel()
        renderPictureBook()
        notify('모둠 대표의 직접 낭독 음성이 녹음되어 전자책에 연결되었습니다.')
      }
      mediaRecorder.start()
      recBtn.textContent = '⏹️ 녹음 멈추기 (낭독 중…)'
      if (micStatus) micStatus.textContent = '🔴 녹음 중입니다. 시나리오를 읽은 뒤 멈추기를 눌러 주세요.'
    } catch {
      notify('마이크 권한이 허용되지 않았습니다.')
    }
  })

  async function handleStorybookSubmit() {
    syncEditorToScenes()
    const leader = currentLeader()
    const me = myAlias()
    const sess = getSession()
    const isTeacher = sess?.role === 'teacher'
    const subs = teamStorybookSubmissions()

    if (subs.length >= 3) {
      notify('전자책은 모둠당 최대 3회까지만 제출할 수 있습니다.')
      return
    }
    if (!leader) {
      notify('먼저 모둠 구성원 중 모둠 대표를 선정해 주세요.')
      return
    }
    if (!isTeacher && sess?.classCode && leader !== me) {
      notify(`모둠 대표(${leader})로 선정된 학생만 제출할 수 있습니다.`)
      return
    }

    const nextAttempt = subs.length + 1
    const team = getGroup().trim()
    if (!team) {
      const grp = document.querySelector('#group')
      grp?.focus()
      notify('상단 [모둠 별명] 칸에 우리 모둠 이름을 먼저 입력하거나 학생 개인 접속코드로 로그인해 주세요.')
      return
    }
    const disease = getDisease()
    const caseInfo = getCaseInfo()
    const storyTitle = $s('#storybook-title')?.value.trim() || `${team}의 ${disease.name} 예방 전자책`
    const externalUrl = $s('#sb-external-url')?.value.trim() || ''
    const baseContent = formatStorybookRecordContent({
      team,
      leaderAlias: leader,
      diseaseName: disease.name,
      caseTitle: caseInfo.title,
      storyTitle,
      externalUrl,
      scenes,
      attemptNumber: nextAttempt,
    })
    const content = recordedAudioUrl
      ? `${baseContent}\n\n[음성 출간 정보] 모둠 대표 직접 음성 녹음 포함 (${Math.max(1, Math.round(recordedAudioSize / 1024))}KB)`
      : `${baseContent}\n\n[음성 출간 정보] AI 5인 다중 화자 자동 음성 전자책`

    const btn = $s('#sb-submit-btn')
    btn.disabled = true
    try {
      await onSubmitted({
        kind: 'storybook',
        content,
        group: team,
        disease: disease.name,
        meta: {
          leaderAlias: leader,
          externalUrl,
          hasDirectVoiceRecording: Boolean(recordedAudioUrl),
          scenes: scenes.map(({ customImage, ...rest }) => rest),
          attemptNumber: nextAttempt,
        },
      })
      notify(`'${team}' 전자책을 제출했습니다. (${nextAttempt}/3회 완료 · 교사 화면에는 최종본 전달)`)
      refresh()
    } catch (err) {
      notify(err.message || '전자책 제출에 실패했습니다.')
      renderLeaderPanel()
    }
  }

  $s('#storybook-form')?.addEventListener('submit', (event) => {
    event.preventDefault()
    void handleStorybookSubmit()
  })
  $s('#sb-submit-btn')?.addEventListener('click', () => void handleStorybookSubmit())

  function refresh(forceRebuild = false) {
    if (forceRebuild || !scenes.length) {
      scenes = []
      ensureScenes()
    }
    const titleInput = $s('#storybook-title')
    if (titleInput) {
      titleInput.placeholder = titlePlaceholder()
    }
    renderExternalToolsHub()
    renderExemplarNotice()
    renderLeaderPanel()
    renderEditorList()
    renderPictureBook(true)
    updateVoiceUi()
    switchStep(activeStep)
  }

  function openPreviewModal() {
    ensureScenes()
    openEbookFlipModal({
      title: $s('#storybook-title')?.value.trim() || defaultBookTitle(),
      team: getGroup() || '우리 모둠',
      aliases: availableAliases(),
      disease: isExemplarScenes ? '결핵' : getDisease().name,
      isExemplar: isExemplarScenes,
      scenes: effectiveScenesForBook(),
      externalUrl: $s('#sb-external-url')?.value.trim() || '',
      recordedAudioUrl,
      notify,
    })
  }

  return { refresh, stopSpeech, switchStep, openPreviewModal }
}
