// 51吃瓜网 v1.0.3（i短剧 idj1 版，天天更新，成人源）
// 51吃瓜网（cell/below/ah.zztwrjzd.cc 多镜像公开站，与旧 com.idj.cg51 并存）：今日吃瓜/必看大瓜/热门大瓜等 26 个频道、搜索、多段 HLS，列表实时拉取天天更新。图文帖无视频。
// 列表/详情实时拉取（缓存最多 10 分钟，失败回退上次成功结果）；播放时现解析地址。
// 只播公开内容，不绕登录/人机验证，不破解付费/VIP/DRM/签名。播放内核保持「自动」；详情线路名带 v1.0.3 才是新版。
const NAME = '51吃瓜网';
const VER = 'v1.0.3';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const SITE = 'https://cell.zztwrjzd.cc';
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
  return 'cg51v2_c1_' + h.toString(36) + '_' + str.length;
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


function pageArg(arg){return Math.max(1,Number(arg&&arg.page)||1);}
function catArg(arg,cats,def){let cid=String((arg&&arg.id)||def);const f=(arg&&Array.isArray(arg.filters))?arg.filters.map(String):[];
 if(cid==='__filter'||f.length){const hit=f.filter(function(x){return cats.some(function(c){return c.id===x||('cat:'+c.id)===x;});})[0];
  if(hit)cid=hit.replace(/^cat:/,'');else if(cid==='__filter')cid=def;}return cid;}
function detailOut(title,cover,desc,tags,lines){const first=lines[0]?lines[0].episodes.length:0;
 return{title:clean(title),cover:cover||'',coverHeaders:cover?{'User-Agent':UA,'Referer':SITE+'/'}:undefined,
 author:'',description:String(desc||'').slice(0,800),desc:String(desc||''),tags:(tags||[]).slice(0,8),
 totalEps:first,episodeLabel:first>1?('共'+first+'集'):'正片',lines:lines};}
async function getHtml(url){const r=await httpText(url);
 if(r.status===429)throw host.error('E_NETWORK',NAME+' 站点限流（HTTP 429），稍后再试');
 if(r.status<200||r.status>=300)throw host.error('E_NETWORK',NAME+' 请求失败（HTTP '+r.status+'），稍后再试');
 return r.body;}


