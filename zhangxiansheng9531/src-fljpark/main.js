// 福利姬Park X视频 v1.0.1（i短剧 idj1 版，成人源，实时拉取天天更新）
// 只播公开内容，不绕登录/付费/VIP/DRM；播放内核保持「自动」；详情线路名带 v1.0.1 才是新版。
const CFG = {"base": "https://flj-park.com", "noStreamReferer": true, "id": "com.idj.fljpark", "name": "福利姬Park X视频"};

const VER = 'v1.0.1';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const TTL = 10 * 60 * 1000;
function clean(s){return String(s===undefined||s===null?'':s).replace(/<[^>]+>/g,' ')
 .replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#0?39;/g,"'")
 .replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&#(\d+);/g,function(_,n){return String.fromCharCode(Number(n));})
 .replace(/\s+/g,' ').trim();}
function cacheKey(s){let h=5381;const str=CFG.id+String(s);for(let i=0;i<str.length;i++)h=((h<<5)+h+str.charCodeAt(i))>>>0;return 'c1_'+h.toString(36)+'_'+str.length;}
function cacheRead(k){try{const c=host.storage.get(cacheKey(k));if(!c)return null;const o=typeof c==='string'?JSON.parse(c):c;return o&&o.data!==undefined?o:null;}catch(e){return null;}}
function cacheWrite(k,data){try{host.storage.set(cacheKey(k),JSON.stringify({t:Date.now(),data:data}));}catch(e){}}
async function cached(k,loader){const hit=cacheRead(k);if(hit&&Date.now()-hit.t<TTL)return hit.data;
 try{const d=await loader();cacheWrite(k,d);return d;}catch(e){if(hit)return hit.data;throw e;}}
async function reqText(url,opts){opts=opts||{};
 const r=await __reqFallback({url:url,method:opts.method||'GET',timeout:opts.timeout||10000,
  headers:Object.assign({'User-Agent':UA,'Accept':opts.accept||'text/html,application/json,*/*','Referer':opts.referer||(CFG.base+'/')},opts.headers||{}),
  cookies:opts.cookies,body:opts.body});
 const status=Number(r&&r.status)||0;
 const body=(r&&(r.body!==undefined?r.body:(r.text!==undefined?r.text:r.data)))||'';
 if(status<200||status>=300)throw host.error('E_NETWORK',CFG.name+' 请求失败 HTTP '+status+'，稍后再试');
 return typeof body==='string'?body:JSON.stringify(body);}
async function reqJson(url,opts){const t=await reqText(url,Object.assign({},opts||{},{accept:'application/json,*/*'}));
 try{return JSON.parse(t);}catch(e){throw host.error('E_PARSE',CFG.name+' 接口返回异常，稍后再试');}}
