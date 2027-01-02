// ZIP0影视 v1.0.1（i短剧 idj1 版）
// 数据源：zip0.com 公开页面/接口（分类页 SSR 卡片、/api/videos/search 公开搜索、
// 播放页 SSR 内嵌选集与直链）。站内聚合 10 个公开采集源（bfzy/ffzy/dyttzy/zuid/
// jisu/zy360/ruyi/lzi/mdzy/ikun），本站分类：电影/短剧/电视剧/综艺/纪录片/体育
//（站上无动漫分类，动漫内容可经搜索找到）。
// 每次打开实时拉取（缓存≤10分钟，失败回退上次成功并在错误里点名路线），天天更新。
// 详情：主源 + 同名其他源（最多共4条线路，集数多者靠前，云端可达域名优先）；
// 播放时重新拉播放页取最新直链，其余线路同集作备用流。行名带 v1.0.1 标记。
// https m3u8/mp4 直连；http m3u8 拉清单内联 hlsManifest（分片改绝对地址）；
// http FLV/MP4 用内联清单单分片构造（宿主 URLSession 拉取、跟随系统代理）。
const NAME = 'ZIP0影视';
const VER = 'v1.0.1';
const BASE = 'https://zip0.com';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36';
const TTL = 10 * 60 * 1000;
const CATS = [
  { id: 'movie', name: '电影' },
  { id: 'short', name: '短剧' },
  { id: 'tv', name: '电视剧' },
  { id: 'variety', name: '综艺' },
  { id: 'documentary', name: '纪录片' },
  { id: 'sports', name: '体育' }
];
// 云端实测可直达清单的播放域名（其余多为云端 IP 地区拒绝、国内网络通常可播）
const VERIFIED = ['modujx', 'maowushi', 'ryiplay', 'cdn1.ryplay', 'cdn3.ryplay'];

