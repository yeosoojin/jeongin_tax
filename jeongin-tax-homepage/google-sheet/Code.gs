/**
 * =========================================================
 * 세무사 사무소 홈페이지 관리 시트 — Apps Script
 *
 * 이 코드를 관리 시트의 [확장 프로그램] > [Apps Script] 에 통째로 붙여넣으세요.
 * 설치 방법은 같은 폴더의 설치방법.txt 를 보세요.
 *
 * 하는 일
 *  1. 홈페이지가 이 시트 내용을 읽어 갈 수 있게 해요. (웹 앱 주소, doGet)
 *  2. 홈페이지 상담 신청서를 '상담 접수' 탭에 쌓고, 알림 메일을 보내요. (doPost)
 *  3. 시트 상단에 [홈페이지] 메뉴를 만들어요.
 *     · 홈페이지에 반영하기: 내용을 검사한 뒤, 문제가 없으면 홈페이지를 새로 만들어요.
 *     · 검사만 하기: 반영하지 않고 틀린 곳만 알려줘요.
 *     · 시트 정리하기: 없는 탭·칸을 만들고 체크박스·드롭다운을 걸어요. (내용은 지우지 않아요)
 *     · 배포 주소 설정: Vercel 의 Deploy Hook 주소를 저장해요. (시트에는 보이지 않게 저장돼요)
 *
 * ⚠ 이 코드는 고치지 않아도 돼요.
 * =========================================================
 */

// 홈페이지로 보내는 탭 (이 밖의 탭은 공개되지 않아요. '상담 접수', '사용법' 은 나가지 않아요)
var TABS = ["기본정보", "페이지 문구", "상담 시간", "세무사 약력", "업무", "칼럼", "FAQ", "세무 일정", "후기"];

// 탭마다 있어야 하는 제목 줄 (순서대로)
var HEADERS = {
  "기본정보": ["항목", "값", "설명"],
  "페이지 문구": ["항목", "값", "숨기기", "설명"],
  "상담 시간": ["요일", "시작", "끝"],
  "세무사 약력": ["구분", "내용", "기간", "학교 이름", "홈에 보이기", "숨기기"],
  "업무": ["주소", "업무 이름", "아이콘", "한 줄 설명", "한눈에 보기", "이런 분께", "맡아서 하는 일", "진행 순서", "준비 서류", "수수료", "수수료 안내", "사진", "사진 설명", "검색 설명", "홈에 보이기", "최종 수정일", "숨기기"],
  "칼럼": ["주소", "제목", "분류", "짧은 답", "본문", "관련 업무", "관련 링크", "근거 자료", "기준", "사진", "사진 설명", "최초 게시일", "최종 수정일", "세무사 검수", "숨기기"],
  "FAQ": ["질문", "답", "관련 업무", "숨기기"],
  "세무 일정": ["날짜", "일정", "대상", "숨기기"],
  "후기": ["후기 ID", "공개 여부", "홈 대표 후기 여부", "분류", "요약 제목", "후기 원문", "작성자", "출처", "원문 링크", "작성일", "발췌 여부", "게시 권한 확인 여부"],
};
var INBOX = "상담 접수";
// 알게 된 경로: 신청자가 고른 답 / 유입 경로: 처음 거쳐 온 사이트 자동 기록 ([AI] 가 붙으면 ChatGPT·Gemini 등에서 온 방문)
var INBOX_HEADERS = ["접수 시각", "이름", "연락처", "사업 형태", "상담 분야", "상담 내용", "알게 된 경로", "유입 경로", "개인정보 동의", "접수 페이지", "처리 상태", "메모"];
var PRIVATE_KEYS = ["상담 알림 이메일"]; // 기본정보에 있어도 홈페이지로 보내지 않는 줄

