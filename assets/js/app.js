import { store as remoteOrLocal, LocalStore } from './store.js';
import { createNotifier } from './notify.js';
let store = remoteOrLocal;
const notifier = createNotifier();

/* ---------------- Labels ---------------- */
const OWNER = { couple: '둘이', bride: '신부', groom: '신랑', family: '가족', vendor: '업체' };
const STATUS = { todo: 'TODO', in_progress: 'DOING', done: 'DONE', planned: 'PLANNED', tentative: '가안' };
const STATUS_KO = { todo: '미지정(숨김)', in_progress: '진행 중', done: '완료', planned: '예정', tentative: '가안' };
const PRIORITY = { critical: '필수', high: '높음', medium: '보통', low: '낮음' };
const CATEGORY = {
  venue: '예식장', indoor_shoot: '실내 촬영', outdoor_shoot: '야외 스냅', family: '가족·혼주', invitation: '청첩장',
  guest_management: '하객 관리', ceremony: '본식', honeymoon: '신혼여행', budget: '예산', post_wedding: '결혼 후',
};
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const MONTH_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/* ---------------- Helpers ---------------- */
const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const todayISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
const dayDiff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const weekday = (d) => WD[new Date(d + 'T00:00:00Z').getUTCDay()];
const md = (d) => `${d.slice(5, 7)}/${d.slice(8, 10)} ${weekday(d)}`;
const opts = (map, sel, all) => (all !== undefined ? `<option value="">${all}</option>` : '') +
  Object.entries(map).map(([k, v]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${v}</option>`).join('');
const dateOf = (t) => t.due_date || t.start_date || null;   // 캘린더에 놓일 날짜
// 노션 진행상태 「미지정」(= todo) 인 할 일은 웹에서 숨김. 상세에서 상태를 미지정으로 바꾸면 숨겨짐
const isShown = (t) => t.status !== 'todo';
const shownTasks = () => S.tasks.filter(isShown);
const STATUS_FILTER = Object.fromEntries(Object.entries(STATUS_KO).filter(([k]) => k !== 'todo'));
const statusGroup = (s) => s === 'done' ? 'done' : s === 'in_progress' ? 'in_progress' : 'todo';

let S;                                   // state
const view = { y: 0, m: 0, day: '', tab: 'monthly', openId: null, sortT: { key: 'due', dir: 'asc' } };
const F = { ownerM: '', statusM: '', ownerT: '', monthT: '', statusT: '', q: '' };
// 설명(description)은 메모로 합쳐서 보여줌. 저장하면 메모로 옮겨지고 설명은 비워짐
const noteOf = (t) => {
  const desc = (t.description || '').trim(), memo = (t.memo || '').trim();
  if (!desc) return memo;
  if (!memo || memo.includes(desc)) return memo || desc;
  return `${desc}\n${memo}`;
};
const matchQ = (t) => !F.q || [t.title, t.description, t.vendor, t.memo, t.id].some(v => String(v ?? '').toLowerCase().includes(F.q));

function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.classList.add('toast--show');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('toast--show'), 2200);
}
async function safe(fn, ok) {
  try { await fn(); if (ok) toast(ok); } catch (e) { console.error(e); toast('저장 실패: ' + (e.message || e)); }
  notifier.rebase(S.tasks);   // 이 브라우저에서 직접 바꾼 내용은 알림으로 만들지 않음
  render();
}

/* ---------------- Badges ---------------- */
const ownerBadge = (t) => `<span class="badge badge--${t.owner}">${OWNER[t.owner] || t.owner}</span>`;
const statusBadge = (t) => `<span class="badge badge--${t.status}">${STATUS[t.status] || t.status}</span>`;

/* ---------------- Calendar ---------------- */
// 칸 높이에 들어가는 할 일 줄 수 (숫자 영역과 겹치지 않게)
function rowsThatFit() {
  if (matchMedia('(max-width: 720px)').matches) return 8;          // 모바일은 점으로 표시
  const grid = $('#cal-grid');
  const ratio = matchMedia('(max-width: 1100px)').matches ? 1.05 : 140 / 112;   // 데스크톱: Tissa Calendar Day 비율 112:140, 태블릿: 조금 낮게
  const cellH = ((grid.clientWidth - 6 * 4) / 7) * ratio;
  // 위아래 여백 8+8 + 테두리 2, 날짜 배지 28, 간격 4 → 할 일 한 줄 16px + 간격 2px
  return Math.max(3, Math.min(8, Math.floor((cellH - 18 - 28 - 4 + 2) / 18)));
}

let dayTasks = {};

/* 날짜 칸 호버 툴팁: 그날 할 일 전체 내용 */
function showTip(cell) {
  const tip = $('#tip'), key = cell.dataset.date;
  const tasks = cell.classList.contains('cell--other') ? [] : (dayTasks[key] || []).slice().sort((a, b) => (a.status === 'done') - (b.status === 'done'));
  if (!tasks.length) return hideTip();
  tip.innerHTML = `<p class="tip__date">${+key.slice(5, 7)}월 ${+key.slice(8)}일 (${weekday(key)}) · ${tasks.length}건</p>
    <ul>${tasks.map(t => `<li class="${t.status === 'done' ? 'tip--done' : ''}">
      <i class="dot dot--${t.owner}"></i>
      <span><b>${esc(t.title)}</b><small>${OWNER[t.owner] || t.owner} · ${STATUS_KO[t.status] || t.status}</small>
      ${noteOf(t) ? `<em>${esc(noteOf(t))}</em>` : ''}</span></li>`).join('')}</ul>`;
  tip.hidden = false;
  const r = cell.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, gap = 8;
  let x = r.right + gap; if (x + w > innerWidth - 8) x = r.left - gap - w;
  x = Math.max(8, x);
  const y = Math.max(8, Math.min(r.top, innerHeight - h - 8));
  tip.style.left = `${x}px`; tip.style.top = `${y}px`;
}
function hideTip() { $('#tip').hidden = true; }

function renderCalendar() {
  const { y, m } = view, today = todayISO(), maxRows = rowsThatFit();
  $('#month-en').textContent = MONTH_EN[m - 1];
  $('#month-year').textContent = y;

  const first = new Date(Date.UTC(y, m - 1, 1));
  const start = new Date(first); start.setUTCDate(1 - first.getUTCDay());
  const weeks = Math.ceil((first.getUTCDay() + new Date(Date.UTC(y, m, 0)).getUTCDate()) / 7);   // 이 달에 필요한 주 수 (5 또는 6)
  const byDate = {};
  dayTasks = byDate;
  for (const t of shownTasks()) { const d = dateOf(t); if (d) (byDate[d] ||= []).push(t); }

  let html = '';
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setUTCDate(start.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    const inMonth = d.getUTCMonth() === m - 1;
    const tasks = (byDate[key] || []).slice().sort((a, b) => (a.status === 'done') - (b.status === 'done'));
    const isWedding = key === S.project.wedding_date;
    const active = view.day;   // 선택한 날짜에만 검은 테두리 (오늘은 TODAY 표시만)
    const cls = ['cell', inMonth ? '' : 'cell--other', key === today ? 'cell--today' : '',
      isWedding ? 'cell--wedding' : '', inMonth && key === active ? 'cell--active' : '', i >= weeks * 7 ? 'cell--extra' : ''].filter(Boolean).join(' ');
    const cap = maxRows;   // "+N건 더"는 날짜 옆에 표시하므로 줄을 차지하지 않음
    const shown = inMonth ? tasks.slice(0, cap) : [];
    const label = `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일${tasks.length ? `, 할 일 ${tasks.length}건` : ''}`;
    const more = inMonth && tasks.length > shown.length ? `<span class="cell__more">+${tasks.length - shown.length}</span>` : '';
    html += `<button class="${cls}" data-date="${key}" role="gridcell" aria-label="${label}" aria-selected="${inMonth && view.day === key}">
      <span class="cell__head"><span class="cell__num">${d.getUTCDate()}</span>${isWedding ? '<span class="cell__wedding">WEDDING</span>' : ''}${more}</span>
      ${inMonth && tasks.length ? `<span class="cell__tasks">${shown.map(t => `
        <span class="cell-task ${t.status === 'done' ? 'cell-task--done' : ''}">
          <i class="dot dot--${t.owner}"></i><span class="cell-task__title">${esc(t.title)}</span></span>`).join('')}</span>` : ''}
    </button>`;
  }
  $('#cal-grid').innerHTML = html;
}

/* ---------------- Cards ---------------- */
// 카운트다운 (Tissa 카드의 "1 day" 자리)
function countdown(t) {
  const d = dateOf(t);
  if (t.status === 'done') return '완료';
  if (!d) return '날짜 미정';
  const n = dayDiff(todayISO(), d);
  return n > 0 ? `D-${n}` : n === 0 ? '오늘' : `${-n}일 지남`;
}

function card(t) {
  const d = dateOf(t), open = view.openId === t.id;
  const media = `<span class="card__media" aria-hidden="true">${d ? `<b>${+d.slice(8, 10)}</b><small>${+d.slice(5, 7)}월 · ${weekday(d)}</small>` : '<b>–</b><small>미정</small>'}</span>`;
  const badges = ownerBadge(t) + statusBadge(t) + (t.priority === 'critical' && t.status !== 'done' ? `<span class="badge badge--critical">필수</span>` : '');
  return `<li class="card ${t.status === 'done' ? 'card--done' : ''}" data-card="${t.id}" ${open ? 'open' : ''}>
    <div class="card__row">${media}
      <button class="card__body" data-expand="${t.id}" aria-expanded="${open}">
        <span class="card__top"><span class="card__count">${countdown(t)}</span><span class="card__badges">${badges}</span></span>
        <span class="card__title">${esc(t.title)}</span>
      </button>
      <span class="card__side">
        <button class="check" role="checkbox" aria-checked="${t.status === 'done'}" data-toggle="${t.id}" aria-label="${esc(t.title)} 완료"><img src="assets/img/icon-check.svg" width="13" height="13" alt=""></button>
        <button class="chev" data-expand="${t.id}" aria-label="상세 열기" aria-expanded="${open}"></button>
      </span>
    </div>
    ${open ? detail(t) : ''}
  </li>`;
}

function detail(t) {
  const rule = S.rules.find(r => r.task_id === t.id);
  const isShoot = rule?.key === 'shoot_day';
  const dependents = S.tasks.filter(x => (x.depends_on || []).includes(t.id));
  const dep = (id) => { const o = S.tasks.find(x => x.id === id); return `<button type="button" class="badge ${o?.status === 'done' ? 'badge--done' : 'badge--date'}" data-goto="${id}">${id} ${esc(o?.title || '')}</button>`; };
  return `<form class="detail" data-form="${t.id}">
    <label class="field">제목<input name="title" required maxlength="120" value="${esc(t.title)}"></label>
    ${rule && !isShoot ? `<p class="detail__note">실내 촬영일 기준 ${-rule.offset_days / 7}주 전 마감 규칙이 적용됩니다. 촬영일을 확정하면 마감일이 자동 계산됩니다.</p>` : ''}
    ${isShoot ? `<label class="field">실내 촬영일 확정 (관련 준비 마감일 자동 계산)
      <input type="date" name="__shoot_date" value="${S.shoots.indoor?.shoot_date || ''}" max="${S.shoots.indoor?.target_completion_date || ''}"></label>` : ''}
    <div class="field-row">
      <label class="field">상태<select name="status">${opts(STATUS_KO, t.status)}</select></label>
      <label class="field">담당<select name="owner">${opts(OWNER, t.owner)}</select></label>
      <label class="field">중요도<select name="priority">${opts(PRIORITY, t.priority)}</select></label>
    </div>
    <div class="field-row">
      <label class="field">마감일<input type="date" name="due_date" value="${t.due_date || ''}"></label>
      <label class="field">실제 비용(원)<input type="number" min="0" step="1000" name="actual_cost_krw" value="${t.actual_cost_krw ?? ''}"></label>
    </div>
    <div class="field-row">
      <label class="field">업체<input name="vendor" value="${esc(t.vendor)}"></label>
      <label class="field">예약 링크<input type="url" name="booking_url" value="${esc(t.booking_url)}" placeholder="https://"></label>
    </div>
    <label class="field">메모<textarea class="memo" name="memo" rows="7">${esc(noteOf(t))}</textarea></label>
    ${t.depends_on?.length ? `<div class="field">선행 작업<div class="deps">${t.depends_on.map(dep).join('')}</div></div>` : ''}
    ${dependents.length ? `<div class="field">후속 작업<div class="deps">${dependents.map(x => dep(x.id)).join('')}</div></div>` : ''}
    ${t.updated_by ? `<p class="detail__meta">최근 수정 ${esc(t.updated_by)}</p>` : ''}
    <div class="detail__actions">
      <button type="button" class="btn btn--danger" data-delete="${t.id}">삭제</button>
      <button type="submit" class="btn">저장</button>
    </div>
  </form>`;
}

/* ---------------- Sidebar: Monthly ---------------- */
function renderMonthly() {
  const prefix = `${view.y}-${pad(view.m)}`;
  const monthTasks = shownTasks().filter(t => dateOf(t)?.startsWith(prefix));
  const done = monthTasks.filter(t => t.status === 'done').length;
  const d = dayDiff(todayISO(), S.project.wedding_date);
  $('#dday').textContent = d > 0 ? `D-${d}` : d === 0 ? 'D-DAY' : `D+${-d}`;
  $('#progress-bar').style.width = monthTasks.length ? `${done / monthTasks.length * 100}%` : '0%';
  $('#month-total').textContent = `${monthTasks.length} total`;
  $('#month-stats').innerHTML = statBoxes(monthTasks);
  $('#month-label').textContent = `${view.y}년 ${view.m}월`;

  const days = [...new Set(monthTasks.map(dateOf))].sort();
  if (view.day && !view.day.startsWith(prefix)) view.day = '';
  const dayOpts = Object.fromEntries(days.map(x => [x, `${+x.slice(8)}일 (${weekday(x)})`]));
  if (view.day && !dayOpts[view.day]) dayOpts[view.day] = `${+view.day.slice(8)}일 (${weekday(view.day)})`;
  $('#f-day').innerHTML = opts(Object.fromEntries(Object.entries(dayOpts).sort()), view.day, '일 전체');
  $('#f-owner-m').innerHTML = opts(OWNER, F.ownerM, '담당 전체');
  $('#f-status-m').innerHTML = opts(STATUS_FILTER, F.statusM, '상태 전체');

  const list = monthTasks.filter(t => matchQ(t) && (!view.day || dateOf(t) === view.day) && (!F.ownerM || t.owner === F.ownerM) && (!F.statusM || t.status === F.statusM))
    .sort((a, b) => dateOf(a).localeCompare(dateOf(b)) || a.id.localeCompare(b.id));
  $('#month-list').innerHTML = list.length ? list.map(t => card(t)).join('')
    : `<li class="empty">${F.q ? '검색 결과가 없습니다.' : view.day ? '이 날짜에 할 일이 없습니다.' : '이 달에 할 일이 없습니다.'}</li>`;
}

function statBoxes(tasks) {
  const c = { todo: 0, in_progress: 0, done: 0 };
  for (const t of tasks) c[statusGroup(t.status)]++;
  return [['todo', 'todo'], ['in_progress', 'doing'], ['done', 'done']].map(([k, l]) =>
    `<div class="stat stat--${k}"><span class="stat__label">${l}</span><span class="stat__num">${c[k]}</span></div>`).join('');
}

/* ---------------- Sidebar: Total ---------------- */
function renderTotal() {
  $('#total-stats').innerHTML = statBoxes(shownTasks());
  $('#f-owner-t').innerHTML = opts(OWNER, F.ownerT, '담당 전체');
  const months = [...new Set(shownTasks().map(t => dateOf(t)?.slice(0, 7) || 'none'))].sort();   // 'none'(날짜 미정)은 맨 뒤
  $('#f-month-t').innerHTML = opts(Object.fromEntries(months.map(k => [k, k === 'none' ? '날짜 미정' : `${k.slice(0, 4)}년 ${+k.slice(5)}월`])), F.monthT, '월 전체');
  $('#f-status-t').innerHTML = opts(STATUS_FILTER, F.statusT, '상태 전체');
  const inMonth = (t) => !F.monthT || (F.monthT === 'none' ? !dateOf(t) : dateOf(t)?.startsWith(F.monthT));
  const list = shownTasks().filter(t => matchQ(t) && (!F.ownerT || t.owner === F.ownerT) && (!F.statusT || t.status === F.statusT) && inMonth(t))
    .sort(sortTotal);
  const { key, dir } = view.sortT;
  const th = (k, label, cls = '') => {
    const on = key === k;
    return `<th scope="col" class="${cls}" aria-sort="${on ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}">
      <button type="button" class="th-sort${on ? ' th-sort--on' : ''}" data-sort="${k}">${label}<i aria-hidden="true">${on ? (dir === 'asc' ? '▲' : '▼') : '↕'}</i></button></th>`;
  };
  $('#total-list').innerHTML = list.length ? `
    <p class="ttable__count">${list.length}건</p>
    <table class="ttable">
      <thead><tr>
        <th scope="col" class="ttable__check"><span class="sr-only">완료</span></th>
        ${th('due', '마감일', 'ttable__due')}${th('title', '할 일')}${th('owner', '담당', 'ttable__owner')}${th('status', '상태', 'ttable__status')}${th('priority', '중요도', 'ttable__prio')}
      </tr></thead>
      <tbody>${list.map(row).join('')}</tbody>
    </table>` : '<p class="empty">조건에 맞는 할 일이 없습니다.</p>';
}

// Total 표 정렬: 열 제목을 누르면 오름차순 ↔ 내림차순. 날짜 미정은 항상 맨 아래
const STATUS_RANK = { in_progress: 0, planned: 1, tentative: 2, done: 3, todo: 4 };
const PRIORITY_RANK = { critical: 0, high: 1, medium: 2, low: 3 };
const ko = (a, b) => String(a ?? '').localeCompare(String(b ?? ''), 'ko');
const byDue = (a, b) => (dateOf(a) || '9999').localeCompare(dateOf(b) || '9999');
function sortTotal(a, b) {
  const { key, dir } = view.sortT, sign = dir === 'asc' ? 1 : -1;
  if (key === 'due') {
    const da = dateOf(a), db = dateOf(b);
    if (!da !== !db) return da ? -1 : 1;
    return sign * (byDue(a, b) || a.id.localeCompare(b.id));
  }
  const c = key === 'title' ? ko(a.title, b.title)
    : key === 'owner' ? ko(OWNER[a.owner] || a.owner, OWNER[b.owner] || b.owner)
    : key === 'status' ? (STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9)
    : (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
  return sign * c || byDue(a, b) || a.id.localeCompare(b.id);
}

function row(t) {
  const d = dateOf(t), open = view.openId === t.id, done = t.status === 'done';
  return `<tr class="trow${done ? ' trow--done' : ''}${open ? ' trow--open' : ''}" data-card="${t.id}" data-expand="${t.id}">
      <td class="ttable__check"><button class="check" role="checkbox" aria-checked="${done}" data-toggle="${t.id}" aria-label="${esc(t.title)} 완료"><img src="assets/img/icon-check.svg" width="13" height="13" alt=""></button></td>
      <td class="ttable__due">${d ? `<b>${d.slice(2, 4)}.${d.slice(5, 7)}.${d.slice(8, 10)}</b>` : '<b>미정</b>'}<small>${countdown(t)}</small></td>
      <td class="ttable__title"><button type="button" class="trow__open" data-expand="${t.id}" aria-expanded="${open}">${esc(t.title)}</button></td>
      <td class="ttable__owner">${ownerBadge(t)}</td>
      <td class="ttable__status"><span class="badge badge--${t.status}">${STATUS_KO[t.status] || t.status}</span></td>
      <td class="ttable__prio">${t.priority === 'critical' ? `<span class="badge badge--critical">필수</span>` : `<span class="prio">${PRIORITY[t.priority] || ''}</span>`}</td>
    </tr>${open ? `<tr class="trow-detail"><td colspan="6">${detail(t)}</td></tr>` : ''}`;
}

function renderTabs() {
  for (const k of ['monthly', 'total']) {
    $(`#tab-${k}`).setAttribute('aria-selected', String(view.tab === k));
    $(`#panel-${k}`).hidden = view.tab !== k;
  }
  document.querySelectorAll('.bnav__tab').forEach(b => {
    if (b.dataset.tab === view.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  document.body.classList.toggle('tab-total', view.tab === 'total');
}

function render() { renderCalendar(); renderMonthly(); renderTotal(); renderTabs(); renderNotify(); }

/* ---------------- Notifications ---------------- */
const NF_LABEL = { title: '제목', status: '상태', owner: '담당', priority: '중요도', due_date: '마감일', note: '메모', vendor: '업체', booking_url: '예약 링크', actual_cost_krw: '비용' };
const shortDate = (d) => d ? `${+d.slice(5, 7)}/${+d.slice(8, 10)}` : '미정';
function fmtVal(f, v) {
  if (v === null || v === undefined || v === '') return '없음';
  if (f === 'status') return STATUS_KO[v] || v;
  if (f === 'owner') return OWNER[v] || v;
  if (f === 'priority') return PRIORITY[v] || v;
  if (f === 'due_date') return shortDate(v);
  if (f === 'actual_cost_krw') return `${(+v).toLocaleString('ko-KR')}원`;
  return String(v);
}
function changeText(c) {
  if (['note', 'booking_url', 'title'].includes(c.f)) {
    if (c.f === 'title') return `제목 변경 <s>${esc(c.from)}</s>`;
    return !c.from ? `${NF_LABEL[c.f]} 추가` : !c.to ? `${NF_LABEL[c.f]} 삭제` : `${NF_LABEL[c.f]} 수정`;
  }
  return `${NF_LABEL[c.f]} <span class="nitem__from">${esc(fmtVal(c.f, c.from))}</span> → <b>${esc(fmtVal(c.f, c.to))}</b>`;
}
function ago(isoTime) {
  const m = Math.round((Date.now() - Date.parse(isoTime)) / 6e4);
  if (!(m >= 0)) return '';
  if (m < 1) return '방금';
  if (m < 60) return `${m}분 전`;
  const h = Math.round(m / 60); if (h < 24) return `${h}시간 전`;
  const d = Math.round(h / 24); if (d < 7) return `${d}일 전`;
  const t = new Date(isoTime); return `${t.getMonth() + 1}/${t.getDate()}`;
}
function nItem(n) {
  const t = S.tasks.find(x => x.id === n.taskId);
  const gone = !t;
  const where = n.date ? `${+n.date.slice(5, 7)}월 ${+n.date.slice(8, 10)}일 (${weekday(n.date)})` : '날짜 미정';
  const lines = n.kind === 'new' ? [`새 할 일 · ${t ? `${OWNER[t.owner] || t.owner} · ${STATUS_KO[t.status] || t.status}` : '삭제됨'}`]
    : n.changes.slice(0, 3).map(changeText).concat(n.changes.length > 3 ? [`외 ${n.changes.length - 3}건`] : []);
  return `<li><button type="button" class="nitem ${n.read ? 'nitem--read' : ''}" data-nid="${n.nid}" ${gone ? 'data-gone="1"' : ''}>
    <i class="nitem__dot" aria-hidden="true"></i>
    <span class="nitem__main">
      <span class="nitem__top"><span class="nitem__kind nitem__kind--${n.kind}">${n.kind === 'new' ? 'NEW' : '수정'}</span>
        <span class="nitem__title">${esc(n.title)}</span></span>
      <span class="nitem__lines">${lines.map(l => `<span>${l}</span>`).join('')}</span>
      <span class="nitem__meta"><span class="nitem__date">${gone ? '삭제된 할 일' : where}</span><span>${ago(n.at)}</span></span>
    </span>
    <span class="nitem__go" aria-hidden="true">›</span>
    <span class="sr-only">${n.read ? '읽음' : '안 읽음'}</span>
  </button></li>`;
}
function renderNotify() {
  if (!S) return;
  const unread = notifier.unread;
  const c = $('#bell-count');
  c.hidden = !unread; c.textContent = unread > 99 ? '99+' : unread;
  $('#bell').setAttribute('aria-label', unread ? `알림 ${unread}건 안 읽음` : '알림');
  $('#bell').classList.toggle('bell--on', unread > 0);
  $('#notify-unread').textContent = unread ? unread : '';
  $('#notify-all').disabled = !unread;
  const items = notifier.items;
  $('#notify-list').innerHTML = items.length ? `<ul class="notify__list">${items.map(nItem).join('')}</ul>`
    : '<p class="notify__empty">새로 등록되거나 수정된 할 일이 생기면<br>여기에 표시됩니다.</p>';
}
function placeNotify() {
  if (matchMedia('(max-width: 720px)').matches) return;
  const r = $('#bell').getBoundingClientRect(), p = $('#notify');
  p.style.top = `${r.bottom + 10 + scrollY}px`;
  p.style.left = `${Math.max(12, Math.min(r.left - 24, innerWidth - p.offsetWidth - 12))}px`;
  p.style.setProperty('--arrow', `${r.left + r.width / 2 - parseFloat(p.style.left)}px`);
}
function openNotify(open = $('#notify').hidden) {
  $('#notify').hidden = !open;
  $('#bell').setAttribute('aria-expanded', String(open));
  document.body.classList.toggle('notify-open', open);
  if (open) { renderNotify(); placeNotify(); $('#notify-close').focus({ preventScroll: true }); }
}
// 알림을 누르면 해당 날짜로 이동하고 카드를 펼침
function gotoNotice(n) {
  const t = S.tasks.find(x => x.id === n.taskId);
  if (!t) { toast('삭제된 할 일입니다'); return; }
  if (!isShown(t)) { toast('진행상태가 미지정이라 숨겨진 할 일입니다'); return; }
  openNotify(false);
  const d = dateOf(t);
  if (!d) return gotoTask(t.id);
  view.y = +d.slice(0, 4); view.m = +d.slice(5, 7); view.day = d; view.tab = 'monthly'; view.openId = t.id;
  F.ownerM = ''; F.statusM = '';
  render();
  const cell = document.querySelector(`.cell[data-date="${d}"]`);
  cell?.classList.add('cell--flash'); setTimeout(() => cell?.classList.remove('cell--flash'), 1600);
  const card = document.querySelector(`#month-list [data-card="${t.id}"]`);
  card?.classList.add('card--flash'); setTimeout(() => card?.classList.remove('card--flash'), 1600);
  card?.scrollIntoView({ block: matchMedia('(max-width: 1100px)').matches ? 'start' : 'nearest', behavior: 'smooth' });
}

/* ---------------- Actions ---------------- */
function setMonth(y, m) { view.y = y; view.m = m; render(); }
function shiftMonth(delta) { const d = new Date(Date.UTC(view.y, view.m - 1 + delta, 1)); setMonth(d.getUTCFullYear(), d.getUTCMonth() + 1); }

function saveForm(form) {
  const id = form.dataset.form, fd = new FormData(form), patch = {};
  const title = (fd.get('title') || '').trim();
  if (!title) return toast('제목을 입력해 주세요');
  patch.title = title;   // 노션 「체크리스트」 항목 이름도 자동 동기화로 함께 바뀜
  for (const k of ['status', 'owner', 'priority', 'vendor', 'booking_url', 'memo', 'due_date']) patch[k] = (fd.get(k) || '').trim() || null;   // 시작일·예상 비용은 화면에서 뺐으므로 기존 값 유지
  patch.description = null;   // 설명 내용은 메모 칸에 합쳐져 저장됨
  for (const k of ['actual_cost_krw']) { const v = fd.get(k); patch[k] = v === '' || v === null ? null : Math.max(0, Math.round(+v)); }
  const shoot = fd.has('__shoot_date') ? (fd.get('__shoot_date') || null) : undefined;
  const shootChanged = shoot !== undefined && shoot !== (S.shoots.indoor?.shoot_date || null);
  safe(async () => {
    await store.updateTask(id, patch);
    if (shootChanged) await store.updateShoot('indoor', { shoot_date: shoot, shoot_date_status: shoot ? 'confirmed' : 'undecided' });
  }, patch.status === 'todo' ? '미지정으로 바꿔 목록에서 숨겼습니다 (노션에서 상태를 바꾸면 다시 보여요)'
     : shootChanged && shoot ? '촬영일 기준으로 준비 마감일을 다시 계산했습니다' : '저장했습니다');
}

function gotoTask(id) {
  const t = S.tasks.find(x => x.id === id); if (!t) return;
  if (!isShown(t)) return toast('진행상태가 미지정이라 숨겨진 할 일입니다');
  view.openId = id; view.tab = 'total';
  render();
  document.querySelector(`[data-card="${id}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function nextId() {
  const n = Math.max(0, ...S.tasks.map(t => +(/^WED-(\d+)$/.exec(t.id)?.[1] || 0))) + 1;
  return `WED-${String(n).padStart(3, '0')}`;
}

function openAdd() {
  const f = $('#add-form');
  f.reset();
  f.owner.innerHTML = opts(OWNER, 'couple');
  f.category.innerHTML = opts(CATEGORY, 'ceremony');
  f.priority.innerHTML = opts(PRIORITY, 'medium');
  f.due_date.value = view.day || '';
  $('#add-dialog').showModal();
  f.title.focus();
}

function bind() {
  $('#bell').addEventListener('click', () => openNotify());
  $('#notify-close').addEventListener('click', () => openNotify(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#notify').hidden) { openNotify(false); $('#bell').focus(); } });
  document.addEventListener('click', (e) => {
    if (!$('#notify').hidden && !e.target.closest('#notify, #bell')) openNotify(false);
  });
  $('#notify-all').addEventListener('click', () => { notifier.readAll(); renderNotify(); });
  $('#notify-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-nid]'); if (!b) return;
    const n = notifier.read(b.dataset.nid); renderNotify();
    if (n) gotoNotice(n);
  });
  addEventListener('resize', () => { if (!$('#notify').hidden) placeNotify(); });
  $('#today-btn').addEventListener('click', () => { const t = todayISO(); view.day = ''; setMonth(+t.slice(0, 4), +t.slice(5, 7)); });
  $('#prev-month').addEventListener('click', () => shiftMonth(-1));
  $('#next-month').addEventListener('click', () => shiftMonth(1));
  if (matchMedia('(hover: hover)').matches) {
    $('#cal-grid').addEventListener('mouseover', (e) => { const c = e.target.closest('[data-date]'); if (c) showTip(c); });
    $('#cal-grid').addEventListener('mouseleave', hideTip);
    addEventListener('scroll', hideTip, { passive: true });
  }
  $('#cal-grid').addEventListener('click', (e) => {
    const c = e.target.closest('[data-date]'); if (!c) return;
    const d = c.dataset.date, [y, m] = d.split('-').map(Number);
    view.day = view.day === d ? '' : d; view.tab = 'monthly';
    if (y !== view.y || m !== view.m) { view.y = y; view.m = m; }
    render();
  });
  for (const k of ['monthly', 'total']) $(`#tab-${k}`).addEventListener('click', () => { view.tab = k; renderTabs(); });
  $('.tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    view.tab = view.tab === 'monthly' ? 'total' : 'monthly'; renderTabs(); $(`#tab-${view.tab}`).focus();
  });

  $('#f-day').addEventListener('change', (e) => { view.day = e.target.value; render(); });
  $('#f-owner-m').addEventListener('change', (e) => { F.ownerM = e.target.value; renderMonthly(); });
  $('#f-status-m').addEventListener('change', (e) => { F.statusM = e.target.value; renderMonthly(); });
  $('#f-owner-t').addEventListener('change', (e) => { F.ownerT = e.target.value; renderTotal(); });
  $('#f-month-t').addEventListener('change', (e) => { F.monthT = e.target.value; renderTotal(); });
  $('#f-status-t').addEventListener('change', (e) => { F.statusT = e.target.value; renderTotal(); });
  for (const id of ['#q', '#q-t']) $(id).addEventListener('input', (e) => {   // Monthly·Total 검색창은 같은 검색어를 공유
    for (const o of ['#q', '#q-t']) if ($(o) !== e.target) $(o).value = e.target.value;
    F.q = e.target.value.trim().toLowerCase(); renderMonthly(); renderTotal();
  });

  $('.sidebar').addEventListener('click', (e) => {
    const tog = e.target.closest('[data-toggle]');
    if (tog) {
      const t = S.tasks.find(x => x.id === tog.dataset.toggle);
      const done = t.status !== 'done';
      return safe(() => store.updateTask(t.id, { status: done ? 'done' : 'planned' }), done ? '완료로 표시했습니다' : '예정으로 되돌렸습니다');
    }
    const so = e.target.closest('[data-sort]');
    if (so) {
      const k = so.dataset.sort, cur = view.sortT;
      view.sortT = { key: k, dir: cur.key === k && cur.dir === 'asc' ? 'desc' : 'asc' };
      return renderTotal();
    }
    if (e.target.closest('.trow-detail')) return;   // 펼친 상세 안의 클릭은 행 접기와 무관
    const ex = e.target.closest('[data-expand]');
    if (ex) { view.openId = view.openId === ex.dataset.expand ? null : ex.dataset.expand; renderMonthly(); renderTotal(); return; }
    const go = e.target.closest('[data-goto]');
    if (go) { e.preventDefault(); return gotoTask(go.dataset.goto); }
    const del = e.target.closest('[data-delete]');
    if (del) {
      const t = S.tasks.find(x => x.id === del.dataset.delete);
      if (!confirm(`'${t.title}' 할 일을 삭제할까요?`)) return;
      view.openId = null;
      return safe(() => store.deleteTask(t.id), '삭제했습니다');
    }
  });
  $('.sidebar').addEventListener('submit', (e) => {
    const form = e.target.closest('[data-form]'); if (!form) return;
    e.preventDefault(); saveForm(form);
  });

  $('#fab').addEventListener('click', openAdd);
  $('#bnav-add').addEventListener('click', openAdd);
  document.querySelectorAll('.bnav__tab').forEach(b => b.addEventListener('click', () => {
    view.tab = b.dataset.tab; renderTabs(); window.scrollTo({ top: 0 });
  }));
  $('#add-form').addEventListener('submit', (e) => {
    if (e.submitter?.value !== 'add') return;
    const fd = new FormData(e.target);
    const task = {
      id: nextId(), title: fd.get('title').trim(), category: fd.get('category'), due_date: fd.get('due_date') || null,
      status: 'planned', priority: fd.get('priority'),   // 'todo'(미지정)는 숨김 상태라 새 할 일은 예정으로 owner: fd.get('owner'), memo: fd.get('memo').trim() || null,
    };
    if (!task.title) { e.preventDefault(); return; }
    safe(() => store.addTask(task), '할 일을 추가했습니다');
  });

}

function showBanner(html) {
  const el = document.createElement('div');
  el.className = 'banner'; el.setAttribute('role', 'status');
  el.innerHTML = `<span>${html}</span><button type="button" aria-label="닫기">×</button>`;
  el.querySelector('button').onclick = () => el.remove();
  document.body.prepend(el);
}

/* ---------------- Boot ---------------- */
async function boot() {
  const t = todayISO();
  view.y = +t.slice(0, 4); view.m = +t.slice(5, 7);
  bind();
  try {
    try {
      await store.init();
    } catch (e) {
      if (store.mode !== 'remote') throw e;
      // DB 연결 실패 → 샘플 데이터(data/wedding.json)로 예시 화면 표시
      console.warn('Supabase 연결 실패, 샘플 데이터로 전환:', e);
      store = new LocalStore();
      await store.init();
      showBanner(`DB 연결이 끊겨 <b>샘플 데이터</b>로 표시 중입니다. 수정 내용은 이 브라우저에만 저장됩니다.<small>${esc(e.message || String(e))}</small>`);
    }
    S = store.state;
    notifier.sync(S.tasks);
    render();
    store.subscribe(() => { S = store.state; notifier.sync(S.tasks); render(); });
    let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(renderCalendar, 150); });
  } catch (e) {
    console.error(e);
    const msg = e.message || String(e);
    $('#month-list').innerHTML = `<li class="empty">데이터를 불러오지 못했습니다.<br><b>${esc(msg)}</b><br><br>
      Supabase SQL Editor에서 <b>supabase/setup-all.sql</b> 을 실행한 뒤 새로고침해 주세요.</li>`;
  }
}
boot();
