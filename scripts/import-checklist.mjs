// 웨딩 체크리스트 CSV → data/wedding.json 의 tasks 교체
// 사용법: node scripts/import-checklist.mjs <체크리스트.csv>   (이후 node scripts/generate-seed.mjs)
// CSV 열: 항목,비고,시작 순서,완료일,진행상태,💸결제내역  (결제내역은 가져오지 않음)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rowToTask } from './checklist-map.mjs';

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

const [header, ...rows] = parseCSV(readFileSync(file, 'utf8').replace(/^﻿/, ''));
const col = (name) => header.findIndex(h => h.trim() === name);
const [cTitle, cNote, cStart, cDue, cStatus] = ['항목', '비고', '시작 순서', '완료일', '진행상태'].map(col);

const tasks = rows.map((r, i) => {
  const t = rowToTask({ 항목: r[cTitle], 비고: r[cNote], '시작 순서': r[cStart], 완료일: r[cDue], 진행상태: r[cStatus] });
  return { id: `WED-${String(i + 1).padStart(3, '0')}`, depends_on: [], ...t };
});

const path = join(root, 'data/wedding.json');
const data = JSON.parse(readFileSync(path, 'utf8'));
data.tasks = tasks;
// 기존 할 일과 연결된 상대 마감 규칙은 새 목록에 대응 항목이 없으므로 연결 해제
data.relative_deadline_rules = data.relative_deadline_rules.map(r => ({ ...r, task_id: null }));
data.project.last_updated = new Date().toISOString().slice(0, 10);
writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
console.log(`${tasks.length}개 할 일을 data/wedding.json 에 기록했습니다.`);
