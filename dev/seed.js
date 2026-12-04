// 테스트 데이터 넣기: node dev/seed.js
const B = 'http://localhost:3200/rpc';
const call = (fn, ...args) => fetch(B, { method: 'POST', body: JSON.stringify({ fn, args }) }).then((r) => r.json());
const pick = (a) => a[Math.floor(Math.random() * a.length)];
(async () => {
  const c = (await call('apiCreateClass', { grade: 3, classNo: 1, teacher: '김하늘', pin: '1234' })).result;
  console.log('class', c);
  console.log('dup:', (await call('apiCreateClass', { grade: 3, classNo: 1, teacher: 'x', pin: '1234' })).error);
  const names = ['김민준','이서연','박도윤','최하은','정시우','강지유','조은우','윤서아','장하준','임지아','한유준','오수아','서준서','신하린','권예준','황채원','안지호','송다은','류건우','홍유나','전시윤','고서윤','문이준','양지민','손태오','배소율'];
  const greets = ['3년 동안 정말 고마웠어! 고등학교 가서도 꼭 연락하자 😊','선생님 그동안 감사했습니다!','우리 반 최고! 다들 사랑해~','오션올림픽 때 진짜 재밌었어 ㅋㅋㅋ','잊지 않을게 얘들아','고등학교 가서도 화이팅!','매일 웃게 해줘서 고마워','선생님 건강하세요!','우리 꼭 다시 만나자','안녕! 행복하자'];
  const scenes = ['mar_photo','may_ocean','may_ocean','apr_gyeongju','apr_gyeongju','jul_basket','dec_show','dec_tball','aug_back','may_ocean','other','nov_prep','apr_album'];
  const A = { skin:['#FFE3CF','#F8D0AE','#ECB88A'], hairStyle:['short','side','spiky','buzz','curly','bob','long','ponytail','twin','bun'], hat:['none','cap','baseball','beanie','hairpin','ribbon','headband','ears','bucket'],
    top:['gown','uniform','shirt','hoodie','jumper','tshirt','sweater','padding'], bottom:['jeans','slacks','training','shorts','jeanshorts','skirt','longskirt'], shoes:['sneakers','hightop','loafers','slippers','boots','sandals'],
    topColor:['#1F2A44','#7A1F33','#2E7DD1','#F2F2F2','#F4C430','#FF8FB1','#E8590C'], eyes:['dot','big','smile','wink','sparkle','sleepy'], mouth:['smile','open','grin','cat','o','tongue'], extra:['none','blush','glasses','none','freckles'] };
  for (let i = 0; i < names.length; i++) {
    const look = {}; for (const k in A) look[k] = pick(A[k]);
    const scene = scenes[i % scenes.length];
    const r = await call('apiStudentSave', c.id, { number: i + 1, name: names[i], editKey: 'devkey-' + i, look, gender: i % 2 ? 'F' : 'M', scene,
      sceneOther: scene === 'other' ? pick(['학급 파티', '친구 생일파티']) : '', greeting: greets[i % greets.length] });
    if (r.error) console.log('ERR', i, r.error);
  }
  console.log('start other key:', (await call('apiStudentStart', c.id, 1, '김민준', 'wrongkey123')).error);
  console.log('start same key:', !!(await call('apiStudentStart', c.id, 1, '김민준', 'devkey-0')).result.existing);
  console.log('formula name:', (await call('apiStudentSave', c.id, { number: 40, name: '=1+1', editKey: 'devkey-40', look: {}, gender: 'M', scene: 'jun_final', greeting: '3/1' })).result);
  const td = (await call('apiTeacherData', c.id, '1234')).result;
  console.log('students', td.students.length, td.students.at(-1));
  console.log('bad pin:', (await call('apiTeacherData', c.id, '0000')).error);
  console.log('del:', (await call('apiDeleteStudent', c.id, '1234', 40)).result);
  console.log(c.id);
})();
