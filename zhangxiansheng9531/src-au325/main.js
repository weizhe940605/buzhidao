// Auete影视 v1.0.0（i短剧 idj1 版，天天更新）
// Auete影视（www.au325.com 公开站）：首页最新/电影/电视剧/综艺/动漫/AI影视/其他、搜索、多线路选集 HLS，列表实时拉取天天更新。详情线路名带 v1.0.0 才是新版；播放内核保持自动。
// 列表/详情实时拉取（缓存最多 10 分钟，失败回退上次成功结果）；播放时现解析地址。
// 只播公开内容，不绕登录/人机验证/年龄门，不破解付费/VIP/DRM/签名。播放内核保持「自动」；详情线路名带 v1.0.0 才是新版。
const NAME = 'Auete影视';
const SLUG = 'au325';
const SITE = 'https://www.au325.com';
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


const CATS=[{id:'home',name:'首页最新'},{id:'Movie',name:'电影'},{id:'Tv',name:'电视剧'},
 {id:'Zy',name:'综艺'},{id:'Dm',name:'动漫'},{id:'aigcyingshi',name:'AI影视'},{id:'qita',name:'其他'}];
function b64decode(s){const t='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
 s=String(s||'').replace(/[^A-Za-z0-9+/=]/g,'');let out='';
 for(let i=0;i<s.length;i+=4){const a=t.indexOf(s[i]),b=t.indexOf(s[i+1]);
  const c=s[i+2]==='='?-1:t.indexOf(s[i+2]),d=s[i+3]==='='?-1:t.indexOf(s[i+3]);
  if(a<0||b<0)break;
  out+=String.fromCharCode((a<<2)|(b>>4));
  if(c>=0)out+=String.fromCharCode(((b&15)<<4)|(c>>2));
  if(d>=0)out+=String.fromCharCode(((c&3)<<6)|d);}
 return out;}
function parseCards(html){const out=[],seen={};
 const re=/<li data-href="(\/[^"]+\/)" data-tid="\d+"[^>]*>([\s\S]*?)<\/li>/g;let m;
 while((m=re.exec(html))!==null){const path=m[1];if(seen[path])continue;seen[path]=1;
  const title=clean((m[2].match(/<h2><a[^>]*title="([^"]*)"/)||[])[1]||
                    (m[2].match(/<img[^>]+title="([^"]*)"/)||[])[1]||'');
  if(!title)continue;
  const cover=(m[2].match(/<img[^>]+src="(https?:[^"]+)"/)||[])[1]||'';
  const date=clean((m[2].match(/update-time"><i[^>]*><\/i>\s*([^<]+)</)||[])[1]||'');
  out.push(mkItem(path,title,cover,date,'',[],''));}
 return out;}
async function listPage(url,page){const items=await cached('list:'+url,async function(){
  return parseCards(await getHtml(url));});
 return{items:items,page:page,hasMore:items.length>=18};}
function parseDetail(html,path){
 const names=[];let m;
 const nre=/『[^』]+』([^<]+)<\/b>/g;
 while((m=nre.exec(html))!==null){const n=clean(m[1]);
  if(n&&n.indexOf('解说')<0&&n.indexOf('影评')<0)names.push(n);}
 const groups={},order=[];
 const esc=path.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const ere=new RegExp('href="'+esc+'play-(\\d+)-(\\d+)\\.html"[^>]*>([^<]*)</a>','g');
 while((m=ere.exec(html))!==null){const g=m[1],n=Number(m[2]),label=clean(m[3]);
  if(!groups[g]){groups[g]={};order.push(g);}
  if(!groups[g][n])groups[g][n]=label;}
 return order.map(function(g,gi){
  const ns=Object.keys(groups[g]).map(Number).sort(function(a,b){return a-b;});
  return{g:g,name:names[gi]||('线路'+(gi+1)),
   eps:ns.map(function(n){return{n:n,label:groups[g][n]};})};})
  .filter(function(l){return l.eps.length;});}
async function tryPlay(path,g,n){const ref=SITE+path;
 const html=await getHtml(SITE+path+'play-'+g+'-'+n+'.html',ref);
 const b64=(html.match(/var now=base64decode\("([^"]+)"\)/)||[])[1]||'';
 const url=b64?b64decode(b64):'';
 if(!/^https?:\/\//.test(url))throw new Error('播放页无公开明文地址');
 return verifiedStream(url,'线路'+(Number(g)+1)+'·直连HLS',ref);}
export default{
 async home(){const r=await listPage(SITE+'/',1);
  return{categories:CATS.map(function(c){return{id:c.id,name:c.name};}),items:r.items,hasMore:false};},
 async category(arg){const page=pageArg(arg);const cid=catArg(arg,CATS,'home');
  const url=cid==='home'?SITE+'/':SITE+'/'+cid+'/index'+(page>1?page:'')+'.html';
  const r=await listPage(url,page);
  if(!r.items.length)throw host.error('E_PARSE',NAME+' 该分类暂时打不开，换个分类试试');
  if(cid==='home')r.hasMore=false;
  return r;},
 async search(arg){const page=pageArg(arg);const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  const items=await cached('search:'+kw,async function(){
   return parseCards(await getHtml(SITE+'/search.php?searchword='+encodeURIComponent(kw)));});
  if(!items.length&&page===1)throw host.error('E_PARSE',NAME+' 没搜到「'+kw+'」，换个关键词试试');
  return{items:items,page:page,hasMore:false};},
 async detail(arg){const path=String((arg&&arg.id)||'').trim();
  if(!/^\/[A-Za-z0-9/_-]+\/$/.test(path))throw host.error('E_PARSE',NAME+' 详情参数无效');
  const html=await cached('detail:'+path,async function(){return getHtml(SITE+path);});
  const title=clean((html.match(/<title>([^<]+)<\/title>/)||[])[1]||path)
   .replace(/__.*$/,'').replace(/- Auete.*$/,'');
  const cover=((html.match(/property="og:image" content="([^"]+)"/)||[])[1]||'').replace(/&amp;/g,'&');
  const groups=parseDetail(html,path);
  if(!groups.length)throw host.error('E_PARSE',NAME+' 详情无选集，换一部试试');
  const lines=groups.slice(0,6).map(function(gr){return{
   name:gr.name+' '+VER,
   episodes:gr.eps.map(function(ep,ei){return{
    id:epId([path,gr.g,ep.n,ei]),
    name:gr.eps.length>1?(ep.label||('第'+(ei+1)+'集')):(ep.label||'正片')};})};});
  return detailOut(title,cover,'共'+lines.length+'条线路，播放自动换其它线路同集。线路名带 '+VER+' 才是新版；播放内核保持「自动」',[],lines);},
 async play(arg){const parts=parseEpId(String((arg&&(arg.episodeId||arg.id))||''));
  const path=parts[0],g=parts[1],n=parts[2],ei=Number(parts[3])||0;
  try{return{streams:[await tryPlay(path,g,n)]};}
  catch(e1){
   const html=await getHtml(SITE+path);
   const groups=parseDetail(html,path);let lastErr=e1,tried=0;
   for(let li=0;li<groups.length&&tried<5;li++){
    const gr=groups[li];if(gr.g===g)continue;
    const ep=gr.eps[ei]||gr.eps[0];if(!ep)continue;tried++;
    try{return{streams:[await tryPlay(path,gr.g,ep.n)]};}
    catch(e){lastErr=e;}}
   throw host.error('E_NETWORK',NAME+' 该集暂无可达公开播放地址（'+String(lastErr&&lastErr.message||lastErr).slice(0,60)+'），换一集或换线路试试');}}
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
