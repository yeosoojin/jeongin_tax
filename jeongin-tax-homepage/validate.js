#!/usr/bin/env node
/* =========================================================
   공개 전 자동 검사 (build.js 다음에 실행돼요)

   사용법 (이 폴더에서):
     node validate.js                개발 모드: 예시 데이터·광고 표현은 '확인 필요'로만 알려줘요
     node validate.js --production   공개 모드: 예시 데이터·광고 금지 표현도 오류로 보고 멈춰요
   Vercel 에서는 자동으로 정해져요.
     · Production(실제 주소) 배포 → 공개 모드
     · Preview(미리보기) 배포     → 미리보기 모드
   오류가 하나라도 있으면 실패로 끝나요. Vercel 에서는 배포가 멈추고 이전 홈페이지가 그대로 유지돼요.

   검사하는 것
     검색: title·description, canonical·og:url, 공유 이미지, noindex, h1, 본문 글자, 깨진 내부 링크, 사진 alt
     구조화 데이터: JSON 문법, @id 연결, 사무소·세무사·업무·칼럼·FAQ·이동 경로가 화면 글과 같은지
     파일: sitemap.xml, rss.xml, robots.txt(검색·AI 수집기 허용), favicon(구글 검색 아이콘), vercel.json
     세무사 광고 규정: 사무소명·세무사 이름 표시, '무료·최저·최고의·유일·1위·보장' 같은 표현
     예시 데이터: ○○, 000, '예시', example.com, '사진 자리' 예시 그림(images/sample-…)

   ⚠ 이 파일은 건드리지 않아도 돼요.
   ========================================================= */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const engine = require("./core/engine.js");

const ROOT = __dirname;
const OUT = path.join(ROOT, "dist");
const args = process.argv.slice(2);
const env = process.env;

// 시연 모드(SITE_MODE=demo): 예시 내용이 있어도 통과시키고, 대신 검색 차단이 제대로 걸렸는지 확인해요 (build.js 설명 참고)
const DEMO = env.SITE_MODE === "demo";
const MODE = DEMO ? "preview" : args.includes("--production") || env.SITE_MODE === "production" || env.VERCEL_ENV === "production" || (env.VERCEL === "1" && !env.VERCEL_ENV)
  ? "production" : env.VERCEL_ENV === "preview" ? "preview" : "development";
const PROD = MODE === "production";
const ALLOW_EXAMPLE = !PROD || env.ALLOW_EXAMPLE_DATA === "1" || args.includes("--allow-example");

const errors = [], warns = [], passed = {};
const err = (m) => errors.push(m);
const warn = (m) => warns.push(m);
const pass = (group) => { passed[group] = (passed[group] || 0) + 1; };
const exampleIssue = (m) => (ALLOW_EXAMPLE ? warn : err)("[예시 데이터] " + m);
const adIssue = (m) => (PROD ? err : warn)("[광고 규정] " + m);

// ---------- 준비 ----------
function loadSite() {
  const code = fs.readFileSync(path.join(ROOT, "2-content.js"), "utf8");
  const box = {};
  vm.createContext(box);
  vm.runInContext(code + "\n;globalThis.__SITE__ = SITE;", box, { filename: "2-content.js" });
  return box.__SITE__;
}
function decode(s) {
  return String(s).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
}
function attrs(tag) {
  const out = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  const inner = tag.replace(/^<\s*[a-zA-Z0-9-]+/, "").replace(/\/?>$/, "");
  let m;
  while ((m = re.exec(inner))) out[m[1].toLowerCase()] = decode(m[3] ?? m[4] ?? m[5] ?? "");
  return out;
}
function tags(html, name) { return (html.match(new RegExp("<" + name + "\\b[^>]*>", "gi")) || []).map(attrs); }
function textOf(html) {
  return decode(html.replace(/<script\b[\s\S]*?<\/script>/gi, " ").replace(/<style\b[\s\S]*?<\/style>/gi, " ").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " "))
    .replace(/[ \t\r\f\v]+/g, " ");
}
const norm = (s) => String(s || "").replace(/\s+/g, " ").trim();
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ""));
const digits = (s) => String(s || "").replace(/\D/g, "");

function parsePage(file) {
  const html = fs.readFileSync(path.join(OUT, file), "utf8");
  const head = (html.match(/<head>([\s\S]*?)<\/head>/i) || [])[1] || "";
  const main = (html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) || [])[1] || "";
  const metas = tags(head, "meta"), links = tags(head, "link");
  const ld = [];
  const ldRe = /<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = ldRe.exec(html))) ld.push(m[1]);
  const ids = new Set();
  const idRe = /\sid="([^"]+)"/g;
  while ((m = idRe.exec(html))) ids.add(m[1]);
  const crumbNav = (html.match(/<nav class="breadcrumb"[\s\S]*?<\/nav>/i) || [])[0] || "";
  return {
    file, html, head, main,
    title: norm(textOf((head.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || "")),
    titles: (head.match(/<title>/gi) || []).length,
    description: (metas.find((t) => t.name === "description") || {}).content,
    canonicals: links.filter((l) => (l.rel || "").toLowerCase() === "canonical").map((l) => l.href),
    icons: links.filter((l) => /(^|\s)(icon|apple-touch-icon)(\s|$)/i.test(l.rel || "")),
    ogUrl: (metas.find((t) => t.property === "og:url") || {}).content,
    ogImage: (metas.find((t) => t.property === "og:image") || {}).content,
    robots: metas.filter((t) => /^(robots|googlebot|bingbot|yeti)$/i.test(t.name || "")).map((t) => t.content || ""),
    stylesheets: links.filter((l) => (l.rel || "").toLowerCase() === "stylesheet").map((l) => l.href),
    ld, ids,
    h1: (html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi) || []).map((h) => norm(textOf(h))),
    anchors: tags(html, "a").map((a) => a.href).filter((h) => h != null),
    images: tags(html, "img"),
    text: norm(textOf(main)),
    fullText: norm(textOf(html.replace(/<head>[\s\S]*?<\/head>/i, ""))),
    footerText: norm(textOf((html.match(/<footer class="site-footer"[\s\S]*?<\/footer>/i) || [""])[0])),
    crumbText: norm(textOf(crumbNav)),
  };
}

