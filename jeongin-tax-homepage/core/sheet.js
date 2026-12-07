/* =========================================================
   구글 시트 → 홈페이지 연결

   ⚠ 이 파일은 건드리지 않아도 돼요.
   관리 시트에서 읽어 온 내용을 2-content.js 의 SITE 위에 덮어써요.
   공개용(build.js)과 미리보기(render.js)가 같이 써요.
   시트의 탭 이름과 첫 줄(제목 줄) 글자가 아래 이름과 같아야 해요. (google-sheet/Code.gs 와 같아요)
   ========================================================= */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SiteSheet = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var TABS = ["기본정보", "페이지 문구", "상담 시간", "세무사 약력", "업무", "칼럼", "FAQ", "세무 일정", "후기"];
  var DAY = { "월": "Mo", "화": "Tu", "수": "We", "목": "Th", "금": "Fr", "토": "Sa", "일": "Su" };
  var DAY_ORDER = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

  // ---------- 작은 도구 ----------
  function str(v) { return v == null ? "" : String(v).replace(/\r\n?/g, "\n").trim(); }
  function pad(n) { n = Number(n); return (n < 10 ? "0" : "") + n; }
  function checked(v) { return /^(TRUE|Y|YES|O|V|✓|✔|예|공개)$/i.test(str(v)); }
  function obj(parent, key) { if (!parent[key] || typeof parent[key] !== "object") parent[key] = {}; return parent[key]; }
  function at(r) { return r && r._row ? r._row + "행" : ""; }
  function rowsOf(data, tab) {
    var list = data[tab];
    if (!Array.isArray(list)) return null;
    return list.filter(function (r) {
      if (!r || typeof r !== "object") return false;
      return Object.keys(r).some(function (k) {
        if (k.charAt(0) === "_") return false;
        var v = str(r[k]);
        return v !== "" && v !== "TRUE" && v !== "FALSE";
      });
    });
  }
  // "09:00", "9시", "오후 6:00" → "09:00" / "18:00"
  function time(v) {
    v = str(v);
    if (!v) return "";
    var pm = /오후|pm/i.test(v), am = /오전|am/i.test(v);
    var m = v.match(/(\d{1,2})\s*(?::|시)\s*(\d{1,2})?/) || v.match(/^(\d{1,2})$/);
    if (!m) return null;
    var h = Number(m[1]), mi = m[2] ? Number(m[2]) : 0;
    if (pm && h < 12) h += 12;
    if (am && h === 12) h = 0;
    if (h > 24 || mi > 59) return null;
    return pad(h) + ":" + pad(mi);
  }
  // "2026-11-24", "2026. 11. 24", "2026/11/24", "2026년 11월 24일" → "2026-11-24"
  function date(v) {
    v = str(v);
    if (!v) return "";
    var m = v.match(/^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/);
    return m ? m[1] + "-" + pad(m[2]) + "-" + pad(m[3]) : null;
  }
  function image(v) {
    v = str(v);
    if (!v) return "";
    if (/^https?:\/\//i.test(v) || v.indexOf("/") >= 0) return v;
    return "images/" + v;
  }
  // 쉼표 또는 줄바꿈으로 나눈 목록
  function list(v) { return str(v).split(/\n|[,，、](?![^(]*\))/).map(function (t) { return t.replace(/^[-•·]\s*/, "").trim(); }).filter(Boolean); }
  // 줄마다 한 항목 (쉼표가 들어간 문장도 그대로). 앞에 붙인 "- " 나 "1. " 은 떼요 (3.3% 같은 숫자는 그대로)
  function lines(v) { return str(v).split("\n").map(function (t) { return t.replace(/^[-•·]\s+|^\d+[.)]\s+/, "").trim(); }).filter(Boolean); }
  // 본문: "## 소제목" 줄로 나눠요. 소제목 앞의 글은 소제목 없는 문단이 돼요.
  function body(text) {
    var out = [], cur = null;
    str(text).split("\n").forEach(function (line) {
      var h = line.match(/^\s*#{1,3}\s+(.+)$/);
      if (h) { cur = { heading: h[1].trim(), text: "" }; out.push(cur); return; }
      if (!cur) { cur = { heading: "", text: "" }; out.push(cur); }
      cur.text += (cur.text ? "\n" : "") + line;
    });
    return out.map(function (x) { x.text = x.text.replace(/\n{3,}/g, "\n\n").trim(); return x; }).filter(function (x) { return x.heading || x.text; });
  }
  // 관련 링크: 한 줄에 "보여줄 글자 | 주소"
  function related(text) {
    return str(text).split("\n").map(function (line) {
      line = line.trim();
      if (!line) return null;
      var i = line.lastIndexOf("|");
      if (i < 0) return { text: line, link: line };
      return { text: line.slice(0, i).trim(), link: line.slice(i + 1).trim() };
    }).filter(function (r) { return r && r.text && r.link; });
  }
  // 근거 자료: 한 줄에 "법령·자료 이름 | 링크" (링크는 없어도 돼요)
  function sources(text) {
    return str(text).split("\n").map(function (line) {
      line = line.trim();
      if (!line) return null;
      var i = line.lastIndexOf("|");
      return i < 0 ? { text: line, link: "" } : { text: line.slice(0, i).trim(), link: line.slice(i + 1).trim() };
    }).filter(function (r) { return r && r.text; });
  }
  // 사진 여러 장: 한 줄에 "파일 이름 | 사진 설명"
  function photos(text) {
    return lines(text).map(function (line) {
      var i = line.indexOf("|");
      var file = (i < 0 ? line : line.slice(0, i)).trim(), alt = i < 0 ? "" : line.slice(i + 1).trim();
      return file ? { src: image(file), alt: alt } : null;
    }).filter(Boolean);
  }
  function slugOf(v) { return str(v).toLowerCase().replace(/\.html$/, "").replace(/^(service|column)-/, ""); }

  // ---------- 시트 내용을 SITE 에 덮어쓰기 ----------
  function apply(SITE, data, warn) {
    warn = warn || function () {};
    if (!data || typeof data !== "object") throw new Error("시트에서 받은 내용의 형식이 올바르지 않아요.");
    var st = { tabs: [] };
    var tab = function (name) { var r = rowsOf(data, name); if (r) st.tabs.push(name); return r; };
    var visible = function (r) { return !checked(r["숨기기"]); };
    var brand = obj(SITE, "brand"), owner = obj(SITE, "owner"), business = obj(SITE, "business"), contact = obj(SITE, "contact");
    var address = obj(business, "address"), loc = obj(SITE, "location"), pages = obj(SITE, "pages"), hero = obj(SITE, "hero");

    // 기본정보
    var info = tab("기본정보");
    if (info) {
      var pageDate = function (key, label, v) {
        var d = date(v);
        if (d === null) { warn("기본정보의 '" + label + "'은 2026-12-03 처럼 적어 주세요. (지금: " + v + ")"); return; }
        if (d) obj(pages, key).updated = d;
      };
      var setInfo = function (label, v) {
        loc.info = Array.isArray(loc.info) ? loc.info : [];
        var row = loc.info.filter(function (r) { return r && r.label === label; })[0];
        if (row) row.value = v; else if (v) loc.info.push({ label: label, value: v });
      };
      var map = {
        "사무소 이름": function (v) { if (v) brand.name = v; else warn("기본정보의 '사무소 이름'이 비어 있어서 2-content.js 의 이름을 썼어요."); },
        "슬로건": function (v) { brand.tagline = v; },
        "탭 제목 지역·업종": function (v) { brand.slogan = v; },
        "한 줄 설명": function (v) { brand.description = v; },
        "대표 세무사 이름": function (v) { if (v) owner.name = v; else warn("기본정보의 '대표 세무사 이름'이 비어 있어요. 광고 규정상 세무사 이름이 꼭 나와야 해요."); },
        "대표 세무사 직함": function (v) { owner.title = v || "대표 세무사"; },
        "첫 화면 사진": function (v) { hero.image = image(v); },
        "첫 화면 사진 설명": function (v) { hero.imageAlt = v; },
        "페이지 배너 사진": function (v) { brand.banner = image(v); },
        "사무실 사진": function (v) { business.photos = photos(v); },
        "세무사 사진": function (v) { owner.photo = image(v); },
        "세무사 사진 설명": function (v) { owner.photoAlt = v; },
        "세무사 등록번호": function (v) { owner.registration = v; },
        "세무사 소개 요약": function (v) { owner.summary = v; },
        "인사말": function (v) { owner.greeting = v; },
        "인사말 서명": function (v) { owner.sign = v; },
        "전문 분야": function (v) { owner.specialties = list(v); },
        "소속 단체": function (v) { owner.memberOf = list(v); },
        "세무사 공식 프로필 링크": function (v) { owner.sameAs = lines(v).filter(function (u) { return /^https:\/\//.test(u); }); },
        "사업자등록번호": function (v) { business.businessNumber = v; },
        "개업 연도": function (v) { business.foundingDate = v; },
        "시/도": function (v) { address.region = v; },
        "구/군": function (v) { address.locality = v; },
        "나머지 주소": function (v) { address.street = v; },
        "우편번호": function (v) { address.postalCode = v; },
        "찾아오는 길": function (v) { loc.addressDetail = v; },
        "주차": function (v) { setInfo("주차", v); },
        "상담 지역": function (v) { business.areaServed = list(v); },
        "상담 시간 안내": function (v) { business.hoursNote = v; },
        "휴무 안내": function (v) { business.holidayNote = v; },
        "전화": function (v) { contact.phone = v; },
        "이메일": function (v) { contact.email = v; },
        "카카오톡 채널": function (v) { contact.kakaoChannel = v; },
        "네이버 블로그": function (v) { contact.naverBlog = v; },
        "네이버 지도 링크": function (v) { contact.naverMapLink = v; },
        "카카오맵 링크": function (v) { contact.kakaoMapLink = v; },
        "구글 지도 링크": function (v) { contact.googleMapLink = v; },
        "사무소 공식 프로필 링크": function (v) { business.sameAs = lines(v).filter(function (u) { return /^https:\/\//.test(u); }); },
        "칼럼 분류": function (v) { obj(SITE, "columns").categories = list(v); },
        "홈 최종 수정일": function (v) { pageDate("index.html", "홈 최종 수정일", v); },
        "세무사 소개 최종 수정일": function (v) { pageDate("about.html", "세무사 소개 최종 수정일", v); },
        "업무 안내 최종 수정일": function (v) { pageDate("services.html", "업무 안내 최종 수정일", v); },
        "후기 최종 수정일": function (v) { pageDate("reviews.html", "후기 최종 수정일", v); },
        "상담 신청 최종 수정일": function (v) { pageDate("contact.html", "상담 신청 최종 수정일", v); },
      };
      info.forEach(function (r) {
        var k = str(r["항목"]);
        if (map[k]) map[k](str(r["값"]));
      });
    }

    // 페이지 문구: 값이 있으면 덮어쓰고, 숨기기에 체크하면 그 섹션을 숨겨요
    var copy = tab("페이지 문구");
    if (copy) {
      var P = {
        "첫 화면 작은 제목": ["hero", "eyebrow"], "첫 화면 제목": ["hero", "title"], "첫 화면 소개": ["hero", "description"],
        "차별점 제목": ["strengths", "title"], "차별점 소개": ["strengths", "subtitle"],
        "수수료 표 제목": ["servicesTable", "title"], "수수료 표 소개": ["servicesTable", "subtitle"],
        "이런 분께 제목": ["audience", "title"],
        "업무 안내 제목": ["servicesPreview", "title"], "업무 안내 소개": ["servicesPreview", "subtitle"],
        "진행 순서 제목": ["process", "title"], "진행 순서 소개": ["process", "subtitle"],
        "대표 세무사 제목": ["ownerPreview", "title"],
        "세무 일정 제목": ["schedule", "title"], "세무 일정 소개": ["schedule", "subtitle"], "세무 일정 안내": ["schedule", "note"],
        "칼럼 제목": ["columnsPreview", "title"], "칼럼 소개": ["columnsPreview", "subtitle"],
        "후기 제목": ["reviewsPreview", "title"],
        "질문 제목": ["faqPreview", "title"], "질문 소개": ["faqPreview", "subtitle"],
        "오시는 길 제목": ["location", "title"],
        "상담 띠 제목": ["cta", "title"], "상담 띠 설명": ["cta", "text"],
        "상담 신청서 안내": ["contactForm", "subtitle"], "상담 신청 완료 문구": ["contactForm", "successText"],
        "세무사 소개 페이지 소개": ["pages", "about.html", "subtitle"], "업무 안내 페이지 소개": ["pages", "services.html", "subtitle"],
        "칼럼 페이지 소개": ["pages", "column.html", "subtitle"], "후기 페이지 소개": ["pages", "reviews.html", "subtitle"],
        "상담 신청 페이지 소개": ["pages", "contact.html", "subtitle"],
      };
      // 차별점 1~4: 값은 "제목 | 설명"
      var diff = copy.filter(function (r) { return /^차별점 \d+$/.test(str(r["항목"])); });
      if (diff.length) {
        obj(SITE, "strengths").items = diff.filter(function (r) { return !checked(r["숨기기"]) && str(r["값"]); }).map(function (r) {
          var v = str(r["값"]), i = v.indexOf("|");
          return { title: (i < 0 ? v : v.slice(0, i)).trim(), text: i < 0 ? "" : v.slice(i + 1).trim() };
        }).filter(function (x) { return x.title; });
      }
      copy.forEach(function (r) {
        var k = str(r["항목"]), v = str(r["값"]), p = P[k];
        if (!p) return;
        if (p[0] === "pages") { if (v) obj(obj(SITE, "pages"), p[1])[p[2]] = v; return; }
        var target = obj(SITE, p[0]);
        if (checked(r["숨기기"])) { target.show = false; return; }
        if (v) target[p[1]] = p[2] === "list" ? list(v) : v;
      });
    }

    // 상담 시간
    var hrs = tab("상담 시간");
    if (hrs) {
      var byTime = {}, out = [];
      hrs.forEach(function (r) {
        var d = DAY[str(r["요일"]).charAt(0)];
        if (!d) { if (str(r["요일"])) warn("상담 시간 " + at(r) + ": 요일은 월, 화, 수 처럼 적어 주세요."); return; }
        var o = time(r["시작"]), c = time(r["끝"]);
        if (o === null || c === null) { warn("상담 시간 '" + str(r["요일"]) + "': 시간은 09:00 처럼 적어 주세요."); return; }
        if (!o || !c) return; // 휴무
        var key = o + "-" + c;
        if (!byTime[key]) { byTime[key] = { days: [], opens: o, closes: c }; out.push(byTime[key]); }
        byTime[key].days.push(d);
      });
      out.forEach(function (h) { h.days.sort(function (a, b) { return DAY_ORDER.indexOf(a) - DAY_ORDER.indexOf(b); }); });
      business.hours = out;
    }

    // 세무사 약력
    var car = tab("세무사 약력");
    if (car) {
      owner.career = car.filter(visible).map(function (r) {
        return { type: str(r["구분"]) || "경력", text: str(r["내용"]), period: str(r["기간"]), school: str(r["학교 이름"]), home: checked(r["홈에 보이기"]) };
      }).filter(function (x) { return x.text; });
    }

    // 업무
    var sv = tab("업무");
    if (sv) {
      var S = obj(SITE, "services");
      S.items = sv.filter(visible).map(function (r) {
        var slug = slugOf(r["주소"]), name = str(r["업무 이름"]);
        if (!name) { warn("업무 " + at(r) + ": '업무 이름'이 비어 있어서 뺐어요."); return null; }
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) { warn("업무 '" + name + "': 주소는 영어 소문자, 숫자, - 만 써요. (예: bookkeeping) 이 업무는 뺐어요."); return null; }
        var up = date(r["최종 수정일"]);
        if (up === null) warn("업무 '" + name + "': 최종 수정일은 2026-12-03 처럼 적어 주세요.");
        return {
          slug: slug, name: name, icon: str(r["아이콘"]) || "document",
          summary: str(r["한 줄 설명"]), answer: str(r["한눈에 보기"]), description: str(r["검색 설명"]),
          for: lines(r["이런 분께"]), scope: lines(r["맡아서 하는 일"]), steps: lines(r["진행 순서"]), documents: lines(r["준비 서류"]),
          fee: str(r["수수료"]), feeNote: str(r["수수료 안내"]),
          image: image(r["사진"]), imageAlt: str(r["사진 설명"]),
          home: r["홈에 보이기"] === undefined ? true : checked(r["홈에 보이기"]),
          updated: up || "",
        };
      }).filter(Boolean);
    }

    // 칼럼
    var cl = tab("칼럼");
    if (cl) {
      var CO = obj(SITE, "columns");
      CO.items = cl.filter(visible).map(function (r) {
        var slug = slugOf(r["주소"]), title = str(r["제목"]);
        if (!title) { warn("칼럼 " + at(r) + ": '제목'이 비어 있어서 뺐어요."); return null; }
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) { warn("칼럼 '" + title + "': 주소는 영어 소문자, 숫자, - 만 써요. 이 글은 뺐어요."); return null; }
        var pub = date(r["최초 게시일"]), up = date(r["최종 수정일"]);
        if (pub === null || up === null) warn("칼럼 '" + title + "': 날짜는 2026-12-03 처럼 적어 주세요.");
        return {
          slug: slug, title: title, category: str(r["분류"]), service: slugOf(r["관련 업무"]),
          summary: str(r["짧은 답"]), body: body(r["본문"]), related: related(r["관련 링크"]), sources: sources(r["근거 자료"]), basis: str(r["기준"]),
          image: image(r["사진"]), imageAlt: str(r["사진 설명"]),
          published: pub || up || "", updated: up || pub || "",
          reviewed: checked(r["세무사 검수"]),
        };
      }).filter(Boolean);
    }

    // FAQ
    var fq = tab("FAQ");
    if (fq) {
      obj(SITE, "faq").items = fq.filter(visible).map(function (r) {
        return { q: str(r["질문"]), a: str(r["답"]), service: slugOf(r["관련 업무"]) };
      }).filter(function (x) { return x.q && x.a; });
    }

    // 세무 일정
    var sc = tab("세무 일정");
    if (sc) {
      obj(SITE, "schedule").items = sc.filter(visible).map(function (r) {
        return { date: str(r["날짜"]), title: str(r["일정"]), who: str(r["대상"]) };
      }).filter(function (x) { return x.title; });
    }

    // 후기
    var rv = tab("후기");
    if (rv) {
      obj(SITE, "reviews").items = rv.map(function (r, i) {
        var hasPub = r.hasOwnProperty("공개 여부") && str(r["공개 여부"]) !== "";
        var pub = hasPub ? /^(공개|TRUE|예)$/i.test(str(r["공개 여부"])) : !checked(r["숨기기"]);
        var link = str(r["원문 링크"]);
        return {
          id: str(r["후기 ID"]) || "review-" + ("00" + (i + 1)).slice(-3),
          show: pub,
          featured: checked(r["홈 대표 후기 여부"]),
          category: str(r["분류"]),
          title: str(r["요약 제목"]),
          text: str(r["후기 원문"]),
          reviewer: str(r["작성자"]),
          source: str(r["출처"]),
          sourceUrl: /^https:\/\//.test(link) ? link : "",
          date: str(r["작성일"]),
          excerpt: checked(r["발췌 여부"]),
          permissionConfirmed: checked(r["게시 권한 확인 여부"]),
        };
      });
    }

    st.services = SITE.services && Array.isArray(SITE.services.items) ? SITE.services.items.length : 0;
    st.columns = SITE.columns && Array.isArray(SITE.columns.items) ? SITE.columns.items.length : 0;
    st.faq = SITE.faq && Array.isArray(SITE.faq.items) ? SITE.faq.items.length : 0;
    st.reviews = SITE.reviews && Array.isArray(SITE.reviews.items) ? SITE.reviews.items.filter(function (x) { return x.show !== false && x.permissionConfirmed !== false && x.text; }).length : 0;
    return st;
  }

  function summary(st) {
    return "업무 " + st.services + "개, 칼럼 " + st.columns + "편, FAQ " + st.faq + "개, 후기 " + st.reviews + "개" +
      (st.tabs.length < TABS.length ? " (시트에 없는 탭: " + TABS.filter(function (t) { return st.tabs.indexOf(t) < 0; }).join(", ") + " → 2-content.js 내용을 썼어요)" : "");
  }

  return { apply: apply, summary: summary, TABS: TABS };
});
