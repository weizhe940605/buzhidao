// 禁片天堂 v1.0.0（i短剧 idj1 版，天天更新，成人源）
// 数据源：https://jptt.tv 公开站页面（免登录），列表每次打开实时拉取（缓存≤10分钟），播放时现解析地址。
// 只播公开内容，不破解付费/VIP/DRM/登录。详情线路名带 v1.0.0 才是新版；播放内核保持自动。
const CFG={"slug": "jptt", "name": "禁片天堂", "base": "https://jptt.tv", "mode": "jptt", "detailRe": "/video/[A-Za-z0-9_-]+/?$", "homePath": "/cn", "pageMode": "none", "searchPath": "/cn/search?kw={kw}", "remarks": "正片", "cats": [{"id": "latest", "name": "最新", "path": "/cn/list", "noPage": true}, {"id": "day", "name": "今日热门", "path": "/cn/list?sort=3", "noPage": true}, {"id": "week", "name": "本周热门", "path": "/cn/list?sort=4", "noPage": true}, {"id": "month", "name": "本月热门", "path": "/cn/list?sort=5", "noPage": true}, {"id": "actors", "name": "演员", "path": "/cn/actor_list", "index": "jptt-actor", "noPage": true}, {"id": "tags", "name": "标签", "path": "/cn/tag", "index": "jptt-tag", "noPage": true}, {"id": "factory", "name": "发行商", "path": "/cn/factory", "index": "jptt-factory", "noPage": true}], "id": "jptt", "searchNoPage": true};

