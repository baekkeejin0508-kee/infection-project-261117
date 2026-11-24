# HEALTH QUEST · 감염병 탐구 교실

보건간호과 2학년의 감염병 관리 수업을 위한 Vanilla JavaScript + Vite 앱입니다. 기존 Streamlit 프로젝트의 탐구·질문·PBL 의도를 반영했습니다. [기획 의도와 구현 범위](docs/PROJECT_PLAN.md), 코드 작업 규칙은 [AGENTS.md](AGENTS.md)를 참고하세요.

## 먼저 화면 보기: 계정·API 키 불필요

```powershell
npm.cmd install
npm.cmd run dev
```

터미널에 표시되는 Local 주소를 브라우저에서 엽니다. 보통 `http://localhost:5173/`이며 이미 사용 중이면 다른 포트가 표시됩니다. 서버는 실행한 채로 둡니다. 실행 중인 Vite 터미널에 다시 명령을 입력하지 말고, 재실행하려면 `Ctrl+C`로 먼저 종료하세요.

로그인 없이 자료 탐색, 감염병별 증상 개념도·비교표, 가상 상황 토의, 모의실습 활동지와 학습 기록 화면을 이용할 수 있습니다. 보건튜터의 ‘예시 대화 보기’에서는 준비된 체험 문구를 보여 줍니다.

체험 기록과 토의·활동지 초안은 사용 중인 브라우저에 저장됩니다. 로그인 후 교사의 수업 참여 승인을 받고 활동 화면에서 다시 저장하거나 제출해야 교사가 확인할 수 있습니다. 활동지는 편집 가능한 DOCX, 학습 기록은 JSON으로 내려받습니다. PDF 과제는 Word나 Google 문서에서 변환한 뒤 교사가 지정한 과제함에 올립니다. 공용 기기에서는 필요한 파일을 내려받은 뒤 ‘이 기기 기록·초안 지우기’를 사용하세요.

## 감염병 선택·현미경 사진·교육영상

상단 콤보박스에서 다음 12종을 선택할 수 있습니다. 같은 목록이 증상 비교표·보건튜터 질문·활동지의 학습 주제에도 반영됩니다.

- 호흡기 증상: 인플루엔자, 백일해, 코로나19, 결핵
- 발진·침샘 증상: 홍역, 수두, 성홍열, 유행성이하선염, 수족구병
- 소화기·전신 증상: 노로바이러스 감염증, 그룹 A형 로타바이러스 감염증, A형간염

