// 乐视资源 v1.0.0（i短剧 idj1 版，天天更新，成人源）
// 数据源：MacCMS v10 公开采集接口多线路（主线 suoniapi.com，备用 api.apibdzy.com / bfzyapi.com / leshizyapi.com），免登录实时拉取（缓存≤10分钟）。
// 搜索走 api.apibdzy.com（主线不支持搜索）。只播公开内容，不破解付费/VIP/DRM/登录。
// 播放内核保持「自动」。详情线路名带 v1.0.0 才是新版。
const NAME='乐视资源';
const VER='v1.0.0';
const BASES=['https://suoniapi.com','https://api.apibdzy.com','https://bfzyapi.com','https://leshizyapi.com'];
const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const TTL=10*60*1000;
const CATS=[{id:'all',name:'最新'},{id:'13',name:'国产剧'},{id:'15',name:'韩剧'},
 {id:'6',name:'动作片'},{id:'11',name:'剧情片'},{id:'29',name:'国产动漫'},
 {id:'30',name:'日韩动漫'},{id:'25',name:'大陆综艺'},{id:'65',name:'反转爽剧'},
 {id:'76',name:'漫剧'},{id:'55',name:'伦理'},{id:'56',name:'港台三级'},{id:'59',name:'日本伦理'}];
function clean(s){return String(s==null?'':s).replace(/<[^>]+>/g,' ')
 .replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"')
 .replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>')
 .replace(/\s+/g,' ').trim();}
function cacheKey(s){let h=5381;const str=String(s);
 for(let i=0;i<str.length;i++)h=((h<<5)+h+str.charCodeAt(i))>>>0;
 return 'leshizy_c1_'+h.toString(36)+'_'+str.length;}
async function cached(k,loader){let hit=null;
 try{const c=host.storage.get(cacheKey(k));if(c){const o=typeof c==='string'?JSON.parse(c):c;
  if(o&&o.data!==undefined)hit=o;}}catch(e){}
 if(hit&&Date.now()-hit.t<TTL)return hit.data;
 try{const d=await loader();
  try{host.storage.set(cacheKey(k),JSON.stringify({t:Date.now(),data:d}));}catch(e){}
  return d;}
 catch(e){if(hit)return hit.data;throw e;}}
async function httpText(url){const req={url:url,method:'GET',timeout:15000,
  headers:{'User-Agent':UA,'Accept':'application/json,*/*'}};
 const r=await __reqFallback(req);
 const b=(r&&(r.body!==undefined?r.body:(r.text!==undefined?r.text:r.data)))||'';
 return {status:Number(r&&r.status)||0,body:typeof b==='string'?b:JSON.stringify(b)};}
function parseJson(text){text=String(text||'').trim();
 try{return JSON.parse(text);}catch(e){}
 const i=text.indexOf('{');const j=text.lastIndexOf('}');
 if(i>=0&&j>i)return JSON.parse(text.slice(i,j+1));throw e;}
async function apiOn(baseIdx,params){const qs=Object.keys(params)
 .filter(function(k){return params[k]!==undefined&&params[k]!=='';})
 .map(function(k){return encodeURIComponent(k)+'='+encodeURIComponent(params[k]);}).join('&');
 const r=await httpText(BASES[baseIdx]+'/api.php/provide/vod/?'+qs);
 if(r.status===429)throw new Error(BASES[baseIdx]+' 限流 HTTP 429');
 if(r.status<200||r.status>=300)throw new Error(BASES[baseIdx]+' HTTP '+r.status);
 const j=parseJson(r.body);
 if(!j||!Array.isArray(j.list))throw new Error(BASES[baseIdx]+' 返回异常');
 return j;}
async function apiAny(params,order){const fails=[];
 for(let i=0;i<order.length;i++){
  try{const j=await apiOn(order[i],params);return {baseIdx:order[i],json:j};}
  catch(e){fails.push(String((e&&e.message)||e).slice(0,60));}}
 throw host.error('E_NETWORK',NAME+' 接口暂时都打不开（'+fails.join('；')+'），稍后再试');}
function badPort(url){const m=String(url).match(/^https?:\/\/[^/:]+:(\d+)(\/|$)/i);
 return m&&m[1]!=='443'&&m[1]!=='80';}
