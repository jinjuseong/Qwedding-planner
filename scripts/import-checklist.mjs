// 웨딩 체크리스트 CSV → data/wedding.json 의 tasks 교체
// 사용법: node scripts/import-checklist.mjs <체크리스트.csv>   (이후 node scripts/generate-seed.mjs)
// CSV 열: 항목,비고,시작 순서,완료일,진행상태,💸결제내역  (결제내역은 가져오지 않음)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = process.argv[2];
if (!file) { console.error('CSV 경로를 지정하세요'); process.exit(1); }

function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(v => v.trim()));
}

const STATUS = { '완료': 'done', '진행중': 'in_progress', '예정': 'planned', '미지정': 'todo' };
const CATEGORY = [
  [/신혼여행/, 'honeymoon'],
  [/감사 문자|100만원/, 'post_wedding'],
  [/예산|웨딩 카드/, 'budget'],
  [/청첩장/, 'invitation'],
  [/혼주|상견례|양가/, 'family'],
  [/하객|버스|답례|식권|축의/, 'guest_management'],
  [/스냅 (예약|촬영)/, 'outdoor_shoot'],
  [/촬영 대여복|촬영드레스|촬영 부케/, 'indoor_shoot'],
  [/예식장|웨딩홀|웨딩플래너|시식이벤트/, 'venue'],
];
const category = (title) => (CATEGORY.find(([re]) => re.test(title)) || [, 'ceremony'])[1];
const owner = (title, note) =>
  /혼주/.test(title) || /부모님이 알아서/.test(note) ? 'family'
  : /^신랑/.test(title) ? 'groom'
  : /드레스|생리|^트리츠/.test(title) ? 'bride'
  : 'couple';

const [header, ...rows] = parseCSV(readFileSync(file, 'utf8').replace(/^﻿/, ''));
const col = (name) => header.findIndex(h => h.trim() === name);
const [cTitle, cNote, cStart, cDue, cStatus] = ['항목', '비고', '시작 순서', '완료일', '진행상태'].map(col);

const tasks = rows.map((r, i) => {
  const title = r[cTitle].trim(), note = (r[cNote] || '').trim();
  const due = (r[cDue] || '').trim();
  const status = STATUS[(r[cStatus] || '').trim()];
  if (!status) throw new Error(`알 수 없는 진행상태: ${r[cStatus]} (${title})`);
  return {
    id: `WED-${String(i + 1).padStart(3, '0')}`,
    title, category: category(title),
    due_date: due ? due.replace(/\//g, '-') : null,
    status, priority: title === '결혼식' ? 'critical' : 'medium', owner: owner(title, note),
    depends_on: [],
    description: note || null,
    booking_url: (note.match(/https?:\/\/\S+/) || [null])[0],
    memo: r[cStart]?.trim() ? `시작 시기: ${r[cStart].trim()}` : null,
  };
});

const path = join(root, 'data/wedding.json');
const data = JSON.parse(readFileSync(path, 'utf8'));
data.tasks = tasks;
// 기존 할 일과 연결된 상대 마감 규칙은 새 목록에 대응 항목이 없으므로 연결 해제
data.relative_deadline_rules = data.relative_deadline_rules.map(r => ({ ...r, task_id: null }));
data.project.last_updated = new Date().toISOString().slice(0, 10);
writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
console.log(`${tasks.length}개 할 일을 data/wedding.json 에 기록했습니다.`);
