# 🎬 우리들의 엔딩크레딧

졸업식 마무리용 웹앱. 학생이 휴대폰으로 학번·이름 입력 → 캐릭터 꾸미기 → 질문 3개에 답하면,
담임 선생님 화면에서 응답을 한눈에 보고, 학급 사진을 올리고, **엔딩크레딧 영상**을 상영할 수 있습니다.

## 주소
| 화면 | GitHub Pages (권장) | Apps Script 직접 |
|---|---|---|
| 학생 | https://ugyeong-lite.github.io/ending-credits/ | https://script.google.com/macros/s/AKfycbxTbhPzXlIkYedjzHeXHdX8jM5vCx2QC5YaDprVpLrO2AQpD2sr7kt9i2zeOY4CBoz3/exec |
| 선생님 | https://ugyeong-lite.github.io/ending-credits/teacher.html | 위 주소 + `?page=teacher` |
| 상영 | 선생님 화면의 "▶ 상영 화면 열기" | 〃 |

## 구조
```
GitHub Pages (화면: 학생 / 선생님 / 상영)
        │  fetch POST {fn, args}
        ▼
Google Apps Script doPost (Code.gs의 api* 함수)
        │
        ├─ 구글 스프레드시트 "우리들의 엔딩크레딧 데이터" (학급·학생 응답)
        └─ 구글 드라이브 폴더 "우리들의 엔딩크레딧 학급 사진"
```
- 화면 소스는 `src/*.html` 하나뿐입니다. Apps Script는 이 파일을 그대로 쓰고,
  GitHub Pages용 화면은 `build/build-web.js`가 같은 파일로 만들어 줍니다 (`google.script.run` → API 호출로 교체).
- GitHub Pages 쪽은 구글 상단 배너가 없고 전체화면(F)이 잘 동작합니다.

## 처음 한 번만: 구글 권한 승인
1. [스크립트 편집기](https://script.google.com/d/18Oxe0SDKCkyDOjvPD1TL41DacR6Q9BhqiK9TbcDHhlG-5YTuUtaX-Ai7/edit)에서 함수 `setup` 선택 → **실행**
2. 권한 검토 → 계정 선택 → 고급 → "우리들의 엔딩크레딧(으)로 이동" → **허용**
3. 그래도 접속이 안 되면: 배포 → 배포 관리 → 웹 앱 "액세스 권한: 모든 사용자" 확인

## 사용 순서
1. **선생님**: 선생님 화면 → 새 학급 만들기 (학년·반·담임 성함·비밀번호)
2. **학생**: QR/링크로 접속 → ① 학번·이름 ② 캐릭터 꾸미기 ③ 질문 응답 (성별 / 명장면 / 마지막 인사)
3. **선생님**: 응답 표·명장면 순위 확인, 휴대폰으로 학급 사진 업로드
4. **상영**: 교실 TV/프로젝터에서 상영 화면 → ▶ 상영 시작 (Microsoft Edge 권장: 한국어 남/여 음성이 더 많음)

## 영상 구성
1. 전체 화면 타이틀 – 교실에 모든 캐릭터가 모여 "우리들의 엔딩크레딧"
2. 화면 70%로 줄어들며 오른쪽에 엔딩크레딧이 올라감
   - 1번부터 차례로 교실 앞으로 나와 인삿말을 말풍선 + 음성(남/여, 학생마다 음높이·속도 다르게)으로 전함
   - 크레딧: 명장면 TOP5 박스(월 순서) ↔ 학생 명렬(5등분) ↔ 학급 사진이 번갈아 내려감
3. 다시 전체 화면 → 단체 사진(3·2·1 찰칵) → 폴라로이드처럼 작아지며 "출연 ○학년 ○반 일동 / 제작 ○○○ 선생님"

## 개발 · 배포
| 작업 | 명령 |
|---|---|
| 로컬 실행 (구글 서비스 목) | `node dev/server.js` → http://localhost:3200/exec , 테스트 데이터 `node dev/seed.js` |
| Pages 화면 로컬 확인 | `GAS_URL=http://localhost:3200/rpc node build/build-web.js` → http://localhost:3200/web/ |
| **한 번에 배포 (Pages + Apps Script)** | `npm run deploy` (Pages만 `-- --web`, Apps Script만 `-- --gas`) |
| GitHub Pages | `gh-pages` 브랜치로 배포됨 (`build/deploy.js`가 빌드 후 push) |
| Apps Script (주소 유지) | `clasp push` → `clasp deploy -i AKfycbxTbhPzXlIkYedjzHeXHdX8jM5vCx2QC5YaDprVpLrO2AQpD2sr7kt9i2zeOY4CBoz3` |

> push 할 때마다 자동 배포하고 싶으면: `gh auth refresh -s workflow` 로 권한을 받은 뒤
> `build/pages-workflow.yml` 을 `.github/workflows/pages.yml` 로 옮기고, 저장소 Settings → Pages → Source 를 "GitHub Actions"로 바꾸면 됩니다.

Apps Script 주소가 바뀌면 `build/web.config.json`의 `gasUrl`만 고치면 됩니다.
