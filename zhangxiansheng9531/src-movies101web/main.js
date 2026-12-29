// 101Movies Web v1.0.3（i短剧 idj1 版，天天更新）
// 101Movies（101movies.pages.dev 公开站）：热门电影/热门剧集/电影库/剧集库，TMDB 列表实时拉取，多源聚合选集（集数最全优先），搜索。只播公开内容。播放内核保持自动；详情线路名带 v1.0.3 才是新版。
// 列表/详情实时拉取（缓存最多 10 分钟，失败回退上次成功结果）；播放时现解析地址。
// 只播公开内容，不绕登录、不破解付费/VIP/DRM/签名。播放内核保持「自动」；
// 详情线路名带 v1.0.3 才是新版。
const NAME = '101Movies Web';
const VER = 'v1.0.3';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36';
const SITE = 'https://101movies.pages.dev';
const TTL = 10 * 60 * 1000;
function clean(s) {
  return String(s === undefined || s === null ? '' : s)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&ndash;|&mdash;/g, '-')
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
function cacheKey(s) {
  let h = 5381; const str = String(s);
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return 'movies101web_c1_' + h.toString(36) + '_' + str.length;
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
async function httpText(url, opts) {
  opts = opts || {};
  const req = {
    url: url,
    method: opts.method || 'GET',
    timeout: opts.timeout || 20000,
    headers: opts.headers || { 'User-Agent': UA, 'Accept': '*/*', 'Referer': SITE + '/' }
  };
  if (opts.body !== undefined) req.body = opts.body;
  if (opts.cookies) req.cookies = opts.cookies;
  const r = await __reqFallback(req);
  const body = (r && (r.body !== undefined ? r.body : (r.text !== undefined ? r.text : r.data))) || '';
  return { status: Number(r && r.status) || 0, body: typeof body === 'string' ? body : JSON.stringify(body) };
}
async function httpJson(url, opts) {
  const r = await httpText(url, opts);
  let j = null;
  try { j = JSON.parse(r.body); } catch (e) {}
  if (r.status < 200 || r.status >= 300 || !j || typeof j !== 'object')
    throw host.error('E_NETWORK', NAME + ' 接口失败（HTTP ' + r.status + '），稍后再试');
  return j;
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
function streamHeaders(referer) {
  return { 'User-Agent': UA, 'Referer': referer || (SITE + '/'), 'Accept': '*/*' };
}
async function inlinePlaylist(url, referer, cookies) {
  const r = await httpText(url, { timeout: 20000, headers: streamHeaders(referer), cookies: cookies });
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
// https 直连优先；http m3u8 内联清单；http flv/mp4 内联单分片（宿主拉取跟随代理规则）
async function streamFromUrl(url, label, referer, cookies, extraHeaders) {
  url = String(url || '').trim();
  if (!url) throw new Error('无播放地址');
  const headers = streamHeaders(referer);
  if (extraHeaders) Object.keys(extraHeaders).forEach(function (k) { headers[k] = extraHeaders[k]; });
  const name = label + ' ' + VER;
  if (/^https:\/\//i.test(url)) {
    const pm = url.match(/^https:\/\/[^/:]+:(\d+)(\/|$)/i);
    if (pm && pm[1] !== '443') throw new Error('播放地址带非标准端口 :' + pm[1]);
    const format = /\.m3u8(\?|#|$)/i.test(url) ? 'hls'
      : (/\.flv(\?|#|$)/i.test(url) ? 'video/x-flv' : 'mp4');
    return { name: name, url: url, format: format, headers: headers };
  }
  if (/^http:\/\//i.test(url) && /\.m3u8(\?|#|$)/i.test(url)) {
    const manifest = await inlinePlaylist(url, referer, cookies);
    return { name: name, url: SITE + '/', format: 'hls', hlsManifest: manifest, headers: headers };
  }
  if (/^http:\/\//i.test(url)) {
    return {
      name: name, url: SITE + '/', format: 'hls',
      hlsManifest: '#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:3600\n' +
        '#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:3600.0,\n' + url + '\n',
      headers: headers
    };
  }
  throw new Error('播放地址格式异常');
}
function b64decode(s) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  s = String(s || '').replace(/[^A-Za-z0-9+/=]/g, '');
  let out = '';
  for (let i = 0; i < s.length; i += 4) {
    const a = chars.indexOf(s.charAt(i)), b = chars.indexOf(s.charAt(i + 1));
    const c = s.charAt(i + 2) === '=' ? -1 : chars.indexOf(s.charAt(i + 2));
    const d = s.charAt(i + 3) === '=' ? -1 : chars.indexOf(s.charAt(i + 3));
    if (a < 0 || b < 0) break;
    out += String.fromCharCode((a << 2) | (b >> 4));
    if (c >= 0) out += String.fromCharCode(((b & 15) << 4) | (c >> 2));
    if (d >= 0) out += String.fromCharCode(((c & 3) << 6) | d);
  }
  return out;
}
function decodePlayerUrl(url, encrypt) {
  url = String(url || '');
  try {
    if (String(encrypt) === '2') return decodeURIComponent(b64decode(url));
    if (String(encrypt) === '1') return decodeURIComponent(url);
  } catch (e) {}
  return url;
}
function seasonTag(title) {
  const m = String(title || '').match(/第\s*([0-9一二三四五六七八九十]+)\s*季/);
  return m ? ('第' + m[1] + '季') : '';
}
function mkItem(id, title, cover, remarks, author, tags, desc) {
  cover = cover ? absolutize(clean(cover), SITE + '/') : '';
  if (cover.indexOf('http://') === 0) cover = 'https://' + cover.slice(7);
  const t = [];
  const st = seasonTag(title);
  if (st) t.push(st);
  (tags || []).forEach(function (x) { x = clean(x); if (x && t.indexOf(x) < 0) t.push(x); });
  return {
    id: String(id), title: clean(title), cover: cover,
    coverHeaders: cover ? { 'User-Agent': UA, 'Referer': SITE + '/' } : undefined,
    author: clean(author || '').slice(0, 60),
    desc: clean(desc || '').slice(0, 200),
    tags: t.slice(0, 6),
    remarks: clean(remarks || '').slice(0, 56)
  };
}
function epId(parts) {
  return parts.map(function (p) { return encodeURIComponent(String(p)); }).join('|');
}
function parseEpId(raw) {
  return String(raw || '').split('|').map(function (p) {
    try { return decodeURIComponent(p); } catch (e) { return p; }
  });
}

// 101Movies 公开站接口（/api/tmdb/* 列表搜索 + /api/vod/resolve 多源解析，公开 tk 参数）
const TK = '5uSRFXX3Nn6cxf2L';
const CATS = [
  { id: 'trending-movie', name: '热门电影', path: '/api/tmdb/trending/movie?v=8' },
  { id: 'trending-tv', name: '热门剧集', path: '/api/tmdb/trending/tv?v=8' },
  { id: 'discover-movie', name: '电影库', path: '/api/tmdb/discover/movie?v=8' },
  { id: 'discover-tv', name: '剧集库', path: '/api/tmdb/discover/tv?v=8' }
];
async function api(path) {
  const sep = path.indexOf('?') >= 0 ? '&' : '?';
  return httpJson(SITE + path + sep + 'tk=' + TK, {
    timeout: 20000,
    headers: { 'User-Agent': UA, 'Accept': 'application/json', 'Referer': SITE + '/' }
  });
}
function toItem(w, fallbackType) {
  if (!w || !w.id) return null;
  const type = w.media_type || fallbackType || 'movie';
  if (type !== 'movie' && type !== 'tv') return null;
  const title = w.zh_title || w.title || w.name || w.original_title || w.original_name;
  if (!title) return null;
  const cover = w.poster_path ? ('https://image.tmdb.org/t/p/w500' + w.poster_path) : '';
  const year = String(w.release_date || w.first_air_date || '').slice(0, 4);
  const remarks = [year, Number(w.vote_average) > 0 ? ('评分' + Number(w.vote_average).toFixed(1)) : '']
    .filter(Boolean).join(' · ');
  return mkItem(type + ':' + w.id, title, cover, remarks, '',
    [type === 'tv' ? '剧集' : '电影'], w.overview || '');
}
async function listPage(cat, page) {
  return cached('list:' + cat.id + ':' + page, async function () {
    const sep = cat.path.indexOf('?') >= 0 ? '&' : '?';
    const j = await api(cat.path + (page > 1 ? (sep + 'page=' + page) : ''));
    const type = cat.id.indexOf('tv') >= 0 ? 'tv' : 'movie';
    const items = (Array.isArray(j.results) ? j.results : [])
      .map(function (w) { return toItem(w, type); }).filter(Boolean);
    if (!items.length) throw host.error('E_PARSE', NAME + ' 分类无内容，稍后再试');
    return { items: items, page: page, hasMore: page < (Number(j.total_pages) || 1), nextOffset: page + 1 };
  });
}
async function resolveSources(type, tmdbId, season) {
  const key = 'resolve:' + type + ':' + tmdbId + ':' + (season || '');
  return cached(key, async function () {
    let path = '/api/vod/resolve?type=' + type + '&id=' + encodeURIComponent(tmdbId) + '&v=17';
    if (type === 'tv' && season) path += '&season=' + season;
    const j = await api(path);
    const sources = (Array.isArray(j.sources) ? j.sources : []).map(function (s) {
      const eps = (Array.isArray(s.episodes) ? s.episodes : []).filter(function (e) {
        return e && /^https?:\/\//i.test(String(e.url || ''));
      }).map(function (e) { return { name: clean(e.name) || '正片', url: String(e.url) }; });
      return { name: clean(s.sourceName || s.sourceId || '线路'), quality: clean(s.quality || ''),
        vodName: clean(s.vodName || ''), pic: s.vodPic || '', episodes: eps };
    }).filter(function (s) { return s.episodes.length; });
    sources.sort(function (a, b) { return b.episodes.length - a.episodes.length; });
    return { title: clean(j.searchQuery || ''), sources: sources };
  });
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
    const r = await listPage(CATS[0], 1);
    return { categories: CATS.map(function (c) { return { id: c.id, name: c.name }; }),
      items: r.items.slice(0, 36), hasMore: false };
  },
  async category(arg) {
    const page = Math.max(1, Number(arg && arg.page) || 1);
    let cid = String((arg && arg.id) || CATS[0].id);
    const f = (arg && Array.isArray(arg.filters)) ? arg.filters.map(String) : [];
    if (cid === '__filter' && f.length) cid = f[0];
    const cat = CATS.filter(function (c) { return c.id === cid; })[0] || CATS[0];
    return listPage(cat, page);
  },
  async search(arg) {
    const page = Math.max(1, Number(arg && arg.page) || 1);
    const kw = String((arg && arg.keyword) || '').trim();
    if (!kw) return { items: [], page: page, hasMore: false };
    const j = await cached('search:' + kw + ':' + page, async function () {
      return api('/api/tmdb/search?q=' + encodeURIComponent(kw) + '&v=16' +
        (page > 1 ? ('&page=' + page) : ''));
    });
    const items = (Array.isArray(j.results) ? j.results : [])
      .map(function (w) { return toItem(w, w.media_type); }).filter(Boolean);
    if (!items.length && page === 1)
      throw host.error('E_PARSE', NAME + ' 没搜到「' + kw + '」，换个关键词试试');
    return { items: items, page: page, hasMore: page < (Number(j.total_pages) || 1), nextOffset: page + 1 };
  },
  async detail(arg) {
    const raw = String((arg && arg.id) || '');
    const p = raw.split(':');
    const type = p[0] === 'tv' ? 'tv' : 'movie';
    const tmdbId = p.slice(1).join(':') || raw;
    // 剧集先探第 1 季；多季在详情里以季为线路组（每季重新解析）
    const seasons = type === 'tv' ? [1, 2, 3, 4, 5] : [0];
    const lines = [];
    let title = '', cover = '';
    for (let si = 0; si < seasons.length; si++) {
      let data = null;
      try { data = await resolveSources(type, tmdbId, seasons[si]); } catch (e) { data = null; }
      if (!data || !data.sources.length) {
        if (si === 0) continue;
        break;
      }
      if (!title) title = data.title;
      data.sources.slice(0, type === 'tv' ? 3 : 6).forEach(function (s, li) {
        if (!cover && s.pic) cover = s.pic;
        lines.push({
          label: (type === 'tv' ? ('第' + seasons[si] + '季·') : '') +
            '线路' + (li + 1) + (s.quality ? '·' + s.quality : ''),
          season: seasons[si], sourceIdx: li,
          episodes: s.episodes
        });
      });
      if (type !== 'tv') break;
      // 该季集数很少时下一季多半不存在，避免无谓请求
      const maxEps = Math.max.apply(null, data.sources.map(function (s) { return s.episodes.length; }));
      if (maxEps < 2) break;
    }
    if (!lines.length)
      throw host.error('E_PARSE', NAME + ' 该内容暂无公开可播放源，换一部试试');
    const first = lines[0].episodes.length;
    const desc = '多源聚合解析，集数最全线路优先；线路名带 ' + VER + ' 才是新版；播放内核保持「自动」';
    return {
      title: title || tmdbId, cover: cover,
      coverHeaders: cover ? { 'User-Agent': UA, 'Referer': SITE + '/' } : undefined,
      author: '', description: desc, desc: desc,
      tags: [type === 'tv' ? '剧集' : '电影', seasonTag(title)].filter(Boolean),
      totalEps: first,
      episodeLabel: first > 1 ? ('共' + first + '集') : '正片',
      lines: lines.map(function (line) {
        return {
          name: line.label + (line.episodes.length > 1 ? '·' + line.episodes.length + '集' : '') + ' ' + VER,
          episodes: line.episodes.map(function (ep, ei) {
            return { id: epId([type, tmdbId, line.season, line.sourceIdx, ei]), name: ep.name };
          })
        };
      })
    };
  },
  async play(arg) {
    const parts = parseEpId((arg && (arg.episodeId || arg.id)) || '');
    if (parts.length < 5) throw host.error('E_PARSE', NAME + ' 播放信息无效，返回详情重新进入');
    const type = parts[0], tmdbId = parts[1];
    const season = Number(parts[2]) || 0, sourceIdx = Number(parts[3]) || 0, ei = Number(parts[4]) || 0;
    const data = await resolveSources(type, tmdbId, season);
    const order = data.sources.map(function (s, i) { return i; })
      .sort(function (a, b) { return (a === sourceIdx ? -1 : 0) - (b === sourceIdx ? -1 : 0); });
    const streams = [], fails = [];
    for (let oi = 0; oi < order.length && streams.length < 2; oi++) {
      const s = data.sources[order[oi]];
      const ep = s.episodes[Math.min(ei, s.episodes.length - 1)];
      if (!ep) continue;
      try {
        streams.push(await streamFromUrl(ep.url,
          '线路' + (order[oi] + 1) + (s.quality ? '·' + s.quality : ''), SITE + '/'));
      } catch (e) { fails.push(s.name + ' ' + String((e && e.message) || e).slice(0, 40)); }
    }
    if (streams.length) return { streams: streams };
    throw host.error('E_NETWORK', NAME + ' 这一集解析失败（' + fails.join('、') + '），换条线路或稍后再试');
  }
};