var CHECK_COLS = ["숨기기", "홈에 보이기", "세무사 검수", "홈 대표 후기 여부", "발췌 여부", "게시 권한 확인 여부"];
var ICONS = ["ledger", "receipt", "calculator", "store", "home", "document", "key", "calendar", "building", "user", "laptop", "chat"];
var CAREER_TYPES = ["자격", "학력", "경력", "활동"];
var REVIEW_SOURCES = ["네이버 방문자 리뷰", "네이버 블로그", "Google 지도 리뷰", "카카오맵 리뷰", "직접 받은 후기"];
var DEFAULT_REVIEW_CATEGORIES = ["기장", "부가가치세", "종합소득세", "창업", "양도·상속·증여", "상담"];
var DEFAULT_COLUMN_CATEGORIES = ["사업자 기초", "부가가치세", "종합소득세", "양도·상속·증여"];

// 세무사 광고 규정(세무사법 제12조의7, 국세청 고시)에서 문제가 될 수 있는 표현
var AD_WORDS = [[/무료/, "무료"], [/최저\s*가?|가장\s*(싼|저렴)/, "최저가"], [/최고의|최고\s*수준|업계\s*최고|국내\s*최고/, "최고"], [/유일(한|의)?\s/, "유일"],
  [/(^|\s)(1|일)\s*위(\s|$)|넘버\s*원|No\.?\s*1\b/i, "1위"], [/100\s*%/, "100%"], [/보장/, "보장"], [/무조건/, "무조건"]];

// ---------- 시트 상단 메뉴 ----------
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("홈페이지")
    .addItem("홈페이지에 반영하기", "publishSite")
    .addItem("검사만 하기", "checkOnly")
    .addSeparator()
    .addItem("시트 정리하기 (탭·칸·체크박스·드롭다운)", "setupSheet")
    .addItem("배포 주소 설정", "setDeployHook")
    .addItem("상담 알림 메일 보내 보기", "testMail")
    .addToUi();
}

// ---------- 홈페이지가 읽어 가는 주소 (웹 앱) ----------
function doGet() {
  var out;
  try { out = readAll(); } catch (e) { out = { error: String((e && e.message) || e) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function getBook() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) return ss;
  var id = PropertiesService.getScriptProperties().getProperty("SHEET_ID");
  if (!id) throw new Error("시트를 찾지 못했어요. 시트에서 [홈페이지] > [검사만 하기]를 한 번 눌러 주세요.");
  return SpreadsheetApp.openById(id);
}
function rememberBook() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) PropertiesService.getScriptProperties().setProperty("SHEET_ID", ss.getId());
}

// 탭 하나 읽기: 첫 줄은 제목, 그 아래 줄은 { 제목: 값 }
function readTab(sheet) {
  var range = sheet.getDataRange();
  var raw = range.getValues(), shown = range.getDisplayValues();
  if (!shown.length) return { head: [], rows: [] };
  var head = shown[0].map(function (h) { return String(h).trim(); });
  var rows = [];
  for (var i = 1; i < shown.length; i++) {
    var row = { _row: i + 1 }, filled = false;
    for (var j = 0; j < head.length; j++) {
      if (!head[j]) continue;
      var v = typeof raw[i][j] === "boolean" ? (raw[i][j] ? "TRUE" : "FALSE") : String(shown[i][j]);
      row[head[j]] = v;
      if (v !== "" && v !== "TRUE" && v !== "FALSE") filled = true;
    }
    if (filled) rows.push(row);
  }
  return { head: head, rows: rows };
}

function readAll() {
  var ss = getBook();
  var out = { _meta: { name: ss.getName(), readAt: new Date().toISOString() } };
  TABS.forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh) return;
    var rows = readTab(sh).rows;
    if (name === "기본정보") rows = rows.filter(function (r) { return PRIVATE_KEYS.indexOf(trim(r["항목"])) < 0; });
    rows.forEach(function (r) { delete r["설명"]; });
    out[name] = rows;
  });
  return out;
}

