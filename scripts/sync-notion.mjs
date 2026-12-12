// 노션 "체크리스트" 데이터베이스 → Supabase tasks 테이블 동기화 (한 방향: 노션 → DB)
//
// 사용법: node scripts/sync-notion.mjs [--dry-run]
// 환경변수
//   NOTION_TOKEN          노션 내부 통합(Integration) 시크릿 (필수)
//   NOTION_DATABASE_ID    체크리스트 데이터베이스 ID (기본값: 아래 DEFAULT_DB)
//   SUPABASE_URL          비우면 assets/js/config.js 값 사용
//   SUPABASE_KEY          service_role 키 권장. 비우면 config.js 의 anon 키 사용(공개 편집 정책이라 쓰기 가능)
//   NOTION_JSON           (테스트용) 노션 API 대신 읽을 JSON 파일 경로
//
// 동작
//   - 노션 행 ↔ 할 일 연결은 data/notion-sync.json 에 저장합니다 (노션 페이지 ID → WED-xxx).
//   - 노션에서 바뀐 칸만 DB에 덮어씁니다. 사이트에서 고친 내용은 노션의 같은 칸이 바뀌기 전까지 유지됩니다.
//   - 연결 안 된 노션 행: 같은 제목의 할 일이 있으면 연결, 없으면 새 할 일(WED-0xx) 추가.
//   - 노션에서 삭제(휴지통)된 행: 연결된 할 일도 삭제. 사이트에서 직접 만든 할 일은 건드리지 않습니다.
//   - 끝나면 DB 상태를 data/wedding.json 에 기록하고 supabase/seed.sql 을 다시 만듭니다.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { STATUS, category, owner, priority, firstUrl, startMemo, replaceStartInMemo } from './lib/checklist-rules.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const DRY = process.argv.includes('--dry-run');
const DEFAULT_DB = '17f3bf99a57883739882019a0e31999c';
const MAP_PATH = join(root, 'data/notion-sync.json');
const JSON_PATH = join(root, 'data/wedding.json');

const config = readFileSync(join(root, 'assets/js/config.js'), 'utf8');
const fromConfig = (name) => (config.match(new RegExp(`export const ${name} = '([^']*)'`)) || [])[1] || '';
const SUPABASE_URL = (process.env.SUPABASE_URL || fromConfig('SUPABASE_URL')).replace(/\/$/, '');
const SUPABASE_KEY = process.env.SUPABASE_KEY || fromConfig('SUPABASE_ANON_KEY');
const PID = fromConfig('PROJECT_ID');
if (!SUPABASE_URL || !SUPABASE_KEY || !PID) fail('Supabase URL/키/PROJECT_ID 를 찾을 수 없습니다.');

function fail(msg) { console.error('✖ ' + msg); process.exit(1); }
const log = (...a) => console.log(...a);

/* ---------------- Notion ---------------- */
const richText = (arr = []) => arr.map((t) => {
  const text = t.plain_text || '';
  const href = t.href;
  return href && !text.includes(href) ? `${text} ${href}` : text;
}).join('').trim();

function fromNotionPage(page) {
  const p = page.properties;
  const get = (name) => p[name] || {};
  const title = richText(get('항목').title);
  const note = richText(get('비고').rich_text) || null;
  const statusName = get('진행상태').status?.name || get('진행상태').select?.name || '';
  if (statusName && !STATUS[statusName]) console.warn(`⚠ 알 수 없는 진행상태 "${statusName}" (${title}) → todo`);
  return {
    notion_id: page.id.replace(/-/g, ''),
    last_edited: page.last_edited_time,
    fields: {
      title,
      due_date: (get('완료일').date?.start || '').slice(0, 10) || null,
      status: STATUS[statusName] || 'todo',
      description: note,
      booking_url: firstUrl(note),
      start: get('시작 순서').select?.name || null,
    },
  };
}

async function notionRows() {
  if (process.env.NOTION_JSON) return JSON.parse(readFileSync(process.env.NOTION_JSON, 'utf8')).map(fromNotionPage);
  const token = process.env.NOTION_TOKEN;
  if (!token) fail('NOTION_TOKEN 이 없습니다.');
  const db = (process.env.NOTION_DATABASE_ID || DEFAULT_DB).replace(/-/g, '');
  const pages = [];
  let cursor;
  do {
    const res = await fetch(`https://api.notion.com/v1/databases/${db}/query`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' },
      body: JSON.stringify({ page_size: 100, ...(cursor && { start_cursor: cursor }) }),
    });
    const body = await res.json();
    if (!res.ok) {
      if (res.status === 404) fail('노션 데이터베이스를 찾을 수 없습니다. 체크리스트 DB의 ••• → 연결(Connections)에 통합을 추가했는지 확인하세요.');
      fail(`노션 API 오류 ${res.status}: ${body.message}`);
    }
    pages.push(...body.results);
    cursor = body.has_more ? body.next_cursor : null;
  } while (cursor);
  return pages.filter((p) => !p.archived && !p.in_trash).map(fromNotionPage);
}

/* ---------------- Supabase (REST) ---------------- */
async function sb(method, path, body) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json', Prefer: 'return=representation',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) fail(`Supabase ${method} ${path} → ${res.status} ${text}`);
  return text ? JSON.parse(text) : null;
}
const taskFilter = (id) => `tasks?project_id=eq.${PID}&id=eq.${encodeURIComponent(id)}`;

/* ---------------- Sync ---------------- */
const rows = (await notionRows()).filter((r) => r.fields.title);
if (!rows.length) fail('노션에서 가져온 항목이 0개입니다. 안전을 위해 중단합니다.');