// robots.txt 해석 (그룹 + 가장 긴 규칙 우선)
function robotsAllows(txt, ua, urlPath) {
  const groups = [];
  let cur = null, lastWasAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) continue;
    const i = line.indexOf(":");
    if (i < 0) continue;
    const key = line.slice(0, i).trim().toLowerCase(), val = line.slice(i + 1).trim();
    if (key === "user-agent") {
      if (!lastWasAgent || !cur) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(val.toLowerCase());
      lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (cur && (key === "allow" || key === "disallow")) cur.rules.push({ allow: key === "allow", path: val });
    }
  }
  const name = ua.toLowerCase();
  let group = groups.filter((g) => g.agents.some((a) => (a !== "*" && name.startsWith(a)) || name === a));
  if (!group.length) group = groups.filter((g) => g.agents.includes("*"));
  const rules = [].concat(...group.map((g) => g.rules)).filter((r) => r.path !== "");
  let best = null;
  for (const r of rules) {
    const re = new RegExp("^" + r.path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
    if (re.test(urlPath) && (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow))) best = r;
  }
  return best ? best.allow : true;
}

// ---------- 검사 ----------
if (!fs.existsSync(OUT)) { console.error("\n❌ dist 폴더가 없어요. 먼저 node build.js 를 실행해 주세요.\n"); process.exit(1); }
const SITE = loadSite();
if (DEMO && /example\.com/.test(String(SITE.siteUrl || "")) && (env.SITE_URL || env.VERCEL_PROJECT_PRODUCTION_URL)) {
  SITE.siteUrl = env.SITE_URL || "https://" + env.VERCEL_PROJECT_PRODUCTION_URL;
}
const base = String(SITE.siteUrl || "").replace(/\/+$/, "");
const host = (() => { try { return new URL(base).host; } catch (e) { return ""; } })();
const today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10); // 한국 날짜

// 1. 사이트 주소
if (!/^https:\/\/[^/]+$/.test(base)) err("siteUrl 은 https:// 로 시작하고 끝에 / 가 없는 주소여야 해요. (지금: " + SITE.siteUrl + ")");
else if (/example\.com/.test(base)) exampleIssue("siteUrl 이 아직 example.com 이에요. 실제 주소로 바꿔 주세요.");
else pass("사이트 주소");

