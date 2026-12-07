/* ⚠ 이 파일은 건드리지 않아도 돼요.
   휴대폰 메뉴, 칼럼·후기 분류 버튼, 다가오는 세무 일정 표시, 상담 신청서 보내기, 처음 들어온 경로 기억만 해요.
   글은 모두 HTML 에 들어 있어서 자바스크립트가 꺼져 있어도 내용은 그대로 읽혀요. */

// 휴대폰 메뉴
document.addEventListener("click", function (e) {
  var t = e.target.closest ? e.target.closest(".nav-toggle, .nav a") : null;
  if (!t) return;
  var header = document.getElementById("top");
  if (!header) return;
  if (t.classList.contains("nav-toggle")) {
    var open = header.classList.toggle("open");
    t.setAttribute("aria-expanded", open ? "true" : "false");
    t.setAttribute("aria-label", open ? "메뉴 닫기" : "메뉴 열기");
  } else {
    header.classList.remove("open");
  }
});

// 처음 들어온 경로: 이 홈페이지에 처음 들어올 때 거쳐 온 사이트(예: chatgpt.com, search.naver.com)와 첫 페이지를
// 이 탭이 열려 있는 동안만 기억했다가, 상담 신청서의 '유입 경로' 칸에 같이 보내요. 사이트 주소만 남기고 검색어 등은 남기지 않아요.
var firstTouch = (function () {
  var KEY = "jt-first-touch", saved = "";
  try { saved = window.sessionStorage.getItem(KEY) || ""; } catch (e) { /* 저장이 막힌 브라우저 */ }
  if (saved) return saved;
  var host = "", utm = [];
  try {
    if (document.referrer) {
      var r = new URL(document.referrer);
      if (r.host !== location.host) host = r.host.replace(/^www\./, "");
    }
  } catch (e) { /* 넘어가요 */ }
  try {
    var q = new URLSearchParams(location.search);
    ["utm_source", "utm_medium", "utm_campaign"].forEach(function (k) { var v = q.get(k); if (v) utm.push(k.slice(4) + "=" + v.slice(0, 40)); });
  } catch (e) { /* 넘어가요 */ }
  var where = host || (utm.length ? "링크" : "직접 방문·앱");
  var isAI = /chatgpt|openai|perplexity|gemini|bard|claude|copilot|wrtn|clova-x|you\.com|deepseek|grok/i.test(host + " " + utm.join(" "));
  saved = ((isAI ? "[AI] " : "") + where + (utm.length ? " (" + utm.join(", ") + ")" : "") + " → " + decodeURIComponent(location.pathname)).slice(0, 200);
  try { window.sessionStorage.setItem(KEY, saved); } catch (e) { /* 넘어가요 */ }
  return saved;
})();

(function () {
  function setup() {
    // 분류 버튼 (칼럼·후기). 자바스크립트가 켜져 있을 때만 보이고, 꺼져 있으면 모든 글이 그대로 보여요
    Array.prototype.forEach.call(document.querySelectorAll(".filter-bar"), function (box) {
      if (box.getAttribute("data-ready")) return;
      var grid = document.getElementById(box.getAttribute("data-target"));
      if (!grid) return;
      box.setAttribute("data-ready", "1");
      box.hidden = false;
      box.addEventListener("click", function (e) {
        var btn = e.target.closest ? e.target.closest("[data-filter]") : null;
        if (!btn) return;
        var f = btn.getAttribute("data-filter") || "";
        Array.prototype.forEach.call(box.querySelectorAll("[data-filter]"), function (b) { b.setAttribute("aria-pressed", b === btn ? "true" : "false"); });
        Array.prototype.forEach.call(grid.children, function (c) { c.hidden = !!f && c.getAttribute("data-category") !== f; });
      });
    });

    // 세무 일정: 오늘(한국 시간) 이후 가장 가까운 일정에 '다가오는 일정' 표시
    var sched = document.querySelectorAll(".sched-item[data-md], .sched-item[data-monthly]");
    if (sched.length && !document.querySelector(".sched-item.is-next")) {
      var now = new Date(Date.now() + 9 * 3600 * 1000);
      var y = now.getUTCFullYear(), mo = now.getUTCMonth(), d = now.getUTCDate();
      var today = Date.UTC(y, mo, d), best = null, bestAt = Infinity;
      Array.prototype.forEach.call(sched, function (el) {
        var at;
        var md = el.getAttribute("data-md"), monthly = el.getAttribute("data-monthly");
        if (md) {
          var p = md.split("-"), m = +p[0] - 1, day = +p[1];
          at = Date.UTC(y, m, day);
          if (at < today) at = Date.UTC(y + 1, m, day);
        } else {
          var day2 = +monthly;
          at = Date.UTC(y, mo, day2);
          if (at < today) at = Date.UTC(y, mo + 1, day2);
        }
        if (at < bestAt) { bestAt = at; best = el; }
      });
      if (best) {
        best.classList.add("is-next");
        var t = best.querySelector(".sched-title");
        if (t) t.insertAdjacentHTML("beforeend", ' <span class="sched-next">다가오는 일정</span>');
      }
    }

    // 상담 신청서: 구글 시트(Apps Script 웹 앱)로 보내요
    var form = document.getElementById("consult-form");
    if (form && !form.getAttribute("data-ready")) {
      form.setAttribute("data-ready", "1");
      var src = form.querySelector('input[name="유입 경로"]');
      if (src) src.defaultValue = firstTouch; // reset() 뒤에도 남도록 기본값으로 넣어요
      var started = Date.now();
      var status = form.querySelector(".form-status");
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        status.classList.remove("error");
        if (!form.checkValidity()) {
          status.textContent = "이름, 연락처, 개인정보 동의를 확인해 주세요.";
          status.classList.add("error");
          var bad = form.querySelector(":invalid");
          if (bad) bad.focus();
          return;
        }
        if (form.getAttribute("data-live") !== "1") { status.textContent = status.getAttribute("data-off"); return; }
        var hp = form.querySelector('[name="website"]');
        if ((hp && hp.value) || Date.now() - started < 3000) { status.textContent = status.getAttribute("data-ok"); form.reset(); return; } // 자동 입력(스팸)은 조용히 무시
        var btn = form.querySelector('button[type="submit"]');
        btn.disabled = true;
        status.textContent = "보내는 중이에요…";
        var body = new URLSearchParams(new FormData(form));
        fetch(form.action, { method: "POST", mode: "no-cors", body: body })
          .then(function () { status.textContent = status.getAttribute("data-ok"); form.reset(); })
          .catch(function () { status.textContent = "보내지 못했어요. 잠시 뒤 다시 시도하거나 전화로 연락 주세요."; status.classList.add("error"); })
          .then(function () { btn.disabled = false; });
      });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup);
  else setup();
  document.addEventListener("site:ready", setup);
})();
