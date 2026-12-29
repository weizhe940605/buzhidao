// AV-奶香香 v1.0.3（i短剧 idj1 版，天天更新）
// 数据源：奶香香 MacCMS 公开采集接口（naixxzy.com）。列表每次打开实时拉取（缓存最多 10 分钟，失败回退旧缓存）。
// 只播公开内容，不绕登录、不破解付费/VIP/DRM/签名。播放内核保持「自动」。
// 详情线路名带 v1.0.3 才是新版。
const NAME = 'AV-奶香香';
const VER = 'v1.0.3';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const SITE = 'https://naixxzy.com';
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
  let h = 5381; const str = 'naixx:' + String(s);
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return 'naixx_c1_' + h.toString(36) + '_' + str.length;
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
// MacCMS 公开采集接口 /api.php/provide/vod/（ac=detail 带封面与播放地址）
const API = SITE + '/api.php/provide/vod/';
let classCache = null;
async function classes() {
  if (classCache) return classCache;
  const j = await cached('classes', async function () {
    const r = await getJson(API + '?ac=list&pg=1');
    const all = (Array.isArray(r.class) ? r.class : [])
      .filter(function (c) { return c && c.type_id && c.type_name; });
    const hasChild = {}, parentName = {};
    all.forEach(function (c) { if (Number(c.type_pid)) hasChild[String(c.type_pid)] = 1; parentName[String(c.type_id)] = String(c.type_name || ''); });
    // 父分类在采集接口里常为空，只暴露叶子分类；小说/美图为图文无视频，不暴露
    return all.filter(function (c) { return !hasChild[String(c.type_id)] && !/采集|教程|公告|说明|小说|美图|图文/.test(c.type_name) && !/小说|美图|图文/.test(parentName[String(c.type_pid)] || ''); })
      .map(function (c) { return { id: String(c.type_id), name: clean(c.type_name) }; });
  });
  classCache = j;
  return j;
}
function epCount(v) {
  const urls = String(v.vod_play_url || '').split('$$$')[0] || '';
  const n = urls.split('#').filter(function (x) { return x.indexOf('$') > 0 || /^https?:/.test(x.trim()); }).length;
  return n;
}
function toItem(v) {
  if (!v || !v.vod_id || !v.vod_name) return null;
  if (/最新入口|回家路|官方公告|防失联|备用入口|永久地址|最新地址|【公告】|公告[:：]/.test(String(v.vod_name)) || /公告|图文/.test(String(v.type_name || ''))) return null; // 纯公告/图文无视频，过滤
  const pic = clean(v.vod_pic || '');
  const cover = (pic && !badPort(pic)) ? abs(pic) : '';
  const n = epCount(v);
  const remarks = [];
  if (n > 1) remarks.push('共' + n + '集');
  if (v.vod_remarks) remarks.push(clean(v.vod_remarks));
  if (v.vod_year) remarks.push(String(v.vod_year));
  if (v.type_name) remarks.push(clean(v.type_name));
  return {
    id: String(v.vod_id), title: clean(v.vod_name), cover: cover,
    coverHeaders: cover ? { 'User-Agent': UA, 'Referer': SITE + '/' } : undefined,
    author: clean(v.vod_actor || '').slice(0, 40),
    desc: clean(v.vod_content || v.vod_blurb || '').slice(0, 200),
    tags: v.type_name ? [clean(v.type_name)] : [],
    remarks: remarks.join(' · ').slice(0, 56)
  };
}
function toItems(list) {
  const seen = {}, out = [];
  (Array.isArray(list) ? list : []).forEach(function (v) {
    const it = toItem(v);
    if (!it || seen[it.id]) return;
    seen[it.id] = 1; out.push(it);
  });
  return out;
}
async function listPage(params, page) {
  const data = await cached('list:' + qs(params) + ':' + page, async function () {
    const p = Object.assign({ ac: 'detail', pg: page }, params);
    const j = await getJson(API + '?' + qs(p));
    return { items: toItems(j.list), pagecount: Number(j.pagecount) || 1 };
  });
  return { items: data.items, page: page, hasMore: page < data.pagecount, nextOffset: page + 1 };
}
async function fetchVod(id) {
  return cached('vod:' + id, async function () {
    const j = await getJson(API + '?ac=detail&ids=' + encodeURIComponent(id));
    const v = (Array.isArray(j.list) ? j.list : [])[0];
    if (!v) throw host.error('E_PARSE', NAME + ' 内容不存在，换一部试试');
    return v;
  });
}
function parseLines(v) {
  const froms = String(v.vod_play_from || '').split('$$$');
  const groups = String(v.vod_play_url || '').split('$$$');
  const lines = [];
  groups.forEach(function (g, gi) {
    const eps = [];
    g.split('#').forEach(function (part) {
      part = part.trim();
      if (!part) return;
      let name = '', url = part;
      const idx = part.indexOf('$');
      if (idx > 0) { name = part.slice(0, idx); url = part.slice(idx + 1); }
      url = clean(url);
      // 只留可直连的流地址（分享页/解析页剔除），m3u8/mp4/flv
      if (!/^https?:\/\//i.test(url) || badPort(url)) return;
      if (!/\.(m3u8|mp4|flv)(\?|#|$)/i.test(url)) return;
      eps.push({ name: clean(name) || ('第' + (eps.length + 1) + '集'), url: url });
    });
    if (eps.length) lines.push({ from: clean(froms[gi] || ('线路' + (gi + 1))), episodes: eps });
  });
  // https m3u8 线路优先，其次集数多者
  lines.sort(function (a, b) {
    const sa = (/^https:/i.test(a.episodes[0].url) && /\.m3u8/i.test(a.episodes[0].url)) ? 0 : 1;
    const sb = (/^https:/i.test(b.episodes[0].url) && /\.m3u8/i.test(b.episodes[0].url)) ? 0 : 1;
    if (sa !== sb) return sa - sb;
    return b.episodes.length - a.episodes.length;
  });
  return lines;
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
    const cats = await classes();
    const r = await listPage({}, 1);
    return {
      categories: [{ id: 'latest', name: '最新' }].concat(cats.slice(0, 30)),
      items: r.items, hasMore: r.hasMore
    };
  },
  async category(arg) {
    const page = pageArg(arg);
    const cats = await classes();
    const cid = catArg(arg, [{ id: 'latest' }].concat(cats), 'latest');
    if (cid === 'latest' || !/^\d+$/.test(cid)) return listPage({}, page);
    return listPage({ t: cid }, page);
  },
  async search(arg) {
    const page = pageArg(arg);
    const kw = String((arg && arg.keyword) || '').trim();
    if (!kw) return { items: [], page: page, hasMore: false };
    let r;
    try { r = await listPage({ wd: kw }, page); }
    catch (e) { throw host.error('E_PARSE', NAME + ' 该站搜索接口未开放，换分类浏览试试'); }
    if (!r.items.length && page === 1)
      throw host.error('E_PARSE', NAME + ' 没搜到「' + kw + '」，换个关键词试试');
    return r;
  },
  async detail(arg) {
    const id = String((arg && arg.id) || '').trim();
    if (!id) throw host.error('E_PARSE', NAME + ' 详情参数无效');
    const v = await fetchVod(id);
    const lines = parseLines(v);
    if (!lines.length)
      throw host.error('E_PARSE', NAME + ' 该内容暂无可直连播放线路，换一部试试');
    const pic = clean(v.vod_pic || '');
    const cover = (pic && !badPort(pic)) ? abs(pic) : '';
    const meta = [v.type_name, v.vod_year, v.vod_area, v.vod_remarks,
      Number(v.vod_score) > 0 ? ('评分' + Number(v.vod_score).toFixed(1)) : '']
      .filter(Boolean).map(clean).join(' · ');
    const desc = [meta, clean(v.vod_content || v.vod_blurb || '').slice(0, 1200),
      '线路名带 ' + VER + ' 才是新版；播放内核保持「自动」'].filter(Boolean).join('\n\n');
    return detailOut(v.vod_name, cover, desc, v.type_name ? [clean(v.type_name)] : [],
      lines.map(function (line, li) {
        return {
          name: '线路' + (li + 1) + '·' + line.from +
            (line.episodes.length > 1 ? ('·' + line.episodes.length + '集') : '') + ' ' + VER,
          episodes: line.episodes.map(function (ep, ei) {
            return { id: id + ':' + li + ':' + ei, name: ep.name };
          })
        };
      }));
  },
  async play(arg) {
    const raw = String((arg && (arg.episodeId || arg.id)) || '');
    const parts = raw.split(':');
    if (parts.length < 3) throw host.error('E_PARSE', NAME + ' 播放信息无效，返回详情重新进入');
    const v = await fetchVod(parts[0]);
    const lines = parseLines(v);
    const li = Number(parts[1]) || 0, ei = Number(parts[2]) || 0;
    const order = [];
    if (lines[li]) order.push(li);
    lines.forEach(function (_, i) { if (i !== li) order.push(i); });
    const streams = [], fails = [];
    for (let oi = 0; oi < order.length && streams.length < 2; oi++) {
      const line = lines[order[oi]];
      const ep = line.episodes[Math.min(ei, line.episodes.length - 1)];
      try {
        streams.push(await makeStream('线路' + (order[oi] + 1) + '·' + line.from + ' ' + VER, ep.url));
      } catch (e) { fails.push(line.from + ' ' + String((e && e.message) || e).slice(0, 40)); }
    }
    if (streams.length) return { streams: streams };
    throw host.error('E_NETWORK', NAME + ' 这一集解析失败（' + fails.join('、') + '），换条线路或稍后再试');
  }
};
