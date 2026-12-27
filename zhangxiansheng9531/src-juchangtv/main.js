// 剧场TV v1.0.2（i短剧 idj1 版，天天更新）
// 数据源：公开影视站 https://www.juchangtv.cc 的公开页面/接口（未使用任何需登录的源包）：
//   分类列表  GET /t/{typeId}/?page=N        （HTML 卡片解析：电影1/电视剧2/综艺3/动漫4/纪录片20/短剧36/体育38）
//   搜索      GET /api/v2/page/search?wd=&page=&ads=0
//   详情      GET /api/v2/page/detail?id=&ads=0 （含 playlist 线路/选集，episode 带 line_id/url_id/host）
//   播放      POST /api/v2/vods/{vodId}/play/ticket {vod_id,line_id,url_id,source_vod_id}（必须带 Origin 头，否则 origin_denied）
//             POST /api/v2/play/resolve {token} -> {play_url,url_type}
// 只移植 resolve_mode=direct 的直出线路；resolve_mode=parse 的解析线路（官方/红牛/索尼等聚合解析）
// 按约定不移植，某片只有解析线路时详情会明确报错而不是给空壳。
// 线路排序：云端实测可达的 CDN 家族（bfvvs/kuktxu/xgplay/ryplay）优先，其次站点 domestic_ok
// 国内节点通过率、health_score 与集数完整度；ppqrrs/mgzy/yzzy 云端 403（疑国内 IP 防盗链），
// 保留靠后兜底，手机中国网络可能可播。详情线路名/播放行名带 v1.0.2 标记才是新版。
// 列表/详情实时拉取，缓存 ≤10 分钟，失败回退上次成功缓存并在错误里点名路线；播放每次重新取票解析。
const NAME = '剧场TV';
const VER = 'v1.0.2';
const BASE = 'https://www.juchangtv.cc';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36';
const CATS = [
  { id: '1', name: '电影' },
  { id: '2', name: '电视剧' },
  { id: '3', name: '综艺' },
  { id: '4', name: '动漫' },
  { id: '20', name: '纪录片' },
  { id: '36', name: '短剧' },
  { id: '38', name: '体育' }
];
const TYPE_NAME = { '1': '电影', '2': '电视剧', '3': '综艺', '4': '动漫', '20': '纪录片', '36': '短剧', '38': '体育' };
const LIST_TTL = 10 * 60 * 1000;
const DETAIL_TTL = 10 * 60 * 1000;
// 云端实测 m3u8 可达的 CDN 家族（2026-12-24 抽样），排序加分；其余按国内通过率/健康度/集数
const PROVEN_HOST = ['bfvvs.com', 'kuktxu.com', 'xgplay', 'ryplay'];
const OK_HOST = ['yaaabc.com', 'wsyzym3u8.com', 'jimaoys', 'maowushi.com', 'modujx', 'dytt-tvs.com', 'ukubf', 'bfikuncdn.com'];

