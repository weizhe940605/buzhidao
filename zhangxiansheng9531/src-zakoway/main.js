// 扎口动漫 v1.0.1（i短剧 idj1 版，天天更新）
// 扎口动漫（Bangumi 公开目录 + girigiri 公开线路）：最新更新/日番/本周新番/Bangumi排行榜、搜索、多线路选集 HLS，列表实时拉取天天更新。R-18 条目已过滤；girigiri 站内搜索需验证未绕。播放内核保持自动；详情线路名带 v1.0.1 才是新版。
// 列表/详情实时拉取（缓存最多 10 分钟，失败回退上次成功结果）；播放时现解析地址。
// 只播公开内容，不绕登录/人机验证/年龄门，不破解付费/VIP/DRM/签名。播放内核保持「自动」；详情线路名带 v1.0.1 才是新版。
const NAME = '扎口动漫';
const SLUG = 'zakoway';
const SITE = 'https://bg.girigirilove.com';

const VER = 'v1.0.1';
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
async function verifiedStream(url,label,ref){const st=await streamFromUrl(url,label,ref);
 if(st.url&&/\.m3u8(\?|#|$)/i.test(st.url)){
  const chk=await httpText(st.url,{timeout:12000,headers:streamHeaders(ref)});
  if(chk.status===403)return st; // CDN 防热链 403 时仍交播放器试
  if(chk.status<200||chk.status>=400||chk.body.indexOf('#EXTM3U')!==0)
   throw new Error('清单不可达 HTTP '+chk.status);}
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

const BGM='https://bgmapi.anibt.net';
const CATS=[{id:'latest',name:'最新更新'},{id:'show',name:'日番'},
 {id:'calendar',name:'本周新番'},{id:'rank',name:'Bangumi排行榜'}];
function b64decode(s){const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
 let out='',buf=0,bits=0;
 for(let i=0;i<s.length;i++){const c=s.charAt(i);if(c==='=')break;
  const v=chars.indexOf(c);if(v<0)continue;
  buf=(buf<<6)|v;bits+=6;
  if(bits>=8){bits-=8;out+=String.fromCharCode((buf>>bits)&255);}}
 return out;}
function parseGiriCards(html){const out=[],seen={};
 const re=/<a[^>]*class="public-list-exp" href="\/(GV\d+)\/" title="([^"]*)">([\s\S]*?)<\/a>/g;let m;
 while((m=re.exec(html))!==null){if(seen[m[1]])continue;
  const rating=clean((m[3].match(/public-prt[^>]*>([^<]*)</)||[])[1]||'');
  if(rating==='R-18')continue;
  seen[m[1]]=1;
  const cover=(m[3].match(/data-src="([^"]+)"/)||[])[1]||'';
  const state=clean((m[3].match(/public-list-prb[^>]*>([^<]*)</)||[])[1]||'');
  out.push(mkItem('gv|'+m[1],m[2],cover,(state||'')+(rating?' · '+rating:''),'',[],''));}
 if(out.length)return out;
 const re2=/<a[^>]+href="\/(GV\d+)\/"[^>]*>([\s\S]*?)<\/a>/g;
 while((m=re2.exec(html))!==null){if(seen[m[1]])continue;
  const t=clean(m[2]);if(!t||t.length>40||t.indexOf('R-18')>=0)continue;
  seen[m[1]]=1;out.push(mkItem('gv|'+m[1],t,'','','',[],''));}
 return out;}
async function giriList(url,page){const items=await cached('list:'+url,async function(){
  return parseGiriCards(await getHtml(url));});
 return{items:items,page:page,hasMore:items.length>=40};}
async function bgmJson(path){const r=await httpText(BGM+path,
 {headers:{'User-Agent':UA,'Accept':'application/json','Referer':SITE+'/'}});
 if(r.status===429)throw host.error('E_NETWORK',NAME+' Bangumi 接口限流（HTTP 429），稍后再试');
 if(r.status<200||r.status>=300)throw host.error('E_NETWORK',NAME+' Bangumi 接口失败（HTTP '+r.status+'）');
 return JSON.parse(r.body);}