// ---------- 상담 신청서 접수 (홈페이지 → 시트) ----------
function doPost(e) {
  var p = (e && e.parameter) || {};
  var ok = false, msg = "접수되었습니다. 확인 후 연락드리겠습니다.";
  var lock = LockService.getScriptLock();
  try {
    if (trim(p.website)) return page(true, msg);                       // 자동 입력(스팸)은 조용히 무시
    var name = clip(p["이름"], 40), phone = clip(p["연락처"], 20);
    if (!name || !/[0-9]{2,}/.test(phone) || !trim(p["개인정보 동의"])) return page(false, "이름, 연락처, 개인정보 동의를 확인해 주세요.");
    var cache = CacheService.getScriptCache();
    var key = "c_" + phone.replace(/\D/g, "");
    if (cache.get(key)) return page(true, msg);                         // 같은 연락처로 10분 안에 다시 보내면 한 번만
    var count = Number(cache.get("count") || 0);
    if (count > 40) return page(false, "지금은 신청이 많아요. 잠시 뒤 다시 시도하거나 전화로 연락 주세요.");
    lock.waitLock(10000);
    appendInbox(inboxSheet(), {
      "접수 시각": new Date(), "이름": safe(name), "연락처": safe(phone),
      "사업 형태": safe(clip(p["사업 형태"], 30)), "상담 분야": safe(clip(p["상담 분야"], 40)), "상담 내용": safe(clip(p["상담 내용"], 2000)),
      "알게 된 경로": safe(clip(p["알게 된 경로"], 40)), "유입 경로": safe(clip(p["유입 경로"], 200)),
      "개인정보 동의": "동의", "접수 페이지": safe(clip(p["페이지"], 200)), "처리 상태": "새 신청", "메모": ""
    });
    cache.put(key, "1", 600);
    cache.put("count", String(count + 1), 3600);
    ok = true;
    notify(name, phone, p);
  } catch (err) {
    msg = "접수하지 못했어요. 전화로 연락 주세요.";
  } finally {
    try { lock.releaseLock(); } catch (x) { /* 넘어가요 */ }
  }
  return page(ok, msg);
}
function clip(v, n) { return trim(v).slice(0, n); }
// 시트 수식으로 읽히지 않게 (=, +, -, @ 로 시작하면 앞에 ' 를 붙여요)
function safe(v) { v = String(v == null ? "" : v); return /^[=+\-@]/.test(v) ? "'" + v : v; }
function inboxSheet() {
  var ss = getBook();
  var sh = ss.getSheetByName(INBOX);
  if (!sh) {
    sh = ss.insertSheet(INBOX);
    sh.getRange(1, 1, 1, INBOX_HEADERS.length).setValues([INBOX_HEADERS]);
    sh.setFrozenRows(1);
  }
  // 예전에 만든 탭이면 없는 열(예: 알게 된 경로, 유입 경로)을 오른쪽 끝에 더해요. 이미 쌓인 접수 내용은 그대로예요.
  var head = inboxHead(sh);
  INBOX_HEADERS.forEach(function (h) {
    if (head.indexOf(h) < 0) { head.push(h); sh.getRange(1, head.length).setValue(h); }
  });
  sh.getRange(1, 1, 1, head.length).setFontWeight("bold").setBackground("#022338").setFontColor("#ffffff");
  var st = head.indexOf("처리 상태") + 1;
  if (st > 0 && sh.getMaxRows() > 1) sh.getRange(2, st, sh.getMaxRows() - 1, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(["새 신청", "연락함", "상담 완료", "보류"], true).build());
  return sh;
}
function inboxHead(sh) {
  var n = Math.max(sh.getLastColumn(), 1);
  return sh.getRange(1, 1, 1, n).getValues()[0].map(trim).filter(function (h, i, all) { return h || i < all.length - 1; });
}
// 열 순서가 바뀌어도 제목(첫 줄)을 보고 맞는 칸에 넣어요
function appendInbox(sh, values) {
  var head = inboxHead(sh);
  sh.appendRow(head.map(function (h) { return Object.prototype.hasOwnProperty.call(values, h) ? values[h] : ""; }));
}
function infoValue(key) {
  var sh = getBook().getSheetByName("기본정보");
  if (!sh) return "";
  var row = readTab(sh).rows.filter(function (r) { return trim(r["항목"]) === key; })[0];
  return row ? trim(row["값"]) : "";
}
function notify(name, phone, p) {
  var to = infoValue("상담 알림 이메일");
  if (!to || !/@/.test(to)) return;
  try {
    MailApp.sendEmail(to, "[홈페이지] 새 상담 신청: " + name,
      "홈페이지 상담 신청서가 접수되었어요.\n\n이름: " + name + "\n연락처: " + phone + "\n사업 형태: " + trim(p["사업 형태"]) +
      "\n상담 분야: " + trim(p["상담 분야"]) + "\n알게 된 경로: " + (trim(p["알게 된 경로"]) || "-") + "\n유입 경로: " + (clip(p["유입 경로"], 200) || "-") +
      "\n\n상담 내용:\n" + clip(p["상담 내용"], 2000) +
      "\n\n관리 시트의 '" + INBOX + "' 탭에서도 볼 수 있어요.\n" + getBook().getUrl());
  } catch (e) { /* 메일이 실패해도 접수는 돼요 */ }
}
function page(ok, msg) {
  var home = infoValue("홈페이지 주소") || "";
  var html = '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">' +
    '<title>상담 신청</title></head><body style="font-family:sans-serif;padding:48px 24px;max-width:520px;margin:0 auto;color:#15202b;line-height:1.7">' +
    "<h1 style=\"font-size:22px;color:#022338\">" + (ok ? "상담 신청이 접수되었어요" : "다시 확인해 주세요") + "</h1><p>" + msg + "</p>" +
    (home ? '<p><a href="' + home + '" style="color:#022338">홈페이지로 돌아가기</a></p>' : "") + "</body></html>";
  return HtmlService.createHtmlOutput(html).setTitle("상담 신청");
}
function testMail() {
  rememberBook();
  var ui = SpreadsheetApp.getUi();
  var to = infoValue("상담 알림 이메일");
  if (!to) { ui.alert("기본정보 탭에 '상담 알림 이메일' 줄을 만들고 메일 주소를 적어 주세요."); return; }
  MailApp.sendEmail(to, "[홈페이지] 상담 알림 시험", "이 메일이 보이면 상담 신청 알림이 잘 연결된 거예요.");
  ui.alert(to + " 로 시험 메일을 보냈어요.");
}

