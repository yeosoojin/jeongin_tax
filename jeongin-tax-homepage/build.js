#!/usr/bin/env node
/* =========================================================
   공개용 HTML 만들기

   사용법 (이 폴더에서):  node build.js
   → dist 폴더에 글이 모두 들어간 HTML, sitemap.xml, robots.txt, rss.xml 이 만들어져요.
   Vercel 에 올리면 이 과정이 자동으로 실행돼요. (vercel.json 참고)

   2-content.js 에 sheet.url 이 있으면 구글 시트 내용을 먼저 읽어 와요.
   시트를 읽지 못하면 공개를 멈춰요. (이전 홈페이지가 그대로 유지돼요)
     시트 없이 이 파일 내용만으로:   node build.js --no-sheet
     내 컴퓨터에서 파일을 바로 열어 보기: node build.js --local   (→ dist-local 폴더, 주소에 .html 이 붙어요)
     공개 사이트와 똑같이 만들기:   node build.js --production

   만든 뒤에는 validate.js 가 검색 설정을 검사해요. (npm run build = 만들기 + 검사)

   ⚠ 이 파일은 건드리지 않아도 돼요.
   ========================================================= */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");
const engine = require("./core/engine.js");
const sheet = require("./core/sheet.js");

const ROOT = __dirname;
const LOCAL = process.argv.includes("--local");
const OUT = path.join(ROOT, LOCAL ? "dist-local" : "dist");
const warnings = [];
// 공개 사이트(Vercel Production)로 만드는지. validate.js 와 같은 기준이에요.
//  · 방문 분석(GA4)은 공개 사이트에서만 들어가요.
//  · 세무사 검수 전(reviewed: false) 칼럼은 공개 사이트에 나가지 않아요.
const env = process.env;
// 시연 모드 (Vercel 환경 변수 SITE_MODE=demo): 아직 예시 내용(○○, 사진 자리)이 남아 있어도 보여 주기용으로 올려요.
//  · 공개 사이트 검사(예시 데이터 차단)를 건너뛰는 대신, 검색엔진에는 안 나오게 막아요 (모든 페이지 noindex + robots.txt 전체 차단)
//  · siteUrl 이 아직 example.com 이면 Vercel 주소(…vercel.app)를 써서 카톡 공유 미리보기가 보이게 해요
//  · 정식 공개할 때는 Vercel 에서 SITE_MODE 를 지우면 돼요
const DEMO = !LOCAL && env.SITE_MODE === "demo";
const IS_PRODUCTION = !LOCAL && !DEMO && (process.argv.includes("--production") || env.SITE_MODE === "production" || env.VERCEL_ENV === "production" ||
  (env.VERCEL === "1" && !env.VERCEL_ENV));

// 1. 2-content.js 읽기
function loadSite() {
  const file = path.join(ROOT, "2-content.js");
  const code = fs.readFileSync(file, "utf8");
  const sandbox = {};
  vm.createContext(sandbox);
  try {
    vm.runInContext(code + "\n;globalThis.__SITE__ = SITE;", sandbox, { filename: "2-content.js" });
  } catch (e) {
    const where = (e.stack || "").split("\n").find((l) => l.includes("2-content.js")) || "";
    console.error("\n❌ 2-content.js 를 읽지 못했어요.");
    console.error("   최근에 고친 곳의 따옴표(\"), 쉼표(,), 괄호를 확인해 주세요.");
    console.error("   " + e.message + (where ? "\n   위치: " + where.trim() : "") + "\n");
    process.exit(1);
  }
  return JSON.parse(JSON.stringify(sandbox.__SITE__));
}

function copy(src, dest) {
  const s = path.join(ROOT, src);
  if (!fs.existsSync(s)) return;
  const stat = fs.statSync(s);
  if (stat.isDirectory()) {
    fs.mkdirSync(path.join(OUT, dest), { recursive: true });
    for (const f of fs.readdirSync(s)) copy(path.join(src, f), path.join(dest, f));
  } else {
    fs.mkdirSync(path.dirname(path.join(OUT, dest)), { recursive: true });
    fs.copyFileSync(s, path.join(OUT, dest));
  }
}
function write(rel, text) {
  // 시연 모드: 모든 페이지에 검색 차단 표시
  if (DEMO && /\.html$/.test(rel) && !/name="robots"/.test(text)) text = text.replace('<meta charset="UTF-8">\n', '<meta charset="UTF-8">\n  <meta name="robots" content="noindex, nofollow">\n');
  fs.mkdirSync(path.dirname(path.join(OUT, rel)), { recursive: true });
  fs.writeFileSync(path.join(OUT, rel), text, "utf8");
}

