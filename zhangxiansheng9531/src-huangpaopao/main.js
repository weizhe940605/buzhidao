// 黄泡泡短剧 v1.0.0（i短剧 idj1 版，天天更新）
// 黄泡泡短剧（hppduanju.com 公开站）：最新更新/热播榜/真人短剧/二次元漫剧/原创/AI漫剧、搜索、多集选集，列表实时拉取天天更新。免费集直接播放，金币/VIP 集需在站内解锁、插件不绕过。成人内容。详情线路名带 v1.0.0 才是新版；播放内核保持自动。
// 列表/详情实时拉取（缓存最多 10 分钟，失败回退上次成功结果）；播放时现解析地址。
// 只播公开内容，不绕登录/人机验证/年龄门/实名，不破解付费/VIP/DRM/签名/清单解密。播放内核保持「自动」；详情线路名带 v1.0.0 才是新版。
const NAME = '黄泡泡短剧';
const SLUG = 'huangpaopao';
const SITE = 'https://hppduanju.com';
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


async function httpJson(url,opts){opts=opts||{};
 const r=await httpText(url,{method:opts.method,timeout:opts.timeout||20000,body:opts.body,
  headers:opts.headers||{'User-Agent':UA,'Accept':'application/json','Referer':SITE+'/'}});
 if(r.status===429)throw host.error('E_NETWORK',NAME+' 站点限流（HTTP 429），稍后再试');
 let j=null;try{j=JSON.parse(r.body);}catch(e){}
 if(r.status<200||r.status>=300)
  throw host.error('E_NETWORK',NAME+' 请求失败（HTTP '+r.status+((j&&(j.message||j.msg||j.error))?'：'+clean(j.message||j.msg||j.error).slice(0,80):'')+'），稍后再试');
 if(!j)throw host.error('E_PARSE',NAME+' 返回数据异常，稍后再试');
 return j;}

const CATS=[{id:'latest',name:'最新更新',q:'sort=latest'},
 {id:'hot',name:'热播榜',q:'sort=hot'},
 {id:'qimao',name:'真人短剧',q:'category_id='+encodeURIComponent('七猫原创')},
 {id:'erciyuan',name:'二次元漫剧',q:'category_id='+encodeURIComponent('二次元')},
 {id:'yuanchuang',name:'原创',q:'category_id='+encodeURIComponent('原创')},
 {id:'aimanju',name:'AI漫剧',q:'category_id='+encodeURIComponent('AI漫剧')}];
function toItem(w){if(!w||!w.id||!w.title)return null;
 const total=Number(w.episode_count||w.published_count)||0;
 const free=Number(w.free_episodes)||0;
 const remarks=[total?('共'+total+'集'):'',free?('免费'+free+'集'):(w.access_badge||'')].filter(Boolean).join(' · ');
 return mkItem(w.id,w.title,w.cover_thumbnail_url||w.cover_url||'',remarks,
  (w.creator&&w.creator.name)||'',w.tags||[],w.synopsis||'');}
async function listCat(cat,page){
 return cached('list:'+cat.id+':'+page,async function(){
  const j=await httpJson(SITE+'/consumer/api/v1/dramas?page='+page+'&page_size=30&raw=1&'+cat.q);
  const items=(j.items||[]).map(toItem).filter(Boolean);
  if(!items.length)throw host.error('E_PARSE',NAME+'「'+cat.name+'」暂时没内容，稍后再试');
  return{items:items,page:page,hasMore:!!j.has_more,nextOffset:page+1};});}
export default{
 async home(){const r=await listCat(CATS[0],1);
  return{categories:CATS.map(function(c){return{id:c.id,name:c.name};}),items:r.items,hasMore:false};},
 async category(arg){const page=pageArg(arg);const cid=catArg(arg,CATS,'latest');
  const cat=CATS.filter(function(c){return c.id===cid;})[0]||CATS[0];
  return listCat(cat,page);},
 async search(arg){const page=pageArg(arg);const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  const j=await httpJson(SITE+'/consumer/api/v1/search?q='+encodeURIComponent(kw)+'&page='+page+'&page_size=30');
  const items=(j.items||[]).map(toItem).filter(Boolean);
  if(!items.length&&page===1)throw host.error('E_PARSE',NAME+' 没搜到「'+kw+'」，换个关键词试试');
  return{items:items,page:page,hasMore:!!j.has_more&&items.length>0,nextOffset:page+1};},
 async detail(arg){const id=String((arg&&arg.id)||'').trim();
  if(!/^[0-9a-f-]{20,}$/i.test(id))throw host.error('E_PARSE',NAME+' 详情参数无效');
  const d=await cached('detail:'+id,async function(){
   const info=await httpJson(SITE+'/consumer/api/v1/dramas/'+id);
   const epsJ=await httpJson(SITE+'/consumer/api/v1/dramas/'+id+'/episodes');
   return{info:info,eps:epsJ.items||[]};});
  const eps=d.eps.slice().sort(function(a,b){return (a.seq||0)-(b.seq||0);});
  const mkEp=function(e){const tag=e.access_mode==='free'?'免费':(e.access_mode==='vip'?'VIP':'金币'+(e.coin_price||''));
   return{id:epId([e.id]),name:'第'+(e.seq||'?')+'集·'+tag};};
  const freeEps=eps.filter(function(e){return e.access_mode==='free';});
  const lines=[];
  if(freeEps.length)lines.push({name:'免费集 '+VER,episodes:freeEps.map(mkEp)});
  lines.push({name:'全部集（付费集需站内解锁） '+VER,episodes:eps.map(mkEp)});
  const info=d.info;
  return detailOut(info.title||id,info.cover_url||'',
   (info.synopsis||'')+'\n免费集可直接播放；金币/VIP 集需在黄泡泡站内解锁，插件不绕过。线路名带 '+VER+' 才是新版；播放内核保持「自动」。',
   info.tags||[],lines,(info.creator&&info.creator.name)||'');},
 async play(arg){const parts=parseEpId(String((arg&&(arg.episodeId||arg.id))||''));
  const epUuid=parts[0];
  if(!/^[0-9a-f-]{20,}$/i.test(epUuid))throw host.error('E_PARSE',NAME+' 播放参数无效');
  let j;
  try{j=await httpJson(SITE+'/consumer/api/v1/episodes/'+epUuid+'/play',
   {method:'POST',body:'{}',timeout:25000,
    headers:{'User-Agent':UA,'Accept':'application/json','Content-Type':'application/json','Referer':SITE+'/'}});}
  catch(e){const msg=String((e&&e.message)||e);
   if(/40[123]|coin|vip|unlock|login|金币|解锁|登录/i.test(msg))
    throw host.error('E_PARSE',NAME+' 这一集是金币/VIP 集，需在站内解锁后观看（'+msg.slice(0,60)+'）');
   throw e;}
  let qs2=(j.qualities||[]).filter(function(q){return q&&q.playlist&&q.playlist.indexOf('#EXTM3U')===0;})
   .sort(function(a,b){return (b.quality||0)-(a.quality||0);});
  if(!qs2.length&&j.playlist&&j.playlist.indexOf('#EXTM3U')===0)
   qs2=[{quality:'',playlist:j.playlist}];
  if(!qs2.length)throw host.error('E_PARSE',NAME+' 这一集暂无公开播放地址，换一集试试');
  const streams=qs2.map(function(q,i){
   return{name:'线路'+(i+1)+'·'+(q.quality||'')+'p '+VER,url:SITE+'/',format:'hls',
    hlsManifest:q.playlist,headers:streamHeaders(SITE+'/')};});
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
