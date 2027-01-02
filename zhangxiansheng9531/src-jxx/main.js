// JXX 视频源 v1.0.1（i短剧 idj1 版，天天更新）
// JXX（jxx.cc 发布页线路，成人源）：网爆黑料/国产传媒/偷拍自拍/绿帽偷情/日韩无码/中文字幕/日韩杂类/欧美无码/黑白专区/少女动漫/其他综艺、关键词搜索、单集 HLS 播放。
// 站点页面只在非标准端口 :8888 上，宿主拦截非标准端口，故列表/详情/搜索经 https 中继拉取
// （corsproxy.link / api.corsproxy.link / api.allorigins.win 三中继兜底，单请求 ≤10 秒，死中继本轮跳过）；
// 线路失效时自动从发布页（443，先直连绕代理、再代理）发现新线路并记住；播放清单为 res.wtycms.com 的 https HLS
// （AES-128 标准加密，播放器自带解密），播放时现取签名地址。全部路线失败时错误里标明每条路线结果。
// 列表/详情实时拉取（缓存最多 10 分钟，失败回退上次成功结果）；播放时现取地址。
// 只播公开内容，不绕登录/人机验证/年龄门/实名，不破解付费/VIP/DRM/私有签名/清单解密。播放内核保持「自动」；详情线路名带 v1.0.1 才是新版。
const NAME = 'JXX 视频源';
const SLUG = 'jxx';
const VER = 'v1.0.1';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const TTL = 10 * 60 * 1000;
// 当前站点线路（:8888，经中继访问）；发布页（443 直连）用于线路失效时发现新线路
let BASES = ['https://1.j8149xxx.cc:8888', 'https://1.j8150xxx.cc:8888', 'https://1.j8151xxx.cc:8888'];
const PUBLISH = ['https://1.j8053xxx.cc', 'https://1.j8052xxx.cc', 'https://1.j8051xxx.cc'];
const RELAYS = ['https://corsproxy.link/?url=', 'https://api.corsproxy.link/?url=', 'https://api.allorigins.win/raw?url='];
const RELAY_NAMES = ['中继1·corsproxy.link', '中继2·api.corsproxy.link', '中继3·allorigins'];
const CATS = [
 {id:'30',name:'网爆黑料'},{id:'6',name:'国产传媒'},{id:'7',name:'偷拍自拍'},
 {id:'35',name:'绿帽偷情'},{id:'10',name:'日韩无码'},{id:'11',name:'中文字幕'},
 {id:'12',name:'日韩杂类'},{id:'19',name:'欧美无码'},{id:'20',name:'黑白专区'},
 {id:'23',name:'少女动漫'},{id:'28',name:'其他综艺'}];
