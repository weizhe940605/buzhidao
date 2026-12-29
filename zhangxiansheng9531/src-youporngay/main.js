// YouPorn 男同版（18+） v1.0.1（i短剧 idj1 版，成人源，实时拉取天天更新）
// 只播公开内容，不绕登录/付费/VIP/DRM；播放内核保持「自动」；详情线路名带 v1.0.1 才是新版。
const CFG = {"base": "https://www.youporn.com", "linkRe": "^/watch/\\d+/", "cats": [{"id": "gay", "name": "男同精选", "path": "/gay/?page={page}"}, {"id": "new", "name": "最新", "path": "/gay/?page={page}&o=mr"}, {"id": "twink", "name": "小鲜肉", "path": "/gay/category/twink/?page={page}"}, {"id": "amateur", "name": "素人", "path": "/gay/category/amateur/?page={page}"}, {"id": "asian", "name": "亚洲", "path": "/gay/category/asian/?page={page}"}, {"id": "bareback", "name": "无套", "path": "/gay/category/bareback/?page={page}"}, {"id": "bear", "name": "熊", "path": "/gay/category/bear/?page={page}"}, {"id": "top", "name": "高分", "path": "/gay/top_rated/?page={page}"}], "forceHls": true, "search": "/gay/search/?query={kw}&page={page}", "id": "com.idj.youporngay", "name": "YouPorn 男同版（18+）"};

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

const CATS = CFG.cats;
const LINK_RE = new RegExp(CFG.linkRe,'i');
function slugTitle(path){
 let s=path.replace(/\/+$/,'').split('/').pop()||'';
 s=s.replace(/\.(html?|php)$/i,'').replace(/[-_]+/g,' ');
 try{s=decodeURIComponent(s);}catch(e){}
 return clean(s)||path;}
function parseList(html,pageUrl){
 const items=[],seen={};
 const re=/<a\b([^>]*)>([\s\S]*?)<\/a>/gi;let m;
 while((m=re.exec(html))!==null){
  const attrs=m[1],inner=m[2];
  const hm=attrs.match(/href\s*=\s*["']([^"']+)["']/i);if(!hm)continue;
  const href=clean(hm[1]);if(!href||href.charAt(0)==='#')continue;
  const full=abs(href,pageUrl);
  let path=full.replace(/^https?:\/\/[^/]+/i,'');
  if(CFG.hostOnly&&full.indexOf(CFG.base)!==0)continue;
  if(!LINK_RE.test(path))continue;
  const id=path;
  if(seen[id])continue;
  const tm=attrs.match(/title\s*=\s*["']([^"']+)["']/i);
  const img=inner.match(/<img\b([^>]*)>/i);
  let cover='',alt='';
  if(img){const sm=img[1].match(/(?:data-src|data-original|src)\s*=\s*["']([^"']+)["']/i);
   if(sm)cover=abs(clean(sm[1]),pageUrl);
   const am=img[1].match(/alt\s*=\s*["']([^"']*)["']/i);if(am)alt=clean(am[1]);}
  let title=clean(tm?tm[1]:'')||alt||clean(inner.replace(/<[^>]+>/g,' '));
  title=title.replace(/\s*\d{1,2}:\d{2}(:\d{2})?\s*$/,'').trim();
  if(!title||title.length<2)title=slugTitle(path);
  if(/^(home|login|register|sign up|next|prev|首页|登录|注册)$/i.test(title))continue;
  const dur=(clean(inner).match(/\b\d{1,2}:\d{2}(:\d{2})?\b/)||[])[0]||'';
  seen[id]=1;
  items.push({id:id,title:title.slice(0,120),cover:cover,
   coverHeaders:cover?{'User-Agent':UA,'Referer':CFG.base+'/'}:undefined,
   author:'',desc:'',tags:[],remarks:[dur?('时长 '+dur):'',CFG.multi?'多集':'1集'].filter(Boolean).join(' · ')});
  if(items.length>=48)break;
 }
 return items;}
async function listPage(url,key){
 return cached(key,async function(){const html=await reqText(url);
  return {items:parseList(html,url)};});}
function catUrl(cat,page){
 let u=cat.path;
 if(u.indexOf('{page}')>=0)u=u.replace('{page}',String(page));
 else if(page>1)u+=(u.indexOf('?')>=0?'&':'?')+(CFG.pageParam||'page')+'='+page;
 return CFG.base+u;}
async function catPage(cat,page){
 const d=await listPage(catUrl(cat,page),'cat:'+cat.id+':'+page);
 return {items:d.items,page:page,hasMore:d.items.length>=20,nextOffset:page+1};}
function og(html,prop){
 const re=new RegExp('<meta[^>]+(?:property|name)\\s*=\\s*["\']'+prop+'["\'][^>]+content\\s*=\\s*["\']([^"\']+)["\']','i');
 const m=html.match(re);if(m)return clean(m[1]);
 const re2=new RegExp('<meta[^>]+content\\s*=\\s*["\']([^"\']+)["\'][^>]+(?:property|name)\\s*=\\s*["\']'+prop+'["\']','i');
 const m2=html.match(re2);return m2?clean(m2[1]):'';}