// ---------- 검사 ----------
function trim(v) { return v == null ? "" : String(v).trim(); }
function isChecked(v) { return trim(v).toUpperCase() === "TRUE"; }
function isTime(v) { return /^(오전|오후)?\s*\d{1,2}\s*(:|시)\s*(\d{1,2})?(:\d{2})?\s*(분|AM|PM)?$/i.test(trim(v)); }
function isDate(v) { return /^\d{4}\s*[-./년]\s*\d{1,2}\s*[-./월]\s*\d{1,2}\s*일?$/.test(trim(v)); }
function slugOk(v) { return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(trim(v)); }
function adCheck(where, text, errors) {
  text = trim(text);
  if (!text) return;
  AD_WORDS.forEach(function (w) {
    var m = text.match(w[0]);
    if (m) errors.push(where + ": '" + w[1] + "' 표현은 세무사 광고 규정상 쓰지 않아요. (\"…" + text.substr(Math.max(0, m.index - 8), 24) + "…\")");
  });
}

function findProblems() {
  var ss = getBook();
  var errors = [], warnings = [], tabs = {};
  TABS.forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh) { errors.push("'" + name + "' 탭이 없어요. [홈페이지] > [시트 정리하기]를 눌러 주세요."); return; }
    var t = readTab(sh);
    var need = name === "기본정보" || name === "페이지 문구" ? ["항목", "값"] : HEADERS[name].slice(0, 2);
    var missing = need.filter(function (h) { return t.head.indexOf(h) < 0; });
    if (missing.length) errors.push("'" + name + "' 탭 첫 줄에 [" + missing.join(", ") + "] 제목이 없어요. 제목 줄을 바꾸지 않았는지 확인해 주세요.");
    tabs[name] = t.rows;
  });

  // 기본정보
  var info = {};
  (tabs["기본정보"] || []).forEach(function (r) { if (trim(r["항목"])) info[trim(r["항목"])] = trim(r["값"]); });
  if (tabs["기본정보"]) {
    if (!info["사무소 이름"]) errors.push("기본정보: '사무소 이름'이 비어 있어요.");
    if (!info["대표 세무사 이름"]) errors.push("기본정보: '대표 세무사 이름'이 비어 있어요. 광고 규정상 세무사 이름이 꼭 나와야 해요.");
    Object.keys(info).forEach(function (k) {
      if (/최종 수정일$/.test(k) && info[k] && !isDate(info[k])) errors.push("기본정보: '" + k + "'은 2026-12-03 처럼 적어 주세요.");
      if (/○○|000-0000|000-00-00000/.test(info[k])) warnings.push("기본정보 '" + k + "': 아직 ○○ 같은 예시 글자가 있어요. (공개 사이트 배포는 멈춰요)");
      if (/sample-/.test(info[k])) warnings.push("기본정보 '" + k + "': 아직 '사진 자리' 예시 그림(sample-)이에요. 실제 사진 파일 이름으로 바꿔 주세요. (공개 사이트 배포는 멈춰요)");
      if (["상담 알림 이메일", "홈페이지 주소"].indexOf(k) < 0) adCheck("기본정보 '" + k + "'", info[k], errors);
    });
  }
  (tabs["페이지 문구"] || []).forEach(function (r) { adCheck("페이지 문구 '" + trim(r["항목"]) + "'", r["값"], errors); });

  // 상담 시간
  (tabs["상담 시간"] || []).forEach(function (r) {
    var day = trim(r["요일"]), o = trim(r["시작"]), c = trim(r["끝"]);
    if (!day) return;
    if ("월화수목금토일".indexOf(day.charAt(0)) < 0) errors.push("상담 시간 " + r._row + "행: 요일은 월, 화, 수 처럼 적어 주세요.");
    if ((o && !c) || (!o && c)) errors.push("상담 시간 '" + day + "': 시작과 끝을 모두 적어 주세요. (쉬는 날이면 둘 다 비우기)");
    if ((o && !isTime(o)) || (c && !isTime(c))) errors.push("상담 시간 '" + day + "': 시간은 09:00 처럼 적어 주세요.");
  });

  // 업무
  var services = {};
  (tabs["업무"] || []).forEach(function (r) {
    if (isChecked(r["숨기기"])) return;
    var name = trim(r["업무 이름"]), slug = trim(r["주소"]), where = "업무 '" + (name || r._row + "행") + "'";
    if (!name) errors.push(where + ": '업무 이름'이 비어 있어요.");
    if (!slugOk(slug)) errors.push(where + ": 주소는 영어 소문자, 숫자, - 만 써요. (예: bookkeeping)");
    else if (services[slug]) errors.push(where + ": 주소 '" + slug + "'가 다른 업무와 같아요.");
    services[slug] = true;
    if (!trim(r["한눈에 보기"])) warnings.push(where + ": '한눈에 보기'가 비어 있어요. AI가 가장 먼저 읽는 부분이에요.");
    if (trim(r["최종 수정일"]) && !isDate(r["최종 수정일"])) errors.push(where + ": 최종 수정일은 2026-12-03 처럼 적어 주세요.");
    ["업무 이름", "한 줄 설명", "한눈에 보기", "이런 분께", "맡아서 하는 일", "진행 순서", "수수료", "수수료 안내"].forEach(function (h) { adCheck(where + " " + h, r[h], errors); });
    if (/다른|타\s*사무소|보다\s*(싸|저렴)/.test(trim(r["수수료"]) + trim(r["수수료 안내"]))) errors.push(where + ": 수수료를 다른 세무사와 비교하는 표현은 광고 규정상 쓰지 않아요.");
    if (/sample-/.test(trim(r["사진"]))) warnings.push(where + ": 사진이 아직 '사진 자리' 예시 그림(sample-)이에요. 실제 사진으로 바꾸거나 비워 주세요.");
  });

  // 칼럼
  var slugs = {}, unreviewed = 0;
  (tabs["칼럼"] || []).forEach(function (r) {
    if (isChecked(r["숨기기"])) return;
    var title = trim(r["제목"]), slug = trim(r["주소"]), where = "칼럼 '" + (title || r._row + "행") + "'";
    if (!title) errors.push(where + ": '제목'이 비어 있어요.");
    if (!slugOk(slug)) errors.push(where + ": 주소는 영어 소문자, 숫자, - 만 써요. (예: vat-deadlines)");
    else if (slugs[slug]) errors.push(where + ": 주소 '" + slug + "'가 다른 글과 같아요.");
    slugs[slug] = true;
    if (!trim(r["짧은 답"])) warnings.push(where + ": '짧은 답'이 비어 있어요. AI가 가장 먼저 읽는 부분이에요.");
    ["최초 게시일", "최종 수정일"].forEach(function (h) { if (trim(r[h]) && !isDate(r[h])) errors.push(where + ": " + h + "은 2026-12-03 처럼 적어 주세요."); });
    if (trim(r["관련 업무"]) && !services[trim(r["관련 업무"])]) warnings.push(where + ": 관련 업무 '" + trim(r["관련 업무"]) + "'가 업무 탭에 없어요.");
    if (trim(r["사진"]) && !trim(r["사진 설명"])) warnings.push(where + ": 사진을 넣었으면 '사진 설명'도 적어 주세요.");
    if (!trim(r["근거 자료"])) warnings.push(where + ": '근거 자료'(법령 조문·국세청 안내 링크)가 없어요. 출처가 있으면 AI 와 검색엔진이 더 믿어요.");
    if (!isChecked(r["세무사 검수"])) unreviewed++;
    adCheck(where + " 제목", title, errors);
    adCheck(where + " 짧은 답", r["짧은 답"], errors);
  });
  if (unreviewed) warnings.push("칼럼: '세무사 검수'에 체크하지 않은 글 " + unreviewed + "편은 공개 사이트에 나가지 않아요.");

  // FAQ
  (tabs["FAQ"] || []).forEach(function (r) {
    if (isChecked(r["숨기기"])) return;
    if (!trim(r["질문"]) || !trim(r["답"])) errors.push("FAQ " + r._row + "행: 질문과 답을 모두 적어 주세요.");
    if (trim(r["관련 업무"]) && !services[trim(r["관련 업무"])]) warnings.push("FAQ " + r._row + "행: 관련 업무 '" + trim(r["관련 업무"]) + "'가 업무 탭에 없어서 홈·업무 안내에 나와요.");
    adCheck("FAQ " + r._row + "행", trim(r["질문"]) + " " + trim(r["답"]), errors);
  });

  // 후기
  var seenId = {}, sample = 0;
  (tabs["후기"] || []).forEach(function (r) {
    var where = "후기 " + r._row + "행: ";
    var pub = /^(공개|TRUE|예)$/i.test(trim(r["공개 여부"]));
    var id = trim(r["후기 ID"]);
    if (id) {
      if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) errors.push(where + "후기 ID는 영어 소문자·숫자·- 만 쓸 수 있어요.");
      if (seenId[id]) errors.push(where + "후기 ID '" + id + "'가 " + seenId[id] + "행과 같아요.");
      else seenId[id] = r._row;
    }
    if (!pub) return;
    var text = trim(r["후기 원문"]);
    if (!text) { warnings.push(where + "후기 원문이 비어 있어서 홈페이지에 보이지 않아요."); return; }
    if (/예시 후기/.test(text)) sample++;
    var u = trim(r["원문 링크"]);
    if (u && !/^https:\/\/\S+$/.test(u)) errors.push(where + "원문 링크는 https:// 로 시작하는 주소여야 해요.");
    if (!isChecked(r["게시 권한 확인 여부"])) errors.push(where + "'게시 권한 확인 여부'에 체크하지 않았어요. 작성자 허락을 받은 뒤 체크하거나 '비공개'로 바꿔 주세요.");
    adCheck(where + "후기", text + " " + trim(r["요약 제목"]), errors);
  });
  if (sample) warnings.push("후기: 예시 후기 " + sample + "개가 아직 공개 상태예요. 실제 후기로 바꾸거나 비공개로 바꿔 주세요.");

  return { errors: errors, warnings: unique(warnings) };
}
function unique(list) { var seen = {}; return list.filter(function (x) { if (seen[x]) return false; seen[x] = true; return true; }); }
function listText(items) {
  var lines = items.slice(0, 15).map(function (x) { return "· " + x; });
  if (items.length > 15) lines.push("· 그 밖에 " + (items.length - 15) + "개 더");
  return lines.join("\n");
}

