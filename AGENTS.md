# 프로젝트 작업 규칙

향후 코드 작업을 시작하기 전에 이 문서와 기존 파일 및 설정을 먼저 확인하고, 필요한 부분만 수정합니다.

1. Vanilla JavaScript와 Vite를 사용하며, HTML, CSS, JavaScript는 각각 분리된 파일로 작성합니다.
2. `index.html`은 프로젝트 루트에, 애플리케이션 CSS와 JavaScript 파일은 `src/`에 둡니다. `vite.config.js` 등 설정 파일은 프로젝트 루트에 둡니다.
3. JavaScript는 `type="module"`로 연결합니다. CSS는 JavaScript 진입 파일에서 import하여 Vite 빌드에 포함합니다.
4. 외부 JavaScript 라이브러리는 `npm install`로 설치하고 import하여 사용합니다. CDN 방식은 사용하지 않습니다.
5. 기존 파일과 설정을 우선 확인하고 재사용하며, 필요한 부분만 수정합니다.
6. Vite의 기본 진입점인 루트 `index.html`과 기본 빌드 출력 폴더 `dist/`를 사용합니다. 불필요한 설정을 추가하지 않습니다.
7. 빌드에 영향을 주는 변경 후에는 `npm run build`로 빌드 성공 여부를 확인합니다.
8. 학생용 공개 서비스에서는 Netlify 서버 함수를 사용합니다(사용자 승인). OpenAI 호출과 서비스 계정 인증은 `server/` 및 `netlify/functions/`에서만 처리합니다. 브라우저 JavaScript에 OpenAI 키나 서비스 계정 비밀키를 포함하지 않습니다.
9. `VITE_` 접두사는 공개 가능한 Firebase 웹 설정에만 사용합니다. OpenAI 키는 서버 전용 `OPENAI_API_KEY`로 설정합니다. 기존 `VITE_OPENAI_API_KEY`는 사용하지 않습니다.
10. 학습 기록은 로그인한 사용자와 서버에서 승인한 `tutorRole` 권한으로 보호합니다. 시연 예시, 이 기기 저장, 실제 AI 응답과 서버 제출 상태를 구분합니다.
11. 학생용 자료에 개인 교사의 이름이 포함된 수업교안을 연결하지 않습니다. 현미경 이미지는 병원체·촬영 방식·염색/위색 여부·공개 출처와 이용 조건을 확인하고 실제 촬영 자료와 개념도를 구분합니다.
12. UI 기본 색은 네이비·블루·코랄·화이트 네 계열 이하로 사용합니다. 블루·코랄 배경과 버튼은 연한 파스텔톤으로, 글자는 읽기 쉬운 진한 네이비로 표시합니다. 실제 현미경 사진의 원본 색은 바꾸지 않습니다. 버튼의 선택·클릭 상태를 명확히 표시하고 동작 줄이기 설정을 존중합니다.

## Netlify 배포

GitHub 저장소를 Netlify에 연결하고 다음 값을 사용합니다.

- Build command: `npm run build`
- Publish directory: `dist`
