// iXXX v1.0.0（i短剧 idj1 版，天天更新）
// iXXX（成人源）：主站 www.ixxx.com 当前 Cloudflare 人机验证拦截（不绕），改走源清单 origins 内的姐妹站 abxxx.com 同族公开 JSON 接口：最新/热门/高评分/Amateur/MILF/HD、搜索、详情单集 MP4 直连，列表实时拉取天天更新。只播公开内容，私有/付费不破解，需代理网络。详情线路名带 v1.0.0 才是新版；播放内核保持自动。
// 列表/详情实时拉取（缓存最多 10 分钟，失败回退上次成功结果）；播放时现取地址。
// 只播公开内容，不绕登录/人机验证/年龄门/实名，不破解付费/VIP/DRM/签名/清单解密。播放内核保持「自动」；详情线路名带 v1.0.0 才是新版。
const NAME = 'iXXX';
const SLUG = 'ixxx';
const SITE = 'https://abxxx.com';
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


const CATS=[{id:'latest',name:'最新',sort:'latest-updates'},
 {id:'popular',name:'热门',sort:'most-popular'},
 {id:'rated',name:'高评分',sort:'top-rated'},
 {id:'amateur',name:'Amateur',section:'amateur'},
 {id:'milf',name:'MILF',section:'milf'},
 {id:'hd',name:'HD',section:'hd'}];
function listUrl(cat,page){
 const sort=cat.sort||'latest-updates';
 const section=cat.section?'categories':'';
 const obj=cat.section||'';
 return SITE+'/api/json/videos2/14400/str/'+sort+'/36/'+section+'.'+obj+'.'+page+'.all...json';}
function toItem(v){
 if(!v||!v.video_id||String(v.is_private)==='1')return null;
 const remarks=[v.duration?('时长 '+v.duration):'','1集',v.file_dimensions||''].filter(Boolean).join(' · ');
 return mkItem(String(v.video_id),v.title||String(v.video_id),v.scr||v.thumb||'',remarks,
  v.display_name||v.username||'',clean(v.categories||'').split(',').filter(Boolean),
  v.description||'');}
async function listPage(url,key){
 return cached(key,async function(){
  const j=JSON.parse(await getHtml(url));
  const seen={},items=[];
  (j.videos||[]).forEach(function(v){const it=toItem(v);
   if(it&&!seen[it.id]){seen[it.id]=1;items.push(it);}});
  return{items:items,pages:Number(j.pages||0)};});}
async function catPage(cat,page){
 const d=await listPage(listUrl(cat,page),'cat:'+cat.id+':'+page);
 if(!d.items.length)throw host.error('E_PARSE',NAME+' 该分类暂时没有内容，换个分类试试');
 return{items:d.items,page:page,hasMore:d.pages?page<d.pages:d.items.length>=30,nextOffset:page+1};}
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
 const q=parts[1]?b64decode(parts[1].replace(/~$/,'')):'';
 if(/^https?:\/\//i.test(path))return path+(q?((path.indexOf('?')>=0?'&':'?')+q):'');
 if(path.charAt(0)!=='/')path='/'+path;
 return SITE+path+(q?('?'+q):'');}
async function fetchVideo(id){
 return cached('detail:'+id,async function(){
  const n=Number(id);
  const bucket=(1000000*Math.floor(n/1000000))+'/'+(1000*Math.floor(n/1000));
  const j=JSON.parse(await getHtml(SITE+'/api/json/video/14400/'+bucket+'/'+id+'.json'));
  if(!j.video)throw host.error('E_PARSE',NAME+' 内容不存在或已下架');
  return j.video;});}
export default{
 async home(){const d=await catPage(CATS[0],1);
  return{categories:CATS.map(function(c){return{id:c.id,name:c.name};}),items:d.items,hasMore:false};},
 async category(arg){const page=pageArg(arg);const cid=catArg(arg,CATS,'latest');
  const cat=CATS.filter(function(c){return c.id===cid;})[0]||CATS[0];
  return catPage(cat,page);},
 async search(arg){const page=pageArg(arg);
  const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  const url=SITE+'/api/videos2.php?params=14400/str/relevance/36/search..'+page+'.all..&s='+encodeURIComponent(kw);
  const d=await listPage(url,'search:'+kw+':'+page);
  if(!d.items.length&&page===1)throw host.error('E_PARSE',NAME+' 没搜到「'+kw+'」，换个关键词试试');
  return{items:d.items,page:page,hasMore:d.pages?page<d.pages:d.items.length>=30,nextOffset:page+1};},
 async detail(arg){const id=String((arg&&arg.id)||'').trim();
  if(!/^\d+$/.test(id))throw host.error('E_PARSE',NAME+' 详情参数无效');
  const v=await fetchVideo(id);
  const cats=Object.keys(v.categories||{}).map(function(k){return v.categories[k].title;});
  const desc=[v.duration?('时长 '+v.duration):'',clean(v.description||''),
   'iXXX 主站当前有人机验证拦截，本插件走其姐妹站 ABXXX 同族公开接口。线路名带 '+VER+' 才是新版；播放内核保持「自动」，需代理网络。'].filter(Boolean).join('\n\n');
  const lines=[{name:'正片 '+VER,episodes:[{id:String(v.video_id),name:'正片'}]}];
  return detailOut(clean(v.title),v.thumb||v.thumbsrc||'',desc,cats,lines,
   (v.user&&v.user.username)||'');},
 async play(arg){
  const id=String((arg&&(arg.episodeId||arg.detailId||arg.id))||'').trim();
  if(!/^\d+$/.test(id))throw host.error('E_PARSE',NAME+' 播放信息无效，返回详情重新进入');
  const j=JSON.parse(await getHtml(SITE+'/api/videofile.php?video_id='+id+'&lifetime=864000',
   SITE+'/video/'+id+'/'));
  const arr=(Array.isArray(j)?j:[]).filter(function(x){
   return x&&x.video_url&&x.format!=='_tr.mp4';});
  if(!arr.length)throw host.error('E_NETWORK',NAME+' 暂无公开可播放地址（可能为私有/付费），换一部试试');
  const streams=[];
  for(let i=0;i<Math.min(arr.length,3);i++){
   try{streams.push(await streamFromUrl(decodeVideoUrl(arr[i].video_url),
    '线路'+(i+1)+'·ABXXX直连'+(arr[i].format||''),SITE+'/video/'+id+'/'));}catch(e){}}
  if(!streams.length)throw host.error('E_NETWORK',NAME+' 播放地址解析失败，稍后再试');
  return{streams:streams};}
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
