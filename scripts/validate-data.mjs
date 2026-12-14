// 建置前檢查資料檔：網址必須是 https://、必填欄位不可缺漏。
// Pre-build data check: URLs must be https:// and required fields must be present.
// 任何錯誤都會讓建置失敗，避免有問題的資料被部署上線。
// Any error fails the build so bad data never gets deployed.
import { readFileSync } from 'node:fs';

const errors = [];
const load = (p) => JSON.parse(readFileSync(new URL(`../src/data/${p}`, import.meta.url), 'utf8'));
const langs = ['zh-TW', 'en'];

function checkUrl(where, value) {
  try {
    if (new URL(value).protocol !== 'https:') errors.push(`${where}: URL must start with https:// (${value})`);
  } catch {
    errors.push(`${where}: invalid URL (${value})`);
  }
}
function checkText(where, obj) {
  for (const l of langs) {
    if (!obj || typeof obj[l] !== 'string' || !obj[l].trim()) errors.push(`${where}: missing "${l}" text`);
  }
}
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s);
function checkDispute(where, d) {
  checkText(`${where}.topic`, d.topic);
  checkText(`${where}.verdict`, d.verdict);
  if (!Array.isArray(d.claims) || d.claims.length < 2) errors.push(`${where}: a dispute needs at least two claims`);
  for (const [i, c] of (d.claims ?? []).entries()) {
    if (!c.who) errors.push(`${where}.claims[${i}]: missing "who"`);
    checkText(`${where}.claims[${i}].claim`, c.claim);
    checkUrl(`${where}.claims[${i}]`, c.source?.url);
  }
}

const categories = ['industry', 'ai', 'lang', 'cloud', 'security'];
for (const n of load('news.json')) {
  const w = `news.json#${n.id}`;
  if (!isDate(n.date)) errors.push(`${w}: date must be YYYY-MM-DD`);
  if (!categories.includes(n.category)) errors.push(`${w}: unknown category "${n.category}"`);
  checkText(`${w}.title`, n.title);
  checkText(`${w}.summary`, n.summary);
  // 原文標題：來源網頁上的英文標題，原樣照抄；沒有（來源是中文或彙整頁）時填 null
  // Original headline: the English headline as it appears on the source page, copied as-is; null when the source is Chinese or a roundup page
  if (n.originalTitle !== null && (typeof n.originalTitle !== 'string' || !n.originalTitle.trim() || n.originalTitle.length > 250))
    errors.push(`${w}: originalTitle must be null or a non-empty string of at most 250 characters`);
  if (n.originalTitle && n.sourceLang !== 'en') errors.push(`${w}: originalTitle is only for sources whose sourceLang is "en"`);
  checkUrl(w, n.url);
  if (!['official', 'media', 'secondary'].includes(n.sourceType)) errors.push(`${w}: unknown sourceType "${n.sourceType}"`);
  if (!Array.isArray(n.corroboration)) errors.push(`${w}: corroboration must be an array`);
  for (const [i, c] of (n.corroboration ?? []).entries()) {
    checkUrl(`${w}.corroboration[${i}]`, c.url);
    if (c.url === n.url) errors.push(`${w}.corroboration[${i}]: duplicates the primary source`);
  }
  if (n.dispute) checkDispute(`${w}.dispute`, n.dispute);
}

const severities = ['exploited', 'critical', 'high'];
for (const c of load('cves.json')) {
  const w = `cves.json#${c.cve}`;
  if (!/^CVE-\d{4}-\d{4,}$/.test(c.cve)) errors.push(`${w}: invalid CVE id`);
  if (!severities.includes(c.severity)) errors.push(`${w}: unknown severity "${c.severity}"`);
  if (c.cvss !== null && (typeof c.cvss !== 'number' || c.cvss < 0 || c.cvss > 10)) errors.push(`${w}: cvss must be 0–10 or null`);
  checkText(`${w}.product`, c.product);
  checkText(`${w}.action`, c.action);
  checkUrl(w, c.url);
}

