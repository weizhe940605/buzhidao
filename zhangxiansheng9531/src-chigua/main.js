// 吃瓜全家桶 v1.0.0（i短剧 idj1 版，成人源，天天更新）
// 吃瓜全家桶（成人源，多站聚合）：吃瓜网/91吃瓜/吃瓜718/抖音吃瓜/爱黑料/51吃瓜六站最新，跨站搜索、多段 HLS，列表实时拉取天天更新。1024吃瓜需浏览器 PoW 验证未收录；51吃瓜已有单站插件，本插件为多站聚合路线。图文/公告/广告帖已过滤。只播公开内容，不绕登录/验证。播放内核保持自动；详情线路名带 v1.0.0 才是新版。
// 列表/详情实时拉取（缓存最多 10 分钟，失败回退上次成功结果）；播放时现取地址。
// 只播公开内容，不绕登录/人机验证/年龄门，不破解付费/VIP/DRM/签名。播放内核保持「自动」；详情线路名带 v1.0.0 才是新版。
const NAME = '吃瓜全家桶';
const SLUG = 'chigua';
const SITE = 'https://cgw666.com';
const VER = 'v1.0.0';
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
 const req={url:url,method:opts.method||'GET',timeout:opts.timeout||20000,
  headers:opts.headers||{'User-Agent':UA,'Accept':'*/*','Referer':SITE+'/'}};
 if(opts.body!==undefined)req.body=opts.body;
 if(opts.cookies)req.cookies=opts.cookies;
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
async function inlinePlaylist(url,ref){const r=await httpText(url,{timeout:20000,headers:streamHeaders(ref)});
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
  const manifest=await inlinePlaylist(url,ref);
  return{name:name,url:SITE+'/',format:'hls',hlsManifest:manifest,headers:headers};}
 if(/^http:\/\//i.test(url))return{name:name,url:SITE+'/',format:'hls',
  hlsManifest:'#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:3600\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:3600.0,\n'+url+'\n',headers:headers};
 throw new Error('播放地址格式异常');}
