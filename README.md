행사 준비 플래너



## 기능
- 월간 캘린더: 이전/다음 달 이동, 오늘(TODAY)·결혼식(WEDDING) 표시, 날짜별 할 일과 담당(신랑·신부·둘이) 배지
- 날짜 칸 클릭 → Monthly 탭이 그 날짜로 필터
- Monthly 탭: D-day, 이번 달 진행률, todo/doing/done 개수, 일·담당·상태 필터, 완료 체크
- Total 탭: 전체 todo/doing/done, 담당·중요도 필터, 월별 그룹 목록
- 카드 펼치기(∨): 제목, 설명, 상태·담당·중요도·날짜·비용·업체·예약 링크·메모 편집, 선행/후속 작업 이동, 삭제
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

- 이미 설치한 DB는 `supabase/migrations/` 의 파일을 날짜 순서대로 한 번씩 실행하세요 (제목 수정 기능: `2026-12-29-task-title-edit.sql`).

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

## 데이터 수정 · 노션 동기화
할 일 목록의 원본은 노션 「체크리스트」 데이터베이스입니다(열: 항목, 비고, 시작 순서, 완료일, 진행상태). 결제내역 열은 가져오지 않습니다.

**노션 → DB 동기화 (요청할 때 실행, 한 방향)**
Claude에게 "노션 동기화해줘"라고 요청하면 노션을 읽어 `notion-export.json` 으로 만든 뒤 아래를 실행합니다.

```bash
node scripts/sync-notion.mjs notion-export.json          # 바뀔 내용 미리보기
node scripts/sync-notion.mjs notion-export.json --apply  # DB 반영 + data/wedding.json 갱신
node scripts/generate-seed.mjs                           # supabase/seed.sql 재생성
```

- 항목 이름으로 짝지어 비고·시작 순서·완료일·진행상태를 노션 값으로 덮어씁니다. 노션에만 있는 항목은 추가, DB에만 있는 항목은 삭제합니다.
- 분류·담당·중요도·비용 등 노션에 없는 값은 웹에서 정한 값을 유지합니다.
- 웹에서 고친 비고·날짜·상태는 다음 동기화 때 노션 값으로 덮어써집니다. 이 네 가지는 노션에서 고쳐 주세요.
- **웹에서 제목을 바꾸면** DB의 `notion_title`(노션 항목 이름)으로 계속 짝지어서, 삭제·재생성 없이 웹에서 정한 값이 유지됩니다. 동기화 때 노션에서 바꿀 이름이 `notion-renames.json` 에 나오고, Claude가 노션 항목 이름도 같이 바꿉니다.
- 같은 이름의 할 일은 만들 수 없습니다(노션 동기화가 이름으로 짝짓기 때문).
- 노션에서만 항목 이름을 바꾸면 기존 항목 삭제 + 새 항목 추가로 처리됩니다.

**CSV에서 한 번에 가져오기**: `node scripts/import-checklist.mjs 웨딩_체크리스트.csv` → `data/wedding.json` 교체

변환 규칙(`scripts/checklist-map.mjs`): 완료→DONE, 진행중→DOING, 예정→PLANNED, 미지정→TODO / 비고의 링크는 글자만 설명에, 첫 링크 주소는 링크 칸에 / 시작 순서 → 메모(`시작 시기: …`) / 완료일 → 마감일 / 새 항목의 분류·담당은 이름으로 자동 지정.

로컬 모드에서는 브라우저 저장값(localStorage `wedding-planner-2027:v1`)을 지우면 새 JSON 이 반영됩니다.
