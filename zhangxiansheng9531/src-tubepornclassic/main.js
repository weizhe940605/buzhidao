// TubePornClassic · 复古影片（18+） v1.0.3（i短剧 idj1 版，成人源，实时拉取天天更新）
// 只播公开内容，不绕登录/付费/VIP/DRM；播放内核保持「自动」；详情线路名带 v1.0.3 才是新版。
const CFG = {"base": "https://tubepornclassic.com", "cats": [{"id": "latest", "name": "最新", "sort": "latest-updates"}, {"id": "popular", "name": "热门", "sort": "most-popular"}, {"id": "rated", "name": "高评分", "sort": "top-rated"}, {"id": "hd", "name": "HD", "section": "filter", "obj": "hd"}, {"id": "amateur", "name": "Amateur", "section": "amateur"}], "id": "com.idj.tubepornclassic", "name": "TubePornClassic · 复古影片（18+）"};

const VER = 'v1.0.3';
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

const CATS = CFG.cats;
function listUrl(sort,section,obj,page){
 return CFG.base+'/api/json/videos2/14400/str/'+sort+'/36/'+section+'.'+obj+'.'+page+'.all...json';}
function toItem(v){
 if(!v||!v.video_id)return null;
 return {id:String(v.video_id),title:clean(v.title)||String(v.video_id),
  cover:v.scr||v.thumb||'',coverHeaders:{'User-Agent':UA,'Referer':CFG.base+'/'},
  author:clean(v.display_name||v.username||''),desc:clean(v.description||'').slice(0,200),
  tags:clean(v.categories||'').split(',').map(clean).filter(Boolean).slice(0,5),
  remarks:[v.duration?('时长 '+v.duration):'','1集',v.file_dimensions||''].filter(Boolean).join(' · ')};}
async function listPage(url,key){
 const data=await cached(key,async function(){const j=await reqJson(url);
  const seen={},items=[];
  (j.videos||[]).forEach(function(v){const it=toItem(v);if(it&&!seen[it.id]){seen[it.id]=1;items.push(it);}});
  return {items:items,hasMore:Number(j.pages||0)>0?undefined:items.length>=30,pages:Number(j.pages||0)};});
 return data;}
async function catPage(cat,page){
 const url=cat.section?listUrl('latest-updates',cat.obj?'filter':'categories',cat.obj||cat.section,page):listUrl(cat.sort||'latest-updates','','',page);
 const d=await listPage(url,'cat:'+cat.id+':'+page);
 return {items:d.items,page:page,hasMore:d.pages?page<d.pages:d.items.length>=30,nextOffset:page+1};}
function b64decode(s){
 const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
 let out='',buf=0,bits=0;
 for(let i=0;i<s.length;i++){const c=s.charAt(i);if(c==='=')break;
  const v=chars.indexOf(c);if(v<0)continue;buf=(buf<<6)|v;bits+=6;
  if(bits>=8){bits-=8;out+=String.fromCharCode((buf>>bits)&255);}}
 return out;}
function decodeVideoUrl(s){
 const mp={'\u0410':'A','\u0412':'B','\u0415':'E','\u041c':'M','\u0421':'C','\u0422':'T','\u041d':'H','\u041a':'K','\u041e':'O','\u0420':'P','\u0425':'X','\u0430':'a','\u0435':'e','\u043e':'o','\u0440':'p','\u0441':'c','\u0445':'x','\u0443':'y'};
 let t='';for(let i=0;i<s.length;i++)t+=mp[s.charAt(i)]||s.charAt(i);
 const parts=t.split(',');
 let path=b64decode(parts[0].replace(/~$/,''));
 let q=parts[1]?b64decode(parts[1].replace(/~$/,'')):'';
 if(/^https?:\/\//i.test(path))return path+(q?((path.indexOf('?')>=0?'&':'?')+q):'');
 if(path.charAt(0)!=='/')path='/'+path;
 return CFG.base+path+(q?('?'+q):'');}
async function fetchVideo(id){
 return cached('detail:'+id,async function(){
  const n=Number(id);const bucket=(1000000*Math.floor(n/1000000))+'/'+(1000*Math.floor(n/1000));
  const j=await reqJson(CFG.base+'/api/json/video/14400/'+bucket+'/'+id+'.json');
  if(!j.video)throw host.error('E_PARSE',CFG.name+' 内容不存在或已下架');
  return j.video;});}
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
 async home(){const d=await catPage(CATS[0],1);
  return {categories:CATS.map(function(c){return{id:c.id,name:c.name};}),items:d.items,hasMore:false};},
 async category(arg){const page=Math.max(1,Number(arg&&arg.page)||1);
  let cid=String((arg&&arg.id)||CATS[0].id);
  const f=(arg&&Array.isArray(arg.filters))?arg.filters.map(String):[];
  const hit=f.filter(function(x){return CATS.some(function(c){return c.id===x;});})[0];
  if(hit)cid=hit;
  const cat=CATS.filter(function(c){return c.id===cid;})[0]||CATS[0];
  return catPage(cat,page);},
 async search(arg){const page=Math.max(1,Number(arg&&arg.page)||1);
  const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  const url=CFG.base+'/api/videos2.php?params=14400/str/relevance/36/search..'+page+'.all..&s='+encodeURIComponent(kw);
  let d=await listPage(url,'search:'+kw+':'+page);
  if(!d.items.length){try{d=await listPage(CFG.base+'/api/json/videos2/14400/str/latest-updates/36/search.'+encodeURIComponent(kw)+'.'+page+'.all...json','search2:'+kw+':'+page);}catch(e){}}
  if(!d.items.length&&page===1)throw host.error('E_PARSE',CFG.name+' 没搜到「'+kw+'」，换个关键词试试');
  return {items:d.items,page:page,hasMore:d.pages?page<d.pages:d.items.length>=30,nextOffset:page+1};},
 async detail(arg){const id=String((arg&&arg.id)||'').trim();
  if(!id)throw host.error('E_PARSE',CFG.name+' 详情参数无效');
  const v=await fetchVideo(id);
  const cats=Object.keys(v.categories||{}).map(function(k){return v.categories[k].title;});
  const desc=[v.duration?('时长 '+v.duration):'',clean(v.description||''),
   '线路名带 '+VER+' 才是新版；播放内核保持「自动」'].filter(Boolean).join('\n\n');
  const r=detailResult(clean(v.title),v.thumb||v.thumbsrc||'',desc,cats.slice(0,6),1);
  r.author=clean((v.user&&v.user.username)||'');
  return r;},
 async play(arg){
  const id=String((arg&&(arg.detailId||arg.id))||'').trim();
  const epId=String((arg&&arg.episodeId)||'0');
  const vid=/^\d+$/.test(id)?id:epId;
  if(!/^\d+$/.test(vid))throw host.error('E_PARSE',CFG.name+' 播放信息无效，返回详情重新进入');
  const j=await reqJson(CFG.base+'/api/videofile.php?video_id='+vid+'&lifetime=864000');
  const arr=Array.isArray(j)?j:[];
  if(!arr.length||!arr[0].video_url)throw host.error('E_NETWORK',CFG.name+' 暂无可播放地址，换一部试试');
  const streams=[];
  for(let i=0;i<Math.min(arr.length,3);i++){
   try{streams.push(await toStream('直连'+(arr[i].format||'')+' '+VER,decodeVideoUrl(arr[i].video_url),CFG.base+'/'));}catch(e){}
  }
  if(!streams.length)throw host.error('E_NETWORK',CFG.name+' 播放地址解析失败，稍后再试');
  return {streams:streams};}
};
