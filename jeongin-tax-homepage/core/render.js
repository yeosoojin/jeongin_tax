/* ⚠ 이 파일은 건드리지 않아도 돼요.
   미리보기용: VS Code Live Preview 나 브라우저에서 열면 2-content.js 의 내용으로 화면을 그려줘요.
   2-content.js 에 sheet.url 이 있으면 구글 시트의 최신 내용으로 그려요. (아직 반영 버튼을 누르지 않은 내용도 보여요)
   공개할 때는 node build.js 로 만든 dist 폴더를 쓰세요. (Vercel 은 자동으로 해요) */
(function () {
  if (typeof SITE === "undefined") {
    document.body.innerHTML = '<p style="padding:40px;font-family:sans-serif;line-height:1.7">2-content.js 파일을 읽지 못했어요.<br>' +
      "최근에 고친 곳에서 따옴표(\"), 쉼표(,), 괄호가 지워지지 않았는지 확인해 주세요.</p>";
    return;
  }
  var pageKey = document.body.getAttribute("data-page") || "index.html";
  var params = new URLSearchParams(location.search);

  function draw(site, notice) {
    var p;
    try {
      p = SiteEngine.renderParts(site, pageKey, { mode: "preview", service: params.get("s"), article: params.get("a") });
    } catch (e) {
      p = SiteEngine.renderParts(site, pageKey, { mode: "preview" });
      notice = { ok: false, lines: [String(e.message || e)] };
    }
    document.title = p.title;
    var desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute("content", p.description);
    document.getElementById("top").innerHTML = p.header;
    document.getElementById("main").innerHTML = p.main;
    document.getElementById("footer").innerHTML = p.footer;
    if (p.quickbar) {
      document.body.insertAdjacentHTML("beforeend", p.quickbar);
      document.body.classList.add("has-quickbar");
    }
    document.dispatchEvent(new Event("site:ready"));
    if (notice) showNotice(notice);
    if (location.hash) {
      var target = document.getElementById(location.hash.slice(1));
      if (target) setTimeout(function () { target.scrollIntoView(); }, 0);
    }
  }

  // 미리보기에서만 보이는 안내 (공개용 페이지에는 나오지 않아요)
  function showNotice(n) {
    var box = document.createElement("div");
    box.setAttribute("role", "status");
    box.style.cssText = "position:fixed;left:12px;right:12px;bottom:84px;z-index:9999;max-width:640px;margin:0 auto;" +
      "padding:14px 18px;border-radius:8px;font:14px/1.6 sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25);" +
      (n.ok ? "background:#ffffff;color:#022338;" : "background:#8a2a1c;color:#ffffff;");
    box.innerHTML = "<strong>미리보기 안내</strong><br>" + n.lines.map(function (l) {
      return String(l).replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; });
    }).join("<br>") + '<br><button type="button" style="margin-top:8px;padding:4px 12px;border:0;border-radius:4px;cursor:pointer">닫기</button>';
    box.querySelector("button").onclick = function () { box.remove(); };
    document.body.appendChild(box);
    if (n.ok) setTimeout(function () { box.remove(); }, 6000);
  }

  var url = String((SITE.sheet && SITE.sheet.url) || "").trim();
  if (!url || params.get("sheet") === "off" || typeof SiteSheet === "undefined") { draw(SITE); return; }

  var done = false;
  var timer = setTimeout(function () {
    if (done) return;
    done = true;
    draw(SITE, { ok: false, lines: ["구글 시트가 15초 안에 응답하지 않아서 2-content.js 내용으로 보여드려요."] });
  }, 15000);

  fetch(url + (url.indexOf("?") >= 0 ? "&" : "?") + "t=" + Date.now(), { redirect: "follow" })
    .then(function (res) { if (!res.ok) throw new Error("응답 코드 " + res.status); return res.json(); })
    .then(function (data) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      var warns = [];
      var site = JSON.parse(JSON.stringify(SITE)); // 시트 내용이 잘못돼도 원본은 그대로 두기
      var st = SiteSheet.apply(site, data, function (w) { warns.push(w); });
      var lines = ["구글 시트 내용으로 보여드려요: " + SiteSheet.summary(st)];
      if (warns.length) lines = lines.concat(["확인해 주세요:"], warns.map(function (w) { return "· " + w; }));
      draw(site, { ok: !warns.length, lines: lines });
    })
    .catch(function (e) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      draw(SITE, { ok: false, lines: ["구글 시트를 읽지 못해서 2-content.js 내용으로 보여드려요.", "이유: " + (e && e.message ? e.message : e),
        "sheet.url 이 웹 앱 주소(…/exec)인지, 배포의 액세스 권한이 '모든 사용자'인지 확인해 주세요."] });
    });
})();