for (const e of load('events.json')) {
  const w = `events.json#${e.id}`;
  if (!isDate(e.date)) errors.push(`${w}: date must be YYYY-MM-DD`);
  checkText(`${w}.title`, e.title);
  checkText(`${w}.summary`, e.summary);
  for (const k of ['us', 'tw']) {
    for (const [i, r] of e.market[k].entries()) {
      checkText(`${w}.market.${k}[${i}].basis`, r.basis);
      if (r.pct !== null && (typeof r.pct !== 'number' || Math.abs(r.pct) > 100))
        errors.push(`${w}.market.${k}[${i}]: pct must be a number between -100 and 100, or null`);
      // 圖表只畫收盤數據 / Only closing data goes into charts
      const basisZh = r.basis?.['zh-TW'] ?? '';
      if (typeof r.pct === 'number' && (!/收盤/.test(basisZh) || /非.{0,2}收盤/.test(basisZh)))
        errors.push(`${w}.market.${k}[${i}]: pct is only allowed for closing data (basis must say 收盤)`);
      checkUrl(`${w}.market.${k}[${i}]`, r.source.url);
    }
  }
  for (const [i, s] of e.sources.entries()) checkUrl(`${w}.sources[${i}]`, s.url);
  if (!['ongoing', 'monitoring', 'patched', 'resolved'].includes(e.status)) errors.push(`${w}: unknown status "${e.status}"`);
  if (!isDate(e.verifiedOn)) errors.push(`${w}: verifiedOn must be YYYY-MM-DD`);
  checkText(`${w}.nextWatch`, e.nextWatch);
  for (const k of ['what', 'impact', 'action']) checkText(`${w}.brief.${k}`, e.brief?.[k]);
  for (const k of ['architecture', 'growth', 'signal']) checkText(`${w}.career.${k}`, e.career?.[k]);
  if (e.postmortem) checkUrl(`${w}.postmortem`, e.postmortem.url);
  if (!Array.isArray(e.updates) || e.updates.length === 0) errors.push(`${w}: needs at least one update`);
  for (const [i, u] of (e.updates ?? []).entries()) {
    if (!isDate(u.date)) errors.push(`${w}.updates[${i}]: date must be YYYY-MM-DD`);
    if (u.endDate !== undefined && !isDate(u.endDate)) errors.push(`${w}.updates[${i}]: endDate must be YYYY-MM-DD`);
    if (u.time) checkText(`${w}.updates[${i}].time`, u.time);
    checkText(`${w}.updates[${i}].text`, u.text);
    checkUrl(`${w}.updates[${i}]`, u.source?.url);
    if (u.upcoming && isDate(u.date) && isDate(e.verifiedOn) && u.date <= e.verifiedOn)
      errors.push(`${w}.updates[${i}]: marked upcoming but the date isn't after verifiedOn`);
  }
  for (const [i, d] of (e.disputes ?? []).entries()) checkDispute(`${w}.disputes[${i}]`, d);
}

// 獨立大事記時間軸 / Standalone timeline digest entries
const timelineIds = new Set();
for (const item of load('timeline.json')) {
  const w = `timeline.json#${item.id}`;
  if (!/^[a-z0-9-]+$/.test(item.id ?? '')) errors.push(`${w}: id must use lowercase letters, digits and hyphens`);
  if (timelineIds.has(item.id)) errors.push(`${w}: duplicate id`);
  timelineIds.add(item.id);
  if (!isDate(item.date)) errors.push(`${w}: date must be YYYY-MM-DD`);
  if (item.endDate !== null && !isDate(item.endDate)) errors.push(`${w}: endDate must be YYYY-MM-DD or null`);
  if (!categories.includes(item.category)) errors.push(`${w}: unknown category "${item.category}"`);
  if (!Array.isArray(item.tags)) errors.push(`${w}: tags must be an array`);
  checkText(`${w}.title`, item.title);
  checkText(`${w}.detail`, item.detail);
  checkUrl(`${w}.source`, item.source?.url);
}

