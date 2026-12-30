// 노션 「체크리스트」 ↔ Supabase tasks 자동 양방향 동기화
// - 웹에서 바뀌면 DB 트리거가, 그 밖에는 5분마다 pg_cron 이 이 함수를 부릅니다.
// - 노션 페이지 ID(tasks.notion_page_id)로 짝지어서 제목을 어느 쪽에서 바꿔도 같은 할 일로 봅니다.
// - tasks.notion_snapshot(마지막으로 맞춘 값)과 비교해 칸마다 바뀐 쪽을 반영합니다.
//   양쪽이 같은 칸을 바꿨으면 나중에 고친 쪽이 이깁니다.
// - 동기화하는 칸: 항목 ↔ 제목, 비고 ↔ 메모·예약 링크, 시작 순서 ↔ 메모의 「시작 시기:」 줄,
//   완료일 ↔ 마감일, 진행상태 ↔ 상태. 분류·담당·중요도·비용·업체는 웹에만 있습니다.
// 필요한 시크릿: NOTION_TOKEN (노션 통합 토큰, 체크리스트가 든 페이지에 연결되어 있어야 함)
import { createClient } from 'npm:@supabase/supabase-js@2';

const PID = '00000000-0000-4000-8000-000000002027';           // assets/js/config.js 의 PROJECT_ID
const DATA_SOURCE = 'aa23bf99-a578-835f-a84d-87c7767f5736';    // 노션 「체크리스트」
const NOTION_VERSION = '2025-09-03';
const TOKEN = Deno.env.get('NOTION_TOKEN');
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

type Canon = { title: string; note: string; url: string | null; start: string | null; due: string | null; status: string };
const KEYS: (keyof Canon)[] = ['title', 'note', 'url', 'start', 'due', 'status'];

const TO_WEB: Record<string, string> = { '완료': 'done', '진행중': 'in_progress', '예정': 'planned', '미지정': 'todo' };
const TO_NOTION: Record<string, string> = { done: '완료', in_progress: '진행중', planned: '예정', todo: '미지정', tentative: '예정' };
const START_LINE = /^시작 시기:\s*(.+)$/;
const LINK_MARK = '🔗';   // 비고 끝에 붙이는 예약 링크 표시 (글자는 메모에 넣지 않음)

/* ---------- 새 노션 항목의 분류·담당 (scripts/checklist-map.mjs 와 같은 규칙) ---------- */
const CATEGORY: [RegExp, string][] = [
  [/신혼여행/, 'honeymoon'], [/감사 문자|100만원/, 'post_wedding'], [/예산|웨딩 카드/, 'budget'],
  [/청첩장/, 'invitation'], [/혼주|상견례|양가/, 'family'], [/하객|버스|답례|식권|축의/, 'guest_management'],
  [/스냅 (예약|촬영)/, 'outdoor_shoot'], [/촬영 대여복|촬영드레스|촬영 부케/, 'indoor_shoot'],
  [/예식장|웨딩홀|웨딩플래너|시식이벤트/, 'venue'],
];
const category = (title: string) => (CATEGORY.find(([re]) => re.test(title)) || [, 'ceremony'])[1] as string;
const owner = (title: string, note = '') =>
  /혼주/.test(title) || /부모님이 알아서/.test(note) ? 'family'
  : /^신랑/.test(title) ? 'groom'
  : /드레스|생리|^트리츠/.test(title) ? 'bride'
  : 'couple';

