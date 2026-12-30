// Aggrcine 成人 · MissAV v1.0.2（i短剧 idj1 版，天天更新）
// 数据源：Aggrcine 公开 JSON 接口 MissAV 线路（avca.uazstup.com）。列表每次打开实时拉取（缓存最多 10 分钟，失败回退旧缓存）。
// 只播公开内容，不绕登录、不破解付费/VIP/DRM/签名。播放内核保持「自动」。
// 详情线路名带 v1.0.2 才是新版。
const NAME = 'Aggrcine 成人 · MissAV';
const VER = 'v1.0.2';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const SITE = 'https://avca.uazstup.com';
const TTL = 10 * 60 * 1000;
function clean(s) {
  return String(s === undefined || s === null ? '' : s)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(Number(n)); })
    .replace(/\\u0026/g, '&').replace(/\\\//g, '/')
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
function abs(u) {
  u = clean(u);
  if (!u) return '';
  if (/^https?:\/\//i.test(u)) return u;
  if (u.indexOf('//') === 0) return 'https:' + u;
  if (u.charAt(0) === '/') return SITE + u;
  return SITE + '/' + u;
}
function badPort(u) {
  const m = String(u || '').match(/^https?:\/\/[^/:]+:(\d+)(\/|$)/i);
  return !!(m && m[1] !== '443' && m[1] !== '80');
}
function cacheKey(s) {
  let h = 5381; const str = 'aggrmissav:' + String(s);
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return 'aggrmissav_c1_' + h.toString(36) + '_' + str.length;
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
async function req(url, opts) {
  opts = opts || {};
  const r = await __reqFallback({
    url: url,
    method: opts.method || 'GET',
    timeout: opts.timeout || 20000,
    headers: Object.assign({ 'User-Agent': UA, 'Accept': '*/*', 'Referer': SITE + '/' }, opts.headers || {}),
    body: opts.body,
    cookies: opts.cookies
  });
  const status = Number(r && r.status) || 0;
  const body = (r && (r.body !== undefined ? r.body : (r.text !== undefined ? r.text : r.data))) || '';
  return { status: status, body: typeof body === 'string' ? body : JSON.stringify(body) };
}
async function getText(url) {
  const r = await req(url);
  if (r.status === 429 || r.status === 403)
    throw host.error('E_NETWORK', NAME + ' 站点限流/拦截（HTTP ' + r.status + '），稍后再试');
  if (r.status < 200 || r.status >= 300)
    throw host.error('E_NETWORK', NAME + ' 请求失败（HTTP ' + r.status + '），稍后再试');
  return r.body;
}
async function getJson(url) {
  for (let i = 0; i < 2; i++) {
    const t = await getText(url);
    try { return JSON.parse(t); } catch (e) { if (i === 1) break; }
  }
  throw host.error('E_PARSE', NAME + ' 接口返回异常，稍后再试');
}
function streamHeaders(extra) {
  return Object.assign({ 'User-Agent': UA, 'Referer': SITE + '/', 'Accept': '*/*' }, extra || {});
}
function absolutize(uri, baseUrl) {
  uri = String(uri || '').trim();
  if (/^https?:\/\//i.test(uri)) return uri;
  const m = String(baseUrl).match(/^(https?:\/\/[^/]+)(\/[^?#]*)?/i);
  if (!m) return uri;
  if (uri.indexOf('//') === 0) return m[1].split(':')[0] + ':' + uri;
  if (uri.charAt(0) === '/') return m[1] + uri;
  const dir = (m[2] || '/').replace(/[^/]*$/, '');
  const out = [];
  (dir + uri).split('/').forEach(function (seg) {
    if (seg === '..') out.pop();
    else if (seg !== '.') out.push(seg);
  });
  return m[1] + out.join('/');
}
async function inlinePlaylist(url, headers) {
  const r = await req(url, { headers: headers || streamHeaders() });
  const text = r.body || '';
  if (r.status < 200 || r.status >= 300 || text.indexOf('#EXTM3U') !== 0)
    throw new Error('清单拉取失败 HTTP ' + r.status);
  let segs = 0;
  const out = text.replace(/\r/g, '').split('\n').map(function (line) {
    const t = line.trim();
    if (!t) return line;
    if (t.charAt(0) === '#')
      return line.replace(/URI="([^"]+)"/g, function (_, u) { return 'URI="' + absolutize(u, url) + '"'; });
    segs++;
    return absolutize(t, url);
  });
  if (!segs) throw new Error('清单无分片');
  return out.join('\n');
}
// 直连优先：https 直接给宿主；http m3u8 内联清单；http flv/mp4 内联单分片
async function makeStream(name, url, headers) {
  url = clean(url);
  if (!url || badPort(url)) throw new Error('播放地址不可用');
  const hdrs = headers || streamHeaders();
  if (/^https:\/\//i.test(url)) {
    const format = /\.m3u8(\?|#|$)/i.test(url) ? 'hls'
      : (/\.flv(\?|#|$)/i.test(url) ? 'video/x-flv' : 'mp4');
    return { name: name, url: url, format: format, headers: hdrs };
  }
  if (/^http:\/\//i.test(url) && /\.m3u8(\?|#|$)/i.test(url)) {
    return { name: name, url: SITE + '/', format: 'hls', hlsManifest: await inlinePlaylist(url, hdrs), headers: hdrs };
  }
  if (/^http:\/\//i.test(url)) {
    return {
      name: name, url: SITE + '/', format: 'hls',
      hlsManifest: '#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:3600\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:3600.0,\n' + url + '\n',
      headers: hdrs
    };
  }
  throw new Error('播放地址格式异常');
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
function detailOut(title, cover, desc, tags, lines) {
  const first = lines[0] ? lines[0].episodes.length : 0;
  return {
    title: clean(title), cover: cover || '',
    coverHeaders: cover ? { 'User-Agent': UA, 'Referer': SITE + '/' } : undefined,
    author: '', description: String(desc || '').slice(0, 800), desc: String(desc || ''),
    tags: (tags || []).slice(0, 8), totalEps: first,
    episodeLabel: first > 1 ? ('共' + first + '集') : '长视频',
    lines: lines
  };
}

// Aggrcine 公开 JSON 接口 /api/v1/spiders/missav/{home,category,search,detail,play}
const API = SITE + '/api/v1/spiders/missav';
let catCache = null;
async function cats() {
  if (catCache) return catCache;
  const j = await cached('home-cats', async function () { return getJson(API + '/home'); });
  catCache = {
    categories: (Array.isArray(j.categories) ? j.categories : [])
      .map(function (c) { return { id: String(c.tid), name: clean(c.name) }; }),
    list: Array.isArray(j.list) ? j.list : []
  };
  return catCache;
}
function toItems(list) {
  const seen = {}, out = [];
  (Array.isArray(list) ? list : []).forEach(function (v) {
    if (!v || !v.id || !v.name || seen[v.id]) return;
    seen[v.id] = 1;
    const pic = clean(v.pic || '');
    const cover = (pic && !badPort(pic)) ? pic : '';
    out.push({
      id: String(v.id), title: clean(v.name), cover: cover,
      coverHeaders: cover ? { 'User-Agent': UA, 'Referer': SITE + '/' } : undefined,
      author: '', desc: '', tags: [], remarks: clean(v.remarks || '')
    });
  });
  return out;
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
    const c = await cats();
    return {
      categories: [{ id: 'home', name: '最新' }].concat(c.categories),
      items: toItems(c.list), hasMore: false
    };
  },
  async category(arg) {
    const page = pageArg(arg);
    const c = await cats();
    const cid = catArg(arg, [{ id: 'home' }].concat(c.categories), 'home');
    if (cid === 'home') {
      if (page === 1) return { items: toItems(c.list), page: 1, hasMore: true, nextOffset: 2 };
      const j = await cached('cat:home:' + page, async function () {
        return getJson(API + '/category?tid=&pg=' + page);
      });
      return { items: toItems(j.list), page: page, hasMore: toItems(j.list).length >= 10, nextOffset: page + 1 };
    }
    const j = await cached('cat:' + cid + ':' + page, async function () {
      return getJson(API + '/category?tid=' + encodeURIComponent(cid) + '&pg=' + page);
    });
    const items = toItems(j.list);
    return { items: items, page: page, hasMore: items.length >= 10, nextOffset: page + 1 };
  },
  async search(arg) {
    const page = pageArg(arg);
    const kw = String((arg && arg.keyword) || '').trim();
    if (!kw) return { items: [], page: page, hasMore: false };
    const j = await cached('search:' + kw + ':' + page, async function () {
      return getJson(API + '/search?wd=' + encodeURIComponent(kw) + '&pg=' + page);
    });
    const items = toItems(j.list);
    if (!items.length && page === 1) throw host.error('E_PARSE', NAME + ' 没搜到「' + kw + '」，换个关键词试试');
    return { items: items, page: page, hasMore: items.length >= 10, nextOffset: page + 1 };
  },
  async detail(arg) {
    const id = String((arg && arg.id) || '').trim();
    if (!id) throw host.error('E_PARSE', NAME + ' 详情参数无效');
    const j = await cached('detail:' + id, async function () {
      return getJson(API + '/detail?id=' + encodeURIComponent(id));
    });
    const eps = (Array.isArray(j.episodes) ? j.episodes : []).filter(function (e) { return e && e.id; });
    if (!eps.length) throw host.error('E_PARSE', NAME + ' 该内容暂无可播放线路，换一部试试');
    const pic = clean(j.pic || '');
    return detailOut(clean(j.name || id).replace(/^在线播放/, ''), (pic && !badPort(pic)) ? pic : '',
      '线路名带 ' + VER + ' 才是新版；播放内核保持「自动」', [],
      [{
        name: '线路1·直连HLS' + (eps.length > 1 ? ('·' + eps.length + '集') : '') + ' ' + VER,
        episodes: eps.map(function (e) {
          return { id: String(e.flag || 'missav') + '|' + String(e.id), name: clean(e.name) || '正片' };
        })
      }]);
  },
  async play(arg) {
    const raw = String((arg && (arg.episodeId || arg.id)) || '');
    const idx = raw.indexOf('|');
    if (idx < 0) throw host.error('E_PARSE', NAME + ' 播放信息无效，返回详情重新进入');
    const flag = raw.slice(0, idx), id = raw.slice(idx + 1);
    const j = await getJson(API + '/play?flag=' + encodeURIComponent(flag) + '&id=' + encodeURIComponent(id));
    if (!j || !j.url) throw host.error('E_NETWORK', NAME + ' 暂无公开播放地址，换一部试试');
    const headers = streamHeaders();
    if (j.header && typeof j.header === 'object') {
      Object.keys(j.header).forEach(function (k) { headers[k] = String(j.header[k]); });
    }
    return { streams: [await makeStream('线路1·直连HLS ' + VER, clean(j.url), headers)] };
  }
};
