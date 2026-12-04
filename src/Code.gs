/**
 * 우리들의 엔딩크레딧 - Google Apps Script 웹앱 (서버)
 * 데이터: 구글 스프레드시트 / 학급 사진: 구글 드라이브 폴더
 */

var APP_TITLE = '우리들의 엔딩크레딧';

var SCENES = [
  { id: 'mar_photo', month: '3월', title: '벚꽃 단체 사진' },
  { id: 'apr_mid', month: '4월', title: '중간고사' },
  { id: 'apr_album', month: '4월', title: '따뜻한 봄날의 졸업앨범 촬영' },
  { id: 'apr_gyeongju', month: '4월', title: '경주 체험학습' },
  { id: 'may_ocean', month: '5월', title: '오션올림픽' },
  { id: 'jun_final', month: '6월', title: '기말고사' },
  { id: 'jul_basket', month: '7월', title: '학급 단합 농구대회' },
  { id: 'aug_back', month: '8월', title: '개학 후 오랜만에 만난 친구들과 선생님!' },
  { id: 'sep_job', month: '9월', title: '직업인 체험' },
  { id: 'oct_exam', month: '10월', title: '중학교 마지막 시험' },
  { id: 'nov_prep', month: '11월', title: '학급 학예회 준비' },
  { id: 'dec_tball', month: '12월', title: '학급 단합 티볼대회' },
  { id: 'dec_show', month: '12월', title: '학예회 발표' },
  { id: 'other', month: '그 외', title: '기타 (직접 입력)' }
];

var SHEETS = {
  Classes: ['id', 'grade', 'classNo', 'teacher', 'pinHash', 'createdAt'],
  Students: ['classId', 'number', 'name', 'gender', 'look', 'scene', 'sceneOther', 'greeting', 'editKey', 'createdAt', 'updatedAt'],
  Photos: ['id', 'classId', 'fileId', 'name', 'createdAt']
};

