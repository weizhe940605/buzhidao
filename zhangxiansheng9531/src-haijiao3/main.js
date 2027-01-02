// 海角网-分类源 v1.0.2（i短剧 idj1 版，成人源，hjw01.com 公开站 SSR）
// 分类/热门/今日更新/搜索/详情 HLS，列表实时拉取天天更新；封面为站点加密图，插件不显示封面。
// 只播公开内容，不绕登录、不破解付费/VIP/DRM/签名。播放内核保持自动；详情线路名带 v1.0.2 才是新版。
const NAME = '海角网-分类源';
const VER = 'v1.0.2';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const SITE = 'https://www.hjw01.com';
const TTL = 10 * 60 * 1000;
function clean(s) {
  return String(s === undefined || s === null ? '' : s)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(Number(n)); })
    .replace(/\s+/g, ' ').trim();
}
function cacheKey(s) {
  let h = 5381; const str = 'haijiao3' + String(s);
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return 'haijiao3_c1_' + h.toString(36) + '_' + str.length;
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
async function httpText(url, referer) {
  const r = await __reqFallback({
    url: url, method: 'GET', timeout: 20000,
    headers: { 'User-Agent': UA, 'Accept': 'text/html,*/*', 'Referer': referer || (SITE + '/') }
  });
  const body = (r && (r.body !== undefined ? r.body : (r.text !== undefined ? r.text : r.data))) || '';
  return { status: Number(r && r.status) || 0, body: typeof body === 'string' ? body : JSON.stringify(body) };
}
async function getHtml(url) {
  const r = await httpText(url);
  if (r.status === 429) throw host.error('E_NETWORK', NAME + ' 站点限流（HTTP 429），稍后再试');
  if (r.status < 200 || r.status >= 300)
    throw host.error('E_NETWORK', NAME + ' 请求失败（HTTP ' + r.status + '），稍后再试');
  return r.body;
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
async function inlinePlaylist(url, referer) {
  const r = await httpText(url, referer);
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
async function streamFromUrl(url, label, referer) {
  url = String(url || '').trim().replace(/\\\//g, '/').replace(/&amp;/g, '&');
  if (!url) throw new Error('无播放地址');
  const headers = { 'User-Agent': UA, 'Referer': referer || (SITE + '/'), 'Accept': '*/*' };
  const name = label + ' ' + VER;
  if (/^https:\/\//i.test(url)) {
    const pm = url.match(/^https:\/\/[^/:]+:(\d+)(\/|$)/i);
    if (pm && pm[1] !== '443') throw new Error('播放地址带非标准端口 :' + pm[1]);
    const format = /\.m3u8(\?|#|$)/i.test(url) ? 'hls'
      : (/\.flv(\?|#|$)/i.test(url) ? 'video/x-flv' : 'mp4');
    return { name: name, url: url, format: format, headers: headers };
  }
  if (/^http:\/\//i.test(url) && /\.m3u8(\?|#|$)/i.test(url)) {
    const manifest = await inlinePlaylist(url, referer);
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
const CATS = [
  { id: 'home', name: '海角首页', path: function (p) { return p > 1 ? '/page/' + p + '/' : '/'; } },
  { id: 'hot', name: '海角热门', path: function (p) { return '/order/hot/' + (p > 1 ? 'page/' + p + '/' : ''); } },
  { id: 'today', name: '今日更新', path: function (p) { return '/order/today/' + (p > 1 ? 'page/' + p + '/' : ''); } },
  { id: 'hjyc', name: '海角原创', path: function (p) { return '/category/hjyc/' + (p > 1 ? p + '/' : ''); } },
  { id: 'hjll', name: '海角乱伦', path: function (p) { return '/category/hjll/' + (p > 1 ? p + '/' : ''); } },
  { id: 'hjcg', name: '热门吃瓜', path: function (p) { return '/category/hjcg/' + (p > 1 ? p + '/' : ''); } },
  { id: 'hjwh', name: '网黄精品', path: function (p) { return '/category/hjwh/' + (p > 1 ? p + '/' : ''); } },
  { id: 'hjaidj', name: 'AI短剧', path: function (p) { return '/category/hjaidj/' + (p > 1 ? p + '/' : ''); } },
  { id: 'lmyq', name: '绿帽淫妻', path: function (p) { return '/category/lmyq/' + (p > 1 ? p + '/' : ''); } },
  { id: 'zthj', name: '主题合集', path: function (p) { return '/category/zthj/' + (p > 1 ? p + '/' : ''); } },
  { id: 'hjkp', name: '看片娱乐', path: function (p) { return '/category/hjkp/' + (p > 1 ? p + '/' : ''); } },
  { id: 'hjth', name: '探花合集', path: function (p) { return '/category/hjth/' + (p > 1 ? p + '/' : ''); } },
  { id: 'hjdm', name: '成人动漫', path: function (p) { return '/category/hjdm/' + (p > 1 ? p + '/' : ''); } },
  { id: 'hjby', name: '海角搬运', path: function (p) { return '/category/hjby/' + (p > 1 ? p + '/' : ''); } }
];
function parseCards(html) {
  const out = [], seen = {};
  const re = /<a href="\/archives\/(\d+)\/" title="([^"]+)"\s*>/g;
  let m;
  while ((m = re.exec(html)) !== null && out.length < 48) {
    if (seen[m[1]]) continue;
    const title = clean(m[2]);
    if (!title) continue;
    if (/公告|最新入口|回家路|防失联|防走失|备用(域名|地址|入口)|官方(入口|地址|域名)|域名(更换|更新)|网站维护/.test(title)) continue; // 纯公告帖无视频，过滤
    seen[m[1]] = 1;
    // 封面为 AES 加密图（非普通图片字节），不给封面，避免裂图
    out.push({
      id: m[1], title: title, cover: '', author: '', desc: '',
      tags: [], remarks: '1集'
    });
  }
  return out;
}
async function listUrl(url, page) {
  const items = await cached('list:' + url, async function () {
    return parseCards(await getHtml(url));
  });
  return { items: items, page: page, hasMore: items.length >= 15, nextOffset: page + 1 };
}
function extractStreams(html) {
  const t = html.replace(/\\\//g, '/').replace(/&amp;/g, '&');
  const out = [], seen = {};
  // 详情页 data-config 里的 "video":{"url":"...m3u8"}（含 H265 版 video_h265）
  const re = /"video(?:_h265)?"\s*:\s*\{\s*"url"\s*:\s*"([^"]+\.m3u8[^"]*)"/g;
  let m;
  while ((m = re.exec(t)) !== null) {
    if (seen[m[1]]) continue;
    seen[m[1]] = 1;
    out.push({ url: m[1], label: /h265/.test(m[0]) ? '线路2·H265' : '线路1·直连HLS' });
  }
  if (!out.length) {
    const re2 = /https?:\/\/[^\s"'<>\\]+\.m3u8(?:\?[^\s"'<>\\]*)?/gi;
    while ((m = re2.exec(t)) !== null && out.length < 3) {
      if (seen[m[0]]) continue;
      seen[m[0]] = 1;
      out.push({ url: m[0], label: '线路' + (out.length + 1) + '·直连HLS' });
    }
  }
  // 普通 HLS 在前，H265 在后
  out.sort(function (a, b) {
    return (/H265/.test(a.label) ? 1 : 0) - (/H265/.test(b.label) ? 1 : 0);
  });
  return out.slice(0, 3);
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
    const r = await listUrl(SITE + '/', 1);
    return {
      categories: CATS.map(function (c) { return { id: c.id, name: c.name }; }),
      items: r.items, hasMore: true
    };
  },
  async category(arg) {
    const page = pageArg(arg);
    const cid = catArg(arg, CATS, 'home');
    const cat = CATS.filter(function (c) { return c.id === cid; })[0] || CATS[0];
    const r = await listUrl(SITE + cat.path(page), page);
    if (!r.items.length && page === 1)
      throw host.error('E_PARSE', NAME + ' 该分类暂时打不开，换个分类试试');
    return r;
  },
  async search(arg) {
    const page = pageArg(arg);
    const kw = String((arg && arg.keyword) || '').trim();
    if (!kw) return { items: [], page: page, hasMore: false };
    const url = SITE + '/search_contents/' + encodeURIComponent(kw) + '/' +
      (page > 1 ? page + '/' : '');
    const r = await listUrl(url, page);
    if (!r.items.length && page === 1)
      throw host.error('E_PARSE', NAME + ' 没搜到「' + kw + '」，换个关键词试试');
    return r;
  },
  async detail(arg) {
    const id = String((arg && arg.id) || '').trim();
    if (!/^\d+$/.test(id)) throw host.error('E_PARSE', NAME + ' 详情参数无效');
    const html = await cached('detail:' + id, async function () {
      return getHtml(SITE + '/archives/' + id + '/');
    });
    const title = clean((html.match(/<title>([^<]+)<\/title>/) || [])[1] || id)
      .replace(/\s*\|\s*海角网.*$/, '');
    const streams = extractStreams(html);
    if (!streams.length)
      throw host.error('E_PARSE', NAME + ' 该帖暂无公开视频（图文帖或需登录），换一部试试');
    const desc = '共1集；封面为站点加密图，插件不显示封面。线路名带 ' + VER +
      ' 才是新版；播放内核保持「自动」';
    return {
      title: title, cover: '', author: '',
      description: desc, desc: desc, tags: [],
      totalEps: 1, episodeLabel: '正片',
      lines: [{
        name: '线路1·直连HLS ' + VER,
        episodes: [{ id: id, name: '正片' }]
      }]
    };
  },
  async play(arg) {
    const raw = String((arg && (arg.episodeId || arg.detailId || arg.id)) || '').trim();
    const id = (raw.match(/\d+/) || [])[0] || '';
    if (!id) throw host.error('E_PARSE', NAME + ' 播放信息无效，返回详情重新进入');
    // 播放时现拉详情页，签名地址不复用旧的
    const html = await getHtml(SITE + '/archives/' + id + '/');
    const found = extractStreams(html);
    const streams = [];
    for (let i = 0; i < found.length && streams.length < 2; i++) {
      try {
        streams.push(await streamFromUrl(found[i].url, found[i].label,
          SITE + '/archives/' + id + '/'));
      } catch (e) {}
    }
    if (!streams.length)
      throw host.error('E_NETWORK', NAME + ' 暂无公开播放地址（可能需登录/付费，不破解），换一部试试');
    return { streams: streams };
  }
};
