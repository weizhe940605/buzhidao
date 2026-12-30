// CosXive v1.0.0（i短剧 idj1 版，成人源，实时拉取天天更新）
// CosXive（cosxive.net 公开站，成人源）：Trend 趋势/Ranking 24小时·3天·7天/New 最新/Cosplayer 作者，纯图片投稿已过滤只留视频卡，搜索填作者名/用户名，MP4 直链播放，列表实时拉取天天更新。只播公开内容，不绕登录/付费。播放内核保持自动；详情线路名带 v1.0.0 才是新版。
// 只播公开免费内容，不绕登录/人机验证/年龄门，不破解付费/VIP/DRM/私有签名。
const NAME = 'CosXive';
const SLUG = 'cosxive';
const SITE = 'https://cosxive.net';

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

const CATS=[{id:'trend',name:'Trend 趋势',view:'trend'},
 {id:'rank24',name:'Ranking 24小时',view:'ranking',period:'24h'},
 {id:'rank3',name:'Ranking 3天',view:'ranking',period:'3d'},
 {id:'rank7',name:'Ranking 7天',view:'ranking',period:'7d'},
 {id:'new',name:'New 最新',view:'new'},
 {id:'cosplayer',name:'Cosplayer 作者'}];
async function apiJson(url,ref){
 const r=await httpText(url,{headers:{'User-Agent':UA,'Accept':'application/json','Referer':ref||(SITE+'/')}});
 if(r.status===429)throw host.error('E_NETWORK',NAME+' 接口限流（HTTP 429），稍后再试');
 if(r.status<200||r.status>=300)throw host.error('E_NETWORK',NAME+' 请求失败（HTTP '+r.status+'），稍后再试');
 let d=null;try{d=JSON.parse(r.body);}catch(e){}
 if(!d)throw host.error('E_PARSE',NAME+' 接口返回异常，稍后再试');
 return d;}
function postNum(p){const m=String(p&&p.id||'').match(/(\d+)$/);return m?m[1]:'';}
function videoMedia(p){return (p&&Array.isArray(p.media)?p.media:[])
 .filter(function(m){return m&&m.mediaType==='video'&&m.sourceUrl;});}
function postItem(p){
 const vids=videoMedia(p);if(!vids.length)return null;
 const slug=p.cosplayerSlug||'';const num=postNum(p);if(!slug||!num)return null;
 const likes=Number(p.likeCount)||0;
 return mkItem(slug+'|'+num,
  (clean(p.cosplayerDisplayName)||p.cosplayerUsername||'CosXive')+(p.cosplayerUsername?' @'+p.cosplayerUsername:''),
  vids[0].thumbnailUrl||p.cosplayerAvatarUrl||'',
  '视频'+vids.length+'段'+(likes?' · ♥'+likes:''),
  p.cosplayerUsername?'@'+p.cosplayerUsername:'',[],'');}
async function listView(cat){
 return cached('view:'+cat.id,async function(){
  const q={media:'video'};if(cat.period)q.period=cat.period;
  if(cat.view==='ranking')q.sort='cosxive';
  const d=await apiJson(SITE+'/api/adult/snapshots/post/'+cat.view+'?'+qs(q),SITE+'/');
  const out=[],seen={};
  (Array.isArray(d.items)?d.items:[]).forEach(function(p){
   const it=postItem(p);if(it&&!seen[it.id]){seen[it.id]=1;out.push(it);}});
  return out.slice(0,200);});}
async function authorIndex(){
 return cached('cosplayers',async function(){
  const d=await apiJson(SITE+'/api/adult/cosplayers',SITE+'/cosplayers');
  const out=[];
  (Array.isArray(d.groups)?d.groups:[]).forEach(function(g){
   const c=g&&g.cosplayer;if(!c||!c.slug)return;
   const vp=(Array.isArray(g.posts)?g.posts:[]).filter(function(p){return videoMedia(p).length;}).length;
   out.push({slug:c.slug,name:clean(c.displayName)||c.username||c.slug,
    username:c.username||'',avatar:c.avatarUrl||'',videoPosts:vp});});
  return out;});}
function authorItem(a){
 return mkItem('author:'+a.slug,a.name+(a.username?' @'+a.username:''),a.avatar,
  '作者主页 · 近期视频帖'+a.videoPosts+'（点开看全部）',
  a.username?'@'+a.username:'',[],'');}
async function authorDetail(slug){
 return cached('author:'+slug,async function(){
  return apiJson(SITE+'/api/adult/cosplayers/'+encodeURIComponent(slug),SITE+'/cosplayers');});}
function authorVideoPosts(d){
 return (Array.isArray(d&&d.posts)?d.posts:[]).filter(function(p){return videoMedia(p).length;});}
