// 알림: 새로 등록되거나 수정된 할 일을 이 브라우저 기준으로 감지해 목록으로 보관한다.
// - 마지막으로 본 상태(snapshot)와 현재 DB 상태를 비교해 새 항목·바뀐 필드를 찾는다.
// - 이 브라우저에서 직접 고친 내용은 rebase() 로 기준을 옮겨 알림에서 제외한다.
// - 읽음 상태와 목록은 localStorage 에 사람(브라우저)마다 따로 저장된다.

const KEY = 'wedding-planner-2027:notify:v1';
const MAX = 100;
export const FIELDS = ['title', 'status', 'owner', 'priority', 'due_date', 'note', 'vendor', 'booking_url', 'actual_cost_krw'];

const pick = (t) => {
  const desc = (t.description || '').trim(), memo = (t.memo || '').trim();
  const note = !desc ? memo : (!memo || memo.includes(desc)) ? (memo || desc) : `${desc}\n${memo}`;
  const o = {};
  for (const f of FIELDS) o[f] = f === 'note' ? (note || null) : (t[f] ?? null);
  o.date = t.due_date || t.start_date || null;
  return o;
};

function load() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null') || { snap: null, items: [] }; }
  catch { return { snap: null, items: [] }; }
}

export function createNotifier() {
  let db = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* ignore */ } };
  const snapOf = (tasks) => Object.fromEntries(tasks.map(t => [t.id, pick(t)]));

  return {
    get items() { return db.items; },
    get unread() { return db.items.filter(n => !n.read).length; },
    get firstRun() { return db.snap === null; },

    // 서버에서 받은 최신 상태와 비교해 알림을 만든다
    sync(tasks) {
      const next = snapOf(tasks);
      if (db.snap) {
        const now = new Date().toISOString(), found = [];
        for (const t of tasks) {
          const before = db.snap[t.id], after = next[t.id];
          const at = t.updated_at || t.created_at || now;
          if (!before) { found.push({ kind: 'new', taskId: t.id, title: after.title, date: after.date, changes: [], at }); continue; }
          const changes = FIELDS.filter(f => String(before[f] ?? '') !== String(after[f] ?? ''))
            .map(f => ({ f, from: before[f], to: after[f] }));
          if (changes.length) found.push({ kind: 'edit', taskId: t.id, title: after.title, date: after.date, changes, at });
        }
        for (const n of found) {
          // 아직 안 읽은 같은 할 일의 수정 알림은 하나로 합친다
          const prev = n.kind === 'edit' && db.items.find(x => !x.read && x.taskId === n.taskId);
          if (prev) {
            for (const c of n.changes) {
              const old = prev.changes.find(x => x.f === c.f);
              if (old) old.to = c.to; else prev.changes.push(c);
            }
            prev.changes = prev.changes.filter(c => prev.kind === 'new' || String(c.from ?? '') !== String(c.to ?? ''));
            Object.assign(prev, { title: n.title, date: n.date, at: n.at });
            db.items = [prev, ...db.items.filter(x => x !== prev)];
          } else {
            db.items.unshift({ ...n, nid: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, read: false });
          }
        }
        db.items = db.items.filter(n => n.kind === 'new' || n.changes.length).slice(0, MAX);
      }
      db.snap = next; save();
      return db.items;
    },
    // 이 브라우저에서 직접 바꾼 내용은 알림 없이 기준만 옮긴다
    rebase(tasks) { db.snap = snapOf(tasks); save(); },
    read(nid) { const n = db.items.find(x => x.nid === nid); if (n && !n.read) { n.read = true; save(); } return n; },
    readAll() { for (const n of db.items) n.read = true; save(); },
  };
}
