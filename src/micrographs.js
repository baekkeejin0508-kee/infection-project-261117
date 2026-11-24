const phil = (id) => `https://wwwn.cdc.gov/phil/Details.aspx?pid=${id}`
const cdcLicense = 'https://www.cdc.gov/other/agencymaterials.html'
const colorNote = '색은 구조를 구분하기 위해 원 제공기관이 입힌 위색입니다. 병원체의 자연색이 아닙니다.'
const grayNote = '전자현미경으로 촬영한 흑백 사진입니다. 원본의 색을 임의로 바꾸지 않았습니다.'

const photos = [
  ['flu', 10072, '인플루엔자 바이러스 입자', '투과전자현미경(TEM) · 위색', 'CDC / Dr. F. A. Murphy', colorNote],
  ['pertussis', 2121, '그람 염색한 백일해균', '광학현미경 · 그람 염색', 'CDC', '염색한 배양 검체에서 관찰한 백일해균입니다. 색은 그람 염색에 따른 것으로 자연색과 다릅니다.'],
  ['measles', 10707, '홍역 바이러스의 단면', '투과전자현미경(TEM) · 위색', 'CDC / Cynthia S. Goldsmith; William Bellini', colorNote],
  ['varicella', 1878, '수두·대상포진 바이러스(VZV)', '투과전자현미경(TEM) · 흑백', 'CDC / B.G. Partin; Dr. Erskine Palmer', grayNote],
  ['covid', 23354, 'SARS-CoV-2 바이러스 입자', '투과전자현미경(TEM) · 위색', 'CDC / Hannah A. Bullock; Azaibi Tamin', colorNote],
  ['tuberculosis', 18138, '막대 모양의 결핵균', '주사전자현미경(SEM) · 위색', 'NIAID / CDC PHIL', colorNote],
  ['scarlet', 2110, '사슬처럼 배열된 A군 연쇄상구균', '광학현미경 · Pappenheim 염색', 'CDC', '성홍열의 원인균인 Streptococcus pyogenes를 염색해 관찰한 사진입니다. 염색 색상으로 형태를 구분합니다.'],
  ['mumps', 8758, '유행성이하선염 바이러스 입자', '투과전자현미경(TEM) · 음성 염색', 'CDC / Dr. F. A. Murphy', grayNote],
  ['norovirus', 10708, '노로바이러스 입자 무리', '투과전자현미경(TEM) · 위색', 'CDC / Charles D. Humphrey', colorNote],
  ['rotavirus', 178, '바퀴 모양의 로타바이러스 입자', '투과전자현미경(TEM) · 위색', 'CDC / Dr. Erskine Palmer; Bryon Skinner', `${colorNote} 사진의 형태만으로 그룹 A 여부를 확정하지 않습니다.`],
  ['hepatitis-a', 2739, 'A형간염 바이러스(HAV) 입자', '투과전자현미경(TEM) · 흑백', 'CDC / Betty Partin', grayNote],
]

export const micrographs = Object.fromEntries(photos.map(([id, pid, title, method, credit, note]) => [id, {
  image: `/micrographs/${id}.jpg`, title, method, credit, note,
  source: phil(pid), license: 'CDC PHIL · Public domain', licenseUrl: cdcLicense,
}]))

micrographs.hfmd = {
  image: '/micrographs/hfmd.png', title: '수족구병의 원인 중 하나인 엔테로바이러스 A71',
  method: '투과전자현미경(TEM) · 흑백 · 원논문 Figure 2',
  credit: 'Chia, Chung, Chiang, Chien, Ho & Lee (2014), PLOS Neglected Tropical Diseases',
  note: '원논문 Figure 2의 EV71 입자 사진(A·B)을 변경 없이 제공합니다. 수족구병은 다른 엔테로바이러스도 원인이 될 수 있습니다.',
  source: 'https://journals.plos.org/plosntds/article?id=10.1371/journal.pntd.0003044',
  license: 'CC BY 4.0 · 원본 변경 없음', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
}
