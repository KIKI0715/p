# AI Blog + 통화 요약

Express/MongoDB 백엔드(`backend/`)와 Flutter 앱(`mobile/`).

- **블로그**: AI와 나눈 대화를 개발 블로그 글로 만들어 Dev.to에 발행
- **통화 요약**: 통화 녹음 파일을 올리면 요약, 약속, 할 일, 결정 사항으로 정리

## 백엔드 실행

Node.js 20 이상, MongoDB, ffmpeg(`ffmpeg`, `ffprobe`)이 필요합니다.

```sh
cd backend
cp .env.example .env   # OPENAI_API_KEY, JWT_SECRET 입력
npm install
npm run dev
```

테스트에는 ffmpeg와 MongoDB가 필요하고, OpenAI는 가짜 서버를 씁니다.

```sh
TEST_MONGODB_URI=mongodb://localhost:27017 npm test
```

## 앱 실행

플랫폼 폴더가 저장소에 없으므로 처음 한 번 생성합니다.

```sh
cd mobile
flutter create . --project-name ai_blog_mobile --platforms android,ios
flutter run --dart-define=API_BASE_URL=http://<서버 IP>:3000/api
```

`API_BASE_URL`을 생략하면 `http://localhost:3000/api`를 씁니다. 배포할 때는 HTTPS 주소를 쓰세요.

## 통화 요약 동작 방식

1. 앱이 녹음 파일과 통화 날짜를 `POST /api/calls`로 올리면 바로 `202`를 받습니다.
2. 서버가 ffmpeg로 10분 단위 MP3로 나누고 `TRANSCRIBE_MODEL`로 전사합니다.
3. `SUMMARY_MODEL`이 전사문을 정리합니다. "다음 주 화요일" 같은 표현은 통화 날짜 기준으로 계산합니다.
4. 앱은 처리 중인 통화가 있는 동안 3초마다 상태를 확인합니다.

녹음 파일은 성공하든 실패하든 처리 후 삭제합니다. 전사문과 요약은 통화를 삭제할 때까지 DB에 남습니다.

알아둘 점:

- 전사문에 화자 표시가 없습니다. 할 일 담당자(나/상대방)는 문맥으로 추정하고, 불분명하면 "담당 불명확"으로 표시합니다.
- 처리는 서버 프로세스 안에서 돌기 때문에 서버를 한 대만 띄운다고 가정합니다. 여러 대로 늘리려면 작업 큐가 필요합니다.