2026년 11월 18일 [질병관리청 법정감염병 목록](https://dportal.kdca.go.kr/pot/ii/sttyInftnsds/sttyInftnsds.do)과 질환별 공식 자료를 참고했습니다. 노로바이러스·그룹 A형 로타바이러스 감염증은 제4급 장관감염증에 포함됩니다. 발생 빈도 순위를 제시하거나 모든 법정감염병을 나열한 목록은 아닙니다. 각 질환의 관찰 단서·전파·예방 설명에는 공식 원문 링크가 연결됩니다.

‘자료 탐색’ 상단의 병원체 관찰실은 기본으로 실제 현미경 사진을 보여 줍니다. CDC PHIL 사진 11종과 PLOS 논문의 EV71 사진 1종을 원본 색 그대로 앱에 저장했습니다. 염색·위색 사진은 자연색과 다르며, 흑백 사진도 있습니다. 촬영 방식, 색의 의미, 출처와 이용 조건을 각 사진 아래 표시합니다. 수족구병의 EV71은 여러 원인 중 하나입니다. 원본 출처·권리 정보는 `public/micrographs/sources.json`, 화면 설명은 `src/micrographs.js`에 있습니다.

‘움직이는 개념도’를 선택하면 기존 SVG 애니메이션을 볼 수 있습니다. 사진은 정지 이미지이며 실제 현미경 동영상으로 표시하지 않습니다. 개념도의 색·크기·회전과 이동은 학습용 연출로, 실제 운동성·증식 과정의 재현이나 진단 자료가 아닙니다. ‘움직임 멈추기’로 정지할 수 있고, 기기의 ‘동작 줄이기’ 설정을 존중합니다. API 키 없이 사진과 개념도를 볼 수 있습니다.

학생용 자료에는 교사의 이름이 포함된 수업교안 대신 질병관리청의 손씻기 카드뉴스를 연결했습니다. UI는 네이비·파스텔 블루·파스텔 코랄·화이트 네 계열을 사용하며 실제 사진의 원래 색은 유지합니다. 선택한 사이드바는 연한 블루 배경·진한 네이비 글자·코랄 표시선으로 구분하고, 버튼 클릭과 화면 전환에 짧은 움직임을 제공합니다.

교육영상 선택기에는 인플루엔자·백일해·홍역·결핵·노로바이러스·손씻기 영상 6편이 있습니다. 선택 질환의 개별 영상이 없는 경우 ‘공통 예방 · 손씻기’를 연결하고 공통 자료임을 표시합니다. 영상 ID와 게시 기관은 YouTube 공식 메타데이터로 확인했습니다. 재생 버튼을 클릭해야 외부 YouTube에 연결되며, 재생이 차단되면 ‘YouTube에서 보기’나 출처 링크를 사용합니다. 영상 제작연도를 표시하며 과거 접종·격리 안내는 최신 지침과 교사에게 확인해야 합니다. 자료 탐색 화면을 떠나거나 감염병·영상을 바꾸면 이전 재생을 중지합니다.

감염병 목록을 늘리는 것과 RAG 자료 업로드는 별개입니다. 원격 튜터는 실제 Vector Store에 들어 있는 수업자료를 검색합니다. `materials/수업자료-예시.md`는 기존 4종의 예시 요약이므로, 실제 수업에는 교사가 보유한 해당 질환의 자료를 별도로 검토해 연결하세요.

## 실제 수업 연결 순서

처음에는 연결 정보를 비워 두었습니다. 아래 설정을 완료해야 로그인·AI 검색·서버 제출이 동작합니다. 계정과 키를 채팅에 보내지 말고 본인의 로컬 환경과 Netlify에 직접 입력하세요.

### 1. Firebase 프로젝트와 Google 로그인

1. [Firebase 콘솔](https://console.firebase.google.com/)에서 프로젝트를 만들고 웹 앱을 등록합니다.
2. Authentication → 로그인 제공업체에서 Google을 활성화합니다.
3. Authentication의 승인된 도메인에 로컬 개발용 `localhost`, `127.0.0.1`과 실제 Netlify 도메인을 추가합니다. 학교 Google Workspace 계정의 외부 앱 접근 정책도 확인하세요.
4. Cloud Firestore 기본 데이터베이스를 만듭니다. 실제 수업 기록을 저장할 지역을 선택하세요.
5. 프로젝트 설정에서 웹 앱의 `firebaseConfig`를 확인하고, 아래 공개 웹 설정 4개를 루트 `.env.local`에 입력합니다.

```dotenv
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_APP_ID=
```

이 값들은 브라우저 연결용 공개 설정입니다. OpenAI 키나 서비스 계정 비밀키와는 다릅니다.

### 2. 서버용 서비스 계정과 데이터 보호

1. Firebase 프로젝트 설정 → 서비스 계정에서 서버용 Admin SDK 서비스 계정 키를 발급합니다. 서비스 계정은 해당 프로젝트의 Firebase Auth 관리·Firestore 접근 권한이 필요합니다.
2. JSON 전체를 서버 환경 변수 `FIREBASE_SERVICE_ACCOUNT_JSON`에 넣습니다. 로컬 `.env.local`에서는 JSON을 한 줄로 만들고 작은따옴표로 감쌉니다. `private_key` 안의 `\n`은 그대로 유지합니다. Netlify에는 JSON 전체를 환경 변수 값으로 등록합니다.
3. 서비스 계정 키 파일이나 내용을 저장소에 추가하지 마세요. 서비스 계정 JSON에는 절대로 `VITE_`를 붙이지 않습니다.
4. 다음 명령으로 이 저장소의 Firestore 규칙과 색인을 해당 프로젝트에 적용합니다.

```powershell
npx firebase-tools login
npx firebase-tools deploy --only firestore --project 본인의_FIREBASE_PROJECT_ID
```

`firestore.rules`는 브라우저의 Firestore 직접 읽기·쓰기를 모두 막습니다. 서버는 Firebase ID 토큰과 승인 역할을 확인한 다음 Admin SDK로 접근합니다. 학생은 본인 기록만, 교사는 이 프로젝트 수업의 전체 기록을 읽습니다. 학생 목록 쿼리에 필요한 복합 색인은 `firestore.indexes.json`에 있습니다. 색인 생성이 완료된 후 기록 조회를 사용하세요.

### 3. OpenAI 수업자료 Vector Store 만들기

1. [OpenAI 플랫폼](https://platform.openai.com/)에서 API 프로젝트와 키를 준비합니다.
2. 플랫폼의 Storage / Vector stores에서 수업용 Vector Store를 만들고, 사용 권한이 있는 교과서 발췌·교사 작성 자료·공식 지침 PDF/TXT를 올립니다. 업로드와 색인 처리가 완료되어야 합니다. 원문 URL을 설정하는 것만으로 파일이 자동 수집되지는 않습니다.
3. 먼저 이 프로젝트의 `materials/수업자료-예시.md`를 교사가 검토해 업로드해도 됩니다. 이것은 실제 교과서를 대체하지 않는 출처 포함 예시입니다. PDF가 이미지 스캔만 포함한다면 텍스트를 추출·검토한 자료를 준비하세요.
4. `vs_…` 형식의 Vector Store ID와 API 키를 서버 전용 환경 변수에 넣습니다. 같은 OpenAI 프로젝트에서 접근 가능한 키와 자료를 사용하세요.

```dotenv
OPENAI_API_KEY=
OPENAI_VECTOR_STORE_ID=
```

모델은 `server/openai.js`의 `gpt-5.4-mini`입니다. Responses API의 `file_search`를 요청마다 사용하고, 실제 응답의 `file_citation`에서 근거 파일명을 표시합니다. 인용이 없거나 교사 확인이 필요한 응답에는 교사 확인 안내를 표시합니다. 파일명이 있다는 이유만으로 임상적 정확성을 보장하지 않으므로 원문과 교사의 검토가 필요합니다. 웹검색·자동 자료 수집·AI 이미지 생성은 제공하지 않습니다.

### 4. 교사용 Google Sheets 질문 기록 (선택)

1. 위 서비스 계정이 속한 Google Cloud 프로젝트에서 Google Sheets API를 활성화합니다.
2. 교사용 스프레드시트를 만들고 탭 이름을 정확히 `질문기록`으로 정합니다.
3. 1행 A~K열에 다음 제목을 입력합니다.

```text
기록ID | 시각 | 사용자UID | 모둠 | 감염병 | 종류 | 질문 | 답변 | 근거파일 | 교사확인 | 상태
```

4. 이 스프레드시트만 서비스 계정 JSON의 `client_email` 주소에 편집자로 공유합니다. 학생에게 전체 시트를 공개하지 않습니다.
5. 주소의 `/d/` 다음부터 `/edit` 앞까지인 ID를 서버용 `GOOGLE_SHEET_ID`에 넣습니다.

튜터 질문과 교사 확인 요청이 서버에 저장되면 시트에 새 행을 추가합니다. 토의·모의실습·교사 답변의 원본은 Firestore에 보관합니다. 교사 답변 수정은 기존 시트 행을 갱신하지 않습니다. Sheets 실패가 Firebase 저장을 취소하지 않으며, 화면에 시트 실패 상태를 표시합니다. 자동 재시도는 하지 않으므로 Firebase 기록을 내려받아 누락분을 복구하세요. 시트와 대조할 때 기록ID를 사용하면 중복을 확인할 수 있습니다.

### 5. 로컬에서 서버까지 실행

`npm run dev`는 Vite 화면 체험용입니다. 실제 로그인 이후 `/api/…` 기능을 테스트하려면 Netlify Dev로 프런트와 서버 함수를 함께 실행합니다.

```powershell
node --env-file=.env.local --run dev:full
```

Node 22 이상에서 위 명령을 실행하면 `.env.local`의 서버 값까지 현재 실행에 전달됩니다. 처음에는 npx가 Netlify CLI 설치 여부를 물을 수 있습니다. Netlify Dev가 출력하는 주소를 사용하세요. 환경 변수 변경 후에는 `Ctrl+C`로 서버를 종료하고 다시 실행합니다. 공개 웹 설정을 바꾸면 Vite도 재시작하고 배포본도 재빌드해야 합니다.

### 6. 학생·교사 수업 참여 승인

누구나 Google 로그인할 수 있더라도 승인 전에는 수업 기록이나 OpenAI API를 사용할 수 없습니다.

1. 학생 또는 교사가 한 번 로그인합니다. 화면에 표시되는 ‘승인용 UID’를 운영자가 확인합니다.
2. 운영자의 로컬 `.env.local`에 서버용 서비스 계정 JSON이 있는 상태에서 역할을 지정합니다.

```powershell
node --env-file=.env.local scripts/set-role.mjs 실제_UID student
node --env-file=.env.local scripts/set-role.mjs 실제_UID teacher
```

3. 해당 사용자는 로그아웃 후 다시 로그인합니다. 교사 역할은 운영자가 확인한 교사에게만 부여하세요. 권한을 회수하려면 마지막 인수로 `remove`를 사용합니다.

학생은 본인 기록에서 교사 피드백을 확인합니다. 교사는 ‘학습 기록’에서 수업 전체 최신 100개 기록과 ‘교사 질문’ 요청에 답변할 수 있습니다. 하나의 Firebase 프로젝트를 하나의 수업 공간으로 사용하며, 여러 학교·수업의 권한 분리는 이 버전에 포함하지 않습니다.

## Netlify 배포

`netlify.toml`에 다음 설정이 포함되어 있습니다.

- Build command: `npm run build`
- Publish directory: `dist`
- Functions directory: `netlify/functions`
- `/api/*` 요청은 `api` 서버 함수로 전달

Netlify 환경 변수에는 Firebase 공개 웹 설정 4개를 등록합니다. 서버 전용인 `FIREBASE_SERVICE_ACCOUNT_JSON`은 기록 저장에, `OPENAI_API_KEY`와 `OPENAI_VECTOR_STORE_ID`는 실제 AI 튜터에, `GOOGLE_SHEET_ID`는 선택 사항인 질문 기록 사본에 사용합니다. 서버 전용 값은 Functions 실행 환경에서만 접근하도록 설정하고 `VITE_`를 붙이지 마세요. 비밀값 변경 후에는 Netlify의 재배포 절차를 따릅니다. Firebase 승인된 도메인에도 배포 주소를 추가하세요.

**이전 버전의 브라우저 직접 호출은 제거했습니다.** 기존 `.env.local`에 `VITE_OPENAI_API_KEY`가 있었다면 `OPENAI_API_KEY`로 이름을 옮겼습니다. `VITE_` 환경 변수는 키를 숨기지 못합니다. 과거 빌드나 공개 저장소에 키가 들어갔다면 해당 키를 폐기하고 새 키를 사용하세요.

설정이 없는 상태로도 화면 체험본을 배포할 수 있습니다. 연결 전 상태를 표시하고 실제 AI 답변·원격 제출이 성공했다고 표시하지 않습니다.

## 동작 범위와 검증

- 대화는 현재 탭의 메모리에만 유지하며 최근 최대 20개 메시지를 요청에 반영합니다. 초기화는 대화 문맥만 지우며 서버에 이미 저장된 질문 기록은 삭제하지 않습니다.
- 승인된 사용자 한 명당 한국 시간 하루 AI 요청 30회, 활동 저장 60회로 제한합니다. 실패한 AI 요청도 요청 횟수에 포함됩니다. 서버의 Firestore 트랜잭션으로 계산합니다.
- 학생 질문·답변은 OpenAI, Firestore 및 설정된 Google Sheets로 전달됩니다. `store: false`는 OpenAI의 모든 로그 보관을 없앤다는 의미는 아닙니다. 실제 수업에서는 기관의 개인정보·학습자료 이용 정책에 맞는 자료만 사용하세요.
- 교사 답변과 기록 조회는 새로고침으로 갱신합니다. 모둠 토의는 대면 토의를 기록하는 활동이며 실시간 공동 편집 기능은 아닙니다.
- 정적인 증상 그림은 관찰 위치를 돕는 SVG 개념도입니다. 임상 사진 또는 진단 이미지가 아니며, 질환 확정·등교 중지 기간을 판정하지 않습니다.

```powershell
npm.cmd test
npm.cmd run build
```

자동 테스트는 인증·역할 경계, 요청 검증, RAG 요청·인용 추출, 대화 유지·중복 전송 방지와 오류 복원을 모의 서비스로 확인합니다. 별도 브라우저 검사로 화면 전환, 비교표, 기기 기록, 제출 체험과 모바일 가로 넘침을 확인했습니다. 실제 Firebase·OpenAI·Sheets 계정 연결과 배포 검증은 설정 후에 진행해야 합니다.

## 참고한 문서

- [OpenAI Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create)
- [File Search와 Vector Store](https://developers.openai.com/api/docs/guides/tools-file-search)
- [GPT-5.4 mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini)
- [Firebase 웹 설정](https://firebase.google.com/docs/web/setup), [Google 로그인](https://firebase.google.com/docs/auth/web/google-signin)
- [Firebase ID 토큰 검증](https://firebase.google.com/docs/auth/admin/verify-id-tokens), [승인 역할](https://firebase.google.com/docs/auth/admin/custom-claims)
- [Google Sheets 행 추가](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets.values/append)
- [Netlify Functions](https://docs.netlify.com/build/functions/get-started/)
