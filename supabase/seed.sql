-- 자동 생성 파일: node scripts/generate-seed.mjs (원본: data/wedding.json)
begin;
delete from projects where id = '00000000-0000-4000-8000-000000002027';
insert into projects (id, name, wedding_date, ceremony_time, venue, timezone, status, estimated_guest_count, budget_target_krw, notes)
values ('00000000-0000-4000-8000-000000002027', 'Our Wedding', '2027-06-05', '12:30', '아펠가모 광화문', 'Asia/Seoul', 'planning', 250, 20000000, array['전체 예산 2,000만원 이하를 목표로 관리한다.', '현재 거주지를 유지할 계획이므로 신혼 가전 구매는 주요 준비 항목에서 제외한다.', '본식 아이폰 스냅은 진행하지 않는다.']::text[]);

-- (공개 편집 모드에서는 사용하지 않음. 그대로 두어도 됩니다.)
insert into project_members (project_id, email, role) values
  ('00000000-0000-4000-8000-000000002027', 'bride@example.com', 'bride'),
  ('00000000-0000-4000-8000-000000002027', 'groom@example.com', 'groom');

insert into confirmed_items (project_id, title, sort_order) values
  ('00000000-0000-4000-8000-000000002027', '예식홀 예약 및 홀 비용 납부', 1),
  ('00000000-0000-4000-8000-000000002027', '본식 드레스·메이크업 예약', 2),
  ('00000000-0000-4000-8000-000000002027', '양가 인사 완료 (상견례는 미진행)', 3),
  ('00000000-0000-4000-8000-000000002027', '본식 스냅·영상 예약', 4),
  ('00000000-0000-4000-8000-000000002027', '결혼반지 주문 완료', 5);