/* ---------- 노션 API ---------- */
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
async function notion(method: string, path: string, body?: unknown, tries = 0): Promise<any> {
  const r = await fetch(`https://api.notion.com/v1/${path}`, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, 'Notion-Version': NOTION_VERSION, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if ((r.status === 429 || r.status >= 500) && tries < 3) { await sleep(1000 * (tries + 1)); return notion(method, path, body, tries + 1); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Notion ${method} ${path}: ${r.status} ${j.code ?? ''} ${j.message ?? ''}`);
  await sleep(350);   // 노션 API 속도 제한(초당 약 3회)
  return j;
}

/* ---------- 양쪽 값을 같은 모양(Canon)으로 ---------- */
const norm = (s?: string | null) => (s ?? '').replace(/\r\n/g, '\n').trim();
const same = (a: unknown, b: unknown) => (a ?? null) === (b ?? null);
const eq = (a: Canon | null, b: Canon | null) => !!a && !!b && KEYS.every(k => same(a[k], b[k]));

function fromNotion(page: any): Canon {
  const p = page.properties;
  let url: string | null = null;
  const parts: string[] = [];
  for (const r of p['비고']?.rich_text ?? []) {
    const href = r.href ?? r.text?.link?.url ?? null;
    if (href && !url) url = href;
    if (href && r.plain_text.trim() === LINK_MARK) continue;
    parts.push(r.plain_text);
  }
  const note = norm(parts.join(''));
  url ??= (note.match(/https?:\/\/\S+/) || [null])[0];
  return {
    title: norm((p['항목']?.title ?? []).map((x: any) => x.plain_text).join('')),
    note, url,
    start: p['시작 순서']?.select?.name ?? null,
    due: p['완료일']?.date?.start?.slice(0, 10) ?? null,
    status: p['진행상태']?.status?.name ?? '예정',
  };
}

// 웹은 설명(description)과 메모를 합쳐 보여 줌 (assets/js/app.js 의 noteOf 와 같음)
function noteOf(t: any) {
  const desc = norm(t.description), memo = norm(t.memo);
  if (!desc) return memo;
  if (!memo || memo.includes(desc)) return memo || desc;
  return `${desc}\n${memo}`;
}
function fromWeb(t: any): Canon {
  let start: string | null = null;
  const rest: string[] = [];
  for (const line of noteOf(t).split('\n')) {
    const m = START_LINE.exec(line.trim());
    if (m && !start) start = m[1].trim(); else rest.push(line);
  }
  return {
    title: norm(t.title), note: norm(rest.join('\n')), url: t.booking_url || null, start,
    due: t.due_date || null, status: TO_NOTION[t.status] ?? '예정',
  };
}

function richText(c: Canon) {
  const out: any[] = [];
  for (let i = 0; i < c.note.length; i += 1900) out.push({ text: { content: c.note.slice(i, i + 1900) } });
  if (c.url && !c.note.includes(c.url)) {
    if (c.note) out.push({ text: { content: ' ' } });
    out.push({ text: { content: LINK_MARK, link: { url: c.url } } });
  }
  return out;
}
const notionProps = (c: Canon) => ({
  '항목': { title: [{ text: { content: c.title.slice(0, 1900) } }] },
  '비고': { rich_text: richText(c) },
  '시작 순서': { select: c.start ? { name: c.start } : null },
  '완료일': { date: c.due ? { start: c.due } : null },
  '진행상태': { status: { name: c.status } },
});

// 웹 칸으로 바꿀 내용 (다른 칸만)
function webPatch(target: Canon, t: any) {
  const w = fromWeb(t), patch: Record<string, unknown> = {};
  if (!same(target.title, w.title)) patch.title = target.title || '(제목 없음)';
  if (!same(target.note, w.note) || !same(target.start, w.start)) {
    patch.description = target.note || null;
    patch.memo = target.start ? `시작 시기: ${target.start}` : null;
  }
  if (!same(target.url, w.url)) patch.booking_url = target.url;
  if (!same(target.due, w.due)) patch.due_date = target.due;
  if (!same(target.status, w.status)) patch.status = TO_WEB[target.status] ?? 'todo';
  return patch;
}

// 칸마다: 한쪽만 바뀌었으면 그쪽, 둘 다 바뀌었으면 나중에 고친 쪽, 처음 짝지을 때는 노션(원본)
function merge(n: Canon, w: Canon, snap: Canon | null, notionNewer: boolean): Canon {
  if (!snap) return n;
  const r = { ...n } as any;
  for (const k of KEYS) {
    const nCh = !same(n[k], snap[k]), wCh = !same(w[k], snap[k]);
    r[k] = wCh && (!nCh || !notionNewer) ? w[k] : n[k];
  }
  return r;
}

async function updateTask(id: string, patch: Record<string, unknown>) {
  const { error } = await sb.from('tasks').update(patch).eq('project_id', PID).eq('id', id);
  if (error) throw new Error(`${id}: ${error.message}`);
}

/* ---------- 한 번 맞추기 ---------- */
async function reconcile(dry = false) {
  const plan: string[] = [];
  const stats = { notion: 0, web: 0, toWeb: 0, toNotion: 0, newInWeb: 0, newInNotion: 0, deletedInWeb: 0, trashedInNotion: 0, errors: [] as string[], ...(dry ? { plan } : {}) };
  const attempt = async (label: string, fn: () => Promise<void>) => {
    try { await fn(); } catch (e) { stats.errors.push(`${label}: ${(e as Error).message ?? e}`); }
  };

  // 1) 노션 체크리스트 전체 (휴지통 제외)
  const pages: any[] = [];
  let cursor: string | null = null;
  do {
    const j = await notion('POST', `data_sources/${DATA_SOURCE}/query`, { page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) });
    pages.push(...j.results);
    cursor = j.has_more ? j.next_cursor : null;
  } while (cursor);
  const live = new Map(pages.filter(p => !p.in_trash && !p.archived).map(p => [p.id, p]));

  // 2) 웹에서 지운 할 일 → 노션 휴지통 (체크리스트 안의 페이지만)
  const { data: trash, error: te } = await sb.from('notion_trash').select('page_id');
  if (te) throw te;
  for (const { page_id } of trash ?? []) {
    await attempt(`휴지통 ${page_id}`, async () => {
      if (live.has(page_id)) {
        if (dry) plan.push(`노션 휴지통: ${fromNotion(live.get(page_id)).title}`);
        else await notion('PATCH', `pages/${page_id}`, { in_trash: true });
        live.delete(page_id); stats.trashedInNotion++;
      }
      if (!dry) await sb.from('notion_trash').delete().eq('page_id', page_id);
    });
  }

  // 3) 웹 할 일
  const { data: tasks, error } = await sb.from('tasks').select('*').eq('project_id', PID).order('id');
  if (error) throw error;
  stats.notion = live.size; stats.web = tasks.length;
  if (live.size === 0 && tasks.some((t: any) => t.notion_page_id)) throw new Error('노션 체크리스트를 하나도 읽지 못해 멈췄습니다 (통합 연결을 확인하세요)');

  const pairs: [any, any][] = [], unlinked: any[] = [], claimed = new Set<string>();
  for (const t of tasks) {
    if (t.notion_page_id && live.has(t.notion_page_id)) { pairs.push([t, live.get(t.notion_page_id)]); claimed.add(t.notion_page_id); }
    else if (t.notion_page_id) {
      // 노션에서 지워진 항목 → 웹에서도 삭제
      await attempt(`삭제 ${t.id}`, async () => {
        stats.deletedInWeb++;
        if (dry) return void plan.push(`웹 삭제: ${t.id} ${t.title}`);
        const { error } = await sb.from('tasks').delete().eq('project_id', PID).eq('id', t.id);
        if (error) throw error;
      });
    } else unlinked.push(t);
  }
  // 아직 짝이 없는 것들은 제목으로 짝짓기 (처음 연결할 때)
  const byTitle = new Map<string, any>();
  for (const p of live.values()) {
    const title = fromNotion(p).title;
    if (!claimed.has(p.id) && !byTitle.has(title)) byTitle.set(title, p);
  }
  const webOnly: any[] = [];
  for (const t of unlinked) {
    const p = byTitle.get(norm(t.title));
    if (p && !claimed.has(p.id)) { pairs.push([{ ...t, notion_snapshot: null }, p]); claimed.add(p.id); }
    else webOnly.push(t);
  }

  // 4) 짝지은 항목 맞추기
  for (const [t, p] of pairs) {
    await attempt(`맞추기 ${t.id}`, async () => {
      const n = fromNotion(p), w = fromWeb(t), snap = t.notion_snapshot as Canon | null;
      const notionNewer = Date.parse(p.last_edited_time) >= Date.parse(t.updated_at) - 60_000;   // 노션 시각은 분 단위
      const r = merge(n, w, snap, notionNewer);
      let after = n;
      const patch = webPatch(r, t);
      if (dry) {
        if (!eq(r, n)) plan.push(`노션 수정: ${t.id} ${KEYS.filter(k => !same(r[k], n[k])).map(k => `${k} 「${n[k] ?? ''}」→「${r[k] ?? ''}」`).join(', ')}`);
        if (Object.keys(patch).length) plan.push(`웹 수정: ${t.id} ${t.title} ${JSON.stringify(patch)}`);
        if (!eq(r, n)) stats.toNotion++;
        if (Object.keys(patch).length) stats.toWeb++;
        return;
      }
      if (!eq(r, n)) { after = fromNotion(await notion('PATCH', `pages/${p.id}`, { properties: notionProps(r) })); stats.toNotion++; }
      if (Object.keys(patch).length) stats.toWeb++;
      if (Object.keys(patch).length || t.notion_page_id !== p.id || !eq(snap, after)) {
        await updateTask(t.id, { ...patch, notion_page_id: p.id, notion_snapshot: after });
      }
    });
  }

  // 5) 노션에만 있는 항목 → 웹에 추가
  let next = Math.max(0, ...tasks.map((t: any) => +(/^WED-(\d+)$/.exec(t.id)?.[1] ?? 0)));
  for (const p of live.values()) {
    if (claimed.has(p.id)) continue;
    await attempt(`추가 ${p.id}`, async () => {
      const n = fromNotion(p);
      const id = `WED-${String(++next).padStart(3, '0')}`;
      if (dry) { stats.newInWeb++; return void plan.push(`웹 추가: ${id} ${n.title}`); }
      const { error } = await sb.from('tasks').insert({
        project_id: PID, id, title: n.title || '(제목 없음)', category: category(n.title), owner: owner(n.title, n.note),
        priority: n.title === '결혼식' ? 'critical' : 'medium', status: TO_WEB[n.status] ?? 'todo', due_date: n.due,
        description: n.note || null, memo: n.start ? `시작 시기: ${n.start}` : null, booking_url: n.url,
        notion_page_id: p.id, notion_snapshot: n,
      });
      if (error) throw error;
      stats.newInWeb++;
    });
  }

  // 6) 웹에만 있는 할 일 → 노션에 추가
  for (const t of webOnly) {
    await attempt(`노션 추가 ${t.id}`, async () => {
      if (dry) { stats.newInNotion++; return void plan.push(`노션 추가: ${t.id} ${t.title}`); }
      const page = await notion('POST', 'pages', { parent: { type: 'data_source_id', data_source_id: DATA_SOURCE }, properties: notionProps(fromWeb(t)) });
      await updateTask(t.id, { notion_page_id: page.id, notion_snapshot: fromNotion(page) });
      stats.newInNotion++;
    });
  }
  return stats;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (!TOKEN) return json({ error: 'NOTION_TOKEN 시크릿이 없습니다' }, 500);
  const body = await req.json().catch(() => ({}));
  if (body?.dryRun) {   // 미리보기: 아무것도 쓰지 않고 바뀔 내용만 돌려줌
    try { return json(await reconcile(true)); } catch (e) { return json({ error: String((e as Error)?.message ?? e) }, 500); }
  }
  const { data: got, error } = await sb.rpc('notion_sync_begin');
  if (error) return json({ error: error.message }, 500);
  if (!got) return json({ skipped: '이미 동기화 중 (끝나면 한 번 더 실행)' });
  const runs: unknown[] = [];
  let err: string | null = null;
  for (let i = 0; i < 3; i++) {
    let result = null;
    try { result = await reconcile(); err = null; } catch (e) { err = String((e as Error)?.message ?? e); }
    runs.push(result ?? { error: err });
    const { data: again } = await sb.rpc('notion_sync_end', { result, err });
    if (!again) break;
  }
  return json({ runs, error: err });
});
