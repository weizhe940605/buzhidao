// TwiXive API版 v1.0.0（i短剧 idj1 版，成人源，实时拉取天天更新）
// TwiXive API版（api.twixive.net + twixive.net 公开站，成人源）：最新/24小时/3天/7天排行、热门、作者榜（点开看作者全部视频），搜索支持 X 帖子链接、视频ID精确查询与 @用户名，播放经 API 现解析 MP4 直链，列表实时拉取天天更新。只播公开内容，不绕登录/付费。播放内核保持自动；详情线路名带 v1.0.0 才是新版。
// 只播公开免费内容，不绕登录/人机验证/年龄门，不破解付费/VIP/DRM/私有签名。
const NAME = 'TwiXive API版';
const SLUG = 'twixiveapi';
const SITE = 'https://twixive.net';

const VER = 'v1.0.0';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const TTL = 10 * 60 * 1000;
function clean(s){return String(s===undefined||s===null?'':s).replace(/<[^>]+>/g,' ')
 .replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"')
 .replace(/&#0?39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>')
 .replace(/&#(\d+);/g,function(_,n){return String.fromCharCode(Number(n));})
 .replace(/\\u([0-9a-fA-F]{4})/g,function(_,h){return String.fromCharCode(parseInt(h,16));})
 .replace(/\s+/g,' ').trim();}
function qs(o){const p=[];Object.keys(o).forEach(function(k){
 if(o[k]!==undefined&&o[k]!==null&&o[k]!=='')p.push(encodeURIComponent(k)+'='+encodeURIComponent(o[k]));});
 return p.join('&');}
function cacheKey(s){let h=5381;const str=SLUG+String(s);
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
async function streamFromUrl(url,label,ref){url=String(url||'').trim().replace(/\\\//g,'/').replace(/&amp;/g,'&');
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

// 网络兜底：直连抛错/403/429/5xx 时依次试 www 镜像、corsproxy.link、api.corsproxy.link 转发；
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

const API='https://api.twixive.net';
const CATS=[{id:'new',name:'最新',path:'/new'},
 {id:'24h',name:'24小时榜',path:'/ranking/24h'},
 {id:'3days',name:'3天榜',path:'/ranking/3days'},
 {id:'7days',name:'7天榜',path:'/ranking/7days'},
 {id:'trend',name:'热门',path:'/trend/videos'},
 {id:'authors',name:'作者榜'}];
function parseItems(html){
 const t=html.replace(/\\"/g,'"').replace(/\\\\/g,'\\');
 const items=[],seen={};
 const re=/"video":\{"id":"(\d+)","postId":"(\d+)","url":"([^"]+)","thumbnail":"([^"]*)","width":(\d+),"height":(\d+),"createdAt":"([^"]*)","author":\{"id":"\d+","username":"([^"]*)","name":"([^"]*)"/g;
 let m;
 while((m=re.exec(t))!==null){
  if(seen[m[1]])continue;seen[m[1]]=1;
  const it=mkItem(m[1],(clean(m[9])||m[8])+' @'+m[8],m[4].replace(/\\\//g,'/'),
   '1集 · '+m[5]+'x'+m[6],'@'+m[8],[],'');
  it._url=m[3].replace(/\\\//g,'/');it._post=m[2];it._username=m[8];it._name=clean(m[9]);
  items.push(it);
  if(items.length>=50)break;}
 return items;}
function pub(items,page){
 return{items:items.map(function(it){const c=Object.assign({},it);
  delete c._url;delete c._post;delete c._username;delete c._name;return c;}),
  page:page,hasMore:false};}
async function listCat(cat){
 const items=await cached('cat:'+cat.id,async function(){
  return parseItems(await getHtml(SITE+cat.path));});
 items.forEach(function(it){cacheWrite('item:'+it.id,it);});
 return items;}
async function allLists(){
 let all=[];
 for(let i=0;i<CATS.length;i++){if(CATS[i].path)all=all.concat(await listCat(CATS[i]));}
 return all;}
async function authorBoard(){
 return cached('authors',async function(){
  const all=await allLists();const byUser={};const order=[];
  all.forEach(function(it){
   if(!it._username)return;
   if(!byUser[it._username]){byUser[it._username]={username:it._username,
    name:it._name||it._username,cover:it.cover,count:0,seen:{}};order.push(it._username);}
   const a=byUser[it._username];
   if(!a.seen[it.id]){a.seen[it.id]=1;a.count++;}});
  return order.map(function(u){const a=byUser[u];delete a.seen;return a;})
   .sort(function(x,y){return y.count-x.count;});});}
function authorItem(a){
 return mkItem('user:'+a.username,a.name+' @'+a.username,a.cover||'',
  '作者榜 · 榜单内'+a.count+'部（点开看作者全部）','@'+a.username,[],'');}
async function apiVideo(id){
 const r=await httpText(API+'/api/videos/'+id,{headers:{'User-Agent':UA,
  'Accept':'application/json','Origin':SITE,'Referer':SITE+'/'}});
 if(r.status===429)throw host.error('E_NETWORK',NAME+' 接口限流（HTTP 429），稍后再试');
 if(r.status<200||r.status>=300)return null;
 let d=null;try{d=JSON.parse(r.body);}catch(e){return null;}
 if(!d||!d.video||!d.video.url)return null;
 const u=d.user||{};
 const it=mkItem(d.video.id,(clean(u.name)||u.username||'X视频')+(u.username?' @'+u.username:''),
  d.video.thumbnail||'','1集',u.username?'@'+u.username:'',[],'');
 it._url=d.video.url;it._post=d.video.postId||'';it._username=u.username||'';
 cacheWrite('item:'+it.id,it);
 return it;}
async function findItem(id){
 const hit=cacheRead('item:'+id);
 if(hit&&Date.now()-hit.t<TTL)return hit.data;
 const all=await allLists();
 const f=all.filter(function(x){return x.id===id||x._post===id;})[0];
 if(f)return f;
 return apiVideo(id);}
async function userVideos(username){
 return cached('user:'+username,async function(){
  const html=await getHtml(SITE+'/user/'+encodeURIComponent(username));
  const t=html.replace(/\\"/g,'"').replace(/\\\\/g,'\\');
  const total=Number((t.match(/"totalCount":(\d+)/)||[])[1])||0;
  const vids=[],seen={};
  const re=/"id":"(\d+)","postId":"(\d+)","authorId":"\d+","url":"([^"]+)","thumbnail":"([^"]*)"(?:,"width":(\d+),"height":(\d+))?,"createdAt":"([^"]*)"/g;
  let m;
  while((m=re.exec(t))!==null){
   if(seen[m[1]])continue;seen[m[1]]=1;
   vids.push({id:m[1],post:m[2],url:m[3].replace(/\\\//g,'/'),
    cover:m[4].replace(/\\\//g,'/'),date:String(m[7]||'').slice(0,10)});
   if(vids.length>=50)break;}
  const nameM=t.match(/"username":"([^"]+)","name":"([^"]*)"/);
  return{videos:vids,total:total||vids.length,
   name:nameM?clean(nameM[2]):username};});}
export default{
 async home(){const items=await listCat(CATS[0]);
  if(!items.length)throw host.error('E_PARSE',NAME+' 最新暂时打不开，稍后再试');
  return{categories:CATS.map(function(c){return{id:c.id,name:c.name};}),
   items:pub(items,1).items,hasMore:false};},
 async category(arg){const page=pageArg(arg);const cid=catArg(arg,CATS,'new');
  const cat=CATS.filter(function(c){return c.id===cid;})[0]||CATS[0];
  if(cat.id==='authors'){
   const all=(await authorBoard()).map(authorItem);
   const items=all.slice((page-1)*36,page*36);
   if(!items.length&&page===1)throw host.error('E_PARSE',NAME+' 作者榜暂时打不开，稍后再试');
   return{items:items,page:page,hasMore:page*36<all.length,nextOffset:page+1};}
  if(page>1)return{items:[],page:page,hasMore:false};
  const items=await listCat(cat);
  if(!items.length)throw host.error('E_PARSE',NAME+' 该频道暂时打不开，换个频道试试');
  return pub(items,page);},
 async search(arg){const page=pageArg(arg);
  const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  const idm=kw.match(/status\/(\d{10,})/)||kw.match(/^(\d{10,})$/);
  if(idm){
   const it=await findItem(idm[1]);
   if(!it)throw host.error('E_PARSE',NAME+' 没解析到这个帖子/视频ID（帖子不在当前榜单内时本站无帖子查询接口），换个链接或视频ID试试');
   return pub([it],page);}
  const q=kw.toLowerCase().replace(/^@/,'');
  const board=await authorBoard();
  const hits=board.filter(function(a){
   return a.username.toLowerCase().indexOf(q)>=0||a.name.toLowerCase().indexOf(q)>=0;});
  if(hits.length)return{items:hits.map(authorItem),page:page,hasMore:false};
  if(/^[A-Za-z0-9_]{1,30}$/.test(q)){
   const uv=await userVideos(q);
   if(uv.videos.length)
    return{items:[authorItem({username:q,name:uv.name,cover:uv.videos[0].cover,
     count:uv.videos.length})],page:page,hasMore:false};}
  throw host.error('E_PARSE',NAME+' 没搜到「'+kw+'」，可粘贴 X 帖子链接/视频ID，或填 @用户名');},
 async detail(arg){const id=String((arg&&arg.id)||'').trim();
  if(id.indexOf('user:')===0){
   const username=id.slice(5);const uv=await userVideos(username);
   if(!uv.videos.length)
    throw host.error('E_PARSE',NAME+' 该作者暂无公开视频或用户名不存在，换一个试试');
   uv.videos.forEach(function(v){
    const it=mkItem(v.id,uv.name+' @'+username,v.cover,'1集','@'+username,[],'');
    it._url=v.url;it._post=v.post;it._username=username;
    cacheWrite('item:'+v.id,it);});
   const lines=[{name:'作者视频 共'+uv.videos.length+'部'+
     (uv.total>uv.videos.length?('（站内共'+uv.total+'部，本页载入'+uv.videos.length+'）'):'')+' '+VER,
    episodes:uv.videos.map(function(v,i){
     return{id:epId([v.id]),name:(i+1)+'. '+(v.date||'视频')};})}];
   return detailOut(uv.name+' @'+username,uv.videos[0].cover,
    '作者公开视频共 '+uv.videos.length+' 部可点播'+
    (uv.total>uv.videos.length?('（站内共 '+uv.total+' 部，本页载入前 '+uv.videos.length+' 部）'):'')+
    '。线路名带 '+VER+' 才是新版；播放内核保持「自动」',
    [],lines,'@'+username);}
  if(!/^\d+$/.test(id))throw host.error('E_PARSE',NAME+' 详情参数无效');
  const it=await findItem(id);
  if(!it)throw host.error('E_PARSE',NAME+' 内容已不在榜单中，返回列表重新进入');
  const lines=[{name:'线路1·API直连 '+VER,episodes:[{id:epId([it.id]),name:'正片'}]}];
  return detailOut(it.title,it.cover,
   'X 公开视频，播放时经 api.twixive.net 现解析直链。线路名带 '+VER+' 才是新版；播放内核保持「自动」',
   [],lines,it.author);},
 async play(arg){const parts=parseEpId(String((arg&&(arg.episodeId||arg.id))||''));
  const id=parts[0];
  if(!/^\d+$/.test(id||''))throw host.error('E_PARSE',NAME+' 播放参数无效');
  let it=null;
  try{it=await apiVideo(id);}catch(e){it=null;}
  if(!it)it=await findItem(id);
  if(!it||!it._url)throw host.error('E_NETWORK',NAME+' 暂无可播放地址，返回列表重新进入');
  const st=await streamFromUrl(it._url,'线路1·API直连',SITE+'/');
  st.headers={'User-Agent':UA,'Accept':'*/*'};
  return{streams:[st]};}
};
