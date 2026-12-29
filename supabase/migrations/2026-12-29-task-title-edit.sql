-- 할 일 제목 수정 기능용 DB 업데이트 (한 번만 실행, 다시 실행해도 안전)
-- Supabase SQL Editor 에 붙여넣고 Run. 웹에서 제목을 바꾸기 "전에" 실행하세요.
-- notion_title: 노션 체크리스트의 항목 이름. 웹에서 제목을 바꿔도 노션 동기화가 이 값으로 짝을 지어
--               할 일이 삭제·재생성되지 않고, 분류·담당·비용 등 웹에서 정한 값이 유지됩니다.
alter table tasks add column if not exists notion_title text;
update tasks set notion_title = title where notion_title is null;
select count(*) as tasks, count(notion_title) as with_notion_title from tasks;
