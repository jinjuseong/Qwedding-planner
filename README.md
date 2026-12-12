행사 준비 플래너



## 기능
- 월간 캘린더: 이전/다음 달 이동, 오늘(TODAY)·결혼식(WEDDING) 표시, 날짜별 할 일과 담당(신랑·신부·둘이) 배지
- 날짜 칸 클릭 → Monthly 탭이 그 날짜로 필터
- Monthly 탭: D-day, 이번 달 진행률, todo/doing/done 개수, 일·담당·상태 필터, 완료 체크
- Total 탭: 전체 todo/doing/done, 담당·중요도 필터, 월별 그룹 목록
- 카드 펼치기(∨): 설명, 상태·담당·중요도·날짜·비용·업체·예약 링크·메모 편집, 선행/후속 작업 이동, 삭제
- + 버튼: 할 일 추가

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
scripts/sync-notion.mjs    노션 → Supabase 동기화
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

## 노션 자동 동기화
할 일 목록의 원본은 노션 **2027 Wedding › 체크리스트** 데이터베이스입니다. `.github/workflows/notion-sync.yml` 이 15분마다(또는 Actions 탭에서 *Run workflow* 를 누르면 즉시) 노션 내용을 Supabase `tasks` 테이블에 반영합니다. 사이트는 실시간 구독 중이라 새로고침 없이 바뀝니다.

### 처음 한 번 설정
1. https://www.notion.so/profile/integrations 에서 **새 통합(Internal)** 만들기 → 권한은 *콘텐츠 읽기* 만 → 시크릿(`ntn_…`) 복사
2. 노션 체크리스트 데이터베이스 오른쪽 위 `•••` → **연결(Connections)** → 방금 만든 통합 추가
3. GitHub 저장소 **Settings → Secrets and variables → Actions → New repository secret**
   - `NOTION_TOKEN` = 1번의 시크릿
   - (선택) `SUPABASE_SERVICE_KEY` = Supabase service_role 키. 비우면 `config.js` 의 anon 키로 씁니다.
4. **Actions → Sync from Notion → Run workflow** 로 첫 동기화

### 동기화 규칙 (노션 → DB 한 방향)
| 노션 | 사이트(DB) |
|---|---|
| 항목 | 제목 |
| 완료일 | 마감일 |
| 진행상태 | 상태 (완료→done, 진행중→doing, 예정→planned, 미지정→todo) |
| 비고 | 설명 (첫 링크는 예약 링크 칸에도) |
| 시작 순서 | 메모의 `시작 시기: …` 줄 (나머지 메모는 유지) |

- **노션에서 바뀐 칸만** 덮어씁니다. 사이트에서 고친 내용은 노션의 같은 칸이 바뀌기 전까지 그대로 남습니다.
- 노션에 새 행 → 새 할 일(`WED-0xx`) 추가. 분류·담당·중요도는 항목 이름으로 자동 지정되고 이후엔 사이트 값이 유지됩니다.
- 노션에서 행 삭제 → 연결된 할 일도 삭제. 사이트에서 직접 추가한 할 일은 건드리지 않습니다.
- 사이트에서의 수정은 노션으로 되돌아가지 않습니다.
- 노션 행과 할 일의 연결 정보는 `data/notion-sync.json`, DB 사본은 `data/wedding.json`·`supabase/seed.sql` 에 자동 커밋됩니다.

로컬에서 실행: `NOTION_TOKEN=ntn_… node scripts/sync-notion.mjs --dry-run` (`--dry-run` 을 빼면 실제 반영)

## 데이터 수정 (CSV, 예전 방식)
할 일 목록은 웨딩 체크리스트 CSV(열: 항목, 비고, 시작 순서, 완료일, 진행상태)에서 가져옵니다. 결제내역 열은 가져오지 않습니다.

```bash
node scripts/import-checklist.mjs 웨딩_체크리스트.csv   # data/wedding.json 의 tasks 교체
node scripts/generate-seed.mjs                         # supabase/seed.sql 재생성
```

- 진행상태: 완료→DONE, 진행중→DOING, 예정→PLANNED, 미지정→TODO
- 비고 → 설명(첫 URL은 링크 칸에도 저장), 시작 순서 → 메모(`시작 시기: …`), 완료일 → 마감일
- 분류·담당은 항목 이름으로 자동 지정(예: 혼주 → 가족, 신랑 예복 → 신랑). 화면에서 수정할 수 있습니다.

로컬 모드에서는 브라우저 저장값(localStorage `wedding-planner-2027:v1`)을 지우면 새 JSON 이 반영됩니다.