// 名詞小教室 / Glossary
const glossary = load('glossary.json');
const termIds = new Set();
const newsIds = new Set(load('news.json').map((n) => n.id));
const eventIds = new Set(load('events.json').map((e) => e.id));
for (const g of glossary) {
  const w = `glossary.json#${g.id}`;
  if (!/^[a-z0-9-]+$/.test(g.id ?? '')) errors.push(`${w}: id must use lowercase letters, digits and hyphens`);
  if (termIds.has(g.id)) errors.push(`${w}: duplicate id`);
  termIds.add(g.id);
  if (!categories.includes(g.category)) errors.push(`${w}: unknown category "${g.category}"`);
  if (!['adopt', 'trial', 'assess', 'hold'].includes(g.ring)) errors.push(`${w}: unknown ring "${g.ring}"`);
  for (const k of ['term', 'oneLiner', 'pitfall', 'why']) checkText(`${w}.${k}`, g[k]);
  if (!Array.isArray(g.points) || g.points.length < 2) errors.push(`${w}: needs at least two points`);
  for (const [i, p] of (g.points ?? []).entries()) checkText(`${w}.points[${i}]`, p);
  if (!Array.isArray(g.sources) || g.sources.length < 1) errors.push(`${w}: needs at least one source`);
  for (const [i, x] of [...(g.sources ?? []), ...(g.further ?? [])].entries()) checkUrl(`${w}.sources/further[${i}]`, x.url);
  for (const id of g.related?.news ?? []) if (!newsIds.has(id)) errors.push(`${w}: related news "${id}" doesn't exist`);
  for (const id of g.related?.events ?? []) if (!eventIds.has(id)) errors.push(`${w}: related event "${id}" doesn't exist`);
  if (!isDate(g.verifiedOn)) errors.push(`${w}: verifiedOn must be YYYY-MM-DD`);
}
// 名詞分組與研討會 / Glossary groups and conferences
const groupIds = new Set(load('glossary-groups.json').map((g) => g.id));
for (const g of load('glossary-groups.json')) {
  checkText(`glossary-groups.json#${g.id}.name`, g.name);
  checkText(`glossary-groups.json#${g.id}.desc`, g.desc);
}
for (const g of glossary) if (!groupIds.has(g.group)) errors.push(`glossary.json#${g.id}: unknown group "${g.group}"`);
for (const c of load('conferences.json')) {
  const w = `conferences.json#${c.id}`;
  if (!c.name) errors.push(`${w}: missing name`);
  if (!isDate(c.start) || !isDate(c.end)) errors.push(`${w}: start and end must be YYYY-MM-DD`);
  else if (c.end < c.start) errors.push(`${w}: end is before start`);
  checkText(`${w}.location`, c.location);
  if (c.note) checkText(`${w}.note`, c.note);
  if (c.cfp) {
    if (!isDate(c.cfp.date)) errors.push(`${w}.cfp: date must be YYYY-MM-DD`);
    checkText(`${w}.cfp.label`, c.cfp.label);
  }
  if (!Array.isArray(c.groups) || c.groups.length === 0) errors.push(`${w}: needs at least one group`);
  for (const id of c.groups ?? []) if (!groupIds.has(id)) errors.push(`${w}: unknown group "${id}"`);
  checkUrl(w, c.source?.url);
  if (typeof c.official !== 'boolean') errors.push(`${w}: official must be true or false`);
  if (!isDate(c.verifiedOn)) errors.push(`${w}: verifiedOn must be YYYY-MM-DD`);
}

for (const g of glossary) for (const id of g.seeAlso ?? []) if (!termIds.has(id)) errors.push(`glossary.json#${g.id}: seeAlso "${id}" doesn't exist`);
for (const n of load('news.json')) for (const id of n.terms ?? []) if (!termIds.has(id)) errors.push(`news.json#${n.id}: term "${id}" doesn't exist`);
for (const e of load('events.json')) for (const id of e.terms ?? []) if (!termIds.has(id)) errors.push(`events.json#${e.id}: term "${id}" doesn't exist`);