async function verifiedStream(url,label,ref,strict){const st=await streamFromUrl(url,label,ref);
 if(st.url&&/\.m3u8(\?|#|$)/i.test(st.url)){
  const chk=await httpText(st.url,{timeout:12000,headers:streamHeaders(ref)});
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


const SITES=[
 {key:'cgw',name:'吃瓜网',base:'https://cgw666.com'},
 {key:'cg91',name:'91吃瓜',base:'https://www.91cg1.com'},
 {key:'cg718',name:'吃瓜718',base:'https://www.718yule.com'},
 {key:'dycg',name:'抖音吃瓜',base:'https://dychigua.com'},
 {key:'aihl',name:'爱黑料',base:'https://aiheiliao1.com'},
 {key:'cg51',name:'51吃瓜',base:'https://51cg1.com'}];
const BAD=/公告|最新入口|回家路|防失联|地址发布|最新地址|备用地址|永久地址|官方通知|站点通知|招募|投稿赚|活动|年终|双旦|夺宝|狂欢|内容招募|图文|图集|图片帖|年度大瓜汇总|约炮|同城约|体育|博彩|棋牌|热搜\s*HOT/;
function siteByKey(k){return SITES.filter(function(s){return s.key===k;})[0]||SITES[0];}
function parseCards(html,site){
 const out=[],seen={},seenTitle={};
 const re=/<a([^>]+)href="(?:https?:\/\/[^"\/]+)?\/archives\/(\d+)\/"[^>]*>\s*<div class="post-card"/g;
 let m;
 while((m=re.exec(html))!==null){
  if(/sponsored/.test(m[1]))continue;
  const id=m[2];if(seen[id])continue;
  const seg=html.slice(m.index,m.index+4200);
  const tm=seg.match(/post-card-title"[^>]*>([\s\S]*?)<\/h2>/);
  const title=tm?clean(tm[1]):'';
  if(!title||BAD.test(title)||seenTitle[title])continue;
  const cm=seg.match(/data-banner="([^"]+)"/)||seg.match(/[xz]-bg-loader-url="([^"]+)"/)||
   seg.match(/loadBannerDirect\("([^"]+)"/)||seg.match(/data-pic="([^"]+)"/)||
   seg.match(/itemprop="image" content="([^"]+)"/);
  let cover=cm?clean(cm[1]):'';
  if(cover)cover=absolutize(cover,site.base+'/');
  if(cover.indexOf('http://')===0)cover='https://'+cover.slice(7);
  seen[id]=1;seenTitle[title]=1;
  out.push({id:site.key+':'+id,title:title,cover:cover,
   coverHeaders:cover?{'User-Agent':UA,'Referer':site.base+'/'}:undefined,
   author:site.name,desc:'',tags:[site.name],remarks:site.name+' · 正片'});
 }
 return out;}
async function listSite(site,page){
 const path=page>1?('/page/'+page+'/'):'/';
 const items=await cached('list:'+site.key+':'+page,async function(){
  return parseCards(await getHtml(site.base+path,site.base+'/'),site);});
 return{items:items.slice(0,40),page:page,hasMore:items.length>=15,nextOffset:page+1};}
function unescapeCfg(s){
 return String(s||'').replace(/\\\//g,'/').replace(/&quot;/g,'"').replace(/&#39;/g,"'")
  .replace(/&amp;/g,'&')
  .replace(/\\u([0-9a-fA-F]{4})/g,function(_,h){return String.fromCharCode(parseInt(h,16));});}
function detailVideos(html){
 const vids=[],seen={};
 const urls=unescapeCfg(html).match(/https:\/\/[^\s'"<>]+\.m3u8[^\s'"<>]*/g)||[];
 urls.forEach(function(u){
  if(/\/m3m\//.test(u))return; // H265 备线与正片同内容，不当分段
  if(!seen[u]){seen[u]=1;vids.push(u);}});
 return vids;}
async function getDetail(site,id){
 const r=await httpText(site.base+'/archives/'+id+'/',{timeout:20000,
  headers:{'User-Agent':UA,'Accept':'text/html,*/*','Referer':site.base+'/'}});
 if(r.status===429)throw host.error('E_NETWORK',NAME+' '+site.name+'限流（HTTP 429），稍后再试');
 if(r.status<200||r.status>=300)throw host.error('E_NETWORK',NAME+' '+site.name+'详情失败（HTTP '+r.status+'），换一篇试试');
 return r.body;}
function parseItemId(raw){
 const p=String(raw||'').split(':');
 return{site:siteByKey(p[0]),id:String(p[1]||'')};}
export default{
 async home(){
  const r=await listSite(SITES[0],1);
  return{categories:SITES.map(function(s){return{id:s.key,name:s.name+'最新'};}),
   items:r.items,hasMore:true};},
 async category(arg){
  const page=pageArg(arg);
  const cid=catArg(arg,SITES.map(function(s){return{id:s.key,name:s.name};}),SITES[0].key);
  const site=siteByKey(cid);
  const r=await listSite(site,page);
  if(!r.items.length)throw host.error('E_PARSE',NAME+' '+site.name+'暂时打不开，换个分类试试');
  return r;},
 async search(arg){
  const page=pageArg(arg);
  const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  if(page>1)return{items:[],page:page,hasMore:false};
  const out=[],seen={};
  for(let i=0;i<SITES.length;i++){
   const site=SITES[i];
   try{
    const html=await cached('search:'+site.key+':'+kw,async function(){
     return getHtml(site.base+'/search/'+encodeURIComponent(kw)+'/',site.base+'/');});
    parseCards(html,site).forEach(function(it){
     if(!seen[it.id]){seen[it.id]=1;out.push(it);}});
   }catch(e){if(e&&e.code==='E_NETWORK'&&/429/.test(e.message))throw e;}
  }
  if(!out.length)throw host.error('E_PARSE',NAME+' 没搜到「'+kw+'」，换个关键词试试');
  return{items:out.slice(0,60),page:page,hasMore:false};},
 async detail(arg){
  const ref=parseItemId(arg&&arg.id);
  if(!/^\d+$/.test(ref.id))throw host.error('E_PARSE',NAME+' 详情参数无效');
  const html=await cached('detail:'+ref.site.key+':'+ref.id,async function(){
   return getDetail(ref.site,ref.id);});
  const title=clean((html.match(/<title>([^<]+)<\/title>/)||[])[1]||ref.id)
   .replace(/\s*[|｜-]\s*[^|｜-]*$/,'');
  let cover=clean((html.match(/data-banner="([^"]+)"/)||
   html.match(/[xz]-bg-loader-url="([^"]+)"/)||
   html.match(/property="og:image" content="([^"]+)"/)||[])[1]||'');
  if(cover)cover=absolutize(cover,ref.site.base+'/');
  if(cover.indexOf('http://')===0)cover='https://'+cover.slice(7);
  const vids=detailVideos(html);
  if(!vids.length)throw host.error('E_PARSE',NAME+' 这篇是图文/公告帖，无视频，换一篇试试');
  const n=Math.min(vids.length,20);
  const episodes=[];
  for(let i=0;i<n;i++)episodes.push({id:epId([ref.site.key,ref.id,String(i)]),
   name:n>1?('第'+(i+1)+'段'):'正片'});
  const out=detailOut(title,cover,ref.site.name+' · 多段 HLS（共 '+n+' 段）；图文/公告帖已过滤。线路名带 '+VER+' 才是新版；播放内核保持「自动」',
   [ref.site.name],[{name:'线路1·'+ref.site.name+'直连HLS '+VER,episodes:episodes}],ref.site.name);
  if(cover)out.coverHeaders={'User-Agent':UA,'Referer':ref.site.base+'/'};
  return out;},
 async play(arg){
  const parts=parseEpId(String((arg&&(arg.episodeId||arg.id))||''));
  const site=siteByKey(parts[0]),id=String(parts[1]||'');
  const idx=Math.max(0,Number(parts[2])||0);
  if(!/^\d+$/.test(id))throw host.error('E_PARSE',NAME+' 播放信息无效，返回详情重新进入');
  const html=await getDetail(site,id);
  const vids=detailVideos(html);
  if(!vids.length)throw host.error('E_NETWORK',NAME+' 这篇暂无公开视频（可能是图文帖），换一篇试试');
  const streams=[];
  const order=[idx,0,1].filter(function(x,i,a){return x<vids.length&&a.indexOf(x)===i;});
  for(let i=0;i<order.length&&streams.length<2;i++){
   try{streams.push(await streamFromUrl(vids[order[i]],
    '线路'+(streams.length+1)+'·'+site.name+'直连HLS',site.base+'/archives/'+id+'/'));}catch(e){}}
  if(!streams.length)throw host.error('E_NETWORK',NAME+' 播放地址异常，换一篇试试');
  return{streams:streams};}
};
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
