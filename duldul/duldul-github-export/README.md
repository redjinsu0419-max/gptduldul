# 둘둘

진수·현주·진범·은혜 네 사람이 함께 사용하는 가족 약속·나들이 PWA입니다.  
이 저장소는 현재 배포된 둘둘 프로젝트의 소스 구조를 그대로 내보낸 GitHub용 사본입니다.

## 기술 구성

- React 19, Next.js App Router, TypeScript
- Vinext + Vite 8
- Cloudflare Workers 런타임
- Cloudflare D1 + Drizzle ORM: 약속, 대화, 지출, 포인트, 접속, 게임 데이터
- Cloudflare R2: 약속 사진
- PWA: 앱 매니페스트, 서비스 워커, 192/512/180px 아이콘
- 외부 연동: 한국관광공사 TourAPI, TMAP API, Gemini API, Open-Meteo

> 이 프로젝트는 `src/` 대신 `app/`, `lib/`, `db/`, `worker/`를 사용하는 App Router 구조입니다.  
> 빌드 설정도 `vite.config.js`가 아니라 현재 프로젝트의 원본인 `vite.config.ts`입니다.

## 현재 구현된 기능

- 입장 코드 기반 비공개 앱 접근 및 기기별 프로필 기억
- 진수·현주·진범·은혜 프로필, 현재 상태 설정과 자동 만료
- 홈 최근 대화 2개 표시, 24시간 뒤 홈 배너에서 자동 숨김, 전체 토크 보관·삭제
- 식사·커피·드라이브·기타 약속 등록, 달력, 참석·미정·불참 응답
- 다가오는 약속 자동 표시, 지난 약속 검색·수정·삭제
- 약속별 다중 사진 업로드, 원본 보기와 삭제
- 부산·경남 축제 추천, 거리·예상시간 계산, 상세 링크, 약속 등록
- Gemini 기반 개인화 AI 나들이 비서
- TMAP 기반 장소 검색·경로·교통·통행료·주변 유가 조회와 계산값 대체 처리
- Open-Meteo 기반 목적지 날씨 표시
- 차량명, 연료 종류, 연비, 출발지, 계산용 유가 설정
- 둘둘포인트 송금, 관리자 지급·회수, 거래 기록
- 사다리·폭탄 돌리기·섯다·블랙잭·스톱워치 게임
- 지정 사용자 초대형 실시간 게임방, AI 블랙잭 연습, Hit/Stand 선택
- 일일 게임 손실 10,000P 제한 로직과 포인트 정산
- 관리자용 접속 현황과 회원별 총 접속 횟수
- 영수증 OCR/직접 입력 장부, 월별·연도별 지출 통계
- PWA 설치, 오프라인 셸 캐시, 브라우저 알림 설정
- 약속·토크·포인트·지출·사진 등 서버 저장

## 폴더 구조

```text
.
├── .openai/               # Sites 프로젝트 및 D1/R2 논리 바인딩
├── .vinext/               # 프로젝트에 포함된 로컬 폰트 리소스
├── app/                   # 화면, 컴포넌트, App Router API
├── build/                 # Sites/Vite 빌드 플러그인
├── db/                    # Drizzle DB 연결과 스키마
├── drizzle/               # D1/SQLite 마이그레이션과 메타데이터
├── examples/              # D1 예제 코드
├── lib/                   # 접근 제어, Gemini, TMAP, 런타임 유틸리티
├── public/                # PWA, 이미지, 아이콘, 서비스 워커
├── scripts/               # 설치·빌드·검증 스크립트
├── tests/                 # 렌더링/아티팩트 테스트
├── worker/                # Cloudflare Worker 진입점
├── package.json
├── package-lock.json
└── vite.config.ts
```

## 로컬 실행

### 준비 사항

- Node.js `22.13.0` 이상
- npm
- Linux 환경 권장

### 설치 및 시작

```bash
npm ci
cp .env.example .dev.vars
npm run dev
```

터미널에 표시되는 로컬 주소를 브라우저에서 여세요.

`.dev.vars`에 실제 키를 넣더라도 Git에 커밋하지 마세요. 키가 없어도 일부 화면은 열리지만, 해당 외부 연동과 서버 기능은 제한됩니다.

### 검사와 프로덕션 빌드

```bash
npm run lint
npm test
npm run build
npm run start
```

## 환경변수

필요한 이름은 `.env.example`에만 정리되어 있습니다.

| 변수 | 용도 |
|---|---|
| `INVITE_CODE` | 앱 입장 코드 |
| `SESSION_TOKEN` | 입장 성공 후 세션 쿠키 검증값 |
| `TOUR_API_KEY` | 한국관광공사 TourAPI |
| `TMAP_APP_KEY` | TMAP 장소·경로·교통·유가 |
| `GEMINI_API_KEY` | Gemini 대화 응답 |

실제 값은 ZIP에 포함되어 있지 않습니다.

## 데이터베이스와 파일 저장소

- D1 바인딩 이름: `DB`
- R2 바인딩 이름: `BUCKET`
- 스키마: `db/schema.ts`
- 마이그레이션: `drizzle/*.sql`
- Sites 바인딩 선언: `.openai/hosting.json`

새 환경에 배포할 때 D1 데이터베이스와 R2 버킷을 만든 뒤 위 바인딩 이름으로 연결하고, `drizzle/`의 SQL 마이그레이션을 순서대로 적용해야 합니다. 실제 운영 데이터와 업로드된 사진 파일은 이 ZIP에 포함되지 않습니다.

## Firebase

현재 프로젝트는 Firebase를 사용하지 않습니다. 따라서 Firebase 설정 파일은 원본 프로젝트에 존재하지 않으며 ZIP에도 추가하지 않았습니다.

## PWA 관련 파일

- `app/manifest.ts`
- `public/sw.js`
- `public/icon-192.png`
- `public/icon-512.png`
- `public/apple-touch-icon.png`
- `public/icon-source.svg`

## GitHub에 올리기

1. 이 ZIP을 풀고 폴더 안에서 새 Git 저장소를 만듭니다.
2. GitHub에서 빈 저장소를 하나 만듭니다.
3. 아래처럼 첫 커밋을 올립니다.

```bash
git init
git add .
git commit -m "Import current Duldul project"
git branch -M main
git remote add origin <새 GitHub 저장소 주소>
git push -u origin main
```

커밋하기 전 `.env`, `.dev.vars`, API 키, 비밀번호가 포함되지 않았는지 다시 확인하세요.

## 보안 주의

- 이 내보내기에는 API 키, 입장 코드, 세션 토큰, 실제 DB 데이터, 업로드 사진, `node_modules`, 빌드 결과물이 포함되지 않습니다.
- 앱 화면에 표시되는 설치 안내에서도 실제 입장 코드는 제거했습니다.
- 운영 키는 호스팅 서비스의 비밀 환경변수 기능으로만 설정하세요.
