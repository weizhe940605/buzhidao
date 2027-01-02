// 星幕短片馆 · 深空漫游 v1.0.1（i短剧 idj1 版，天天更新）
// ESO 欧洲南方天文台公开视频档案（www.eso.org/public/videos，影片与封面来自 cdn.eso.org 公开档案，逐片署名见详情）：
// 最新发布及星系/星云/恒星/黑洞/系外行星等全部分类，列表实时拉取天天更新，支持英文关键词与天体/影片编号检索，
// 默认 1080p 线路，有 4K 的另设 4K 线路。标题为 ESO 英文原题。只播公开内容。
// 播放内核保持「自动」；详情线路名带 v1.0.1 才是新版。
const NAME = '星幕短片馆';
const SLUG = 'xingmu';
const SITE = 'https://www.eso.org';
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
async function getHtml(url,referer){const r=await httpText(url,{headers:{'User-Agent':UA,'Accept':'text/html,*/*','Referer':referer||(SITE+'/')},
 validate:function(b){return b.length>500&&/eso\.org|ESO/.test(b);}});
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



const CATS = [
  { id: 'latest', name: '最新发布', path: null },
  { id: 'galaxies', name: '星系', path: 'galaxies' },
  { id: 'galaxyclusters', name: '星系团', path: 'galaxyclusters' },
  { id: 'nebulae', name: '星云', path: 'nebulae' },
  { id: 'stars', name: '恒星', path: 'stars' },
  { id: 'starclusters', name: '星团', path: 'starclusters' },
  { id: 'blackholes', name: '黑洞与类星体', path: 'blackholes' },
  { id: 'exoplanets', name: '系外行星', path: 'exoplanets' },
  { id: 'solarsystem', name: '太阳系', path: 'solarsystem' },
  { id: 'cosmology', name: '宇宙学', path: 'cosmology' },
  { id: 'alma', name: 'ALMA 阵列', path: 'alma' },
  { id: 'elt', name: 'ELT 极大望远镜', path: 'elt' },
  { id: 'paranal', name: '帕拉纳尔天文台', path: 'paranal' },
  { id: 'lasilla', name: '拉西拉天文台', path: 'lasilla' },
  { id: 'apex', name: 'APEX 望远镜', path: 'apex' },
  { id: 'esocast', name: 'ESOcast', path: 'esocast' },
  { id: 'chasingstarlight', name: '追光系列', path: 'chasingstarlight' },
  { id: 'featuremovies', name: '特辑影片', path: 'featuremovies' },
  { id: 'vnr', name: '视频新闻稿', path: 'vnr' },
  { id: 'events', name: '活动', path: 'events' },
  { id: 'abouteso', name: '关于 ESO', path: 'abouteso' },
  { id: 'premises', name: '设施', path: 'premises' },
  { id: 'fulldome', name: '全天域', path: 'fulldome' },
  { id: 'compilations', name: '广播素材', path: 'compilations' }
];
async function getPage(url) {
  return cached('page:' + url, async function () { return getHtml(url, SITE + '/public/videos/'); });
}
function parseItems(html) {
  const items = [], seen = {};
  const re = /data-title="([^"]*)"\s+data-url="\/public\/videos\/([^/"]+)\/"[\s\S]{0,500}?<img src="([^"]+)"/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const id = m[2];
    if (seen[id]) continue;
    seen[id] = 1;
    items.push(mkItem(id, m[1], m[3], '编号 ' + id + ' · ESO 公开档案', 'ESO', [], ''));
  }
  return items;
}
function listUrl(cat, page) {
  if (!cat.path)
    return SITE + '/public/videos/' + (page > 1 ? ('list/' + page + '/') : '') + '?&sort=-release_date';
  return SITE + '/public/videos/archive/category/' + cat.path + '/' +
    (page > 1 ? ('list/' + page + '/') : '');
}
async function listCat(cat, page) {
  const html = await getPage(listUrl(cat, page));
  const items = parseItems(html);
  if (!items.length && page === 1)
    throw host.error('E_PARSE', NAME + ' 分类「' + cat.name + '」暂时没有影片，稍后再试');
  const hasMore = html.indexOf('list/' + (page + 1) + '/') >= 0;
  return { items: items.slice(0, 60), page: page, hasMore: hasMore, nextOffset: page + 1 };
}
const LINE_DEFS = [
  { key: 'hd_1080p25_screen', name: '1080p' },
  { key: 'ultra_hd/', name: '4K' },
  { key: 'ultra_hd_h265', name: '4K H.265' },
  { key: 'medium_podcast', name: '中等画质' },
  { key: 'hd_and_apple', name: 'Apple 版' }
];
async function fetchDetail(id) {
  return cached('detail:' + id, async function () {
    const html = await getHtml(SITE + '/public/videos/' + encodeURIComponent(id) + '/',
      SITE + '/public/videos/');
    const og = function (p) {
      const m = html.match(new RegExp('property="og:' + p + '" content="([^"]*)"'));
      return m ? clean(m[1]) : '';
    };
    let title = og('title');
    if (!title) {
      const tm = html.match(/<title>([^<]+)<\/title>/);
      title = tm ? clean(tm[1].replace(/\s*\|\s*ESO\s*$/, '')) : id;
    }
    const downloads = [];
    const re = /archive_dl_text"><a href="([^"]+\.(?:mp4|m4v))"[^>]*>([^<]+)<\/a>/g;
    let m;
    while ((m = re.exec(html)) !== null) {
      const u = absolutize(m[1], SITE + '/');
      if (!downloads.some(function (d) { return d.url === u; }))
        downloads.push({ url: u, label: clean(m[2]) });
    }
    const lines = [];
    LINE_DEFS.forEach(function (def) {
      const hit = downloads.filter(function (d) { return d.url.indexOf(def.key) >= 0; })[0];
      if (hit) lines.push({ name: def.name, url: hit.url });
    });
    downloads.forEach(function (d) {
      if (!lines.some(function (l) { return l.url === d.url; }))
        lines.push({ name: d.label || '原片', url: d.url });
    });
    const creditM = html.match(/Credit:\s*<\/[^>]+>\s*([^<]{2,160})/) ||
      html.match(/Credit:\s*([^<]{2,160})/);
    return {
      title: title, cover: og('image'), desc: og('description'),
      credit: creditM ? clean(creditM[1]) : '', lines: lines
    };
  });
}
export default {
  async home() {
    const r = await listCat(CATS[0], 1);
    return {
      categories: CATS.map(function (c) { return { id: c.id, name: c.name }; }),
      items: r.items.slice(0, 36), hasMore: false
    };
  },
  async category(arg) {
    const page = pageArg(arg);
    const cid = catArg(arg, CATS, 'latest');
    const cat = CATS.filter(function (c) { return c.id === cid; })[0] || CATS[0];
    return listCat(cat, page);
  },
  async search(arg) {
    const page = pageArg(arg);
    const kw = String((arg && arg.keyword) || '').trim();
    if (!kw) return { items: [], page: page, hasMore: false };
    const url = SITE + '/public/videos/' + (page > 1 ? ('list/' + page + '/') : '') +
      '?search=' + encodeURIComponent(kw);
    const html = await getPage(url);
    const items = parseItems(html);
    if (!items.length && page === 1)
      throw host.error('E_PARSE', NAME + ' 没搜到「' + kw + '」，试试英文关键词或影片编号（如 eso2616a）');
    return {
      items: items.slice(0, 60), page: page,
      hasMore: html.indexOf('list/' + (page + 1) + '/') >= 0, nextOffset: page + 1
    };
  },
  async detail(arg) {
    const id = String((arg && arg.id) || '').trim();
    if (!/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(id))
      throw host.error('E_PARSE', NAME + ' 详情参数无效');
    const d = await fetchDetail(id);
    if (!d.lines.length)
      throw host.error('E_PARSE', NAME + ' 这部短片暂无公开 MP4 播放文件（编号 ' + id + '），换一部试试');
    const desc = [d.desc,
      '编号 ' + id + (d.credit ? (' · Credit: ' + d.credit) : ' · Credit: ESO'),
      '原片及封面来自 ESO 公开档案；默认 1080p，有 4K 的在 4K 线路。线路名带 ' + VER +
      ' 才是新版；播放内核保持「自动」'].filter(Boolean).join('\n\n');
    const lines = d.lines.map(function (line, li) {
      return {
        name: '线路' + (li + 1) + '·' + line.name + ' ' + VER,
        episodes: [{ id: epId([id, li]), name: '正片' }]
      };
    });
    let cover = d.cover ? absolutize(clean(d.cover), SITE + '/') : '';
    if (cover.indexOf('http://') === 0) cover = 'https://' + cover.slice(7);
    return detailOut(d.title, cover, desc, ['ESO', '天文短片'], lines, 'ESO');
  },
  async play(arg) {
    const parts = parseEpId(String((arg && (arg.episodeId || arg.id)) || ''));
    if (parts.length < 2) throw host.error('E_PARSE', NAME + ' 播放信息无效，返回详情重新进入');
    const id = parts[0], li = Number(parts[1]) || 0;
    const d = await fetchDetail(id);
    const order = d.lines.map(function (l, i) { return i; })
      .sort(function (a, b) { return (a === li ? -1 : 0) - (b === li ? -1 : 0); });
    const streams = [], fails = [];
    for (let oi = 0; oi < order.length && streams.length < 2; oi++) {
      const line = d.lines[order[oi]];
      try {
        streams.push(await streamFromUrl(line.url,
          '线路' + (order[oi] + 1) + '·' + line.name, SITE + '/public/videos/' + id + '/'));
      } catch (e) { fails.push(line.name + ' ' + String((e && e.message) || e).slice(0, 40)); }
    }
    if (streams.length) return { streams: streams };
    throw host.error('E_NETWORK', NAME + ' 播放解析失败（' + fails.join('、') + '），稍后再试');
  }
};
// 网络路线（v1.0.1）：国外源代理优先、直连兜底，再 corsproxy 转发。
// 每条路线单请求超时封顶 8 秒，全部失败抛带每条路线结果的明确错误，不留空白骨架。
// 转发只对无 body 的 https GET 生效且丢弃 cookies；媒体清单只试直连/代理不转发。
const ROUTE_ORDER = 'proxy-first';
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
