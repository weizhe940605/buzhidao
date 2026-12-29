// 荐片影视 v1.0.1（i短剧 idj1 版，天天更新）
// 数据源：荐片影视公开站 www.jianpian.tv 的公开接口（网页端同源 /api/jp，
// 桌面端直连 api 域名 /api/v1 作备用路线；2026-12-24 云端实测均免登录可达）。
// 分类：今日更新/电影/电视剧/动漫/综艺/纪录片/排行榜，列表每次打开实时拉取
// （缓存最多 10 分钟，失败回退上次成功结果并在报错里点名每条路线）。
// 详情多线路（CZ/XG/HN/DS/FF/BF 等站内线路），集数最全的线路排第一，
// 播放时现解析地址（/media/access），目标线路+备用线路并行解析、互相兜底。
// 只用公开内容：需权益（entitlement_required）的线路直接剔除，不破解 VIP/付费。
// 播放内核保持「自动」。详情线路名带 v1.0.1 才是新版。
const NAME = '荐片影视';
const VER = 'v1.0.1';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const SITE = 'https://www.jianpian.tv';
// 接口路线：主站同源代理优先，其后桌面端直连 api 域名（站内公开的轮换域名）
const ROUTES = [
  { label: '主站', base: 'https://www.jianpian.tv/api/jp' },
  { label: '备用1·bdgnbrws', base: 'https://api.bdgnbrws.com/api/v1' },
  { label: '备用2·swgsdfew', base: 'https://api.swgsdfew.com/api/v1' },
  { label: '备用3·fvevfbr', base: 'https://api.fvevfbr.com/api/v1' },
  { label: '备用4·cqjdn', base: 'https://api.cqjdn.com/api/v1' }
];
const CATS = [
  { id: 'updates', name: '今日更新' },
  { id: 'movie', name: '电影' },
  { id: 'series', name: '电视剧' },
  { id: 'anime', name: '动漫' },
  { id: 'variety', name: '综艺' },
  { id: 'documentary', name: '纪录片' },
  { id: 'ranking', name: '排行榜' }
];
const KIND_NAME = { movie: '电影', series: '电视剧', anime: '动漫', variety: '综艺', documentary: '纪录片' };
// 线路优先序（云端实测：CZ 清单+分片 https 直达；XG/DS/360 清单可达；
// HN 分片带非标准端口；FF/BF/TT/WJ/XL/DB 清单云端 403/断开，疑防盗链/地域，
// 手机中国网络可能可播，保留靠后兜底）。集数最全者优先于此序。
const LINE_RANK = {
  changzhangm3u8: 1, xiguam3u8: 2, dsdy: 3, '360zy': 4, hnm3u8: 5,
  ffm3u8: 6, bfzym3u8: 7, dyttm3u8: 8, wjm3u8: 9, xlm3u8: 10,
  dbm3u8: 11, mtm3u8: 12
};
const TTL = 10 * 60 * 1000;