const VER='v1.0.0';
const UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const TTL=10*60*1000;
function clean(s){return String(s==null?'':s).replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&#(\d+);/g,function(_,n){return String.fromCharCode(Number(n));}).replace(/\s+/g,' ').trim();}
function cacheKey(s){let h=5381;const str=String(s);for(let i=0;i<str.length;i++)h=((h<<5)+h+str.charCodeAt(i))>>>0;return CFG.id+'_c1_'+h.toString(36)+'_'+str.length;}
async function cached(key,loader){let hit=null;try{const c=host.storage.get(cacheKey(key));if(c){const o=typeof c==='string'?JSON.parse(c):c;if(o&&o.data!==undefined)hit=o;}}catch(e){}
 if(hit&&Date.now()-hit.t<TTL)return hit.data;
 try{const data=await loader();try{host.storage.set(cacheKey(key),JSON.stringify({t:Date.now(),data:data}));}catch(e){}return data;}
 catch(e){if(hit)return hit.data;throw e;}}
async function httpText(url,opts){opts=opts||{};const req={url:url,method:opts.method||'GET',timeout:opts.timeout||12000,headers:Object.assign({'User-Agent':UA,'Accept':'*/*','Referer':CFG.base+'/'},opts.headers||{})};
 if(opts.body!==undefined){req.body=opts.body;}
 if(opts.cookies)req.cookies=opts.cookies;
 const r=await __reqFallback(req);const status=Number(r&&r.status)||0;
 const body=String((r&&(r.body!==undefined?r.body:(r.text!==undefined?r.text:r.data)))||'');
 return {status:status,body:body,headers:(r&&r.headers)||{}};}
async function getText(url){const r=await httpText(url);if(r.status<200||r.status>=300)throw host.error('E_NETWORK',CFG.name+' 请求失败 HTTP '+r.status+'，稍后再试');return r.body;}
function absolutize(uri,baseUrl){uri=String(uri||'').trim().replace(/\\\//g,'/');if(!uri)return '';if(/^https?:\/\//i.test(uri))return uri;
 const m=String(baseUrl).match(/^(https?:\/\/[^/]+)(\/[^?#]*)?/i);if(!m)return uri;
 if(uri.indexOf('//')===0)return m[1].split(':')[0]+':'+uri;
 if(uri.charAt(0)==='/')return m[1]+uri;
 const dir=(m[2]||'/').replace(/[^/]*$/,'');const parts=(dir+uri).split('/');const out=[];
 parts.forEach(function(seg){if(seg==='..')out.pop();else if(seg!=='.')out.push(seg);});return m[1]+out.join('/');}
function badPort(url){const m=String(url).match(/^https?:\/\/[^/:]+:(\d+)(\/|$)/i);return m&&m[1]!=='443'&&m[1]!=='80';}
async function inlinePlaylist(url,cookies){const r=await httpText(url,{cookies:cookies});const text=r.body;
 if(r.status<200||r.status>=300||text.indexOf('#EXTM3U')!==0)throw new Error('清单拉取失败 HTTP '+r.status);
 let segs=0;const out=text.replace(/\r/g,'').split('\n').map(function(line){const t=line.trim();if(!t)return line;
  if(t.charAt(0)==='#')return line.replace(/URI="([^"]+)"/g,function(_,u){return 'URI="'+absolutize(u,url)+'"';});
  segs++;return absolutize(t,url);});
 if(!segs)throw new Error('清单无分片');return out.join('\n');}
async function streamFromUrl(url,label,opts){opts=opts||{};url=String(url||'').trim();if(!url)throw new Error('无播放地址');
 const name=(label||'线路1')+' '+VER;
 const headers={'User-Agent':UA,'Accept':'*/*'};
 if(!opts.noRef)headers['Referer']=CFG.base+'/';
 if(opts.headers)Object.keys(opts.headers).forEach(function(k){headers[k]=opts.headers[k];});
 if(/^https:\/\//i.test(url)&&!badPort(url)){const format=/\.m3u8(\?|#|$)/i.test(url)?'hls':(/\.flv(\?|#|$)/i.test(url)?'video/x-flv':'mp4');
  return {name:name,url:url,format:format,headers:headers};}
 if(/^http:\/\//i.test(url)&&/\.m3u8(\?|#|$)/i.test(url)){const manifest=await inlinePlaylist(url,opts.cookies);
  return {name:name,url:CFG.base+'/',format:'hls',hlsManifest:manifest,headers:headers};}
 if(/^http:\/\//i.test(url)){return {name:name,url:CFG.base+'/',format:'hls',hlsManifest:'#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:3600\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:3600.0,\n'+url+'\n',headers:headers};}
 throw new Error('播放地址格式异常');}
const DETAIL_RE=new RegExp(CFG.detailRe);
function attr(tag,name){const m=String(tag).match(new RegExp(name+'\\s*=\\s*["\']([^"\']*)["\']','i'));return m?clean(m[1]):'';}
function isDetailHref(href){
 if(CFG.mode==='javmenu'){const seg=href.replace(/\/$/,'').split('/').pop();return /^[A-Z0-9]+-[A-Z0-9][A-Z0-9-]*$/.test(seg);}
 return DETAIL_RE.test(href);}
function parseList(html,pageUrl){const items=[];const byId={};
 const re=/<a\b([^>]*)href=["']([^"']+)["']([^>]*)>([\s\S]*?)<\/a>/gi;let m;
 while((m=re.exec(html))!==null){const href=m[2].replace(/&amp;/g,'&');
  if(!isDetailHref(href))continue;
  const inner=m[4];
  if(inner.indexOf('av-carousel')>=0)continue;
  if(CFG.mode==='javmenu'&&inner.indexOf('在線看')<0&&inner.indexOf('在线看')<0)continue;
  const id=absolutize(href,pageUrl).replace(/^https?:\/\/[^/]+/,'');
  const img=inner.match(/<img\b[^>]*>/i);
  let cover='';let title='';
  if(img){cover=attr(img[0],'data-src')||attr(img[0],'data-original')||attr(img[0],'data-lazy-src')||attr(img[0],'src');title=attr(img[0],'alt');}
  if(!title)title=attr(m[1]+m[3],'title');
  if(!title)title=clean(inner);
  title=clean(title).replace(/\s*-\s*JAV目錄大全javmenu\.com$/i,'').replace(/\s*-\s*JAV目錄大全$/,'');
  title=title.replace(/^(在線看|在线看|可下載|可下载|含預覽|含预览|中文字幕)\s*/g,'').replace(/\s*(在線看|在线看|可下載|可下载|含預覽|含预览|中文字幕)\s*$/g,'');
  title=title.replace(/^高清\s+/,'').replace(/\s*(更新至\d+集|全\d+集)\s*$/,'').trim();
  if(CFG.mode==='javmenu')title=title.replace(/^([A-Z0-9]+-[A-Z0-9-]+)\s*-\s*/,'$1 ');
  title=title.slice(0,90);
  if(title.length<2)continue;
  if(/^#\d+\s/.test(title))continue;
  title=title.replace(/\s*·\s*$/,'').trim();
  if(/^(在線看|在线看|可下載|可下载|立即播放|查看详情|查看更多|更多)$/.test(title))continue;
  if(/招募|投稿赚|官方公告|活动规则|内容招募|成為創作者|成为创作者/.test(title))continue;
  const txt=clean(inner);
  let remarks=CFG.remarks||'正片';
  const rm=txt.match(/(更新至\d+集|全\d+集)/)||txt.match(/(\d{1,2}:\d{2}:\d{2})/);
  if(rm)remarks=rm[1];
  else if(CFG.mode==='javmenu')remarks='在线看';
  cover=cover?absolutize(cover,pageUrl):'';if(badPort(cover))cover='';
  if(/loading|placeholder|logo|icon|no_preview/i.test(cover))cover='';
  const exist=byId[id];
  if(exist){if(!exist.cover&&cover)exist.cover=cover;if(title.length>exist.title.length)exist.title=title;continue;}
  const it={id:id,title:title,cover:cover,coverHeaders:cover?{'User-Agent':UA,'Referer':CFG.base+'/'}:undefined,
   author:'',desc:'',tags:[],remarks:remarks};
  byId[id]=it;items.push(it);}
 return items;}
async function listFromPath(path){const url=CFG.base+path;
 return cached('list:'+path,async function(){const html=await getText(url);return parseList(html,url);});}
function parseIndex(html,kind){
 const items=[],seen={};
 const re=/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;let m;
 while((m=re.exec(html))!==null){
  let href=m[1].replace(/&amp;/g,'&');
  let ok=false;
  if(kind==='jptt-actor')ok=/(^|\/)actor\?id=\d+$/.test(href);
  else if(kind==='jptt-tag')ok=/tag_list\?tid=\d+$/.test(href);
  else if(kind==='jptt-factory')ok=/tag_list\?fid=\d+$/.test(href);
  else if(kind==='jav-actor')ok=/\/actor\/[A-Za-z0-9]+$/.test(href);
  else if(kind==='jav-series')ok=/\/(censored|uncensored|western)\/series\/[A-Za-z0-9]+$/.test(href);
  else if(kind==='xg-tag')ok=/^\/tag\/[a-z0-9]+\/$/.test(href);
  if(!ok)continue;
  href=absolutize(href,CFG.base+'/').replace(/^https?:\/\/[^/]+/,'');
  if(CFG.mode==='jptt'&&href.indexOf('/cn/')!==0)href='/cn'+href;
  if(seen[href])continue;
  const inner=m[2];const img=inner.match(/<img\b[^>]*>/i);
  let name=clean(inner);
  if(!name&&img)name=attr(img[0],'alt').replace(/\s*-\s*JAV目錄大全.*$/,'');
  name=name.replace(/\s*\d+\s*部$/,'').trim().slice(0,40);
  if(!name||/^(更多|更多分類|更多分类|更多女優|更多女优|更多發行商|更多发行商)$/.test(name))continue;
  seen[href]=1;
  let cover='';
  if(img){cover=attr(img[0],'data-src')||attr(img[0],'src');cover=cover?absolutize(cover,CFG.base+'/'):'';if(/loading|placeholder/i.test(cover))cover='';}
  const label=kind.indexOf('actor')>=0?'演员':(kind.indexOf('factory')>=0?'发行商':(kind.indexOf('series')>=0?'系列':'标签'));
  items.push({id:href,title:name,cover:cover,author:'',desc:'',tags:[],remarks:label});}
 return items;}
function catPath(cat,page){let p=cat.path;
 if(p.indexOf('{page}')>=0)return p.replace('{page}',String(page));
 if(page<=1||cat.noPage)return p;
 if(CFG.pageMode==='query')return p+(p.indexOf('?')>=0?'&':'?')+'page='+page;
 if(CFG.pageMode==='slash')return p.replace(/\/?$/,'/')+page+'/';
 return p;}
function metaContent(html,prop){const re=new RegExp('<meta[^>]+(?:property|name)=["\']'+prop+'["\'][^>]+content=["\']([^"\']*)["\']','i');
 const m=html.match(re);if(m)return clean(m[1]);
 const re2=new RegExp('<meta[^>]+content=["\']([^"\']*)["\'][^>]+(?:property|name)=["\']'+prop+'["\']','i');
 const m2=html.match(re2);return m2?clean(m2[1]):'';}
function pageTitle(html){return metaContent(html,'og:title')||clean((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)||[])[1]||'');}
function extractStreams(html){const text=String(html).replace(/\\\//g,'/').replace(/&amp;/g,'&');
 const found=[];const seen={};
 const re=/https?:\/\/[^\s"'<>\\]+?\.(?:m3u8|mp4)(?:\?[^\s"'<>\\]*)?/gi;let m;
 while((m=re.exec(text))!==null){const u=m[0];if(seen[u])continue;seen[u]=1;
  if(/preview|trailer|thumb|poster/i.test(u))continue;found.push(u);}
 return found;}
function b64decode(s){const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
 let out='';let buf=0,bits=0;
 for(let i=0;i<s.length;i++){const c=s.charAt(i);if(c==='=')break;const v=chars.indexOf(c);if(v<0)continue;
  buf=(buf<<6)|v;bits+=6;if(bits>=8){bits-=8;out+=String.fromCharCode((buf>>bits)&255);}}
 return out;}
function playerUrl(html){const m=html.match(/player_aaaa\s*=\s*(\{[\s\S]*?\})\s*<\/script>/);
 if(!m)return '';let j=null;try{j=JSON.parse(m[1]);}catch(e){return '';}
 let u=String(j.url||'');const enc=Number(j.encrypt)||0;
 try{if(enc===1)u=decodeURIComponent(u);else if(enc===2)u=decodeURIComponent(b64decode(u));}catch(e){}
 return u;}
async function fetchDetailHtml(id){const url=id.indexOf('http')===0?id:CFG.base+id;
 return cached('detail:'+id,async function(){return getText(url);});}
function isIndexId(id){
 if(CFG.mode==='jptt')return /actor\?id=\d+/.test(id)||/tag_list\?(tid|fid)=\d+/.test(id);
 if(CFG.mode==='javmenu')return /^\/actor\/[A-Za-z0-9]+$/.test(id)||/^\/(censored|uncensored|western)\/series\/[A-Za-z0-9]+$/.test(id);
 if(CFG.mode==='xiguaai')return /^\/tag\/[a-z0-9]+\/$/.test(id);
 return false;}
async function indexDetail(id){
 let vids=[];const seen={};
 const maxPage=CFG.mode==='javmenu'?6:1;
 for(let pg=1;pg<=maxPage;pg++){
  const path=pg===1?id:(id+(id.indexOf('?')>=0?'&':'?')+'page='+pg);
  let html='';try{html=await getText(CFG.base+path);}catch(e){if(pg===1)throw e;break;}
  const list=parseList(html,CFG.base+path);
  let added=0;
  list.forEach(function(v){if(!seen[v.id]){seen[v.id]=1;vids.push(v);added++;}});
  if(!added)break;
  if(pg===1)var firstHtml=html;
 }
 if(!vids.length)throw host.error('E_PARSE',CFG.name+' 该条目暂无公开在线视频，换一个试试');
 let title=clean(((firstHtml||'').match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)||[])[1]||'')||pageTitle(firstHtml||'').replace(/\s*\|.*$/,'').trim()||id;
 const PER=500,lines=[];
 for(let s0=0;s0<vids.length;s0+=PER){
  const chunk=vids.slice(s0,s0+PER);
  lines.push({name:'作品第'+(s0+1)+'-'+(s0+chunk.length)+'部/已加载'+vids.length+'部 '+VER,
   episodes:chunk.map(function(v,i){return {id:v.id+'#0',name:(s0+i+1)+'. '+v.title.slice(0,36)};})});}
 const desc='已加载 '+vids.length+' 部公开在线视频（源站分页续载），点哪集播哪部。\n\n详情线路名带 '+VER+' 才是新版；播放内核保持自动';
 return {title:title.slice(0,60),cover:(vids[0]&&vids[0].cover)||'',
  coverHeaders:(vids[0]&&vids[0].cover)?{'User-Agent':UA,'Referer':CFG.base+'/'}:undefined,
  author:'',description:desc,desc:desc,tags:[],totalEps:vids.length,
  episodeLabel:'已加载'+vids.length+'部',lines:lines};}
// 网络兜底：直连失败/403/429/5xx 时依次试 www 镜像、corsproxy.link、api.corsproxy.link；仅无 body GET。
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
 async home(){const items=await listFromPath(CFG.homePath);
  return {categories:CFG.cats.map(function(c){return {id:c.id,name:c.name};}),items:items.slice(0,36),hasMore:false};},
 async category(arg){const page=Math.max(1,Number(arg&&arg.page)||1);let cid=String((arg&&arg.id)||CFG.cats[0].id);
  const f=(arg&&Array.isArray(arg.filters))?arg.filters.map(String):[];
  if(cid==='__filter'||f.length){const hit=f.filter(function(x){return CFG.cats.some(function(c){return c.id===x;});})[0];if(hit)cid=hit;else if(cid==='__filter')cid=CFG.cats[0].id;}
  const cat=CFG.cats.filter(function(c){return c.id===cid;})[0]||CFG.cats[0];
  if(cat.noPage&&page>1)return {items:[],page:page,hasMore:false,nextOffset:page+1};
  if(cat.index){
   const path=catPath(cat,page);
   const items=await cached('index:'+path,async function(){const html=await getText(CFG.base+path);return parseIndex(html,cat.index);});
   if(!items.length&&page===1)throw host.error('E_PARSE',CFG.name+' 该分类暂无内容，换个分类试试');
   return {items:items,page:page,hasMore:!cat.noPage&&items.length>=20,nextOffset:page+1};}
  const items=await listFromPath(catPath(cat,page));
  if(!items.length&&page===1)throw host.error('E_PARSE',CFG.name+' 该分类暂无内容，换个分类试试');
  return {items:items,page:page,hasMore:!cat.noPage&&items.length>=12,nextOffset:page+1};},
 async search(arg){const page=Math.max(1,Number(arg&&arg.page)||1);const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return {items:[],page:page,hasMore:false};
  if(CFG.searchNoPage&&page>1)return {items:[],page:page,hasMore:false,nextOffset:page+1};
  const path=CFG.searchPath.replace('{kw}',encodeURIComponent(kw)).replace('{page}',String(page));
  const items=await listFromPath(path);
  if(!items.length&&page===1)throw host.error('E_PARSE',CFG.name+' 没搜到「'+kw+'」的公开在线内容，换个关键词试试');
  return {items:items,page:page,hasMore:!CFG.searchNoPage&&items.length>=12,nextOffset:page+1};},
 async detail(arg){const id=String((arg&&arg.id)||'').trim();if(!id)throw host.error('E_PARSE',CFG.name+' 详情参数无效');
  if(isIndexId(id))return indexDetail(id);
  const html=await fetchDetailHtml(id);
  let title=pageTitle(html).replace(/在线观看.*$/,'').replace(/\s*\|\s*[^|]*$/,'').replace(/\s*-\s*(Max成人短剧|西瓜短剧|禁片天堂|JavMenu|AI剧集|AI成人短剧|AI成人漫剧|AI魔改|西瓜原创|麻豆传媒|国产传媒|国产自拍|AI短剧).*$/,'').trim().slice(0,90)||id;
  let cover=metaContent(html,'og:image');cover=cover?absolutize(cover,CFG.base+id):'';if(badPort(cover))cover='';
  const desc=[metaContent(html,'og:description').slice(0,600),'详情线路名带 '+VER+' 才是新版；播放内核保持自动'].filter(Boolean).join('\n\n');
  let lines=[];
  if(CFG.mode==='maxduanju'){
   const vodId=(id.match(/\/detail\/(\d+)\//)||[])[1]||'';
   const bySid={};const seen={};
   const re=/href=["'](\/play\/\d+\/(\d+)\/(\d+)\/)["']/gi;let m;
   while((m=re.exec(html))!==null){if(seen[m[1]])continue;seen[m[1]]=1;
    if(vodId&&m[1].indexOf('/play/'+vodId+'/')!==0)continue;
    (bySid[m[2]]=bySid[m[2]]||[]).push({id:m[1],nid:Number(m[3])});}
   const sids=Object.keys(bySid).sort(function(a,b){return Number(a)-Number(b);});
   if(sids.length){
    lines=sids.map(function(sid,li){
     const eps=bySid[sid].sort(function(a,b){return a.nid-b.nid;});
     return {name:'线路'+(li+1)+'·公开线路·'+eps.length+'集 '+VER,
      episodes:eps.map(function(e){return {id:e.id,name:eps.length>1?('第'+e.nid+'集'):'正片'};})};});
   }else if(playerUrl(html)){
    lines=[{name:'线路1·公开线路·1集 '+VER,episodes:[{id:id,name:'正片'}]}];
   }else throw host.error('E_PARSE',CFG.name+' 该内容暂无公开播放地址，换一部试试');
  }else if(CFG.mode==='xiguaai'){
   const vid=(id.match(/\/detail\/(\d+)\//)||[])[1]||'';
   if(!vid)throw host.error('E_PARSE',CFG.name+' 详情参数无效');
   let total=1;
   try{const vhtml=await getText(CFG.base+'/video/'+vid+'/');
    const cm=clean(vhtml).match(/共\s*(\d+)\s*集/);
    if(cm)total=Math.max(1,Math.min(500,Number(cm[1])));
    const epIds=vhtml.match(/data-ep-id="(\d+)"/g);
    if(epIds){const mx=Math.max.apply(null,epIds.map(function(s){return Number(s.match(/\d+/)[0]);}));if(mx>total)total=Math.min(500,mx);}
   }catch(e){}
   const eps=[];for(let i=1;i<=total;i++)eps.push({id:'xg:'+vid+':'+i,name:total>1?('第'+i+'集'):'正片'});
   lines=[{name:'线路1·公开线路·'+total+'集 '+VER,episodes:eps}];
  }else{
   const streams=extractStreams(html).filter(function(u){return /\.m3u8(\?|#|$)/i.test(u);});
   const hasSrc=/videoSourceUrl\s*=/.test(html)||/data-m3u8=/.test(html)||streams.length;
   if(!hasSrc)throw host.error('E_PARSE',CFG.name+' 该内容暂无公开在线播放地址（可能仅下载或需登录），换一部试试');
   lines=[{name:'线路1·公开线路·1集 '+VER,episodes:[{id:id+'#0',name:'正片'}]}];
  }
  const totalEps=lines.reduce(function(a,l){return a+l.episodes.length;},0);
  return {title:title,cover:cover,coverHeaders:cover?{'User-Agent':UA,'Referer':CFG.base+'/'}:undefined,
   author:'',description:desc.slice(0,800),desc:desc,tags:[],totalEps:totalEps,
   episodeLabel:totalEps>1?('共'+totalEps+'集'):'正片',lines:lines};},
 async play(arg){const raw=String((arg&&(arg.episodeId||arg.id))||'');
  if(CFG.mode==='xiguaai'){
   const p=raw.split(':');const vid=p[1],ep=Number(p[2])||1;
   const r=await httpText(CFG.base+'/api/videos/'+vid+'/episodes/'+ep+'/playback',
    {method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:'{}',timeout:12000});
   let j=null;try{j=JSON.parse(r.body);}catch(e){}
   const data=(j&&(j.data||j))||{};
   const src=(data.streams&&data.streams.main)||data.url||data.src||'';
   if(r.status<200||r.status>=300||!src)throw host.error('E_PARSE',CFG.name+' 未取到公开播放地址（HTTP '+r.status+'），换一集或稍后再试');
   const extra={};const cdn=data.cdn||{};
   if(cdn.authKey&&cdn.authValue)extra[cdn.authKey]=cdn.authValue;
   return {streams:[await streamFromUrl(absolutize(src,CFG.base+'/'),'线路1·公开线路',{headers:extra})]};
  }
  if(CFG.mode==='maxduanju'){
   const html=await getText(CFG.base+raw);
   let u=playerUrl(html);
   if(/^\d+\|\d+$/.test(u)){
    const r=await httpText(CFG.base+'/index.php/ajax/hgplay?u='+encodeURIComponent(u),{headers:{'Accept':'application/json'}});
    let j=null;try{j=JSON.parse(r.body);}catch(e){}
    if(!j||Number(j.code)!==1||!j.url)throw host.error('E_PARSE',CFG.name+' 未取到公开播放地址，换一部试试');
    return {streams:[await streamFromUrl(j.url,'线路1·公开线路',{noRef:true})]};
   }
   if(!u)u=extractStreams(html).filter(function(x){return /\.m3u8(\?|#|$)/i.test(x);})[0]||'';
   if(!u)throw host.error('E_PARSE',CFG.name+' 未解析到播放地址，换一部试试');
   return {streams:[await streamFromUrl(absolutize(u,CFG.base+raw),'线路1·公开线路')]};
  }
  const hashIdx=raw.lastIndexOf('#');const id=hashIdx>0?raw.slice(0,hashIdx):raw;
  const html=await getText(CFG.base+id);
  let urls=[];
  if(CFG.mode==='jptt'){
   const vm=html.match(/videoSourceUrl\s*=\s*"([^"]+)"/);
   if(vm)urls.push(absolutize(vm[1].replace(/\\\//g,'/'),CFG.base+id));
   const sm=html.match(/<source[^>]+data-src=["']([^"']+\.m3u8[^"']*)["']/i);
   if(sm)urls.push(absolutize(sm[1],CFG.base+id));
  }
  if(CFG.mode==='javmenu'){
   const dm=html.match(/data-m3u8=["']([^"']+)["']/i);
   if(dm)urls.push(dm[1]);
  }
  extractStreams(html).filter(function(u){return /\.m3u8(\?|#|$)/i.test(u);}).forEach(function(u){urls.push(u);});
  const seenU={};urls=urls.filter(function(u){if(seenU[u])return false;seenU[u]=1;return true;});
  if(!urls.length)throw host.error('E_PARSE',CFG.name+' 未解析到公开在线播放地址，换一部试试');
  const out=[],fails=[];
  for(let i=0;i<urls.length&&out.length<2;i++){
   try{out.push(await streamFromUrl(urls[i],'线路'+(out.length+1)+'·公开线路'));}
   catch(e){fails.push(String((e&&e.message)||e).slice(0,50));}}
  if(out.length)return {streams:out};
  throw host.error('E_NETWORK',CFG.name+' 解析失败（'+fails.join('、')+'），稍后再试');}
};