function enc(s) { return encodeURIComponent(String(s)); }
function clean(s) {
  return String(s == null ? '' : s)
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ').replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
// 还原 SSR 内嵌 JS 字符串字面量（\" \\ \n \uXXXX 等）
function unesc(s) {
  return String(s || '').replace(/\\(u[0-9a-fA-F]{4}|.)/g, function (m, c) {
    if (c.charAt(0) === 'u') return String.fromCharCode(parseInt(c.slice(1), 16));
    if (c === 'n') return '\n';
    if (c === 'r') return '\r';
    if (c === 't') return '\t';
    return c;
  });
}
function seasonOf(title) {
  const m = String(title).match(/第\s*([0-9一二三四五六七八九十]+)\s*季/) ||
    String(title).match(/[Ss]eason\s*(\d+)/);
  return m ? '第' + m[1] + '季' : '';
}
function goodCover(u) {
  u = clean(u);
  if (!/^https:\/\//i.test(u)) return '';
  if (/^https:\/\/[^\/]+:\d+\//i.test(u)) return ''; // 非标准端口封面宿主拉不了
  return u;
}

async function fetchText(url, timeout) {
  const r = await __reqFallback({
    url: url, method: 'GET', timeout: timeout || 20000,
    headers: { 'User-Agent': UA, 'Accept-Language': 'zh-CN,zh;q=0.9' }
  });
  if (!r || r.status < 200 || r.status >= 400)
    throw host.error('E_HTTP', NAME + ' 请求失败 HTTP ' + (r && r.status) + '：' + url);
  return String(r.body || '');
}
// 带缓存拉取：实时优先，失败回退上次成功，错误点名路线
async function cached(key, url, parse, timeout) {
  let cachedVal = null;
  try {
    const raw = await host.storage.get(key);
    if (raw) {
      const o = JSON.parse(raw);
      if (o && o.v !== undefined) {
        cachedVal = o.v;
        if (Date.now() - o.t < TTL) return o.v;
      }
    }
  } catch (e) { /* 缓存损坏忽略 */ }
  try {
    const body = await fetchText(url, timeout);
    const v = parse(body);
    try { await host.storage.set(key, JSON.stringify({ t: Date.now(), v: v })); } catch (e) {}
    return v;
  } catch (e) {
    if (cachedVal !== null && cachedVal !== undefined) return cachedVal;
    throw host.error('E_HTTP', NAME + ' 路线失败（直连 zip0.com）：' +
      String((e && e.message) || e) + '，且无缓存可回退');
  }
}

function parseCards(html) {
  const items = [], seen = {};
  const re = /<article class="video-card">([\s\S]*?)<\/article>/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const card = m[1];
    const link = card.match(/\/watch\?source=([a-z0-9]+)&(?:amp;)?id=(\d+)/);
    if (!link) continue;
    const id = link[1] + ':' + link[2];
    if (seen[id]) continue;
    seen[id] = 1;
    const titleM = card.match(/video-card__title">([\s\S]*?)<\/a>/);
    const title = clean(titleM ? titleM[1] : '');
    if (!title) continue;
    const imgM = card.match(/video-card__poster"[^>]*src="([^"]+)"/) ||
      card.match(/src="([^"]+)"[^>]*video-card__poster/);
    const remM = card.match(/video-card__remarks">([\s\S]*?)<\/span>/);
    const meta = [];
    const metaRe = /video-card__meta">([\s\S]*?)<\/div>/;
    const metaM = card.match(metaRe);
    if (metaM) {
      const sm = metaM[1].match(/<span>([\s\S]*?)<\/span>/g) || [];
      sm.forEach(function (s) { const t = clean(s); if (t) meta.push(t); });
    }
    const season = seasonOf(title);
    items.push({
      id: id, title: title,
      cover: goodCover(imgM ? imgM[1] : ''),
      remarks: clean(remM ? remM[1] : ''),
      desc: meta.join(' · '),
      tags: [link[1]].concat(season ? [season] : []).concat(meta.slice(1))
    });
  }
  return items;
}

async function categoryItems(slug, page) {
  const url = BASE + '/category/' + slug + (page > 1 ? '?page=' + page : '');
  const items = await cached('cat:' + slug + ':' + page, url, parseCards);
  if (!items.length)
    throw host.error('E_PARSE', NAME + ' 分类页无结果（直连 zip0.com/category/' + slug + '）');
  return items;
}

function parseWatch(html) {
  const field = function (name) {
    const m = html.match(new RegExp('[,{]' + name + ':"((?:\\\\.|[^"\\\\])*)"'));
    return m ? unesc(m[1]) : '';
  };
  const episodes = [];
  const re = /\{name:"((?:\\.|[^"\\])*)",url:"((?:\\.|[^"\\])*)"\}/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const url = unesc(m[2]);
    if (/^https?:\/\//i.test(url)) episodes.push({ name: unesc(m[1]) || ('第' + (episodes.length + 1) + '集'), url: url });
  }
  const epCountM = html.match(/episodeCount:(\d+)/);
  return {
    title: field('title'), poster: field('poster'), year: field('year'),
    remarks: field('remarks'), category: field('category'), area: field('area'),
    language: field('language'), score: field('score'),
    description: field('description'), actors: field('actors'),
    director: field('director'), sourceName: field('sourceName'),
    episodeCount: epCountM ? Number(epCountM[1]) : episodes.length,
    episodes: episodes
  };
}
async function watchOf(source, id) {
  const url = BASE + '/watch?source=' + enc(source) + '&id=' + enc(id) + '&episode=1';
  return cached('watch:' + source + ':' + id, url, parseWatch);
}
// 同名其他源（公开搜索 API），最多取 limit 个不同源
async function otherSources(title, excludeSource, limit) {
  try {
    const url = BASE + '/api/videos/search?query=' + enc(title) + '&page=1&limit=50';
    const j = await cached('search:' + title + ':1', url, function (b) { return JSON.parse(b); });
    const out = [], seen = {};
    (j.data || []).forEach(function (d) {
      if (d.title !== title) return;
      const m = String(d.url || '').match(/source=([a-z0-9]+)&id=(\d+)/);
      if (!m || m[1] === excludeSource || seen[m[1]]) return;
      seen[m[1]] = 1;
      out.push({ source: m[1], id: m[2], episodeCount: d.episodeCount || 0 });
    });
    out.sort(function (a, b) { return b.episodeCount - a.episodeCount; });
    return out.slice(0, limit);
  } catch (e) { return []; }
}
function verifiedScore(url) {
  for (let i = 0; i < VERIFIED.length; i++)
    if (String(url).indexOf(VERIFIED[i]) >= 0) return 1;
  return 0;
}
// 汇总线路：主源 + 同名其他源，集数多者靠前、同集数云端可达域名优先
async function gatherLines(source, id, main) {
  const lines = [{ source: source, id: id, watch: main, primary: true }];
  const others = await otherSources(main.title, source, 3);
  const fetched = await Promise.all(others.map(async function (o) {
    try {
      const w = await watchOf(o.source, o.id);
      return w && w.episodes.length ? { source: o.source, id: o.id, watch: w, primary: false } : null;
    } catch (e) { return null; }
  }));
  fetched.forEach(function (l) { if (l) lines.push(l); });
  lines.sort(function (a, b) {
    const d = b.watch.episodes.length - a.watch.episodes.length;
    if (d) return d;
    const v = verifiedScore(b.watch.episodes[0].url) - verifiedScore(a.watch.episodes[0].url);
    if (v) return v;
    return (b.primary ? 1 : 0) - (a.primary ? 1 : 0);
  });
  return lines;
}
function epLabel(name, idx, total) {
  const n = clean(name);
  if (total === 1) return '正片';
  return n || ('第' + (idx + 1) + '集');
}

async function makeStream(lineIdx, source, epName, url) {
  const headers = { 'User-Agent': UA, 'Referer': BASE + '/' };
  const name = '线路' + (lineIdx + 1) + '·' + source + ' ' + VER;
  if (/^https:\/\//i.test(url)) {
    const format = /\.m3u8(\?|#|$)/i.test(url) ? 'hls' :
      (/\.flv(\?|#|$)/i.test(url) ? 'flv' : 'mp4');
    return { name: name, url: url, format: format, headers: headers };
  }
  // http：内联清单，宿主 URLSession 拉分片（跟随系统代理）
  if (/\.m3u8(\?|#|$)/i.test(url)) {
    try {
      const body = await fetchText(url, 15000);
      if (body.indexOf('#EXTM3U') >= 0) {
        const baseDir = url.replace(/[^\/]*(\?.*)?$/, '');
        const origin = (url.match(/^https?:\/\/[^\/]+/) || [''])[0];
        const manifest = body.split('\n').map(function (line) {
          const t = line.trim();
          if (!t) return line;
          if (t.charAt(0) === '#')
            return line.replace(/URI="([^"]+)"/g, function (mm, u) {
              return 'URI="' + (/^https?:\/\//i.test(u) ? u :
                (u.charAt(0) === '/' ? origin + u : baseDir + u)) + '"';
            });
          if (/^https?:\/\//i.test(t)) return t;
          return t.charAt(0) === '/' ? origin + t : baseDir + t;
        }).join('\n');
        return { name: name, url: BASE + '/', format: 'hls', hlsManifest: manifest, headers: headers };
      }
    } catch (e) { /* 落到单分片清单兜底 */ }
  }
  const manifest = '#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:3600\n' +
    '#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:3600.0,\n' + url + '\n';
  return { name: name, url: BASE + '/', format: 'hls', hlsManifest: manifest, headers: headers };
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
    const items = await categoryItems('movie', 1);
    return {
      categories: CATS.map(function (c) { return { id: c.id, name: c.name }; }),
      items: items, hasMore: true
    };
  },
  async category(arg) {
    const page = Math.max(1, Number(arg && arg.page) || 1);
    let cid = (arg && arg.id) || 'movie';
    const f = (arg && Array.isArray(arg.filters)) ? arg.filters.map(String) : [];
    if (cid === '__filter' || f.length) {
      const hit = f.filter(function (x) {
        return CATS.some(function (c) { return c.id === x || ('cat:' + c.id) === x; });
      })[0];
      if (hit) cid = hit.replace(/^cat:/, '');
      else if (cid === '__filter') cid = 'movie';
    }
    if (!CATS.some(function (c) { return c.id === cid; })) cid = 'movie';
    const items = await categoryItems(cid, page);
    return { items: items, page: page, hasMore: items.length >= 20, nextOffset: page + 1 };
  },
  async search(arg) {
    const page = Math.max(1, Number(arg && arg.page) || 1);
    const kw = String((arg && arg.keyword) || '').trim();
    if (!kw) return { items: [], page: page, hasMore: false };
    const url = BASE + '/api/videos/search?query=' + enc(kw) + '&page=' + page + '&limit=50';
    const j = await cached('search:' + kw + ':' + page, url, function (b) { return JSON.parse(b); });
    const items = (j.data || []).map(function (d) {
      const m = String(d.url || '').match(/source=([a-z0-9]+)&id=(\d+)/);
      if (!m) return null;
      const season = seasonOf(d.title);
      const ep = d.episodeCount ? ('共' + d.episodeCount + '集') : '';
      return {
        id: m[1] + ':' + m[2], title: d.title, cover: '',
        remarks: [ep, d.remarks].filter(Boolean).join(' · '),
        desc: [d.year, d.category, d.area, d.language,
          (d.score && d.score !== '0.0') ? ('评分' + d.score) : ''].filter(Boolean).join(' · '),
        tags: [m[1]].concat(season ? [season] : []).concat(d.category ? [d.category] : [])
      };
    }).filter(Boolean);
    const total = (j.pagination && j.pagination.total) || items.length;
    return { items: items, page: page, hasMore: page * 50 < total, nextOffset: page + 1 };
  },
  async detail(arg) {
    const parts = String((arg && arg.id) || '').split(':');
    const source = parts[0], id = parts[1];
    if (!source || !id) throw host.error('E_PARSE', NAME + ' 详情 id 无效');
    const main = await watchOf(source, id);
    if (!main.title || !main.episodes.length)
      throw host.error('E_PARSE', NAME + ' 该内容暂无可播放线路（直连 zip0.com 播放页为空），换一部试试');
    const lines = await gatherLines(source, id, main);
    const season = seasonOf(main.title);
    const meta = [main.year, main.category, main.area, main.language,
      (main.score && main.score !== '0.0') ? ('评分' + main.score) : '',
      main.remarks, '共' + main.episodes.length + '集'].filter(Boolean).join(' · ');
    const desc = [meta,
      main.director ? ('导演：' + main.director) : '',
      main.actors ? ('主演：' + main.actors) : '',
      clean(main.description)].filter(Boolean).join('\n');
    // 不返回 blocks，否则宿主不渲染选集
    return {
      title: main.title,
      cover: goodCover(main.poster),
      desc: desc,
      lines: lines.map(function (l, li) {
        return {
          name: (season ? season + ' · ' : '') + '线路' + (li + 1) + '·' + l.source +
            '（' + l.watch.episodes.length + '集）' + VER,
          episodes: l.watch.episodes.map(function (ep, ei) {
            return {
              id: l.source + ':' + l.id + ':' + ei,
              name: epLabel(ep.name, ei, l.watch.episodes.length)
            };
          })
        };
      })
    };
  },
  async play(arg) {
    const parts = String((arg && (arg.episodeId || arg.id)) || '').split(':');
    const source = parts[0], id = parts[1], idx = Math.max(0, Number(parts[2]) || 0);
    if (!source || !id) throw host.error('E_PARSE', NAME + ' 播放 id 无效');
    // 播放时重新拉播放页（缓存≤10分钟），拿最新直链
    const main = await watchOf(source, id);
    if (!main.episodes.length)
      throw host.error('E_PARSE', NAME + ' 该集暂无可播放地址（直连 zip0.com 播放页为空）');
    const lines = await gatherLines(source, id, main);
    // 目标线路排第一，其余线路同集（按下标/单集）作备用流
    lines.sort(function (a, b) {
      const at = (a.source === source && a.id === id) ? 1 : 0;
      const bt = (b.source === source && b.id === id) ? 1 : 0;
      return bt - at;
    });
    const streams = [];
    for (let li = 0; li < lines.length; li++) {
      const eps = lines[li].watch.episodes;
      const ep = eps[idx] || (eps.length === 1 ? eps[0] : null);
      if (!ep) continue;
      streams.push(await makeStream(li, lines[li].source, ep.name, ep.url));
    }
    if (!streams.length) throw host.error('E_PARSE', NAME + ' 该集暂无可播放地址');
    return { streams: streams };
  }
};
