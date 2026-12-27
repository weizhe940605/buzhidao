// 哔哩哔哩 v1.0.3（i短剧 idj1 版，天天更新）
// 哔哩哔哩（bilibili.com 公开接口）：热门及全部分区，列表实时拉取，分P选集，搜索，免登录公开清晰度 MP4 播放（不解锁会员画质）。播放内核保持自动；详情线路名带 v1.0.3 才是新版。
// 列表/详情实时拉取（缓存最多 10 分钟，失败回退上次成功结果）；播放时现解析地址。
// 只播公开内容，不绕登录、不破解付费/VIP/DRM/签名。播放内核保持「自动」；
// 详情线路名带 v1.0.3 才是新版。
const NAME = '哔哩哔哩';
const VER = 'v1.0.3';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36';
const SITE = 'https://www.bilibili.com';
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
  return 'bilibili_c1_' + h.toString(36) + '_' + str.length;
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

// 哔哩哔哩公开接口（热门/分区/搜索/详情/MP4 播放，免登录公开清晰度）
const CATS = [
  { id: 'popular', name: '热门', rid: 0 },
  { id: '1', name: '动画', rid: 1 },
  { id: '3', name: '音乐', rid: 3 },
  { id: '4', name: '游戏', rid: 4 },
  { id: '5', name: '娱乐', rid: 5 },
  { id: '36', name: '知识', rid: 36 },
  { id: '188', name: '科技', rid: 188 },
  { id: '160', name: '生活', rid: 160 },
  { id: '119', name: '鬼畜', rid: 119 },
  { id: '129', name: '舞蹈', rid: 129 },
  { id: '155', name: '时尚', rid: 155 },
  { id: '5x', name: '影视', rid: 181 }
];
let buvid = '';
async function cookies() {
  if (buvid) return { buvid3: buvid };
  try {
    const saved = host.storage.get('bilibili_buvid3');
    if (saved) { buvid = String(saved); return { buvid3: buvid }; }
  } catch (e) {}
  try {
    const j = await httpJson('https://api.bilibili.com/x/frontend/finger/spi', {
      headers: { 'User-Agent': UA, 'Accept': 'application/json', 'Referer': 'https://www.bilibili.com/' }
    });
    buvid = (j.data && j.data.b_3) || '';
    if (buvid) { try { host.storage.set('bilibili_buvid3', buvid); } catch (e) {} }
  } catch (e) {}
  return buvid ? { buvid3: buvid } : undefined;
}
async function api(path) {
  const j = await httpJson('https://api.bilibili.com' + path, {
    timeout: 20000,
    headers: { 'User-Agent': UA, 'Accept': 'application/json', 'Referer': 'https://www.bilibili.com/' },
    cookies: await cookies()
  });
  if (Number(j.code) !== 0)
    throw host.error('E_NETWORK', NAME + ' 接口失败（' + clean(j.message || j.code) + '），稍后再试');
  return j.data;
}
function fmtDuration(sec) {
  sec = Number(sec) || 0;
  if (!sec) return '';
  const m = Math.floor(sec / 60), s = sec % 60;
  return m + ':' + (s < 10 ? '0' : '') + s;
}
function toItem(w) {
  if (!w || !w.bvid || !w.title) return null;
  const remarks = [fmtDuration(w.duration),
    w.stat && w.stat.view ? ('播放' + Math.round(w.stat.view / 10000) + '万') : '',
    w.tname || ''].filter(Boolean).join(' · ');
  return mkItem(w.bvid, clean(w.title).replace(/<[^>]+>/g, ''), w.pic || '', remarks,
    (w.owner && w.owner.name) || w.author || '', [w.tname], w.desc || w.description || '');
}
async function listPage(cat, page) {
  return cached('list:' + cat.id + ':' + page, async function () {
    let data;
    if (cat.id === 'popular') {
      data = await api('/x/web-interface/popular?ps=30&pn=' + page);
    } else {
      data = await api('/x/web-interface/newlist?rid=' + cat.rid + '&ps=30&pn=' + page + '&type=0');
    }
    const list = (data && (data.list || data.archives)) || [];
    const items = list.map(toItem).filter(Boolean);
    if (!items.length) throw host.error('E_PARSE', NAME + ' 分类无内容，稍后再试');
    return { items: items, page: page, hasMore: items.length >= 20, nextOffset: page + 1 };
  });
}
async function fetchDetail(bvid) {
  return cached('detail:' + bvid, async function () {
    const data = await api('/x/web-interface/view?bvid=' + encodeURIComponent(bvid));
    const pages = (Array.isArray(data.pages) && data.pages.length)
      ? data.pages
      : [{ cid: data.cid, page: 1, part: data.title }];
    return {
      title: clean(data.title || bvid),
      cover: data.pic || '',
      content: clean(data.desc || '').slice(0, 1200),
      author: (data.owner && data.owner.name) || '',
      tname: data.tname || '',
      pages: pages.map(function (p, i) {
        return { cid: p.cid, name: clean(p.part) || ('第' + (i + 1) + 'P') };
      }).filter(function (p) { return p.cid; })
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
    let cid = String((arg && arg.id) || 'popular');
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
      return api('/x/web-interface/search/type?search_type=video&page=' + page +
        '&keyword=' + encodeURIComponent(kw));
    });
    const items = ((data && data.result) || []).map(toItem).filter(Boolean);
    if (!items.length && page === 1)
      throw host.error('E_PARSE', NAME + ' 没搜到「' + kw + '」，换个关键词试试');
    return { items: items, page: page,
      hasMore: page < (Number(data && data.numPages) || 1), nextOffset: page + 1 };
  },
  async detail(arg) {
    const bvid = String((arg && arg.id) || '').trim();
    const d = await fetchDetail(bvid);
    if (!d.pages.length) throw host.error('E_PARSE', NAME + ' 该视频暂无公开可播放分P，换一个试试');
    const desc = [d.content, '免登录公开清晰度（MP4）；线路名带 ' + VER + ' 才是新版；播放内核保持「自动」']
      .filter(Boolean).join('\n\n');
    const cover = d.cover ? absolutize(d.cover, SITE + '/') : '';
    return {
      title: d.title, cover: cover,
      coverHeaders: cover ? { 'User-Agent': UA, 'Referer': 'https://www.bilibili.com/' } : undefined,
      author: clean(d.author), description: desc.slice(0, 800), desc: desc,
      tags: [d.tname].filter(Boolean),
      totalEps: d.pages.length,
      episodeLabel: d.pages.length > 1 ? ('共' + d.pages.length + 'P') : '正片',
      lines: [{
        name: '线路1·MP4' + (d.pages.length > 1 ? '·' + d.pages.length + 'P' : '') + ' ' + VER,
        episodes: d.pages.map(function (p) {
          return { id: epId([bvid, p.cid]), name: p.name };
        })
      }]
    };
  },
  async play(arg) {
    const parts = parseEpId((arg && (arg.episodeId || arg.id)) || '');
    if (parts.length < 2) throw host.error('E_PARSE', NAME + ' 播放信息无效，返回详情重新进入');
    const bvid = parts[0], cid = parts[1];
    const data = await api('/x/player/playurl?bvid=' + encodeURIComponent(bvid) +
      '&cid=' + encodeURIComponent(cid) + '&qn=80&fnval=1&fnver=0&fourk=0&platform=html5&high_quality=1');
    const durl = (data && Array.isArray(data.durl)) ? data.durl : [];
    const streams = [], fails = [];
    for (let i = 0; i < durl.length && streams.length < 2; i++) {
      const url = durl[i].url || (Array.isArray(durl[i].backup_url) ? durl[i].backup_url[0] : '');
      try {
        streams.push(await streamFromUrl(url, '线路' + (i + 1) + '·MP4',
          'https://www.bilibili.com/video/' + bvid));
      } catch (e) { fails.push(String((e && e.message) || e).slice(0, 40)); }
    }
    if (streams.length) return { streams: streams };
    throw host.error('E_NETWORK', NAME + ' 播放地址解析失败（' + (fails.join('、') || '无公开流') + '），稍后再试');
  }
};
