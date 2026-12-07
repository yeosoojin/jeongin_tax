/* ⚠ 이 파일은 건드리지 않아도 돼요.
   2-content.js 의 내용으로 각 페이지의 HTML 을 만드는 엔진이에요.
   - 미리보기: 브라우저에서 core/render.js 가 이 엔진을 불러 화면을 그려요.
   - 공개용: build.js 가 이 엔진으로 글이 모두 들어간 HTML 파일을 dist 폴더에 만들어요.
     (AI 검색 수집기는 JavaScript 를 실행하지 않아서, 공개용은 꼭 dist 폴더를 써야 해요.) */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SiteEngine = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var DAY_ORDER = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
  var DAY_KO = { Mo: "월", Tu: "화", We: "수", Th: "목", Fr: "금", Sa: "토", Su: "일" };
  var DAY_SCHEMA = { Mo: "Monday", Tu: "Tuesday", We: "Wednesday", Th: "Thursday", Fr: "Friday", Sa: "Saturday", Su: "Sunday" };

  function arr(a) { return Array.isArray(a) ? a : []; }
  function str(v) { return v == null ? "" : String(v); }

  // 카드 위 선 그림 (2-content.js 에서 icon: "store" 처럼 이름으로 써요)
  var ICONS = {
    store: '<path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5h16v1a2.7 2.7 0 0 1-5.3.7 2.7 2.7 0 0 1-5.4 0A2.7 2.7 0 0 1 4 10.5z"/><path d="M5.5 12.5V20h13v-7.5"/><path d="M10 20v-4.5h4V20"/>',
    user: '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
    laptop: '<rect x="4.5" y="5" width="15" height="10" rx="1.2"/><path d="M2.5 19h19"/><path d="M10 12l-1.5-1.5L10 9M14 9l1.5 1.5L14 12"/>',
    home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>',
    ledger: '<path d="M6 3.5h11a1.5 1.5 0 0 1 1.5 1.5v15H7.5A1.5 1.5 0 0 1 6 18.5z"/><path d="M6 18.5A1.5 1.5 0 0 1 7.5 17h11"/><path d="M9.5 7.5h6M9.5 10.5h6M9.5 13.5h3.5"/>',
    receipt: '<path d="M6 3.5h12V21l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3L6 21z"/><path d="M9 8h6M9 11.5h6M9 15h3.5"/>',
    calculator: '<rect x="5" y="3" width="14" height="18" rx="1.8"/><rect x="8" y="6" width="8" height="3.5" rx=".6"/><path d="M8.5 13h.01M12 13h.01M15.5 13h.01M8.5 16.5h.01M12 16.5h.01M15.5 16.5h.01"/>',
    document: '<path d="M7 3.5h7l4 4V20.5H7z"/><path d="M14 3.5v4h4"/><path d="M9.5 12h6M9.5 15.5h6"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8.5-8.5M16 7l2.5 2.5M14 9l2 2"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="1.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>',
    chat: '<path d="M4 5h16v11H9.5L5 20v-4H4z"/>',
    phone: '<path d="M6.5 3.5h3l1.5 4-2 1.3a10.5 10.5 0 0 0 6.2 6.2l1.3-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z"/>',
    mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="1.5"/><path d="m4 6.5 8 6 8-6"/>',
    pin: '<path d="M12 21s-7-6.3-7-11.2a7 7 0 0 1 14 0C19 14.7 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.5"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    building: '<path d="M5 20.5V4.5h9v16"/><path d="M14 9h5v11.5"/><path d="M3.5 20.5h17"/><path d="M8 8h3M8 11.5h3M8 15h3"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    talk: '<path d="M12 4c4.7 0 8.5 3 8.5 6.8s-3.8 6.7-8.5 6.7c-.8 0-1.6-.1-2.3-.3L5 19.5l1.2-3.6C4.5 14.7 3.5 12.9 3.5 10.8 3.5 7 7.3 4 12 4z"/>',
  };

  // 로고 마크 (선). 세무사 사진이 없을 때, 사진 없는 칼럼 그림 자리에 써요
  var MARK = '<path d="M5.5 26V7.5H258.5V218"/><path d="M0 32H233.5V148.5H170"/><path d="M5.5 48V257.5H258.5V232.5H31.5V130.5H151V232.5"/><path d="M49 69V130.5"/><path d="M77.5 32V130.5M77.5 81.5H119"/><path d="M151 140.5A41 41 0 0 1 110 181.5H108"/><path d="M165 199.5H239"/>';
  // 굵은 선의 테두리만 남긴 '도면' 모양: 바깥 선 위에 바탕색 선(.mark-inner, CSS 가 색을 정해요)을 한 번 더 그어요
  function markSvg(cls) {
    return '<svg class="' + (cls || "mark") + '" viewBox="-10 -10 284 284" aria-hidden="true" focusable="false"><g fill="none" stroke-linejoin="round" stroke-linecap="square">' +
      '<g class="mark-outer" stroke="currentColor" stroke-width="13.5">' + MARK + '</g><g class="mark-inner" stroke="#ffffff" stroke-width="10.5">' + MARK + "</g></g></svg>";
  }

  function esc(s) {
    return str(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function fullAddress(B) {
    var a = (B && B.address) || {};
    return [a.region, a.locality, a.street].filter(Boolean).join(" ");
  }

  // 요일 이름: 3일 이상 이어지면 "월~금", 아니면 "월·수·목"
  function dayLabel(days) {
    var idx = days.map(function (d) { return DAY_ORDER.indexOf(d); }).sort(function (a, b) { return a - b; });
    var runs = [], k = 0;
    while (k < idx.length) {
      var e = k;
      while (e + 1 < idx.length && idx[e + 1] === idx[e] + 1) e++;
      if (e - k >= 2) runs.push(DAY_KO[DAY_ORDER[idx[k]]] + "~" + DAY_KO[DAY_ORDER[idx[e]]]);
      else for (var m = k; m <= e; m++) runs.push(DAY_KO[DAY_ORDER[idx[m]]]);
      k = e + 1;
    }
    return runs.join("·");
  }

  // 상담 시간 → 사람이 읽는 글. 시간이 같은 요일끼리 묶어요 (예: 월~금 09:00~18:00)
  function formatHours(B) {
    var open = {};
    arr(B && B.hours).forEach(function (h) {
      arr(h.days).forEach(function (d) { if (DAY_KO[d]) open[d] = h.opens + "~" + h.closes; });
    });
    var groups = [], byTime = {};
    DAY_ORDER.forEach(function (d) {
      if (!open[d]) return;
      if (!byTime[open[d]]) { byTime[open[d]] = { time: open[d], days: [] }; groups.push(byTime[open[d]]); }
      byTime[open[d]].days.push(d);
    });
    var lines = groups.map(function (g) { return (g.days.length === 7 ? "매일" : dayLabel(g.days)) + " " + g.time; });
    var closed = DAY_ORDER.filter(function (d) { return !open[d]; });
    var closedDays = closed.length ? closed.map(function (d) { return DAY_KO[d]; }).join("·") + "요일" : "";
    var extra = String((B && B.holidayNote) || "").trim();
    var closedAll = [closedDays, extra].filter(Boolean).join(", ");
    return {
      lines: lines.join("\n"),
      closedDays: closedDays,
      closed: closedAll,                                   // 예) 토·일요일, 공휴일
      oneLine: lines.join(" · "),
      has: lines.length > 0,
    };
  }

  function intlPhone(p) {
    var digits = str(p).replace(/[^0-9+]/g, "");
    if (!digits) return "";
    if (digits.charAt(0) === "+") return str(p).trim();
    return "+82-" + str(p).trim().replace(/^0/, "");
  }
  // "월 150,000원부터" → 150000 (가장 앞의 원 단위 금액). 숫자가 없거나 ○○ 이면 null
  function feeNumber(t) {
    var m = str(t).match(/([0-9]{1,3}(?:,[0-9]{3})+|[0-9]{4,})\s*원/);
    return m ? parseInt(m[1].replace(/,/g, ""), 10) : null;
  }
  // 공개용 주소에서 .html 을 떼요 (Vercel cleanUrls 와 같은 규칙): about.html → about, index.html → "" (홈)
  function cleanPath(p) {
    var m = str(p).trim().match(/^(?:\.\/|\/)?([A-Za-z0-9_-]+)\.html((?:[?#].*)?)$/);
    if (!m) return null;
    return (m[1] === "index" ? "" : m[1]) + (m[2] || "");
  }
  function isDate(d) { return /^\d{4}-\d{2}-\d{2}$/.test(str(d)); }
  function maxDate(list) { return list.filter(isDate).sort().pop() || ""; }

  // 공개 상태: 숨기지 않았고, (공개용에서는) 세무사 검수까지 끝난 것만
  function visibleColumns(SITE, opts) {
    var c = SITE.columns || {};
    if (c.show === false) return [];
    return arr(c.items).filter(function (it) {
      if (!it || it.hidden || !it.slug || !it.title) return false;
      if (opts && opts.publishedOnly && it.reviewed === false) return false;
      return true;
    }).sort(function (a, b) {
      var da = a.published || a.updated || "", db = b.published || b.updated || "";
      return da < db ? 1 : da > db ? -1 : 0;
    });
  }
  function visibleServices(SITE) {
    var s = SITE.services || {};
    if (s.show === false) return [];
    return arr(s.items).filter(function (it) { return it && !it.hidden && it.slug && it.name; });
  }

  // 내용이 없는 페이지는 만들지 않고 메뉴에서도 빼요 (칼럼 0편, 후기 0개일 때 빈 페이지가 생기지 않게)
  function pageOn(SITE, file, opts) {
    if (file === "column.html") return visibleColumns(SITE, opts).length > 0;
    if (file === "reviews.html") { var r = SITE.reviews || {}; return r.show !== false && reviewList(r).length > 0; }
    return true;
  }

  // 페이지 내용이 실제로 바뀐 날짜 (sitemap lastmod, WebPage dateModified). 모르면 "" (빌드한 날짜는 쓰지 않아요)
  function lastmodFor(SITE, pageKey, kind, slug, opts) {
    var pages = SITE.pages || {}, page = pages[pageKey] || {};
    if (kind === "column") {
      var c = visibleColumns(SITE).filter(function (it) { return it.slug === slug; })[0];
      return c ? maxDate([c.updated, c.published]) : "";
    }
    if (kind === "service") {
      var s = visibleServices(SITE).filter(function (it) { return it.slug === slug; })[0];
      return s ? maxDate([s.updated]) : "";
    }
    var dates = [page.updated];
    var secs = arr(page.sections);
    if (secs.indexOf("columnsList") >= 0 || secs.indexOf("columnsPreview") >= 0) {
      visibleColumns(SITE, opts).forEach(function (c) { dates.push(c.updated || c.published); });
    }
    if (secs.indexOf("servicesList") >= 0) visibleServices(SITE).forEach(function (s) { dates.push(s.updated); });
    return maxDate(dates);
  }

  // ---------- 긴 글 (칼럼 본문 등) ----------
  // 빈 줄 = 문단 나눔, "- " = 목록, "1. " = 번호 목록, "| 칸 | 칸 |" = 표 (첫 줄이 제목), **글자** = 굵게
  function richText(ctx, text, cls) {
    var lines = str(text).replace(/\r\n?/g, "\n").split("\n");
    var out = "", para = [], list = null, table = null;
    var inline = function (t) { return ctx.t(t).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>"); };
    var flushPara = function () { if (para.length) { out += '<p class="' + (cls || "rich-p") + '">' + para.map(inline).join("<br>") + "</p>"; para = []; } };
    var flushList = function () { if (list) { out += "<" + list.tag + ' class="rich-list">' + list.items.map(function (x) { return "<li>" + inline(x) + "</li>"; }).join("") + "</" + list.tag + ">"; list = null; } };
    var flushTable = function () {
      if (!table) return;
      var rows = table.filter(function (r) { return !r.every(function (c) { return /^:?-{2,}:?$/.test(c); }); });
      if (rows.length) {
        out += '<div class="table-wrap"><table class="rich-table"><thead><tr>' + rows[0].map(function (c) { return '<th scope="col">' + inline(c) + "</th>"; }).join("") + "</tr></thead><tbody>" +
          rows.slice(1).map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + inline(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
      }
      table = null;
    };
    lines.forEach(function (raw) {
      var line = raw.trim();
      if (/^\|.*\|$/.test(line)) {
        flushPara(); flushList();
        table = table || [];
        table.push(line.slice(1, -1).split("|").map(function (c) { return c.trim(); }));
        return;
      }
      flushTable();
      var ul = line.match(/^[-•]\s+(.+)$/), ol = line.match(/^\d+[.)]\s+(.+)$/);
      if (ul || ol) {
        flushPara();
        var tag = ul ? "ul" : "ol";
        if (list && list.tag !== tag) flushList();
        list = list || { tag: tag, items: [] };
        list.items.push((ul || ol)[1]);
        return;
      }
      flushList();
      if (!line) { flushPara(); return; }
      para.push(line);
    });
    flushPara(); flushList(); flushTable();
    return out;
  }

  // ---------- 한 페이지를 만들 때 쓰는 도구 모음 ----------
  function createContext(SITE, pageKey, opts) {
    var b = SITE.brand || {}, C = SITE.contact || {}, B = SITE.business || {}, O = SITE.owner || {};
    var mode = opts.mode || "preview"; // preview(브라우저 미리보기) · static(공개용, .html 없는 주소) · local(내 컴퓨터용 파일)
    var ctx = { S: SITE, b: b, C: C, B: B, O: O, pageKey: pageKey, mode: mode, n: 0, opts: opts };
    ctx.publishedOnly = !!opts.publishedOnly;
    ctx.fill = function (t) {
      return str(t).replace(/\{name\}/g, b.name || "").replace(/\{owner\}/g, O.name || "");
    };
    ctx.t = function (t) { return esc(ctx.fill(t)); };
    ctx.base = str(SITE.siteUrl).replace(/\/+$/, "");
    ctx.abs = function (p) {
      if (p == null) return "";
      if (p === "") return ctx.base + "/";
      if (/^https?:/i.test(p)) return p;
      var cp = cleanPath(p);
      if (cp !== null) return ctx.base + "/" + cp;
      return ctx.base + "/" + str(p).replace(/^\.?\//, "");
    };
    // 사진·CSS 같은 파일 주소: 공개용은 / 부터 (없는 주소에서 열리는 404 페이지에서도 깨지지 않게)
    ctx.asset = function (p) {
      p = str(p);
      if (!p || /^(https?:|data:|\/)/i.test(p)) return p;
      return mode === "static" ? "/" + p.replace(/^\.?\//, "") : p;
    };

    var q = encodeURIComponent(fullAddress(B) || b.name || "");
    ctx.links = {
      phone: C.phone ? "tel:" + str(C.phone).replace(/[^0-9+]/g, "") : "",
      email: C.email ? "mailto:" + C.email : "",
      kakao: C.kakaoChannel || "",
      blog: C.naverBlog || "",
      map: C.naverMapLink || "https://map.naver.com/p/search/" + q,
      kakaomap: C.kakaoMapLink || "https://map.kakao.com/link/search/" + q,
    };
    ctx.url = function (u) {
      u = str(u).trim();
      if (u.charAt(0) === "@") return ctx.links[u.slice(1)] || "";
      if (/^(javascript|data|vbscript):/i.test(u)) return "";
      // 미리보기에서는 업무·칼럼 글 주소를 목록 페이지 + ?s= / ?a= 로 바꿔요
      if (mode === "preview") {
        var sm = u.match(/^(?:\.\/)?service-([a-z0-9-]+)\.html(#.*)?$/);
        if (sm) return "services.html?s=" + encodeURIComponent(sm[1]) + (sm[2] || "");
        var cm = u.match(/^(?:\.\/)?column-([a-z0-9-]+)\.html(#.*)?$/);
        if (cm) return "column.html?a=" + encodeURIComponent(cm[1]) + (cm[2] || "");
      }
      if (mode === "static") {
        var cp = cleanPath(u);
        if (cp !== null) return "/" + cp;
      }
      return u;
    };
    ctx.a = function (href, cls, inner, extra) {
      var h = ctx.url(href);
      if (!h || !inner) return "";
      var ext = /^https?:/i.test(h);
      return '<a href="' + esc(h) + '"' + (cls ? ' class="' + cls + '"' : "") +
        (ext ? ' target="_blank" rel="noopener"' : "") + (extra || "") + ">" + inner + "</a>";
    };
    ctx.btn = function (bt, cls) { return bt && bt.text ? ctx.a(bt.link, cls, ctx.t(bt.text)) : ""; };
    ctx.images = opts.images || {};
    // 사진: build.js 가 알려준 크기(width/height)와 가벼운 사진(srcset)이 있으면 함께 넣어요
    ctx.img = function (src, alt, cls, eager, o) {
      if (!src) return "";
      o = o || {};
      var info = ctx.images[str(src).replace(/^\.?\//, "")] || {};
      var srcset = info.srcset ? info.srcset.split(", ").map(function (s) { return ctx.asset(s); }).join(", ") : "";
      var attrs = ' src="' + esc(ctx.asset(info.src || src)) + '"';
      if (srcset) attrs += ' srcset="' + esc(srcset) + '" sizes="' + esc(o.sizes || "100vw") + '"';
      attrs += ' alt="' + ctx.t(alt || "") + '"' + (cls ? ' class="' + cls + '"' : "");
      if (info.width && info.height) attrs += ' width="' + info.width + '" height="' + info.height + '"';
      var pos = str(o.position).trim();
      if (pos && /^[a-z0-9%. -]+$/i.test(pos)) attrs += ' style="object-position:' + pos + '"';
      if (o.priority) attrs += ' fetchpriority="high"';
      else if (!eager) attrs += ' loading="lazy" decoding="async"';
      return "<img" + attrs + ">";
    };
    ctx.serviceHref = function (slug) { return ctx.url("service-" + slug + ".html"); };
    ctx.columnHref = function (slug) { return ctx.url("column-" + slug + ".html"); };
    // 섹션 제목. action 은 제목 오른쪽(휴대폰은 아래)에 붙는 버튼·링크
    ctx.head = function (d, action, level) {
      var h = level || "h2";
      return '<div class="section-head"><div class="section-head-text">' +
        (d.eyebrow ? '<p class="eyebrow">' + ctx.t(d.eyebrow) + "</p>" : "") +
        "<" + h + ' class="section-title">' + ctx.t(d.title) + "</" + h + ">" +
        (d.subtitle ? '<p class="section-sub">' + ctx.t(d.subtitle) + "</p>" : "") + "</div>" +
        (action ? '<div class="section-action">' + action + "</div>" : "") + "</div>";
    };
    // 섹션 바탕: 화면에 나오는 순서대로 흰색 → 연회색을 자동으로 번갈아 칠해요 (섹션을 숨겨도 줄무늬가 유지돼요)
    // theme 을 적으면 그 색으로: "white" 흰색, "gray"(또는 "alt") 연회색, "soft" 연한 하늘색
    ctx.section = function (id, d, inner, o) {
      o = o || {};
      var th = d && d.theme;
      var auto = ctx.n++ % 2 === 1;
      var theme = th === "white" ? "" : th === "alt" || th === "gray" ? " alt" : th === "soft" ? " soft" : auto ? " alt" : "";
      var head = d && d.title ? ctx.head(d, o.action) : "";
      var body = o.split && head
        ? '<div class="split"><div class="split-head">' + head + '</div><div class="split-body">' + inner + "</div></div>"
        : head + inner;
      return '<section class="section' + theme + (o.cls ? " " + o.cls : "") + '" id="' + id + '"><div class="wrap' + (o.wrap ? " " + o.wrap : "") + '">' +
        body + "</div></section>";
    };
    ctx.icon = function (name, cls) {
      if (!name) return "";
      if (/[\/.]/.test(name)) return ctx.img(name, "", "icon icon-img");
      var p = ICONS[name];
      return p ? '<svg class="icon' + (cls ? " " + cls : "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + "</svg>" : "";
    };
    ctx.infoList = function (rows, cls) {
      var out = "";
      arr(rows).forEach(function (r) {
        if (!r || !r.value) return;
        out += '<div class="info-row"><dt>' + ctx.t(r.label) + "</dt><dd>" + (r.html || ctx.t(r.value)) + "</dd></div>";
      });
      return out ? '<dl class="info-list' + (cls ? " " + cls : "") + '">' + out + "</dl>" : "";
    };
    ctx.textLink = function (href, text) {
      return ctx.a(href, "text-link", '<span class="tl">' + ctx.t(text) + '</span><span class="tl-arrow" aria-hidden="true">→</span>');
    };
    ctx.list = function (items, cls) {
      var li = arr(items).map(function (x) { return str(x).trim(); }).filter(Boolean);
      return li.length ? '<ul class="' + (cls || "check-list") + '">' + li.map(function (x) { return "<li>" + ctx.t(x) + "</li>"; }).join("") + "</ul>" : "";
    };
    ctx.ownerLine = function () { return [O.title || "대표 세무사", O.name].filter(Boolean).join(" "); };
    return ctx;
  }

  // ---------- 공통 조각 ----------
  function pad2(n) { return (n < 10 ? "0" : "") + n; }

  // 받침에 맞는 조사: "{service}는" → "기장대행은" / "부가가치세 신고는"
  var JOSA = { "은": ["은", "는"], "는": ["은", "는"], "이": ["이", "가"], "가": ["이", "가"], "을": ["을", "를"], "를": ["을", "를"], "과": ["과", "와"], "와": ["과", "와"] };
  function withJosa(word, j) {
    if (!j) return word;
    var ch = str(word).replace(/[\s)\]"'’”]+$/, "").slice(-1), code = ch.charCodeAt(0);
    var batchim = code >= 0xAC00 && code <= 0xD7A3 ? (code - 0xAC00) % 28 !== 0 : /[013678lmnr]$/i.test(ch);
    return word + JOSA[j][batchim ? 0 : 1];
  }
  // 업무 상세 소제목: 고객이 묻는 말 그대로 (예: "{service} 수수료는 얼마인가요?")
  function svcTitle(ctx, tpl, name) {
    return ctx.t(str(tpl).replace(/\{service\}(은|는|이|가|을|를|과|와)?/g, function (m, j) { return withJosa(str(name), j); }));
  }

  // 업무 카드: 사진(없으면 선 그림) · 이름 · 한 줄 설명 · 수수료
  // o.row: 사진이 왼쪽에 작게 붙는 가로형 (칼럼 글 아래 '관련 업무')
  function serviceCard(ctx, it, o) {
    o = o || {};
    var tag = o.tag || "h3";
    var media = it.image
      ? ctx.img(it.image, it.imageAlt || "", "card-img", false, { sizes: o.sizes || "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px", position: it.imagePosition })
      : '<span class="card-ph" aria-hidden="true">' + ctx.icon(it.icon || "document", "card-ph-icon") + "</span>";
    return '<a class="card svc-card' + (o.row ? " card-row" : "") + '" href="' + esc(ctx.serviceHref(it.slug)) + '">' +
      '<div class="card-media">' + media + "</div>" +
      '<div class="card-body"><' + tag + ' class="card-title">' + ctx.t(it.name) + "</" + tag + ">" +
      (it.summary ? '<p class="card-text">' + ctx.t(it.summary) + "</p>" : "") +
      (it.fee && o.fee !== false ? '<p class="card-fee">' + ctx.t(it.fee) + "</p>" : "") +
      '<span class="card-more">자세히 보기<span aria-hidden="true"> →</span></span></div></a>';
  }

  // 칼럼 카드: 사진(없으면 로고 마크 그림) · 분류 · 제목 · 짧은 답 · 날짜
  function columnCard(ctx, it, o) {
    o = o || {};
    var date = it.updated || it.published, tag = o.tag || "h3";
    var media = it.image
      ? ctx.img(it.image, it.imageAlt || "", "card-img", false, { sizes: "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px" })
      : '<span class="card-ph card-ph-mark" aria-hidden="true">' + markSvg("mark mark-thumb") + "</span>";
    return '<a class="card col-card" href="' + esc(ctx.columnHref(it.slug)) + '" data-category="' + esc(it.category || "") + '">' +
      '<div class="card-media card-media-wide">' + media + "</div>" +
      '<div class="card-body">' +
      (it.category ? '<p class="card-cat">' + ctx.t(it.category) + (it.reviewed === false && ctx.mode === "preview" ? ' <span class="badge-warn">검수 전</span>' : "") + "</p>" : "") +
      "<" + tag + ' class="card-title">' + ctx.t(it.title) + "</" + tag + ">" +
      (it.summary && o.summary !== false ? '<p class="card-text card-clamp">' + ctx.t(it.summary) + "</p>" : "") +
      (date ? '<time class="card-date" datetime="' + esc(date) + '">' + esc(date.replace(/-/g, ".")) + "</time>" : "") + "</div></a>";
  }

  // 카드 줄: 카드 수에 맞춰 칸 수를 정해요 (4개까지는 한 줄, 5·6개는 3칸)
  function cardGrid(cards, cls) {
    var n = cards.length, cols = n <= 4 ? n : n <= 6 ? 3 : 4;
    return '<div class="card-grid cols-' + Math.max(cols, 1) + (cls ? " " + cls : "") + '">' + cards.join("") + "</div>";
  }

  function ownerPhoto(ctx, eager) {
    var O = ctx.O;
    return O.photo
      ? '<figure class="owner-photo">' + ctx.img(O.photo, O.photoAlt || ctx.ownerLine() + " 사진", "owner-photo-img", eager, { sizes: "(max-width: 760px) 100vw, 460px", position: O.photoPosition }) + "</figure>"
      : '<figure class="owner-photo owner-photo-empty" aria-hidden="true">' + markSvg("mark mark-photo") + "</figure>";
  }

  // 글쓴이(검토한 세무사) 상자: 업무·칼럼 페이지 맨 아래. 검색엔진·AI 가 '누가 썼는지'를 확인하는 근거예요
  function authorBox(ctx, label, date) {
    var O = ctx.O;
    if (!O.name) return "";
    var photo = O.photo ? '<div class="author-photo">' + ctx.img(O.photo, "", "author-img", false, { sizes: "96px", position: O.photoPosition }) + "</div>" : "";
    var facts = [O.registration ? "세무사 등록번호 " + ctx.t(O.registration) : "", date ? "최종 수정일 " + '<time datetime="' + esc(date) + '">' + esc(date) + "</time>" : ""].filter(Boolean);
    return '<aside class="author-box" aria-label="' + esc(ctx.fill(label)) + '">' + photo + '<div class="author-body">' +
      '<p class="mini-label">' + ctx.t(label) + '</p><p class="author-name">' + ctx.t(ctx.ownerLine()) + "</p>" +
      (facts.length ? '<p class="author-facts">' + facts.join('<span class="dot" aria-hidden="true"> · </span>') + "</p>" : "") +
      (O.summary ? '<p class="author-summary">' + ctx.t(O.summary) + "</p>" : "") +
      '<p class="author-more">' + ctx.textLink("about.html", "세무사 소개 보기") + "</p></div></aside>";
  }
  // 작성·검토 한 줄 (페이지 맨 위)
  function byline(ctx, label, date, extra) {
    var author = ctx.O.name ? ctx.a("about.html", "author-link", ctx.t(ctx.ownerLine())) : "";
    return [author ? '<span class="byline">' + ctx.t(label) + " " + author + "</span>" : ""].concat(arr(extra))
      .concat([date ? '<span>최종 수정일 <time datetime="' + esc(date) + '">' + esc(date) + "</time></span>" : ""])
      .filter(Boolean).join('<span class="dot" aria-hidden="true"> · </span>');
  }

  // 사진 여러 장 (사무실 사진 등): [{ src, alt }]
  function photoRow(ctx, photos, cls) {
    var list = arr(photos).map(function (p) { return typeof p === "string" ? { src: p } : p; }).filter(function (p) { return p && p.src; }).slice(0, 4);
    if (!list.length) return "";
    return '<div class="photo-row cols-' + list.length + (cls ? " " + cls : "") + '">' + list.map(function (p) {
      return '<figure class="photo">' + ctx.img(p.src, p.alt || "", "photo-img", false, { sizes: "(max-width: 640px) 100vw, 400px", position: p.position }) +
        (p.caption ? "<figcaption>" + ctx.t(p.caption) + "</figcaption>" : "") + "</figure>";
    }).join("") + "</div>";
  }

  function faqList(ctx, items, open) {
    return '<div class="faq-list">' + items.map(function (it, i) {
      return '<details class="faq-item"' + (open && i === 0 ? " open" : "") + "><summary>" + ctx.t(it.q) + '</summary><div class="faq-answer"><p>' + ctx.t(it.a).replace(/\n/g, "<br>") + "</p></div></details>";
    }).join("") + "</div>";
  }
  function faqFor(ctx, service) {
    var f = ctx.S.faq || {};
    if (f.show === false) return [];
    return arr(f.items).filter(function (it) {
      if (!it || it.hidden || !it.q || !it.a) return false;
      var s = str(it.service).trim();
      return service ? s === service : !s;
    });
  }

  // 후기: 숨기지 않았고, 본문이 있고, 게시 허락(permissionConfirmed)이 false 가 아닌 것
  function reviewList(r) {
    return arr(r && r.items).map(function (it, i) {
      var o = {};
      for (var k in it) if (Object.prototype.hasOwnProperty.call(it, k)) o[k] = it[k];
      var id = str(it.id).trim();
      o.id = /^[a-z0-9][a-z0-9-]*$/.test(id) ? id : "review-" + ("00" + (i + 1)).slice(-3);
      o.text = str(it.text).trim();
      return o;
    }).filter(function (it) { return it.show !== false && it.text && it.permissionConfirmed !== false; });
  }
  function reviewCard(ctx, it, o) {
    var src = str(it.source).trim(), date = str(it.date).trim();
    var meta = [it.reviewer ? '<span class="review-name">' + ctx.t(it.reviewer) + "</span>" : "",
      src ? "<span>" + ctx.t(src) + "</span>" : "",
      date ? '<time datetime="' + esc(date) + '">' + ctx.t(date) + "</time>" : ""].filter(Boolean).join('<span class="dot" aria-hidden="true"> · </span>');
    var link = it.sourceUrl ? ctx.a(it.sourceUrl, "review-link", "원문 보기", ' aria-label="' + ctx.t((it.reviewer ? it.reviewer + "님 " : "") + "후기 원문 보기 (새 창)") + '"') : "";
    return '<article class="review"' + (o && o.anchor ? ' id="' + esc(it.id) + '"' : "") + ' data-category="' + esc(it.category || "") + '">' +
      (it.category ? '<p class="review-cat">' + ctx.t(it.category) + "</p>" : "") +
      (it.title ? '<h3 class="review-title">' + ctx.t(it.title) + "</h3>" : "") +
      '<blockquote class="review-text"' + (it.sourceUrl ? ' cite="' + esc(ctx.url(it.sourceUrl)) + '"' : "") + ">" + ctx.t(it.text) + "</blockquote>" +
      (it.excerpt ? '<p class="review-excerpt">일부 발췌</p>' : "") +
      '<footer class="review-foot">' + (meta ? '<p class="review-meta">' + meta + "</p>" : "") + link + "</footer></article>";
  }

  function hoursRows(ctx) {
    var hrs = formatHours(ctx.B), rows = [];
    if (hrs.has) rows.push({ label: "상담 시간", value: hrs.lines });
    if (hrs.closed) rows.push({ label: "휴무일", value: hrs.closed });
    if (ctx.B.hoursNote) rows.push({ label: "안내", value: ctx.B.hoursNote });
    return rows;
  }
  function contactRows(ctx, o) {
    o = o || {};
    var rows = [];
    if (o.address !== false && fullAddress(ctx.B)) rows.push({ label: "주소", value: fullAddress(ctx.B) });
    if (ctx.C.phone) rows.push({ label: "전화", value: ctx.C.phone, html: ctx.a("@phone", "info-link", ctx.t(ctx.C.phone)) });
    if (ctx.C.email) rows.push({ label: "이메일", value: ctx.C.email, html: ctx.a("@email", "info-link", ctx.t(ctx.C.email)) });
    if (ctx.C.kakaoChannel && o.kakao !== false) rows.push({ label: "카카오톡", value: "채널 상담", html: ctx.a("@kakao", "info-link", ctx.t(ctx.C.kakaoChannelName || "카카오톡 채널")) });
    return rows;
  }

  // ---------- 섹션 ----------
  var builders = {

    // 첫 화면: 큰 사진(image) 위에 한 줄 정의(제목) + 사무소 소개 문장(AI가 가장 먼저 읽는 글)
    //          사진 아래 흰 띠에 상담 시간 · 전화 · 위치. 사진이 없으면 연회색 바탕에 글만 나와요.
    hero: function (ctx, h) {
      var hrs = formatHours(ctx.B), facts = [], addr = fullAddress(ctx.B), L = ctx.S.location || {};
      if (hrs.has) facts.push(["clock", "상담 시간", ctx.t(hrs.oneLine) + (hrs.closed ? '<span class="fact-sub">' + ctx.t(hrs.closed + " 휴무") + "</span>" : "")]);
      if (ctx.C.phone) facts.push(["phone", "전화 상담", ctx.a("@phone", "fact-link", ctx.t(ctx.C.phone)) + (ctx.B.hoursNote ? '<span class="fact-sub">' + ctx.t(ctx.B.hoursNote) + "</span>" : "")]);
      if (addr) facts.push(["pin", "오시는 길", ctx.t(addr) + (L.addressDetail ? '<span class="fact-sub">' + ctx.t(L.addressDetail) + "</span>" : "")]);
      var factsHtml = facts.length ? '<div class="hero-bar"><div class="wrap"><dl class="hero-facts">' + facts.map(function (f) {
        return '<div class="fact">' + ctx.icon(f[0], "fact-icon") + '<div class="fact-body"><dt>' + ctx.t(f[1]) + "</dt><dd>" + f[2] + "</dd></div></div>";
      }).join("") + "</dl></div></div>" : "";
      var photo = h.image ? '<div class="hero-media">' + ctx.img(h.image, h.imageAlt || "", "hero-img", true, { priority: true, sizes: "100vw", position: h.imagePosition }) + "</div>" : "";
      return '<section class="hero ' + (photo ? "hero-photo" : "hero-plain") + '" id="hero"><div class="hero-stage">' + photo +
        '<div class="wrap hero-inner"><div class="hero-text">' +
        (h.eyebrow ? '<p class="hero-kicker">' + ctx.t(h.eyebrow) + "</p>" : "") +
        '<h1 class="hero-title">' + ctx.t(h.title) + "</h1>" +
        (h.description ? '<p class="hero-desc">' + ctx.t(h.description) + "</p>" : "") +
        '<div class="hero-actions">' + ctx.btn(h.primaryButton, "button button-lg") + ctx.btn(h.secondaryButton, "button button-lg button-ghost") + "</div>" +
        "</div></div></div>" + factsHtml + "</section>";
    },

    // 차별점: 01 · 02 · 03 · 04 번호가 붙은 네 가지
    strengths: function (ctx, d) {
      var items = arr(d.items).filter(function (it) { return it && it.title; });
      if (!items.length) return "";
      return ctx.section("strengths", d, '<ol class="diff-list cols-' + Math.min(items.length, 4) + '">' + items.map(function (it, i) {
        return '<li class="diff"><span class="diff-num" aria-hidden="true">' + pad2(i + 1) + '</span><h3 class="diff-title">' + ctx.t(it.title) + "</h3>" +
          (it.text ? '<p class="diff-text">' + ctx.t(it.text) + "</p>" : "") + "</li>";
      }).join("") + "</ol>");
    },

    audience: function (ctx, a) {
      var items = arr(a.items).filter(function (it) { return it && it.who; });
      if (!items.length) return "";
      return ctx.section("audience", a, '<ul class="who-grid cols-' + Math.min(items.length, 4) + '">' + items.map(function (it) {
        return '<li class="who">' + ctx.icon(it.icon || "user", "who-icon") + '<h3 class="who-title">' + ctx.t(it.who) + "</h3>" +
          (it.situation ? '<p class="who-text">' + ctx.t(it.situation) + "</p>" : "") + "</li>";
      }).join("") + "</ul>");
    },

    // 홈: 업무 카드 (home: true 인 것)
    servicesPreview: function (ctx, p) {
      var S = ctx.S.services || {};
      var items = visibleServices(ctx.S).filter(function (it) { return it.home !== false; }).slice(0, p.count || 6);
      if (!items.length) return "";
      return ctx.section("services", { eyebrow: p.eyebrow, title: p.title || S.title, subtitle: p.subtitle || S.subtitle, theme: p.theme },
        cardGrid(items.map(function (it) { return serviceCard(ctx, it); })),
        { action: ctx.textLink("services.html", p.moreText || "업무 전체 보기") });
    },

    // 업무 안내 페이지: 모든 업무
    servicesList: function (ctx, s) {
      var items = visibleServices(ctx.S);
      if (!items.length) return "";
      return ctx.section("services", { eyebrow: s.eyebrow, title: s.title, subtitle: s.subtitle, theme: s.theme },
        cardGrid(items.map(function (it) { return serviceCard(ctx, it, { tag: "h2" }); })));
    },

    // 업무별 수수료 표: 업무 · 이런 분께 · 수수료를 표 하나로 (AI 가 그대로 옮기기 좋은 모양)
    servicesTable: function (ctx, t) {
      var items = visibleServices(ctx.S);
      if (!items.length) return "";
      var rows = items.map(function (it) {
        var who = arr(it.for).slice(0, 2).map(function (x) { return ctx.t(x); }).join("<br>");
        return "<tr><th scope=\"row\">" + ctx.a("service-" + it.slug + ".html", "table-link", ctx.t(it.name)) + "</th><td>" + (who || ctx.t(it.summary)) + "</td><td class=\"num\">" + (ctx.t(it.fee) || "상담 후 안내") + "</td></tr>";
      }).join("");
      var table = '<div class="table-wrap"><table class="rich-table fee-table"><caption class="sr-only">' + ctx.t(t.title || "업무별 수수료") + "</caption>" +
        '<thead><tr><th scope="col">' + ctx.t(t.colService || "업무") + '</th><th scope="col">' + ctx.t(t.colFor || "이런 분께") + '</th><th scope="col">' + ctx.t(t.colFee || "수수료") + "</th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
        (t.note ? '<p class="section-note">' + ctx.t(t.note) + "</p>" : "");
      return ctx.section("fees", t, table);
    },

    process: function (ctx, p) {
      var steps = arr(p.items).filter(function (it) { return it && it.title; }).map(function (it, i) {
        return '<li class="step"><span class="step-num" aria-hidden="true">STEP ' + pad2(i + 1) + '</span><h3 class="step-title">' + ctx.t(it.title) + "</h3>" +
          (it.text ? '<p class="step-text">' + ctx.t(it.text) + "</p>" : "") + "</li>";
      });
      if (!steps.length) return "";
      return ctx.section("process", p, '<ol class="steps cols-' + Math.min(steps.length, 4) + '">' + steps.join("") + "</ol>");
    },

    // 홈: 대표 세무사 소개 요약 (왼쪽 사진, 오른쪽 글)
    ownerPreview: function (ctx, p) {
      var O = ctx.O;
      if (!O.name) return "";
      var spec = arr(O.specialties).length ? '<ul class="tags">' + arr(O.specialties).map(function (x) { return "<li>" + ctx.t(x) + "</li>"; }).join("") + "</ul>" : "";
      var creds = arr(O.career).filter(function (c) { return c && c.home && !c.hidden && c.text; });
      var credHtml = creds.length ? '<ul class="cred-list">' + creds.map(function (c) {
        return '<li><span class="cred-period">' + ctx.t(c.period || c.type || "") + '</span><span class="cred-text">' + ctx.t(c.text) + "</span></li>";
      }).join("") + "</ul>" : "";
      return ctx.section("owner", { theme: p.theme },
        '<div class="owner-grid">' + ownerPhoto(ctx, false) + '<div class="owner-body">' + ctx.head(p) +
        '<p class="owner-role">' + ctx.t(O.title || "대표 세무사") + '</p><h3 class="owner-name">' + ctx.t(O.name) + "</h3>" +
        (O.summary ? '<p class="owner-summary">' + ctx.t(O.summary) + "</p>" : "") + spec + credHtml +
        '<p class="owner-more">' + ctx.a("about.html", "button button-ghost", ctx.t(p.moreText || "세무사 소개 보기")) + "</p></div></div>");
    },

    // 세무 일정: 월별 신고·납부 기한 (다가오는 일정은 core/site.js 가 표시해요)
    schedule: function (ctx, s) {
      var items = arr(s.items).filter(function (it) { return it && !it.hidden && it.title; });
      if (!items.length) return "";
      var rows = items.map(function (it) {
        var d = str(it.date), m = d.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/), mo = d.match(/매월\s*(\d{1,2})\s*일/);
        var data = m ? ' data-md="' + ("0" + m[1]).slice(-2) + "-" + ("0" + m[2]).slice(-2) + '"' : mo ? ' data-monthly="' + mo[1] + '"' : "";
        return '<li class="sched-item"' + data + '><p class="sched-date">' + ctx.t(it.date) + '</p><div class="sched-body"><h3 class="sched-title">' + ctx.t(it.title) + "</h3>" +
          (it.who ? '<p class="sched-who">' + ctx.t(it.who) + "</p>" : "") + "</div></li>";
      }).join("");
      return ctx.section("schedule", { eyebrow: s.eyebrow, title: s.title, subtitle: s.subtitle, theme: s.theme }, '<ul class="sched-list">' + rows + "</ul>" + (s.note ? '<p class="section-note">' + ctx.t(s.note) + "</p>" : ""), { split: true });
    },

    // 홈: 최신 칼럼
    columnsPreview: function (ctx, p) {
      var items = visibleColumns(ctx.S, { publishedOnly: ctx.publishedOnly }).slice(0, p.count || 3);
      if (!items.length) return "";
      return ctx.section("columns", p, cardGrid(items.map(function (it) { return columnCard(ctx, it); }), "col-grid"),
        { action: ctx.textLink("column.html", p.moreText || "칼럼 전체 보기") });
    },

    // 칼럼 목록: 모든 글이 HTML 에 들어 있고, 분류 버튼은 자바스크립트가 켜져 있을 때만 보이는 거름망이에요
    columnsList: function (ctx, c) {
      var items = visibleColumns(ctx.S, { publishedOnly: ctx.publishedOnly });
      if (!items.length) return ctx.section("columns", null, '<p class="section-note">' + ctx.t(c.emptyText || "곧 첫 글이 올라옵니다.") + "</p>");
      var cats = arr((ctx.S.columns || {}).categories).slice();
      items.forEach(function (it) { if (it.category && cats.indexOf(it.category) < 0) cats.push(it.category); });
      cats = cats.filter(function (x) { return items.some(function (it) { return it.category === x; }); });
      var out = "";
      if (cats.length > 1) {
        out += '<div class="filter-bar" role="group" aria-label="칼럼 분류" data-target="column-grid" hidden><button type="button" class="chip" data-filter="" aria-pressed="true">전체 <span class="count">' + items.length + "</span></button>" +
          cats.map(function (x) { return '<button type="button" class="chip" data-filter="' + esc(x) + '" aria-pressed="false">' + ctx.t(x) + ' <span class="count">' + items.filter(function (it) { return it.category === x; }).length + "</span></button>"; }).join("") + "</div>";
      }
      out += '<div class="card-grid cols-3 col-grid" id="column-grid">' + items.map(function (it) { return columnCard(ctx, it, { tag: "h2" }); }).join("") + "</div>";
      return ctx.section("columns", null, out);
    },

    reviewsPreview: function (ctx, p) {
      var r = ctx.S.reviews || {};
      if (r.show === false) return "";
      var all = reviewList(r);
      var picked = all.filter(function (it) { return it.featured; });
      if (!picked.length) picked = all;
      picked = picked.slice(0, Number(r.homeCount || p.count || 3));
      if (!picked.length) return "";
      return ctx.section("reviews", { eyebrow: p.eyebrow, title: p.title || r.title, subtitle: p.subtitle || r.description, theme: p.theme },
        '<div class="review-grid">' + picked.map(function (it) { return reviewCard(ctx, it, {}); }).join("") + "</div>",
        { action: ctx.textLink("reviews.html", p.moreText || "후기 더 보기") });
    },

    reviews: function (ctx, r) {
      if (r.show === false) return "";
      var all = reviewList(r);
      var out = "";
      if (all.length) {
        var cats = [];
        all.forEach(function (it) { if (it.category && cats.indexOf(it.category) < 0) cats.push(it.category); });
        if (r.filter !== false && cats.length > 1) {
          out += '<div class="filter-bar" role="group" aria-label="후기 분류" data-target="review-grid" hidden><button type="button" class="chip" data-filter="" aria-pressed="true">전체</button>' +
            cats.map(function (c) { return '<button type="button" class="chip" data-filter="' + esc(c) + '" aria-pressed="false">' + ctx.t(c) + "</button>"; }).join("") + "</div>";
        }
        out += '<div class="review-grid review-grid-all" id="review-grid">' + all.map(function (it) { return reviewCard(ctx, it, { anchor: true }); }).join("") + "</div>";
      } else {
        out += '<p class="section-note">' + ctx.t(r.emptyText || "후기를 정리하고 있습니다.") + "</p>";
      }
      if (r.note) out += '<p class="section-note">' + ctx.t(r.note) + "</p>";
      var links = arr(r.externalLinks).filter(function (l) { return l && /^https:\/\//.test(str(l.url)) && l.label; });
      if (links.length) out += '<div class="button-row review-external">' + links.map(function (l) { return ctx.a(l.url, "button button-ghost button-small", ctx.t(l.label)); }).join("") + "</div>";
      return ctx.section("reviews", null, out);
    },

    faqPreview: function (ctx, p) {
      var items = faqFor(ctx, "").slice(0, p.count || 4);
      if (!items.length) return "";
      return ctx.section("faq", { eyebrow: p.eyebrow || (ctx.S.faq || {}).eyebrow, title: p.title || (ctx.S.faq || {}).title, subtitle: p.subtitle, theme: p.theme }, faqList(ctx, items),
        { split: true, action: p.moreLink ? ctx.textLink(p.moreLink, p.moreText || "질문 더 보기") : "" });
    },

    faq: function (ctx, f) {
      var items = faqFor(ctx, "");
      if (!items.length) return "";
      return ctx.section("faq", { eyebrow: f.eyebrow, title: f.title, subtitle: f.subtitle }, faqList(ctx, items), { split: true });
    },

    location: function (ctx, l) {
      var addr = fullAddress(ctx.B);
      var mapQ = l.mapQuery || addr;
      var map = l.mapEmbed && mapQ
        ? '<div class="map"><iframe class="map-frame" src="https://maps.google.com/maps?q=' + encodeURIComponent(mapQ) +
          '&amp;z=16&amp;output=embed" title="' + ctx.t(ctx.b.name + " 위치 지도") + '" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>'
        : '<div class="map map-empty"><p>지도 자리</p></div>';
      var rows = hoursRows(ctx).concat(arr(l.info)).concat(contactRows(ctx, { address: false, kakao: false }));
      var body = '<div class="location-body"><p class="address">' + ctx.t(addr) + "</p>" +
        (l.addressDetail ? '<p class="address-detail">' + ctx.t(l.addressDetail) + "</p>" : "") +
        ctx.infoList(rows) +
        '<div class="button-row">' + ctx.a("@map", "button button-small", "네이버 지도") + ctx.a("@kakaomap", "button button-small button-ghost", "카카오맵") + "</div></div>";
      var photos = l.photos === false ? "" : photoRow(ctx, ctx.B.photos, "location-photos");
      return ctx.section("location", l, '<div class="location-grid">' + map + body + "</div>" + photos);
    },

    // 세무사 소개: 사진 + 인사말 + 전문 분야
    profile: function (ctx, p) {
      var O = ctx.O;
      var spec = arr(O.specialties).length ? '<div class="profile-block"><h3 class="mini-title">' + ctx.t(p.specialtyTitle || "주요 업무 분야") + '</h3><ul class="tags">' + arr(O.specialties).map(function (x) { return "<li>" + ctx.t(x) + "</li>"; }).join("") + "</ul></div>" : "";
      var greeting = O.greeting ? '<div class="greeting">' + richText(ctx, O.greeting, "greeting-p") + "</div>" : "";
      return ctx.section("profile", null,
        '<div class="profile-grid">' + ownerPhoto(ctx, true) + '<div class="profile-body"><p class="owner-role">' + ctx.t(O.title || "대표 세무사") + '</p><h2 class="owner-name owner-name-lg">' + ctx.t(O.name) + "</h2>" +
        greeting + spec + (O.sign ? '<p class="sign">' + ctx.t(O.sign) + "</p>" : "") + "</div></div>");
    },

    // 세무사 소개: 약력 (자격·학력·경력·활동)
    career: function (ctx, c) {
      var items = arr(ctx.O.career).filter(function (x) { return x && !x.hidden && x.text; });
      if (!items.length) return "";
      var types = [];
      items.forEach(function (x) { var t = x.type || "약력"; if (types.indexOf(t) < 0) types.push(t); });
      var order = arr(c.order);
      types.sort(function (a, b) { var ia = order.indexOf(a), ib = order.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
      var blocks = types.map(function (t) {
        return '<div class="career-block"><h3 class="career-type">' + ctx.t(t) + '</h3><ul class="career-list">' +
          items.filter(function (x) { return (x.type || "약력") === t; }).map(function (x) {
            return "<li" + (x.period ? "" : ' class="no-period"') + '><span class="career-period">' + ctx.t(x.period || "") + '</span><span class="career-text">' + ctx.t(x.text) + "</span></li>";
          }).join("") + "</ul></div>";
      }).join("");
      return ctx.section("career", c, '<div class="career-grid">' + blocks + "</div>");
    },

    // 사무소 정보 (광고 규정: 사무소명과 등록된 세무사 이름을 함께 보여요)
    officeInfo: function (ctx, o) {
      var rows = [{ label: "사무소명", value: ctx.b.name }, { label: "대표 세무사", value: ctx.O.name }];
      if (ctx.B.businessNumber) rows.push({ label: "사업자등록번호", value: ctx.B.businessNumber });
      if (ctx.O.registration) rows.push({ label: "세무사 등록번호", value: ctx.O.registration });
      rows = rows.concat(contactRows(ctx, {})).concat(hoursRows(ctx));
      if (arr(ctx.B.areaServed).length) rows.push({ label: "상담 지역", value: arr(ctx.B.areaServed).join(", ") });
      return ctx.section("office", o, ctx.infoList(rows, "info-list-wide"), { split: true });
    },

    // 상담 신청: 연락 방법
    contactMethods: function (ctx, m) {
      var cards = [];
      var card = function (icon, title, text, link, linkText) {
        var a = link ? ctx.textLink(link, linkText) : "";
        cards.push('<article class="method-card">' + ctx.icon(icon, "method-icon") + '<h2 class="method-title">' + ctx.t(title) + "</h2>" +
          (text ? '<p class="method-text">' + ctx.t(text) + "</p>" : "") + a + "</article>");
      };
      var hrs = formatHours(ctx.B);
      if (ctx.C.phone) card("phone", "전화 상담", ctx.C.phone + (hrs.has ? "\n" + hrs.oneLine : ""), "@phone", "전화 걸기");
      if (ctx.C.kakaoChannel) card("talk", "카카오톡 상담", m.kakaoText || "자료 사진을 보내며 편하게 물어보세요.", "@kakao", "카카오톡 채널 열기");
      if (ctx.C.email) card("mail", "이메일", ctx.C.email, "@email", "메일 보내기");
      var formOn = ctx.mode !== "static" || /^https:\/\/script\.google(usercontent)?\.com\//.test(str((ctx.S.sheet || {}).url).trim());
      var cf = ctx.S.contactForm || {};
      if (cf.show === false) formOn = false;
      card("building", "방문 상담", m.visitText || "방문 상담은 예약 후 진행합니다.", formOn ? "contact.html#form" : (ctx.C.phone ? "@phone" : ""), formOn ? "상담 신청서 쓰기" : "전화로 예약하기");
      return ctx.section("methods", { eyebrow: m.eyebrow, title: m.title, subtitle: m.subtitle }, '<div class="method-grid">' + cards.join("") + "</div>");
    },

    // 상담 신청서: 구글 시트(Apps Script)로 접수돼요
    contactForm: function (ctx, f) {
      if (f.show === false) return "";
      var sheetUrl = str((ctx.S.sheet || {}).url).trim();
      var live = /^https:\/\/script\.google(usercontent)?\.com\//.test(sheetUrl);
      if (!live && ctx.mode === "static") return ""; // 시트 연결 전에는 공개용에 넣지 않아요 (build.js 가 알려줘요)
      var topics = visibleServices(ctx.S).map(function (s) { return s.name; }).concat(arr(f.extraTopics));
      var opt = function (v) { return '<option value="' + esc(ctx.fill(v)) + '">' + ctx.t(v) + "</option>"; };
      var fields =
        '<div class="field"><label for="f-name">이름 <span class="req">필수</span></label><input id="f-name" name="이름" type="text" autocomplete="name" required maxlength="40"></div>' +
        '<div class="field"><label for="f-phone">연락처 <span class="req">필수</span></label><input id="f-phone" name="연락처" type="tel" autocomplete="tel" inputmode="tel" required maxlength="20" placeholder="010-0000-0000"></div>' +
        '<div class="field"><label for="f-type">사업 형태</label><select id="f-type" name="사업 형태">' + ['<option value="">선택해 주세요</option>'].concat(arr(f.types).map(opt)).join("") + "</select></div>" +
        '<div class="field"><label for="f-topic">상담 분야</label><select id="f-topic" name="상담 분야">' + ['<option value="">선택해 주세요</option>'].concat(topics.map(opt)).join("") + "</select></div>" +
        '<div class="field field-full"><label for="f-msg">상담 내용</label><textarea id="f-msg" name="상담 내용" rows="5" maxlength="2000" placeholder="' + ctx.t(f.placeholder || "") + '"></textarea></div>' +
        (arr(f.sourceOptions).length ? '<div class="field field-full"><label for="f-source">' + ctx.t(f.sourceLabel || "어떻게 알게 되셨나요?") + '</label><select id="f-source" name="알게 된 경로">' + ['<option value="">선택해 주세요</option>'].concat(arr(f.sourceOptions).map(opt)).join("") + "</select></div>" : "") +
        '<div class="field field-full field-hp" aria-hidden="true"><label for="f-web">웹사이트</label><input id="f-web" name="website" type="text" tabindex="-1" autocomplete="off"></div>' +
        '<div class="field field-full consent"><p class="consent-text">' + ctx.t(f.consentText || "") + " " + ctx.a("privacy.html", "text-link-inline", "개인정보처리방침") + '</p>' +
        '<label class="check"><input type="checkbox" name="개인정보 동의" value="동의" required> ' + ctx.t(f.consentLabel || "개인정보 수집·이용에 동의합니다. (필수)") + "</label></div>";
      var form = '<form class="contact-form" id="consult-form" method="post" action="' + esc(live ? sheetUrl : "#") + '" data-live="' + (live ? "1" : "0") + '" novalidate>' +
        '<input type="hidden" name="페이지" value="' + esc(ctx.abs("contact.html")) + '">' +
        '<input type="hidden" name="유입 경로" value="">' +
        '<div class="field-grid">' + fields + "</div>" +
        '<div class="form-actions"><button type="submit" class="button">' + ctx.t(f.submitText || "상담 신청하기") + "</button>" +
        '<p class="form-status" role="status" aria-live="polite" data-ok="' + esc(ctx.fill(f.successText || "")) + '" data-off="' + esc("구글 시트를 연결하면 접수돼요. (지금은 미리보기라 접수되지 않아요)") + '"></p></div></form>';
      return ctx.section("form", { eyebrow: f.eyebrow, title: f.title, subtitle: f.subtitle, theme: f.theme }, form, { split: true });
    },

    prepare: function (ctx, p) {
      var items = arr(p.items);
      if (!items.length) return "";
      return ctx.section("prepare", p, ctx.list(items, "check-list check-list-2"), { split: true });
    },

    // 개인정보처리방침 (상담 신청서, 방문 분석을 쓰는 만큼 자동으로 채워져요)
    privacy: function (ctx, p) {
      var A = ctx.S.analytics || {};
      var ga = A.enabled === true && /G-[A-Z0-9]{4,}/i.test(str(A.googleAnalyticsId));
      var owner = ctx.O.name, name = ctx.b.name;
      var parts = [
        ["1. 수집하는 개인정보와 목적", "상담 신청서를 통해 이름, 연락처, 사업 형태, 상담 분야, 상담 내용, 알게 된 경로(선택)를 받습니다. 신청할 때 홈페이지에 처음 들어온 경로(거쳐 온 사이트 주소, 첫 페이지)도 함께 기록합니다. 받은 정보는 상담 답변과 상담 일정 안내, 홈페이지 개선에만 씁니다."],
        ["2. 보유 기간과 파기", "상담 신청 정보는 " + (p.retention || "접수일로부터 1년") + " 동안 보관한 뒤 지체 없이 파기합니다. 상담 후 세무대리 계약을 맺으면, 계약에 따른 자료는 관련 법령이 정한 기간 동안 보관합니다."],
        ["3. 제3자 제공", "받은 개인정보를 다른 곳에 제공하지 않습니다. 다만 법령에 따라 요청이 있는 경우는 예외로 합니다."],
        ["4. 처리 위탁과 국외 이전", "상담 신청 정보는 Google LLC 의 Google 스프레드시트에, 홈페이지는 Vercel Inc. 서버에 보관됩니다. 두 회사의 서버는 국외(미국 등)에 있을 수 있으며, 정보는 신청 시점에 인터넷으로 전송됩니다. 이전을 원하지 않으시면 상담 신청서 대신 전화로 상담하실 수 있습니다."],
      ];
      if (ga) parts.push(["5. 방문 기록 분석", "더 나은 홈페이지를 만들기 위해 Google Analytics 로 방문 기록(방문 페이지, 이용 기기, 대략적인 지역)을 모읍니다. 이름이나 연락처는 모으지 않습니다. 브라우저 설정에서 쿠키를 거부할 수 있습니다."]);
      parts.push([(ga ? "6" : "5") + ". 정보 주체의 권리", "언제든 본인의 개인정보를 열람, 정정, 삭제, 처리 정지하도록 요청할 수 있습니다. 아래 연락처로 요청해 주시면 지체 없이 처리합니다."]);
      parts.push([(ga ? "7" : "6") + ". 개인정보 보호책임자", [name, (ctx.O.title || "대표 세무사") + " " + owner, ctx.C.phone, ctx.C.email].filter(Boolean).join(" · ")]);
      var body = parts.map(function (x) { return '<h2 class="article-h2">' + ctx.t(x[0]) + '</h2><p class="rich-p">' + ctx.t(x[1]) + "</p>"; }).join("");
      return ctx.section("privacy", null, '<div class="article">' + body +
        (p.effective ? '<p class="article-meta">시행일 <time datetime="' + esc(p.effective) + '">' + esc(p.effective) + "</time></p>" : "") + "</div>");
    },
  };

  // ---------- 업무 상세 ----------
  function serviceBody(ctx, it) {
    var S = ctx.S.services || {}, name = it.name;
    var out = "";
    var meta = byline(ctx, S.bylineLabel || "작성·검토", it.updated);
    if (meta) out += '<p class="article-meta">' + meta + "</p>";
    var answer = '<div class="answer"><p class="mini-label">' + ctx.t(S.answerLabel || "한눈에 보기") + "</p><p>" + ctx.t(it.answer || it.summary) + "</p></div>";
    out += it.image
      ? '<div class="detail-intro">' + answer + '<figure class="detail-figure">' + ctx.img(it.image, it.imageAlt || it.name, "detail-img", true, { sizes: "(max-width: 760px) 100vw, 420px", position: it.imagePosition }) + "</figure></div>"
      : answer;
    // AI·검색에서 바로 들어온 분은 이미 마음을 정하고 와요 → 수수료와 상담 버튼을 위쪽에
    if (S.actionBox !== false) {
      var phone = ctx.C.phone ? ctx.a("@phone", "button button-ghost", ctx.icon("phone", "button-icon") + ctx.t(ctx.C.phone)) : "";
      out += '<div class="detail-action">' +
        (it.fee ? '<div class="detail-action-fee"><p class="mini-label">' + ctx.t(S.actionFeeLabel || "수수료") + '</p><p class="detail-action-price">' + ctx.t(it.fee) + "</p></div>" : '<div class="detail-action-fee"><p class="detail-action-text">' + ctx.t(S.actionText || "상황을 들어 보고 진행 방법과 수수료를 먼저 안내드립니다.") + "</p></div>") +
        '<div class="button-row">' + ctx.a("contact.html", "button", ctx.t(S.actionButton || "상담 신청")) + phone + "</div></div>";
    }
    var blocks = [];
    if (arr(it.for).length) blocks.push('<div class="detail-block"><h2 class="detail-title">' + svcTitle(ctx, S.forTitle || "{service}는 어떤 분께 필요한가요?", name) + "</h2>" + ctx.list(it.for) + "</div>");
    if (arr(it.scope).length) blocks.push('<div class="detail-block"><h2 class="detail-title">' + svcTitle(ctx, S.scopeTitle || "{service}를 맡기면 무엇을 해 주나요?", name) + "</h2>" + ctx.list(it.scope) + "</div>");
    out += blocks.length ? '<div class="detail-grid">' + blocks.join("") + "</div>" : "";
    if (arr(it.steps).length) {
      out += '<div class="detail-block"><h2 class="detail-title">' + svcTitle(ctx, S.stepsTitle || "어떤 순서로 진행되나요?", name) + '</h2><ol class="flow flow-v">' +
        arr(it.steps).map(function (s) {
          var parts = str(s).split(/\s*[:：]\s*/);
          var title = parts.length > 1 ? parts.shift() : "", text = parts.join(": ");
          return '<li class="flow-step">' + (title ? '<h3 class="flow-title">' + ctx.t(title) + "</h3>" : "") + '<p class="flow-text">' + ctx.t(text) + "</p></li>";
        }).join("") + "</ol></div>";
    }
    if (arr(it.documents).length) out += '<div class="detail-block"><h2 class="detail-title">' + svcTitle(ctx, S.documentsTitle || "어떤 서류를 준비하면 되나요?", name) + "</h2>" + ctx.list(it.documents, "check-list check-list-2") + "</div>";
    if (it.fee || it.feeNote) {
      out += '<div class="detail-block fee-box" id="fee"><h2 class="detail-title">' + svcTitle(ctx, S.feeTitle || "{service} 수수료는 얼마인가요?", name) + '</h2><div class="fee-body">' +
        (it.fee ? '<p class="fee">' + ctx.t(it.fee) + "</p>" : "") + (it.feeNote ? '<p class="fee-note">' + ctx.t(it.feeNote) + "</p>" : "") + "</div></div>";
    }
    var faqs = faqFor(ctx, it.slug);
    if (faqs.length) out += '<div class="detail-block" id="faq"><h2 class="detail-title">' + svcTitle(ctx, S.faqTitle || "{service}에 대해 자주 묻는 질문", name) + "</h2>" + faqList(ctx, faqs) + "</div>";
    out += '<div class="detail-block">' + authorBox(ctx, S.authorLabel || "이 페이지를 쓰고 검토한 세무사", it.updated) + "</div>";
    var cols = visibleColumns(ctx.S, { publishedOnly: ctx.publishedOnly }).filter(function (c) { return c.service === it.slug; }).slice(0, 3);
    if (cols.length) out += '<div class="detail-block"><h2 class="detail-title">' + ctx.t(S.columnsTitle || "함께 읽어 보세요") + "</h2>" + '<div class="card-grid cols-3 col-grid">' + cols.map(function (c) { return columnCard(ctx, c, { summary: false }); }).join("") + "</div></div>";
    var others = visibleServices(ctx.S).filter(function (s) { return s.slug !== it.slug; });
    out += '<nav class="detail-block other-services" aria-label="다른 업무"><h2 class="detail-title">' + ctx.t(S.othersTitle || "다른 업무") + '</h2><ul class="link-list">' +
      others.map(function (s) { return "<li>" + ctx.a("service-" + s.slug + ".html", "", ctx.t(s.name)) + "</li>"; }).join("") + "</ul></nav>";
    return ctx.section("service", null, '<div class="detail">' + out + "</div>");
  }

  // ---------- 칼럼 글 ----------
  function articleBody(ctx, it) {
    var c = ctx.S.columns || {};
    var body = arr(it.body).map(function (s) {
      return (s.heading ? '<h2 class="article-h2">' + ctx.t(s.heading) + "</h2>" : "") + richText(ctx, s.text);
    }).join("");
    var published = it.published || it.updated;
    var author = ctx.O.name ? ctx.a("about.html", "author-link", ctx.t(ctx.ownerLine())) : "";
    var meta = [author ? '<span class="byline">글 ' + author + "</span>" : "",
      published ? '<span>최초 게시일 <time datetime="' + esc(published) + '">' + esc(published) + "</time></span>" : "",
      it.updated ? '<span>최종 수정일 <time datetime="' + esc(it.updated) + '">' + esc(it.updated) + "</time></span>" : "",
      it.basis ? '<span class="basis">' + ctx.t(it.basis) + "</span>" : ""].filter(Boolean).join('<span class="dot" aria-hidden="true"> · </span>');
    // 근거 자료: 법령·국세청 안내 등 (AI 와 검색엔진이 출처로 확인해요)
    var sources = arr(it.sources).filter(function (x) { return x && x.text; }).map(function (x) {
      var l = x.link ? ctx.a(x.link, "", ctx.t(x.text)) : "";
      return "<li>" + (l || ctx.t(x.text)) + "</li>";
    }).join("");
    var svc = it.service ? visibleServices(ctx.S).filter(function (s) { return s.slug === it.service; })[0] : null;
    var related = arr(it.related).map(function (r) { var l = ctx.a(r.link, "", ctx.t(r.text)); return l ? "<li>" + l + "</li>" : ""; }).join("");
    return ctx.section("article", null,
      '<article class="article">' +
      (it.reviewed === false && ctx.mode === "preview" ? '<p class="preview-warn">세무사 검수 전 예시 글이에요. 공개 사이트에는 나가지 않아요.</p>' : "") +
      '<p class="article-meta">' + meta + "</p>" +
      '<div class="answer"><p class="mini-label">' + ctx.t(c.answerLabel || "짧은 답") + "</p><p>" + ctx.t(it.summary) + "</p></div>" +
      (it.image ? '<figure class="article-figure">' + ctx.img(it.image, it.imageAlt || it.title, "article-img", false, { sizes: "(max-width: 760px) 100vw, 760px" }) + "</figure>" : "") +
      body +
      (sources ? '<aside class="sources"><h2 class="notes-title">' + ctx.t(c.sourcesTitle || "근거 자료") + '</h2><ol class="source-list">' + sources + "</ol></aside>" : "") +
      (c.disclaimer ? '<p class="disclaimer">' + ctx.t(c.disclaimer) + "</p>" : "") +
      authorBox(ctx, c.authorLabel || "이 글을 쓴 세무사", it.updated || published) +
      (svc ? '<aside class="related-service"><p class="mini-label">관련 업무</p>' + serviceCard(ctx, svc, { row: true, sizes: "200px" }) + "</aside>" : "") +
      (related ? '<aside class="notes"><h2 class="notes-title">함께 보면 좋은 글</h2><ul class="link-list">' + related + "</ul></aside>" : "") +
      '<p class="article-back">' + ctx.a("column.html", "text-link", "← " + ctx.t(c.label || "세무 칼럼") + " 목록") + "</p>" +
      "</article>");
  }

  // ---------- 검색엔진·AI용 구조화 데이터 (JSON-LD) ----------
  // 페이지마다 하나의 @graph. 사무소(#business)·세무사(#owner)·사이트(#website)의 @id 는 siteUrl 기준으로 고정돼요.
  function ids(ctx) {
    var home = ctx.abs("");
    return { home: home, business: home + "#business", website: home + "#website", owner: ctx.abs("about.html") + "#owner" };
  }

  function businessLd(ctx, full) {
    var B = ctx.B, b = ctx.b, a = B.address || {}, I = ids(ctx);
    var ld = { "@type": B.type || "AccountingService", "@id": I.business, name: ctx.fill(b.name), url: I.home };
    if (b.logo) ld.logo = ctx.abs(b.logo);
    if (!full) return ld;
    if (b.alternateName) ld.alternateName = b.alternateName;
    ld.description = ctx.fill(b.description);
    if (b.tagline) ld.slogan = ctx.fill(b.tagline);
    var imgs = [b.shareImage, ctx.O.photo].concat(arr(B.images)).concat(arr(B.photos).map(function (p) { return p && (p.src || p); }))
      .filter(function (u, i, all) { return u && typeof u === "string" && !/\.svg$/i.test(u) && all.indexOf(u) === i; }).map(ctx.abs);
    if (imgs.length) ld.image = imgs;
    if (ctx.C.phone) ld.telephone = intlPhone(ctx.C.phone);
    if (ctx.C.email) ld.email = ctx.C.email;
    var addr = { "@type": "PostalAddress" };
    if (a.street) addr.streetAddress = a.street;
    if (a.locality) addr.addressLocality = a.locality;
    if (a.region) addr.addressRegion = a.region;
    if (a.postalCode) addr.postalCode = a.postalCode;
    addr.addressCountry = a.country || "KR";
    ld.address = addr;
    var lat = B.geo ? parseFloat(B.geo.lat) : NaN, lng = B.geo ? parseFloat(B.geo.lng) : NaN;
    if (!isNaN(lat) && !isNaN(lng)) ld.geo = { "@type": "GeoCoordinates", latitude: lat, longitude: lng };
    var map = B.hasMap || ctx.C.naverMapLink || ctx.C.googleMapLink;
    if (map) ld.hasMap = map;
    var hours = arr(B.hours).map(function (h) {
      return { "@type": "OpeningHoursSpecification", dayOfWeek: arr(h.days).map(function (d) { return DAY_SCHEMA[d]; }).filter(Boolean), opens: h.opens, closes: h.closes };
    });
    if (hours.length) ld.openingHoursSpecification = hours;
    if (arr(B.areaServed).length) ld.areaServed = arr(B.areaServed).map(function (x) { return { "@type": "AdministrativeArea", name: x }; });
    if (B.businessNumber) ld.taxID = B.businessNumber;
    if (B.foundingDate) ld.foundingDate = B.foundingDate;
    var svcs = visibleServices(ctx.S);
    if (svcs.length) {
      ld.knowsAbout = svcs.map(function (s) { return s.name; });
      ld.hasOfferCatalog = { "@type": "OfferCatalog", name: ctx.fill(b.name) + " 업무", itemListElement: svcs.map(function (s) {
        return { "@type": "Offer", itemOffered: { "@type": "Service", name: s.name, url: ctx.abs("service-" + s.slug + ".html") } };
      }) };
    }
    if (ctx.O.name) ld.founder = { "@id": I.owner };
    if (ctx.C.phone || ctx.C.email) {
      ld.contactPoint = { "@type": "ContactPoint", contactType: "customer service", availableLanguage: ["Korean"], areaServed: "KR", url: ctx.abs("contact.html") };
      if (ctx.C.phone) ld.contactPoint.telephone = intlPhone(ctx.C.phone);
      if (ctx.C.email) ld.contactPoint.email = ctx.C.email;
    }
    var same = [ctx.C.naverBlog, ctx.C.kakaoChannel].concat(arr(B.sameAs)).filter(function (u, i, all) { return /^https:\/\//i.test(u || "") && all.indexOf(u) === i; });
    if (same.length) ld.sameAs = same;
    return ld;
  }

  // 세무사 (사람). full 은 세무사 소개 페이지에서, 나머지 페이지는 이름과 주소만
  function ownerLd(ctx, full) {
    var O = ctx.O, I = ids(ctx);
    var ld = { "@type": "Person", "@id": I.owner, name: ctx.fill(O.name), jobTitle: O.jobTitle || "세무사", url: ctx.abs("about.html") };
    if (!full) return ld;
    ld.worksFor = { "@id": I.business };
    if (O.photo) ld.image = ctx.abs(O.photo);
    if (O.summary) ld.description = ctx.fill(O.summary);
    ld.hasCredential = { "@type": "EducationalOccupationalCredential", credentialCategory: "license", name: "세무사", recognizedBy: { "@type": "GovernmentOrganization", name: "기획재정부" } };
    var edu = arr(O.career).filter(function (c) { return c && !c.hidden && c.type === "학력" && c.school; }).map(function (c) { return { "@type": "EducationalOrganization", name: c.school }; });
    if (edu.length) ld.alumniOf = edu;
    if (arr(O.memberOf).length) ld.memberOf = arr(O.memberOf).map(function (x) { return { "@type": "Organization", name: x }; });
    if (arr(O.specialties).length) ld.knowsAbout = O.specialties;
    var same = arr(O.sameAs).filter(function (u) { return /^https:\/\//i.test(u || ""); });
    if (same.length) ld.sameAs = same;
    return ld;
  }

  function websiteLd(ctx) {
    var I = ids(ctx);
    return { "@type": "WebSite", "@id": I.website, url: I.home, name: ctx.fill(ctx.b.name), inLanguage: "ko-KR", publisher: { "@id": I.business } };
  }

  function faqLd(ctx, items, pageUrl) {
    return { "@type": "FAQPage", "@id": pageUrl + "#faq", isPartOf: { "@id": pageUrl + "#webpage" }, inLanguage: "ko-KR",
      mainEntity: items.map(function (it) { return { "@type": "Question", name: ctx.fill(it.q), acceptedAnswer: { "@type": "Answer", text: ctx.fill(it.a) } }; }) };
  }

  function serviceLd(ctx, it, pageUrl) {
    var I = ids(ctx);
    var ld = { "@type": "Service", "@id": pageUrl + "#service", name: ctx.fill(it.name), serviceType: ctx.fill(it.serviceType || it.name),
      description: ctx.fill(it.answer || it.summary), url: pageUrl, provider: { "@id": I.business }, inLanguage: "ko-KR" };
    if (arr(ctx.B.areaServed).length) ld.areaServed = arr(ctx.B.areaServed).map(function (x) { return { "@type": "AdministrativeArea", name: x }; });
    if (arr(it.for).length) ld.audience = { "@type": "Audience", audienceType: arr(it.for).join(" / ") };
    var fee = feeNumber(it.fee);
    if (fee) ld.offers = { "@type": "Offer", priceCurrency: "KRW", priceSpecification: { "@type": "PriceSpecification", minPrice: fee, priceCurrency: "KRW" }, description: ctx.fill(it.fee) };
    return ld;
  }

  function articleLd(ctx, it, pageUrl) {
    var I = ids(ctx);
    var ld = { "@type": "BlogPosting", "@id": pageUrl + "#article", headline: ctx.fill(it.title), description: ctx.fill(it.summary), inLanguage: "ko-KR",
      mainEntityOfPage: { "@id": pageUrl + "#webpage" }, author: { "@id": I.owner }, publisher: { "@id": I.business } };
    if (it.category) ld.articleSection = it.category;
    if (it.image && !/\.svg$/i.test(it.image)) ld.image = ctx.abs(it.image);
    var published = it.published || it.updated;
    if (published) ld.datePublished = published;
    if (it.updated || published) ld.dateModified = it.updated || published;
    if (it.service) ld.about = { "@id": ctx.abs("service-" + it.service + ".html") + "#service" };
    var cites = arr(it.sources).filter(function (x) { return x && x.text; }).map(function (x) {
      var c = { "@type": "CreativeWork", name: ctx.fill(x.text) };
      if (/^https?:\/\//i.test(str(x.link))) c.url = x.link;
      return c;
    });
    if (cites.length) ld.citation = cites;
    return ld;
  }

  function breadcrumbLd(ctx, crumbs, pageUrl) {
    return { "@type": "BreadcrumbList", "@id": pageUrl + "#breadcrumb", itemListElement: crumbs.map(function (c, i) {
      return { "@type": "ListItem", position: i + 1, name: c.name, item: ctx.abs(c.path) };
    }) };
  }

  function graphLd(ctx, info) {
    var I = ids(ctx), url = info.canonical;
    var types = { "about.html": "AboutPage", "contact.html": "ContactPage", "services.html": "CollectionPage", "column.html": "CollectionPage" };
    var page = {
      "@type": info.kind ? "WebPage" : (types[info.pageKey] || "WebPage"),
      "@id": url + "#webpage", url: url, name: info.title, description: info.description || undefined,
      inLanguage: "ko-KR", isPartOf: { "@id": I.website },
      dateModified: info.lastmod || undefined,
    };
    var fullBiz = info.pageKey === "index.html" || info.pageKey === "about.html" || info.pageKey === "contact.html";
    var graph = [websiteLd(ctx), businessLd(ctx, fullBiz), page];
    var needOwner = !!ctx.O.name && (fullBiz || info.kind === "column" || info.kind === "service");
    if (needOwner) graph.push(ownerLd(ctx, info.pageKey === "about.html" && !info.kind));
    if (info.pageKey === "index.html" && !info.kind) page.about = { "@id": I.business };
    if (info.pageKey === "about.html" && !info.kind && ctx.O.name) page.mainEntity = { "@id": I.owner };
    if (info.service) {
      graph.push(serviceLd(ctx, info.service, url));
      page.mainEntity = { "@id": url + "#service" };
      // 이 페이지를 검토한 세무사와 날짜 (E-E-A-T)
      if (ctx.O.name) page.reviewedBy = { "@id": I.owner };
      if (info.service.updated) page.lastReviewed = info.service.updated;
    }
    if (info.article) {
      graph.push(articleLd(ctx, info.article, url));
      page.mainEntity = { "@id": url + "#article" };
    }
    if (info.faq && info.faq.length) graph.push(faqLd(ctx, info.faq, url));
    if (info.crumbs && info.crumbs.length) {
      graph.push(breadcrumbLd(ctx, info.crumbs, url));
      page.breadcrumb = { "@id": url + "#breadcrumb" };
    }
    return { "@context": "https://schema.org", "@graph": graph };
  }

  // ---------- 페이지 조립 ----------
  // 페이지 머리: 이동 경로 + 큰 제목. o.banner 사진이 있으면 사진 위에 흰 글자로 (없으면 연회색 바탕)
  function pageHead(ctx, title, subtitle, crumbs, o) {
    o = o || {};
    var trail = arr(crumbs).map(function (c, i, all) {
      var last = i === all.length - 1;
      var href = ctx.url(c.path === "" ? "index.html" : c.path);
      return "<li>" + (last ? '<span aria-current="page">' + esc(c.name) + "</span>" : '<a href="' + esc(href) + '">' + esc(c.name) + "</a>") + "</li>";
    }).join("");
    var banner = o.banner ? '<div class="page-head-media">' + ctx.img(o.banner, "", "page-head-img", true, { priority: true, sizes: "100vw", position: o.bannerPosition }) + "</div>" : "";
    return '<section class="page-head' + (banner ? " has-banner" : "") + '">' + banner + '<div class="wrap' + (o.narrow ? " narrow" : "") + '">' +
      (trail ? '<nav class="breadcrumb" aria-label="이동 경로"><ol>' + trail + "</ol></nav>" : "") +
      (o.eyebrow ? '<p class="eyebrow">' + ctx.t(o.eyebrow) + "</p>" : "") +
      '<h1 class="page-title">' + ctx.t(title) + "</h1>" +
      (subtitle ? '<p class="page-sub">' + ctx.t(subtitle) + "</p>" : "") + "</div></section>";
  }

  // 페이지 배너 사진: 페이지마다 banner 를 적거나, 비우면 brand.banner (banner: false 면 사진 없이)
  function bannerFor(SITE, page) {
    if (page && page.banner === false) return "";
    return str((page && page.banner) || (SITE.brand && SITE.brand.banner) || "").trim();
  }

  function renderParts(SITE, pageKey, opts) {
    opts = opts || {};
    var ctx = createContext(SITE, pageKey, opts);
    var b = ctx.b, pages = SITE.pages || {};
    var page = pages[pageKey] || { sections: [] };
    var navKey = pageKey, path = pageKey, title, description, main = "";
    var info = { pageKey: pageKey };
    var crumbHome = { name: "홈", path: "" };

    if (opts.service) {
      var it = visibleServices(SITE).filter(function (s) { return s.slug === opts.service; })[0];
      if (!it) throw new Error("업무 주소를 찾지 못했어요: " + opts.service);
      navKey = "services.html"; path = "service-" + it.slug + ".html";
      title = ctx.fill(it.seoTitle || it.name) + " | " + ctx.fill(b.name);
      description = ctx.fill(it.description || it.answer || it.summary);
      info.kind = "service"; info.service = it; info.faq = faqFor(ctx, it.slug);
      info.crumbs = [crumbHome, { name: ctx.fill(page.title || "업무 안내"), path: "services.html" }, { name: ctx.fill(it.name), path: path }];
      main += pageHead(ctx, it.name, it.summary, info.crumbs, { narrow: true, eyebrow: (ctx.S.services || {}).eyebrow, banner: bannerFor(SITE, page) });
      main += serviceBody(ctx, it);
    } else if (opts.article) {
      var a = visibleColumns(SITE).filter(function (c) { return c.slug === opts.article; })[0];
      if (!a) throw new Error("칼럼 주소를 찾지 못했어요: " + opts.article);
      navKey = "column.html"; path = "column-" + a.slug + ".html";
      title = ctx.fill(a.title) + " | " + ctx.fill(b.name);
      description = ctx.fill(a.summary);
      info.kind = "column"; info.article = a;
      info.crumbs = [crumbHome, { name: ctx.fill(page.title || "세무 칼럼"), path: "column.html" }, { name: ctx.fill(a.title), path: path }];
      main += pageHead(ctx, a.title, "", info.crumbs, { narrow: true, eyebrow: a.category });
      main += articleBody(ctx, a);
    } else {
      title = page.title ? ctx.fill(page.seoTitle || page.title) + " | " + ctx.fill(b.name) : ctx.fill(b.name) + (b.slogan ? " | " + ctx.fill(b.slogan) : "");
      description = ctx.fill(page.description || b.description || "");
      var keys = arr(page.sections);
      if (keys[0] !== "hero") {
        info.crumbs = pageKey === "index.html" ? [] : [crumbHome, { name: ctx.fill(page.title || ""), path: pageKey }];
        main += pageHead(ctx, page.title || "", page.subtitle, info.crumbs, { eyebrow: page.eyebrow, banner: bannerFor(SITE, page), bannerPosition: page.bannerPosition });
      }
      keys.forEach(function (key) {
        var data = SITE[key] || (pages[pageKey].data && pages[pageKey].data[key]) || {};
        if (!builders[key] || data.show === false) return;
        main += builders[key](ctx, data);
      });
      if (keys.indexOf("faq") >= 0) info.faq = faqFor(ctx, "");
    }
    info.canonical = ctx.abs(path === "index.html" ? "" : path);
    info.title = title;
    info.description = description;
    info.lastmod = lastmodFor(SITE, pageKey, info.kind, opts.service || opts.article, { publishedOnly: ctx.publishedOnly });

    // 맨 아래 상담 안내 띠
    var c = SITE.cta;
    if (c && c.show !== false && page.cta !== false) {
      var ctaPhone = ctx.C.phone ? '<p class="cta-phone">' + ctx.icon("phone", "cta-phone-icon") + ctx.a("@phone", "", ctx.t(ctx.C.phone)) + "</p>" : "";
      main += '<section class="cta"><div class="wrap cta-inner"><div class="cta-copy">' +
        (c.eyebrow ? '<p class="eyebrow">' + ctx.t(c.eyebrow) + "</p>" : "") +
        '<h2 class="cta-title">' + ctx.t(c.title) + "</h2>" +
        (c.text ? '<p class="cta-text">' + ctx.t(c.text) + "</p>" : "") + "</div>" +
        '<div class="cta-actions">' + (c.showPhone !== false ? ctaPhone : "") + '<div class="button-row">' + ctx.btn(c.primaryButton, "button button-lg") + ctx.btn(c.secondaryButton, "button button-lg button-ghost") + "</div></div></div></section>";
    }

    // 상단 메뉴
    var on = function (l) { return pageOn(SITE, str(l).split("#")[0].split("?")[0], { publishedOnly: ctx.publishedOnly }); };
    var nav = arr(SITE.topNav).filter(function (m) { return on(m.link); }).map(function (m) {
      var file = str(m.link).split("#")[0].split("?")[0];
      var active = file === navKey && str(m.link).indexOf("#") < 0;
      return ctx.a(m.link, "nav-link" + (active ? " active" : ""), ctx.t(m.label), active ? ' aria-current="page"' : "");
    }).join("");
    var navCta = SITE.navCta && SITE.navCta.text ? ctx.a(SITE.navCta.link, "button button-small nav-cta" + (navKey === str(SITE.navCta.link).split("#")[0] ? " active" : ""), ctx.t(SITE.navCta.text)) : "";
    var logoInner = b.logo ? ctx.img(b.logo, b.name + " 로고", "logo-img", true) : '<span class="logo-text">' + ctx.t(b.name) + "</span>";
    var header = '<div class="wrap header-bar"><a class="logo" href="' + esc(ctx.url("index.html")) + '" aria-label="' + ctx.t(b.name + " 홈") + '">' + logoInner + "</a>" +
      '<button class="nav-toggle" type="button" aria-label="메뉴 열기" aria-expanded="false" aria-controls="site-nav"><span class="nav-toggle-bar" aria-hidden="true"></span><span class="nav-toggle-bar" aria-hidden="true"></span><span class="nav-toggle-bar" aria-hidden="true"></span></button>' +
      '<nav class="nav" id="site-nav" aria-label="주요 메뉴">' + nav + navCta + "</nav></div>";

    // 휴대폰 아래 고정 버튼
    var qb = SITE.quickBar, quickbar = "";
    if (qb && qb.show !== false) {
      var made = arr(qb.items).slice(0, 3).map(function (q) {
        return ctx.a(q.link, "quick-link" + (q.main ? " quick-main" : ""), ctx.icon(q.icon) + "<span>" + ctx.t(q.label) + "</span>");
      }).filter(Boolean);
      if (made.length) quickbar = '<nav class="quickbar" style="--quick-count:' + made.length + '" aria-label="빠른 연결">' + made.join("") + "</nav>";
    }

    // 맨 아래 (광고 규정: 사무소명 + 등록된 세무사 이름을 모든 페이지에)
    var ft = SITE.footer || {};
    var hrs = formatHours(ctx.B);
    var footLinks = arr(ft.links).filter(function (l) { return on(l.link); }).map(function (l) { return ctx.a(l.link, "footer-link" + (l.strong ? " strong" : ""), ctx.t(l.label)); }).filter(Boolean).join("");
    var footer = '<div class="wrap footer-inner"><div class="footer-brand">' +
      (b.logoWhite ? ctx.img(b.logoWhite, b.name + " 로고", "footer-logo") : '<p class="footer-name">' + ctx.t(b.name) + "</p>") + "</div>" +
      '<div class="footer-info">' +
      "<p>" + ctx.t([b.name, ctx.O.name ? ctx.ownerLine() : "", ctx.B.businessNumber ? "사업자등록번호 " + ctx.B.businessNumber : ""].filter(Boolean).join("  ·  ")) + "</p>" +
      "<p>" + ctx.t([fullAddress(ctx.B), ctx.C.phone ? "전화 " + ctx.C.phone : "", ctx.C.email].filter(Boolean).join("  ·  ")) + "</p>" +
      (hrs.has ? "<p>" + ctx.t("상담 시간 " + hrs.oneLine + (hrs.closed ? " · " + hrs.closed + " 휴무" : "")) + "</p>" : "") +
      (footLinks ? '<nav class="footer-links" aria-label="바로가기">' + footLinks + "</nav>" : "") +
      '<p class="footer-copy">' + ctx.t(ft.copyright) + "</p></div></div>";

    var ld = [graphLd(ctx, info)];
    return {
      path: path, navKey: navKey, title: title, description: description,
      header: header, main: main, footer: footer, quickbar: quickbar,
      jsonld: ld, ctx: ctx, canonical: info.canonical, lastmod: info.lastmod, kind: info.kind || "",
    };
  }

  // 탭·검색 결과 아이콘. 구글 검색은 SVG 대신 ICO·PNG 를 읽어서 모두 넣어요 (brand.icons)
  function iconLinks(ctx, ic) {
    ic = ic || {};
    var A = ctx.asset;
    return (ic.ico ? '  <link rel="icon" href="' + esc(A(ic.ico)) + '" sizes="48x48">\n' : "") +
      (ic.svg ? '  <link rel="icon" href="' + esc(A(ic.svg)) + '" type="image/svg+xml">\n' : "") +
      (ic.png ? '  <link rel="icon" href="' + esc(A(ic.png)) + '" sizes="192x192" type="image/png">\n' : "") +
      (ic.apple ? '  <link rel="apple-touch-icon" href="' + esc(A(ic.apple)) + '">\n' : "");
  }

  // 방문 분석·검색엔진 인증 (2-content.js 의 analytics)
  function verifyCode(v) {
    v = str(v).trim();
    var m = v.match(/content\s*=\s*["']([^"']+)["']/i);
    if (m) v = m[1].trim();
    return /^[A-Za-z0-9_\-=+\/.:]+$/.test(v) ? v : "";
  }
  function gaId(v) {
    var m = str(v).toUpperCase().match(/\bG-[A-Z0-9]{4,}\b/);
    return m ? m[0] : "";
  }
  function analyticsTags(A, production) {
    A = A || {};
    var out = "";
    [["google-site-verification", A.googleSiteVerification], ["naver-site-verification", A.naverSiteVerification], ["msvalidate.01", A.bingSiteVerification]]
      .forEach(function (m) { var v = verifyCode(m[1]); if (v) out += '  <meta name="' + m[0] + '" content="' + esc(v) + '">\n'; });
    var ga = gaId(A.googleAnalyticsId);
    if (A.enabled === true && ga && production) {
      out += '  <script async src="https://www.googletagmanager.com/gtag/js?id=' + ga + '"></script>\n' +
        "  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','" + ga + "');</script>\n";
    }
    return out;
  }

  // 공개용: 완성된 HTML 문서 한 장
  function renderDocument(SITE, pageKey, opts) {
    opts = opts || {};
    var p = renderParts(SITE, pageKey, { mode: opts.mode || "static", service: opts.service, article: opts.article, images: opts.images, publishedOnly: opts.publishedOnly });
    var ctx = p.ctx, b = ctx.b, A = ctx.asset;
    var canonical = p.canonical;
    var headLinks = arr(opts.headLinks).map(function (l) {
      return '  <link rel="' + esc(l.rel) + '" href="' + esc(l.href) + '"' + (l.crossorigin ? " crossorigin" : "") + ">\n";
    }).join("");
    var art = p.kind === "column" ? visibleColumns(SITE).filter(function (c) { return c.slug === opts.article; })[0] : null;
    var shareSrc = art && art.image && !/\.svg$/i.test(art.image) ? art.image : b.shareImage;
    var share = shareSrc ? ctx.abs(shareSrc) : "";
    var shareV = share && opts.ogVersions && opts.ogVersions[shareSrc];
    if (shareV) share += (share.indexOf("?") < 0 ? "?" : "&") + "v=" + shareV;
    var ld = p.jsonld.map(function (o) {
      return '<script type="application/ld+json">' + JSON.stringify(o).replace(/</g, "\\u003c") + "</script>";
    }).join("\n  ");
    var hasColumns = visibleColumns(SITE, { publishedOnly: opts.publishedOnly }).length > 0;
    return "<!DOCTYPE html>\n" +
      '<html lang="ko">\n<head>\n' +
      '  <meta charset="UTF-8">\n' +
      '  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' +
      "  <title>" + esc(p.title) + "</title>\n" +
      '  <meta name="description" content="' + esc(p.description) + '">\n' +
      (opts.noindex ? '  <meta name="robots" content="noindex">\n' : '  <link rel="canonical" href="' + esc(canonical) + '">\n') +
      (hasColumns && !opts.noindex ? '  <link rel="alternate" type="application/rss+xml" title="' + esc(ctx.fill(b.name) + " 세무 칼럼") + '" href="' + esc(ctx.abs("rss.xml")) + '">\n' : "") +
      analyticsTags(SITE.analytics, opts.production) +
      '  <meta name="theme-color" content="' + esc(b.themeColor || "#022338") + '">\n' +
      '  <meta name="format-detection" content="telephone=no">\n' +
      '  <meta property="og:type" content="' + (p.kind === "column" ? "article" : "website") + '">\n' +
      '  <meta property="og:locale" content="ko_KR">\n' +
      '  <meta property="og:site_name" content="' + esc(ctx.fill(b.name)) + '">\n' +
      '  <meta property="og:title" content="' + esc(p.title) + '">\n' +
      '  <meta property="og:description" content="' + esc(p.description) + '">\n' +
      (opts.noindex ? "" : '  <meta property="og:url" content="' + esc(canonical) + '">\n') +
      (share ? '  <meta property="og:image" content="' + esc(share) + '">\n  <meta property="og:image:width" content="1200">\n  <meta property="og:image:height" content="630">\n  <meta name="twitter:card" content="summary_large_image">\n' : "") +
      (art && art.published ? '  <meta property="article:published_time" content="' + esc(art.published) + '">\n' : "") +
      (art && (art.updated || art.published) ? '  <meta property="article:modified_time" content="' + esc(art.updated || art.published) + '">\n' : "") +
      iconLinks(ctx, b.icons) +
      headLinks +
      '  <link rel="stylesheet" href="' + A("1-design.css") + '">\n' +
      '  <link rel="stylesheet" href="' + A("core/layout.css") + '">\n' +
      (ld && !opts.noindex ? "  " + ld + "\n" : "") +
      '  <script src="' + A("core/site.js") + '" defer></script>\n' +
      "</head>\n" +
      '<body class="page-' + esc(cleanPath(p.navKey) || "home") + (p.quickbar ? " has-quickbar" : "") + '">\n' +
      '  <a class="skip-link" href="#main">본문 바로가기</a>\n' +
      '  <header class="site-header" id="top">' + p.header + "</header>\n" +
      '  <main id="main">' + p.main + "</main>\n" +
      '  <footer class="site-footer" id="footer">' + p.footer + "</footer>\n" +
      (p.quickbar ? "  " + p.quickbar + "\n" : "") +
      "</body>\n</html>\n";
  }

  return {
    renderParts: renderParts,
    renderDocument: renderDocument,
    analytics: { verifyCode: verifyCode, gaId: gaId },
    formatHours: formatHours,
    fullAddress: fullAddress,
    lastmodFor: lastmodFor,
    visibleColumns: visibleColumns,
    visibleServices: visibleServices,
    pageOn: pageOn,
    feeNumber: feeNumber,
    cleanPath: cleanPath,
    esc: esc,
  };
});
