# 버스터콜 ⚡

모두가 되는 시간을 한 번에 찾는 약속 시간 조율 서비스 (when2meet 한국판)

👉 https://buster-call.vercel.app

## 기능
- 로그인 없이 약속 만들기: 이름, 날짜(드래그로 여러 날 선택), 시간대
- 링크 공유 (모바일 공유 시트 / 링크 복사)
- 이름(+선택 비밀번호)으로 입장해 가능한 시간을 드래그로 칠하기
- 모두의 시간 히트맵, 칸별 가능/불가 인원, 가장 많이 되는 시간 추천
- 모바일 반응형 (탭 전환, 날짜 페이지 넘김), 토스 스타일 UI

## 스택
Next.js 16 (App Router) · Tailwind CSS 4 · Upstash Redis · Vercel

## 로컬 실행
```bash
npm install
npm run dev
```
Redis 환경변수(`KV_REST_API_URL`, `KV_REST_API_TOKEN`)가 없으면 메모리 저장소로 동작합니다.