// CISA KEV（由排程自動同步，外部資料）/ CISA KEV (synced on a schedule; external data)
const kev = load('kev.json');
checkUrl('kev.json.sourceUrl', kev.sourceUrl);
if (!Array.isArray(kev.items)) errors.push('kev.json: items must be an array');
if (kev.dateReleased !== null && Number.isNaN(Date.parse(kev.dateReleased))) errors.push('kev.json: dateReleased is not a date');
for (const [i, v] of (kev.items ?? []).entries()) {
  const w = `kev.json.items[${i}]`;
  if (!/^CVE-\d{4}-\d{4,}$/.test(v.cve ?? '')) errors.push(`${w}: invalid CVE id`);
  if (!isDate(v.dateAdded)) errors.push(`${w}: dateAdded must be YYYY-MM-DD`);
  if (v.dueDate !== null && !isDate(v.dueDate)) errors.push(`${w}: dueDate must be YYYY-MM-DD or null`);
  if (typeof v.ransomware !== 'boolean') errors.push(`${w}: ransomware must be true or false`);
  for (const k of ['vendor', 'product', 'name', 'action']) {
    if (typeof v[k] !== 'string' || v[k].length > 400) errors.push(`${w}: ${k} must be a string of at most 400 characters`);
  }
}

// GitHub 套件漏洞公告（由排程自動同步，外部資料）/ GitHub advisories (synced on a schedule; external data)
const ghsa = load('ghsa.json');
checkUrl('ghsa.json.sourceUrl', ghsa.sourceUrl);
checkUrl('ghsa.json.licenseUrl', ghsa.licenseUrl);
if (!Array.isArray(ghsa.items)) errors.push('ghsa.json: items must be an array');
for (const [i, v] of (ghsa.items ?? []).entries()) {
  const w = `ghsa.json.items[${i}]`;
  if (!/^GHSA(-[23456789cfghjmpqrvwx]{4}){3}$/.test(v.ghsa ?? '')) errors.push(`${w}: invalid GHSA id`);
  if (v.cve !== null && !/^CVE-\d{4}-\d{4,}$/.test(v.cve ?? '')) errors.push(`${w}: cve must be a CVE id or null`);
  if (!['critical', 'high'].includes(v.severity)) errors.push(`${w}: unknown severity "${v.severity}"`);
  if (v.cvss !== null && (typeof v.cvss !== 'number' || v.cvss < 0 || v.cvss > 10)) errors.push(`${w}: cvss must be 0–10 or null`);
  if (!isDate(v.published)) errors.push(`${w}: published must be YYYY-MM-DD`);
  if (typeof v.summary !== 'string' || v.summary.length > 200) errors.push(`${w}: summary must be a string of at most 200 characters`);
  if (typeof v.ecosystem !== 'string' || !v.ecosystem) errors.push(`${w}: missing ecosystem`);
  if (!Array.isArray(v.packages) || v.packages.length === 0) errors.push(`${w}: needs at least one package`);
  if (!Array.isArray(v.patched)) errors.push(`${w}: patched must be an array`);
}

// 版本與支援期限（由排程自動同步，外部資料）/ Versions and support dates (synced on a schedule; external data)
const eol = load('eol.json');
checkUrl('eol.json.sourceUrl', eol.sourceUrl);
if (!Array.isArray(eol.products)) errors.push('eol.json: products must be an array');
for (const p of eol.products ?? []) {
  const w = `eol.json#${p.id}`;
  if (!/^[a-z0-9-]+$/.test(p.id ?? '')) errors.push(`${w}: invalid product id`);
  if (typeof p.label !== 'string' || !p.label) errors.push(`${w}: missing label`);
  checkUrl(w, p.url);
  if (!Array.isArray(p.cycles) || p.cycles.length === 0) errors.push(`${w}: needs at least one release cycle`);
  for (const [i, c] of (p.cycles ?? []).entries()) {
    if (typeof c.cycle !== 'string' || !c.cycle) errors.push(`${w}.cycles[${i}]: missing cycle`);
    if (c.eol !== null && !isDate(c.eol)) errors.push(`${w}.cycles[${i}]: eol must be YYYY-MM-DD or null`);
    if (c.latestDate !== null && !isDate(c.latestDate)) errors.push(`${w}.cycles[${i}]: latestDate must be YYYY-MM-DD or null`);
    if (typeof c.lts !== 'boolean') errors.push(`${w}.cycles[${i}]: lts must be true or false`);
  }
}

