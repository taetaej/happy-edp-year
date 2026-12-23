# Happy EDP Year 2027

친구들끼리 하는 마니또 모바일 웹. 눈 내리는 비밀 우편국 콘셉트.

## 일정

| 날짜 | 내용 |
|---|---|
| ~ 12/26 | 비밀번호와 닉네임 등록, 위시 신청서, 기억력 조사, 옛날 사진 |
| 26일 이후, 운영자가 누를 때 | 운영 화면에서 **배정 시작** (모두 위시를 써야 눌린다) |
| 배정된 뒤 | 각자 나에 대한 힌트 3개와 관찰 일지(키워드 3개, 영화, 노래와 이유), 편지를 쓴다 (일지와 편지는 정체 공개 때 열린다) |
| 1/2, 1/5, 1/7 | 힌트가 하나씩 열린다 (한국 시간 0시) |
| 1/8 | 익명 질문 마감 |
| 1/9, 운영자가 누를 때 | 운영 화면에서 **공개 시작** → EDP 추억 모음, 정체 공개 |

날짜, 질문, 글자 수는 `server/rules.ts` 한 곳에서 바꾼다.

New Year Party 시간과 장소는 정해지면 운영 화면에서 적는다. 이용 가이드 문구는 `src/info.js` 에 있다.

## 지키는 것

- 섞어서 한 바퀴로 잇기 때문에 자기 자신이나 서로를 뽑지 않는다.
- 공개 전에는 운영자를 포함해 누구도 짝을 볼 수 없다. 단, DB(Neon 콘솔)를 직접 열면 보이니 `pairs`, `questions` 표는 열지 않는다.
- 운영 화면은 `ADMIN_NAME` 한 명만 쓸 수 있고 서버에서도 막는다.
- 참가자 이름은 코드에 적지 않고 환경변수로만 넣는다.

## 내 컴퓨터에서 보기

```bash
npm install
cp .env.example .env   # ROSTER, ADMIN_NAME 채우기
npm run dev            # http://localhost:5183
npm test
```

DB 를 따로 설치할 필요 없이 `.data` 폴더에 저장된다. `.env` 의 `EDP_TODAY=2027-01-05` 로 다른 날짜를 미리 볼 수 있다.

## Vercel 배포

1. Vercel 에서 이 저장소를 Import (Framework: Vite)
2. Storage → Neon Postgres 추가 → `DATABASE_URL` 이 자동으로 들어간다
3. Environment Variables 에 `ROSTER`, `ADMIN_NAME`, `SESSION_SECRET` 추가
4. Redeploy. 표는 처음 접속할 때 자동으로 만들어진다

테스트가 끝나면 운영 화면의 **전체 초기화**로 지운다. 친구가 한 명이라도 비밀번호를 정하면 막힌다. New Year Party 시간과 장소는 지워지지 않는다.

## 구조

Vite + 자바스크립트 화면(`src/`), Hono API(`server/`, Vercel 에서는 `api/index.ts`), Postgres(배포 Neon, 로컬 PGlite).