// ---------- 메뉴 동작 ----------
function checkOnly() {
  rememberBook();
  var ui = SpreadsheetApp.getUi(), r = findProblems();
  if (!r.errors.length && !r.warnings.length) { ui.alert("검사 결과", "고칠 곳이 없어요. [홈페이지에 반영하기]를 눌러도 돼요.", ui.ButtonSet.OK); return; }
  var msg = "";
  if (r.errors.length) msg += "꼭 고쳐야 반영돼요\n" + listText(r.errors) + "\n\n";
  if (r.warnings.length) msg += "확인해 주세요 (반영은 돼요)\n" + listText(r.warnings);
  ui.alert("검사 결과", msg.trim(), ui.ButtonSet.OK);
}

function publishSite() {
  rememberBook();
  var ui = SpreadsheetApp.getUi();
  var hook = PropertiesService.getScriptProperties().getProperty("DEPLOY_HOOK");
  if (!hook) { ui.alert("배포 주소가 없어요", "먼저 [홈페이지] > [배포 주소 설정]에서 Vercel 의 Deploy Hook 주소를 넣어 주세요.", ui.ButtonSet.OK); return; }
  SpreadsheetApp.flush();
  var r = findProblems();
  if (r.errors.length) { ui.alert("반영하지 않았어요", "아래를 고친 뒤 다시 눌러 주세요.\n\n" + listText(r.errors), ui.ButtonSet.OK); return; }
  if (r.warnings.length) {
    var answer = ui.alert("확인해 주세요", listText(r.warnings) + "\n\n그래도 홈페이지에 반영할까요?", ui.ButtonSet.YES_NO);
    if (answer !== ui.Button.YES) return;
  }
  var res;
  try { res = UrlFetchApp.fetch(hook, { method: "post", muteHttpExceptions: true }); }
  catch (e) { ui.alert("반영 신호를 보내지 못했어요", "배포 주소가 맞는지 확인해 주세요.\n" + e, ui.ButtonSet.OK); return; }
  var code = res.getResponseCode();
  if (code >= 200 && code < 300) {
    PropertiesService.getScriptProperties().setProperty("LAST_PUBLISH", new Date().toISOString());
    ui.alert("반영을 시작했어요", "1~2분 뒤 홈페이지를 새로고침해 보세요.\n바뀌지 않으면 Vercel 의 Deployments 화면에서 이유를 볼 수 있어요. 실패해도 이전 홈페이지는 그대로예요.", ui.ButtonSet.OK);
  } else {
    ui.alert("반영 신호를 보내지 못했어요", "응답 코드 " + code + "\n[배포 주소 설정]의 주소가 맞는지 확인해 주세요.", ui.ButtonSet.OK);
  }
}