// 技術動態：來源設定與自動同步的 RSS 資料 / Dev feeds: source config and the auto-synced RSS data
const feedCfg = load('feed-sources.json');
const feedGroups = new Set((feedCfg.groups ?? []).map((g) => g.id));
const feedInterests = new Set((feedCfg.interests ?? []).map((i) => i.id));
const feedSourceIds = new Set();
for (const g of feedCfg.groups ?? []) checkText(`feed-sources.json#${g.id}.name`, g.name);
for (const i of feedCfg.interests ?? []) {
  checkText(`feed-sources.json#${i.id}.name`, i.name);
  if (!Array.isArray(i.keywords) || i.keywords.length === 0) errors.push(`feed-sources.json#${i.id}: needs at least one keyword`);
}
for (const x of feedCfg.sources ?? []) {
  const w = `feed-sources.json#${x.id}`;
  if (!/^[a-z0-9-]+$/.test(x.id ?? '')) errors.push(`${w}: id must use lowercase letters, digits and hyphens`);
  if (feedSourceIds.has(x.id)) errors.push(`${w}: duplicate id`);
  feedSourceIds.add(x.id);
  if (!x.name) errors.push(`${w}: missing name`);
  if (!feedGroups.has(x.group)) errors.push(`${w}: unknown group "${x.group}"`);
  if (!['en', 'zh-TW'].includes(x.lang)) errors.push(`${w}: lang must be "en" or "zh-TW"`);
  if (!['all', 'filter'].includes(x.mode)) errors.push(`${w}: mode must be "all" or "filter"`);
  checkUrl(`${w}.feedUrl`, x.feedUrl);
  checkUrl(`${w}.siteUrl`, x.siteUrl);
}
const feedData = load('feeds.json');
if (!Array.isArray(feedData.sources)) errors.push('feeds.json: sources must be an array');
const checkFeedItem = (w, it) => {
  if (typeof it.title !== 'string' || !it.title.trim() || it.title.length > 200) errors.push(`${w}: title must be a non-empty string of at most 200 characters`);
  checkUrl(w, it.url);
  if (it.date !== null && !isDate(it.date)) errors.push(`${w}: date must be YYYY-MM-DD or null`);
  if (!Array.isArray(it.matches) || it.matches.some((m) => !feedInterests.has(m))) errors.push(`${w}: matches must list known interest ids`);
};
for (const s of feedData.sources ?? []) {
  const w = `feeds.json#${s.id}`;
  if (!feedSourceIds.has(s.id)) errors.push(`${w}: source isn't listed in feed-sources.json`);
  for (const [i, it] of (s.items ?? []).entries()) checkFeedItem(`${w}.items[${i}]`, it);
  for (const [i, it] of (s.more ?? []).entries()) checkFeedItem(`${w}.more[${i}]`, it);
  if (s.failing !== undefined && typeof s.failing !== 'boolean') errors.push(`${w}: failing must be true or false`);
}

// 查證日期不可晚於今天（容許台灣與 UTC 的時差）/ Verification dates can't be in the future (allowing for Taiwan vs UTC)
const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
const meta = load('meta.json');
if (!isDate(meta.verifiedOn)) errors.push('meta.json: verifiedOn must be YYYY-MM-DD');
else if (meta.verifiedOn > tomorrow) errors.push(`meta.json: verifiedOn ${meta.verifiedOn} is in the future`);
for (const k of ['staleAfterDays', 'developingStaleAfterDays', 'kevStaleAfterDays', 'feedStaleAfterDays']) {
  if (!Number.isInteger(meta[k]) || meta[k] < 1) errors.push(`meta.json: ${k} must be a positive integer`);
}
for (const e of load('events.json')) {
  if (isDate(e.verifiedOn) && e.verifiedOn > tomorrow) errors.push(`events.json#${e.id}: verifiedOn ${e.verifiedOn} is in the future`);
}

if (errors.length) {
  console.error(`Data check failed (${errors.length}):\n- ` + errors.join('\n- '));
  process.exit(1);
}
console.log('Data check passed.');
