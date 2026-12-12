// 노션 체크리스트 → 할 일(task) 변환 규칙. import-checklist.mjs 와 sync-notion.mjs 가 함께 사용합니다.

// 노션 진행상태 → tasks.status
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

// 분류·담당·중요도는 노션에 없으므로 새 항목을 만들 때만 항목 이름으로 추정합니다.
export const category = (title) => (CATEGORY.find(([re]) => re.test(title)) || [, 'ceremony'])[1];
export const owner = (title, note = '') =>
  /혼주/.test(title) || /부모님이 알아서/.test(note) ? 'family'
  : /^신랑/.test(title) ? 'groom'
  : /드레스|생리|^트리츠/.test(title) ? 'bride'
  : 'couple';
export const priority = (title) => (title === '결혼식' ? 'critical' : 'medium');

export const firstUrl = (text) => ((text || '').match(/https?:\/\/\S+/) || [null])[0];

const START_PREFIX = '시작 시기: ';
export const startMemo = (start) => (start ? `${START_PREFIX}${start}` : null);

// 메모의 "시작 시기: …" 줄만 바꾸고, 사이트에서 적은 나머지 메모는 그대로 둡니다.
export function replaceStartInMemo(memo, start) {
  const lines = (memo || '').split('\n');
  const i = lines.findIndex((l) => l.startsWith(START_PREFIX));
  if (i >= 0) {
    if (start) lines[i] = START_PREFIX + start; else lines.splice(i, 1);
  } else if (start) {
    lines.unshift(START_PREFIX + start);
  }
  const out = lines.join('\n').trim();
  return out || null;
}