function clean(s){return String(s===undefined||s===null?'':s).replace(/<[^>]+>/g,' ')
 .replace(/&#x([0-9a-fA-F]+);/g,function(_,h){return String.fromCharCode(parseInt(h,16));})
 .replace(/&#(\d+);/g,function(_,d){return String.fromCharCode(Number(d));})
 .replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"')
 .replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>')
 .replace(/\\u([0-9a-fA-F]{4})/g,function(_,h){return String.fromCharCode(parseInt(h,16));})
 .replace(/\s+/g,' ').trim();}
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
async function rawGet(url,timeout,direct){
 const req={url:url,method:'GET',timeout:timeout||8000,
  headers:{'User-Agent':UA,'Accept':'text/html,*/*'}};
 if(direct)req.direct=true;
 const r=await host.http.request(req);
 const b=(r&&(r.body!==undefined?r.body:(r.text!==undefined?r.text:r.data)))||'';
 return{status:Number(r&&r.status)||0,body:typeof b==='string'?b:JSON.stringify(b)};}
async function discoverBases(){
 const errs=[];
 for(let i=0;i<PUBLISH.length;i++){
  for(let d=0;d<2;d++){
   try{const r=await rawGet(PUBLISH[i]+'/',5000,d===0);
    if(r.status>=200&&r.status<300){
     const found=[];const re=/https:\/\/[a-z0-9.-]+:8888/gi;let mm;
     while((mm=re.exec(r.body))!==null){if(found.indexOf(mm[0])<0)found.push(mm[0]);}
     if(found.length){
      try{host.storage.set(SLUG+'_bases',JSON.stringify(found));}catch(e){}
      return found;}
     errs.push('发布页'+(i+1)+(d===0?'直连':'代理')+': 无线路');break;
    }
    errs.push('发布页'+(i+1)+(d===0?'直连':'代理')+': HTTP '+r.status);
   }catch(e){errs.push('发布页'+(i+1)+(d===0?'直连':'代理')+': '+String((e&&e.message)||e).slice(0,40));}}}
 discoverBases.errs=errs;
 return [];}
function storedBases(){
 try{const c=host.storage.get(SLUG+'_bases');
  const a=typeof c==='string'?JSON.parse(c):c;
  if(Array.isArray(a))return a.filter(function(b){return /^https:\/\/[a-z0-9.-]+:8888$/i.test(String(b));});
 }catch(e){}
 return [];}
async function fetchPage(path){
 const errs=[];
 const stored=storedBases();
 let bases=stored.concat(BASES.filter(function(b){return stored.indexOf(b)<0;}));
 const deadRelay={};
 for(let round=0;round<2;round++){
  for(let i=0;i<bases.length;i++){
   for(let j=0;j<RELAYS.length;j++){
    if(deadRelay[j])continue;
    try{const r=await rawGet(RELAYS[j]+encodeURIComponent(bases[i]+path),10000);
     if(r.status>=200&&r.status<300&&r.body.length>2000)return r.body;
     errs.push('线路'+(i+1)+'·'+RELAY_NAMES[j]+': HTTP '+r.status+(r.body.length<=2000&&r.status<300?' 空页':''));
     // 源站明确 404/410：换中继拉同一线路无意义，直接换下一条线路
     if(r.status===404||r.status===410)break;
    }catch(e){
     // 中继域名本身不通（代理 fake-ip/被拦）：本轮后续线路不再试这个中继
     deadRelay[j]=1;
     errs.push('线路'+(i+1)+'·'+RELAY_NAMES[j]+': '+String((e&&e.message)||e).slice(0,50));}}}
  if(round===0){
   // 三个中继全不通时发现新线路也拉不了，直接带账目报错，不再多等发布页
   if(Object.keys(deadRelay).length>=RELAYS.length)break;
   const nb=await discoverBases();
   const fresh=nb.filter(function(b){return bases.indexOf(b)<0;});
   if(discoverBases.errs&&discoverBases.errs.length)
    errs.push.apply(errs,discoverBases.errs.slice(0,3));
   if(!fresh.length)break;
   bases=fresh;BASES=nb.concat(BASES);}}
 throw host.error('E_NETWORK',NAME+' 页面拉取失败（'+errs.slice(0,9).join('；')+'），稍后再试');}
function fmtDur(sec){sec=Number(sec)||0;if(!sec)return'';
 const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;
 const p=function(n){return(n<10?'0':'')+n;};
 return h?(h+':'+p(m)+':'+p(s)):(m+':'+p(s));}
function parseCards(html){
 const out=[],seen={};
 const chunks=html.split('item-vide');
 for(let i=1;i<chunks.length;i++){const seg=chunks[i].slice(0,3000);
  const lm=seg.match(/href="\/play\/([a-f0-9]{16})"/i);if(!lm)continue;
  const id=lm[1];if(seen[id])continue;
  const title=clean((seg.match(/class="rank-title">([\s\S]*?)<\/div>/)||[])[1]||'');
  if(!title)continue;
  const cover=(seg.match(/data-original="(https:\/\/[^"]+)"/)||[])[1]||'';
  const dur=fmtDur((seg.match(/secondsToHMS\((\d+)\)/)||[])[1]);
  seen[id]=1;
  out.push({id:id,title:title,cover:cover,
   coverHeaders:cover?{'User-Agent':UA,'Referer':BASES[0]+'/'}:undefined,
   author:'',desc:'',tags:[],remarks:dur});}
 return out;}
async function listPath(path){return cached('list:'+path,async function(){
 return parseCards(await fetchPage(path));});}
function pageArg(a){return Math.max(1,Number(a&&a.page)||1);}
function catArg(a){let cid=String((a&&a.id)||'30');
 const f=(a&&Array.isArray(a.filters))?a.filters.map(String):[];
 if(cid==='__filter'||f.length){const hit=f.filter(function(x){
  return CATS.some(function(c){return c.id===x||('cat:'+c.id)===x;});})[0];
  if(hit)cid=hit.replace(/^cat:/,'');else if(cid==='__filter')cid='30';}
 if(!CATS.some(function(c){return c.id===cid;}))cid='30';
 return cid;}
function parsePlayPage(html){
 const title=clean((html.match(/class="video-title">([\s\S]*?)<\/div>/)||[])[1]||'');
 const m3u8=(html.match(/var url = "(https:\/\/[^"]+\.m3u8[^"]*)"/)||[])[1]||'';
 return{title:title,m3u8:m3u8};}
export default{
 async home(){const items=await listPath('/type/30');
  return{categories:CATS.map(function(c){return{id:c.id,name:c.name};}),items:items,hasMore:false};},
 async category(arg){const page=pageArg(arg);const cid=catArg(arg);
  const items=await listPath('/type/'+cid+(page>1?('/'+page):''));
  if(!items.length&&page===1)throw host.error('E_PARSE',NAME+' 该分类暂时打不开，换个分类试试');
  return{items:items,page:page,hasMore:items.length>=10};},
 async search(arg){const page=pageArg(arg);const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  const items=await listPath('/search/'+encodeURIComponent(kw)+(page>1?('/'+page):''));
  if(!items.length&&page===1)throw host.error('E_PARSE',NAME+' 没搜到「'+kw+'」，换个关键词试试');
  return{items:items,page:page,hasMore:items.length>=10};},
 async detail(arg){const id=String((arg&&arg.id)||'').trim();
  if(!/^[a-f0-9]{16}$/i.test(id))throw host.error('E_PARSE',NAME+' 详情参数无效');
  const info=await cached('detail:'+id,async function(){
   return parsePlayPage(await fetchPage('/play/'+id));});
  if(!info.m3u8)throw host.error('E_PARSE',NAME+' 详情无公开播放地址，换一部试试');
  const lines=[{name:'公开线 '+VER,episodes:[{id:id,name:'正片'}]}];
  return{title:info.title||id,cover:'',author:'',
   description:'单集 HLS，播放时现取签名地址。线路名带 '+VER+' 才是新版；播放内核保持「自动」',
   desc:'',tags:[],totalEps:1,episodeLabel:'正片',lines:lines};},
 async play(arg){const id=String((arg&&(arg.episodeId||arg.id))||'').trim();
  if(!/^[a-f0-9]{16}$/i.test(id))throw host.error('E_PARSE',NAME+' 播放参数无效');
  const info=parsePlayPage(await fetchPage('/play/'+id));
  if(!info.m3u8)throw host.error('E_PARSE',NAME+' 公开页面未给播放地址，换一部试试');
  const headers={'User-Agent':UA,'Referer':BASES[0]+'/play/'+id,'Accept':'*/*'};
  // 清单可达性抽查（403 防热链时仍交播放器带头试）
  try{const r=await host.http.request({url:info.m3u8,method:'GET',timeout:8000,headers:headers});
   const st=Number(r&&r.status)||0;
   const b=(r&&(r.body!==undefined?r.body:''))||'';
   if(st>=400&&st!==403)throw host.error('E_NETWORK',NAME+' 播放清单不可达（HTTP '+st+'），换一部试试');
   if(st>=200&&st<300&&String(b).indexOf('#EXTM3U')!==0)
    throw host.error('E_PARSE',NAME+' 播放清单异常，换一部试试');
  }catch(e){if(e&&e.code)throw e;}
  return{streams:[{name:'线路1·HLS '+VER,url:info.m3u8,format:'hls',headers:headers}]};}
};