function headers(referer) {
  return {
    'User-Agent': UA,
    'Accept': 'application/json,text/html,*/*',
    'Origin': BASE,
    'Referer': referer || (BASE + '/')
  };
}
async function httpText(url, opts) {
  opts = opts || {};
  const r = await __reqFallback({
    url: url,
    method: opts.method || 'GET',
    timeout: opts.timeout || 15000,
    headers: headers(opts.referer),
    body: opts.body
  });
  const body = (r && (r.body != null ? r.body : (r.text != null ? r.text : r.data))) || '';
  return { status: (r && r.status) || 0, body: typeof body === 'string' ? body : JSON.stringify(body) };
}
async function httpJson(url, opts) {
  const r = await httpText(url, opts);
  let j = null;
  try { j = JSON.parse(r.body); } catch (e) { /* fallthrough */ }
  if (!j || typeof j !== 'object') throw host.error('E_PARSE', NAME + ' 接口返回非 JSON（HTTP ' + r.status + '）');
  return j;
}
// 带一次重试的 JSON 请求（站点偶发慢/断连），错误点名路线
async function apiJson(routeName, url, opts) {
  let lastErr = null;
  for (let i = 0; i < 2; i++) {
    try {
      const j = await httpJson(url, opts);
      if (j.code !== 0) throw host.error('E_NETWORK', NAME + ' ' + routeName + '失败：' + (j.msg || ('code ' + j.code)));
      return j.data;
    } catch (e) {
      lastErr = e;
      if (e && /origin_denied|code 2/.test(String(e.message || e))) break;
    }
  }
  throw host.error('E_NETWORK', NAME + ' ' + routeName + '失败（直连 juchangtv.cc 两次未通）：' + String((lastErr && lastErr.message) || lastErr || '未知错误'));
}
async function cacheGet(key) {
  try {
    const raw = await host.storage.get(key);
    if (!raw) return null;
    const o = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return (o && o.data != null) ? o : null;
  } catch (e) { return null; }
}
async function cacheSet(key, data) {
  try { await host.storage.set(key, JSON.stringify({ t: Date.now(), data: data })); } catch (e) { /* ignore */ }
}
function cleanText(s) {
  return String(s || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
function hostOf(url) {
  const m = String(url || '').match(/^https?:\/\/([^\/:?#]+)/i);
  return m ? m[1].toLowerCase() : '';
}
function isStandardHttps(url) {
  return /^https:\/\/[^\/:?#]+(\/|$)/i.test(String(url || ''));
}
// 封面挑选：优先 https 标准端口（非标准端口宿主会拦），相对路径补站点域名
function pickCover(urls) {
  const list = (urls || []).filter(Boolean).map(function (u) {
    u = cleanText(u);
    if (u.indexOf('//') === 0) u = 'https:' + u;
    if (u.charAt(0) === '/') u = BASE + u;
    return u;
  });
  for (let i = 0; i < list.length; i++) if (isStandardHttps(list[i])) return list[i];
  return list[0] || '';
}
function seasonTag(title) {
  const m = String(title || '').match(/第\s*([0-9一二三四五六七八九十]+)\s*季/);
  return m ? ('第' + m[1] + '季') : '';
}
function toItem(vodId, title, coverUrls, actor, remarks, tags) {
  const cover = pickCover(coverUrls);
  const t = [seasonTag(title)].concat(tags || []).filter(Boolean);
  return {
    id: String(vodId),
    title: cleanText(title),
    cover: cover,
    coverHeaders: { 'User-Agent': UA, 'Referer': BASE + '/' },
    author: cleanText(actor || '').slice(0, 60),
    desc: '',
    tags: t,
    remarks: cleanText(remarks || '') || '高清'
  };
}
// 分类页 HTML 卡片解析（type-list-section 内 vod-item 卡片）
function parseCards(html, catName) {
  let seg = String(html || '');
  const i = seg.indexOf('type-list-section');
  if (i >= 0) {
    const j = seg.indexOf('<section', i + 10);
    seg = seg.slice(i, j > 0 ? j : seg.length);
  }
  const blocks = seg.split('vod-item bg').slice(1);
  const items = [];
  const seen = {};
  blocks.forEach(function (b) {
    const m = b.match(/href="\/v\/(\d+)-[^"]*\.html" title="([^"]+)"/);
    if (!m || seen[m[1]]) return;
    if (/最新入口|回家路|官方公告|防失联|备用入口|永久地址|最新地址|【公告】|公告[:：]/.test(m[2])) return; // 纯公告/入口帖无视频，列表过滤
    seen[m[1]] = 1;
    const st = b.match(/vod-item-status[^>]*title="([^"]*)"/);
    const actor = b.match(/vod-item-actor[^>]*title="([^"]*)"/);
    const covers = [];
    const orig = b.match(/data-original="([^"]+)"/);
    if (orig) covers.push(orig[1]);
    const re = /url\(&quot;(https?:\/\/[^&"]+)&quot;\)/g;
    let mm;
    while ((mm = re.exec(b)) !== null) covers.push(mm[1]);
    items.push(toItem(m[1], m[2], covers, actor ? actor[1] : '', st ? st[1] : '', [catName]));
  });
  return items;
}
async function categoryPage(cat, page) {
  const key = 'jctv:cat:' + cat.id + ':' + page;
  const cached = await cacheGet(key);
  if (cached && Date.now() - cached.t < LIST_TTL) return cached.data;
  const url = BASE + '/t/' + cat.id + '/' + (page > 1 ? ('?page=' + page) : '');
  let lastErr = null;
  for (let i = 0; i < 2; i++) {
    try {
      const r = await httpText(url, { timeout: 15000 });
      if (r.status >= 400) throw host.error('E_NETWORK', 'HTTP ' + r.status);
      const items = parseCards(r.body, cat.name);
      if (!items.length) throw host.error('E_PARSE', '分类页无卡片');
      const hasMore = r.body.indexOf('?page=' + (page + 1) + '"') >= 0 || items.length >= 23;
      const data = { items: items, page: page, hasMore: hasMore };
      await cacheSet(key, data);
      return data;
    } catch (e) { lastErr = e; }
  }
  if (cached) return cached.data;
  throw host.error('E_NETWORK', NAME + ' ' + cat.name + '分类加载失败（分类页直连 juchangtv.cc 两次未通）：' + String((lastErr && lastErr.message) || lastErr || ''));
}
function lineScore(line, maxEps) {
  const host = String((line.episodes[0] && line.episodes[0].host) || '').toLowerCase();
  let s = 0;
  if (PROVEN_HOST.some(function (h) { return host.indexOf(h) >= 0; })) s += 3;
  else if (OK_HOST.some(function (h) { return host.indexOf(h) >= 0; })) s += 1;
  const ep0 = line.episodes[0] || {};
  if (ep0.domestic_total > 0) s += 2 * (Number(ep0.domestic_ok) || 0) / Number(ep0.domestic_total);
  s += (Number(line.health_score) || 0) / 100;
  if (maxEps > 0) s += 1.5 * line.episodes.length / maxEps;
  return s;
}
// 详情：拉取并整理直出线路（去重同源同域名、排序、截断），缓存整理结果 ≤10 分钟
async function detailData(vodId) {
  const key = 'jctv:detail:' + vodId;
  const cached = await cacheGet(key);
  if (cached && Date.now() - cached.t < DETAIL_TTL) return cached.data;
  let data;
  try {
    data = await apiJson('详情接口', BASE + '/api/v2/page/detail?id=' + encodeURIComponent(vodId) + '&ads=0', { timeout: 20000 });
  } catch (e) {
    if (cached) return cached.data;
    throw e;
  }
  const v = (data && data.vod) || {};
  const playlist = (data && Array.isArray(data.playlist)) ? data.playlist : [];
  const direct = playlist.filter(function (L) {
    return L && L.resolve_mode === 'direct' && Array.isArray(L.episodes) && L.episodes.length;
  });
  const parseCount = playlist.length - direct.length;
  const maxEps = direct.reduce(function (a, L) { return Math.max(a, L.episodes.length); }, 0);
  // 同一源（play_from 去尾号）+ 同域名只留集数最多的一条，避免 国语/国语2 重复占位
  const byKey = {};
  direct.forEach(function (L) {
    const base = String(L.play_from || '').replace(/\s*\d+\s*$/, '');
    const host = String((L.episodes[0] && L.episodes[0].host) || '');
    const k = base + '|' + host;
    if (!byKey[k] || L.episodes.length > byKey[k].episodes.length) byKey[k] = L;
  });
  let lines = Object.keys(byKey).map(function (k) { return byKey[k]; });
  lines.forEach(function (L) { L._score = lineScore(L, maxEps); });
  lines.sort(function (a, b) { return b._score - a._score; });
  lines = lines.slice(0, 16);
  const out = {
    vod: {
      vod_id: String(v.vod_id || vodId),
      vod_name: v.vod_name || '',
      vod_pic: v.vod_pic || '',
      vod_pic_fallbacks: Array.isArray(v.vod_pic_fallbacks) ? v.vod_pic_fallbacks.slice(0, 6) : [],
      vod_year: v.vod_year || '', vod_area: v.vod_area || '', vod_class: v.vod_class || '',
      vod_remarks: v.vod_remarks || '', vod_actor: v.vod_actor || '', vod_director: v.vod_director || '',
      vod_lang: v.vod_lang || '', vod_content: cleanText(v.vod_content || v.vod_blurb || '').slice(0, 1500),
      type_name: (data && data.type_name) || TYPE_NAME[String(v.type_id)] || ''
    },
    parseCount: parseCount,
    lines: lines.map(function (L) {
      const eps = L.episodes.slice().sort(function (a, b) { return (Number(a.episode_no) || 0) - (Number(b.episode_no) || 0); });
      const seenEp = {};
      const cleanEps = [];
      eps.forEach(function (e) {
        const no = Number(e.episode_no) || (cleanEps.length + 1);
        if (seenEp[no]) return;
        seenEp[no] = 1;
        cleanEps.push({
          url_id: e.url_id, episode_no: no,
          episode_name: cleanText(e.episode_name || '') || ('第' + no + '集'),
          url_type: String(e.url_type || '').toLowerCase(),
          host: String(e.host || '')
        });
      });
      return {
        line_id: L.line_id,
        play_from: cleanText(L.play_from || '直连'),
        source_vod_id: L.source_vod_id || Number(vodId),
        episodes: cleanEps
      };
    })
  };
  await cacheSet(key, out);
  return out;
}
async function resolveStream(vodId, line, ep) {
  const ticket = await apiJson('取票接口', BASE + '/api/v2/vods/' + vodId + '/play/ticket', {
    method: 'POST', timeout: 20000, referer: BASE + '/p/' + vodId + '-1-1.html',
    body: JSON.stringify({ vod_id: Number(vodId), line_id: line.line_id, url_id: ep.url_id, source_vod_id: line.source_vod_id || Number(vodId) })
  });
  if (!ticket || !ticket.token) throw host.error('E_PARSE', NAME + ' 取票接口未返回 token');
  const resolved = await apiJson('解析接口', BASE + '/api/v2/play/resolve', {
    method: 'POST', timeout: 20000, referer: BASE + '/p/' + vodId + '-1-1.html',
    body: JSON.stringify({ token: ticket.token })
  });
  if (!resolved || !resolved.play_url) throw host.error('E_PARSE', NAME + ' 解析接口未返回 play_url');
  return { url: String(resolved.play_url), urlType: String(resolved.url_type || ep.url_type || '').toLowerCase() };
}
function absolutize(uri, baseUrl) {
  if (/^https?:\/\//i.test(uri)) return uri;
  const m = String(baseUrl).match(/^(https?:\/\/[^\/]+)(\/[^?#]*)?/i);
  if (!m) return uri;
  if (uri.indexOf('//') === 0) return 'https:' + uri;
  if (uri.charAt(0) === '/') return m[1] + uri;
  const dir = (m[2] || '/').replace(/[^\/]*$/, '');
  const parts = (dir + uri).split('/');
  const out = [];
  parts.forEach(function (p) {
    if (p === '.') return;
    if (p === '..') { if (out.length > 1) out.pop(); return; }
    out.push(p);
  });
  return m[1] + out.join('/');
}
// http m3u8 拉清单改内联（分片/密钥改绝对地址，可为 http，宿主 URLSession 拉取）
async function inlinePlaylist(url) {
  const r = await httpText(url, { timeout: 15000 });
  const text = String(r.body || '').replace(/\r/g, '');
  if (text.indexOf('#EXTM3U') !== 0) return null;
  let segs = 0;
  const out = text.split('\n').map(function (line) {
    const t = line.trim();
    if (!t) return line;
    if (t.charAt(0) === '#') {
      return line.replace(/URI="([^"]+)"/g, function (m0, uri) { return 'URI="' + absolutize(uri, url) + '"'; });
    }
    segs++;
    return absolutize(t, url);
  });
  return segs ? out.join('\n') : null;
}
async function toStream(name, resolved) {
  const url = resolved.url;
  const type = resolved.urlType || (url.indexOf('.m3u8') >= 0 ? 'm3u8' : (url.indexOf('.mp4') >= 0 ? 'mp4' : (url.indexOf('.flv') >= 0 ? 'flv' : '')));
  const streamHeaders = { 'User-Agent': UA, 'Referer': BASE + '/' };
  if (/^https:\/\//i.test(url)) {
    return { name: name, url: url, format: type === 'mp4' ? 'mp4' : (type === 'flv' ? 'video/x-flv' : 'hls'), headers: streamHeaders };
  }
  if (/^http:\/\//i.test(url) && type === 'm3u8') {
    const manifest = await inlinePlaylist(url);
    if (manifest) return { name: name, url: BASE + '/', format: 'hls', hlsManifest: manifest, headers: streamHeaders };
    return null;
  }
  if (/^http:\/\//i.test(url) && type === 'flv') {
    const manifest = '#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:3600\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:3600.0,\n' + url + '\n';
    return { name: name, url: BASE + '/', format: 'hls', hlsManifest: manifest, headers: streamHeaders };
  }
  return null; // http mp4 等宿主拒收且无法内联，靠备用线路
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
    const r = await categoryPage(CATS[1], 1);
    return {
      categories: CATS.map(function (c) { return { id: c.id, name: c.name }; }),
      items: r.items,
      hasMore: true
    };
  },
  async category(arg) {
    const page = Math.max(1, Number(arg && arg.page) || 1);
    let cid = String((arg && arg.id) || '2');
    const f = (arg && Array.isArray(arg.filters)) ? arg.filters.map(String) : [];
    if (cid === '__filter' || f.length) {
      const hit = f.filter(function (x) {
        return CATS.some(function (c) { return c.id === x || ('cat:' + c.id) === x; });
      })[0];
      if (hit) cid = hit.replace(/^cat:/, '');
      else if (cid === '__filter') cid = '2';
    }
    const cat = CATS.filter(function (c) { return c.id === cid; })[0] || CATS[1];
    const r = await categoryPage(cat, page);
    r.nextOffset = page + 1;
    return r;
  },
  async search(arg) {
    const page = Math.max(1, Number(arg && arg.page) || 1);
    const kw = String((arg && arg.keyword) || '').trim();
    if (!kw) return { items: [], page: page, hasMore: false };
    const key = 'jctv:search:' + kw + ':' + page;
    const cached = await cacheGet(key);
    if (cached && Date.now() - cached.t < LIST_TTL) return cached.data;
    let data;
    try {
      data = await apiJson('搜索接口', BASE + '/api/v2/page/search?wd=' + encodeURIComponent(kw) + '&page=' + page + '&ads=0', { timeout: 20000 });
    } catch (e) {
      if (cached) return cached.data;
      throw e;
    }
    const payload = (data && data.payload) || {};
    const rawItems = Array.isArray(payload.items) ? payload.items : [];
    const seen = {};
    let items = [];
    rawItems.forEach(function (v) {
      if (!v || !v.vod_id || seen[v.vod_id]) return;
      if (/最新入口|回家路|官方公告|防失联|备用入口|永久地址|最新地址|【公告】|公告[:：]/.test(String(v.vod_name || ''))) return;
      seen[v.vod_id] = 1;
      const tags = [TYPE_NAME[String(v.type_id)] || '', v.vod_year, v.vod_area].filter(Boolean);
      items.push(toItem(v.vod_id, v.vod_name, [v.vod_pic].concat(v.vod_pic_fallbacks || []),
        v.vod_actor, v.vod_remarks, tags));
    });
    // 精确同名排最前，其余保持站点相关度顺序；同名各季靠标题季号区分
    items.sort(function (a, b) {
      const ea = a.title === kw ? 0 : 1;
      const eb = b.title === kw ? 0 : 1;
      return ea - eb;
    });
    const out = { items: items, page: page, hasMore: !!payload.has_more };
    await cacheSet(key, out);
    return out;
  },
  async detail(arg) {
    const vodId = String((arg && arg.id) || '').split(':')[0];
    if (!/^\d+$/.test(vodId)) throw host.error('E_PARSE', NAME + ' 详情 id 无效');
    const d = await detailData(vodId);
    if (!d.lines.length) {
      throw host.error('E_PARSE', NAME + ' 该内容只有解析线路（' + d.parseCount + ' 条），本插件不移植解析线路，换一部试试 ' + VER);
    }
    const v = d.vod;
    const maxEps = d.lines.reduce(function (a, L) { return Math.max(a, L.episodes.length); }, 0);
    const meta = [v.vod_year, v.vod_area, v.vod_class, v.vod_lang, v.vod_remarks,
      maxEps > 1 ? ('共' + maxEps + '集') : ''].filter(Boolean).join(' · ');
    const desc = [meta, v.vod_content].filter(Boolean).join('\n\n');
    const tags = [v.type_name, seasonTag(v.vod_name)].concat(
      String(v.vod_class || '').split(/[,，\/]/).map(function (t) { return t.trim(); })
    ).filter(function (t, i, a) { return t && a.indexOf(t) === i; });
    return {
      title: cleanText(v.vod_name) || vodId,
      cover: pickCover([v.vod_pic].concat(v.vod_pic_fallbacks || [])),
      coverHeaders: { 'User-Agent': UA, 'Referer': BASE + '/' },
      author: cleanText(v.vod_actor || '').slice(0, 80),
      desc: desc,
      tags: tags,
      remarks: v.vod_remarks || (maxEps > 1 ? ('共' + maxEps + '集') : '高清'),
      lines: d.lines.map(function (L, li) {
        return {
          name: '线路' + (li + 1) + '·' + L.play_from + '·' + L.episodes.length + '集 ' + VER,
          episodes: L.episodes.map(function (e) {
            let epName = e.episode_name;
            if (L.episodes.length === 1 && /^(HD|高清|正片|全集|TC|BD)$/i.test(epName)) epName = '正片';
            return { id: vodId + ':' + L.line_id + ':' + e.url_id + ':' + e.episode_no, name: epName };
          })
        };
      })
    };
  },
  async play(arg) {
    const raw = String((arg && (arg.episodeId || arg.id)) || '');
    const parts = raw.split(':');
    const vodId = parts[0];
    if (!/^\d+$/.test(vodId)) throw host.error('E_PARSE', NAME + ' 播放 id 无效');
    const d = await detailData(vodId);
    if (!d.lines.length) throw host.error('E_PARSE', NAME + ' 该内容暂无直出播放线路 ' + VER);
    const wantLineId = parts[1] || '';
    const wantUrlId = parts[2] || '';
    const wantEpNo = Number(parts[3]) || 1;
    let targetIdx = d.lines.findIndex(function (L) { return String(L.line_id) === String(wantLineId); });
    if (targetIdx < 0) targetIdx = 0;
    // 目标线路打头，再挑最多 2 条不同域名备用线路的同一集
    const order = [targetIdx];
    const usedHosts = {};
    const targetEp = d.lines[targetIdx].episodes.filter(function (e) { return String(e.url_id) === String(wantUrlId); })[0]
      || d.lines[targetIdx].episodes.filter(function (e) { return e.episode_no === wantEpNo; })[0]
      || d.lines[targetIdx].episodes[0];
    if (targetEp) usedHosts[targetEp.host] = 1;
    for (let i = 0; i < d.lines.length && order.length < 3; i++) {
      if (i === targetIdx) continue;
      const ep = d.lines[i].episodes.filter(function (e) { return e.episode_no === wantEpNo; })[0]
        || (d.lines[i].episodes.length === 1 ? d.lines[i].episodes[0] : null);
      if (!ep || usedHosts[ep.host]) continue;
      usedHosts[ep.host] = 1;
      order.push(i);
    }
    const streams = [];
    const errs = [];
    for (let oi = 0; oi < order.length; oi++) {
      const li = order[oi];
      const L = d.lines[li];
      const ep = (li === targetIdx && targetEp) ? targetEp
        : (L.episodes.filter(function (e) { return e.episode_no === wantEpNo; })[0] || L.episodes[0]);
      if (!ep) continue;
      const lineName = '线路' + (li + 1) + '·' + L.play_from + ' ' + VER;
      try {
        const resolved = await resolveStream(vodId, L, ep);
        const stream = await toStream(lineName, resolved);
        if (stream) streams.push(stream);
        else errs.push(lineName + ' 返回非 https 流（' + resolved.urlType + '）无法内联');
      } catch (e) {
        errs.push(lineName + ' ' + String((e && e.message) || e));
      }
      // 目标线路已成功且已有备用时不必再等；只有目标成功时再补一条备用即可
      if (streams.length >= 2) break;
    }
    if (!streams.length) {
      throw host.error('E_NETWORK', NAME + ' 播放解析失败 ' + VER + '：' + errs.join('；'));
    }
    return { streams: streams };
  }
};
