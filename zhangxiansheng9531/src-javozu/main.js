// javozu v1.0.1（i短剧 idj1 版，天天更新）
// javozu（javozu.com 公开站）：最新添加/最多观看/时长最长及热门标签分类，列表实时拉取天天更新，番号/关键词搜索，MP4 720p 直链播放。只播公开内容。播放内核保持自动；详情线路名带 v1.0.1 才是新版。
// 列表/详情实时拉取（缓存最多 10 分钟，失败回退上次成功结果）；播放时现解析地址。
// 只播公开内容，不绕登录、不破解付费/VIP/DRM/签名。播放内核保持「自动」；
// 详情线路名带 v1.0.1 才是新版。
const NAME = 'javozu';
const VER = 'v1.0.1';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36';
const SITE = 'https://javozu.com';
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
  return 'javozu_c1_' + h.toString(36) + '_' + str.length;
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

// javozu：storage.javozu.com 公开 /api/list 列表/搜索 + /api/video/<id> MP4 直链（720p 优先）
const API = 'https://storage.javozu.com';
const VIDEO_HOSTS = ['storage.javozu.com', 'storage1.javozu.com', 'storage2.javozu.com'];
const CATS = [
  { id: 'sort:date', name: '最新添加' },
  { id: 'sort:views', name: '最多观看' },
  { id: 'sort:duration', name: '时长最长' },
  { id: 'q:巨乳', name: '巨乳' },
  { id: 'q:人妻', name: '人妻' },
  { id: 'q:熟女', name: '熟女' },
  { id: 'q:美少女', name: '美少女' },
  { id: 'q:中出', name: '中出' },
  { id: 'q:苗条', name: '苗条' }
];
function apiHeaders() {
  return { 'User-Agent': UA, 'Accept': 'application/json,*/*', 'Referer': SITE + '/' };
}
function toItem(it, catName) {
  const slug = String(it.slug || String(it.url || '').replace(/^\//, ''));
  const title = (it.label_i18n && (it.label_i18n.zh || it.label_i18n['zh-Hans'])) || it.label || slug;
  const remarks = [it.duration, it.quality].filter(Boolean).join(' · ');
  return mkItem(slug, title, it.poster || '', remarks, '', [catName], '');
}
async function listApi(params, catName, page) {
  const url = API + '/api/list?' + qs(params);
  const data = await cached('list:' + url, async function () {
    const r = await httpText(url, { timeout: 20000, headers: apiHeaders() });
    if (r.status === 429) throw host.error('E_NETWORK', NAME + ' 接口限流（HTTP 429），稍后再试');
    let j = null;
    try { j = JSON.parse(r.body); } catch (e) {}
    if (r.status < 200 || r.status >= 300 || !j || !Array.isArray(j.items))
      throw host.error('E_NETWORK', NAME + ' 列表接口失败（HTTP ' + r.status + '），稍后再试');
    return j;
  });
  const items = data.items.map(function (it) { return toItem(it, catName); })
    .filter(function (x) { return x.id && x.title; });
  return {
    items: items, page: page,
    hasMore: page < (Number(data.pages) || page), nextOffset: page + 1
  };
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
    const r = await listApi({ sort: 'date', page: 1 }, CATS[0].name, 1);
    return { categories: CATS.map(function (c) { return { id: c.id, name: c.name }; }), items: r.items.slice(0, 36), hasMore: r.hasMore };
  },
  async category(arg) {
    const page = Math.max(1, Number(arg && arg.page) || 1);
    let cid = String((arg && arg.id) || CATS[0].id);
    const f = (arg && Array.isArray(arg.filters)) ? arg.filters.map(String) : [];
    if (cid === '__filter' && f.length) cid = f[0].replace(/^cat:/, '');
    const cat = CATS.filter(function (c) { return c.id === cid; })[0] || CATS[0];
    const parts = cat.id.split(':');
    const params = { page: page };
    params[parts[0]] = parts.slice(1).join(':');
    return listApi(params, cat.name, page);
  },
  async search(arg) {
    const page = Math.max(1, Number(arg && arg.page) || 1);
    const kw = String((arg && arg.keyword) || '').trim();
    if (!kw) return { items: [], page: page, hasMore: false };
    const r = await listApi({ q: kw, page: page }, '搜索', page);
    if (!r.items.length && page === 1)
      throw host.error('E_PARSE', NAME + ' 没搜到「' + kw + '」，换个番号或关键词试试');
    return r;
  },
  async detail(arg) {
    const slug = String((arg && arg.id) || '').trim().replace(/^\//, '');
    if (!/^[a-z0-9][a-z0-9-]*$/i.test(slug)) throw host.error('E_PARSE', NAME + ' 详情参数无效');
    const d = await cached('detail:' + slug, async function () {
      const r = await httpText(SITE + '/' + slug, { timeout: 20000 });
      if (r.status >= 400) throw host.error('E_NETWORK', NAME + ' 详情页失败（HTTP ' + r.status + '）');
      const html = r.body;
      const titleM = html.match(/<h1[^>]*>([^<]+)</) ||
        html.match(/property="og:title"\s+content="([^"]+)"/);
      const coverM = html.match(/property="og:image"\s+content="([^"]+)"/) ||
        html.match(/<video[^>]+poster="([^"]+)"/);
      const descM = html.match(/property="og:description"\s+content="([^"]+)"/);
      const vidM = html.match(/data-video-id="(\d+)"/);
      const tags = [], seen = {};
      const re = /href="\/(?:categories|models)\/[^"]+"[^>]*>([^<]+)</g;
      let m;
      while ((m = re.exec(html)) !== null) {
        const t = clean(m[1]);
        if (t && !seen[t] && t !== 'Categories' && t !== 'Models') { seen[t] = 1; tags.push(t); }
        if (tags.length >= 8) break;
      }
      return {
        title: titleM ? clean(titleM[1]) : slug,
        cover: coverM ? absolutize(clean(coverM[1]), SITE + '/') : '',
        content: descM ? clean(descM[1]).slice(0, 600) : '',
        vid: vidM ? vidM[1] : ((slug.match(/-(\d+)$/) || [])[1] || ''),
        tags: tags
      };
    });
    if (!d.vid) throw host.error('E_PARSE', NAME + ' 该内容暂无公开播放信息，换一部试试');
    const desc = [d.content, '线路名带 ' + VER + ' 才是新版；播放内核保持「自动」']
      .filter(Boolean).join('\n\n');
    return {
      title: d.title, cover: d.cover,
      coverHeaders: d.cover ? { 'User-Agent': UA, 'Referer': SITE + '/' } : undefined,
      author: '', description: desc.slice(0, 800), desc: desc,
      tags: d.tags, totalEps: 1, episodeLabel: '长视频',
      lines: [{
        name: '线路1·MP4 ' + VER,
        episodes: [{ id: d.vid, name: '正片' }]
      }]
    };
  },
  async play(arg) {
    const vid = String((arg && (arg.episodeId || arg.id)) || '').trim();
    if (!/^\d+$/.test(vid)) throw host.error('E_PARSE', NAME + ' 播放信息无效，返回详情重新进入');
    let data = null;
    const fails = [];
    for (let i = 0; i < VIDEO_HOSTS.length && !data; i++) {
      try {
        const r = await httpText('https://' + VIDEO_HOSTS[i] + '/api/video/' + vid,
          { timeout: 15000, headers: apiHeaders() });
        if (r.status === 429) { fails.push('HTTP 429 限流'); break; }
        let j = null;
        try { j = JSON.parse(r.body); } catch (e) {}
        if (r.status >= 200 && r.status < 300 && j && (j.qualities || j.servers)) data = j;
        else fails.push(VIDEO_HOSTS[i] + ' HTTP ' + r.status);
      } catch (e) { fails.push(VIDEO_HOSTS[i] + ' ' + String((e && e.message) || e).slice(0, 30)); }
    }
    if (!data) throw host.error('E_NETWORK', NAME + ' 播放接口失败（' + fails.join('、') + '），稍后再试');
    const cand = [];
    const seen = {};
    function addQ(q, serverId) {
      if (!q || !q.url || seen[q.url]) return;
      seen[q.url] = 1;
      const h = String(q.label || '').match(/(\d+)/);
      cand.push({ url: q.url, label: q.label || 'MP4', height: h ? Number(h[1]) : 0, server: serverId || '' });
    }
    (data.servers || []).forEach(function (s) {
      (s.qualities || []).forEach(function (q) { addQ(q, s.id); });
    });
    (data.qualities || []).forEach(function (q) { addQ(q, ''); });
    cand.sort(function (a, b) { return b.height - a.height; });
    const streams = [];
    for (let i = 0; i < cand.length && streams.length < 3; i++) {
      try {
        streams.push(await streamFromUrl(cand[i].url,
          '线路' + (streams.length + 1) + '·' + cand[i].label + (cand[i].server ? '·' + cand[i].server : ''),
          SITE + '/'));
      } catch (e) {}
    }
    if (!streams.length) throw host.error('E_NETWORK', NAME + ' 暂无公开播放地址，换一部试试');
    return { streams: streams };
  }
};
