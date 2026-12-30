// 체크리스트(노션 / CSV) 한 행 → tasks 필드 변환 규칙. import-checklist.mjs 용 (supabase/functions/notion-sync 에도 같은 규칙)
export const STATUS = { '완료': 'done', '진행중': 'in_progress', '예정': 'planned', '미지정': 'todo' };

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
export const category = (title) => (CATEGORY.find(([re]) => re.test(title)) || [, 'ceremony'])[1];
export const owner = (title, note = '') =>
  /혼주/.test(title) || /부모님이 알아서/.test(note) ? 'family'
  : /^신랑/.test(title) ? 'groom'
  : /드레스|생리|^트리츠/.test(title) ? 'bride'
  : 'couple';

// 노션 마크다운 비고 → { description(링크는 글자만), booking_url(첫 링크) }
export function parseNote(note) {
  if (!note || !note.trim()) return { description: null, booking_url: null };
  let url = null;
  let text = note.replace(/\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g, (_, label, u) => { url ??= u; return label.trim(); });
  text = text.replace(/\\([\\`*_{}\[\]()#+\-.!~|>])/g, '$1').trim();
  url ??= (text.match(/https?:\/\/\S+/) || [null])[0];
  return { description: text || null, booking_url: url };
}

// 한 행 → tasks 에 저장할 필드 (분류·담당·중요도는 새 항목에만 사용)
export function rowToTask({ 항목, 비고, '시작 순서': start, 완료일, 진행상태 }) {
  const title = 항목.trim();
  const status = STATUS[(진행상태 || '').trim()];
  if (!status) throw new Error(`알 수 없는 진행상태: ${진행상태} (${title})`);
  const due = (완료일 || '').trim().replace(/\//g, '-') || null;
  return {
    title, status, due_date: due, ...parseNote(비고),
    memo: start?.trim() ? `시작 시기: ${start.trim()}` : null,
    category: category(title), owner: owner(title, 비고 || ''),
    priority: title === '결혼식' ? 'critical' : 'medium',
  };
}
