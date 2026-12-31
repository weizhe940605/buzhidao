// 糖心Vlog v1.0.5（i短剧 idj1 版，天天更新，成人源）
// 数据源：https://tangxinvlog.app 公开站页面（免登录），列表每次打开实时拉取（缓存≤10分钟），播放时现解析地址。
// 只播公开内容，不破解付费/VIP/DRM/登录。播放内核保持「自动」。详情线路名带 v1.0.5 才是新版。
const CFG={"id": "tangxin", "name": "糖心Vlog", "base": "https://tangxinvlog.app", "cats": [{"id": "featured", "name": "精选", "path": "/featured/"}, {"id": "latest", "name": "最新", "path": "/latest/"}, {"id": "tag", "name": "标签", "path": "/tag/"}, {"id": "actors", "name": "演员", "path": "/a/"}], "homePath": "/", "searchPath": "/search/?q={kw}", "detailRe": "/v/[A-Za-z0-9]+/?$", "pageMode": "slash", "mode": "tangxin", "remarks": "正片"};

const VER='v1.0.5';
const UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const TTL=10*60*1000;
function clean(s){return String(s==null?'':s).replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&#(\d+);/g,function(_,n){return String.fromCharCode(Number(n));}).replace(/\s+/g,' ').trim();}
function cacheKey(s){let h=5381;const str=String(s);for(let i=0;i<str.length;i++)h=((h<<5)+h+str.charCodeAt(i))>>>0;return CFG.id+'_c2_'+h.toString(36)+'_'+str.length;}
async function cached(key,loader){let hit=null;try{const c=host.storage.get(cacheKey(key));if(c){const o=typeof c==='string'?JSON.parse(c):c;if(o&&o.data!==undefined)hit=o;}}catch(e){}
 if(hit&&Date.now()-hit.t<TTL)return hit.data;
 try{const data=await loader();try{host.storage.set(cacheKey(key),JSON.stringify({t:Date.now(),data:data}));}catch(e){}return data;}
 catch(e){if(hit)return hit.data;throw e;}}
async function httpText(url,opts){opts=opts||{};const req={url:url,method:opts.method||'GET',timeout:opts.timeout||10000,headers:Object.assign({'User-Agent':UA,'Accept':'*/*','Referer':CFG.base+'/'},opts.headers||{})};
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
async function streamFromUrl(url,label,cookies){url=String(url||'').trim();if(!url)throw new Error('无播放地址');
 const name=(label||'线路1')+' '+VER;
 if(/^https:\/\//i.test(url)&&!badPort(url)){const format=/\.m3u8(\?|#|$)/i.test(url)?'hls':(/\.flv(\?|#|$)/i.test(url)?'video/x-flv':'mp4');
  return {name:name,url:url,format:format,headers:{'User-Agent':UA,'Referer':CFG.base+'/','Accept':'*/*'}};}
 if(/^http:\/\//i.test(url)&&/\.m3u8(\?|#|$)/i.test(url)){const manifest=await inlinePlaylist(url,cookies);
  return {name:name,url:CFG.base+'/',format:'hls',hlsManifest:manifest,headers:{'User-Agent':UA,'Referer':CFG.base+'/'}};}
 if(/^http:\/\//i.test(url)){return {name:name,url:CFG.base+'/',format:'hls',hlsManifest:'#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:3600\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:3600.0,\n'+url+'\n',headers:{'User-Agent':UA,'Referer':CFG.base+'/'}};}
 throw new Error('播放地址格式异常');}

const DETAIL_RE=new RegExp(CFG.detailRe);
function attr(tag,name){const m=String(tag).match(new RegExp(name+'\\s*=\\s*["\']([^"\']*)["\']','i'));return m?clean(m[1]):'';}
function parseList(html,pageUrl){const items=[];const byId={};
 const re=/<a\b([^>]*)href=["']([^"']+)["']([^>]*)>([\s\S]*?)<\/a>/gi;let m;
 while((m=re.exec(html))!==null){const href=m[2].replace(/&amp;/g,'&');
  if(!DETAIL_RE.test(href))continue;
  const id=absolutize(href,pageUrl).replace(CFG.base,'');
  const inner=m[4];
  const img=inner.match(/<img\b[^>]*>/i);
  let cover='';let title='';
  if(img){cover=attr(img[0],'data-src')||attr(img[0],'data-original')||attr(img[0],'data-echo')||attr(img[0],'data-lazy-src')||attr(img[0],'src');title=attr(img[0],'alt');}
  if(!title)title=attr(m[1]+m[3],'title');
  if(!title)title=clean(inner);
  title=clean(title).slice(0,90);
  if(title.length<2)continue;if(/招募|投稿赚|官方公告|活动规则|内容招募/.test(title))continue;
  cover=cover?absolutize(cover,pageUrl):'';if(badPort(cover))cover='';
  if(/loading|placeholder|logo|icon/i.test(cover))cover='';
  const exist=byId[id];
  if(exist){if(!exist.cover&&cover)exist.cover=cover;if(title.length>exist.title.length)exist.title=title;continue;}
  const it={id:id,title:title,cover:cover,coverHeaders:cover?{'User-Agent':UA,'Referer':CFG.base+'/'}:undefined,
   author:'',desc:'',tags:[],remarks:CFG.remarks||'正片'};
  byId[id]=it;items.push(it);}
 return items;}
async function listFromPath(path){const url=CFG.base+path;
 return cached('list:'+path,async function(){const html=await getText(url);return parseList(html,url);});}
// 演员/标签是索引页（/a/、/tag/，无 /v/ 链接），单独解析成条目，点进去是该演员/标签的视频选集
function parseIndex(html,prefix){
 const items=[],seen={};
 const re=/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;let m;
 while((m=re.exec(html))!==null){
  const href=m[1].replace(/&amp;/g,'&');
  if(href.indexOf(prefix)!==0||href===prefix)continue;
  const rest=href.slice(prefix.length);
  if(!rest||rest.indexOf('/')!==rest.length-1)continue;
  if(seen[href])continue;seen[href]=1;
  const txt=clean(m[2]);
  const nm=txt.match(/^(.*?)\s+(\d+)$/);
  const name=(nm?nm[1]:txt).trim();
  if(!name||name.length<1)continue;
  items.push({id:href,title:name.slice(0,40),cover:'',author:'',desc:'',tags:[],
   remarks:nm?('共'+nm[2]+'部'):(prefix==='/a/'?'演员':'标签')});}
 return items;}
async function indexFromPath(path,prefix){
 return cached('index:'+path,async function(){const html=await getText(CFG.base+path);
  return parseIndex(html,prefix);});}
function catPath(cat,page){let p=cat.path;
 if(p.indexOf('{page}')>=0)return p.replace('{page}',String(page));
 if(page<=1)return p;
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
 async home(){const items=await listFromPath(CFG.homePath);
  return {categories:CFG.cats.map(function(c){return {id:c.id,name:c.name};}),items:items.slice(0,36),hasMore:false};},
 async category(arg){const page=Math.max(1,Number(arg&&arg.page)||1);let cid=String((arg&&arg.id)||CFG.cats[0].id);
  const f=(arg&&Array.isArray(arg.filters))?arg.filters.map(String):[];
  if(cid==='__filter'||f.length){const hit=f.filter(function(x){return CFG.cats.some(function(c){return c.id===x;});})[0];if(hit)cid=hit;else if(cid==='__filter')cid=CFG.cats[0].id;}
  const cat=CFG.cats.filter(function(c){return c.id===cid;})[0]||CFG.cats[0];
  if(cat.id==='actors'||cat.id==='tag'){
   const all=await indexFromPath(cat.path,cat.path);
   const items=all.slice((page-1)*36,page*36);
   if(!items.length&&page===1)throw host.error('E_PARSE',CFG.name+' 该分类暂无内容，换个分类试试');
   return {items:items,page:page,hasMore:page*36<all.length,nextOffset:page+1};}
  if(cat.id==='latest'){
   // 源站没有 /latest/ 页面（404）；search-index.json 为全站按发布时间倒序（与首页顺序一致），最新分类改走索引分页
   const items=await cached('latest:'+page,async function(){
    const text=await getText(CFG.base+'/search-index.json');
    let arr=[];try{arr=JSON.parse(text);}catch(e){}
    const out=[];
    (Array.isArray(arr)?arr:[]).forEach(function(row){
     if(!Array.isArray(row)||!row[0])return;
     out.push({id:'/v/'+row[0]+'/',title:clean(row[1]).slice(0,90),cover:'',author:clean(row[2]||''),
      desc:'',tags:Array.isArray(row[3])?row[3].slice(0,4):[],remarks:row[4]?('时长 '+row[4]):'正片'});});
    return {slice:out.slice((page-1)*36,page*36),total:out.length};});
   if(!items.slice.length&&page===1)throw host.error('E_PARSE',CFG.name+' 该分类暂无内容，换个分类试试');
   return {items:items.slice,page:page,hasMore:page*36<items.total,nextOffset:page+1};}
  const items=await listFromPath(catPath(cat,page));
  if(!items.length&&page===1)throw host.error('E_PARSE',CFG.name+' 该分类暂无内容，换个分类试试');
  return {items:items,page:page,hasMore:items.length>=12,nextOffset:page+1};},
 async search(arg){const page=Math.max(1,Number(arg&&arg.page)||1);const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return {items:[],page:page,hasMore:false};
  if(CFG.mode==='tangxin'){
   const items=await cached('search:'+kw+':'+page,async function(){
    const text=await getText(CFG.base+'/search-index.json');
    let arr=[];try{arr=JSON.parse(text);}catch(e){}
    const out=[];
    (Array.isArray(arr)?arr:[]).forEach(function(row){
     if(!Array.isArray(row)||!row[0])return;
     const hay=String(row[1]||'')+' '+String(row[2]||'')+' '+(Array.isArray(row[3])?row[3].join(' '):'');
     if(hay.indexOf(kw)<0)return;
     out.push({id:'/v/'+row[0]+'/',title:clean(row[1]).slice(0,90),cover:'',author:clean(row[2]||''),
      desc:'',tags:Array.isArray(row[3])?row[3].slice(0,4):[],remarks:row[4]?('时长 '+row[4]):'正片'});});
    return out.slice((page-1)*36,page*36);});
   if(!items.length&&page===1)throw host.error('E_PARSE',CFG.name+' 没搜到「'+kw+'」，换个关键词试试');
   return {items:items,page:page,hasMore:items.length>=36,nextOffset:page+1};}
  const path=CFG.searchPath.replace('{kw}',encodeURIComponent(kw)).replace('{page}',String(page));
  const items=await listFromPath(path);
  if(!items.length&&page===1)throw host.error('E_PARSE',CFG.name+' 没搜到「'+kw+'」，换个关键词试试');
  return {items:items,page:page,hasMore:items.length>=12,nextOffset:page+1};},
 async detail(arg){const id=String((arg&&arg.id)||'').trim();if(!id)throw host.error('E_PARSE',CFG.name+' 详情参数无效');
  if(id.indexOf('/a/')===0||id.indexOf('/tag/')===0){
   const isActor=id.indexOf('/a/')===0;
   let iname='';try{iname=decodeURIComponent(id.replace(/^\/(a|tag)\//,'').replace(/\/$/,''));}catch(e){iname=id;}
   // 全量索引过滤：search-index.json 含全站视频（标题/演员/标签），标签/演员部数与索引页一致，
   // 按500部拆多条线路，全部可到达，不再只续载前12页约288部。
   let vids=[];
   try{
    const text=await getText(CFG.base+'/search-index.json');
    let arr=[];try{arr=JSON.parse(text);}catch(e){}
    (Array.isArray(arr)?arr:[]).forEach(function(row){
     if(!Array.isArray(row)||!row[0])return;
     const hit=isActor?(clean(row[2]||'')===iname)
       :(Array.isArray(row[3])&&row[3].some(function(t){return clean(t)===iname;}));
     if(hit)vids.push({id:'/v/'+row[0]+'/',title:clean(row[1]).slice(0,90),cover:''});});
   }catch(e){vids=[];}
   if(!vids.length){
    // 索引拉不到时兜底：抓详情页+续载12页
    const ihtml=await fetchDetailHtml(id);
    vids=parseList(ihtml,CFG.base+id);
    const seenV={};vids.forEach(function(v){seenV[v.id]=1;});
    for(let pg=2;pg<=12;pg++){
     let more=[];try{const ph=await fetchDetailHtml(id.replace(/\/?$/,'/')+pg+'/');
      more=parseList(ph,CFG.base+id);}catch(e){break;}
     let added=0;more.forEach(function(v){if(!seenV[v.id]){seenV[v.id]=1;vids.push(v);added++;}});
     if(!added)break;}
   }
   if(!vids.length)throw host.error('E_PARSE',CFG.name+' 该'+(isActor?'演员':'标签')+'暂无公开视频，换一个试试');
   const PER=500,lines=[];
   for(let s0=0;s0<vids.length;s0+=PER){
    const chunk=vids.slice(s0,s0+PER);
    lines.push({name:(isActor?'演员作品 ':'标签作品 ')+'第'+(s0+1)+'-'+(s0+chunk.length)+'部/共'+vids.length+'部 '+VER,
     episodes:chunk.map(function(v,i){return {id:v.id+'#0',name:(s0+i+1)+'. '+v.title.slice(0,36)};})});}
   const idesc=[(isActor?'演员':'标签')+'「'+iname+'」共 '+vids.length+' 部，按每500部拆 '+lines.length+' 条线路，全部可点播（选线路看区间，点哪集播哪部）。',
    '线路名带 '+VER+' 才是新版；播放内核保持「自动」'].join('\n\n');
   return {title:iname,cover:(vids[0]&&vids[0].cover)||'',
    coverHeaders:(vids[0]&&vids[0].cover)?{'User-Agent':UA,'Referer':CFG.base+'/'}:undefined,
    author:'',description:idesc,desc:idesc,tags:[],totalEps:vids.length,
    episodeLabel:'共'+vids.length+'部',lines:lines};}
  const html=await fetchDetailHtml(id);
  const title=pageTitle(html).replace(new RegExp('\\s*[-_|]\\s*'+CFG.name+'.*$'),'').slice(0,90)||id;
  let cover=metaContent(html,'og:image');cover=cover?absolutize(cover,CFG.base+id):'';if(badPort(cover))cover='';
  const desc=[metaContent(html,'og:description').slice(0,600),'线路名带 '+VER+' 才是新版；播放内核保持「自动」'].filter(Boolean).join('\n\n');
  let episodes=[];
  if(CFG.mode==='maccmsHtml'){
   const vodId=(id.match(/\/vod\/play\/id\/(\d+)\//)||[])[1]||'';
   const seen={};const re=/href=["']([^"']*\/vod\/play\/id\/\d+\/sid\/\d+\/nid\/\d+\.html)["']/gi;let m;
   while((m=re.exec(html))!==null){const href=m[1];if(seen[href])continue;if(vodId&&href.indexOf('/vod/play/id/'+vodId+'/')<0)continue;seen[href]=1;
    const nid=Number((href.match(/nid\/(\d+)/)||[])[1])||episodes.length+1;
    episodes.push({id:href,name:'第'+nid+'集',nid:nid});}
   episodes.sort(function(a,b){return a.nid-b.nid;});
   if(!episodes.length)episodes=[{id:id,name:'正片'}];
   episodes=episodes.map(function(e){return {id:e.id,name:episodes.length>1?e.name:'正片'};});
  }else if(CFG.mode==='chaoduan'){
   const dramaId=(html.match(/data-drama-id="(\d+)"/)||[])[1]||'';
   const seqs=[];const seen={};const re=/data-seq="(\d+)"/g;let m;
   while((m=re.exec(html))!==null){if(!seen[m[1]]){seen[m[1]]=1;seqs.push(Number(m[1]));}}
   seqs.sort(function(a,b){return a-b;});
   const free=seqs.filter(function(s){return s<=2;});
   episodes=(free.length?free:[1]).map(function(s){return {id:dramaId+':'+s,name:'第'+s+'集（游客免费）'};});
  }else{
   const streams=extractStreams(html);
   if(!streams.length)throw host.error('E_PARSE',CFG.name+' 该内容暂无公开播放地址，换一部试试');
   episodes=streams.slice(0,12).map(function(u,i){return {id:id+'#'+i,name:streams.length>1?('第'+(i+1)+'段'):'正片'};});
  }
  return {title:title,cover:cover,coverHeaders:cover?{'User-Agent':UA,'Referer':CFG.base+'/'}:undefined,
   author:'',description:desc.slice(0,800),desc:desc,tags:[],totalEps:episodes.length,
   episodeLabel:episodes.length>1?('共'+episodes.length+'集'):'正片',
   lines:[{name:'线路1·公开线路·'+episodes.length+'集 '+VER,episodes:episodes}]};},
 async play(arg){const raw=String((arg&&(arg.episodeId||arg.id))||'');
  if(CFG.mode==='chaoduan'){
   const p=raw.split(':');const dramaId=p[0],seq=Number(p[1])||1;
   let view='';const hex='0123456789abcdef';
   for(let i=0;i<32;i++)view+=hex[Math.floor(Math.random()*16)];
   const r=await httpText(CFG.base+'/api/play',{method:'POST',
    headers:{'Content-Type':'application/json','Accept':'application/json'},
    body:JSON.stringify({drama_id:Number(dramaId),seq:seq,view:view})});
   let j=null;try{j=JSON.parse(r.body);}catch(e){}
   if(!j||!j.ok||!j.src)throw host.error('E_PARSE',CFG.name+' 游客免费集数已用完或需登录，插件只播公开免费集');
   const setCookie=String((r.headers&&(r.headers['set-cookie']||r.headers['Set-Cookie']))||'');
   const cookiePair=setCookie.split(';')[0];
   const cookies={};if(cookiePair&&cookiePair.indexOf('=')>0){const kv=cookiePair.split('=');cookies[kv[0].trim()]=kv.slice(1).join('=').trim();}
   const playlistUrl=absolutize(j.src,CFG.base+'/');
   const manifest=await inlinePlaylist(playlistUrl,cookies);
   return {streams:[{name:'线路1·游客免费 '+VER,url:CFG.base+'/',format:'hls',hlsManifest:manifest,
    headers:{'User-Agent':UA,'Referer':CFG.base+'/','Accept':'*/*'}}]};
  }
  if(CFG.mode==='maccmsHtml'){
   const html=await getText(CFG.base+raw);
   const u=playerUrl(html)||extractStreams(html)[0]||'';
   if(!u)throw host.error('E_PARSE',CFG.name+' 未解析到播放地址，换一部试试');
   return {streams:[await streamFromUrl(absolutize(u,CFG.base+raw),'线路1·公开线路')]};
  }
  const hashIdx=raw.lastIndexOf('#');const id=hashIdx>0?raw.slice(0,hashIdx):raw;
  const idx=hashIdx>0?Number(raw.slice(hashIdx+1))||0:0;
  const html=await getText(CFG.base+id);
  const streams=extractStreams(html);
  if(!streams.length)throw host.error('E_PARSE',CFG.name+' 未解析到播放地址，换一部试试');
  const order=[idx].concat(streams.map(function(_,i){return i;}).filter(function(i){return i!==idx;}));
  const out=[],fails=[];
  for(let oi=0;oi<order.length&&out.length<2;oi++){
   try{out.push(await streamFromUrl(streams[order[oi]],'线路'+(out.length+1)+'·公开线路'));}
   catch(e){fails.push(String((e&&e.message)||e).slice(0,50));}}
  if(out.length)return {streams:out};
  throw host.error('E_NETWORK',CFG.name+' 解析失败（'+fails.join('、')+'），稍后再试');}
};