function toItem(baseIdx,v){if(!v||!v.vod_id)return null;
 let cover=String(v.vod_pic||'');if(badPort(cover))cover='';
 const remarks=[];if(v.vod_remarks)remarks.push(clean(v.vod_remarks));
 if(v.type_name)remarks.push(clean(v.type_name));
 if(v.vod_year)remarks.push(String(v.vod_year));
 return {id:baseIdx+'|'+v.vod_id,title:clean(v.vod_name)||String(v.vod_id),
  cover:cover,coverHeaders:cover?{'User-Agent':UA,'Referer':BASES[baseIdx]+'/'}:undefined,
  author:clean(v.vod_actor||'').slice(0,60),
  desc:clean(v.vod_blurb||v.vod_content||'').slice(0,200),
  tags:v.type_name?[clean(v.type_name)]:[],
  remarks:remarks.join(' · ').slice(0,56)};}
function toItems(baseIdx,list){const seen={},out=[];
 (Array.isArray(list)?list:[]).forEach(function(v){
  const it=toItem(baseIdx,v);if(!it||seen[it.id])return;
  seen[it.id]=1;out.push(it);});return out;}
async function listPage(params,page,order){
 const data=await cached('list:'+JSON.stringify(params)+':'+page,async function(){
  const r=await apiAny(Object.assign({ac:'list',pg:page},params),order||[0,1,2,3]);
  return {items:toItems(r.baseIdx,r.json.list),
   pagecount:Number(r.json.pagecount)||0};});
 return {items:data.items,page:page,
  hasMore:data.pagecount?page<data.pagecount:data.items.length>=10,
  nextOffset:page+1};}
async function fetchDetail(baseIdx,id){
 return cached('detail:'+baseIdx+'|'+id,async function(){
  const order=[baseIdx].concat([0,1,2,3].filter(function(i){return i!==baseIdx;}));
  const fails=[];
  for(let i=0;i<order.length;i++){
   try{const j=await apiOn(order[i],{ac:'detail',ids:id});
    const v=(j.list||[])[0];
    if(v&&v.vod_play_url)return {baseIdx:order[i],vod:v};
    fails.push(BASES[order[i]]+' 无此内容');}
   catch(e){fails.push(String((e&&e.message)||e).slice(0,60));}}
  throw host.error('E_PARSE',NAME+' 内容不存在或已下架（'+fails.join('；')+'），换一部试试');});}
