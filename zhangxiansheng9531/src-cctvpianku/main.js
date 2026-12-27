// 央视网片库 v1.0.3（i短剧 idj1 版，天天更新）
// 央视网片库（tv.cctv.com/yxg 公开站）：电视剧/动画片/纪录片/特别节目专辑，列表实时拉取，央视明文 HLS 选集播放，搜索。只播公开内容。播放内核保持自动；详情线路名带 v1.0.3 才是新版。
// 列表/详情实时拉取（缓存最多 10 分钟，失败回退上次成功结果）；播放时现解析地址。
// 只播公开内容，不绕登录、不破解付费/VIP/DRM/签名。播放内核保持「自动」；
// 详情线路名带 v1.0.3 才是新版。
const NAME = '央视网片库';
const VER = 'v1.0.3';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36';
const SITE = 'https://tv.cctv.com';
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
  return 'cctvpianku_c1_' + h.toString(36) + '_' + str.length;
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

// 央视网片库（tv.cctv.com/yxg 分类页专辑 + api.cntv.cn 分集 + vdn 明文 HLS）
const CATS = [
  { id: 'dsj', name: '电视剧', path: '/yxg/dsj/index.shtml' },
  { id: 'dhp', name: '动画片', path: '/yxg/dhp/index.shtml' },
  { id: 'jlp', name: '纪录片', path: '/yxg/jlp/index.shtml' }
];
function parseAlbums(html, catName) {
  const items = [], seen = {};
  const re = /href="https?:\/\/tv\.cctv\.com\/\d{4}\/\d{2}\/\d{2}\/(VIDA[0-9A-Za-z]+)\.shtml"[^>]*>([\s\S]{0,400}?)<\/a>/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    if (seen[m[1]]) continue;
    const seg = m[2];
    const img = seg.match(/<img[^>]+src="([^"]+)"/);
    const title = clean(seg.replace(/<img[^>]*>/g, ' '));
    if (!title) continue;
    seen[m[1]] = 1;
    items.push(mkItem(m[1], title, img ? img[1] : '', '', '', [catName], ''));
    if (items.length >= 60) break;
  }
  return items;
}
async function listPage(cat, page) {
  return cached('list:' + cat.id + ':' + page, async function () {
    const r = await httpText(SITE + cat.path, { timeout: 20000 });
    if (r.status >= 400) throw host.error('E_NETWORK', NAME + ' 分类页失败（HTTP ' + r.status + '）');
    const all = parseAlbums(r.body, cat.name);
    if (!all.length) throw host.error('E_PARSE', NAME + ' 分类页无内容，稍后再试');
    const per = 24;
    const items = all.slice((page - 1) * per, page * per);
    return { items: items, page: page, hasMore: page * per < all.length, nextOffset: page + 1 };
  });
}
async function fetchDetail(albumId) {
  return cached('detail:' + albumId, async function () {
    const j = await httpJson('https://api.cntv.cn/NewVideo/getVideoListByAlbumIdNew?' + qs({
      id: albumId, serviceId: 'tvcctv', n: 200
    }), { timeout: 20000, headers: { 'User-Agent': UA, 'Accept': 'application/json', 'Referer': SITE + '/yxg/' } });
    const list = (j.data && Array.isArray(j.data.list)) ? j.data.list : [];
    const episodes = list.filter(function (e) { return e && e.guid; }).map(function (e, i) {
      return { guid: e.guid, name: clean(e.title) || ('第' + (i + 1) + '集'),
        image: e.image || '', brief: clean(e.brief || '').slice(0, 600) };
    });
    const firstTitle = episodes.length ? episodes[0].name : albumId;
    const title = clean(firstTitle.replace(/^《([^》]+)》.*$/, '$1'));
    return {
      title: title || albumId,
      cover: episodes.length ? episodes[0].image : '',
      content: episodes.length ? episodes[0].brief : '',
      episodes: episodes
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
    let cid = String((arg && arg.id) || 'dsj');
    const f = (arg && Array.isArray(arg.filters)) ? arg.filters.map(String) : [];
    if (cid === '__filter' && f.length) cid = f[0];
    const cat = CATS.filter(function (c) { return c.id === cid; })[0] || CATS[0];
    return listPage(cat, page);
  },
  async search(arg) {
    const page = Math.max(1, Number(arg && arg.page) || 1);
    const kw = String((arg && arg.keyword) || '').trim();
    if (!kw) return { items: [], page: page, hasMore: false };
    const r = await httpText('https://search.cctv.com/search.php?qtext=' +
      encodeURIComponent(kw) + '&type=video', { timeout: 20000 });
    const items = parseAlbums(r.body, '搜索');
    if (!items.length)
      throw host.error('E_PARSE', NAME + ' 没搜到「' + kw + '」的片库专辑，换个关键词或从分类里找');
    return { items: items, page: page, hasMore: false, nextOffset: page + 1 };
  },
  async detail(arg) {
    const albumId = String((arg && arg.id) || '').trim();
    const d = await fetchDetail(albumId);
    if (!d.episodes.length) throw host.error('E_PARSE', NAME + ' 该专辑暂无公开分集，换一部试试');
    const desc = [d.content, '央视明文 HLS；线路名带 ' + VER + ' 才是新版；播放内核保持「自动」']
      .filter(Boolean).join('\n\n');
    return {
      title: d.title, cover: d.cover,
      coverHeaders: d.cover ? { 'User-Agent': UA, 'Referer': SITE + '/' } : undefined,
      author: '', description: desc.slice(0, 800), desc: desc,
      tags: [seasonTag(d.title)].filter(Boolean),
      totalEps: d.episodes.length,
      episodeLabel: d.episodes.length > 1 ? ('共' + d.episodes.length + '集') : '正片',
      lines: [{
        name: '线路1·央视HLS' + (d.episodes.length > 1 ? '·' + d.episodes.length + '集' : '') + ' ' + VER,
        episodes: d.episodes.map(function (ep) {
          return { id: epId([albumId, ep.guid]), name: ep.name };
        })
      }]
    };
  },
  async play(arg) {
    const parts = parseEpId((arg && (arg.episodeId || arg.id)) || '');
    if (parts.length < 2) throw host.error('E_PARSE', NAME + ' 播放信息无效，返回详情重新进入');
    const guid = parts[1];
    const j = await httpJson('https://vdn.apps.cntv.cn/api/getHttpVideoInfo.do?pid=' +
      encodeURIComponent(guid), {
      timeout: 20000,
      headers: { 'User-Agent': UA, 'Accept': 'application/json', 'Referer': SITE + '/' }
    });
    const url = j.hls_url || (j.manifest && j.manifest.hls_h5e_url) || '';
    if (!url) throw host.error('E_PARSE', NAME + ' 这一集暂无公开播放地址，换一集试试');
    const stream = await streamFromUrl(url, '线路1·央视HLS', SITE + '/');
    return { streams: [stream] };
  }
};