function setDeployHook() {
  rememberBook();
  var ui = SpreadsheetApp.getUi(), props = PropertiesService.getScriptProperties();
  var now = props.getProperty("DEPLOY_HOOK");
  var res = ui.prompt("배포 주소 설정",
    "Vercel > 프로젝트 > Settings > Git > Deploy Hooks 에서 만든 주소를 붙여넣으세요.\n" +
    (now ? "지금 저장된 주소: " + now.slice(0, 45) + "…\n" : "") + "(이 주소는 시트에 보이지 않게 저장돼요. 다른 사람에게 알려주지 마세요.)", ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  var url = trim(res.getResponseText());
  if (!/^https:\/\//.test(url)) { ui.alert("https:// 로 시작하는 주소를 넣어 주세요."); return; }
  props.setProperty("DEPLOY_HOOK", url);
  ui.alert("저장했어요. 이제 [홈페이지에 반영하기]를 쓸 수 있어요.");
}

// ---------- 시트 정리하기 ----------
// 없는 탭과 칸만 만들어요. 있는 칸과 내용은 지우지 않아요.
function setupSheet() {
  rememberBook();
  var ss = getBook(), ui = SpreadsheetApp.getUi(), made = [], cols = [];
  var info = {};
  var infoSheet = ss.getSheetByName("기본정보");
  if (infoSheet) readTab(infoSheet).rows.forEach(function (r) { info[trim(r["항목"])] = trim(r["값"]); });
  var listOf = function (v, dflt) { var l = String(v || "").split(/[,，\n]/).map(trim).filter(String); return l.length ? l : dflt; };
  var serviceSlugs = [];
  var sv = ss.getSheetByName("업무");
  if (sv) serviceSlugs = readTab(sv).rows.map(function (r) { return trim(r["주소"]); }).filter(String);

  Object.keys(HEADERS).forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh) { sh = ss.insertSheet(name); made.push(name); }
    var lastCol = Math.max(sh.getLastColumn(), 1);
    var head = sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0].map(trim);
    while (head.length && !head[head.length - 1]) head.pop();
    HEADERS[name].forEach(function (h) {
      if (head.indexOf(h) >= 0) return;
      head.push(h);
      sh.getRange(1, head.length).setValue(h);
      cols.push(name + " · " + h);
    });
    sh.getRange(1, 1, 1, head.length).setFontWeight("bold").setBackground("#022338").setFontColor("#ffffff");
    sh.setFrozenRows(1);
    var rows = Math.max(sh.getMaxRows() - 1, 1);
    var col = function (h) { var i = head.indexOf(h); return i < 0 ? null : sh.getRange(2, i + 1, rows, 1); };
    var list = function (values, strict) { return SpreadsheetApp.newDataValidation().requireValueInList(values, true).setAllowInvalid(!strict).build(); };
    var box = SpreadsheetApp.newDataValidation().requireCheckbox().build();
    CHECK_COLS.forEach(function (h) { var r = col(h); if (r) r.setDataValidation(box); });
    if (name === "세무사 약력" && col("구분")) col("구분").setDataValidation(list(CAREER_TYPES, false));
    if (name === "업무" && col("아이콘")) col("아이콘").setDataValidation(list(ICONS, false));
    if (name === "칼럼" && col("분류")) col("분류").setDataValidation(list(listOf(info["칼럼 분류"], DEFAULT_COLUMN_CATEGORIES), false));
    if ((name === "칼럼" || name === "FAQ") && col("관련 업무") && serviceSlugs.length) col("관련 업무").setDataValidation(list(serviceSlugs, false));
    if (name === "후기") {
      if (col("공개 여부")) col("공개 여부").setDataValidation(list(["공개", "비공개"], true));
      if (col("분류")) col("분류").setDataValidation(list(listOf(info["후기 분류"], DEFAULT_REVIEW_CATEGORIES), false));
      if (col("출처")) col("출처").setDataValidation(list(REVIEW_SOURCES, false));
    }
    // 긴 글 칸은 넓게, 줄바꿈 보이게
    ["값", "한눈에 보기", "이런 분께", "맡아서 하는 일", "진행 순서", "준비 서류", "본문", "짧은 답", "답", "후기 원문", "설명"].forEach(function (h) {
      var i = head.indexOf(h);
      if (i >= 0) { sh.setColumnWidth(i + 1, h === "본문" ? 520 : 320); sh.getRange(2, i + 1, rows, 1).setWrap(true).setVerticalAlignment("top"); }
    });
  });
  inboxSheet();
  ui.alert("시트를 정리했어요",
    (made.length ? "새로 만든 탭: " + made.join(", ") + "\n" : "") + (cols.length ? "새로 만든 칸: " + cols.join(", ") + "\n" : "없는 탭·칸이 없었어요.\n") +
    "\n· 숨기기·홈에 보이기·세무사 검수 등은 체크박스예요.\n· 칼럼 분류·관련 업무·후기 공개 여부는 드롭다운이에요.\n· '" + INBOX + "' 탭에 홈페이지 상담 신청이 쌓여요. (홈페이지로는 나가지 않아요)", ui.ButtonSet.OK);
}
