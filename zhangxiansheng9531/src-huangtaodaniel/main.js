// 黄桃短剧·Daniel精品版 v1.0.4（i短剧 idj1 版，天天更新）
// 黄桃短剧（多线路域名公开站）：最新推荐/AI短剧/AI漫剧/AI魔改/AI美女/排行榜/最近更新，列表实时拉取天天更新，多集选集，搜索，HLS 播放。只播公开内容，不绕登录。播放内核保持自动；详情线路名带 v1.0.4 才是新版。
// 列表/详情实时拉取（缓存最多 10 分钟，失败回退上次成功结果）；播放时现解析地址。
// 只播公开内容，不绕登录、不破解付费/VIP/DRM/签名。播放内核保持「自动」；
// 详情线路名带 v1.0.4 才是新版。
const NAME = '黄桃短剧·Daniel精品版';
const VER = 'v1.0.4';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36';
const SITE = 'https://ruc.hdgssoxkt.cc';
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
  return 'huangtaodaniel_c1_' + h.toString(36) + '_' + str.length;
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

// 黄桃短剧：多线路域名服务端渲染列表 + /api/edge/request 桥转发播放接口（明文 JSON，无加密会话）
const LINES = [
  'https://ruc.hdgssoxkt.cc',
  'https://55b32.heghkknp.cc',
  'https://e60bb9.jjpahadw.cc',
  'https://aihuangdou.com'
];
const CATS = [
  { id: 'home', name: '最新推荐', path: '/' },
  { id: 'ai-duanju', name: 'AI短剧', path: '/ai-duanju/' },
  { id: 'ai-manju', name: 'AI漫剧', path: '/ai-manju/' },
  { id: 'ai-mogai', name: 'AI魔改', path: '/ai-mogai/' },
  { id: 'ai-meinv', name: 'AI美女', path: '/ai-meinv/' },
  { id: 'rankings', name: '排行榜', path: '/rankings/' },
  { id: 'updates', name: '最近更新', path: '/updates/' }
];
async function getPage(path) {
  const fails = [];
  for (let i = 0; i < LINES.length; i++) {
    try {
      const r = await httpText(LINES[i] + path, {
        timeout: 18000,
        headers: { 'User-Agent': UA, 'Accept': 'text/html,*/*', 'Referer': LINES[i] + '/' }
      });
      if (r.status >= 200 && r.status < 300 && r.body.length > 2000) return r.body;
      fails.push(LINES[i].replace('https://', '') + ' HTTP ' + r.status);
      if (r.status === 429) break;
    } catch (e) { fails.push(LINES[i].replace('https://', '') + ' ' + String((e && e.message) || e).slice(0, 30)); }
  }
  throw host.error('E_NETWORK', NAME + ' 线路都打不开（' + fails.join('、') + '），稍后再试');
}
function parseCards(html, catName) {
  const items = [], seen = {};
  const blocks = String(html).split(/<article[^>]*class="[^"]*(?:drama-card|video-card)[^"]*"/);
  for (let i = 1; i < blocks.length; i++) {
    const b = blocks[i].slice(0, 4000);
    const idM = b.match(/href="\/(?:drama|video)\/(\d+)\//);
    if (!idM || seen[idM[1]]) continue;
    const nameM = b.match(/data-track-item-name="([^"]+)"/) || b.match(/<h3[^>]*>([^<]+)<\/h3>/) ||
      b.match(/alt="《([^》]+)》封面"/);
    const title = clean(nameM ? nameM[1] : '');
    if (!title) continue;
    if (/最新入口|回家路|官方公告|防失联|备用入口|永久地址|最新地址|【公告】|公告[:：]/.test(title)) continue; // 纯公告/入口帖无视频，列表过滤
    const coverM = b.match(/data-src="(https:\/\/[^"]+)"/);
    const epsM = b.match(/class="eps-flag"[^>]*>([^<]+)</);
    const infoM = b.match(/<div class="card-info">[\s\S]*?<p>([^<]+)/);
    seen[idM[1]] = 1;
    items.push(mkItem(idM[1], title, coverM ? coverM[1] : '',
      epsM ? clean(epsM[1]) : '', '', [catName],
      infoM ? clean(infoM[1]) : ''));
    if (items.length >= 60) break;
  }
  if (!items.length) {
    // 排行榜页无卡片，用 JSON-LD ItemList（name+drama链接）
    const ld = /"@type":"ListItem","name":"([^"]+)","position":\d+,"url":"https?:\/\/[^"]+\/(?:drama|video)\/(\d+)\/"/g;
    let lm;
    while ((lm = ld.exec(html)) !== null) {
      if (seen[lm[2]] || !clean(lm[1])) continue;
      if (/最新入口|回家路|官方公告|防失联|备用入口|永久地址|最新地址|【公告】|公告[:：]/.test(clean(lm[1]))) continue;
      seen[lm[2]] = 1;
      items.push(mkItem(lm[2], lm[1], '', '排行榜', '', [catName], ''));
      if (items.length >= 60) break;
    }
  }
  if (!items.length) {
    const re = /href="\/(?:drama|video)\/(\d+)\/"[^>]*?(?:data-track-item-name="([^"]+)")?/g;
    let m;
    while ((m = re.exec(html)) !== null) {
      if (seen[m[1]] || !clean(m[2] || '')) continue;
      if (/最新入口|回家路|官方公告|防失联|备用入口|永久地址|最新地址|【公告】|公告[:：]/.test(clean(m[2]))) continue;
      seen[m[1]] = 1;
      items.push(mkItem(m[1], m[2], '', '', '', [catName], ''));
      if (items.length >= 60) break;
    }
  }
  return items;
}
async function listCat(cat, page) {
  const paged = ['ai-duanju', 'ai-manju', 'ai-mogai', 'ai-meinv'].indexOf(cat.id) >= 0;
  const path = cat.path + (paged && page > 1 ? page + '/' : '');
  const items = await cached('list:' + cat.id + ':' + page, async function () {
    return parseCards(await getPage(path), cat.name);
  });
  if (!items.length) throw host.error('E_PARSE', NAME + '「' + cat.name + '」暂时没内容，稍后再试');
  return { items: items, page: page, hasMore: paged && items.length >= 20, nextOffset: page + 1 };
}
async function fetchDetail(id) {
  return cached('detail:' + id, async function () {
    const html = await getPage('/video/' + id + '/');
    const titleM = html.match(/property="og:title"\s+content="《([^》]+)》/) ||
      html.match(/<title>《([^》]+)》/) || html.match(/<h1[^>]*>([^<]+)</);
    const coverM = html.match(/"poster":"(https:[^"]+)"/) ||
      html.match(/property="og:image"\s+content="([^"]+)"/);
    const descM = html.match(/name="description"\s+content="([^"]+)"/);
    const eps = [], seen = {};
    // 只取主剧 eps 数组（到 epsEndpoint 为止），页面下方推荐剧也有各自集数，不能混入
    const epsStart = html.indexOf('"eps":[');
    const epsEnd = epsStart >= 0 ? html.indexOf('],"epsEndpoint"', epsStart) : -1;
    const seg = (epsStart >= 0 && epsEnd > epsStart) ? html.slice(epsStart, epsEnd) : '';
    const re = /"dur":"([^"]*)"[^}]*?"n":(\d+),"title"/g;
    let m;
    while ((m = re.exec(seg)) !== null) {
      const n = Number(m[2]);
      if (seen[n]) continue;
      seen[n] = 1;
      eps.push({ n: n, dur: m[1] });
    }
    eps.sort(function (a, b) { return a.n - b.n; });
    if (!eps.length) {
      const total = Number((html.match(/"epTotal":(\d+)/) || [])[1]) || 1;
      for (let n = 1; n <= total; n++) eps.push({ n: n, dur: '' });
    }
    return {
      title: titleM ? clean(titleM[1]) : String(id),
      cover: coverM ? clean(coverM[1]) : '',
      content: descM ? clean(descM[1]).slice(0, 600) : '',
      eps: eps
    };
  });
}
async function bridgePlayback(id, n) {
  const fails = [];
  // 直连播放接口优先（实测约 2 秒）；失败再走 /api/edge/request 桥转发兜底（桥较慢）
  for (let i = 0; i < 3; i++) {
    const base = LINES[i];
    try {
      const r = await httpText(base + '/api/videos/' + id + '/episodes/' + n + '/playback', {
        method: 'POST', timeout: 15000,
        headers: { 'User-Agent': UA, 'Content-Type': 'application/json', 'Referer': base + '/video/' + id + '/' },
        body: '{}'
      });
      if (r.status === 429) { fails.push('HTTP 429 限流'); break; }
      let j = null;
      try { j = JSON.parse(r.body); } catch (e) {}
      const d = j && j.data;
      const main = d && ((d.streams && d.streams.main) || d.src);
      if (r.status >= 200 && r.status < 300 && main) return d;
      fails.push(base.replace('https://', '') + ' 直连 HTTP ' + r.status);
    } catch (e) { fails.push(base.replace('https://', '') + ' 直连 ' + String((e && e.message) || e).slice(0, 30)); }
  }
  for (let i = 0; i < 2; i++) {
    const base = LINES[i];
    try {
      const r = await httpText(base + '/api/edge/request', {
        method: 'POST', timeout: 25000,
        headers: { 'User-Agent': UA, 'Content-Type': 'application/json', 'Referer': base + '/video/' + id + '/' },
        body: JSON.stringify({
          method: 'POST',
          path: '/api/videos/' + id + '/episodes/' + n + '/playback',
          body: 'e30=', content_type: 'application/json'
        })
      });
      if (r.status === 429) { fails.push('HTTP 429 限流'); break; }
      let j = null;
      try { j = JSON.parse(r.body); } catch (e) {}
      const d = j && j.data;
      const main = d && ((d.streams && d.streams.main) || d.src);
      if (r.status >= 200 && r.status < 300 && main) return d;
      fails.push(base.replace('https://', '') + ' HTTP ' + r.status + (j && j.msg ? ' ' + j.msg : ''));
    } catch (e) { fails.push(base.replace('https://', '') + ' ' + String((e && e.message) || e).slice(0, 30)); }
  }
  throw new Error(fails.join('、'));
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
    const r = await listCat(CATS[0], 1);
    return { categories: CATS.map(function (c) { return { id: c.id, name: c.name }; }), items: r.items.slice(0, 36), hasMore: false };
  },
  async category(arg) {
    const page = Math.max(1, Number(arg && arg.page) || 1);
    let cid = String((arg && arg.id) || CATS[0].id);
    const f = (arg && Array.isArray(arg.filters)) ? arg.filters.map(String) : [];
    if (cid === '__filter' && f.length) cid = f[0].replace(/^cat:/, '');
    const cat = CATS.filter(function (c) { return c.id === cid; })[0] || CATS[0];
    return listCat(cat, page);
  },
  async search(arg) {
    const page = Math.max(1, Number(arg && arg.page) || 1);
    const kw = String((arg && arg.keyword) || '').trim();
    if (!kw) return { items: [], page: page, hasMore: false };
    const path = '/search/?q=' + encodeURIComponent(kw) + (page > 1 ? '&page=' + page : '');
    const items = parseCards(await getPage(path), '搜索');
    if (!items.length && page === 1)
      throw host.error('E_PARSE', NAME + ' 没搜到「' + kw + '」，换个关键词试试');
    return { items: items, page: page, hasMore: items.length >= 20, nextOffset: page + 1 };
  },
  async detail(arg) {
    const id = String((arg && arg.id) || '').trim();
    if (!/^\d+$/.test(id)) throw host.error('E_PARSE', NAME + ' 详情参数无效');
    const d = await fetchDetail(id);
    const desc = [d.content, '线路名带 ' + VER + ' 才是新版；播放内核保持「自动」']
      .filter(Boolean).join('\n\n');
    return {
      title: d.title, cover: d.cover,
      coverHeaders: d.cover ? { 'User-Agent': UA, 'Referer': SITE + '/' } : undefined,
      author: '', description: desc.slice(0, 800), desc: desc,
      tags: [], totalEps: d.eps.length,
      episodeLabel: d.eps.length > 1 ? ('共' + d.eps.length + '集') : '正片',
      lines: [{
        name: '线路1·HLS' + (d.eps.length > 1 ? '·' + d.eps.length + '集' : '') + ' ' + VER,
        episodes: d.eps.map(function (ep) {
          return { id: epId([id, ep.n]), name: '第' + ep.n + '集' + (ep.dur ? ' ' + ep.dur : '') };
        })
      }]
    };
  },
  async play(arg) {
    const parts = parseEpId((arg && (arg.episodeId || arg.id)) || '');
    const id = parts[0], n = Number(parts[1]) || 1;
    if (!/^\d+$/.test(id || '')) throw host.error('E_PARSE', NAME + ' 播放信息无效，返回详情重新进入');
    let d;
    try { d = await bridgePlayback(id, n); }
    catch (e) { throw host.error('E_NETWORK', NAME + ' 播放接口失败（' + String((e && e.message) || e).slice(0, 90) + '），稍后再试'); }
    const extra = {};
    if (d.cdn && d.cdn.m3u8Enabled && d.cdn.authKey && d.cdn.authValue)
      extra[d.cdn.authKey] = d.cdn.authValue;
    const streams = [];
    const main = (d.streams && d.streams.main) || d.src;
    const hevc = (d.streams && d.streams.hevc) || d.srcHevc;
    if (main) streams.push(await streamFromUrl(main, '线路1·HLS', SITE + '/video/' + id + '/', null, extra));
    if (hevc && hevc !== main) {
      try { streams.push(await streamFromUrl(hevc, '线路2·HEVC', SITE + '/video/' + id + '/', null, extra)); } catch (e) {}
    }
    if (!streams.length) throw host.error('E_NETWORK', NAME + ' 暂无公开播放地址，换一集试试');
    return { streams: streams };
  }
};