const map = existsSync(MAP_PATH) ? JSON.parse(readFileSync(MAP_PATH, 'utf8')) : { pages: {} };
const tasks = await sb('GET', `tasks?project_id=eq.${PID}&select=*&order=id`);
const byId = new Map(tasks.map((t) => [t.id, t]));
const linkedTaskIds = new Set(Object.values(map.pages).map((m) => m.task_id));
let nextNum = Math.max(0, ...tasks.map((t) => +(/^WED-(\d+)$/.exec(t.id)?.[1] || 0))) + 1;
const stats = { added: 0, updated: 0, linked: 0, deleted: 0, unchanged: 0 };

// 노션 칸 → DB 패치. prev 가 없으면(처음 연결) 노션 값을 모두 반영합니다.
function patchFor(task, f, prev) {
  const patch = {};
  const changed = (k) => !prev || prev[k] !== f[k];
  for (const k of ['title', 'due_date', 'status', 'description']) {
    if (changed(k) && task[k] !== f[k]) patch[k] = f[k];
  }
  if (changed('booking_url') && (prev || f.booking_url) && task.booking_url !== f.booking_url) patch.booking_url = f.booking_url;
  if (changed('start')) {
    const memo = replaceStartInMemo(task.memo, f.start);
    if (memo !== task.memo) patch.memo = memo;
  }
  return patch;
}

const seen = new Set();
for (const row of rows) {
  const { notion_id: nid, fields: f } = row;
  seen.add(nid);
  const link = map.pages[nid];
  let task = link && byId.get(link.task_id);

  if (link && !task) {
    // 사이트에서 삭제한 할 일: 노션에서 다시 수정된 경우에만 되살립니다.
    if (link.last_edited === row.last_edited) { stats.unchanged++; continue; }
  }
  if (link && task && link.last_edited === row.last_edited) { stats.unchanged++; continue; }

  if (!link) {
    task = tasks.find((t) => t.title === f.title && !linkedTaskIds.has(t.id));
    if (task) { linkedTaskIds.add(task.id); stats.linked++; }
  }

  if (task) {
    const patch = patchFor(task, f, task && link ? link.fields : null);
    if (Object.keys(patch).length) {
      log(`~ ${task.id} ${f.title}: ${Object.keys(patch).join(', ')}`);
      if (!DRY) Object.assign(task, (await sb('PATCH', taskFilter(task.id), patch))[0]);
      stats.updated++;
    }
  } else {
    const id = link?.task_id || `WED-${String(nextNum++).padStart(3, '0')}`;
    const t = {
      project_id: PID, id, title: f.title, category: category(f.title),
      due_date: f.due_date, status: f.status, priority: priority(f.title),
      owner: owner(f.title, f.description || ''), description: f.description,
      booking_url: f.booking_url, memo: startMemo(f.start),
    };
    log(`+ ${id} ${f.title}`);
    if (!DRY) tasks.push((await sb('POST', 'tasks', t))[0]);
    stats.added++;
    task = t;
  }
  map.pages[nid] = { task_id: task.id, last_edited: row.last_edited, fields: f };
}

// 노션에서 삭제된 행
for (const [nid, link] of Object.entries(map.pages)) {
  if (seen.has(nid)) continue;
  if (byId.has(link.task_id)) {
    log(`- ${link.task_id} ${link.fields?.title ?? ''}`);
    if (!DRY) await sb('DELETE', taskFilter(link.task_id));
    stats.deleted++;
  }
  delete map.pages[nid];
}

log(`노션 ${rows.length}개 → 추가 ${stats.added}, 수정 ${stats.updated} (처음 연결 ${stats.linked}), 삭제 ${stats.deleted}, 변경 없음 ${stats.unchanged}`);
if (DRY) { log('(dry-run: DB와 파일을 바꾸지 않았습니다)'); process.exit(0); }

/* ---------------- 저장소 사본 갱신 ---------------- */
map.database_id = process.env.NOTION_DATABASE_ID || DEFAULT_DB;
map.pages = Object.fromEntries(Object.entries(map.pages).sort(([, a], [, b]) => a.task_id.localeCompare(b.task_id)));
writeFileSync(MAP_PATH, JSON.stringify(map, null, 2) + '\n');

const [dbTasks, deps] = await Promise.all([
  sb('GET', `tasks?project_id=eq.${PID}&select=*&order=id`),
  sb('GET', `task_dependencies?project_id=eq.${PID}&select=task_id,depends_on_id`),
]);
const data = JSON.parse(readFileSync(JSON_PATH, 'utf8'));
const BASE = ['id', 'title', 'category', 'due_date', 'status', 'priority', 'owner'];
const TAIL = ['description', 'booking_url', 'memo'];
const OPTIONAL = ['start_date', 'estimated_cost_krw', 'actual_cost_krw', 'vendor']; // 값이 있을 때만 기록
const next = dbTasks.map((t) => {
  const o = Object.fromEntries(BASE.map((k) => [k, t[k] ?? null]));
  o.depends_on = deps.filter((d) => d.task_id === t.id).map((d) => d.depends_on_id);
  for (const k of TAIL) o[k] = t[k] ?? null;
  for (const k of OPTIONAL) if (t[k] !== null && t[k] !== undefined) o[k] = t[k];
  return o;
});
if (JSON.stringify(next) !== JSON.stringify(data.tasks)) {
  data.tasks = next;
  data.project.last_updated = new Date().toISOString().slice(0, 10);
  writeFileSync(JSON_PATH, JSON.stringify(data, null, 2) + '\n');
  execFileSync(process.execPath, [join(root, 'scripts/generate-seed.mjs')], { stdio: 'inherit' });
}
