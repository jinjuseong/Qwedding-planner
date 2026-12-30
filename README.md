행사 준비 플래너



## 기능
- 월간 캘린더: 이전/다음 달 이동, 오늘(TODAY)·결혼식(WEDDING) 표시, 날짜별 할 일과 담당(신랑·신부·둘이) 배지
- 날짜 칸 클릭 → Monthly 탭이 그 날짜로 필터
- Monthly 탭: D-day, 이번 달 진행률, todo/doing/done 개수, 일·담당·상태 필터, 완료 체크
- Total 탭: 전체 todo/doing/done, 담당·중요도 필터, 월별 그룹 목록
- 카드 펼치기(∨): 제목, 설명, 상태·담당·중요도·날짜·비용·업체·예약 링크·메모 편집, 선행/후속 작업 이동, 삭제
- + 버튼: 할 일 추가
- 알림(Today 왼쪽 벨): 새로 등록·수정된 할 일과 바뀐 내용을 안 읽은 개수와 함께 표시. 누르면 해당 날짜로 이동하고 읽음 처리(목록은 유지). 이 브라우저에서 직접 고친 내용은 제외되며, 읽음 상태는 브라우저마다 따로 저장(localStorage `wedding-planner-2027:notify:v1`)

## 구조
```
index.html
assets/css/style.css    Figma 색·폰트·간격 값 (상단 :root 변수)
assets/img/             Figma에서 내보낸 아이콘 SVG
assets/js/config.js     Supabase 연결 설정
assets/js/store.js      데이터 계층 (로컬 / Supabase)
assets/js/app.js        화면 렌더링·이벤트
data/wedding.json       원본 데이터 (md → JSON)
supabase/schema.sql     DB 스키마 + RLS + 트리거 + 실시간
supabase/seed.sql       초기 데이터 (자동 생성)
scripts/generate-seed.mjs  wedding.json → seed.sql
```

## 동작 모드
| 모드 | 조건 | 저장 위치 |
|---|---|---|
| 로컬 | `config.js` 비어 있음 (기본) | 각자 브라우저 localStorage |
| 공동 편집 | Supabase URL·anon key 설정 | Supabase Postgres, 두 사람 실시간 동기화 |

## 1. GitHub Pages 배포
1. 이 폴더를 GitHub 저장소로 push (`main` 브랜치)
2. 저장소 **Settings → Pages → Source: GitHub Actions**
3. push 할 때마다 `.github/workflows/deploy.yml` 이 자동 배포

## 2. 데이터베이스 (Supabase)
로그인 없이 누구나 조회·추가·수정·삭제할 수 있는 **공개 편집** 방식입니다. 사이트 주소를 아는 사람은 모두 편집할 수 있습니다.

1. Supabase SQL Editor에서 `supabase/setup-all.sql` 하나만 실행 (테이블 + 공개 권한 + 초기 데이터)
   - 어떤 상태에서든 다시 실행 가능. 단, 할 일 데이터는 `data/wedding.json`(체크리스트 CSV) 상태로 초기화됩니다.
2. `assets/js/config.js`에 Project URL과 anon(public) 키 입력 → push 하면 자동 배포

### 테이블
| 테이블 | 내용 |
|---|---|
| `projects` | 예식일·시간·장소·하객 수·예산 목표·준비 원칙 |
| `project_members` | (공개 편집 모드에서는 사용하지 않음) |
| `confirmed_items` | 확정 완료 항목 |
| `tasks` | 할 일 (md 의 data_model 필드 전체) |
| `task_dependencies` | 선행 작업 관계 |
| `shoots` | 실내/야외 촬영 정보 (예비일 포함) |
| `relative_deadline_rules` | 촬영일 기준 상대 마감 규칙 → 트리거로 tasks.due_date 자동 갱신 |
| `recurring_rules` | 반복 작업 규칙 (RRULE, 단발 작업과 분리) |
| `honeymoon` | 신혼여행 계획 |
| `v_task_blockers`, `v_budget_summary` | 막힌 작업 / 예산 집계 뷰 |

## 노션 자동 동기화 (양방향)
노션 「체크리스트」 데이터베이스(2027 Wedding 페이지 안)와 웹의 할 일이 자동으로 맞춰집니다.

| 방향 | 언제 |
|---|---|
| 웹 → 노션 | 웹에서 추가·수정·삭제하면 몇 초 안에 |
| 노션 → 웹 | 5분마다 |

- 맞추는 칸: 항목 ↔ 제목, 비고 ↔ 메모(설명)·예약 링크, 시작 순서 ↔ 메모의 `시작 시기: …` 줄, 완료일 ↔ 마감일, 진행상태 ↔ 상태
  (완료↔DONE, 진행중↔DOING, 예정↔PLANNED, 미지정↔TODO, 웹의 '가안'은 노션에서 '예정')
- 노션에서 진행상태가 **미지정**인 항목은 웹에서 보이지 않습니다(캘린더·목록·개수 모두). 웹에서 상태를 「미지정(숨김)」으로 바꾸면 숨겨지고, 웹에서 새로 추가하거나 완료 체크를 풀면 「예정」이 됩니다.
- 분류·담당·중요도·비용·업체·선행 작업은 웹에만 있습니다. 결제내역·500 관계 열은 건드리지 않습니다.
- 노션 페이지 ID로 짝지으므로 제목을 어느 쪽에서 바꿔도 같은 할 일입니다.
- 같은 칸을 양쪽에서 고쳤으면 나중에 고친 쪽이 반영됩니다. 웹에서 지우면 노션 페이지는 휴지통으로, 노션에서 지우면 웹에서도 삭제됩니다.
- 예약 링크가 비고 글에 없으면 노션 비고 끝에 🔗 링크로 붙습니다.

구성
- 서버 함수 `supabase/functions/notion-sync` (Supabase Edge Function). 노션 토큰은 Supabase 시크릿 `NOTION_TOKEN`
- DB: `supabase/migrations/2026-12-29-notion-auto-sync.sql` (트리거 + 5분 주기 작업 + `tasks.notion_page_id`)
- 상태 확인: SQL Editor 에서 `select last_run_at, last_result, last_error from notion_sync_state;`
- 노션 토큰을 새로 만들면 Supabase 대시보드 → Edge Functions → Secrets 에서 `NOTION_TOKEN` 값만 바꾸면 됩니다.

**CSV에서 한 번에 가져오기**: `node scripts/import-checklist.mjs 웨딩_체크리스트.csv` → `data/wedding.json` 교체

변환 규칙(`scripts/checklist-map.mjs`): 완료→DONE, 진행중→DOING, 예정→PLANNED, 미지정→TODO / 비고의 링크는 글자만 설명에, 첫 링크 주소는 링크 칸에 / 시작 순서 → 메모(`시작 시기: …`) / 완료일 → 마감일 / 새 항목의 분류·담당은 이름으로 자동 지정.

로컬 모드에서는 브라우저 저장값(localStorage `wedding-planner-2027:v1`)을 지우면 새 JSON 이 반영됩니다.