function parseLines(v){const froms=String(v.vod_play_from||'').split('$$$');
 const urls=String(v.vod_play_url||'').split('$$$');const lines=[];
 urls.forEach(function(u,li){const eps=[];
  String(u||'').split('#').forEach(function(part){
   if(!part)return;const idx=part.indexOf('$');
   let name='',url=part;
   if(idx>=0){name=part.slice(0,idx);url=part.slice(idx+1);}
   url=url.trim();if(!/^https?:\/\//i.test(url)||badPort(url))return;
   eps.push({name:clean(name)||('第'+(eps.length+1)+'集'),url:url});});
  if(eps.length)lines.push({name:clean(froms[li]||('线路'+(li+1))),eps:eps});});
 lines.sort(function(a,b){return b.eps.length-a.eps.length;});return lines;}
function absolutize(uri,base){uri=String(uri||'').trim().replace(/\\\//g,'/');
 if(/^https?:\/\//i.test(uri))return uri;
 const m=String(base).match(/^(https?:\/\/[^\/]+)(\/[^?#]*)?/i);if(!m)return uri;
 if(uri.indexOf('//')===0)return m[1].split(':')[0]+':'+uri;
 if(uri.charAt(0)==='/')return m[1]+uri;
 const dir=(m[2]||'/').replace(/[^\/]*$/,'');const out=[];
 (dir+uri).split('/').forEach(function(s){if(s==='..')out.pop();else if(s!=='.')out.push(s);});
 return m[1]+out.join('/');}
async function streamFromUrl(url,label,baseIdx){url=String(url||'').trim();
 const name=label+' '+VER;const ref=BASES[baseIdx||0]+'/';
 if(/^https:\/\//i.test(url)){const format=/\.m3u8(\?|#|$)/i.test(url)?'hls':
   (/\.flv(\?|#|$)/i.test(url)?'video/x-flv':'mp4');
  return {name:name,url:url,format:format,
   headers:{'User-Agent':UA,'Referer':ref,'Accept':'*/*'}};}
 if(/^http:\/\//i.test(url)&&/\.m3u8(\?|#|$)/i.test(url)){
  const r=await httpText(url);
  if(r.status<200||r.status>=300||r.body.indexOf('#EXTM3U')!==0)
   throw new Error('清单拉取失败 HTTP '+r.status);
  let segs=0;const out=r.body.replace(/\r/g,'').split('\n').map(function(line){
   const t=line.trim();if(!t)return line;
   if(t.charAt(0)==='#')return line.replace(/URI="([^"]+)"/g,function(_,u){
    return 'URI="'+absolutize(u,url)+'"';});
   segs++;return absolutize(t,url);});
  if(!segs)throw new Error('清单无分片');
  return {name:name,url:ref,format:'hls',hlsManifest:out.join('\n'),
   headers:{'User-Agent':UA,'Referer':ref,'Accept':'*/*'}};}
 if(/^http:\/\//i.test(url))return {name:name,url:ref,format:'hls',
  hlsManifest:'#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:3600\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:3600.0,\n'+url+'\n',
  headers:{'User-Agent':UA,'Referer':ref,'Accept':'*/*'}};
 throw new Error('播放地址格式异常');}
function pageArg(a){return Math.max(1,Number(a&&a.page)||1);}
function catArg(a){let cid=String((a&&a.id)||'all');
 const f=(a&&Array.isArray(a.filters))?a.filters.map(String):[];
 if(cid==='__filter'||f.length){const hit=f.filter(function(x){
  return CATS.some(function(c){return c.id===x;});})[0];
  if(hit)cid=hit;else if(cid==='__filter')cid='all';}return cid;}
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
 async home(){const r=await listPage({},1);
  return {categories:CATS,items:r.items,hasMore:false};},
 async category(arg){const page=pageArg(arg);const cid=catArg(arg);
  const r=await listPage(cid==='all'?{}:{t:cid},page);
  if(!r.items.length&&page===1)throw host.error('E_PARSE',NAME+' 该分类暂无内容，换个分类试试');
  return r;},
 async search(arg){const page=pageArg(arg);
  const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return {items:[],page:page,hasMore:false};
  const r=await listPage({wd:kw},page,[1,2,3]);
  if(!r.items.length&&page===1)throw host.error('E_PARSE',NAME+' 没搜到「'+kw+'」，换个关键词试试');
  return r;},
 async detail(arg){const raw=String((arg&&(arg.id))||'').trim();
  const p=raw.split('|');
  if(p.length<2)throw host.error('E_PARSE',NAME+' 详情参数无效，返回列表重新进入');
  const found=await fetchDetail(Number(p[0])||0,p[1]);
  const v=found.vod;const lines=parseLines(v);
  if(!lines.length)throw host.error('E_PARSE',NAME+' 该内容暂无可播放线路，换一部试试');
  let cover=String(v.vod_pic||'');if(badPort(cover))cover='';
  const total=lines[0].eps.length;
  const meta=[v.type_name,v.vod_year,v.vod_area,v.vod_remarks].filter(Boolean).join(' · ');
  const desc=[meta,clean(v.vod_content||v.vod_blurb||'').slice(0,1200),
   '线路名带 '+VER+' 才是新版；播放内核保持「自动」'].filter(Boolean).join('\n\n');
  return {title:clean(v.vod_name)||p[1],cover:cover,
   coverHeaders:cover?{'User-Agent':UA,'Referer':BASES[found.baseIdx]+'/'}:undefined,
   author:clean(v.vod_actor||'').slice(0,80),
   description:desc.slice(0,800),desc:desc,
   tags:v.type_name?[clean(v.type_name)]:[],totalEps:total,
   episodeLabel:total>1?('共'+total+'集'):'正片',
   lines:lines.map(function(line,li){return {
    name:'线路'+(li+1)+'·'+line.name+(total>1?('·'+line.eps.length+'集'):'')+' '+VER,
    episodes:line.eps.map(function(ep,ei){return {
     id:found.baseIdx+'|'+p[1]+'|'+li+'|'+ei,name:ep.name};})};})} ;},
 async play(arg){const raw=String((arg&&(arg.episodeId||arg.id))||'');
  const p=raw.split('|');
  if(p.length<4)throw host.error('E_PARSE',NAME+' 播放信息无效，返回详情重新进入');
  const found=await fetchDetail(Number(p[0])||0,p[1]);
  const lines=parseLines(found.vod);
  const li=Math.min(Number(p[2])||0,lines.length-1);
  const ei=Number(p[3])||0;
  const order=[li].concat(lines.map(function(_,i){return i;})
   .filter(function(i){return i!==li;}));
  const streams=[],fails=[];
  for(let oi=0;oi<order.length&&streams.length<2;oi++){
   const line=lines[order[oi]];
   const ep=line.eps[Math.min(ei,line.eps.length-1)];if(!ep)continue;
   try{streams.push(await streamFromUrl(ep.url,
     '线路'+(order[oi]+1)+'·'+line.name,found.baseIdx));}
   catch(e){fails.push(line.name+' '+String((e&&e.message)||e).slice(0,50));}}
  if(streams.length)return {streams:streams};
  throw host.error('E_NETWORK',NAME+' 这一集解析失败（'+fails.join('、')+'），换条线路或稍后再试');}
};