function extractStreams(html,pageUrl){
 const t=html.replace(/\\\//g,'/').replace(/&amp;/g,'&');
 let urls=[];
 if(CFG.streamMode==='vodplay'){
  const mm=pageUrl.match(/voddetail\/(\d+)\.html/);
  const pm=t.match(/\/vodplay\/[0-9\-]+\.html/);
  if(pm)return ['page:'+CFG.base+pm[0]];
  return mm?['page:'+CFG.base+'/vodplay/'+mm[1]+'-1-1.html']:[];
 }
 if(CFG.streamMode==='avgle'){
  const m=t.match(/playEndpoint\s*=\s*"([^"]+)"/);
  return m?['endpoint:'+abs(m[1],pageUrl)]:[];
 }
 const md=t.match(/"format":"hls","videoUrl":"([^"]+)"/);
 if(md)return [md[1]];
 const re=/https?:\/\/[^\s"'<>\\]+\.(?:m3u8|mp4)\/?(?:\?[^\s"'<>\\]*)?/gi;let m;
 while((m=re.exec(t))!==null)urls.push(m[0]);
 const seen={},out=[];
 urls.forEach(function(u){
  if(seen[u])return;seen[u]=1;
  if(/trailer|preview|thumb|sprite|_tr\.mp4|_fb\.mp4|\/ads?\//i.test(u))return;
  if(CFG.streamHost&&u.indexOf(CFG.streamHost)<0&&!/\.m3u8/i.test(u))return;
  out.push(u);});
 const q=function(u){const mm=u.match(/(\d{3,4})p/i);return mm?Number(mm[1]):0;};
 if(!CFG.multi)out.sort(function(a,b){return CFG.forceHls?(q(a)-q(b)):(q(b)-q(a));});
 return out.slice(0,CFG.multi?30:6);}
async function fetchDetail(id){
 return cached('detail:'+id,async function(){
  const url=CFG.base+id;const html=await reqText(url);
  const title=og(html,'og:title')||clean((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)||[])[1]||'')||slugTitle(id);
  const cover=abs(og(html,'og:image'),url);
  const desc=og(html,'og:description');
  const streams=extractStreams(html,url);
  return {title:title,cover:cover,desc:desc,streams:streams,url:url};});}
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
  let u=CFG.search.replace('{kw}',encodeURIComponent(kw)).replace('{page}',String(page));
  let d=await listPage(CFG.base+u,'search:'+kw+':'+page);
  if(CFG.searchFilter){const low=kw.toLowerCase();
   d={items:d.items.filter(function(it){return it.title.toLowerCase().indexOf(low)>=0;})};}

  if(!d.items.length&&page===1)throw host.error('E_PARSE',CFG.name+' 没搜到「'+kw+'」，换个关键词试试');
  return {items:d.items,page:page,hasMore:d.items.length>=20,nextOffset:page+1};},
 async detail(arg){const id=String((arg&&arg.id)||'').trim();
  if(!id)throw host.error('E_PARSE',CFG.name+' 详情参数无效');
  const d=await fetchDetail(id);
  if(!d.streams.length)throw host.error('E_PARSE',CFG.name+' 该内容暂无公开可播放地址，换一部试试');
  const n=CFG.multi?d.streams.length:1;
  const desc=[d.desc,'线路名带 '+VER+' 才是新版；播放内核保持「自动」'].filter(Boolean).join('\n\n');
  const out=detailResult(d.title,d.cover,desc,[],n);
  out.lines[0].episodes=out.lines[0].episodes.map(function(e,i){return{id:encodeURIComponent(id)+'|'+i,name:e.name};});
  return out;},
 async play(arg){
  let id=String((arg&&(arg.detailId||arg.id))||'').trim();
  let ep=Number((arg&&arg.episodeId)||0)||0;
  const rawEp=String((arg&&arg.episodeId)||'');
  if(rawEp.indexOf('|')>=0){const pp=rawEp.split('|');try{id=decodeURIComponent(pp[0]);}catch(e){id=pp[0];}ep=Number(pp[1])||0;}
  if(!id)throw host.error('E_PARSE',CFG.name+' 播放信息无效，返回详情重新进入');
  const d=await fetchDetail(id);
  let urls=d.streams;
  if(CFG.streamMode==='avgle'){
   if(!urls.length)throw host.error('E_NETWORK',CFG.name+' 暂无可播放地址');
   const j=await reqJson(urls[0].replace(/^endpoint:/,''),{referer:d.url});
   if(!j.url)throw host.error('E_NETWORK',CFG.name+' 暂无可播放地址，换一部试试');
   urls=[j.url];
  }
  if(urls.length&&urls[0].indexOf('page:')===0){
   const phtml=await reqText(urls[0].slice(5),{referer:d.url});
   const pt=phtml.replace(/\\\//g,'/').replace(/&amp;/g,'&');
   const found=[];const re2=/https?:\/\/[^\s"'<>\\]+\.(?:m3u8|mp4)\/?(?:\?[^\s"'<>\\]*)?/gi;let mm2;
   while((mm2=re2.exec(pt))!==null)found.push(mm2[0]);
   urls=found;
  }
  if(CFG.multi)urls=urls.slice(ep).concat(urls.slice(0,ep));
  const streams=[];
  for(let i=0;i<Math.min(urls.length,3);i++){
   try{streams.push(await toStream('直连'+(i+1)+' '+VER,urls[i],d.url));}catch(e){}
  }
  if(!streams.length)throw host.error('E_NETWORK',CFG.name+' 播放地址解析失败，稍后再试');
  return {streams:streams};}
};