/* ================= 웹앱 진입점 ================= */
function doGet(e) {
  var p = (e && e.parameter) || {};
  var page = ({ teacher: 'Teacher', show: 'Show' })[p.page] || 'Student';
  var t = HtmlService.createTemplateFromFile(page);
  t.config = safeJson({
    url: ScriptApp.getService().getUrl(),
    page: page,
    classId: String(p['class'] || '').slice(0, 20),
    scenes: SCENES,
    title: APP_TITLE
  });
  return t.evaluate()
    .setTitle(APP_TITLE)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * GitHub Pages 화면에서 호출하는 JSON API.
 * 요청 본문(text/plain): {"fn":"apiXxx","args":[...]}  →  응답: {"result":...} 또는 {"error":"..."}
 */
function doPost(e) {
  var out;
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var fn = String(req.fn || '');
    if (!/^api[A-Z]\w*$/.test(fn) || typeof globalThis[fn] !== 'function') throw new Error('지원하지 않는 요청이에요.');
    out = { result: globalThis[fn].apply(null, Array.isArray(req.args) ? req.args : []) };
  } catch (err) {
    out = { error: (err && err.message) || String(err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function include(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

function safeJson(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

/** 스크립트 편집기에서 한 번 실행하면 권한 승인 + 저장소(시트/폴더)가 만들어집니다. */
function setup() {
  var ss = getSS_();
  getFolder_();
  Logger.log('스프레드시트: ' + ss.getUrl());
}

/* ================= 저장소 ================= */
function props_() { return PropertiesService.getScriptProperties(); }

function getSS_() {
  var id = props_().getProperty('SSID');
  if (id) {
    try { return SpreadsheetApp.openById(id); } catch (err) { /* 삭제된 경우 새로 생성 */ }
  }
  var ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (err) { ss = null; }
  if (!ss) ss = SpreadsheetApp.create(APP_TITLE + ' 데이터');
  props_().setProperty('SSID', ss.getId());
  return ss;
}

function sheet_(name) {
  var ss = getSS_();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    writeRow_(sh, 1, SHEETS[name]);
    sh.setFrozenRows(1);
  }
  return sh;
}

/** 시트 → 객체 배열 (각 객체에 _row: 실제 행 번호) */
function rows_(name) {
  var sh = sheet_(name);
  var cols = SHEETS[name];
  var last = sh.getLastRow();
  if (last < 2) return [];
  var values = sh.getRange(2, 1, last - 1, cols.length).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var o = { _row: i + 2 };
    for (var c = 0; c < cols.length; c++) o[cols[c]] = str_(values[i][c]);
    out.push(o);
  }
  return out;
}

/** 모든 값을 '일반 텍스트'로 저장 (날짜·숫자 자동 변환과 수식 실행 방지) */
function toRow_(name, obj) {
  return SHEETS[name].map(function (k) {
    var v = obj[k] === undefined || obj[k] === null ? '' : String(obj[k]);
    return /^[=+-@]/.test(v) ? '​' + v : v;
  });
}
function writeRow_(sh, row, values) {
  if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 50);
  var range = sh.getRange(row, 1, 1, values.length);
  range.setNumberFormat('@');
  range.setValues([values]);
}
function appendRow_(name, obj) {
  var sh = sheet_(name);
  writeRow_(sh, sh.getLastRow() + 1, toRow_(name, obj));
}
function str_(v) { return String(v === undefined || v === null ? '' : v).replace(/^​/, ''); }

function getFolder_() {
  var id = props_().getProperty('FOLDER_ID');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (err) { /* 새로 생성 */ }
  }
  var f = DriveApp.createFolder(APP_TITLE + ' 학급 사진');
  props_().setProperty('FOLDER_ID', f.getId());
  return f;
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

/* ================= 유틸 ================= */
function hash_(pin) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'ec-salt:' + pin, Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}
function text_(v, max) {
  return String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
}
function int_(v, min, max) {
  var n = parseInt(v, 10);
  if (isNaN(n) || n < min || n > max) return null;
  return n;
}
function fail_(msg) { throw new Error(msg); }

var LOOK_KEYS = ['skin', 'hairStyle', 'hairColor', 'eyes', 'mouth', 'extra', 'hat', 'hatColor', 'top', 'topColor', 'bottom', 'bottomColor', 'shoes', 'shoeColor'];
function cleanLook_(look) {
  var out = {};
  if (look && typeof look === 'object') {
    LOOK_KEYS.forEach(function (k) { if (typeof look[k] === 'string') out[k] = look[k].slice(0, 20); });
  }
  return JSON.stringify(out);
}

function classLabel_(c) { return c.grade + '학년 ' + c.classNo + '반'; }
function publicClass_(c, count) {
  return { id: String(c.id), grade: Number(c.grade), classNo: Number(c.classNo), teacher: String(c.teacher), label: classLabel_(c), count: count };
}
function findClass_(classId) {
  var c = rows_('Classes').filter(function (x) { return String(x.id) === String(classId); })[0];
  if (!c) fail_('학급을 찾을 수 없어요.');
  return c;
}
function requireTeacher_(classId, pin) {
  var c = findClass_(classId);
  if (hash_(text_(pin, 30)) !== c.pinHash) fail_('선생님 비밀번호가 맞지 않아요.');
  return c;
}
function studentOut_(s, includeKey) {
  var look = {};
  try { look = JSON.parse(s.look || '{}'); } catch (err) { look = {}; }
  var o = {
    number: Number(s.number), name: String(s.name), gender: String(s.gender), look: look,
    scene: String(s.scene), sceneOther: String(s.sceneOther), greeting: String(s.greeting),
    updatedAt: Number(s.updatedAt) || 0
  };
  if (includeKey) o.editKey = String(s.editKey);
  return o;
}
function classStudents_(classId) {
  return rows_('Students')
    .filter(function (s) { return String(s.classId) === String(classId); })
    .sort(function (a, b) { return Number(a.number) - Number(b.number); });
}

/* ================= API: 공통 ================= */
function apiListClasses() {
  var students = rows_('Students');
  return rows_('Classes')
    .map(function (c) {
      var n = students.filter(function (s) { return String(s.classId) === String(c.id); }).length;
      return publicClass_(c, n);
    })
    .sort(function (a, b) { return a.grade - b.grade || a.classNo - b.classNo; });
}

/* ================= API: 선생님 ================= */
function apiCreateClass(data) {
  data = data || {};
  var grade = int_(data.grade, 1, 6);
  var classNo = int_(data.classNo, 0, 30);
  var teacher = text_(data.teacher, 20);
  var pin = text_(data.pin, 30);
  if (grade === null || classNo === null) fail_('학년과 반을 확인해 주세요.');
  if (!teacher) fail_('담임 선생님 성함을 입력해 주세요.');
  if (pin.length < 4) fail_('비밀번호는 4자 이상으로 정해 주세요.');
  return withLock_(function () {
    var exists = rows_('Classes').some(function (c) { return Number(c.grade) === grade && Number(c.classNo) === classNo; });
    if (exists) fail_(grade + '학년 ' + classNo + '반은 이미 만들어져 있어요.');
    var id = 'C' + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
    var c = { id: id, grade: grade, classNo: classNo, teacher: teacher, pinHash: hash_(pin), createdAt: Date.now() };
    appendRow_('Classes', c);
    return publicClass_(c, 0);
  });
}

/** 선생님 대시보드 데이터 (로그인 확인 겸용) */
function apiTeacherData(classId, pin) {
  var c = requireTeacher_(classId, pin);
  var students = classStudents_(classId).map(function (s) { return studentOut_(s, false); });
  var photos = rows_('Photos')
    .filter(function (p) { return String(p.classId) === String(classId); })
    .map(function (p) { return { id: String(p.id), name: String(p.name), createdAt: Number(p.createdAt) }; });
  return { cls: publicClass_(c, students.length), students: students, photos: photos };
}

function apiUpdateTeacher(classId, pin, teacher) {
  var name = text_(teacher, 20);
  if (!name) fail_('성함을 입력해 주세요.');
  return withLock_(function () {
    var c = requireTeacher_(classId, pin);
    c.teacher = name;
    writeRow_(sheet_('Classes'), c._row, toRow_('Classes', c));
    return true;
  });
}

function apiDeleteStudent(classId, pin, number) {
  return withLock_(function () {
    requireTeacher_(classId, pin);
    var s = classStudents_(classId).filter(function (x) { return Number(x.number) === Number(number); })[0];
    if (s) sheet_('Students').deleteRow(s._row);
    return true;
  });
}

/** data: base64 (data URL 앞부분 제외) / mime / name */
function apiUploadPhoto(classId, pin, data) {
  requireTeacher_(classId, pin);
  data = data || {};
  var mime = /^image\/(jpeg|png|webp|gif)$/.test(data.mime) ? data.mime : 'image/jpeg';
  var b64 = String(data.base64 || '');
  if (!b64 || b64.length > 12 * 1024 * 1024) fail_('사진 파일이 너무 크거나 비어 있어요.');
  var name = text_(data.name, 60) || 'photo.jpg';
  var blob = Utilities.newBlob(Utilities.base64Decode(b64), mime, classId + '_' + Date.now() + '_' + name);
  var file = getFolder_().createFile(blob);
  var photo = { id: 'P' + Utilities.getUuid().replace(/-/g, '').slice(0, 8), classId: classId, fileId: file.getId(), name: name, createdAt: Date.now() };
  withLock_(function () { appendRow_('Photos', photo); });
  return { id: photo.id, name: photo.name, createdAt: photo.createdAt };
}

function apiDeletePhoto(classId, pin, photoId) {
  return withLock_(function () {
    requireTeacher_(classId, pin);
    var p = rows_('Photos').filter(function (x) { return String(x.id) === String(photoId) && String(x.classId) === String(classId); })[0];
    if (!p) return true;
    try { DriveApp.getFileById(p.fileId).setTrashed(true); } catch (err) { /* 이미 삭제됨 */ }
    sheet_('Photos').deleteRow(p._row);
    return true;
  });
}

/** 사진 1장을 data URL로 (드라이브 공유 설정 없이 표시하기 위함) */
function apiGetPhoto(classId, pin, photoId) {
  requireTeacher_(classId, pin);
  var p = rows_('Photos').filter(function (x) { return String(x.id) === String(photoId) && String(x.classId) === String(classId); })[0];
  if (!p) fail_('사진을 찾을 수 없어요.');
  var blob = DriveApp.getFileById(p.fileId).getBlob();
  return 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
}

/* ================= API: 학생 ================= */
/** 1단계: 학급·번호·이름 확인. 이미 저장한 기록이 있으면 돌려줌 */
function apiStudentStart(classId, number, name, editKey) {
  var c = findClass_(classId);
  var num = int_(number, 1, 60);
  var nm = text_(name, 20);
  if (num === null) fail_('번호를 확인해 주세요.');
  if (!nm) fail_('이름을 입력해 주세요.');
  var s = classStudents_(classId).filter(function (x) { return Number(x.number) === num; })[0];
  if (s && String(s.editKey) !== String(editKey)) {
    fail_(classLabel_(c) + ' ' + num + '번은 이미 다른 기기에서 제출했어요. 본인이 맞다면 처음 사용한 기기로 접속하거나, 선생님께 초기화를 부탁하세요.');
  }
  return { cls: publicClass_(c, 0), existing: s ? studentOut_(s, false) : null };
}

function apiStudentSave(classId, data) {
  data = data || {};
  var c = findClass_(classId);
  var num = int_(data.number, 1, 60);
  var name = text_(data.name, 20);
  var gender = data.gender === 'M' || data.gender === 'F' ? data.gender : '';
  var scene = SCENES.some(function (s) { return s.id === data.scene; }) ? data.scene : '';
  var sceneOther = scene === 'other' ? text_(data.sceneOther, 40) : '';
  var greeting = text_(data.greeting, 80);
  var editKey = text_(data.editKey, 64);
  if (num === null) fail_('번호를 확인해 주세요.');
  if (!name) fail_('이름을 입력해 주세요.');
  if (!gender) fail_('성별을 선택해 주세요.');
  if (!scene) fail_('명장면을 선택해 주세요.');
  if (scene === 'other' && !sceneOther) fail_('기타 명장면을 직접 적어 주세요.');
  if (!greeting) fail_('마지막 인사 한마디를 적어 주세요.');
  if (editKey.length < 8) fail_('기기 정보를 확인할 수 없어요. 새로고침 후 다시 시도해 주세요.');

  return withLock_(function () {
    var existing = classStudents_(classId).filter(function (x) { return Number(x.number) === num; })[0];
    if (existing && String(existing.editKey) !== editKey) {
      fail_(classLabel_(c) + ' ' + num + '번은 이미 다른 기기에서 제출했어요. 선생님께 문의하세요.');
    }
    var now = Date.now();
    var rec = {
      classId: classId, number: num, name: name, gender: gender, look: cleanLook_(data.look),
      scene: scene, sceneOther: sceneOther, greeting: greeting, editKey: editKey,
      createdAt: existing ? existing.createdAt : now, updatedAt: now
    };
    if (existing) writeRow_(sheet_('Students'), existing._row, toRow_('Students', rec));
    else appendRow_('Students', rec);
    return { ok: true, label: classLabel_(c) + ' ' + num + '번 ' + name };
  });
}
