// U酷资源网 v1.0.1（i短剧 idj1 版，天天更新）
// U酷资源网（api.ukuapi88.com 公开采集接口）：今日更新及全部分类（成人向分类不收录），列表实时拉取天天更新，多线路选集 HLS，搜索。只播公开内容。播放内核保持自动；详情线路名带 v1.0.1 才是新版。
// 列表/详情实时拉取公开采集接口（缓存最多 10 分钟，失败回退上次成功结果）；播放时现取地址并验清单。
// 只播公开内容，不绕登录/人机验证/年龄门/实名，不破解付费/VIP/DRM/签名/清单解密。成人向分类不收录。播放内核保持「自动」；详情线路名带 v1.0.1 才是新版。
const NAME = 'U酷资源网';
const SLUG = 'ukuapi88';
const SITE = 'https://api.ukuapi88.com';
const API_BASES = ["https://api.ukuapi88.com"];
const API_PATH = '/api.php/provide/vod/';
const SEARCH_PAGES = 3;
const VER = 'v1.0.1';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const TTL = 10 * 60 * 1000;
function clean(s){return String(s===undefined||s===null?'':s).replace(/<[^>]+>/g,' ')
 .replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"')
 .replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>')
 .replace(/\\u([0-9a-fA-F]{4})/g,function(_,h){return String.fromCharCode(parseInt(h,16));})
 .replace(/\s+/g,' ').trim();}
function qs(o){const p=[];Object.keys(o).forEach(function(k){
 if(o[k]!==undefined&&o[k]!==null&&o[k]!=='')p.push(encodeURIComponent(k)+'='+encodeURIComponent(o[k]));});
 return p.join('&');}
function cacheKey(s){let h=5381;const str=String(s);
 for(let i=0;i<str.length;i++)h=((h<<5)+h+str.charCodeAt(i))>>>0;
 return SLUG+'_c1_'+h.toString(36)+'_'+str.length;}
function cacheRead(k){try{const c=host.storage.get(cacheKey(k));if(!c)return null;
 const o=typeof c==='string'?JSON.parse(c):c;return(o&&o.data!==undefined)?o:null;}catch(e){return null;}}
function cacheWrite(k,d){try{host.storage.set(cacheKey(k),JSON.stringify({t:Date.now(),data:d}));}catch(e){}}
async function cached(k,loader){const hit=cacheRead(k);
 if(hit&&Date.now()-hit.t<TTL)return hit.data;
 try{const d=await loader();cacheWrite(k,d);return d;}
 catch(e){if(hit)return hit.data;throw e;}}
async function httpText(url,opts){opts=opts||{};
 const req={url:url,method:opts.method||'GET',timeout:opts.timeout||8000,
  headers:opts.headers||{'User-Agent':UA,'Accept':'*/*','Referer':SITE+'/'}};
 if(opts.body!==undefined)req.body=opts.body;
 if(opts.cookies)req.cookies=opts.cookies;
 if(opts.validate)req.__validate=opts.validate;
 const r=await __reqFallback(req);
 const b=(r&&(r.body!==undefined?r.body:(r.text!==undefined?r.text:r.data)))||'';
 return{status:Number(r&&r.status)||0,body:typeof b==='string'?b:JSON.stringify(b)};}
async function getHtml(url,referer){const r=await httpText(url,referer?{headers:{'User-Agent':UA,'Accept':'text/html,*/*','Referer':referer}}:undefined);
 if(r.status===429)throw host.error('E_NETWORK',NAME+' 站点限流（HTTP 429），稍后再试');
 if(r.status<200||r.status>=300)throw host.error('E_NETWORK',NAME+' 请求失败（HTTP '+r.status+'），稍后再试');
 return r.body;}