// 2. 페이지 모으기 (404 는 따로)
const files = fs.readdirSync(OUT).filter((f) => /\.html$/.test(f) && f !== "404.html").sort();
const pages = files.map(parsePage);
const expected = (f) => base + "/" + engine.cleanPath(f);
const fileFor = (p) => { const c = p.replace(/^\/+/, ""); return c === "" ? "index.html" : /\.[a-z0-9]+$/i.test(c) ? c : c + ".html"; };
let vercel = {};
try { vercel = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8")); } catch (e) { err("vercel.json 을 읽지 못했어요: " + e.message); }
const redirectSources = new Set((vercel.redirects || []).filter((r) => !r.has).map((r) => r.source));
const titles = new Map(), canons = new Map();
const brandName = String((SITE.brand && SITE.brand.name) || "");

for (const p of pages) {
  const where = p.file + ": ";
  const want = expected(p.file);
  const before = errors.length;
  if (p.titles !== 1 || !p.title) err(where + "<title> 이 하나여야 해요.");
  else if (p.title.length > 60) warn(where + "제목이 " + p.title.length + "자예요. 검색 결과에서 잘릴 수 있어요: " + p.title);
  if (!p.description) err(where + "검색 설명(meta description)이 비어 있어요.");
  else if (p.description.length < 40) warn(where + "검색 설명이 짧아요(" + p.description.length + "자). 지역·업무·특징을 넣어 80~150자로 써 주세요.");
  titles.set(p.title, (titles.get(p.title) || []).concat(p.file));
  if (p.canonicals.length !== 1) err(where + "canonical 이 " + p.canonicals.length + "개예요. 하나여야 해요.");
  else if (p.canonicals[0] !== want) err(where + "canonical 이 " + p.canonicals[0] + " 이에요. " + want + " 이어야 해요.");
  canons.set(p.canonicals[0], (canons.get(p.canonicals[0]) || []).concat(p.file));
  if (p.ogUrl !== want) err(where + "og:url 이 canonical 과 달라요. (" + p.ogUrl + ")");
  if (!p.ogImage) warn(where + "공유 미리보기 이미지(og:image)가 없어요.");
  else if (!p.ogImage.startsWith(base + "/")) err(where + "og:image 가 siteUrl 로 시작하지 않아요: " + p.ogImage);
  else if (!fs.existsSync(path.join(OUT, p.ogImage.slice(base.length + 1).split("?")[0]))) err(where + "og:image 파일이 없어요: " + p.ogImage);
  const blocked = p.robots.filter((c) => /noindex|nosnippet|none/i.test(c));
  if (DEMO) { if (!blocked.length) err(where + "시연 모드인데 검색 차단(noindex)이 없어요."); }
  else if (blocked.length) err(where + "검색 차단 표시가 있어요: <meta name=robots content=\"" + blocked.join(", ") + "\">");
  if (p.h1.length !== 1) err(where + "<h1> 제목이 " + p.h1.length + "개예요. 하나여야 해요.");
  if (p.text.length < 150) err(where + "자바스크립트 없이 읽을 수 있는 본문이 거의 없어요. (" + p.text.length + "자)");
  if (/\?(s|a)=/.test(p.anchors.join(" "))) err(where + "미리보기용 주소(?s=, ?a=)가 공개용 페이지에 들어 있어요.");

  // 내부 링크와 파일
  for (const href of p.anchors) {
    if (!href || /^(mailto:|tel:|https?:\/\/(?!$))/i.test(href) && !href.startsWith(base)) continue;
    let u;
    try { u = new URL(href, want); } catch (e) { err(where + "잘못된 링크: " + href); continue; }
    if (u.host !== host) continue;
    if (redirectSources.has(u.pathname)) { err(where + "리디렉션되는 옛 주소로 연결돼요: " + href); continue; }
    if (/\.html$/i.test(u.pathname)) { err(where + ".html 이 붙은 주소로 연결돼요: " + href); continue; }
    const f = fileFor(decodeURIComponent(u.pathname));
    if (!fs.existsSync(path.join(OUT, f))) { err(where + "깨진 내부 링크: " + href); continue; }
    if (u.hash && /\.html$/.test(f)) {
      const target = f === p.file ? p : pages.find((x) => x.file === f);
      if (target && !target.ids.has(decodeURIComponent(u.hash.slice(1)))) err(where + "링크의 #위치가 없어요: " + href);
    }
  }
  for (const css of p.stylesheets) if (!/^https?:/i.test(css) && !fs.existsSync(path.join(OUT, css.replace(/^\//, "")))) err(where + "CSS 파일이 없어요: " + css);
  for (const im of p.images) {
    if (im.alt == null) err(where + "사진에 alt(대체 글)가 없어요: " + im.src);
    const src = String(im.src || "");
    if (src && !/^(https?:|data:)/i.test(src) && !fs.existsSync(path.join(OUT, src.replace(/^\//, "").split("?")[0]))) err(where + "사진 파일이 없어요: " + src);
    if (!im.width || !im.height) warn(where + "사진에 width·height 가 없어요(화면이 흔들릴 수 있어요): " + src);
  }
  if (errors.length === before) pass("페이지 기본 검색 설정");
}
for (const [t, f] of titles) if (f.length > 1) err("같은 <title> 을 쓰는 페이지가 있어요: " + f.join(", ") + " → \"" + t + "\"");
for (const [c, f] of canons) if (f.length > 1) err("중복 주소: " + f.join(", ") + " 가 모두 " + c + " 를 대표 주소로 써요.");

// 3. 구조화 데이터 (JSON-LD)
const bizId = base + "/#business", siteId = base + "/#website", ownerId = base + "/about#owner";
const typeOf = (n) => [].concat(n && n["@type"] || []);
for (const p of pages) {
  const where = p.file + " 구조화 데이터: ";
  const want = expected(p.file);
  const before = errors.length;
  if (!p.ld.length) { err(where + "없어요."); continue; }
  let nodes = [];
  for (const raw of p.ld) {
    let data;
    try { data = JSON.parse(raw); } catch (e) { err(where + "JSON 문법 오류 — " + e.message); continue; }
    if (!/schema\.org/.test(JSON.stringify(data["@context"] || ""))) err(where + "@context 가 https://schema.org 가 아니에요.");
    nodes = nodes.concat(data["@graph"] || [data]);
  }
  const all = JSON.stringify(nodes);
  if (/AggregateRating|aggregateRating/.test(all)) err(where + "자기 사무소 별점(AggregateRating)이 들어 있어요. 빼야 해요.");
  if (/"@type":"Review"|"review":/.test(all)) err(where + "자기 사무소 후기(Review) 마크업이 들어 있어요. 빼야 해요.");
  const defined = new Set(nodes.map((n) => n["@id"]).filter(Boolean));
  const refs = new Set();
  nodes.forEach((n) => Object.keys(n).forEach((k) => k !== "@id" && (function walk(v) {
    if (Array.isArray(v)) return v.forEach(walk);
    if (v && typeof v === "object") { if (v["@id"] && Object.keys(v).length === 1) refs.add(v["@id"]); Object.keys(v).forEach((kk) => walk(v[kk])); }
  })(n[k])));
  const external = (r) => /\/service-[a-z0-9-]+#service$/.test(r); // 칼럼 → 관련 업무 페이지의 Service
  for (const r of refs) if (!defined.has(r) && !external(r)) err(where + "@id " + r + " 를 가리키는데 같은 페이지에 그 정보가 없어요.");
  for (const r of refs) if (external(r) && !fs.existsSync(path.join(OUT, fileFor(new URL(r).pathname)))) err(where + "관련 업무 페이지가 없어요: " + r);
  JSON.stringify(nodes).replace(/https?:\/\/[^"\s]+/g, (u) => { try { if (new URL(u).host === host && !u.startsWith(base)) err(where + "siteUrl 과 다른 형식의 주소: " + u); } catch (e) { /* skip */ } return u; });

  const website = nodes.find((n) => n["@id"] === siteId);
  if (!website || !typeOf(website).includes("WebSite")) err(where + "WebSite(" + siteId + ")가 없어요.");
  else if (website.url !== base + "/") err(where + "WebSite url 이 " + base + "/ 가 아니에요.");
  const biz = nodes.find((n) => n["@id"] === bizId);
  if (!biz) err(where + "사무소 정보(" + bizId + ")가 없어요.");
  else if (!typeOf(biz).includes((SITE.business && SITE.business.type) || "AccountingService")) err(where + "사무소 @type 이 " + typeOf(biz).join(",") + " 예요.");
  const webpage = nodes.find((n) => n["@id"] === want + "#webpage");
  if (!webpage) err(where + "WebPage(" + want + "#webpage)가 없어요.");
  else {
    if (webpage.url !== want) err(where + "WebPage url 이 canonical 과 달라요.");
    if (webpage.dateModified && !isDate(webpage.dateModified)) err(where + "WebPage dateModified 형식이 이상해요: " + webpage.dateModified);
  }

  // 사무소 정보가 화면 글과 같은지 (홈·세무사 소개·상담 신청)
  if (biz && biz.address) {
    for (const k of ["name", "address", "url", "telephone", "openingHoursSpecification"]) if (!biz[k]) err(where + "사무소 정보에 " + k + " 가 없어요.");
    if (biz.name && !p.fullText.includes(biz.name)) err(where + "사무소 이름이 화면에 없어요: " + biz.name);
    const street = biz.address.streetAddress;
    if (street && !p.fullText.includes(street)) err(where + "주소가 화면 글과 달라요: " + street);
    const local = digits(String(biz.telephone || "").replace(/^\+82-?/, "0"));
    if (local && !digits(p.fullText).includes(local)) err(where + "전화번호 " + biz.telephone + " 가 화면에 없어요.");
    for (const h of [].concat(biz.openingHoursSpecification || [])) if (!p.fullText.includes(h.opens) || !p.fullText.includes(h.closes)) err(where + "상담 시간 " + h.opens + "–" + h.closes + " 이 화면 글과 달라요.");
    for (const u of [].concat(biz.sameAs || [])) if (!/^https:\/\//.test(u)) err(where + "sameAs 는 https 주소여야 해요: " + u);
  }
  // 세무사
  const owner = nodes.find((n) => n["@id"] === ownerId);
  if (owner) {
    if (!typeOf(owner).includes("Person")) err(where + "세무사 정보의 @type 이 Person 이 아니에요.");
    if (owner.name && !p.fullText.includes(owner.name)) err(where + "세무사 이름이 화면에 없어요: " + owner.name);
  }
  if (p.file === "about.html" && (!owner || !owner.hasCredential)) err(where + "세무사 소개 페이지에 세무사 정보(Person, 자격)가 없어요.");
  // 업무
  for (const s of nodes.filter((n) => typeOf(n).includes("Service"))) {
    if (!s.provider || s.provider["@id"] !== bizId) err(where + "Service 가 사무소 @id 를 가리키지 않아요.");
    if (s.name && norm(s.name) !== (p.h1[0] || "")) err(where + "Service 이름이 화면 h1 과 달라요: " + s.name);
    const min = s.offers && s.offers.priceSpecification && s.offers.priceSpecification.minPrice;
    if (min && !p.text.includes(min.toLocaleString("en-US"))) err(where + "수수료 " + min.toLocaleString("en-US") + " 이 화면에 없어요.");
  }
  // FAQ
  for (const fq of nodes.filter((n) => typeOf(n).includes("FAQPage"))) {
    const qs = fq.mainEntity || [];
    if (!qs.length) err(where + "FAQPage 에 질문이 없어요.");
    for (const q of qs) {
      if (!p.text.includes(norm(q.name))) err(where + "FAQ 질문이 화면에 없어요: " + q.name);
      if (!q.acceptedAnswer || !p.text.includes(norm(q.acceptedAnswer.text))) err(where + "FAQ 답이 화면과 달라요: " + q.name);
    }
  }
  // 칼럼
  for (const a of nodes.filter((n) => typeOf(n).includes("BlogPosting"))) {
    if (norm(a.headline) !== (p.h1[0] || "")) err(where + "칼럼 제목이 화면 h1 과 달라요.");
    if (!isDate(a.datePublished) || !isDate(a.dateModified)) err(where + "datePublished·dateModified 는 2026-12-03 형식이어야 해요.");
    else {
      if (a.datePublished > a.dateModified) err(where + "최초 게시일이 최종 수정일보다 늦어요.");
      if (a.dateModified > today) err(where + "최종 수정일이 미래 날짜예요: " + a.dateModified);
      if (!p.text.includes("최초 게시일 " + a.datePublished) || !p.text.includes("최종 수정일 " + a.dateModified)) err(where + "게시일·수정일이 화면 글과 달라요.");
    }
    if (!a.author || a.author["@id"] !== ownerId) err(where + "칼럼의 작성자(author)가 세무사(" + ownerId + ")를 가리키지 않아요.");
    if (!a.publisher || a.publisher["@id"] !== bizId) err(where + "칼럼의 publisher 가 사무소를 가리키지 않아요.");
    // 근거 자료 (출처): 있으면 화면에도 보여야 하고, 없으면 알려 줘요
    const cites = [].concat(a.citation || []);
    if (!cites.length) warn(where + "근거 자료(법령 조문·국세청 안내)가 없어요. 출처가 있으면 AI·검색엔진이 더 믿어요. (2-content.js sources 또는 시트 칼럼 '근거 자료')");
    for (const c of cites) {
      if (!c.name || !p.text.includes(norm(c.name))) err(where + "근거 자료가 화면에 없어요: " + (c.name || "?"));
      if (c.url && !/^https:\/\//.test(c.url)) warn(where + "근거 자료 링크는 https:// 로 시작하는 게 좋아요: " + c.url);
    }
    // 질문형 제목·소제목 (AI 는 질문과 같은 문장을 먼저 찾아요)
    const h2s = (p.html.match(/<h2 class="article-h2">([\s\S]*?)<\/h2>/g) || []).map((h) => norm(textOf(h)));
    const asks = (t) => /[?？]\s*(\(.*\))?$/.test(t);
    if (!asks(p.h1[0] || "") && !h2s.some(asks)) warn(where + "제목과 소제목에 질문형 문장이 없어요. 고객이 묻는 말 그대로 쓰면 AI 가 더 잘 옮겨 가요. (예: '…은 언제 하나요?')");
  }
  // 업무 페이지: 검토한 세무사 (E-E-A-T)
  if (nodes.some((n) => typeOf(n).includes("Service"))) {
    const wp = nodes.find((n) => typeOf(n).includes("WebPage"));
    if (ownerId && wp && (!wp.reviewedBy || wp.reviewedBy["@id"] !== ownerId)) warn(where + "업무 페이지에 검토한 세무사(reviewedBy)가 없어요.");
    if (ownerId && !p.html.includes('class="author-box"')) warn(where + "업무 페이지에 '쓴 세무사' 상자가 없어요.");
  }
  // 이동 경로
  const crumbs = nodes.find((n) => typeOf(n).includes("BreadcrumbList"));
  if (crumbs) {
    const list = crumbs.itemListElement || [];
    list.forEach((li, i) => {
      if (li.position !== i + 1) err(where + "BreadcrumbList 순서 번호가 이상해요.");
      if (!li.item || !li.item.startsWith(base + "/")) err(where + "BreadcrumbList 주소가 siteUrl 로 시작하지 않아요: " + li.item);
      else if (!fs.existsSync(path.join(OUT, fileFor(new URL(li.item).pathname)))) err(where + "BreadcrumbList 주소의 페이지가 없어요: " + li.item);
      if (!p.crumbText.includes(norm(li.name))) err(where + "BreadcrumbList '" + li.name + "' 가 화면의 이동 경로와 달라요.");
    });
    if (list.length && list[list.length - 1].item !== want) err(where + "BreadcrumbList 마지막 주소가 이 페이지가 아니에요.");
  } else if (p.file !== "index.html") err(where + "이동 경로(BreadcrumbList)가 없어요.");
  if (errors.length === before) pass("구조화 데이터");
}

// 4. sitemap.xml
const sitemapFile = path.join(OUT, "sitemap.xml");
if (!fs.existsSync(sitemapFile)) err("sitemap.xml 이 없어요.");
else {
  const before = errors.length;
  const sm = fs.readFileSync(sitemapFile, "utf8");
  const seen = new Set();
  for (const block of sm.match(/<url>[\s\S]*?<\/url>/g) || []) {
    const loc = decode((block.match(/<loc>([^<]+)<\/loc>/) || [])[1] || "");
    const lastmod = (block.match(/<lastmod>([^<]+)<\/lastmod>/) || [])[1];
    if (seen.has(loc)) err("sitemap.xml: 같은 주소가 두 번 있어요: " + loc);
    seen.add(loc);
    if (!loc.startsWith(base + "/")) err("sitemap.xml: siteUrl 로 시작하지 않는 주소: " + loc);
    if (/\.html$/.test(loc)) err("sitemap.xml: .html 없는 주소를 써야 해요: " + loc);
    const page = pages.find((p) => expected(p.file) === loc);
    if (!page) err("sitemap.xml: 실제 페이지가 없는 주소: " + loc);
    if (lastmod) {
      if (!isDate(lastmod)) err("sitemap.xml: lastmod 형식이 이상해요: " + lastmod);
      else if (lastmod > today) err("sitemap.xml: lastmod 가 미래 날짜예요: " + loc + " " + lastmod);
    }
  }
  for (const p of pages) if (!seen.has(expected(p.file))) err("sitemap.xml: 공개 페이지가 빠졌어요: " + expected(p.file));
  if (errors.length === before) pass("sitemap.xml");
}

// 4-1. rss.xml (세무 칼럼)
const rssFile = path.join(OUT, "rss.xml");
if (fs.existsSync(rssFile)) {
  const before = errors.length;
  const rss = fs.readFileSync(rssFile, "utf8");
  for (const it of rss.match(/<item>[\s\S]*?<\/item>/g) || []) {
    const link = decode((it.match(/<link>([^<]+)<\/link>/) || [])[1] || "");
    if (!pages.some((p) => expected(p.file) === link)) err("rss.xml: 실제 페이지가 없는 글 주소: " + link);
  }
  if (!/<rss version="2\.0"/.test(rss)) err("rss.xml: RSS 2.0 형식이 아니에요.");
  if (errors.length === before) pass("rss.xml");
}

// 5. robots.txt (검색엔진·AI 검색 수집기 허용)
const robotsFile = path.join(OUT, "robots.txt");
if (!fs.existsSync(robotsFile)) err("robots.txt 가 없어요.");
else if (DEMO) {
  const txt = fs.readFileSync(robotsFile, "utf8");
  if (robotsAllows(txt, "Googlebot", "/")) err("robots.txt: 시연 모드인데 검색엔진 수집이 막혀 있지 않아요.");
  else pass("robots.txt (시연 모드: 검색엔진 수집 차단)");
}
else {
  const before = errors.length;
  const txt = fs.readFileSync(robotsFile, "utf8");
  for (const bot of ["Googlebot", "Yeti", "bingbot", "Daumoa", "OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "ClaudeBot", "Claude-SearchBot"]) {
    const blocked = pages.map((p) => "/" + engine.cleanPath(p.file)).filter((u) => !robotsAllows(txt, bot, u));
    if (blocked.length) err("robots.txt: " + bot + " 가 막혀 있어요: " + blocked.join(", "));
  }
  const sm = (txt.match(/^\s*Sitemap:\s*(\S+)/im) || [])[1];
  if (sm !== base + "/sitemap.xml") err("robots.txt: Sitemap 주소가 " + base + "/sitemap.xml 이 아니에요. (지금: " + sm + ")");
  if (errors.length === before) pass("robots.txt (검색·AI 수집기 허용)");
}

// 6. 파비콘 (구글 검색 결과에 지구본 대신 로고가 나오게)
//    구글 조건: 사이트 맨 위(/favicon.ico)나 <link rel="icon"> 로 알려 주고, 정사각형이며 48px 의 배수
try {
  const before = errors.length;
  const ico = path.join(OUT, "favicon.ico");
  if (!fs.existsSync(ico)) err("favicon.ico 가 사이트 맨 위에 없어요. 구글 검색 결과에 로고 대신 지구본이 나와요.");
  else {
    const b = fs.readFileSync(ico);
    const n = b.readUInt16LE(4), sizes = [];
    for (let i = 0; i < n; i++) sizes.push(b[6 + i * 16] || 256);
    if (!sizes.some((s) => s % 48 === 0)) err("favicon.ico 에 48px 의 배수 크기(48·96·144…)가 없어요. 지금: " + sizes.join(", ") + "px");
  }
  const home = pages.find((p) => p.file === "index.html");
  const iconLinks = home ? home.icons : [];
  if (!iconLinks.some((l) => /(^|\s)icon(\s|$)/i.test(l.rel))) err("index.html: <link rel=\"icon\"> 이 없어요.");
  for (const l of iconLinks) {
    const f = path.join(OUT, String(l.href).replace(/^\//, ""));
    if (!fs.existsSync(f)) { err("파비콘 파일이 없어요: " + l.href); continue; }
    if (/\.png$/i.test(f)) {
      const buf = fs.readFileSync(f), w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
      if (w !== h) err("파비콘 " + l.href + " 이 정사각형이 아니에요. (" + w + "×" + h + ")");
      else if (!/apple-touch/i.test(l.rel) && w % 48) err("파비콘 " + l.href + " 크기(" + w + "px)가 48의 배수가 아니에요.");
    }
  }
  if (errors.length === before) pass("파비콘 (구글 검색 아이콘)");
} catch (e) { warn("파비콘 검사를 하지 못했어요: " + e.message); }

// 7. vercel.json (.html 없는 주소, 리디렉션, 검색 차단 헤더)
{
  const before = errors.length;
  if (vercel.cleanUrls !== true) err("vercel.json: \"cleanUrls\": true 가 없어요. .html 없는 주소(/about 등)가 열리지 않아요.");
  const homeRedirect = (vercel.redirects || []).find((r) => r.source === "/index.html");
  if (!homeRedirect || homeRedirect.destination !== "/" || homeRedirect.permanent !== true) err("vercel.json: /index.html → / 영구 리디렉션이 없어요.");
  for (const h of vercel.headers || []) for (const x of h.headers || []) {
    if (/x-robots-tag/i.test(x.key) && /noindex|nosnippet|none/i.test(x.value)) err("vercel.json: " + h.source + " 에 X-Robots-Tag: " + x.value + " 가 있어요. 검색에서 빠져요.");
  }
  if (!fs.existsSync(path.join(OUT, "404.html"))) warn("404.html 이 없어요. 없는 주소로 들어오면 Vercel 기본 화면이 나와요.");
  if (errors.length === before) pass("vercel.json");
}

// 8. 글꼴 (1-design.css 에서 불러온 글꼴을 실제로 쓰는지)
try {
  const css = fs.readFileSync(path.join(OUT, "1-design.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const index = pages.find((p) => p.file === "index.html");
  const ext = (index ? index.stylesheets : []).filter((h) => /^https:\/\//.test(h));
  // 원티드 산스·Pretendard 처럼 글꼴 이름이 주소에 들어 있는 CDN, 또는 Google Fonts(family=…)
  const loaded = (fam) => {
    const slug = fam.toLowerCase().replace(/\s*variable$/, "").replace(/\s+/g, "-");
    return ext.some((h) => h.toLowerCase().includes(slug) || decodeURIComponent(h).replace(/\+/g, " ").includes("family=" + fam));
  };
  if (/@import\s+url/.test(css)) warn("1-design.css(공개용)에 @import 가 남아 있어요. 글꼴을 한 단계 늦게 받아요.");
  const before = errors.length;
  for (const v of ["--font", "--font-title"]) {
    const fam = ((css.match(new RegExp(v + "\\s*:\\s*([^;]+);")) || [])[1] || "").split(",")[0].trim().replace(/['"]/g, "");
    if (fam && !/^var\(/.test(fam) && !/^(sans-serif|serif|system-ui|-apple-system)$/.test(fam) && !loaded(fam)) err("글꼴 '" + fam + "'(" + v + ")를 쓰는데 불러오지 않아요. 방문자 화면에는 기본 글꼴로 보여요.");
  }
  if (errors.length === before) pass("글꼴");
} catch (e) { warn("글꼴 검사를 하지 못했어요: " + e.message); }

// 9. 세무사 광고 규정 (세무사법 제12조의7·시행령 제33조, 국세청 고시)
//    · 사무소명과 등록된 세무사 이름을 함께 표시
//    · 근거 없는 우월성(최고·유일·1위·최저), 무료·경제적 이익 제공, 결과 보장 표현 금지
try {
  const before = errors.length, beforeW = warns.length;
  const ownerName = String((SITE.owner && SITE.owner.name) || "");
  for (const p of pages) {
    if (brandName && !p.footerText.includes(brandName)) adIssue(p.file + ": 맨 아래에 사무소 이름(" + brandName + ")이 없어요.");
    if (!ownerName || !p.footerText.includes(ownerName)) adIssue(p.file + ": 맨 아래에 대표 세무사 이름이 없어요. 광고에는 등록된 세무사 이름이 나와야 해요.");
  }
  const words = [
    [/무료/, "무료"], [/최저\s*가?|가장\s*(싼|저렴)/, "최저가"], [/최고의|최고\s*수준|업계\s*최고|국내\s*최고/, "최고"],
    [/유일(한|의)?\s/, "유일"], [/(?:^|\s)(?:1|일)\s*위(?:\s|$)|넘버\s*원|No\.?\s*1\b/i, "1위"], [/100\s*%/, "100%"],
    [/보장/, "보장"], [/무조건/, "무조건"], [/(추징|가산세)\s*(0원|없게|안\s*나오게)/, "결과 약속"],
  ];
  const seen = new Set();
  for (const p of pages) {
    // 칼럼 글은 세법 설명이라 제목·짧은 답만 봐요 (본문의 '최고세율' 같은 말은 괜찮아요)
    const hay = /^column-/.test(p.file) ? norm((p.h1[0] || "") + " " + (p.description || "")) : p.fullText + " " + norm(p.description || "");
    for (const [re, label] of words) {
      const m = hay.match(new RegExp(".{0,18}" + re.source + ".{0,18}", re.flags));
      if (m) {
        const key = label + "|" + norm(m[0]);
        if (seen.has(key)) continue;
        seen.add(key);
        adIssue(p.file + ": '" + label + "' 표현이 있어요 — \"" + norm(m[0]) + "\" (근거 없는 우월성·무료·결과 보장 광고는 금지돼요)");
      }
    }
  }
  if (errors.length === before && warns.length === beforeW) pass("세무사 광고 규정");
} catch (e) { warn("광고 규정 검사를 하지 못했어요: " + e.message); }

// 10. 예시 데이터 (공개 모드에서는 오류)
const patterns = [[/example\.(com|org|net)/, "example.com 주소"], [/○○|ㅇㅇ|OO(?=[구동로역])/, "○○ 표시"], [/예시/, "'예시' 글자"], [/홍길동/, "예시 이름"],
  [/000-00-00000/, "예시 사업자등록번호"], [/0\d{0,2}-000-0000/, "예시 전화번호"], [/○○○,○○○|○○,○○○/, "예시 수수료"]];
const found = new Map();
const siteIsExample = /example\.(com|org|net)/.test(base); // 이미 위에서 한 번 알려줬어요
for (const p of pages) {
  // 후기 작성자 이름은 김○○ 처럼 가려 쓰는 게 맞아서 빼고 봐요
  const body = p.html.replace(/<head>[\s\S]*?<\/head>/i, "").replace(/<span class="review-name">[^<]*<\/span>/g, " ");
  const hay = norm(textOf(body)) + " " + p.head;
  for (const [re, label] of patterns) {
    if (siteIsExample && label === "example.com 주소") continue;
    for (const m of hay.match(new RegExp(".{0,16}" + re.source + ".{0,16}", "g")) || []) {
      const key = label + "|" + norm(m);
      if (!found.has(key)) found.set(key, { label, snippet: norm(m), files: [] });
      if (!found.get(key).files.includes(p.file)) found.get(key).files.push(p.file);
    }
  }
}
const grouped = new Map();
for (const f of found.values()) {
  const k = f.label;
  if (!grouped.has(k)) grouped.set(k, []);
  grouped.get(k).push(f);
}
for (const [label, list] of grouped) {
  const sample = list.slice(0, 3).map((f) => "\"" + f.snippet + "\"").join(", ");
  const filesAll = [...new Set([].concat(...list.map((f) => f.files)))];
  exampleIssue(label + " " + list.length + "곳 — " + sample + (list.length > 3 ? " 등" : "") + " (" + (filesAll.length === pages.length ? "모든 페이지" : filesAll.slice(0, 6).join(", ") + (filesAll.length > 6 ? " 외" : "")) + ")");
}
// '사진 자리' 예시 그림 (images/sample-…)
const samplePics = new Map();
for (const p of pages) {
  for (const im of p.images) {
    const src = String(im.src || "");
    const m = src.match(/sample-[a-z0-9-]+/i);
    if (!m) continue;
    const name = m[0].replace(/-\d{3,4}$/, "");
    if (!samplePics.has(name)) samplePics.set(name, new Set());
    samplePics.get(name).add(p.file);
  }
}
if (samplePics.size) {
  const names = [...samplePics.keys()];
  exampleIssue("'사진 자리' 예시 그림 " + names.length + "장 — " + names.slice(0, 4).join(", ") + (names.length > 4 ? " 등" : "") + ". 실제 사진으로 바꾸거나 비워 주세요. (2-content.js 또는 시트의 사진 칸)");
}
if (!found.size && !samplePics.size) pass("예시 데이터 없음");

// 11. 후기 (작성자 허락을 받은 실제 후기만)
try {
  const before = errors.length;
  for (const p of pages) {
    const seen = new Set();
    for (const t of p.html.match(/<article class="review\b[^>]*>/g) || []) {
      const a = attrs(t);
      if (!a.id) continue;
      if (seen.has(a.id)) err(p.file + ": 후기 id '" + a.id + "' 가 두 번 나와요.");
      seen.add(a.id);
    }
  }
  if (!(SITE.sheet && SITE.sheet.url)) {
    for (const it of (SITE.reviews && SITE.reviews.items) || []) {
      if (!it || it.show === false || !String(it.text || "").trim()) continue;
      if (it.permissionConfirmed !== true) err("후기 " + (it.id || "") + ": 게시 권한(permissionConfirmed)이 확인되지 않았어요. 작성자 허락을 받은 뒤 true 로 바꾸거나 show: false 로 숨겨 주세요.");
    }
  }
  if (errors.length === before) pass("후기");
} catch (e) { warn("후기 검사를 하지 못했어요: " + e.message); }

// 12. 방문 분석(GA4)·검색엔진 인증
try {
  const A = SITE.analytics || {}, AN = engine.analytics;
  const rawGa = String(A.googleAnalyticsId || "").trim(), ga = AN.gaId(rawGa);
  if (rawGa && !ga) err("analytics.googleAnalyticsId 는 G- 로 시작하는 GA4 측정 ID 여야 해요. (지금: " + rawGa + ")");
  const want = [];
  for (const [key, name, label] of [["googleSiteVerification", "google-site-verification", "Google Search Console"], ["naverSiteVerification", "naver-site-verification", "네이버 서치어드바이저"], ["bingSiteVerification", "msvalidate.01", "Bing Webmaster Tools"]]) {
    const raw = String(A[key] || "").trim();
    if (!raw) { if (PROD) warn(label + " 인증 코드가 비어 있어요. 공개 직후 등록해 주세요. (2-content.js analytics)"); continue; }
    const code = AN.verifyCode(raw);
    if (!code) { err("analytics." + key + " 인증 코드 형식이 달라요. content=\"…\" 안의 값만 넣어 주세요."); continue; }
    want.push([name, code, label]);
  }
  for (const p of pages) {
    const m = tags(p.head, "meta");
    for (const [name, code, label] of want) if (!m.some((t) => t.name === name && t.content === code)) err(p.file + ": " + label + " 인증 태그가 없어요.");
    const hasGa = /googletagmanager\.com\/gtag\/js/.test(p.html);
    if (hasGa && !PROD) warn(p.file + ": 미리보기·개발용 페이지에 GA4 코드가 들어 있어요. 테스트 방문이 통계에 섞여요.");
  }
  if (want.length) pass("검색엔진 인증");
} catch (e) { warn("방문 분석 검사를 하지 못했어요: " + e.message); }

// ---------- 결과 ----------
const modeName = DEMO ? "시연 모드 — 검색엔진 차단" : { production: "공개 모드", preview: "미리보기 모드", development: "개발 모드" }[MODE];
console.log("\n🔎 공개 전 검사 (" + modeName + (PROD && ALLOW_EXAMPLE ? ", 예시 데이터 임시 허용" : "") + ") — 페이지 " + pages.length + "개, siteUrl " + base);
console.log("\n✅ 통과");
for (const [g, n] of Object.entries(passed)) console.log("   · " + g + (n > 1 ? " " + n + "건" : ""));
if (warns.length) { console.log("\n⚠ 확인 필요 (" + warns.length + ")"); for (const w of warns) console.log("   · " + w); }
if (errors.length) {
  console.log("\n❌ 오류 (" + errors.length + ")");
  for (const e of errors) console.log("   · " + e);
  console.log("\n" + (env.VERCEL ? "배포를 멈췄어요. 지금 공개된 홈페이지는 그대로예요." : "위 오류를 고친 뒤 다시 실행해 주세요.") + "\n");
  process.exit(1);
}
console.log("\n🎉 오류 없음\n");
