// 海角网（免费） v1.0.3（i短剧 idj1 版，天天更新，成人源 adult:true）
// 数据源：海角网公开站：分类/搜索/详情，页面 DPlayer HLS 直连。列表每次打开实时拉取（缓存最多 10 分钟）。
// 只播公开内容：需登录/付费/权益的内容不破解。播放内核保持「自动」。
// 详情线路名带 v1.0.3 才是新版。
const CFG = {"slug": "haijiao", "name": "海角网（免费）", "engine": "html", "base": "https://haijiaowang.com", "mode": "haijiao", "api": "", "streamReferer": "", "linkRe": "href=[\"\\'](/archives/\\d+/)", "searchUrl": "/search_contents/{kw}/", "cats": [{"id": "home", "name": "最新", "url": "/page/{page}/"}, {"id": "hjyc", "name": "原创", "url": "/category/hjyc/"}, {"id": "hjll", "name": "伦理", "url": "/category/hjll/"}, {"id": "hjcg", "name": "吃瓜", "url": "/category/hjcg/"}]};
const NAME = CFG.name;
const VER = 'v1.0.3';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const TTL = 10 * 60 * 1000;

function clean(s) {
  return String(s === undefined || s === null ? '' : s)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(Number(n)); })
    .replace(/\s+/g, ' ').trim();
}
function qs(obj) {
  const parts = [];
  Object.keys(obj).forEach(function (k) {
    if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '')
      parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(obj[k]));
  });
  return parts.join('&');
}
function abs(uri, base) {
  uri = String(uri || '').trim().replace(/\\\//g, '/');
  if (!uri) return base || (CFG.base + '/');
  if (/^https?:\/\//i.test(uri)) return uri;
  const m = String(base || CFG.base).match(/^(https?:\/\/[^/]+)(\/[^?#]*)?/i);
  if (!m) return uri;
  if (uri.indexOf('//') === 0) return m[1].split(':')[0] + ':' + uri;
  if (uri.charAt(0) === '/') return m[1] + uri;
  const dir = (m[2] || '/').replace(/[^/]*$/, '');
  const out = [];
  (dir + uri).split('/').forEach(function (seg) {
    if (seg === '..') out.pop(); else if (seg !== '.') out.push(seg);
  });
  return m[1] + out.join('/');
}
function b64decode(input) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const s = String(input || '').replace(/[^A-Za-z0-9+/=]/g, '');
  let out = '';
  for (let i = 0; i < s.length; i += 4) {
    const a = chars.indexOf(s.charAt(i));
    const b = chars.indexOf(s.charAt(i + 1));
    const c = s.charAt(i + 2) === '=' ? -1 : chars.indexOf(s.charAt(i + 2));
    const d = s.charAt(i + 3) === '=' ? -1 : chars.indexOf(s.charAt(i + 3));
    if (a < 0 || b < 0) break;
    out += String.fromCharCode((a << 2) | (b >> 4));
    if (c >= 0) out += String.fromCharCode(((b & 15) << 4) | (c >> 2));
    if (d >= 0) out += String.fromCharCode(((c & 3) << 6) | d);
  }
  return out;
}
// ---- 缓存（host.storage，≤10 分钟，失败回退旧缓存）----
function cacheKey(s) {
  let h = 5381; const str = CFG.slug + ':' + String(s);
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return 'hg3_' + CFG.slug + '_' + h.toString(36) + '_' + str.length;
}
function cacheRead(key) {
  try {
    const c = host.storage.get(cacheKey(key));
    if (!c) return null;
    const o = typeof c === 'string' ? JSON.parse(c) : c;
    return (o && o.data !== undefined) ? o : null;
  } catch (e) { return null; }
}
function cacheWrite(key, data) {
  try { host.storage.set(cacheKey(key), JSON.stringify({ t: Date.now(), data: data })); } catch (e) {}
}
async function cached(key, loader) {
  const hit = cacheRead(key);
  if (hit && Date.now() - hit.t < TTL) return hit.data;
  try {
    const data = await loader();
    cacheWrite(key, data);
    return data;
  } catch (e) {
    if (hit) return hit.data;
    throw e;
  }
}
// ---- 请求 ----
async function req(url, opts) {
  opts = opts || {};
  const headers = { 'User-Agent': UA, 'Accept': opts.accept || 'text/html,application/json,*/*' };
  if (opts.referer !== null) headers['Referer'] = opts.referer || (CFG.base + '/');
  if (opts.headers) Object.keys(opts.headers).forEach(function (k) { headers[k] = opts.headers[k]; });
  const r = await __reqFallback({
    url: url, method: opts.method || 'GET', timeout: opts.timeout || 10000,
    headers: headers, body: opts.body, cookies: opts.cookies
  });
  const status = Number(r && r.status) || 0;
  const body = (r && (r.body !== undefined ? r.body : (r.text !== undefined ? r.text : r.data))) || '';
  return { status: status, body: typeof body === 'string' ? body : JSON.stringify(body), url: (r && r.url) || url };
}
async function getText(url, opts) {
  const r = await req(url, opts);
  if (r.status < 200 || r.status >= 400)
    throw host.error('E_NETWORK', NAME + ' 请求失败 HTTP ' + r.status + '，稍后再试');
  return r.body;
}
async function getJson(url, opts) {
  const text = await getText(url, opts);
  try { return JSON.parse(text); }
  catch (e) { throw host.error('E_PARSE', NAME + ' 接口返回异常，稍后再试'); }
}
async function postJson(url, data, opts) {
  opts = opts || {};
  opts.method = 'POST';
  opts.headers = { 'Content-Type': 'application/json' };
  opts.body = JSON.stringify(data || {});
  const text = await getText(url, opts);
  try { return JSON.parse(text); }
  catch (e) { throw host.error('E_PARSE', NAME + ' 接口返回异常，稍后再试'); }
}
// ---- 播放流构造：https 直连优先；http 清单内联；http 单文件内联单分片 ----
function streamHeaders() { return { 'User-Agent': UA, 'Referer': CFG.streamReferer || (CFG.base + '/'), 'Accept': '*/*' }; }
async function inlinePlaylist(url) {
  const text = await getText(url, { timeout: 10000 });
  if (text.indexOf('#EXTM3U') !== 0) throw new Error('清单拉取失败');
  let segs = 0;
  const out = text.replace(/\r/g, '').split('\n').map(function (line) {
    const t = line.trim();
    if (!t) return line;
    if (t.charAt(0) === '#')
      return line.replace(/URI="([^"]+)"/g, function (_, u) { return 'URI="' + abs(u, url) + '"'; });
    segs++;
    return abs(t, url);
  });
  if (!segs) throw new Error('清单无分片');
  return out.join('\n');
}
async function makeStream(name, url) {
  url = abs(url, CFG.base + '/');
  if (!/^https?:\/\//i.test(url)) throw new Error('播放地址异常');
  const pm = url.match(/^https?:\/\/[^/:]+:(\d+)(\/|$)/i);
  if (pm && pm[1] !== '443' && pm[1] !== '80') throw new Error('播放地址带非标准端口 :' + pm[1]);
  const isHls = /\.m3u8(\?|#|$)/i.test(url);
  const isFlv = /\.flv(\?|#|$)/i.test(url);
  if (/^https:\/\//i.test(url))
    return { name: name, url: url, format: isHls ? 'hls' : (isFlv ? 'video/x-flv' : 'mp4'), headers: streamHeaders() };
  if (isHls) {
    const manifest = await inlinePlaylist(url);
    return { name: name, url: CFG.base + '/', format: 'hls', hlsManifest: manifest, headers: streamHeaders() };
  }
  return {
    name: name, url: CFG.base + '/', format: 'hls',
    hlsManifest: '#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:3600\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:3600.0,\n' + url + '\n',
    headers: streamHeaders()
  };
}
function item(id, title, cover, remarks, tags, author, desc) {
  return {
    id: String(id), title: clean(title) || String(id),
    cover: cover ? abs(cover, CFG.base + '/') : '',
    coverHeaders: cover ? { 'User-Agent': UA, 'Referer': CFG.base + '/' } : undefined,
    author: author || '', desc: clean(desc || '').slice(0, 200),
    tags: (tags || []).slice(0, 6), remarks: clean(remarks || '').slice(0, 56)
  };
}
function pageResult(items, page, hasMore) {
  return { items: items, page: page, hasMore: !!hasMore, nextOffset: page + 1 };
}
function detailResult(title, cover, desc, tags, lines, author) {
  const first = lines[0] ? lines[0].episodes.length : 0;
  return {
    title: clean(title), cover: cover ? abs(cover, CFG.base + '/') : '',
    coverHeaders: cover ? { 'User-Agent': UA, 'Referer': CFG.base + '/' } : undefined,
    author: author || '',
    description: clean(desc || '').slice(0, 800),
    desc: (clean(desc || '') + '\n\n线路名带 ' + VER + ' 才是新版；播放内核保持「自动」').slice(0, 1500),
    tags: (tags || []).slice(0, 8), totalEps: first,
    episodeLabel: first > 1 ? ('共' + first + '集') : '长视频',
    lines: lines
  };
}
function lineLabel(i, label, count) {
  return '线路' + (i + 1) + '·' + label + (count > 1 ? '·' + count + '集' : '') + ' ' + VER;
}
// ================= MacCMS 接口 =================
async function maccmsList(params) {
  const j = await getJson(CFG.base + '/api.php/provide/vod/?' + qs(params));
  return j;
}
function maccmsItem(v) {
  const remarks = [v.vod_remarks, v.vod_year, v.type_name].filter(Boolean).join(' · ');
  return item(v.vod_id, v.vod_name, v.vod_pic, remarks, [v.type_name].filter(Boolean), v.vod_actor, v.vod_content);
}
async function maccmsHome() {
  const j = await cached('home', function () { return maccmsList({ ac: 'detail', pg: 1 }); });
  return (j.list || []).map(maccmsItem);
}
async function maccmsCategory(catId, page) {
  const params = { ac: 'detail', pg: page };
  if (catId && catId !== 'all') params.t = catId;
  const j = await cached('cat:' + catId + ':' + page, function () { return maccmsList(params); });
  return pageResult((j.list || []).map(maccmsItem), page, page < (Number(j.pagecount) || 1));
}
async function maccmsSearch(kw, page) {
  const j = await cached('search:' + kw + ':' + page, function () {
    return maccmsList({ ac: 'detail', wd: kw, pg: page });
  });
  return pageResult((j.list || []).map(maccmsItem), page, page < (Number(j.pagecount) || 1));
}
function maccmsLines(v) {
  const froms = String(v.vod_play_from || '').split('$$$');
  const urls = String(v.vod_play_url || '').split('$$$');
  const lines = [];
  urls.forEach(function (group, gi) {
    const eps = [];
    group.split('#').forEach(function (part) {
      const seg = part.split('$');
      const url = seg.length > 1 ? seg.slice(1).join('$') : seg[0];
      if (/^https?:\/\//i.test(url.trim()))
        eps.push({ name: clean(seg.length > 1 ? seg[0] : '') || ('第' + (eps.length + 1) + '集'), url: url.trim() });
    });
    if (eps.length) lines.push({ label: clean(froms[gi] || ('线路' + (gi + 1))), eps: eps });
  });
  lines.sort(function (a, b) { return b.eps.length - a.eps.length; });
  return lines;
}
async function maccmsDetail(id) {
  const j = await cached('detail:' + id, function () { return maccmsList({ ac: 'detail', ids: id }); });
  const v = (j.list || [])[0];
  if (!v) throw host.error('E_PARSE', NAME + ' 内容不存在，换一部试试');
  const lines = maccmsLines(v);
  if (!lines.length) throw host.error('E_PARSE', NAME + ' 该内容暂无公开播放线路');
  return detailResult(v.vod_name, v.vod_pic, v.vod_content, [v.type_name].filter(Boolean),
    lines.map(function (l, li) {
      return {
        name: lineLabel(li, l.label, l.eps.length),
        episodes: l.eps.map(function (ep, ei) {
          return { id: 'm:' + id + ':' + li + ':' + ei, name: ep.name };
        })
      };
    }), v.vod_actor);
}
async function maccmsPlay(epId) {
  const parts = epId.split(':');
  const j = await cached('detail:' + parts[1], function () { return maccmsList({ ac: 'detail', ids: parts[1] }); });
  const v = (j.list || [])[0];
  const lines = v ? maccmsLines(v) : [];
  const streams = [];
  const order = [Number(parts[2]) || 0];
  lines.forEach(function (_, i) { if (i !== order[0]) order.push(i); });
  for (let oi = 0; oi < order.length && streams.length < 2; oi++) {
    const l = lines[order[oi]];
    const ep = l && l.eps[Math.min(Number(parts[3]) || 0, l.eps.length - 1)];
    if (!ep) continue;
    try { streams.push(await makeStream(l.label + '线路 ' + VER, ep.url)); } catch (e) {}
  }
  if (!streams.length) throw host.error('E_NETWORK', NAME + ' 这一集解析失败，换条线路或稍后再试');
  return { streams: streams };
}
// ================= HTML 站点 =================
function attr(tag, name) {
  const m = String(tag).match(new RegExp(name + '\\s*=\\s*["\']([^"\']+)["\']', 'i'));
  return m ? m[1] : '';
}
function parseCards(html, linkRe) {
  const re = new RegExp(linkRe, 'gi');
  const seen = {}, out = [];
  let m;
  while ((m = re.exec(html)) !== null && out.length < 60) {
    const href = m[1];
    if (!href || seen[href]) continue;
    const win = html.slice(m.index, m.index + 1800);
    const imgTag = (win.match(/<img[^>]+>/i) || [''])[0];
    let cover = attr(imgTag, 'data-src') || attr(imgTag, 'data-original') ||
      attr(imgTag, 'data-poster') || attr(win, 'data-poster') || attr(imgTag, 'src');
    if (/blank\.gif|placeholder|data:image/i.test(cover)) cover = attr(imgTag, 'data-src') || '';
    let title = attr(m[0], 'title') || attr(imgTag, 'alt') || attr(win, 'title');
    if (!title) {
      const texts = [];
      win.replace(/>([^<]{4,120})</g, function (_, t) {
        t = clean(t);
        if (t && !/^\d+:\d+$/.test(t)) texts.push(t);
        return _;
      });
      texts.sort(function (a, b) { return b.length - a.length; });
      title = texts[0] || '';
    }
    if (!title) continue;
    if (/公告|最新入口|回家路|防失联|地址发布|最新地址|备用地址|永久地址|官方通知|站点通知|招募|投稿赚|活动规则|夺宝大奖|年终夺宝|狂欢重磅开启|内容招募/.test(clean(title))) continue; // 纯公告/入口帖无视频，列表过滤
    seen[href] = 1;
    const dur = (win.match(/(\d{1,2}:\d{2}(?::\d{2})?)/) || [])[1] || '';
    out.push(item(encodeURIComponent(href), title, cover, /图文|图集|图片帖/.test(clean(title)) ? '图文/公告' : dur, []));
  }
  return out;
}
function fillUrl(tpl, page, kw) {
  tpl = tpl.replace(/\{popular\}/g, page === 1 ? '' : 'popular-' + page);
  return tpl.replace(/\{page0\}/g, String(Math.max(0, page - 1)))
    .replace(/\{page\}/g, String(page))
    .replace(/\{kw\}/g, encodeURIComponent(kw || ''));
}
async function htmlList(tpl, page, kw) {
  const url = abs(fillUrl(tpl, page, kw), CFG.base + '/');
  const html = await cached('list:' + url, function () { return getText(url); });
  if (CFG.mode === 'xhamster') return parseXhamster(html);
  const items = parseCards(html, CFG.linkRe);
  if (CFG.mode === 'direct') items.forEach(function (it) {
    it.id = it.id + '|' + encodeURIComponent(it.title);
  });
  if (!items.length && page === 1)
    throw host.error('E_PARSE', NAME + ' 列表为空或站点结构变化，稍后再试');
  return items;
}
function parseXhamster(html) {
  const out = [], seen = {};
  const re = /"pageURL":"(https:\/\/xhamster\.com\/videos\/[^"]+)","thumbURL":"([^"]+)"[^}]*?"duration":(\d+)[^}]*?"title":"([^"]+)"/g;
  let m;
  const re2 = /"title":"([^"]+)","thumbId":\d+,"videoType":"[^"]*","pageURL":"(https:\/\/xhamster\.com\/videos\/[^"]+)","thumbURL":"([^"]+)"/g;
  while ((m = re2.exec(html)) !== null && out.length < 60) {
    if (seen[m[2]]) continue;
    seen[m[2]] = 1;
    out.push(item(encodeURIComponent(m[2]), m[1].replace(/\\u0026/g, '&'), m[3].replace(/\\\//g, '/'), '', []));
  }
  if (!out.length) return parseCards(html, CFG.linkRe);
  return out;
}
function og(html, prop) {
  const m = html.match(new RegExp('<meta[^>]+property=["\']og:' + prop + '["\'][^>]+content=["\']([^"\']+)', 'i')) ||
    html.match(new RegExp('<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:' + prop + '["\']', 'i'));
  return m ? clean(m[1]) : '';
}
function extractStreams(html, detailUrl) {
  const mode = CFG.mode;
  const urls = [];
  function push(u, label) {
    u = abs(String(u || '').replace(/\\\//g, '/'), detailUrl);
    if (/^https?:\/\//i.test(u) && !urls.some(function (x) { return x.url === u; }))
      urls.push({ url: u, label: label || '直连' });
  }
  if (mode === 'pornhub') {
    const found = [];
    const re = /"height":(\d+)[^}]*?"format":"(\w+)","videoUrl":"([^"]+)"/g;
    let m;
    while ((m = re.exec(html)) !== null)
      found.push({ height: Number(m[1]) || 0, format: m[2], url: m[3] });
    found.sort(function (a, b) {
      const ah = a.format === 'hls' ? 0 : 1, bh = b.format === 'hls' ? 0 : 1;
      return ah !== bh ? ah - bh : b.height - a.height;
    });
    found.forEach(function (d) { push(d.url, (d.height ? d.height + 'P' : 'HLS')); });
  } else if (mode === 'xnxx') {
    let m;
    const re = /html5player\.setVideo(?:UrlHigh|UrlLow|HLS)\('([^']+)'\)/g;
    while ((m = re.exec(html)) !== null) push(m[1], /HLS/.test(m[0]) ? 'HLS' : 'MP4');
  } else if (mode === 'xhamster') {
    let m;
    const re = /https:\/\/video[^\s"'<>]+\.m3u8[^\s"'<>]*/g;
    while ((m = re.exec(html)) !== null) push(m[0], 'HLS');
  } else if (mode === 'kissjav') {
    const m = html.match(/video_url:\s*'([^']+)'/);
    if (m) push(b64decode(m[1]), 'MP4');
    const mh = html.match(/video_url_hd:\s*'([^']+)'/);
    if (mh && mh[1] !== 'MQ==') push(b64decode(mh[1]), 'HD');
  } else if (mode === 'haijiao') {
    const re = /"video"\s*:\s*\{\s*"url"\s*:\s*"([^"]+)"/g;
    let m;
    while ((m = re.exec(html)) !== null) push(m[1], 'HLS');
  } else if (mode === 'empflix') {
    const re = /<source[^>]+src="([^"]+\.mp4[^"]*)"[^>]*?(?:size="(\d+)")?/gi;
    let m;
    const found = [];
    while ((m = re.exec(html)) !== null) found.push({ u: m[1], size: Number(m[2]) || 0 });
    found.sort(function (a, b) { return b.size - a.size; });
    found.forEach(function (f) { push(f.u, f.size ? f.size + 'P' : 'MP4'); });
  }
  if (!urls.length) {
    const re = /https?:\/\/[^\s"'<>\\]+\.(?:m3u8|mp4)(?:\?[^\s"'<>\\]*)?/gi;
    let m;
    while ((m = re.exec(html.replace(/\\\//g, '/'))) !== null && urls.length < 6) {
      const u = m[0];
      if (/preview|trailer|thumb|sprite|_tr\.mp4|mozaique/i.test(u)) continue;
      push(u, /\.m3u8/i.test(u) ? 'HLS' : 'MP4');
    }
  }
  return urls;
}
function unpackPacked(html) {
  const m = html.match(/eval\(function\(p,a,c,k,e,d\)[\s\S]*?\}\('([\s\S]*?)',(\d+),(\d+),'([^']*)'\.split\('\|'\)/);
  if (!m) return '';
  let p = m[1];
  const a = Number(m[2]), c = Number(m[3]);
  const k = m[4].split('|');
  for (let i = c - 1; i >= 0; i--) {
    if (k[i]) p = p.replace(new RegExp('\\b' + i.toString(a) + '\\b', 'g'), k[i]);
  }
  return p;
}
async function htmlDetail(id) {
  if (CFG.mode === 'direct') {
    const parts = id.split('|');
    const title = parts[1] ? decodeURIComponent(parts[1]) : NAME;
    return detailResult(title, '', '', [],
      [{ name: lineLabel(0, '直连', 1), episodes: [{ id: 'h:' + id, name: '正片' }] }]);
  }
  const href = decodeURIComponent(id);
  const url = abs(href, CFG.base + '/');
  const html = await cached('detail:' + url, function () { return getText(url); });
  const title = og(html, 'title') || clean((html.match(/<title[^>]*>([^<]+)/i) || [])[1] || '') || NAME;
  const cover = og(html, 'image');
  let streams = extractStreams(html, url);
  if (CFG.mode === 'direct') streams = [{ url: url, label: '直连' }];
  if (CFG.mode === 'fans') {
    streams = extractStreams(html, url).filter(function (s) { return /twimg\.com/.test(s.url); });
  }
  if (CFG.mode === 'sexkbj' && /\/embed\//.test(html)) streams = [{ url: url, label: 'HLS' }];
  if (!streams.length && CFG.mode !== 'lx')
    throw host.error('E_PARSE', NAME + ' 该内容暂无公开播放地址，换一部试试');
  const lines = [{
    name: lineLabel(0, '直连', 1),
    episodes: [{ id: 'h:' + id, name: '正片' }]
  }];
  return detailResult(title, cover, og(html, 'description'), [], lines);
}
async function htmlPlay(epId) {
  const id = epId.slice(2).split('|')[0];
  const href = decodeURIComponent(id);
  const url = abs(href, CFG.base + '/');
  if (CFG.mode === 'direct') {
    return { streams: [await makeStream('直连线路 ' + VER, url)] };
  }
  // 每次播放现拉详情页，签名地址不复用旧的
  const html = await getText(url);
  let found = extractStreams(html, url);
  if (CFG.mode === 'fans')
    found = found.filter(function (s) { return /twimg\.com/.test(s.url); });
  if (CFG.mode === 'sexkbj') {
    const em = html.match(/<iframe[^>]+src=["']([^"']+\/embed\/[^"']+)["']/i);
    if (em) {
      const embedUrl = abs(em[1], url);
      const embedHtml = await getText(embedUrl, { referer: url });
      const unpacked = unpackPacked(embedHtml);
      found = extractStreams(unpacked || embedHtml, embedUrl);
    }
  }
  if (CFG.mode === 'lx') {
    const slug = (html.match(/var slug\s*=\s*"([^"]+)"/) || [])[1] ||
      url.replace(/\/$/, '').split('/').pop();
    const t = (html.match(/var t\s*=\s*(\d+)/) || [])[1] || '';
    const n = (html.match(/var n\s*=\s*"([^"]+)"/) || [])[1] || '';
    const apiUrl = CFG.base + '/api/play/' + encodeURIComponent(slug) +
      '?t=' + encodeURIComponent(t) + '&n=' + encodeURIComponent(n);
    const text = await getText(apiUrl, { referer: url });
    if (text.indexOf('#EXTM3U') === 0) {
      const manifest = text.replace(/\r/g, '').split('\n').map(function (line) {
        const s = line.trim();
        if (!s) return line;
        if (s.charAt(0) === '#')
          return line.replace(/URI="([^"]+)"/g, function (_, u) { return 'URI="' + abs(u, apiUrl) + '"'; });
        return abs(s, apiUrl);
      }).join('\n');
      return { streams: [{ name: 'HLS线路 ' + VER, url: CFG.base + '/', format: 'hls',
        hlsManifest: manifest, headers: streamHeaders() }] };
    }
    let j = null;
    try { j = JSON.parse(text); } catch (e2) {}
    const playUrl = j && (j.url || j.play_url || j.hls || (j.data && (j.data.url || j.data.play_url))) || '';
    if (playUrl) found = [{ url: playUrl, label: 'HLS' }];
  }
  const streams = [];
  for (let i = 0; i < found.length && streams.length < 2; i++) {
    try { streams.push(await makeStream(found[i].label + '线路 ' + VER, found[i].url)); } catch (e) {}
  }
  if (!streams.length) throw host.error('E_NETWORK', NAME + ' 播放地址解析失败，换一部或稍后再试');
  return { streams: streams };
}
// ================= KVS 接口（HDZog/VJAV） =================
function kvsDecode(s) {
  const map = { 'А': 'A', 'В': 'B', 'Е': 'E', 'К': 'K', 'М': 'M', 'Н': 'H', 'О': 'O', 'Р': 'P', 'С': 'C', 'Т': 'T', 'Х': 'X', ',': '/', '~': '=' };
  let x = '';
  String(s || '').split('').forEach(function (ch) { x += map[ch] || ch; });
  return b64decode(x);
}
async function kvsList(sort, page, kw) {
  let url;
  if (kw) {
    url = CFG.base + '/api/videos2.php?params=86400/str/relevance/60/search..' + page + '.all...&s=' + encodeURIComponent(kw);
  } else {
    url = CFG.base + '/api/json/videos2/86400/str/' + sort + '/60/..' + page + '.all...json';
  }
  const j = await cached('kvs:' + url, function () { return getJson(url); });
  const videos = (j.videos || []).filter(function (v) { return String(v.is_private) !== '1'; });
  const items = videos.map(function (v) {
    const mins = Math.round((Number(v.duration) || 0) / 60);
    return item(v.video_id, v.title, v.scr, mins ? mins + '分钟' : '',
      String(v.categories || '').split(',').slice(0, 3), v.display_name || v.username, v.description);
  });
  return pageResult(items, page, page < (Number(j.pages) || 1));
}
async function kvsDetail(id) {
  const vid = Number(id) || 0;
  const bucket = (1000000 * Math.floor(vid / 1000000)) + '/' + (1000 * Math.floor(vid / 1000));
  const j = await cached('kvsdetail:' + id, function () {
    return getJson(CFG.base + '/api/json/video/86400/' + bucket + '/' + vid + '.json');
  });
  const v = j.video || {};
  if (!v.video_id) throw host.error('E_PARSE', NAME + ' 内容不存在，换一部试试');
  return detailResult(v.title, v.scr || '', v.description, String(v.categories || '').split(',').slice(0, 4),
    [{ name: lineLabel(0, '直连', 1), episodes: [{ id: 'k:' + id, name: '正片' }] }],
    v.display_name || v.username);
}
async function kvsPlay(epId) {
  const vid = epId.slice(2);
  const j = await getJson(CFG.base + '/api/videofile.php?video_id=' + encodeURIComponent(vid) + '&lifetime=864000');
  const files = Array.isArray(j) ? j : [];
  const streams = [];
  for (let i = 0; i < files.length && streams.length < 2; i++) {
    const path = kvsDecode(files[i].video_url);
    if (!path) continue;
    try {
      streams.push(await makeStream((files[i].format || 'MP4').replace(/^\./, '').toUpperCase() + '线路 ' + VER,
        abs(path, CFG.base + '/')));
    } catch (e) {}
  }
  if (!streams.length) throw host.error('E_NETWORK', NAME + ' 播放地址解析失败，稍后再试');
  return { streams: streams };
}
// ================= 自有 JSON 接口（AV01/本色/心动/Eporner+RedGifs） =================
async function apiList(catId, page, kw) {
  if (CFG.mode === 'av01') {
    const j = await cached('av01:' + catId + ':' + page + ':' + (kw || ''), function () {
      if (kw) return postJson(CFG.base + '/api/v1/videos/complex_search', { query: kw, page: page });
      return getJson(CFG.base + '/api/v1/videos/types/' + catId + '?page=' + page);
    });
    const items = (j.videos || []).map(function (v) {
      const cover = v.storage_base ? ('https://static.av01.tv' + v.storage_base + '/cover.jpg') : '';
      const remarks = [v.dvd_id, v.duration ? Math.round(v.duration / 60) + '分钟' : ''].filter(Boolean).join(' · ');
      return item(v.id, v.title, cover, remarks,
        (v.tags || []).map(function (t) { return t.name; }).slice(0, 3),
        (v.actresses || []).map(function (a) { return a.name || a; }).slice(0, 3).join(' / '), v.description);
    });
    const pag = j.pagination || {};
    return pageResult(items, page, page < (Number(pag.total_pages || pag.last_page) || (items.length >= 20 ? page + 1 : page)));
  }
  if (CFG.mode === 'bsex') {
    const params = { page: page };
    if (kw) params.search = kw;
    if (catId && catId !== 'latest') params.category_id = catId;
    const j = await cached('bsex:' + qs(params), function () {
      return getJson(CFG.base + '/api/videos?' + qs(params));
    });
    const items = (j.data || []).map(function (v) {
      return item(v.id, v.title, v.cover, v.duration || '',
        (v.categories || []).map(function (c) { return c.name || c; }).slice(0, 3),
        (v.actors || []).map(function (a) { return a.name || a; }).slice(0, 3).join(' / '), '');
    });
    return pageResult(items, page, page < (Number(j.last_page) || 1));
  }
  if (CFG.mode === 'xindong') {
    const params = { page: page };
    if (kw) params.keyword = kw;
    if (catId && catId !== 'all') params.category_id = catId;
    const j = await cached('xd:' + qs(params), function () {
      return getJson(CFG.api + '/api/site/series?' + qs(params));
    });
    const items = (j.items || []).map(function (v) {
      const eps = Number(v.episode_count) || 0;
      return item(v.id, v.title, v.cover,
        [eps ? '共' + eps + '集' : '', v.category_name].filter(Boolean).join(' · '),
        Array.isArray(v.tags) ? v.tags.slice(0, 3) : [], '', v.description);
    });
    return pageResult(items, page, page * 12 < (Number(j.total) || 0));
  }
  if (CFG.mode === 'eporner') {
    const query = kw || catId || 'all';
    const j = await cached('ep:' + query + ':' + page, function () {
      return getJson('https://www.eporner.com/api/v2/video/search/?' + qs({
        query: query, per_page: 30, page: page, thumbsize: 'medium',
        order: kw ? 'relevance' : 'top-weekly', gay: 0, lq: 1, format: 'json'
      }), { referer: 'https://www.eporner.com/' });
    });
    const items = (j.videos || []).map(function (v) {
      return item('ep:' + v.id + ':' + encodeURIComponent(v.url || ''), v.title,
        v.default_thumb && v.default_thumb.src, v.length_min ? v.length_min + '分钟' : '',
        String(v.keywords || '').split(',').slice(0, 3), '', '');
    });
    return pageResult(items, page, page < (Number(j.total_pages) || 1));
  }
  throw host.error('E_PARSE', NAME + ' 未知接口模式');
}
async function apiDetail(id) {
  if (CFG.mode === 'av01') {
    const j = await cached('av01detail:' + id, function () {
      return getJson(CFG.base + '/api/v1/videos/' + encodeURIComponent(id));
    });
    const cover = j.storage_base ? ('https://static.av01.tv' + j.storage_base + '/cover.jpg') : '';
    return detailResult(j.title, cover, j.description,
      (j.tags || []).map(function (t) { return t.name; }).slice(0, 4),
      [{ name: lineLabel(0, 'HLS', 1), episodes: [{ id: 'a:' + id, name: '正片' }] }]);
  }
  if (CFG.mode === 'bsex') {
    const j = await cached('bsexdetail:' + id, function () {
      return getJson(CFG.base + '/api/videos/' + encodeURIComponent(id));
    });
    if (!j.id) throw host.error('E_PARSE', NAME + ' 内容不存在，换一部试试');
    return detailResult(j.title, j.cover, '',
      (j.categories || []).map(function (c) { return c.name || c; }).slice(0, 4),
      [{ name: lineLabel(0, 'HLS', 1), episodes: [{ id: 'a:' + id, name: '正片' }] }]);
  }
  if (CFG.mode === 'xindong') {
    const j = await cached('xddetail:' + id, function () {
      return getJson(CFG.api + '/api/site/series/' + encodeURIComponent(id));
    });
    const free = Number(j.free_episodes) || 0;
    const eps = (j.episodes || []).filter(function (ep) {
      return ep.video_url && (Number(ep.episode_no) || 0) <= Math.max(free, 0);
    });
    if (!eps.length)
      throw host.error('E_PARSE', NAME + ' 该内容无免费集，付费集不在插件内解锁，换一部试试');
    return detailResult(j.title, j.cover, j.description,
      Array.isArray(j.tags) ? j.tags.slice(0, 4) : [],
      [{
        name: lineLabel(0, '免费集', eps.length),
        episodes: eps.map(function (ep, ei) {
          return { id: 'a:' + id + ':' + ei, name: clean(ep.title) || ('第' + (ep.episode_no || ei + 1) + '集') };
        })
      }]);
  }
  if (CFG.mode === 'eporner') {
    const parts = id.split(':');
    const url = decodeURIComponent(parts.slice(2).join(':'));
    const html = await cached('epdetail:' + id, function () {
      return getText(url, { referer: 'https://www.eporner.com/' });
    });
    const title = og(html, 'title') || NAME;
    return detailResult(title, og(html, 'image'), og(html, 'description'), [],
      [{ name: lineLabel(0, '直连', 1), episodes: [{ id: 'e:' + id, name: '正片' }] }]);
  }
  throw host.error('E_PARSE', NAME + ' 未知接口模式');
}
async function apiPlay(epId) {
  if (CFG.mode === 'av01') {
    const id = epId.slice(2);
    const url = CFG.base + '/api/v1/videos/' + encodeURIComponent(id) + '/manifest/master.m3u8';
    return { streams: [await makeStream('HLS线路 ' + VER, url)] };
  }
  if (CFG.mode === 'bsex') {
    const id = epId.slice(2);
    const j = await getJson(CFG.base + '/api/videos/' + encodeURIComponent(id));
    let url = j.video_url || j.url || '';
    if (!url && j.hls && typeof j.hls === 'object') {
      const order = ['1080p', '720p', '480p', '320p'];
      for (let i = 0; i < order.length; i++) if (j.hls[order[i]]) { url = j.hls[order[i]]; break; }
    } else if (!url && typeof j.hls === 'string') url = j.hls;
    if (!url) throw host.error('E_NETWORK', NAME + ' 未返回播放地址，稍后再试');
    return { streams: [await makeStream('HLS线路 ' + VER, url)] };
  }
  if (CFG.mode === 'xindong') {
    const parts = epId.split(':');
    const j = await getJson(CFG.api + '/api/site/series/' + encodeURIComponent(parts[1]));
    const free = Number(j.free_episodes) || 0;
    const eps = (j.episodes || []).filter(function (ep) {
      return ep.video_url && (Number(ep.episode_no) || 0) <= Math.max(free, 0);
    });
    const ep = eps[Number(parts[2]) || 0];
    if (!ep) throw host.error('E_PARSE', NAME + ' 该集为付费集，插件只播免费集');
    return { streams: [await makeStream('免费集线路 ' + VER, ep.video_url)] };
  }
  if (CFG.mode === 'eporner') {
    const id = epId.slice(2);
    const parts = id.split(':');
    const url = decodeURIComponent(parts.slice(2).join(':'));
    const html = await getText(url, { referer: 'https://www.eporner.com/' });
    const found = extractStreams(html, url);
    const streams = [];
    for (let i = 0; i < found.length && streams.length < 2; i++) {
      try { streams.push(await makeStream(found[i].label + '线路 ' + VER, found[i].url)); } catch (e) {}
    }
    if (!streams.length) throw host.error('E_NETWORK', NAME + ' 播放地址解析失败，稍后再试');
    return { streams: streams };
  }
  throw host.error('E_PARSE', NAME + ' 未知接口模式');
}
// ================= 入口 =================
function catList() {
  return (CFG.cats || []).map(function (c) { return { id: c.id, name: c.name }; });
}
// 网络兜底（2026-12-27）：直连抛错（如 TLS 失败）时依次试 www 镜像、corsproxy.link 转发、api.corsproxy.link 转发；
// 只对无 body 的 GET 生效，全部失败时错误里标明每条路线。转发会丢弃 cookies。
async function __reqFallback(req){var __r0=null;try{__r0=await host.http.request(req);
 var __st0=Number(__r0&&__r0.status)||0;
 if(!(__st0===403||__st0===429||__st0>=500))return __r0;
 var __e0=new Error('HTTP '+__st0);
}catch(e0){var __e0=e0;}
{
 var url=String((req&&req.url)||'');
 var method=String((req&&req.method)||'GET').toUpperCase();
 if(method!=='GET'||(req&&req.body!==undefined)||!/^https:\/\//i.test(url)||/\.(m3u8|mp4|flv|ts|m4s|jpg|jpeg|png|webp|gif)(\?|#|$)/i.test(url)){if(__r0)return __r0;throw __e0;}
 var hm=url.match(/^https:\/\/([^\/]+)(\/[\s\S]*)?$/i);
 var errs=['直连'+(hm?hm[1]:'')+': '+String((__e0&&__e0.message)||__e0).slice(0,60)];
 var tries=[];
 if(hm&&hm[1].split('.').length===2)tries.push(['www镜像','https://www.'+hm[1]+(hm[2]||'/')]);
 tries.push(['转发1·corsproxy.link','https://corsproxy.link/?url='+encodeURIComponent(url)]);
 tries.push(['转发2·api.corsproxy.link','https://api.corsproxy.link/?url='+encodeURIComponent(url)]);
 for(var i=0;i<tries.length;i++){try{
  var r2={};Object.keys(req).forEach(function(k){r2[k]=req[k];});
  r2.url=tries[i][1];delete r2.cookies;
  if(!r2.timeout||r2.timeout>12000)r2.timeout=12000;
  var resp=await host.http.request(r2);
  var st=Number(resp&&resp.status)||0;
  if(st>=200&&st<400)return resp;
  errs.push(tries[i][0]+': HTTP '+st);
 }catch(e){errs.push(tries[i][0]+': '+String((e&&e.message)||e).slice(0,60));}}
 if(__r0)return __r0;
 var msg='网络错误（'+errs.join('；')+'）';
 throw (host.error?host.error('E_NETWORK',msg):new Error(msg));
}}
export default {
  async home() {
    let items = [];
    if (CFG.engine === 'maccms') items = await maccmsHome();
    else if (CFG.engine === 'kvs') items = (await kvsList(CFG.cats[0].id, 1)).items;
    else if (CFG.engine === 'api') items = (await apiList(CFG.cats[0].id, 1)).items;
    else items = await htmlList(CFG.cats[0].url, 1);
    return { categories: catList(), items: items.slice(0, 36), hasMore: false };
  },
  async category(arg) {
    const page = Math.max(1, Number(arg && arg.page) || 1);
    let cid = String((arg && arg.id) || (CFG.cats[0] && CFG.cats[0].id) || 'all');
    const f = (arg && Array.isArray(arg.filters)) ? arg.filters.map(String) : [];
    if (f.length) {
      const hit = f.filter(function (x) {
        return CFG.cats.some(function (c) { return c.id === x || ('cat:' + c.id) === x; });
      })[0];
      if (hit) cid = hit.replace(/^cat:/, '');
    }
    const cat = CFG.cats.filter(function (c) { return c.id === cid; })[0] || CFG.cats[0];
    if (CFG.engine === 'maccms') return maccmsCategory(cid, page);
    if (CFG.engine === 'kvs') return kvsList(cat.id, page);
    if (CFG.engine === 'api') return apiList(cat.id, page);
    const items = await htmlList(cat.url, page);
    return pageResult(items, page, items.length >= 12);
  },
  async search(arg) {
    const page = Math.max(1, Number(arg && arg.page) || 1);
    const kw = String((arg && arg.keyword) || '').trim();
    if (!kw) return { items: [], page: page, hasMore: false };
    let result;
    if (CFG.engine === 'maccms') result = await maccmsSearch(kw, page);
    else if (CFG.engine === 'kvs') result = await kvsList('relevance', page, kw);
    else if (CFG.engine === 'api') result = await apiList('', page, kw);
    else if (CFG.searchUrl) {
      const items = await htmlList(CFG.searchUrl, page, kw);
      result = pageResult(items, page, items.length >= 12);
    } else {
      const all = await htmlList(CFG.cats[0].url, 1);
      const items = all.filter(function (it) {
        return it.title.toLowerCase().indexOf(kw.toLowerCase()) >= 0;
      });
      result = pageResult(page === 1 ? items : [], page, false);
    }
    if (!result.items.length && page === 1)
      throw host.error('E_PARSE', NAME + ' 没搜到「' + kw + '」，换个关键词试试');
    return result;
  },
  async detail(arg) {
    const id = String((arg && arg.id) || '').trim();
    if (!id) throw host.error('E_PARSE', NAME + ' 详情参数无效');
    if (CFG.engine === 'maccms') return maccmsDetail(id);
    if (CFG.engine === 'kvs') return kvsDetail(id);
    if (CFG.engine === 'api') return apiDetail(id);
    return htmlDetail(id);
  },
  async play(arg) {
    const epId = String((arg && (arg.episodeId || arg.id)) || '');
    if (!epId) throw host.error('E_PARSE', NAME + ' 播放信息无效，返回详情重新进入');
    if (CFG.engine === 'maccms') return maccmsPlay(epId);
    if (CFG.engine === 'kvs') return kvsPlay(epId);
    if (CFG.engine === 'api') return apiPlay(epId);
    return htmlPlay(epId);
  }
};
