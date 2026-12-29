// 노션 「체크리스트」 → Supabase tasks 동기화 (노션이 원본, 한 방향)
// 사용법: node scripts/sync-notion.mjs <notion-export.json> [--apply]
//   notion-export.json: [{ "항목", "비고"(노션 마크다운), "시작 순서", "완료일"(YYYY-MM-DD), "진행상태" }, ...]
//   --apply 없이 실행하면 바뀔 내용만 출력합니다.
// 규칙: 항목 이름으로 짝지음 (DB의 notion_title = 노션 항목 이름. 웹에서 제목을 바꿔도 이 값으로 짝지음).
//       웹에서 바꾼 제목은 notion-renames.json 에 적어 두고, 노션 항목 이름을 바꾸면 다음 동기화 때 정리됨.
//       비고·시작 순서·완료일·진행상태를 노션 값으로 덮어씀.
//       노션에만 있는 항목은 추가, DB에만 있는 항목은 삭제. 분류·담당·중요도·비용 등 웹 전용 값은 유지.
//       결제내역은 가져오지 않음. 끝나면 data/wedding.json 의 tasks 도 DB 상태로 갱신.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rowToTask } from './checklist-map.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [file, flag] = process.argv.slice(2);
if (!file) { console.error('노션 내보내기 JSON 경로를 지정하세요'); process.exit(1); }
const apply = flag === '--apply';

const cfg = readFileSync(join(root, 'assets/js/config.js'), 'utf8');
const get = (k) => cfg.match(new RegExp(`${k}\\s*=\\s*'([^']*)'`))[1];
const URL_ = get('SUPABASE_URL') + '/rest/v1', KEY = get('SUPABASE_ANON_KEY'), PID = get('PROJECT_ID');
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' };
async function rest(method, path, body) {
  const r = await fetch(`${URL_}/${path}`, { method, headers: H, body: body && JSON.stringify(body) });
  if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${await r.text()}`);
  return r.status === 204 || r.status === 201 ? null : r.json();
}

const notion = JSON.parse(readFileSync(file, 'utf8')).map(rowToTask);
const dupes = notion.map(t => t.title).filter((t, i, a) => a.indexOf(t) !== i);
if (dupes.length) throw new Error(`노션에 같은 이름의 항목이 있습니다: ${dupes.join(', ')}`);

const db = await rest('GET', `tasks?project_id=eq.${PID}&select=*&order=id`);
if (db.length && !('notion_title' in db[0])) throw new Error('DB에 notion_title 칸이 없습니다. supabase/migrations/2026-12-29-task-title-edit.sql 을 먼저 실행하세요.');
// 짝짓기: 노션 이름(notion_title)이 같은 항목 → 없으면 현재 제목이 같은 항목
const keyOf = (d) => d.notion_title ?? d.title;
const byKey = new Map(db.map(t => [keyOf(t), t]));
const byTitle = new Map(db.map(t => [t.title, t]));
const SYNCED = ['status', 'due_date', 'description', 'booking_url', 'memo'];
let next = Math.max(0, ...db.map(t => +t.id.slice(4) || 0));

const updates = [], inserts = [], renames = [], matched = new Set(), pairOf = new Map();
for (const n of notion) {
  let d = byKey.get(n.title);
  if (!d || matched.has(d.id)) d = byTitle.get(n.title);
  if (!d || matched.has(d.id)) { inserts.push({ project_id: PID, id: `WED-${String(++next).padStart(3, '0')}`, ...n, notion_title: n.title }); continue; }
  matched.add(d.id); pairOf.set(n.title, d.id);
  const patch = Object.fromEntries(SYNCED.filter(k => (d[k] ?? null) !== (n[k] ?? null)).map(k => [k, n[k]]));
  if (d.notion_title !== n.title) patch.notion_title = n.title;   // 노션에서도 이름을 바꿨으면 기억한 이름을 갱신
  if (d.title !== n.title) renames.push({ id: d.id, notion: n.title, web: d.title });   // 웹에서 바꾼 제목 → 노션에 반영할 목록
  if (Object.keys(patch).length) updates.push({ id: d.id, title: d.title, patch, before: Object.fromEntries(Object.keys(patch).map(k => [k, d[k]])) });
}
const deletes = db.filter(t => !matched.has(t.id));

for (const u of updates) console.log(`수정 ${u.id} ${u.title}\n  전: ${JSON.stringify(u.before)}\n  후: ${JSON.stringify(u.patch)}`);
for (const t of inserts) console.log(`추가 ${t.id} ${t.title} (${t.status}, ${t.due_date ?? '날짜 없음'})`);
for (const t of deletes) console.log(`삭제 ${t.id} ${t.title}`);
for (const r of renames) console.log(`이름 변경 필요(노션) ${r.id} 「${r.notion}」 → 「${r.web}」`);
console.log(`\n수정 ${updates.length} · 추가 ${inserts.length} · 삭제 ${deletes.length} · 노션 이름 변경 필요 ${renames.length} (노션 ${notion.length}건, DB ${db.length}건)`);
// 웹에서 바꾼 제목 목록. 노션 「체크리스트」의 해당 페이지 '항목' 값을 web 으로 바꾸면 다음 동기화 때 정리됩니다.
writeFileSync(join(root, 'notion-renames.json'), JSON.stringify(renames, null, 2) + '\n');
if (renames.length) console.log('notion-renames.json 에 노션에서 바꿀 이름을 저장했습니다.');
if (!apply) { console.log('미리보기만 했습니다. 반영하려면 --apply'); process.exit(0); }

for (const u of updates) await rest('PATCH', `tasks?project_id=eq.${PID}&id=eq.${encodeURIComponent(u.id)}`, u.patch);
if (inserts.length) await rest('POST', 'tasks', inserts);
for (const t of deletes) {
  await rest('PATCH', `relative_deadline_rules?project_id=eq.${PID}&task_id=eq.${encodeURIComponent(t.id)}`, { task_id: null });
  await rest('DELETE', `tasks?project_id=eq.${PID}&id=eq.${encodeURIComponent(t.id)}`);
}

// 결과 확인 + 샘플 데이터(data/wedding.json) 갱신
const after = await rest('GET', `tasks?project_id=eq.${PID}&select=*&order=id`);
const deps = await rest('GET', `task_dependencies?project_id=eq.${PID}&select=task_id,depends_on_id`);
const bad = notion.filter(n => { const id = pairOf.get(n.title), d = after.find(t => id ? t.id === id : t.notion_title === n.title); return !d || SYNCED.some(k => (d[k] ?? null) !== (n[k] ?? null)); });
if (after.length !== notion.length || bad.length) throw new Error(`검증 실패: DB ${after.length}건, 불일치 ${bad.map(b => b.title).join(', ')}`);
const path = join(root, 'data/wedding.json');
const data = JSON.parse(readFileSync(path, 'utf8'));
const KEEP = ['id', 'title', 'category', 'start_date', 'due_date', 'status', 'priority', 'owner', 'description', 'estimated_cost_krw', 'actual_cost_krw', 'vendor', 'booking_url', 'memo'];
data.tasks = after.map(t => ({ ...Object.fromEntries(KEEP.filter(k => t[k] != null).map(k => [k, t[k]])),
  ...(t.notion_title && t.notion_title !== t.title ? { notion_title: t.notion_title } : {}),
  depends_on: deps.filter(x => x.task_id === t.id).map(x => x.depends_on_id) }));
data.project.last_updated = new Date().toISOString().slice(0, 10);
writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
console.log(`반영 완료: DB ${after.length}건이 노션과 일치합니다. data/wedding.json 갱신됨`);
