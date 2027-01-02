// 黄果短剧·官网 v1.0.0（i短剧 idj1 版，天天更新）
// 黄果短剧·官网（huangguoai.com 官方域名，与现有黄果短剧同站同目录，作为官网线路备用）：最新短剧/短剧/漫剧/热门、多集选集 HLS、搜索，列表实时拉取天天更新。只播公开内容。成人内容。详情线路名带 v1.0.0 才是新版；播放内核保持自动。
// 列表/详情实时拉取（缓存最多 10 分钟，失败回退上次成功结果）；播放时现解析地址。
// 只播公开内容，不绕登录/人机验证/年龄门/实名，不破解付费/VIP/DRM/签名/清单解密。播放内核保持「自动」；详情线路名带 v1.0.0 才是新版。
const NAME = '黄果短剧·官网';
const VER = 'v1.0.0';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const SITE = 'https://huangguoai.com';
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
  return 'huangguo2_c1_' + h.toString(36) + '_' + str.length;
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

// 黄果短剧公开站接口（/api/videos/ 列表详情 + POST playback 取流）
const CATS = [
  { id: 'latest', name: '最新短剧', path: '/api/videos/?page=' },
  { id: 'duanju', name: '短剧', path: '/api/videos/?cate_id=24&page=' },
  { id: 'manju', name: '漫剧', path: '/api/videos/?cate_id=25&page=' },
  { id: 'hot', name: '热门', path: '/api/videos/?sort=hot&page=' }
];
async function api(path, opts) {
  opts = opts || {};
  const j = await httpJson(SITE + path, {
    method: opts.method || 'GET',
    timeout: 20000,
    headers: opts.method === 'POST'
      ? { 'User-Agent': UA, 'Accept': 'application/json', 'Referer': SITE + '/',
          'Content-Type': 'application/json' }
      : { 'User-Agent': UA, 'Accept': 'application/json', 'Referer': SITE + '/' },
    body: opts.body
  });
  return j.data !== undefined ? j.data : j;
}
function toItem(w) {
  if (!w || !w.id) return null;
  const title = w.title || w.name;
  if (!title) return null;
  const remarks = [w.episode_count ? ('共' + w.episode_count + '集') : '',
    String(w.created_at || '').slice(0, 10)].filter(Boolean).join(' · ');
  return mkItem(w.id, title, w.cover || '', remarks,
    (w.author && w.author.name) || '', [], w.description || '');
}
async function listPage(cat, page) {
  return cached('list:' + cat.id + ':' + page, async function () {
    const data = await api(cat.path + page);
    const list = Array.isArray(data) ? data : (data.items || data.list || []);
    const items = list.map(toItem).filter(Boolean);
    if (!items.length) throw host.error('E_PARSE', NAME + ' 分类无内容，稍后再试');
    const total = Number(data.total) || 0;
    return { items: items, page: page,
      hasMore: total ? page * items.length < total : items.length >= 20,
      nextOffset: page + 1 };
  });
}
async function fetchDetail(id) {
  return cached('detail:' + id, async function () {
    const data = await api('/api/videos/' + encodeURIComponent(id) + '/');
    const eps = (Array.isArray(data.episodes) ? data.episodes : [])
      .filter(function (e) { return e && Number(e.status) !== 0; })
      .map(function (e, i) {
        return { n: Number(e.ep_num) || (i + 1), name: clean(e.title) || ('第' + (i + 1) + '集') };
      })
      .sort(function (a, b) { return a.n - b.n; });
    return {
      title: clean(data.title || data.name || id),
      cover: data.cover || '',
      content: clean(data.description || '').slice(0, 1200),
      author: (data.author && data.author.name) || '',
      episodes: eps.length ? eps : [{ n: 1, name: '正片' }]
    };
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
    let cid = String((arg && arg.id) || 'latest');
    const f = (arg && Array.isArray(arg.filters)) ? arg.filters.map(String) : [];
    if (cid === '__filter' && f.length) cid = f[0];
    const cat = CATS.filter(function (c) { return c.id === cid; })[0] || CATS[0];
    return listPage(cat, page);
  },
  async search(arg) {
    const page = Math.max(1, Number(arg && arg.page) || 1);
    const kw = String((arg && arg.keyword) || '').trim();
    if (!kw) return { items: [], page: page, hasMore: false };
    const data = await cached('search:' + kw + ':' + page, async function () {
      return api('/api/search?q=' + encodeURIComponent(kw) + '&page=' + page);
    });
    const list = Array.isArray(data) ? data : (data.items || data.list || []);
    const items = list.map(toItem).filter(Boolean);
    if (!items.length && page === 1)
      throw host.error('E_PARSE', NAME + ' 没搜到「' + kw + '」，换个关键词试试');
    return { items: items, page: page, hasMore: items.length >= 20, nextOffset: page + 1 };
  },
  async detail(arg) {
    const id = String((arg && arg.id) || '').trim();
    const d = await fetchDetail(id);
    const desc = [d.content, '线路名带 ' + VER + ' 才是新版；播放内核保持「自动」'].filter(Boolean).join('\n\n');
    return {
      title: d.title, cover: d.cover,
      coverHeaders: d.cover ? { 'User-Agent': UA, 'Referer': SITE + '/' } : undefined,
      author: clean(d.author), description: desc.slice(0, 800), desc: desc,
      tags: [seasonTag(d.title)].filter(Boolean),
      totalEps: d.episodes.length,
      episodeLabel: d.episodes.length > 1 ? ('共' + d.episodes.length + '集') : '正片',
      lines: [{
        name: '线路1·直连' + (d.episodes.length > 1 ? '·' + d.episodes.length + '集' : '') + ' ' + VER,
        episodes: d.episodes.map(function (ep) {
          return { id: epId([id, ep.n]), name: ep.name };
        })
      }]
    };
  },
  async play(arg) {
    const parts = parseEpId((arg && (arg.episodeId || arg.id)) || '');
    if (parts.length < 2) throw host.error('E_PARSE', NAME + ' 播放信息无效，返回详情重新进入');
    const id = parts[0], n = Number(parts[1]) || 1;
    const data = await api('/api/videos/' + encodeURIComponent(id) + '/episodes/' + n + '/playback',
      { method: 'POST', body: '{}' });
    const streams = (data && data.streams) || {};
    const url = streams.main || streams.hevc || streams.preview || '';
    if (!url) throw host.error('E_PARSE', NAME + ' 这一集暂无公开播放地址，换一集试试');
    const extra = {};
    if (data.cdn && data.cdn.authKey && data.cdn.authValue)
      extra[data.cdn.authKey] = data.cdn.authValue;
    const stream = await streamFromUrl(url, '线路1·直连', SITE + '/video/' + id + '/', null, extra);
    return { streams: [stream] };
  }
};