function abs(u,base){u=clean(u);if(!u)return '';if(/^https?:\/\//i.test(u))return u;
 const m=String(base||CFG.base).match(/^(https?:\/\/[^/]+)(\/[^?#]*)?/i);if(!m)return u;
 if(u.indexOf('//')===0)return m[1].split(':')[0]+':'+u;
 if(u.charAt(0)==='/')return m[1]+u;
 const dir=(m[2]||'/').replace(/[^/]*$/,'');const parts=(dir+u).split('/');const out=[];
 parts.forEach(function(seg){if(seg==='..')out.pop();else if(seg!=='.')out.push(seg);});
 return m[1]+out.join('/');}
function streamHeaders(ref){if(CFG.noStreamReferer)return {'User-Agent':UA,'Accept':'*/*'};return {'User-Agent':UA,'Referer':ref||(CFG.base+'/'),'Accept':'*/*'};}
async function inlinePlaylist(url,ref){
 const text=await reqText(url,{referer:ref,accept:'*/*'});
 if(text.indexOf('#EXTM3U')!==0)throw new Error('清单拉取失败');
 let segs=0;const out=text.replace(/\r/g,'').split('\n').map(function(line){const t=line.trim();
  if(!t)return line;
  if(t.charAt(0)==='#')return line.replace(/URI="([^"]+)"/g,function(_,u){return 'URI="'+abs(u,url)+'"';});
  segs++;return abs(t,url);});
 if(!segs)throw new Error('清单无分片');return out.join('\n');}
async function toStream(name,url,ref){
 url=String(url||'').trim();
 if(/^https:\/\//i.test(url)){
  const pm=url.match(/^https:\/\/[^/:]+:(\d+)(\/|$)/i);
  if(pm&&pm[1]!=='443')throw new Error('播放地址带非标准端口');
  const format=(CFG.forceHls||/\.m3u8(\?|#|$)/i.test(url))?'hls':(/\.flv(\?|#|$)/i.test(url)?'video/x-flv':'mp4');
  return {name:name,url:url,format:format,headers:streamHeaders(ref)};}
 if(/^http:\/\//i.test(url)&&/\.m3u8(\?|#|$)/i.test(url)){
  return {name:name,url:CFG.base+'/',format:'hls',hlsManifest:await inlinePlaylist(url,ref),headers:streamHeaders(ref)};}
 if(/^http:\/\//i.test(url)){
  return {name:name,url:CFG.base+'/',format:'hls',
   hlsManifest:'#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:3600\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:3600.0,\n'+url+'\n',
   headers:streamHeaders(ref)};}
 throw new Error('播放地址格式异常');}
function detailResult(title,cover,desc,tags,epCount){
 const n=Math.max(1,epCount||1);
 return {title:title||CFG.name,cover:cover||'',
  coverHeaders:cover?{'User-Agent':UA,'Referer':CFG.base+'/'}:undefined,
  description:(desc||'').slice(0,800),desc:desc||'',tags:tags||[],
  totalEps:n,episodeLabel:n>1?('共'+n+'集'):'长视频',
  lines:[{name:'线路1·直连 '+VER,episodes:Array.from({length:n},function(_,i){
   return {id:String(i),name:n>1?('第'+(i+1)+'集'):'正片'};})}]};}

const CATS=[{id:'hot',name:'热门',sort:'hot'},{id:'new',name:'最新',sort:'new'}];
function feedUrl(sort,page,kw){
 return CFG.base+'/api/feed?tab=home&sort='+sort+'&type=video&area=&city=&lang=&code=&q='+
  encodeURIComponent(kw||'')+'&offset='+((page-1)*24);}
function toItem(it){
 if(!it)return null;
 const vids=(it.media||[]).filter(function(m){return m.src;});
 if(!vids.length)return null;
 const cover=(it.media[0]&&it.media[0].image)||'';
 return {id:String(it.id),title:clean(it.body||it.name)||String(it.id),cover:cover,
  coverHeaders:{'User-Agent':UA,'Referer':CFG.base+'/'},author:clean(it.name||''),
  desc:clean(it.body||'').slice(0,200),tags:[it.city||''].filter(Boolean),
  remarks:[vids.length>1?('共'+vids.length+'集'):'1集'].join(' · '),
  _vids:vids.map(function(m){return m.src;})};}
async function listPage(url,key,page){
 const d=await cached(key,async function(){const j=await reqJson(url);
  const seen={},items=[];(j.items||[]).forEach(function(x){const it=toItem(x);
   if(it&&!seen[it.id]){seen[it.id]=1;items.push(it);}});
  return {items:items,total:Number(j.total||0)};});
 const items=d.items.map(function(it){const c=Object.assign({},it);delete c._vids;return c;});
 return {items:items,page:page,hasMore:d.items.length>=10,nextOffset:page+1,_raw:d.items};}
async function findItem(id){
 const hit=cacheRead('item:'+id);
 if(hit&&Date.now()-hit.t<TTL)return hit.data;
 for(let p=1;p<=3;p++){
  const d=await listPage(feedUrl('hot',p,''),'cat:hot:'+p,p);
  const found=d._raw.filter(function(x){return x.id===id;})[0];
  if(found){cacheWrite('item:'+id,found);return found;}
  const d2=await listPage(feedUrl('new',p,''),'cat:new:'+p,p);
  const f2=d2._raw.filter(function(x){return x.id===id;})[0];
  if(f2){cacheWrite('item:'+id,f2);return f2;}
 }
 return null;}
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
 async home(){const d=await listPage(feedUrl('hot',1,''),'cat:hot:1',1);
  d._raw.forEach(function(it){cacheWrite('item:'+it.id,it);});
  return {categories:CATS.map(function(c){return{id:c.id,name:c.name};}),items:d.items,hasMore:false};},
 async category(arg){const page=Math.max(1,Number(arg&&arg.page)||1);
  const cat=CATS.filter(function(c){return c.id===String((arg&&arg.id)||'hot');})[0]||CATS[0];
  const d=await listPage(feedUrl(cat.sort,page,''),'cat:'+cat.id+':'+page,page);
  d._raw.forEach(function(it){cacheWrite('item:'+it.id,it);});
  delete d._raw;return d;},
 async search(arg){const page=Math.max(1,Number(arg&&arg.page)||1);
  const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  const d=await listPage(feedUrl('new',page,kw),'search:'+kw+':'+page,page);
  d._raw.forEach(function(it){cacheWrite('item:'+it.id,it);});
  if(!d.items.length&&page===1)throw host.error('E_PARSE',CFG.name+' 没搜到「'+kw+'」，换个关键词试试');
  delete d._raw;return d;},
 async detail(arg){const id=String((arg&&arg.id)||'').trim();
  if(!id)throw host.error('E_PARSE',CFG.name+' 详情参数无效');
  const it=await findItem(id);
  if(!it)throw host.error('E_PARSE',CFG.name+' 内容已不在榜单中，返回列表重新进入');
  const desc=[clean(it.desc||''),'线路名带 '+VER+' 才是新版；播放内核保持「自动」'].filter(Boolean).join('\n\n');
  const r=detailResult(it.title,it.cover,desc,it.tags||[],(it._vids||[]).length||1);
  r.author=it.author||'';return r;},
 async play(arg){const id=String((arg&&(arg.detailId||arg.id))||'').trim();
  const ep=Number((arg&&arg.episodeId)||0)||0;
  const it=await findItem(id);
  if(!it||!it._vids||!it._vids[ep])throw host.error('E_NETWORK',CFG.name+' 暂无可播放地址，返回列表重新进入');
  return {streams:[await toStream('直连 '+VER,it._vids[ep],CFG.base+'/')]};}
};
