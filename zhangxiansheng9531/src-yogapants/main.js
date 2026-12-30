// 瑜伽裤·视频专辑 v1.0.1（i短剧 idj1 版，成人源）
// 按公开站实时搜索「yoga pants」拼分类：HDZog/HotMovs/YouPorn/TNAFlix，列表每次打开实时拉取
// （缓存最多 10 分钟），不抄固定清单；eporner/xfreehd/xgroovy 因年龄门/防盗链/人机验证未接入。
// 只播公开内容，不绕登录、不破解付费/VIP/DRM/签名。播放内核保持自动；详情线路名带 v1.0.1 才是新版。
const NAME = '瑜伽裤·视频专辑';
const VER = 'v1.0.1';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const TTL = 10 * 60 * 1000;
const KW = 'yoga pants';
function clean(s) {
  return String(s === undefined || s === null ? '' : s)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(Number(n)); })
    .replace(/\s+/g, ' ').trim();
}
function cacheKey(s) {
  let h = 5381; const str = 'yogapants' + String(s);
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return 'yogapants_c1_' + h.toString(36) + '_' + str.length;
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
async function httpText(url, referer) {
  const r = await __reqFallback({
    url: url, method: 'GET', timeout: 20000,
    headers: { 'User-Agent': UA, 'Accept': 'text/html,application/json,*/*', 'Referer': referer || url }
  });
  const body = (r && (r.body !== undefined ? r.body : (r.text !== undefined ? r.text : r.data))) || '';
  return { status: Number(r && r.status) || 0, body: typeof body === 'string' ? body : JSON.stringify(body) };
}
async function getText(url, referer) {
  const r = await httpText(url, referer);
  if (r.status === 429) throw host.error('E_NETWORK', NAME + ' 站点限流（HTTP 429），稍后再试');
  if (r.status < 200 || r.status >= 300)
    throw host.error('E_NETWORK', NAME + ' 请求失败（HTTP ' + r.status + '），稍后再试');
  return r.body;
}
async function getJson(url, referer) {
  const t = await getText(url, referer);
  try { return JSON.parse(t); }
  catch (e) { throw host.error('E_PARSE', NAME + ' 接口返回异常，稍后再试'); }
}
function absolutize(uri, baseUrl) {
  uri = String(uri || '').trim();
  if (/^https?:\/\//i.test(uri)) return uri;
  const m = String(baseUrl).match(/^(https?:\/\/[^/]+)(\/[^?#]*)?/i);
  if (!m) return uri;
  if (uri.indexOf('//') === 0) return m[1].split(':')[0] + ':' + uri;
  if (uri.charAt(0) === '/') return m[1] + uri;
  const dir = (m[2] || '/').replace(/[^/]*$/, '');
  const parts = (dir + uri).split('/');
  const out = [];
  parts.forEach(function (seg) {
    if (seg === '..') out.pop();
    else if (seg !== '.') out.push(seg);
  });
  return m[1] + out.join('/');
}
async function inlinePlaylist(url, referer) {
  const r = await httpText(url, referer);
  if (r.status < 200 || r.status >= 300 || r.body.indexOf('#EXTM3U') !== 0)
    throw new Error('清单拉取失败 HTTP ' + r.status);
  let segs = 0;
  const out = r.body.replace(/\r/g, '').split('\n').map(function (line) {
    const t = line.trim();
    if (!t) return line;
    if (t.charAt(0) === '#') {
      return line.replace(/URI="([^"]+)"/g, function (_, u) {
        return 'URI="' + absolutize(u, url) + '"';
      });
    }
    segs++;
    return absolutize(t, url);
  });
  if (!segs) throw new Error('清单无分片');
  return out.join('\n');
}
async function streamFromUrl(url, label, referer, fallbackBase) {
  url = String(url || '').trim().replace(/\\\//g, '/').replace(/&amp;/g, '&');
  if (!url) throw new Error('无播放地址');
  const headers = { 'User-Agent': UA, 'Referer': referer || fallbackBase, 'Accept': '*/*' };
  const name = label + ' ' + VER;
  if (/^https:\/\//i.test(url)) {
    const pm = url.match(/^https:\/\/[^/:]+:(\d+)(\/|$)/i);
    if (pm && pm[1] !== '443') throw new Error('播放地址带非标准端口 :' + pm[1]);
    const format = /\.m3u8(\?|#|$)/i.test(url) ? 'hls'
      : (/\.flv(\?|#|$)/i.test(url) ? 'video/x-flv' : 'mp4');
    return { name: name, url: url, format: format, headers: headers };
  }
  if (/^http:\/\//i.test(url) && /\.m3u8(\?|#|$)/i.test(url)) {
    const manifest = await inlinePlaylist(url, referer);
    return { name: name, url: fallbackBase, format: 'hls', hlsManifest: manifest, headers: headers };
  }
  if (/^http:\/\//i.test(url)) {
    return {
      name: name, url: fallbackBase, format: 'hls',
      hlsManifest: '#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:3600\n' +
        '#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:3600.0,\n' + url + '\n',
      headers: headers
    };
  }
  throw new Error('播放地址格式异常');
}
function b64decode(s) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '', buf = 0, bits = 0;
  s = String(s || '');
  for (let i = 0; i < s.length; i++) {
    const c = s.charAt(i);
    if (c === '=') break;
    const v = chars.indexOf(c);
    if (v < 0) continue;
    buf = (buf << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out += String.fromCharCode((buf >> bits) & 255); }
  }
  return out;
}
function pageArg(arg) { return Math.max(1, Number(arg && arg.page) || 1); }
function catArg(arg, cats, def) {
  let cid = String((arg && arg.id) || def);
  const f = (arg && Array.isArray(arg.filters)) ? arg.filters.map(String) : [];
  if (cid === '__filter' || f.length) {
    const hit = f.filter(function (x) {
      return cats.some(function (c) { return c.id === x || ('cat:' + c.id) === x; });
    })[0];
    if (hit) cid = hit.replace(/^cat:/, '');
    else if (cid === '__filter') cid = def;
  }
  return cid;
}
function mkItem(id, title, cover, remarks, tags, author, desc, referer) {
  cover = cover ? absolutize(clean(cover), referer) : '';
  if (cover.indexOf('http://') === 0) cover = 'https://' + cover.slice(7);
  return {
    id: String(id), title: clean(title), cover: cover,
    coverHeaders: cover ? { 'User-Agent': UA, 'Referer': referer } : undefined,
    author: clean(author || '').slice(0, 60),
    desc: clean(desc || '').slice(0, 200),
    tags: (tags || []).map(clean).filter(Boolean).slice(0, 6),
    remarks: clean(remarks || '').slice(0, 56)
  };
}
function detailOut(title, cover, desc, tags, lineName, epId, referer) {
  const d = [clean(desc || ''), '线路名带 ' + VER + ' 才是新版；播放内核保持「自动」']
    .filter(Boolean).join('\n\n');
  return {
    title: clean(title), cover: cover || '',
    coverHeaders: cover ? { 'User-Agent': UA, 'Referer': referer } : undefined,
    author: '', description: d.slice(0, 800), desc: d,
    tags: (tags || []).slice(0, 8), totalEps: 1, episodeLabel: '正片',
    lines: [{ name: lineName + ' ' + VER, episodes: [{ id: epId, name: '正片' }] }]
  };
}
// ---------- KVS 站（HDZog / HotMovs） ----------
const KVS = {
  hz: { base: 'https://hdzog.com', label: 'HDZog', life: '86400', count: 60, tail: '.all...' },
  hm: { base: 'https://hotmovs.com', label: 'HotMovs', life: '14400', count: 36, tail: '.all..' }
};
function kvsDecode(s, base) {
  const map = {
    'А': 'A', 'В': 'B', 'Е': 'E', 'К': 'K', 'М': 'M', 'Н': 'H', 'О': 'O', 'Р': 'P',
    'С': 'C', 'Т': 'T', 'Х': 'X',
    'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'х': 'x', 'у': 'y'
  };
  let t = '';
  String(s || '').split('').forEach(function (ch) { t += map[ch] || ch; });
  const parts = t.split(',');
  let path = b64decode(parts[0].replace(/~+$/, ''));
  const q = parts[1] ? b64decode(parts[1].replace(/~+$/, '')) : '';
  if (/^https?:\/\//i.test(path)) return path + (q ? ((path.indexOf('?') >= 0 ? '&' : '?') + q) : '');
  if (path.charAt(0) !== '/') path = '/' + path;
  return base + path + (q ? ('?' + q) : '');
}
async function kvsSearch(siteKey, kw, page) {
  const s = KVS[siteKey];
  const url = s.base + '/api/videos2.php?params=' + s.life + '/str/relevance/' + s.count +
    '/search..' + page + s.tail + '&s=' + encodeURIComponent(kw);
  const j = await cached('kvs:' + url, async function () { return getJson(url, s.base + '/'); });
  const items = [], seen = {};
  (j.videos || []).forEach(function (v) {
    if (!v || !v.video_id || String(v.is_private) === '1' || seen[v.video_id]) return;
    seen[v.video_id] = 1;
    const dur = /^\d+:\d+/.test(String(v.duration || ''))
      ? String(v.duration)
      : (Number(v.duration) ? Math.round(Number(v.duration) / 60) + '分钟' : '');
    items.push(mkItem(siteKey + ':' + v.video_id, v.title, v.scr || v.thumb,
      [dur ? '时长 ' + dur : '', '1集', s.label].filter(Boolean).join(' · '),
      String(v.categories || '').split(',').slice(0, 3),
      v.display_name || v.username, v.description, s.base + '/'));
  });
  return { items: items, page: page, hasMore: page < (Number(j.pages) || 1), nextOffset: page + 1 };
}
async function kvsDetail(siteKey, vid) {
  const s = KVS[siteKey];
  const n = Number(vid);
  const bucket = (1000000 * Math.floor(n / 1000000)) + '/' + (1000 * Math.floor(n / 1000));
  const j = await cached('kvsdetail:' + siteKey + ':' + vid, async function () {
    return getJson(s.base + '/api/json/video/' + s.life + '/' + bucket + '/' + vid + '.json', s.base + '/');
  });
  const v = j.video || {};
  if (!v.video_id && !v.title) throw host.error('E_PARSE', NAME + ' 内容不存在或已下架，换一部试试');
  let cats = [];
  if (v.categories && typeof v.categories === 'object' && !Array.isArray(v.categories))
    cats = Object.keys(v.categories).map(function (k) {
      const c = v.categories[k];
      return (c && c.title) || c;
    });
  else cats = String(v.categories || '').split(',');
  return detailOut(v.title, v.thumb || v.thumbsrc || v.scr || '', v.description,
    cats.slice(0, 6), '线路1·' + s.label + '直连', siteKey + ':' + vid, s.base + '/');
}
async function kvsPlay(siteKey, vid) {
  const s = KVS[siteKey];
  const j = await getJson(s.base + '/api/videofile.php?video_id=' +
    encodeURIComponent(vid) + '&lifetime=864000', s.base + '/');
  const arr = Array.isArray(j) ? j : [];
  const streams = [];
  for (let i = 0; i < arr.length && streams.length < 2; i++) {
    if (!arr[i] || !arr[i].video_url) continue;
    try {
      streams.push(await streamFromUrl(kvsDecode(arr[i].video_url, s.base),
        '线路' + (streams.length + 1) + '·' + s.label +
        String(arr[i].format || '').replace(/^\./, '').toUpperCase(),
        s.base + '/', s.base + '/'));
    } catch (e) {}
  }
  if (!streams.length)
    throw host.error('E_NETWORK', NAME + ' 暂无公开播放地址，换一部试试');
  return { streams: streams };
}
// ---------- HTML 站（YouPorn / TNAFlix） ----------
const HTMLS = {
  yp: {
    base: 'https://www.youporn.com', label: 'YouPorn',
    linkRe: /^\/watch\/\d+\//,
    searchUrl: function (kw, page) {
      return 'https://www.youporn.com/search/?query=' +
        encodeURIComponent(kw).replace(/%20/g, '+') + '&page=' + page;
    }
  },
  tn: {
    base: 'https://www.tnaflix.com', label: 'TNAFlix',
    linkRe: /^\/[^/]+\/[^/]+\/video\d+$/,
    searchUrl: function (kw, page) {
      return 'https://www.tnaflix.com/search?what=' +
        encodeURIComponent(kw).replace(/%20/g, '+') + '&page=' + page;
    }
  }
};
function parseHtmlCards(html, siteKey) {
  const s = HTMLS[siteKey];
  const items = [], seen = {};
  const re = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) !== null && items.length < 48) {
    const attrs = m[1], inner = m[2];
    const hm = attrs.match(/href\s*=\s*["']([^"']+)["']/i);
    if (!hm) continue;
    const full = absolutize(clean(hm[1]), s.base + '/');
    const path = full.replace(/^https?:\/\/[^/]+/i, '').split('?')[0];
    if (!s.linkRe.test(path) || seen[path]) continue;
    const tm = attrs.match(/title\s*=\s*["']([^"']+)["']/i);
    const img = inner.match(/<img\b([^>]*)>/i);
    let cover = '', alt = '';
    if (img) {
      const sm = img[1].match(/(?:data-src|data-original|src)\s*=\s*["']([^"']+)["']/i);
      if (sm) cover = absolutize(clean(sm[1]), s.base + '/');
      const am = img[1].match(/alt\s*=\s*["']([^"']*)["']/i);
      if (am) alt = clean(am[1]);
    }
    let title = clean(tm ? tm[1] : '') || alt || clean(inner);
    title = title.replace(/\s*\d{1,2}:\d{2}(:\d{2})?\s*$/, '').trim();
    if (!title || title.length < 2)
      title = path.replace(/\/+$/, '').split('/').slice(-2, -1)[0]
        .replace(/[-_]+/g, ' ') || path;
    if (/^(home|login|register|sign up|next|prev)$/i.test(title)) continue;
    // TNAFlix 搜索页混入推荐条目，只留标题/路径带 yoga 的
    if (siteKey === 'tn' && !/yoga/i.test(title + ' ' + path)) continue;
    const dur = (clean(inner).match(/\b\d{1,2}:\d{2}(:\d{2})?\b/) || [])[0] || '';
    seen[path] = 1;
    items.push(mkItem(siteKey + ':' + encodeURIComponent(path), title, cover,
      [dur ? '时长 ' + dur : '', '1集', s.label].filter(Boolean).join(' · '),
      [], '', '', s.base + '/'));
  }
  return items;
}
async function htmlSearch(siteKey, kw, page) {
  const s = HTMLS[siteKey];
  const url = s.searchUrl(kw, page);
  const items = await cached('html:' + url, async function () {
    return parseHtmlCards(await getText(url, s.base + '/'), siteKey);
  });
  return { items: items, page: page, hasMore: items.length >= 20, nextOffset: page + 1 };
}
function og(html, prop) {
  const re = new RegExp('<meta[^>]+(?:property|name)\\s*=\\s*["\']' + prop +
    '["\'][^>]+content\\s*=\\s*["\']([^"\']+)', 'i');
  const m = html.match(re);
  if (m) return clean(m[1]);
  const re2 = new RegExp('<meta[^>]+content\\s*=\\s*["\']([^"\']+)["\'][^>]+(?:property|name)\\s*=\\s*["\']' +
    prop + '["\']', 'i');
  const m2 = html.match(re2);
  return m2 ? clean(m2[1]) : '';
}
function extractStreams(html) {
  const t = html.replace(/\\\//g, '/').replace(/&amp;/g, '&');
  const urls = [], seen = {}, out = [];
  const re = /https?:\/\/[^\s"'<>\\]+\.(?:m3u8|mp4)\/?(?:\?[^\s"'<>\\]*)?/gi;
  let m;
  while ((m = re.exec(t)) !== null) urls.push(m[0]);
  urls.forEach(function (u) {
    if (seen[u]) return;
    seen[u] = 1;
    if (/trailer|preview|thumb|sprite|_tr\.mp4|\/ads?\//i.test(u)) return;
    out.push(u);
  });
  const q = function (u) {
    const mm = u.match(/(\d{3,4})p/i);
    return mm ? Number(mm[1]) : 0;
  };
  out.sort(function (a, b) { return q(b) - q(a); });
  return out.slice(0, 3);
}
async function htmlDetail(siteKey, path) {
  const s = HTMLS[siteKey];
  const url = s.base + path;
  const html = await cached('htmldetail:' + url, async function () {
    return getText(url, s.base + '/');
  });
  const title = og(html, 'og:title') ||
    clean((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '') || NAME;
  if (!extractStreams(html).length)
    throw host.error('E_PARSE', NAME + ' 该内容暂无公开可播放地址，换一部试试');
  return detailOut(title, absolutize(og(html, 'og:image'), url), og(html, 'og:description'),
    [], '线路1·' + s.label + '直连', siteKey + ':' + encodeURIComponent(path), s.base + '/');
}
async function htmlPlay(siteKey, path) {
  const s = HTMLS[siteKey];
  const url = s.base + path;
  // 播放时现拉详情页，签名地址不复用旧的
  const html = await getText(url, s.base + '/');
  const found = extractStreams(html);
  const streams = [];
  for (let i = 0; i < found.length && streams.length < 2; i++) {
    try {
      streams.push(await streamFromUrl(found[i],
        '线路' + (streams.length + 1) + '·' + s.label + '直连', url, s.base + '/'));
    } catch (e) {}
  }
  if (!streams.length)
    throw host.error('E_NETWORK', NAME + ' 播放地址解析失败，换一部或稍后再试');
  return { streams: streams };
}
const CATS = [
  { id: 'hz', name: 'HDZog·瑜伽裤' },
  { id: 'hm', name: 'HotMovs·瑜伽裤' },
  { id: 'yp', name: 'YouPorn·瑜伽裤' },
  { id: 'tn', name: 'TNAFlix·瑜伽裤' }
];
async function catList(cid, kw, page) {
  if (cid === 'hz' || cid === 'hm') return kvsSearch(cid, kw, page);
  return htmlSearch(cid, kw, page);
}
function splitId(raw) {
  const s = String(raw || '').trim();
  const i = s.indexOf(':');
  if (i < 0) return { site: '', rest: s };
  return { site: s.slice(0, i), rest: s.slice(i + 1) };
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
    const r = await catList('hz', KW, 1);
    return {
      categories: CATS.map(function (c) { return { id: c.id, name: c.name }; }),
      items: r.items.slice(0, 36), hasMore: true
    };
  },
  async category(arg) {
    const page = pageArg(arg);
    const cid = catArg(arg, CATS, 'hz');
    const cat = CATS.filter(function (c) { return c.id === cid; })[0] || CATS[0];
    const r = await catList(cat.id, KW, page);
    if (!r.items.length && page === 1)
      throw host.error('E_PARSE', NAME + ' 该分类暂时打不开，换个分类试试');
    return r;
  },
  async search(arg) {
    const page = pageArg(arg);
    let kw = String((arg && arg.keyword) || '').trim();
    if (!kw) return { items: [], page: page, hasMore: false };
    if (!/yoga|瑜伽/i.test(kw)) kw = kw + ' ' + KW;
    kw = kw.replace(/瑜伽裤/g, KW);
    const r = await kvsSearch('hz', kw, page);
    if (!r.items.length && page === 1)
      throw host.error('E_PARSE', NAME + ' 没搜到「' + kw + '」，换个关键词试试');
    return r;
  },
  async detail(arg) {
    const p = splitId(arg && arg.id);
    if (p.site === 'hz' || p.site === 'hm') {
      if (!/^\d+$/.test(p.rest)) throw host.error('E_PARSE', NAME + ' 详情参数无效');
      return kvsDetail(p.site, p.rest);
    }
    if (p.site === 'yp' || p.site === 'tn') {
      let path = p.rest;
      try { path = decodeURIComponent(p.rest); } catch (e) {}
      return htmlDetail(p.site, path);
    }
    throw host.error('E_PARSE', NAME + ' 详情参数无效');
  },
  async play(arg) {
    const raw = (arg && (arg.episodeId || arg.detailId || arg.id)) || '';
    const p = splitId(raw);
    if (p.site === 'hz' || p.site === 'hm') {
      if (!/^\d+$/.test(p.rest)) throw host.error('E_PARSE', NAME + ' 播放信息无效，返回详情重新进入');
      return kvsPlay(p.site, p.rest);
    }
    if (p.site === 'yp' || p.site === 'tn') {
      let path = p.rest;
      try { path = decodeURIComponent(p.rest); } catch (e) {}
      return htmlPlay(p.site, path);
    }
    throw host.error('E_PARSE', NAME + ' 播放信息无效，返回详情重新进入');
  }
};