const MIRRORS=['https://cell.zztwrjzd.cc','https://below.zztwrjzd.cc','https://ah.zztwrjzd.cc','https://d2bklv1j32lvpc.cloudfront.net'];
const CATS=[
 {id:'wpcz',name:'今日吃瓜'},{id:'bkdg',name:'必看大瓜'},{id:'rdsj',name:'热门大瓜'},
 {id:'mrds',name:'每日大赛'},{id:'cbdj',name:'AI成人短剧'},{id:'51djc',name:'51原创短剧'},
 {id:'whhj',name:'网黄合集'},{id:'whhl',name:'网红黑料'},{id:'thjx',name:'探花精选'},
 {id:'ysyl',name:'成人视频'},{id:'jpdm',name:'精品动漫'},{id:'cgxw',name:'吃瓜新闻'},
 {id:'hwcg',name:'海外吃瓜'},{id:'rrcg',name:'人人吃瓜'},{id:'dcbq',name:'擦边撩骚'},
 {id:'jpll',name:'软萌甜妹'},{id:'xsxy',name:'学生校园'},{id:'yczq',name:'原创博主'},
 {id:'qghj',name:'瓜友点播'},{id:'qubk',name:'吃瓜看戏'},{id:'sjb',name:'竞技吃瓜'},
 {id:'snsn',name:'骚男骚女'},{id:'ldcg',name:'领导干部'},{id:'lldd',name:'伦理道德'},
 {id:'whmx',name:'明星爆料'},{id:'mrdg',name:'吃瓜榜单'}
];
async function getPage(path){
 const errs=[];
 for(let i=0;i<MIRRORS.length;i++){
  try{
   const r=await httpText(MIRRORS[i]+path,{timeout:20000});
   if(r.status===429)throw host.error('E_NETWORK',NAME+' 站点限流（HTTP 429），稍后再试');
   if(r.status>=200&&r.status<300&&r.body.length>2000)return r.body;
   errs.push(MIRRORS[i].split('/')[2]+' HTTP '+r.status);
  }catch(e){if(e&&e.code)throw e;errs.push(MIRRORS[i].split('/')[2]+' '+clean(e&&e.message).slice(0,50));}
 }
 throw host.error('E_NETWORK',NAME+' 镜像全失败（'+errs.join('；')+'），稍后再试');
}
function parseCards(html){
 const out=[],seen={};
 const re=/<a href="\/archives\/(\d+)\/"[^>]*>\s*<div class="post-card"[\s\S]*?[xz]-bg-loader-url="([^"]+)"[\s\S]*?<h2 class="post-card-title"[^>]*>([\s\S]*?)<\/h2>/g;
 let m;
 while((m=re.exec(html))!==null){
  if(seen[m[1]]||!clean(m[3]))continue;if(/公告|最新入口|回家路|防失联|地址发布|最新地址|备用地址|永久地址|官方通知|站点通知|招募|投稿赚|活动规则|夺宝大奖|年终夺宝|狂欢重磅开启|内容招募/.test(clean(m[3])))continue;seen[m[1]]=1;
  out.push(mkItem(m[1],clean(m[3]),clean(m[2]),/图文|图集|图片帖/.test(clean(m[3]))?'图文/公告':'正片','','',''));
 }
 if(out.length<3){
  const re2=/href="\/archives\/(\d+)\/"[^>]*title="([^"]+)"/g;
  while((m=re2.exec(html))!==null){
   if(seen[m[1]]||!clean(m[2]))continue;if(/公告|最新入口|回家路|防失联|地址发布|最新地址|备用地址|永久地址|官方通知|站点通知|招募|投稿赚|活动规则|内容招募/.test(clean(m[2])))continue;seen[m[1]]=1;
   out.push(mkItem(m[1],clean(m[2]),'',/图文|图集|图片帖/.test(clean(m[2]))?'图文/公告':'正片','','',''));
  }
 }
 return out;
}
async function listPath(path,page){
 const items=await cached('list:'+path,async function(){return parseCards(await getPage(path));});
 return{items:items,page:page,hasMore:items.length>=10,nextOffset:page+1};
}
function unescapeCfg(s){
 return String(s||'').replace(/\\\//g,'/').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&');
}
function detailVideos(html){
 const vids=[],seen={};
 const text=unescapeCfg(html);
 const urls=text.match(/https:\/\/[^\s'"<>]+\.m3u8[^\s'"<>]*/g)||[];
 urls.forEach(function(u){u=u.replace(/&amp;/g,'&');if(!seen[u]){seen[u]=1;vids.push(u);}});
 return vids;
}
async function getDetailPage(id){
 let lastHtml='';
 for(let i=0;i<MIRRORS.length;i++){
  try{
   const r=await httpText(MIRRORS[i]+'/archives/'+id+'/',{timeout:20000});
   if(r.status>=200&&r.status<300&&r.body.length>2000){
    lastHtml=r.body;
    if(detailVideos(r.body).length)return r.body;
   }
  }catch(e){}
 }
 return lastHtml;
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
export default{
 async home(){
  const r=await listPath('/',1);
  return{categories:CATS.map(function(c){return{id:c.id,name:c.name};}),items:r.items,hasMore:true};
 },
 async category(arg){
  const page=pageArg(arg);
  const cid=catArg(arg,CATS,'wpcz');
  const cat=CATS.filter(function(c){return c.id===cid;})[0]||CATS[0];
  const r=await listPath('/category/'+cat.id+'/'+(page>1?(page+'/'):''),page);
  if(!r.items.length)throw host.error('E_PARSE',NAME+' 该分类暂时打不开，换个分类试试');
  return r;
 },
 async search(arg){
  const page=pageArg(arg);
  const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  const r=await listPath('/search/'+encodeURIComponent(kw)+'/'+(page>1?(page+'/'):''),page);
  if(!r.items.length&&page===1)throw host.error('E_PARSE',NAME+' 没搜到「'+kw+'」，换个关键词试试');
  return r;
 },
 async detail(arg){
  const id=String((arg&&arg.id)||'').trim();
  if(!/^\d+$/.test(id))throw host.error('E_PARSE',NAME+' 详情参数无效');
  const html=await cached('detail:'+id,async function(){return getDetailPage(id);});
  const title=clean((html.match(/<title>([^<]+)<\/title>/)||[])[1]||id).replace(/\s*\|\s*51吃瓜网.*$/,'');
  const cover=clean((html.match(/[xz]-bg-loader-url="([^"]+)"/)||[])[1]||'');
  const vids=detailVideos(html);
  if(!vids.length)throw host.error('E_PARSE',NAME+' 这篇是图文/公告帖，无视频，换一篇试试');
  const n=Math.min(vids.length,20);
  const episodes=[];
  for(let i=0;i<n;i++)episodes.push({id:epId([id,String(i)]),name:n>1?('第'+(i+1)+'段'):'正片'});
  return detailOut(title,cover,'多段 HLS（共 '+n+' 段）；图文帖无视频会提示。线路名带 '+VER+' 才是新版；播放内核保持「自动」',[],
   [{name:'线路1·直连HLS '+VER,episodes:episodes}]);
 },
 async play(arg){
  const parts=parseEpId(String((arg&&(arg.episodeId||arg.id))||''));
  const id=String(parts[0]||''),idx=Math.max(0,Number(parts[1])||0);
  const html=await getDetailPage(id);
  const vids=detailVideos(html);
  if(!vids.length)throw host.error('E_NETWORK',NAME+' 这篇暂无公开视频（可能是图文帖），换一篇试试');
  const streams=[];
  const order=[idx,0,1].filter(function(x,i,a){return x<vids.length&&a.indexOf(x)===i;});
  for(let i=0;i<order.length&&streams.length<2;i++){
   try{streams.push(await streamFromUrl(vids[order[i]],'线路'+(streams.length+1)+'·直连HLS',MIRRORS[0]+'/archives/'+id+'/'));}catch(e){}}
  if(!streams.length)throw host.error('E_NETWORK',NAME+' 播放地址异常，换一篇试试');
  return{streams:streams};
 }
};