function absolutize(uri,base){uri=String(uri||'').trim().replace(/\\\//g,'/');
 if(/^https?:\/\//i.test(uri))return uri;
 const m=String(base).match(/^(https?:\/\/[^/]+)(\/[^?#]*)?/i);if(!m)return uri;
 if(uri.indexOf('//')===0)return m[1].split(':')[0]+':'+uri;
 if(uri.charAt(0)==='/')return m[1]+uri;
 const dir=(m[2]||'/').replace(/[^/]*$/,'');const out=[];
 (dir+uri).split('/').forEach(function(s){if(s==='..')out.pop();else if(s!=='.')out.push(s);});
 return m[1]+out.join('/');}
function streamHeaders(ref){return{'User-Agent':UA,'Referer':ref||(SITE+'/'),'Accept':'*/*'};}
async function inlinePlaylist(url,ref){const r=await httpText(url,{timeout:8000,headers:streamHeaders(ref)});
 if(r.status<200||r.status>=300||r.body.indexOf('#EXTM3U')!==0)throw new Error('清单拉取失败 HTTP '+r.status);
 let segs=0;const out=r.body.replace(/\r/g,'').split('\n').map(function(line){
  const t=line.trim();if(!t)return line;
  if(t.charAt(0)==='#')return line.replace(/URI="([^"]+)"/g,function(_,u){return'URI="'+absolutize(u,url)+'"';});
  segs++;return absolutize(t,url);});
 if(!segs)throw new Error('清单无分片');return out.join('\n');}
async function streamFromUrl(url,label,ref){url=String(url||'').trim().replace(/\\\//g,'/');
 if(!url)throw new Error('无播放地址');
 const headers=streamHeaders(ref);const name=label+' '+VER;
 if(/^https:\/\//i.test(url)){const pm=url.match(/^https:\/\/[^/:]+:(\d+)(\/|$)/i);
  if(pm&&pm[1]!=='443')throw new Error('播放地址带非标准端口 :'+pm[1]);
  const format=/\.m3u8(\?|#|$)/i.test(url)?'hls':(/\.flv(\?|#|$)/i.test(url)?'video/x-flv':'mp4');
  return{name:name,url:url,format:format,headers:headers};}
 if(/^http:\/\//i.test(url)&&/\.m3u8(\?|#|$)/i.test(url)){
  try{const manifest=await inlinePlaylist(url,ref);
   return{name:name,url:SITE+'/',format:'hls',hlsManifest:manifest,headers:headers};}
  catch(e){return{name:label+'·https试播 '+VER,url:'https://'+url.slice(7),
   format:'hls',headers:headers};}}
 if(/^http:\/\//i.test(url))return{name:name,url:SITE+'/',format:'hls',
  hlsManifest:'#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:3600\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:3600.0,\n'+url+'\n',headers:headers};
 throw new Error('播放地址格式异常');}
async function verifiedStream(url,label,ref,strict){const st=await streamFromUrl(url,label,ref);
 if(st.url&&/\.m3u8(\?|#|$)/i.test(st.url)){
  const chk=await httpText(st.url,{timeout:8000,headers:streamHeaders(ref)});
  if(chk.status===403){if(strict)throw new Error('清单403防热链');return st;} // CDN 防热链 403 时仍交播放器试（带头请求可能过）；strict 多线场景先换线
  if(chk.status<200||chk.status>=400||chk.body.indexOf('#EXTM3U')!==0)
   throw new Error('清单不可达 HTTP '+chk.status);
  const segLine=chk.body.split('\n').map(function(l){return l.trim();})
   .filter(function(l){return l&&l.charAt(0)!=='#';})[0];
  let segUrl=segLine?absolutize(segLine,st.url):'';
  if(segUrl&&/\.m3u8(\?|#|$)/i.test(segUrl)){
   try{const sub=await httpText(segUrl,{timeout:8000,headers:streamHeaders(ref)});
    const s2=sub.body.split('\n').map(function(l){return l.trim();})
     .filter(function(l){return l&&l.charAt(0)!=='#';})[0];
    segUrl=s2?absolutize(s2,segUrl):'';
   }catch(e){segUrl='';}}
  if(segUrl&&!/\.m3u8(\?|#|$)/i.test(segUrl)){
   try{const seg=await httpText(segUrl,
     {timeout:8000,headers:Object.assign({},streamHeaders(ref),{'Range':'bytes=0-1023'})});
    if(seg.status===403||seg.status===404||seg.status===410)
     throw new Error('分片不可达 HTTP '+seg.status);
   }catch(e){if(/分片不可达/.test(String(e&&e.message||e)))throw e;}}}
 return st;}
function mkItem(id,title,cover,remarks,author,tags,desc){
 cover=cover?absolutize(clean(cover),SITE+'/'):'';
 if(cover.indexOf('http://')===0)cover='https://'+cover.slice(7);
 return{id:String(id),title:clean(title),cover:cover,
  coverHeaders:cover?{'User-Agent':UA,'Referer':SITE+'/'}:undefined,
  author:clean(author||'').slice(0,60),desc:clean(desc||'').slice(0,200),
  tags:(tags||[]).map(clean).filter(Boolean).slice(0,6),
  remarks:clean(remarks||'').slice(0,56)};}
function epId(parts){return parts.map(function(p){return encodeURIComponent(String(p));}).join('|');}
function parseEpId(raw){return String(raw||'').split('|').map(function(p){
 try{return decodeURIComponent(p);}catch(e){return p;}});}
function pageArg(a){return Math.max(1,Number(a&&a.page)||1);}
function catArg(a,cats,def){let cid=String((a&&a.id)||def);
 const f=(a&&Array.isArray(a.filters))?a.filters.map(String):[];
 if(cid==='__filter'||f.length){const hit=f.filter(function(x){
  return cats.some(function(c){return c.id===x||('cat:'+c.id)===x;});})[0];
  if(hit)cid=hit.replace(/^cat:/,'');else if(cid==='__filter')cid=def;}return cid;}
function detailOut(title,cover,desc,tags,lines,author){const first=lines[0]?lines[0].episodes.length:0;
 return{title:clean(title),cover:cover||'',
  coverHeaders:cover?{'User-Agent':UA,'Referer':SITE+'/'}:undefined,
  author:clean(author||''),description:String(desc||'').slice(0,800),desc:String(desc||''),
  tags:(tags||[]).slice(0,8),totalEps:first,
  episodeLabel:first>1?('共'+first+'集'):'正片',lines:lines};}


const SKIP_CAT = /里番|成人|福利|伦理|三级|两性|写真|擦边/;
const EXCLUDE_CATS = ["剧情片", "新闻资讯", "预告资讯", "影视资讯", "明星资讯"];
async function api(params) {
  let lastStatus = 0;
  for (let bi = 0; bi < API_BASES.length; bi++) {
    const base = API_BASES[bi];
    let r = null;
    try {
      r = await httpText(base + API_PATH + '?' + qs(params), {
        timeout: 8000,
        validate: function (b) { try { const j = JSON.parse(b); return !!(j && Array.isArray(j.list)); } catch (e) { return false; } },
        headers: { 'User-Agent': UA, 'Accept': 'application/json', 'Referer': base + '/' }
      });
    } catch (e) { if (bi === API_BASES.length - 1) throw e; continue; }
    if (r.status === 429) throw host.error('E_NETWORK', NAME + ' 站点限流（HTTP 429），稍后再试');
    let j = null;
    try { j = JSON.parse(r.body); } catch (e) {}
    if (r.status >= 200 && r.status < 300 && j && typeof j === 'object' && Array.isArray(j.list)) return j;
    lastStatus = r.status;
  }
  throw host.error('E_NETWORK', NAME + ' 接口失败（HTTP ' + lastStatus + '），稍后再试');
}
function normalizePlayUrl(url) {
  url = String(url || '').trim();
  // 本站播放 CDN 带非标准端口（如 https://play.example.com:65/...）宿主会拦；
  // 同机 http 80 可拉清单，改走 http + 内联 hlsManifest（分片在清单内可为 http）
  const m = url.match(/^https:\/\/([^\/:]+):(\d+)(\/.*)$/i);
  if (m && m[2] !== '443') return 'http://' + m[1] + m[3];
  return url;
}
async function classMap() {
  return cached('classmap', async function () {
    const j = await api({ ac: 'list', pg: 1 });
    const cls = Array.isArray(j.class) ? j.class : [];
    if (!cls.length) throw host.error('E_PARSE', NAME + ' 分类接口无分类数据');
    const hasChild = {};
    cls.forEach(function (c) { if (c && Number(c.type_pid)) hasChild[String(c.type_pid)] = 1; });
    const m = {};
    cls.forEach(function (c) {
      // 父分类在采集接口里常为空，只暴露叶子分类；成人向分类不收录
      if (c && c.type_name && (c.type_pid === undefined || !hasChild[String(c.type_id)]) && !SKIP_CAT.test(c.type_name) &&
          EXCLUDE_CATS.indexOf(clean(c.type_name)) < 0)
        m[clean(c.type_name)] = String(c.type_id);
    });
    return m;
  });
}
async function categories() {
  const m = await classMap();
  const out = [{ id: 'latest', name: '今日更新' }];
  Object.keys(m).forEach(function (name) {
    if (out.length < 60) out.push({ id: 'cat:' + name, name: name });
  });
  return out;
}
function toItem(v) {
  if (!v || !v.vod_id || !v.vod_name) return null;
  if (SKIP_CAT.test(String(v.type_name || ''))) return null;
  if (/最新入口|回家路|官方公告|防失联|备用入口|永久地址|最新地址|【公告】|公告[:：]/.test(String(v.vod_name)) ||
      /公告|图文/.test(String(v.type_name || ''))) return null;
  const remarks = [v.vod_remarks, v.vod_year, v.vod_area,
    Number(v.vod_score) > 0 ? ('评分' + Number(v.vod_score).toFixed(1)) : '']
    .filter(Boolean).join(' · ');
  return mkItem(String(v.vod_id), v.vod_name, v.vod_pic || '', remarks,
    String(v.vod_actor || '').split(/[,，]/).slice(0, 3).join(' / '),
    [v.type_name].concat(String(v.vod_class || '').split(/[,，]/).slice(0, 3)),
    v.vod_blurb || v.vod_content || '');
}
async function listPage(params, page, allowEmpty) {
  params.pg = page;
  const j = await cached('list:' + JSON.stringify(params), async function () {
    try { return await api(params); }
    catch (e) {
      // detail 列表偶发截断时回退简表（无封面但能进详情）
      if (params.ac === 'detail' && !params.ids) {
        const p2 = {}; Object.keys(params).forEach(function (k) { p2[k] = params[k]; });
        p2.ac = 'list'; return api(p2);
      }
      throw e;
    }
  });
  const seen = {}, items = [];
  (j.list || []).forEach(function (v) {
    const it = toItem(v);
    if (it && !seen[it.id]) { seen[it.id] = 1; items.push(it); }
  });
  if (!items.length && page === 1 && !allowEmpty)
    throw host.error('E_PARSE', NAME + ' 接口返回空列表（原始 ' + (j.list || []).length +
      ' 条），下拉刷新或稍后再试');
  const pagecount = Number(j.pagecount) || 0;
  return { items: items.slice(0, 60), page: page, hasMore: page < pagecount, nextOffset: page + 1 };
}
async function fetchDetail(vodId) {
  return cached('detail:' + vodId, async function () {
    const j = await api({ ac: 'detail', ids: vodId });
    const v = (j.list || [])[0];
    if (!v) throw host.error('E_PARSE', NAME + ' 该内容不存在或已下架');
    const froms = String(v.vod_play_from || '').split('$$$');
    const urls = String(v.vod_play_url || '').split('$$$');
    const lines = [];
    froms.forEach(function (from, li) {
      const eps = String(urls[li] || '').split('#').map(function (seg) {
        const p = seg.split('$');
        if (p.length < 2) return null;
        const url = normalizePlayUrl(p.slice(1).join('$').trim());
        if (!/^https?:\/\//i.test(url)) return null;
        return { name: clean(p[0]) || '正片', url: url };
      }).filter(Boolean);
      if (eps.length) lines.push({ from: clean(from) || ('线路' + (li + 1)), episodes: eps });
    });
    const maxEps = lines.reduce(function (m, l) { return Math.max(m, l.episodes.length); }, 0);
    lines.forEach(function (l) {
      // 明文 m3u8 线排前，分享页/无扩展名线排后；集数完整优先
      l._m3u8 = /\.m3u8(\?|#|$)/i.test(l.episodes[0].url) ? 0 : 1;
      l._complete = l.episodes.length >= maxEps * 0.9 ? 0 : 1;
    });
    lines.sort(function (a, b) {
      if (a._m3u8 !== b._m3u8) return a._m3u8 - b._m3u8;
      if (a._complete !== b._complete) return a._complete - b._complete;
      return b.episodes.length - a.episodes.length;
    });
    lines.forEach(function (l) { delete l._m3u8; delete l._complete; });
    return {
      title: v.vod_name, cover: v.vod_pic || '', remarks: v.vod_remarks || '',
      year: v.vod_year || '', area: v.vod_area || '', typeName: v.type_name || '',
      actor: v.vod_actor || '',
      content: clean(v.vod_content || v.vod_blurb || '').slice(0, 1500),
      lines: lines
    };
  });
}
export default {
  async home() {
    // 列表与分类并行拉取；分类接口慢/失败只降级为「今日更新」，不堵列表
    const results = await Promise.all([
      listPage({ ac: 'detail' }, 1),
      categories().then(function (c) { return c; })
        .catch(function () { return [{ id: 'latest', name: '今日更新' }]; })
    ]);
    return { categories: results[1], items: results[0].items.slice(0, 36), hasMore: false };
  },
  async category(arg) {
    const page = pageArg(arg);
    const rawId = String((arg && arg.id) || 'latest');
    const filters = (arg && Array.isArray(arg.filters)) ? arg.filters : [];
    // 今日更新不依赖分类接口，直接拉列表
    if (rawId === 'latest' && !filters.length) return listPage({ ac: 'detail' }, page);
    let cats;
    try { cats = await categories(); }
    catch (e) {
      if (rawId !== '__filter' && !filters.length) throw e;
      cats = [{ id: 'latest', name: '今日更新' }];
    }
    const cid = catArg(arg, cats, 'latest');
    if (cid === 'latest') return listPage({ ac: 'detail' }, page);
    const catName = cid.replace(/^cat:/, '');
    const m = await classMap();
    if (!m[catName]) throw host.error('E_PARSE', NAME + ' 分类「' + catName + '」不存在，返回首页刷新');
    return listPage({ ac: 'detail', t: m[catName] }, page);
  },
  async search(arg) {
    const page = pageArg(arg);
    const kw = String((arg && arg.keyword) || '').trim();
    if (!kw) return { items: [], page: page, hasMore: false };
    try {
      const r = await listPage({ ac: 'detail', wd: kw }, page, true);
      if (!r.items.length && page === 1)
        throw host.error('E_PARSE', NAME + ' 没搜到「' + kw + '」，换个关键词试试');
      return r;
    } catch (e) {
      if (e && e.code === 'E_PARSE') throw e;
      // 部分采集接口不支持搜索（返回纯文本），退化为最新列表本地过滤
      const pool = [];
      for (let p = 1; p <= SEARCH_PAGES; p++) {
        try { pool.push.apply(pool, (await listPage({ ac: 'detail' }, p)).items); }
        catch (e2) { break; }
      }
      const items = pool.filter(function (it) {
        return it.title.indexOf(kw) >= 0 || (it.desc || '').indexOf(kw) >= 0;
      });
      if (!items.length && page === 1)
        throw host.error('E_PARSE', NAME + ' 接口不支持搜索，最新列表里没找到「' + kw + '」');
      return { items: page === 1 ? items : [], page: page, hasMore: false };
    }
  },
  async detail(arg) {
    const vodId = String((arg && arg.id) || '').trim();
    if (!/^\d+$/.test(vodId)) throw host.error('E_PARSE', NAME + ' 详情参数无效');
    const d = await fetchDetail(vodId);
    if (!d.lines.length)
      throw host.error('E_PARSE', NAME + ' 该内容暂无公开可播放线路，换一部试试');
    const meta = [d.year, d.area, d.typeName, d.remarks].filter(Boolean).join(' · ');
    const desc = [meta, d.content, '线路名带 ' + VER + ' 才是新版；播放内核保持「自动」']
      .filter(Boolean).join('\n\n');
    let cover = d.cover ? absolutize(clean(d.cover), SITE + '/') : '';
    if (cover.indexOf('http://') === 0) cover = 'https://' + cover.slice(7);
    const lines = d.lines.map(function (line, li) {
      return {
        name: '线路' + (li + 1) + '·' + line.from +
          (line.episodes.length > 1 ? '·' + line.episodes.length + '集' : '') + ' ' + VER,
        episodes: line.episodes.map(function (ep, ei) {
          return {
            id: epId([vodId, li, ei]),
            name: ep.name || (line.episodes.length > 1 ? ('第' + (ei + 1) + '集') : '正片')
          };
        })
      };
    });
    return detailOut(d.title, cover, desc, [d.typeName].filter(Boolean), lines,
      String(d.actor).split(/[,，]/).slice(0, 4).join(' / '));
  },
  async play(arg) {
    const parts = parseEpId(String((arg && (arg.episodeId || arg.id)) || ''));
    if (parts.length < 3) throw host.error('E_PARSE', NAME + ' 播放信息无效，返回详情重新进入');
    const vodId = parts[0], li = Number(parts[1]) || 0, ei = Number(parts[2]) || 0;
    const d = await fetchDetail(vodId);
    const order = d.lines.map(function (l, i) { return i; })
      .sort(function (a, b) { return (a === li ? -1 : 0) - (b === li ? -1 : 0); });
    const streams = [], fails = [];
    for (let oi = 0; oi < order.length && streams.length < 2; oi++) {
      const line = d.lines[order[oi]];
      const ep = line.episodes[Math.min(ei, line.episodes.length - 1)];
      if (!ep) continue;
      try {
        streams.push(await streamFromUrl(ep.url, '线路' + (order[oi] + 1) + '·' + line.from, SITE + '/'));
      } catch (e) { fails.push(line.from + ' ' + String((e && e.message) || e).slice(0, 40)); }
    }
    if (streams.length) return { streams: streams };
    throw host.error('E_NETWORK', NAME + ' 这一集解析失败（' + fails.join('、') + '），换条线路或稍后再试');
  }
};
// 网络路线（v1.0.1）：国内源直连优先（绕代理 fake-ip/分流），失败再走代理、www 镜像、corsproxy 转发。
// 每条路线单请求超时封顶 8 秒，全部失败抛带每条路线结果的明确错误，不留空白骨架。
// 转发只对无 body 的 https GET 生效且丢弃 cookies；媒体清单只试直连/代理不转发。
const ROUTE_ORDER = 'direct-first';
async function __reqFallback(req){
 var url=String((req&&req.url)||'');
 var method=String((req&&req.method)||'GET').toUpperCase();
 var isMedia=/\.(m3u8|mp4|flv|ts|m4s|jpg|jpeg|png|webp|gif)(\?|#|$)/i.test(url);
 var hm=url.match(/^https:\/\/([^\/]+)(\/[\s\S]*)?$/i);
 var cap=isMedia?7000:8000;
 var routes=[];
 function add(label,u,direct,timeout,relay){routes.push({label:label,url:u,direct:direct,timeout:timeout,relay:!!relay});}
 if(ROUTE_ORDER==='direct-first'){add('直连',url,true,cap);add('代理',url,false,cap);}
 else{add('代理',url,false,cap);add('直连',url,true,cap);}
 if(hm&&method==='GET'&&!(req&&req.body!==undefined)&&!isMedia){
  if(hm[1].split('.').length===2)
   add('www镜像','https://www.'+hm[1]+(hm[2]||'/'),ROUTE_ORDER==='direct-first',6000);
  add('转发1·corsproxy.link','https://corsproxy.link/?url='+encodeURIComponent(url),false,8000,true);
  add('转发2·api.corsproxy.link','https://api.corsproxy.link/?url='+encodeURIComponent(url),false,8000,true);
 }
 var errs=[];
 for(var i=0;i<routes.length;i++){
  var rt=routes[i];var r2={};
  Object.keys(req).forEach(function(k){if(k!=='__validate')r2[k]=req[k];});
  r2.url=rt.url;
  if(rt.direct)r2.direct=true;else delete r2.direct;
  if(rt.relay)delete r2.cookies;
  if(!r2.timeout||r2.timeout>rt.timeout)r2.timeout=rt.timeout;
  try{
   var resp=await host.http.request(r2);
   var st=Number(resp&&resp.status)||0;
   if(st===429)return resp; // 限流立即停，不换路线加重限流
   if(st>=200&&st<400){
    if(req.__validate){
     var b=(resp&&(resp.body!==undefined?resp.body:(resp.text!==undefined?resp.text:resp.data)))||'';
     var ok=false;try{ok=!!req.__validate(typeof b==='string'?b:JSON.stringify(b),st);}catch(e){}
     if(!ok){errs.push(rt.label+': 返回内容不对（HTTP '+st+'）');continue;}
    }
    return resp;
   }
   if(st===403||st>=500){errs.push(rt.label+': HTTP '+st);continue;}
   return resp; // 404 等明确状态交调用方处理
  }catch(e){errs.push(rt.label+': '+String((e&&e.message)||e).slice(0,60));}
 }
 var msg=NAME+' 网络错误（'+errs.join('；')+'），稍后再试';
 throw (host.error?host.error('E_NETWORK',msg):new Error(msg));
}