// 2. 구글 시트 읽기 (웹 앱 주소 …/exec 또는 시험용 JSON 파일 경로)
async function fetchSheet(url) {
  if (!/^https?:\/\//i.test(url)) return JSON.parse(fs.readFileSync(path.resolve(ROOT, url), "utf8"));
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 30000);
    try {
      const res = await fetch(url + (url.includes("?") ? "&" : "?") + "t=" + Date.now(), { redirect: "follow", signal: ctrl.signal });
      const text = await res.text();
      if (!res.ok) throw new Error("응답 코드 " + res.status);
      let data;
      try { data = JSON.parse(text); } catch (e) {
        throw new Error(/<html/i.test(text)
          ? "JSON 대신 웹페이지가 왔어요. 웹 앱 배포의 '액세스 권한'이 '모든 사용자'인지 확인해 주세요."
          : "받은 내용이 JSON 형식이 아니에요.");
      }
      if (data && data.error) throw new Error("시트 코드가 오류를 알려왔어요: " + data.error);
      return data;
    } catch (e) {
      lastError = e.name === "AbortError" ? new Error("30초 안에 응답이 없어요.") : e;
      if (attempt < 3) await new Promise((r) => setTimeout(r, 2000 * attempt));
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError;
}

// 3. 글꼴: 1-design.css 의 @import 를 HTML 머리말 <link> 로 옮겨요 (CSS 안의 @import 는 한 단계 늦게 받아져요)
function splitFontImports(css) {
  const links = [];
  const origins = new Set();
  const rest = css.replace(/@import\s+url\(\s*["']?([^"')]+)["']?\s*\)\s*;[ \t]*\n?/g, (m, url) => {
    if (!/^https:\/\//i.test(url)) return m;
    const origin = new URL(url).origin;
    if (!origins.has(origin)) { origins.add(origin); links.push({ rel: "preconnect", href: origin, crossorigin: origin !== "https://fonts.googleapis.com" }); }
    if (origin === "https://fonts.googleapis.com" && !origins.has("https://fonts.gstatic.com")) {
      origins.add("https://fonts.gstatic.com");
      links.push({ rel: "preconnect", href: "https://fonts.gstatic.com", crossorigin: true }); // 글꼴 파일이 오는 곳
    }
    links.push({ rel: "stylesheet", href: url });
    return "";
  });
  return { css: rest, links };
}

// 4. 사진 크기 읽기 (설치 없이 파일 머리만 읽어요)
function imageSize(file) {
  const buf = fs.readFileSync(file);
  const ext = path.extname(file).toLowerCase();
  try {
    if (ext === ".svg") {
      const t = buf.toString("utf8", 0, Math.min(buf.length, 2000));
      const vb = t.match(/viewBox=["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/);
      if (vb) return { width: Math.round(+vb[1]), height: Math.round(+vb[2]) };
      return null;
    }
    if (buf.slice(1, 4).toString() === "PNG") return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    if (buf[0] === 0xff && buf[1] === 0xd8) {
      let i = 2;
      while (i < buf.length) {
        if (buf[i] !== 0xff) { i++; continue; }
        const marker = buf[i + 1];
        const len = buf.readUInt16BE(i + 2);
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
        i += 2 + len;
      }
    }
    if (buf.slice(0, 4).toString() === "RIFF" && buf.slice(8, 12).toString() === "WEBP") {
      const kind = buf.slice(12, 16).toString();
      if (kind === "VP8X") return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
      if (kind === "VP8 ") return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    }
  } catch (e) { /* 크기를 못 읽으면 넘어가요 */ }
  return null;
}
function usedImages(obj, found = new Set()) {
  if (typeof obj === "string") {
    if (/^images\/[^?#]+\.(png|jpe?g|webp|svg|gif)$/i.test(obj)) found.add(obj);
  } else if (obj && typeof obj === "object") {
    for (const k of Object.keys(obj)) usedImages(obj[k], found);
  }
  return found;
}

// 5. 큰 사진을 WebP 로 줄이기 (sharp 가 없으면 원본 그대로)
async function prepareImages(SITE) {
  let sharp = null;
  try { sharp = require("sharp"); } catch (e) { sharp = null; }
  const manifest = {}, notes = [];
  const skip = new Set([SITE.brand && SITE.brand.shareImage, SITE.brand && SITE.brand.logo, SITE.brand && SITE.brand.logoWhite].filter(Boolean));
  for (const rel of usedImages(SITE)) {
    const file = path.join(ROOT, rel);
    if (!fs.existsSync(file)) { warnings.push("사진 파일이 없어요: " + rel); continue; }
    const size = imageSize(file);
    if (!size) continue;
    manifest[rel] = { width: size.width, height: size.height };
    const bytes = fs.statSync(file).size;
    if (!/\.(png|jpe?g|webp)$/i.test(rel) || skip.has(rel) || (bytes < 150 * 1024 && size.width <= 1000)) continue;
    if (!sharp) { notes.push(rel + " (" + Math.round(bytes / 1024) + "KB) 를 줄이지 못했어요. 이 폴더에서 npm install 을 한 번 하면 자동으로 줄여요. (Vercel 은 자동)"); continue; }
    const name = path.basename(rel).replace(/\.[^.]+$/, "");
    const widths = [...new Set([720, Math.min(1600, size.width)])].filter((w) => w <= size.width).sort((a, b) => a - b);
    const set = [];
    fs.mkdirSync(path.join(OUT, "images", "opt"), { recursive: true });
    try {
      for (const w of widths) {
        const out = "images/opt/" + name + "-" + w + ".webp";
        await sharp(file).resize({ width: w }).webp({ quality: 80 }).toFile(path.join(OUT, out));
        set.push({ out, w, kb: Math.round(fs.statSync(path.join(OUT, out)).size / 1024) });
      }
    } catch (e) { set.length = 0; notes.push(rel + " 를 줄이지 못해서 원본을 써요. (" + e.message + ")"); }
    if (set.length) {
      manifest[rel].src = set[set.length - 1].out;
      manifest[rel].srcset = set.map((x) => x.out + " " + x.w + "w").join(", ");
      notes.push(rel + " " + Math.round(bytes / 1024) + "KB → " + set.map((x) => x.w + "px " + x.kb + "KB").join(", ") + " (WebP)");
    }
  }
  return { manifest, notes, sharp: !!sharp };
}

// ---------- 실행 ----------
async function main() {
  const SITE = loadSite();
  const sheetUrl = String((SITE.sheet && SITE.sheet.url) || "").trim();
  let sheetNote = "";
  if (sheetUrl && !process.argv.includes("--no-sheet")) {
    let data;
    try {
      data = await fetchSheet(sheetUrl);
    } catch (e) {
      console.error("\n❌ 구글 시트를 읽지 못해서 공개를 멈췄어요. 지금 공개된 홈페이지는 그대로예요.");
      console.error("   이유: " + e.message);
      console.error("   2-content.js 의 sheet.url 이 웹 앱 주소(…/exec)가 맞는지 확인해 주세요.");
      console.error("   시트 없이 만들려면: node build.js --no-sheet\n");
      process.exit(1);
    }
    try {
      const st = sheet.apply(SITE, data, (w) => warnings.push("[시트] " + w));
      sheetNote = "📄 구글 시트에서 읽었어요: " + sheet.summary(st);
    } catch (e) {
      console.error("\n❌ 시트 내용을 홈페이지에 넣지 못했어요: " + e.message + "\n");
      process.exit(1);
    }
  }
  if (DEMO && /example\.com/.test(String(SITE.siteUrl || "")) && (env.SITE_URL || env.VERCEL_PROJECT_PRODUCTION_URL)) {
    SITE.siteUrl = env.SITE_URL || "https://" + env.VERCEL_PROJECT_PRODUCTION_URL;
  }
  if (DEMO) console.log("🧪 시연 모드(SITE_MODE=demo): 예시 내용이 있어도 올리고, 검색엔진에는 안 나오게 막아요. 주소: " + SITE.siteUrl);
  const base = String(SITE.siteUrl || "").replace(/\/+$/, "");
  const mode = LOCAL ? "local" : "static";

  if (!base || /example\.com/.test(base)) warnings.push("siteUrl 이 아직 예시 주소예요. 도메인을 연결하면 2-content.js 의 siteUrl 을 실제 주소로 바꿔 주세요.");
  if (SITE.brand && /\.svg$/i.test(SITE.brand.shareImage || "")) warnings.push("brand.shareImage 는 PNG·JPG 를 써 주세요. 카톡·SNS는 SVG 미리보기를 보여주지 않아요.");
  if (!/^https:\/\/script\.google/.test(sheetUrl)) warnings.push("상담 신청서는 구글 시트를 연결해야 공개 사이트에 나와요. (지금은 전화·카카오톡·이메일 안내만 나와요)");

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  // 디자인 파일, 사진
  const fontSplit = splitFontImports(fs.readFileSync(path.join(ROOT, "1-design.css"), "utf8"));
  write("1-design.css", fontSplit.css);
  copy("core/layout.css", "core/layout.css");
  copy("core/site.js", "core/site.js");
  copy("images", "images");
  if (fs.existsSync(path.join(ROOT, "favicon.ico"))) copy("favicon.ico", "favicon.ico"); // 사이트 맨 위 주소(/favicon.ico)에 둬요. 구글이 여기부터 찾아요
  const img = await prepareImages(SITE);
  // 공유 미리보기 사진 버전: 파일 내용으로 짧은 값을 만들어 og:image 주소 끝에 붙여요 (?v=…). 같은 이름으로 사진만 바꿔도 카톡이 새로 가져가요
  const ogVersions = {};
  [SITE.brand && SITE.brand.shareImage].concat(((SITE.columns && SITE.columns.items) || []).map((c) => c && c.image))
    .filter((rel) => rel && !/^https?:/i.test(rel))
    .forEach((rel) => {
      const fp = path.join(ROOT, rel);
      if (ogVersions[rel] || !fs.existsSync(fp) || !fs.statSync(fp).isFile()) return;
      ogVersions[rel] = crypto.createHash("sha1").update(fs.readFileSync(fp)).digest("hex").slice(0, 8);
    });
  const renderOpts = { mode, images: img.manifest, headLinks: fontSplit.links, production: IS_PRODUCTION, ogVersions, publishedOnly: IS_PRODUCTION };
  const A = SITE.analytics || {};
  if (A.enabled === true && engine.analytics.gaId(A.googleAnalyticsId)) {
    console.log(IS_PRODUCTION ? "📈 방문 분석(GA4) 켜짐: " + engine.analytics.gaId(A.googleAnalyticsId) : "📈 방문 분석(GA4)은 공개 사이트에서만 켜져요. (이번에는 꺼진 채로 만들었어요)");
  }

  // 페이지
  const written = [], lastmod = {};
  const add = (file, html, date) => { write(file, html); written.push(file); lastmod[file] = date; };
  for (const key of Object.keys(SITE.pages || {})) {
    if (!engine.pageOn(SITE, key, { publishedOnly: IS_PRODUCTION })) { warnings.push(key + " 는 보여 줄 내용이 없어서 만들지 않고 메뉴에서도 뺐어요. (" + (key === "column.html" ? "공개할 칼럼" : "공개할 후기") + "이 생기면 자동으로 다시 나와요)"); continue; }
    add(key, engine.renderDocument(SITE, key, renderOpts), engine.lastmodFor(SITE, key, "", "", { publishedOnly: IS_PRODUCTION }));
  }
  const slugOk = (s) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s || "");
  for (const s of engine.visibleServices(SITE)) {
    if (!slugOk(s.slug)) { warnings.push("업무 주소(slug)는 영어 소문자, 숫자, - 만 쓸 수 있어요: " + s.slug); continue; }
    add("service-" + s.slug + ".html", engine.renderDocument(SITE, "services.html", Object.assign({ service: s.slug }, renderOpts)), engine.lastmodFor(SITE, "services.html", "service", s.slug));
  }
  const columns = engine.visibleColumns(SITE, { publishedOnly: IS_PRODUCTION });
  const held = engine.visibleColumns(SITE).length - columns.length;
  if (held) warnings.push("세무사 검수 전(reviewed: false) 칼럼 " + held + "편은 공개 사이트에 넣지 않았어요. 검수 후 시트의 '세무사 검수'에 체크하세요.");
  for (const c of columns) {
    if (!slugOk(c.slug)) { warnings.push("칼럼 주소(slug)는 영어 소문자, 숫자, - 만 쓸 수 있어요: " + c.slug); continue; }
    add("column-" + c.slug + ".html", engine.renderDocument(SITE, "column.html", Object.assign({ article: c.slug }, renderOpts)), engine.lastmodFor(SITE, "column.html", "column", c.slug));
  }

  // 404 페이지 (검색에서 빼요: noindex)
  if (!LOCAL) {
    const nf = JSON.parse(JSON.stringify(SITE));
    nf.pages["404.html"] = { title: "페이지를 찾을 수 없어요", subtitle: "주소가 바뀌었거나 지워진 페이지예요. 아래에서 원하는 곳으로 이동해 주세요.", sections: ["servicesPreview"], description: "", cta: true, banner: false };
    write("404.html", engine.renderDocument(nf, "404.html", Object.assign({ noindex: true }, renderOpts)));
  }

  // sitemap.xml: 대표 주소만 (홈은 /), lastmod 는 글을 실제로 고친 날짜만 (모르면 빼요)
  const urls = written.filter((f) => f !== "404.html").map((f) => {
    const loc = base + "/" + engine.cleanPath(f);
    if (!lastmod[f]) warnings.push(f + " 의 수정 날짜가 없어서 sitemap 에 lastmod 를 넣지 않았어요. (2-content.js pages 의 updated)");
    return "  <url>\n    <loc>" + engine.esc(loc) + "</loc>\n" + (lastmod[f] ? "    <lastmod>" + lastmod[f] + "</lastmod>\n" : "") + "  </url>";
  });
  write("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.join("\n") + "\n</urlset>\n");

  // rss.xml: 세무 칼럼 목록 (네이버 서치어드바이저 '요청 > RSS 제출'용. 새 글을 알려 주는 창구)
  const name = (SITE.brand && SITE.brand.name) || "";
  const fill = (t) => String(t == null ? "" : t).replace(/\{name\}/g, name).replace(/\{owner\}/g, (SITE.owner && SITE.owner.name) || "");
  const rssDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || "")) ? new Date(d + "T09:00:00+09:00").toUTCString() : "";
  if (columns.length) {
    const x = engine.esc;
    const last = columns.map((c) => c.updated || c.published || "").filter(Boolean).sort().pop();
    const items = columns.map((c) => {
      const link = base + "/column-" + c.slug;
      return "    <item>\n      <title>" + x(fill(c.title)) + "</title>\n      <link>" + x(link) + "</link>\n" +
        '      <guid isPermaLink="true">' + x(link) + "</guid>\n" +
        (c.category ? "      <category>" + x(c.category) + "</category>\n" : "") +
        (c.summary ? "      <description>" + x(fill(c.summary)) + "</description>\n" : "") +
        (rssDate(c.published || c.updated) ? "      <pubDate>" + rssDate(c.published || c.updated) + "</pubDate>\n" : "") + "    </item>";
    });
    const cp = (SITE.pages && SITE.pages["column.html"]) || {};
    write("rss.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n  <channel>\n' +
      "    <title>" + x(name + " 세무 칼럼") + "</title>\n    <link>" + x(base + "/column") + "</link>\n" +
      "    <description>" + x(fill(cp.description || cp.subtitle || name + " 세무 칼럼")) + "</description>\n    <language>ko</language>\n" +
      (rssDate(last) ? "    <lastBuildDate>" + rssDate(last) + "</lastBuildDate>\n" : "") +
      '    <atom:link href="' + x(base + "/rss.xml") + '" rel="self" type="application/rss+xml"/>\n' + items.join("\n") + "\n  </channel>\n</rss>\n");
  }

  // robots.txt (검색엔진·AI 검색 수집기 모두 허용. 시연 모드에서는 전부 막아요)
  if (DEMO) write("robots.txt", "# 시연 모드(SITE_MODE=demo): 아직 공개 전이라 검색엔진 수집을 막아 두었어요.\nUser-agent: *\nDisallow: /\n");
  else write("robots.txt",
    "# 검색엔진과 AI 검색 수집기(Googlebot, bingbot, Yeti, OAI-SearchBot, PerplexityBot, ClaudeBot 등)가 모든 페이지를 읽을 수 있어요.\n" +
    "User-agent: *\nAllow: /\n\n" +
    "# AI 학습용 수집만 막고 싶으면 아래 두 줄 앞의 # 을 지우세요. (검색 노출에는 영향 없음)\n" +
    "# User-agent: GPTBot\n# Disallow: /\n\n" +
    "Sitemap: " + base + "/sitemap.xml\n");

  console.log("\n✅ " + (LOCAL ? "내 컴퓨터용 페이지를 만들었어요 → dist-local 폴더 (index.html 을 열어 보세요)" : "공개용 페이지를 만들었어요 → dist 폴더") + (IS_PRODUCTION ? "  [공개 사이트 기준]" : ""));
  if (sheetNote) console.log("   " + sheetNote);
  for (const f of written) console.log("   · " + f);
  console.log("   · sitemap.xml · robots.txt" + (columns.length ? " · rss.xml (칼럼 " + columns.length + "편)" : "") + (LOCAL ? "" : " · 404.html"));
  if (img.notes.length) {
    console.log("\n🖼  사진" + (img.sharp ? "" : " (sharp 없음: 원본 사용)"));
    for (const n of img.notes) console.log("   · " + n);
  }
  if (warnings.length) {
    console.log("\n⚠ 확인해 주세요");
    for (const w of warnings) console.log("   · " + w);
  }
  console.log("");
}

main().catch((e) => {
  console.error("\n❌ 만드는 중에 문제가 생겼어요: " + (e && e.stack || e) + "\n");
  process.exit(1);
});