insert into tasks (project_id, id, title, notion_title, category, start_date, due_date, status, priority, owner, description, estimated_cost_krw, actual_cost_krw, vendor, booking_url, memo) values
  ('00000000-0000-4000-8000-000000002027', 'WED-001', '상견례 날짜 정하기', '상견례 날짜 정하기', 'family', null, '2027-02-20', 'planned', 'medium', 'couple', '27년 설 전?', null, null, null, null, '시작 시기: 1년 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-002', '결혼 예산 설정', '결혼 예산 설정', 'budget', null, null, 'todo', 'medium', 'couple', '식장 2300만(대여+식비), 신혼여행?, 외 비용', null, null, null, null, '시작 시기: 1년 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-003', '하객 인원 파악', '하객 인원 파악', 'guest_management', null, '2026-08-22', 'in_progress', 'medium', 'couple', '📁 하객리스트_googleDrive', null, null, null, 'https://docs.google.com/spreadsheets/d/1TjPB0TfNUM2Z8PXkYmBmmi99H9gmjbQH/edit?usp=sharing&ouid=117306056810511390332&rtpof=true&sd=true', '시작 시기: 1년 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-004', '예식장 계약', '예식장 계약', 'venue', null, '2026-08-22', 'done', 'medium', 'couple', '(비수기)8/21,8/22 (성수기)10/9', null, null, null, null, '시작 시기: 1년 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-005', '웨딩플래너 진행 여부 결정', '웨딩플래너 진행 여부 결정', 'venue', null, '2026-07-01', 'done', 'medium', 'couple', '다이렉트 웨딩 도움받으면 받고 말면 말고~', null, null, null, null, '시작 시기: 1년 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-006', '웨딩홀 견적 알아보기', '웨딩홀 견적 알아보기', 'venue', null, '2026-08-01', 'done', 'medium', 'couple', '인기 많고 유명한 홀의 경우 1년 전 예약 어려움 (1년 이상 생각)', null, null, null, null, '시작 시기: 1년 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-007', '웨딩홀 계약', '웨딩홀 계약', 'venue', null, '2026-08-22', 'done', 'medium', 'couple', '아펠가모 광화문 27/06/05 12:30', null, null, null, 'https://docs.google.com/spreadsheets/d/1_8J2YuLMNAjoBji7HgIMJyhVG-chpPFp/edit?usp=drivesdk&ouid=117306056810511390332&rtpof=true&sd=true', '시작 시기: 1년 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-008', '본식 촬영 예약', '본식 촬영 예약', 'ceremony', null, '2026-11-02', 'done', 'medium', 'couple', '다이렉트 제휴 or 시선에닿다', null, null, null, 'http://intra.directwed.co.kr/estimate/ofpage', '시작 시기: 1년 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-009', '웨딩 스냅 예약', '웨딩 스냅 예약', 'outdoor_shoot', null, null, 'todo', 'medium', 'couple', '다이렉트 제휴', null, null, null, 'http://intra.directwed.co.kr/estimate/ofpage', '시작 시기: 1년 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-010', '스드메 결정 및 계약', '스드메 결정 및 계약', 'ceremony', null, '2026-09-12', 'done', 'medium', 'couple', '본식용 드메만 진행 다이렉트 제휴', null, null, null, 'http://intra.directwed.co.kr/estimate/ofpage', '시작 시기: 10~11개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-011', '버스 대절', '버스 대절', 'guest_management', null, null, 'done', 'medium', 'family', '신랑-부모님이 알아서 진행', null, null, null, null, '시작 시기: 3개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-012', '드레스투어 예약', '드레스투어 예약', 'ceremony', null, '2027-03-27', 'done', 'medium', 'bride', '27년 3월~ (예식 3개월 전)', null, null, null, null, '시작 시기: 10~11개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-013', '버스 간식', '버스 간식', 'guest_management', null, null, 'done', 'medium', 'family', '신랑-부모님이 알아서 진행', null, null, null, null, '시작 시기: 3개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-014', '헤어변형 예약', '헤어변형 예약', 'ceremony', null, null, 'todo', 'medium', 'couple', '1인 업체가 많아 예약 마감이 빠름', null, null, null, null, '시작 시기: 10~11개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-015', '예물(결혼반지) 구매', '예물(결혼반지) 구매', 'ceremony', null, '2026-09-13', 'done', 'medium', 'couple', '반타블루 리멘 16.5호 12.5호 다이아 커스텀 / 각인서비스 예정', null, null, null, null, '시작 시기: 10~11개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-016', '화동', '화동', 'ceremony', null, '2027-04-01', 'planned', 'medium', 'couple', '신랑- 다희가 성혼선언문 전달(미정)', null, null, null, null, '시작 시기: 3개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-017', '전문 사회자 예약', '전문 사회자 예약', 'ceremony', null, '2027-03-01', 'planned', 'medium', 'couple', '웨딩홀에서 진행 예정이지만 원하는 지인 있을 경우 3개월전 부탁.', null, null, null, null, '시작 시기: 10~11개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-018', '본식 드레스 셀렉', '본식 드레스 셀렉', 'ceremony', null, '2027-04-05', 'planned', 'medium', 'bride', null, null, null, null, null, '시작 시기: 1~2개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-019', '신혼여행 예약', '신혼여행 예약', 'honeymoon', null, '2027-03-01', 'planned', 'medium', 'couple', '9월 추석 맞춰서 예정. 2일연차. 5일신행.  9월에 가면 좋을 신혼여행지 셀렉 필요. 3월은 임시 월.', null, null, null, null, '시작 시기: 10~11개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-020', '본식 드레스 가봉', '본식 드레스 가봉', 'ceremony', null, '2027-05-22', 'planned', 'medium', 'bride', null, null, null, null, null, '시작 시기: 1~2개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-021', '신랑 예복 샵 결정', '신랑 예복 샵 결정', 'ceremony', null, '2027-03-01', 'planned', 'medium', 'groom', '대여 25, 맞춤 따로', null, null, null, null, '시작 시기: 9개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-022', '본식 부케 예약', '본식 부케 예약', 'ceremony', null, '2027-04-17', 'planned', 'medium', 'couple', '신랑-오정은 언니에게 문의. 부토니에 5개 가능한지. 각 계절마다 꽃 수급 다르기 때문에 여유기간 필요', null, null, null, null, '시작 시기: 1~2개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-023', '신랑 촬영 대여복 결정', '신랑 촬영 대여복 결정', 'indoor_shoot', null, null, 'todo', 'medium', 'groom', null, null, null, null, null, '시작 시기: 9개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-024', '생리 주기 체크', '생리 주기 체크', 'ceremony', null, null, 'todo', 'medium', 'bride', null, null, null, null, null, '시작 시기: 1~2개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-025', '촬영드레스 가봉', '촬영드레스 가봉', 'indoor_shoot', null, null, 'todo', 'medium', 'bride', null, null, null, null, null, '시작 시기: 9개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-026', '성혼선언문, 혼인서약서', '성혼선언문, 혼인서약서', 'ceremony', null, null, 'planned', 'medium', 'couple', '신랑-부모님께 확인. 결혼 예배때는 목사님이 선포 후 기도로 마무리.', null, null, null, null, '시작 시기: 1~2개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-027', '촬영 부케 예약', '촬영 부케 예약', 'indoor_shoot', null, null, 'todo', 'medium', 'couple', '원하는 디자인, 느낌 미리 정해서 예약', null, null, null, null, '시작 시기: 9개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-028', '2부 의상(피로연) 준비', '2부 의상(피로연) 준비', 'ceremony', null, '2027-04-01', 'planned', 'medium', 'couple', '드레스샵에서 대여할 경우 본식드레스 셀렉 때 같이 셀렉', null, null, null, null, '시작 시기: 1~2개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-029', '헬퍼 이모님 예약', '헬퍼 이모님 예약', 'ceremony', null, null, 'todo', 'medium', 'couple', null, null, null, null, null, '시작 시기: 7~8개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-030', '답례품 준비', '답례품 준비', 'guest_management', null, '2027-04-01', 'planned', 'medium', 'couple', '회사, 중계팀?', null, null, null, null, '시작 시기: 1~2개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-031', '웨딩 스냅 촬영', '웨딩 스냅 촬영', 'outdoor_shoot', null, '2027-04-01', 'planned', 'medium', 'couple', '보정본 받기까지 오래걸림. 청첩장, 모바일 청첩장도 해야하기에 여유기간 잡고 촬영 필요', null, null, null, null, '시작 시기: 7~8개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-032', '식전 영상 만들기', '식전 영상 만들기', 'ceremony', null, '2027-04-01', 'planned', 'medium', 'couple', '성현에게 부탁. 사례비 필요.', null, null, null, null, '시작 시기: 1~2개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-033', '경락, 피부과', '경락, 피부과', 'ceremony', null, null, 'todo', 'medium', 'couple', null, null, null, null, null, '시작 시기: 6개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-034', '본식 BGM 정하기', '본식 BGM 정하기', 'ceremony', null, '2027-05-01', 'planned', 'medium', 'couple', null, null, null, null, null, '시작 시기: 1~2개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-035', '혼주 헤어, 메이크업 예약', '혼주 헤어, 메이크업 예약', 'family', null, '2027-01-01', 'planned', 'medium', 'family', '언제까지 해야하는 지 문의 /제니하우스/ 신랑 - 혼주,여동생1 / 신부 - 혼주,여동생2,남동생(미정)', null, null, null, null, '시작 시기: 4~5개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-036', '식권 제작', '식권 제작', 'guest_management', null, '2027-04-01', 'planned', 'medium', 'couple', null, null, null, null, null, '시작 시기: 1~2개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-037', '혼주 한복 예약, 정장 준비', '혼주 한복 예약, 정장 준비', 'family', null, '2027-02-20', 'planned', 'medium', 'family', '혼담 추가금 없음. 피팅비 무료.', null, null, null, null, '시작 시기: 4~5개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-038', '모바일 청첩장 전송', '모바일 청첩장 전송', 'invitation', null, '2027-03-27', 'planned', 'medium', 'couple', null, null, null, null, null, '시작 시기: 1개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-039', '축가 정하기', '축가 정하기', 'ceremony', null, '2027-04-01', 'planned', 'medium', 'couple', '캄선칭구들~?', null, null, null, null, '시작 시기: 4~5개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-040', '본식 포토테이블 준비', '본식 포토테이블 준비', 'ceremony', null, '2027-05-01', 'planned', 'medium', 'couple', null, null, null, null, null, '시작 시기: 1개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-041', '가방순이 정하기', '가방순이 정하기', 'ceremony', null, '2027-04-01', 'planned', 'medium', 'couple', '동생 택 1인', null, null, null, null, '시작 시기: 4~5개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-042', '답례 봉투 준비', '답례 봉투 준비', 'guest_management', null, '2027-05-01', 'planned', 'medium', 'couple', null, null, null, null, null, '시작 시기: 1개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-043', '부캐 친구 정하기', '부캐 친구 정하기', 'ceremony', null, '2027-04-01', 'planned', 'medium', 'couple', '미정', null, null, null, null, '시작 시기: 4~5개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-044', '속옷 준비', '속옷 준비', 'ceremony', null, null, 'todo', 'medium', 'couple', null, null, null, null, null, '시작 시기: 1개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-045', '축사 정하기', '축사 정하기', 'ceremony', null, '2027-04-01', 'planned', 'medium', 'couple', '미정', null, null, null, null, '시작 시기: 4~5개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-046', '성혼선언문 연습', '성혼선언문 연습', 'ceremony', null, null, 'todo', 'medium', 'couple', null, null, null, null, null, '시작 시기: 1개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-047', '주례 정하기', '주례 정하기', 'ceremony', null, '2027-03-01', 'planned', 'medium', 'couple', '송태근 목사님', null, null, null, null, '시작 시기: 4~5개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-048', '예식 후 감사 문자 돌리기', '예식 후 감사 문자 돌리기', 'post_wedding', null, null, 'planned', 'medium', 'couple', '정보 문자 돌릴 것 미리 준비.', null, null, null, 'https://www.instagram.com/p/Cvwh1DkNjFY/?img_index=1', '시작 시기: 예식 이후'),
  ('00000000-0000-4000-8000-000000002027', 'WED-049', '축의금 담당자 정하기', '축의금 담당자 정하기', 'guest_management', null, '2027-04-01', 'planned', 'medium', 'couple', '신랑-사촌, 신부-제부', null, null, null, null, '시작 시기: 4~5개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-050', '청첩장+모바일 청첩장 제작', '청첩장+모바일 청첩장 제작', 'invitation', null, '2027-02-01', 'planned', 'medium', 'couple', null, null, null, null, null, '시작 시기: 3개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-051', '청첩장 모임 시작', '청첩장 모임 시작', 'invitation', null, '2027-03-01', 'planned', 'medium', 'couple', null, null, null, null, null, '시작 시기: 3개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-052', '식순 정하기', '식순 정하기', 'ceremony', null, '2027-02-01', 'planned', 'medium', 'couple', null, null, null, null, null, '시작 시기: 3개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-053', '본격 다이어트', '본격 다이어트', 'ceremony', null, null, 'todo', 'medium', 'couple', null, null, null, null, null, '시작 시기: 3개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-054', '피부관리', '피부관리', 'ceremony', null, null, 'todo', 'medium', 'couple', null, null, null, null, null, '시작 시기: 3개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-055', '혼주 악세사리 준비', '혼주 악세사리 준비', 'family', null, '2027-02-20', 'planned', 'medium', 'family', '한복 샵에서 진행', null, null, null, null, '시작 시기: 3개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-056', '웨딩 카드 선정하기', '웨딩 카드 선정하기', 'budget', null, '2026-09-01', 'done', 'medium', 'couple', '큰 돈 쓰게 되니까 마일리지 적립형으로 사용하면 좋음!', null, null, null, null, '시작 시기: 1년 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-057', '결혼식', '결혼식', 'ceremony', null, '2027-06-05', 'planned', 'critical', 'couple', null, null, null, null, null, '시작 시기: 예식'),
  ('00000000-0000-4000-8000-000000002027', 'WED-058', '포토부스 전달', '포토부스 전달', 'ceremony', null, '2027-04-01', 'planned', 'medium', 'couple', '예식 3주전 시안 전달 필요.', null, null, null, null, '시작 시기: 1개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-059', '결혼하면 100만원!', '결혼하면 100만원!', 'post_wedding', null, null, 'planned', 'medium', 'couple', '2027년 혼인지원금 신청!', null, null, null, null, '시작 시기: 예식 이후'),
  ('00000000-0000-4000-8000-000000002027', 'WED-060', '축의대 업체 - 디어데이', '축의대 업체 - 디어데이', 'guest_management', null, null, 'todo', 'medium', 'couple', '신부-제부들, 신랑-사촌', null, null, null, null, '시작 시기: 6개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-061', '시식이벤트(아펠가모 광화문)', '시식이벤트(아펠가모 광화문)', 'venue', null, '2027-04-05', 'planned', 'medium', 'couple', '예식 60일전부터 주말 오전 10시 30분 예약 가능, 사전 예약제', null, null, null, null, '시작 시기: 1~2개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-062', '양가 인사', '양가 인사', 'family', null, '2026-10-09', 'done', 'medium', 'couple', null, null, null, null, null, '시작 시기: 9개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-063', '트리츠 스파(웨딩홀 서비스)', '트리츠 스파(웨딩홀 서비스)', 'venue', null, '2027-04-01', 'planned', 'medium', 'bride', '신부 - 상체관리', null, null, null, null, '시작 시기: 1~2개월 전'),
  ('00000000-0000-4000-8000-000000002027', 'WED-064', 'test', 'test', 'ceremony', null, '2026-12-09', 'in_progress', 'medium', 'couple', 'test', null, null, null, null, '시작 시기: 1년 전');