export default{
 async home(){const items=await listView(CATS[0]);
  if(!items.length)throw host.error('E_PARSE',NAME+' 趋势暂时打不开，稍后再试');
  return{categories:CATS.map(function(c){return{id:c.id,name:c.name};}),
   items:items,hasMore:false};},
 async category(arg){const page=pageArg(arg);const cid=catArg(arg,CATS,'trend');
  const cat=CATS.filter(function(c){return c.id===cid;})[0]||CATS[0];
  if(cat.id==='cosplayer'){
   const all=(await authorIndex()).map(authorItem);
   const items=all.slice((page-1)*36,page*36);
   if(!items.length&&page===1)throw host.error('E_PARSE',NAME+' 作者索引暂时打不开，稍后再试');
   return{items:items,page:page,hasMore:page*36<all.length,nextOffset:page+1};}
  if(page>1)return{items:[],page:page,hasMore:false};
  const items=await listView(cat);
  if(!items.length)throw host.error('E_PARSE',NAME+' 该分类暂无视频投稿，换个分类试试');
  return{items:items,page:page,hasMore:false};},
 async search(arg){const page=pageArg(arg);
  const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  const q=kw.toLowerCase().replace(/^@/,'');
  const hits=(await authorIndex()).filter(function(a){
   return a.name.toLowerCase().indexOf(q)>=0||a.username.toLowerCase().indexOf(q)>=0;});
  const items=hits.map(authorItem);
  if(!items.length&&page===1)
   throw host.error('E_PARSE',NAME+' 没搜到作者「'+kw+'」，本站按作者名/用户名搜索，换个试试');
  return{items:items,page:page,hasMore:false};},
 async detail(arg){const id=String((arg&&arg.id)||'').trim();
  if(id.indexOf('author:')===0){
   const slug=id.slice(7);const d=await authorDetail(slug);
   const posts=authorVideoPosts(d);
   if(!posts.length)throw host.error('E_PARSE',NAME+' 该作者暂无公开视频投稿（纯图片投稿已过滤），换一个试试');
   const PER=500,lines=[];
   for(let s0=0;s0<posts.length;s0+=PER){
    const chunk=posts.slice(s0,s0+PER);
    lines.push({name:'作者视频 第'+(s0+1)+'-'+(s0+chunk.length)+'部/共'+posts.length+'部 '+VER,
     episodes:chunk.map(function(p,i){
      const date=String(p.providerPublishedAt||'').slice(0,10);
      return{id:epId([slug,postNum(p),'0']),
       name:(s0+i+1)+'. '+(date||'视频')+(Number(p.likeCount)?' ♥'+p.likeCount:'')};})});}
   const uname=(d.account&&d.account.username)||'';
   return detailOut((clean(d.displayName)||slug)+(uname?' @'+uname:''),
    d.avatarSourceUrl||'',
    '作者公开视频投稿共 '+posts.length+' 部可点播（纯图片投稿已过滤；作者页最多载入最近100帖）。线路名带 '+VER+' 才是新版；播放内核保持「自动」',
    [],lines,uname?'@'+uname:'');}
  const parts=id.split('|');const slug=parts[0],num=parts[1];
  if(!slug||!/^\d+$/.test(num||''))throw host.error('E_PARSE',NAME+' 详情参数无效');
  const d=await authorDetail(slug);
  const post=(Array.isArray(d.posts)?d.posts:[]).filter(function(p){return postNum(p)===num;})[0];
  if(!post||!videoMedia(post).length)
   throw host.error('E_PARSE',NAME+' 该投稿已不在作者最近100帖内，返回列表重新进入');
  const vids=videoMedia(post);const uname=(d.account&&d.account.username)||'';
  const lines=[{name:'线路1·直连MP4 '+VER,episodes:vids.map(function(m,i){
   return{id:epId([slug,num,String(i)]),name:vids.length>1?('第'+(i+1)+'段'):'正片'};})}];
  return detailOut((clean(d.displayName)||slug)+(uname?' @'+uname:''),
   vids[0].thumbnailUrl||d.avatarSourceUrl||'',
   'X 公开视频直连播放。线路名带 '+VER+' 才是新版；播放内核保持「自动」',
   [],lines,uname?'@'+uname:'');},
 async play(arg){const parts=parseEpId(String((arg&&(arg.episodeId||arg.id))||''));
  const slug=parts[0],num=parts[1],idx=Number(parts[2])||0;
  if(!slug||!/^\d+$/.test(num||''))throw host.error('E_PARSE',NAME+' 播放参数无效');
  const d=await authorDetail(slug);
  const post=(Array.isArray(d.posts)?d.posts:[]).filter(function(p){return postNum(p)===num;})[0];
  const vids=post?videoMedia(post):[];
  if(!vids.length)throw host.error('E_NETWORK',NAME+' 暂无可播放地址，返回列表重新进入');
  const order=[Math.min(idx,vids.length-1)].concat(
   vids.map(function(_,i){return i;}).filter(function(i){return i!==idx;}));
  const streams=[];
  for(let oi=0;oi<order.length&&streams.length<2;oi++){
   try{const st=await streamFromUrl(vids[order[oi]].sourceUrl,
    '线路'+(streams.length+1)+'·直连MP4',SITE+'/');
    st.headers={'User-Agent':UA,'Accept':'*/*'};streams.push(st);}catch(e){}}
  if(!streams.length)throw host.error('E_NETWORK',NAME+' 播放地址不可达，换一条试试');
  return{streams:streams};}
};