function clean(s) {
  return String(s === undefined || s === null ? '' : s)
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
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
// 设备 ID：站内网页用 X-Device-ID（UUID，存本地）；插件生成一个存 storage 复用
let deviceId = '';
function getDeviceId() {
  if (deviceId) return deviceId;
  try {
    const v = host.storage.get('jianpian_device_id');
    if (v && /^[0-9a-f-]{36}$/i.test(String(v))) { deviceId = String(v); return deviceId; }
  } catch (e) {}
  const hex = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) out += '-';
    else if (i === 14) out += '4';
    else if (i === 19) out += hex[8 + Math.floor(Math.random() * 4)];
    else out += hex[Math.floor(Math.random() * 16)];
  }
  deviceId = out;
  try { host.storage.set('jianpian_device_id', out); } catch (e) {}
  return deviceId;
}
// ---- 结果缓存（host.storage）：10 分钟内直接用，失败回退旧缓存 ----
function cacheKey(s) {
  let h = 5381; const str = String(s);
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return 'jianpian_c1_' + h.toString(36) + '_' + str.length;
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
  try {
    host.storage.set(cacheKey(key), JSON.stringify({ t: Date.now(), data: data }));
    const idxKey = 'jianpian_c1_index';
    let idx = [];
    try { const raw = host.storage.get(idxKey); idx = raw ? JSON.parse(raw) : []; } catch (e) {}
    if (!Array.isArray(idx)) idx = [];
    idx = idx.filter(function (k) { return k !== key; });
    idx.push(key);
    while (idx.length > 40) {
      const old = idx.shift();
      try { host.storage.set(cacheKey(old), ''); } catch (e) {}
    }
    host.storage.set(idxKey, JSON.stringify(idx));
  } catch (e) {}
}
async function cached(key, ttl, loader) {
  const hit = cacheRead(key);
  if (hit && Date.now() - hit.t < ttl) return hit.data;
  try {
    const data = await loader();
    cacheWrite(key, data);
    return data;
  } catch (e) {
    if (hit) return hit.data;
    throw e;
  }
}
// ---- 接口请求：多路线依次试，错误点名每条路线 ----
let goodRoute = 0;
try {
  const g = Number(host.storage.get('jianpian_route'));
  if (g >= 0 && g < ROUTES.length) goodRoute = g;
} catch (e) {}
async function api(path, opts) {
  opts = opts || {};
  const order = ROUTES.map(function (_, i) { return i; })
    .sort(function (a, b) { return (a === goodRoute ? -1 : 0) - (b === goodRoute ? -1 : 0); });
  const fails = [];
  for (let oi = 0; oi < order.length; oi++) {
    const route = ROUTES[order[oi]];
    try {
      const req = {
        url: route.base + path,
        method: opts.method || 'GET',
        timeout: opts.timeout || 12000,
        headers: {
          'User-Agent': UA,
          'Accept': 'application/json',
          'X-Device-ID': getDeviceId(),
          'Referer': SITE + '/'
        }
      };
      if (opts.body !== undefined) {
        req.headers['Content-Type'] = 'application/json';
        req.body = JSON.stringify(opts.body);
      }
      const r = await __reqFallback(req);
      const status = Number(r && r.status) || 0;
      const body = (r && (r.body !== undefined ? r.body : (r.text !== undefined ? r.text : r.data))) || '';
      let j = null;
      try { j = typeof body === 'string' ? JSON.parse(body) : body; } catch (e) {}
      if (status >= 200 && status < 300 && j && typeof j === 'object') {
        if (goodRoute !== order[oi]) {
          goodRoute = order[oi];
          try { host.storage.set('jianpian_route', String(goodRoute)); } catch (e) {}
        }
        return j;
      }
      // 404 是内容层面的「不存在」（如该线路没有这一集），换路线也没用，直接抛
      if (status === 404) {
        const err = new Error(NAME + ' 内容不存在（' + route.label + ' HTTP 404）');
        err.status = 404;
        throw err;
      }
      fails.push(route.label + (status ? ' HTTP ' + status : ' 响应异常'));
    } catch (e) {
      if (e && e.status === 404) throw e;
      const msg = String((e && e.message) || e || '失败');
      fails.push(route.label + ' ' + (/timeout|timed out|超时/i.test(msg) ? '超时' : msg.slice(0, 40)));
    }
    // 播放解析（POST）只试前两条路线，避免慢线路把等待叠太长
    if (opts.method === 'POST' && oi >= 1) break;
  }
  throw host.error('E_NETWORK', NAME + ' 接口失败（' + fails.join('、') + '），稍后再试');
}
// ---- 列表条目 ----
function seasonTag(title) {
  const m = String(title || '').match(/第\s*([0-9一二三四五六七八九十]+)\s*季/);
  return m ? ('第' + m[1] + '季') : '';
}
function toItem(w) {
  if (!w || !w.id || !w.title) return null;
  const cover = w.poster_url || w.backdrop_url || '';
  const remarks = [];
  if (w.remarks) remarks.push(clean(w.remarks));
  if (w.year) remarks.push(String(w.year));
  if (w.area) remarks.push(clean(w.area));
  if (Number(w.score) > 0) remarks.push('评分' + Number(w.score).toFixed(1));
  if (w.entitlement_required) remarks.push('需权益');
  const tags = [];
  if (KIND_NAME[w.kind]) tags.push(KIND_NAME[w.kind]);
  const st = seasonTag(w.title);
  if (st) tags.push(st);
  (Array.isArray(w.tags) ? w.tags : []).forEach(function (t) {
    t = clean(t);
    if (t && tags.indexOf(t) < 0) tags.push(t);
  });
  return {
    id: String(w.id),
    title: clean(w.title),
    cover: cover,
    coverHeaders: cover ? { 'User-Agent': UA, 'Referer': SITE + '/' } : undefined,
    author: (Array.isArray(w.actors) ? w.actors.slice(0, 3).join(' / ') : ''),
    desc: clean(w.synopsis || w.summary || '').slice(0, 200),
    tags: tags.slice(0, 6),
    remarks: remarks.join(' · ').slice(0, 56)
  };
}
function toItems(list) {
  const seen = {}, out = [];
  (Array.isArray(list) ? list : []).forEach(function (w) {
    const it = toItem(w);
    if (!it || seen[it.id]) return;
    seen[it.id] = 1;
    out.push(it);
  });
  return out;
}
// ---- 分类 ----
async function catalogPage(catId, page) {
  // 接口游标分页：逐页缓存 next_cursor，翻到第 N 页时沿游标链补齐
  const pageSize = 36;
  let cursor = '';
  for (let p = 1; p <= page; p++) {
    const data = await cached('cat:' + catId + ':' + p, TTL, async function () {
      const j = await api('/catalog/works?' + qs({
        category: catId, content_scope: 'all', sort: 'latest',
        page_size: pageSize, cursor: cursor || undefined
      }));
      return {
        items: toItems(j.items),
        nextCursor: (j.next_cursor === undefined || j.next_cursor === null) ? '' : String(j.next_cursor)
      };
    });
    if (p === page) {
      return { items: data.items, page: page, hasMore: !!data.nextCursor, nextOffset: page + 1 };
    }
    if (!data.nextCursor) return { items: [], page: page, hasMore: false, nextOffset: page + 1 };
    cursor = data.nextCursor;
  }
  return { items: [], page: page, hasMore: false, nextOffset: page + 1 };
}
async function rankingPage(path, page) {
  const per = 24;
  const all = await cached('rank:' + path, TTL, async function () {
    const j = await api(path);
    return toItems(j.items);
  });
  const items = all.slice((page - 1) * per, page * per);
  return { items: items, page: page, hasMore: page * per < all.length, nextOffset: page + 1 };
}
async function categoryPage(catId, page) {
  if (catId === 'updates') return rankingPage('/rankings/latest?page_size=50', page);
  if (catId === 'ranking') return rankingPage('/rankings/popular?page_size=50', page);
  if (!KIND_NAME[catId]) catId = 'movie';
  return catalogPage(catId, page);
}
// ---- 详情 ----
function playableLines(manifest) {
  const lines = (Array.isArray(manifest && manifest.lines) ? manifest.lines : [])
    .filter(function (l) {
      if (!l || !l.key || l.entitlement_required) return false;
      if (l.key === 'co') return false; // 该线路是带非标准端口的 mp4，宿主禁非标准端口
      // protocols 标注不可靠（DS 线路标 custom，实际解析出 https m3u8），不按它过滤，
      // 播放解析时再校验地址格式，坏线路自动让备用线路顶上
      return Number(l.episode_count) > 0;
    });
  const maxCount = lines.reduce(function (m, l) { return Math.max(m, Number(l.episode_count) || 0); }, 0);
  return lines
    .map(function (l, i) { return { line: l, order: i }; })
    .sort(function (a, b) {
      const ca = Number(a.line.episode_count) >= maxCount ? 0 : 1;
      const cb = Number(b.line.episode_count) >= maxCount ? 0 : 1;
      if (ca !== cb) return ca - cb;
      const ra = LINE_RANK[a.line.key] !== undefined ? LINE_RANK[a.line.key] : 50;
      const rb = LINE_RANK[b.line.key] !== undefined ? LINE_RANK[b.line.key] : 50;
      if (ra !== rb) return ra - rb;
      return a.order - b.order;
    })
    .map(function (x) { return x.line; });
}
async function fetchDetail(workId) {
  return cached('detail:' + workId, TTL, async function () {
    const parts = await Promise.all([
      api('/works/' + encodeURIComponent(workId)),
      api('/works/' + encodeURIComponent(workId) + '/episodes?page_size=500'),
      api('/works/' + encodeURIComponent(workId) + '/playback-manifest')
    ]);
    const work = parts[0], epsResp = parts[1], manifest = parts[2];
    let episodes = Array.isArray(epsResp.items) ? epsResp.items.slice() : [];
    const total = Number(epsResp.total) || episodes.length;
    let guard = 1;
    while (episodes.length < total && guard < 5) {
      guard++;
      const more = await api('/works/' + encodeURIComponent(workId) +
        '/episodes?page_size=500&page=' + guard);
      if (!Array.isArray(more.items) || !more.items.length) break;
      episodes = episodes.concat(more.items);
    }
    if (!episodes.length && Array.isArray(manifest.episodes)) episodes = manifest.episodes.slice();
    return { work: work, episodes: episodes, manifest: manifest };
  });
}
// ---- 播放 ----
function streamHeaders() {
  return { 'User-Agent': UA, 'Referer': SITE + '/', 'Accept': '*/*' };
}
function absolutize(uri, baseUrl) {
  uri = String(uri || '').trim();
  if (/^https?:\/\//i.test(uri)) return uri;
  const m = String(baseUrl).match(/^(https?:\/\/[^/]+)(\/[^?#]*)?/i);
  if (!m) return uri;
  if (uri.indexOf('//') === 0) return (m[1].split(':')[0]) + ':' + uri;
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
// http m3u8：插件内拉清单改写为内联 hlsManifest（分片改绝对地址，可为 http）
async function inlinePlaylist(url) {
  const r = await __reqFallback({
    url: url, method: 'GET', timeout: 12000, headers: streamHeaders()
  });
  const status = Number(r && r.status) || 0;
  const text = String((r && (r.body !== undefined ? r.body : r.text)) || '');
  if (status < 200 || status >= 300 || text.indexOf('#EXTM3U') !== 0)
    throw new Error('清单拉取失败 HTTP ' + status);
  let segs = 0;
  const out = text.replace(/\r/g, '').split('\n').map(function (line) {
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
async function resolveLine(workId, epIndex, epKey, line) {
  const j = await api('/media/access', {
    method: 'POST',
    timeout: 20000,
    body: {
      work_id: Number(workId) || workId,
      episode_index: epIndex,
      episode_key: epKey,
      preferred_line_key: line.key
    }
  });
  const url = String(j.url || '').trim();
  if (!url) throw new Error('未返回播放地址');
  const lineName = clean((j.line && j.line.name) || line.name || line.key).replace(/线路$/, '');
  const name = lineName + '线路 ' + VER;
  if (/^https:\/\//i.test(url)) {
    // https 带非标准端口宿主同样拦截，剔除让备用线路顶上
    const pm = url.match(/^https:\/\/[^/:]+:(\d+)(\/|$)/i);
    if (pm && pm[1] !== '443') throw new Error('播放地址带非标准端口 :' + pm[1]);
    const format = /\.m3u8(\?|#|$)/i.test(url) || j.protocol === 'hls' ? 'hls'
      : (/\.flv(\?|#|$)/i.test(url) ? 'video/x-flv' : 'mp4');
    return { name: name, url: url, format: format, headers: streamHeaders() };
  }
  if (/^http:\/\//i.test(url) && /\.m3u8(\?|#|$)/i.test(url)) {
    const manifest = await inlinePlaylist(url);
    return {
      name: name, url: SITE + '/', format: 'hls',
      hlsManifest: manifest, headers: streamHeaders()
    };
  }
  if (/^http:\/\//i.test(url)) {
    // http FLV/MP4：内联清单单分片，宿主 URLSession 拉取（半糖/色 live 手机实测构造）
    return {
      name: name, url: SITE + '/', format: 'hls',
      hlsManifest: '#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:3600\n' +
        '#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:3600.0,\n' + url + '\n',
      headers: streamHeaders()
    };
  }
  throw new Error('播放地址格式异常');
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
    try {
      items = await cached('home', TTL, async function () {
        const j = await api('/pages/page_home?channel_id=recommend');
        const works = [];
        (Array.isArray(j.channels) ? j.channels : []).forEach(function (ch) {
          (Array.isArray(ch.blocks) ? ch.blocks : []).forEach(function (b) {
            (Array.isArray(b.items) ? b.items : []).forEach(function (it) {
              if (it && it.work) works.push(it.work);
            });
          });
        });
        return toItems(works).slice(0, 36);
      });
    } catch (e) {
      const r = await rankingPage('/rankings/latest?page_size=50', 1);
      items = r.items;
    }
    return {
      categories: CATS.map(function (c) { return { id: c.id, name: c.name }; }),
      items: items,
      hasMore: false
    };
  },
  async category(arg) {
    const page = Math.max(1, Number(arg && arg.page) || 1);
    let cid = String((arg && arg.id) || 'updates');
    const f = (arg && Array.isArray(arg.filters)) ? arg.filters.map(String) : [];
    if (cid === '__filter' || f.length) {
      const hit = f.filter(function (x) {
        return CATS.some(function (c) { return c.id === x || ('cat:' + c.id) === x; });
      })[0];
      if (hit) cid = hit.replace(/^cat:/, '');
      else if (cid === '__filter') cid = 'updates';
    }
    return categoryPage(cid, page);
  },
  async search(arg) {
    const page = Math.max(1, Number(arg && arg.page) || 1);
    const kw = String((arg && arg.keyword) || '').trim();
    if (!kw) return { items: [], page: page, hasMore: false };
    const data = await cached('search:' + kw + ':' + page, TTL, async function () {
      const j = await api('/search?' + qs({ q: kw, page_size: 36, page: page }));
      let items = toItems(j.items);
      // 精确同名排前（同名各季相邻，季在标题里分开标注）
      items = items.map(function (it, i) { return { it: it, i: i }; })
        .sort(function (a, b) {
          const sa = a.it.title === kw ? 0 : (a.it.title.indexOf(kw) === 0 ? 1 : 2);
          const sb = b.it.title === kw ? 0 : (b.it.title.indexOf(kw) === 0 ? 1 : 2);
          return sa !== sb ? sa - sb : a.i - b.i;
        })
        .map(function (x) { return x.it; });
      const hasMore = !!(j.page && j.page.has_more) ||
        (Number(j.found) > page * 36);
      return { items: items, hasMore: hasMore };
    });
    if (!data.items.length && page === 1)
      throw host.error('E_PARSE', NAME + ' 没搜到「' + kw + '」，换个关键词试试');
    return { items: data.items, page: page, hasMore: data.hasMore, nextOffset: page + 1 };
  },
  async detail(arg) {
    const workId = String((arg && arg.id) || '').trim();
    if (!workId) throw host.error('E_PARSE', NAME + ' 详情参数无效');
    const d = await fetchDetail(workId);
    const work = d.work || {};
    const episodes = d.episodes || [];
    const lines = playableLines(d.manifest);
    if (!lines.length || !episodes.length) {
      const all = Array.isArray(d.manifest && d.manifest.lines) ? d.manifest.lines : [];
      if (all.length && all.every(function (l) { return l.entitlement_required; }))
        throw host.error('E_PARSE', NAME + ' 该内容需站内权益，插件只播公开内容，换一部试试');
      throw host.error('E_PARSE', NAME + ' 该内容暂无可播放线路，换一部试试');
    }
    const isMovie = work.kind === 'movie';
    const cover = work.poster_url || work.backdrop_url || '';
    const meta = [work.year, work.area, work.language,
      (Array.isArray(work.classes) ? work.classes.join('/') : ''),
      work.remarks,
      Number(work.score) > 0 ? ('评分' + Number(work.score).toFixed(1)) : '']
      .filter(Boolean).join(' · ');
    const desc = [meta, clean(work.summary || '').slice(0, 1500),
      '线路名带 ' + VER + ' 才是新版；播放内核保持「自动」']
      .filter(Boolean).join('\n\n');
    const tags = [];
    if (KIND_NAME[work.kind]) tags.push(KIND_NAME[work.kind]);
    const st = seasonTag(work.title);
    if (st) tags.push(st);
    (Array.isArray(work.classes) ? work.classes : []).forEach(function (t) {
      t = clean(t);
      if (t && tags.indexOf(t) < 0) tags.push(t);
    });
    const firstCount = Math.min(Number(lines[0].episode_count) || episodes.length, episodes.length);
    return {
      title: clean(work.title) || workId,
      cover: cover,
      coverHeaders: cover ? { 'User-Agent': UA, 'Referer': SITE + '/' } : undefined,
      author: (Array.isArray(work.credits)
        ? work.credits.filter(function (c) { return c.role === 'actor'; })
            .slice(0, 4).map(function (c) { return c.name; }).join(' / ')
        : ''),
      description: desc.slice(0, 800),
      desc: desc,
      tags: tags.slice(0, 8),
      totalEps: firstCount,
      episodeLabel: firstCount > 1 ? ('共' + firstCount + '集') : '长视频',
      lines: lines.map(function (line, li) {
        const count = Math.min(Number(line.episode_count) || episodes.length, episodes.length);
        const base = clean(line.name || line.key).replace(/线路$/, '');
        const label = '线路' + (li + 1) + '·' + base + '线路' +
          (!isMovie && episodes.length > 1 ? '·' + count + '集' : '') + ' ' + VER;
        return {
          name: label,
          episodes: episodes.slice(0, count).map(function (ep, ei) {
            const idx = Number(ep.index);
            return {
              id: workId + ':' + line.key + ':' + (isNaN(idx) ? ei : idx) + ':' + String(ep.key),
              name: clean(ep.name) || (count > 1 ? ('第' + (ei + 1) + '集') : '正片')
            };
          })
        };
      })
    };
  },
  async play(arg) {
    const raw = String((arg && (arg.episodeId || arg.id)) || '');
    const parts = raw.split(':');
    if (parts.length < 4)
      throw host.error('E_PARSE', NAME + ' 播放信息无效，返回详情重新进入');
    const workId = parts[0], lineKey = parts[1];
    const epIndex = Number(parts[2]) || 0;
    const epKey = parts.slice(3).join(':');
    // 每次播放现查线路表（缓存≤10分钟）+ 现解析地址，签名地址不复用旧的
    let lines = [];
    try {
      const manifest = await cached('manifest:' + workId, TTL, async function () {
        return api('/works/' + encodeURIComponent(workId) + '/playback-manifest');
      });
      lines = playableLines(manifest)
        .filter(function (l) { return (Number(l.episode_count) || 0) > epIndex; });
    } catch (e) { lines = []; }
    const target = lines.filter(function (l) { return l.key === lineKey; })[0] ||
      { key: lineKey, name: lineKey };
    const order = [target].concat(lines.filter(function (l) { return l.key !== lineKey; }));
    const fails = [];
    const streams = [];
    // 目标线路与第一备用并行解析；凑够 2 条可播流为止，最多试 4 条线路
    // （只解析出 1 条时宿主无备用可切，死流就直接失败，故继续补一条）
    for (let start = 0; start < Math.min(order.length, 4) && streams.length < 2; start += 2) {
      const batch = order.slice(start, start + 2);
      const results = await Promise.all(batch.map(async function (line) {
        try {
          return { line: line, stream: await resolveLine(workId, epIndex, epKey, line) };
        } catch (e) {
          return { line: line, error: e };
        }
      }));
      results.forEach(function (r) {
        if (r.stream) streams.push(r.stream);
        else fails.push(clean(r.line.name || r.line.key) + ' ' +
          String((r.error && r.error.message) || r.error || '失败').slice(0, 60));
      });
    }
    if (streams.length) return { streams: streams };
    throw host.error('E_NETWORK', NAME + ' 这一集解析失败（' + fails.join('、') +
      '），换条线路或稍后再试');
  }
};