insert into shoots (project_id, kind, vendor, vendor_selected, photographer, vendor_booking_required, shoot_date, shoot_date_status, outfit_source, target_completion_date, edited_photo_target_date, window_start, window_end, location_mood, location, backup_date, notes) values
  ('00000000-0000-4000-8000-000000002027', 'indoor', '561스튜디오', true, null, true, null, 'undecided', 'personal', '2027-02-15', '2027-03-15', null, null, null, null, null, array['개인 의상을 직접 준비한다.', '촬영일은 2027년 1월 말~2월 초를 우선 목표로 하며, 늦어도 2월 15일까지 촬영 완료를 목표로 한다.']::text[]),
  ('00000000-0000-4000-8000-000000002027', 'outdoor', null, false, '친구', false, null, 'undecided', null, null, null, '2027-04-01', '2027-04-10', 'undecided', null, null, array['업체 예약 대신 친구에게 촬영을 부탁할 계획이다.', '날씨에 대비해 예비 촬영일을 별도로 정한다.']::text[]);

insert into relative_deadline_rules (project_id, key, label, anchor, offset_days, task_id) values
  ('00000000-0000-4000-8000-000000002027', 'concept', '콘셉트 정리', 'indoor_shoot', -42, null),
  ('00000000-0000-4000-8000-000000002027', 'outfit', '의상 확정', 'indoor_shoot', -28, null),
  ('00000000-0000-4000-8000-000000002027', 'hair_makeup', '헤어·메이크업 확정', 'indoor_shoot', -21, null),
  ('00000000-0000-4000-8000-000000002027', 'props', '소품 준비', 'indoor_shoot', -14, null),
  ('00000000-0000-4000-8000-000000002027', 'final_check', '최종 점검', 'indoor_shoot', -7, null),
  ('00000000-0000-4000-8000-000000002027', 'shoot_day', '촬영일', 'indoor_shoot', 0, null);

insert into honeymoon (project_id, route_idea, duration_idea, preferred_period, departure_constraint, prior_commitment, prior_commitment_start, prior_commitment_end, booking_status)
values ('00000000-0000-4000-8000-000000002027', array['한국', '리스본', '포르투', '스페인']::text[], '약 12박 14일', '2027년 9월 추석 연휴 활용 검토', '결혼 직후 출발하지 않음', '캄보디아 선교', '2027-08-12', '2027-08-16', 'not_booked');
commit;
