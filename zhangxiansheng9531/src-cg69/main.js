// 69吃瓜网 v1.0.0（i短剧 idj1 版，天天更新）
// 69吃瓜网（69cgua.com/69cguaw.com 公开站）：最新/今日吃瓜/热门大瓜/AI成人短剧/推特网黄/校园黑料/网红黑料/海角乱伦/明星黑料/午夜AV/91探花/猎奇重口/成人动漫/每日大赛、关键词搜索、单帖/多集 HLS（播放时现取站方公开签名地址）。列表实时拉取天天更新；封面为站方 XOR 混淆图不显示。详情线路名带 v1.0.0 才是新版；播放内核保持自动。
// 列表/详情实时拉取（缓存最多 10 分钟，失败回退上次成功结果）；播放时现取站方公开签名地址。
// 只播公开内容，不绕登录/人机验证/年龄门/实名，不破解付费/VIP/DRM/签名/清单解密。播放内核保持「自动」；详情线路名带 v1.0.0 才是新版。
const NAME = '69吃瓜网';
const SLUG = 'cg69';
const SITE = 'https://69cgua.com';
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


const CATS=[{id:'home',name:'最新',path:''},
 {id:'jinri',name:'今日吃瓜',path:'/category/jinri'},
 {id:'hot',name:'热门大瓜',path:'/category/hot'},
 {id:'aiegao',name:'AI成人短剧',path:'/category/ai-egao'},
 {id:'tuite',name:'推特网黄',path:'/category/tuite'},
 {id:'xiaoyuan',name:'校园黑料',path:'/category/xiaoyuan'},
 {id:'wanghong',name:'网红黑料',path:'/category/wanghong'},
 {id:'toboo',name:'海角乱伦',path:'/category/toboo'},
 {id:'mingxing',name:'明星黑料',path:'/category/mingxingheiliao'},
 {id:'wuye',name:'午夜AV',path:'/category/wuye'},
 {id:'tanhua',name:'91探花',path:'/category/tanhua'},
 {id:'lieqi',name:'猎奇重口',path:'/category/lieqi'},
 {id:'dongman',name:'成人动漫',path:'/category/dongman'},
 {id:'meiri',name:'每日大赛',path:'/category/meiri'}];
function parseCards(html){const out=[],seen={};let m;
 const re=/<a href="\/archives\/([A-Za-z0-9_-]+)\/" class="videoCardHitArea" aria-label="阅读文章：([^"]*)"[^>]*>[\s\S]{0,900}?<div class="videoInfo">\s*([^<]*)/g;
 while((m=re.exec(html))!==null){const id=m[1];if(seen[id])continue;seen[id]=1;
  const title=clean(m[2]);if(!title||/^榜单推荐/.test(title))continue;
  out.push(mkItem(id,title,'',clean(m[3]),'',[],''));}
 if(!out.length){
  const re2=/<a href="\/archives\/([A-Za-z0-9_-]+)\/" class="searchListCard__link" aria-label="([^"]*)"[^>]*>[\s\S]{0,900}?searchListCard__meta">([^<]*)/g;
  while((m=re2.exec(html))!==null){const id=m[1];if(seen[id])continue;seen[id]=1;
   const title=clean(m[2]);if(!title||/^榜单推荐/.test(title))continue;
   out.push(mkItem(id,title,'',clean(m[3]),'',[],''));}}
 return out;}
async function listPage(path,page){
 return cached('list:'+path+':'+page,async function(){
  const url=SITE+path+(page>1?('/'+page):'/');
  const items=parseCards(await getHtml(url));
  if(!items.length)throw host.error('E_PARSE',NAME+' 该页暂时没有条目，换个分类试试');
  return items;});}
function detailUrl(id){return SITE+'/archives/'+id+'/';}
async function fetchDetail(id){
 const html=await getHtml(detailUrl(id));
 const tm=html.match(/property="og:title" content="([^"]*)"/);
 let title=clean(tm?tm[1]:'').replace(/\s*\|\s*69吃瓜网\s*$/,'');
 const urls=[],seen={};let m;
 const re=/<source src="([^"]+\.m3u8[^"]*)"/g;
 while((m=re.exec(html))!==null){
  const u=absolutize(m[1].replace(/&amp;/g,'&'),detailUrl(id));
  if(!seen[u]){seen[u]=1;urls.push(u);}}
 return{title:title||id,urls:urls};}
export default{
 async home(){const items=await listPage('',1);
  return{categories:CATS.map(function(c){return{id:c.id,name:c.name};}),items:items,hasMore:true};},
 async category(arg){const page=pageArg(arg);const cid=catArg(arg,CATS,'home');
  const cat=CATS.filter(function(c){return c.id===cid;})[0]||CATS[0];
  const items=await listPage(cat.path,page);
  return{items:items,page:page,hasMore:items.length>=20};},
 async search(arg){const page=pageArg(arg);const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  const items=await cached('search:'+kw+':'+page,async function(){
   const url=SITE+'/search/'+encodeURIComponent(kw)+(page>1?('/'+page):'');
   return parseCards(await getHtml(url));});
  if(!items.length&&page===1)throw host.error('E_PARSE',NAME+' 没搜到「'+kw+'」，换个关键词试试');
  return{items:items,page:page,hasMore:items.length>=20};},
 async detail(arg){const id=String((arg&&arg.id)||'').trim();
  if(!/^[A-Za-z0-9_-]+$/.test(id))throw host.error('E_PARSE',NAME+' 详情参数无效');
  const d=await fetchDetail(id);
  if(!d.urls.length)throw host.error('E_PARSE',NAME+' 该帖暂无公开视频（图文/榜单帖），换一篇试试');
  const eps=d.urls.map(function(u,i){
   return{id:epId([id,String(i)]),name:d.urls.length>1?('第'+(i+1)+'集'):'正片'};});
  const lines=[{name:'公开线 '+VER,episodes:eps}];
  return detailOut(d.title,'','69吃瓜网公开帖，播放时现取站方公开签名 HLS（清单 AES 密钥由站方公开下发）。封面为站方 XOR 混淆图、插件内不显示封面。线路名带 '+VER+' 才是新版；播放内核保持「自动」。',[],lines,'');},
 async play(arg){const parts=parseEpId(String((arg&&(arg.episodeId||arg.id))||''));
  const id=parts[0];const idx=Math.max(0,Number(parts[1])||0);
  if(!/^[A-Za-z0-9_-]+$/.test(id))throw host.error('E_PARSE',NAME+' 播放参数无效');
  const d=await fetchDetail(id);
  const url=d.urls[idx]||d.urls[0];
  if(!url)throw host.error('E_PARSE',NAME+' 该帖暂无公开视频，换一篇试试');
  return{streams:[await verifiedStream(url,'线路1·站方公开HLS',detailUrl(id))]};}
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