function bgmItem(s,remark){const img=(s.images&&(s.images.large||s.images.common))||'';
 return mkItem('bgm|'+(s.name_cn||s.name||''),s.name_cn||s.name||'',img,
  remark||(s.air_date||s.date||''),'',s.rating&&s.rating.score?['评分'+s.rating.score]:[],
  s.summary||'');}
function normTitle(t){return clean(t).toLowerCase().replace(/[\s·・:：!！?？\-—_~～'"“”‘’()（）\[\]【】]/g,'');}
async function giriIndex(){return cached('giri-index',async function(){
 const pages=[SITE+'/',SITE+'/show/2-----------/',SITE+'/show/2--------2---/'];
 const map={};
 for(let i=0;i<pages.length;i++){try{
   parseGiriCards(await getHtml(pages[i])).forEach(function(it){
    const k=normTitle(it.title);if(k&&!map[k])map[k]=it.id;});
  }catch(e){}}
 return map;});}
async function resolveGv(idArg){
 if(idArg.indexOf('gv|')===0)return idArg.slice(3);
 const title=idArg.indexOf('bgm|')===0?idArg.slice(4):idArg;
 const map=await giriIndex();const k=normTitle(title);
 if(map[k])return map[k].slice(3);
 const keys=Object.keys(map);
 for(let i=0;i<keys.length;i++){
  if(keys[i].indexOf(k)>=0||k.indexOf(keys[i])>=0)return map[keys[i]].slice(3);}
 throw host.error('E_PARSE',NAME+' girigiri 近期列表未收录「'+title+'」（站内搜索需数字验证，未绕过），换一部试试');}
function parseDetail(html,gv){
 const names=[];let m;
 const nre=/anthology-tab[\s\S]*?<\/div><\/div>/;
 const tabBlock=(html.match(nre)||[])[0]||'';
 const tre=/<a class="swiper-slide">([\s\S]*?)<\/a>/g;
 while((m=tre.exec(tabBlock))!==null)names.push(clean(m[1]).replace(/\d+$/,'').trim());
 const groups={},order=[];
 const ere=new RegExp('href="/play'+gv+'-(\\d+)-(\\d+)/"[^>]*>([\\s\\S]*?)</a>','g');
 while((m=ere.exec(html))!==null){const sid=m[1],nid=Number(m[2]),label=clean(m[3]);
  if(!groups[sid]){groups[sid]={};order.push(sid);}
  if(!groups[sid][nid])groups[sid][nid]=label;}
 return order.map(function(sid){
  const nids=Object.keys(groups[sid]).map(Number).sort(function(a,b){return a-b;});
  return{sid:sid,name:names[Number(sid)-1]||('线路'+sid),
   eps:nids.map(function(nid){return{nid:nid,label:groups[sid][nid]};})};})
  .filter(function(l){return l.eps.length;});}
async function tryPlay(gv,sid,nid){const ref=SITE+'/'+gv+'/';
 const html=await getHtml(SITE+'/play'+gv+'-'+sid+'-'+nid+'/',ref);
 const urls=(html.match(/https?:\\?\/\\?\/[^\s'"<>]+\.(?:m3u8|mp4)[^\s'"<>]*/g)||[])
  .map(function(u){return u.replace(/\\\//g,'/').replace(/&amp;/g,'&');});
 const tok=(html.match(/"url":"([A-Za-z0-9+/=%_-]{40,})"/)||[])[1];
 if(tok){try{const dec=decodeURIComponent(b64decode(tok));
   if(/^https?:\/\//.test(dec))urls.unshift(dec);}catch(e){}}
 let lastErr=null;
 for(let i=0;i<urls.length;i++){try{
   return await verifiedStream(urls[i],'线路'+sid+'·直连',ref);
  }catch(e){lastErr=e;}}
 throw lastErr||new Error('播放页无公开直链');}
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
export default{
 async home(){const r=await giriList(SITE+'/',1);
  return{categories:CATS.map(function(c){return{id:c.id,name:c.name};}),items:r.items,hasMore:false};},
 async category(arg){const page=pageArg(arg);const cid=catArg(arg,CATS,'latest');
  let r;
  if(cid==='latest'){r=await giriList(SITE+'/',1);r.hasMore=false;}
  else if(cid==='show'){r=await giriList(SITE+'/show/2--------'+page+'---/',page);}
  else if(cid==='calendar'){
   const items=await cached('bgm-calendar',async function(){
    const data=await bgmJson('/calendar');const out=[],seen={};
    (Array.isArray(data)?data:[]).forEach(function(day){
     (day.items||[]).forEach(function(s){if(seen[s.id])return;seen[s.id]=1;
      out.push(bgmItem(s,(day.weekday&&day.weekday.cn||'')+(s.air_date?' · '+s.air_date:'')));});});
    return out;});
   r={items:items,page:page,hasMore:false};}
  else{
   const items=await cached('bgm-rank:'+page,async function(){
    const data=await bgmJson('/v0/subjects?type=2&sort=rank&limit=30&offset='+((page-1)*30));
    return (data.data||[]).filter(function(s){return !s.nsfw;}).map(function(s){
     return bgmItem(s,(s.date||'')+(s.rating&&s.rating.score?' · 评分'+s.rating.score:''));});});
   r={items:items,page:page,hasMore:items.length>=30};}
  if(!r.items.length)throw host.error('E_PARSE',NAME+' 该分类暂时打不开，换个分类试试');
  return r;},
 async search(arg){const page=pageArg(arg);const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  const items=await cached('search:'+kw,async function(){
   const data=await bgmJson('/search/subject/'+encodeURIComponent(kw)+'?type=2&responseGroup=small&max_results=20');
   return (data.list||[]).map(function(s){return bgmItem(s,s.air_date||'');});});
  if(!items.length&&page===1)throw host.error('E_PARSE',NAME+' 没搜到「'+kw+'」，换个关键词试试');
  return{items:items,page:page,hasMore:false};},
 async detail(arg){const idArg=String((arg&&arg.id)||'').trim();
  const gv=await resolveGv(idArg);
  const html=await cached('detail:'+gv,async function(){return getHtml(SITE+'/'+gv+'/');});
  const title=clean((html.match(/<title>([^<]+)<\/title>/)||[])[1]||gv)
   .replace(/_日番.*$/,'').replace(/ - girigiri.*$/,'');
  const cover=((html.match(/property="og:image" content="([^"]+)"/)||[])[1]||'').replace(/&amp;/g,'&');
  const groups=parseDetail(html,gv);
  if(!groups.length)throw host.error('E_PARSE',NAME+' 详情无选集，换一部试试');
  const lines=groups.slice(0,8).map(function(g){return{
   name:g.name+' '+VER,
   episodes:g.eps.map(function(ep,ei){return{
    id:epId([gv,g.sid,ep.nid,ei]),
    name:g.eps.length>1?('第'+(ei+1)+'集'+(ep.label&&ep.label!==String(ei+1)?' '+ep.label:'')):(ep.label||'正片')};})};});
  return detailOut(title,cover,'共'+lines.length+'条线路（繁中/简中）；某线不可达时播放会自动换其它线同集。R-18 条目已过滤。线路名带 '+VER+' 才是新版；播放内核保持「自动」',[],lines);},
 async play(arg){const parts=parseEpId(String((arg&&(arg.episodeId||arg.id))||''));
  const gv=parts[0],sid=parts[1],nid=parts[2],ei=Number(parts[3])||0;
  try{return{streams:[await tryPlay(gv,sid,nid)]};}
  catch(e1){
   const html=await getHtml(SITE+'/'+gv+'/');
   const groups=parseDetail(html,gv);let lastErr=e1,tried=0;
   for(let li=0;li<groups.length&&tried<4;li++){
    const g=groups[li];if(g.sid===sid)continue;
    const ep=g.eps[ei]||g.eps[0];if(!ep)continue;tried++;
    try{return{streams:[await tryPlay(gv,g.sid,ep.nid)]};}
    catch(e){lastErr=e;}}
   throw host.error('E_NETWORK',NAME+' 该集暂无可达公开播放地址（'+String(lastErr&&lastErr.message||lastErr).slice(0,60)+'），换一集或换线路试试');}}
};
