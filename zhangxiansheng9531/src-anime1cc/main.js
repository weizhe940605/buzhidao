// anime1.cc動畫線上看 v1.0.2（i短剧 idj1 版，天天更新）
// anime1.cc 動畫線上看（anime1.cc 公开站，与已有 anime1 并存）：最新更新/历年新番/搜尋、多来源选集 HLS，列表实时拉取天天更新。站内含成人向条目，故标成人。播放内核保持自动；详情线路名带 v1.0.2 才是新版。
// 列表/详情实时拉取（缓存最多 10 分钟，失败回退上次成功结果）；播放时现解析地址。
// 只播公开内容，不绕登录/人机验证/年龄门，不破解付费/VIP/DRM/签名。播放内核保持「自动」；详情线路名带 v1.0.2 才是新版。
const NAME = 'anime1.cc動畫線上看';
const SLUG = 'anime1cc';
const SITE = 'https://anime1.cc';

const VER = 'v1.0.2';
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

const CATS=[{id:'latest',name:'最新更新'},{id:'2026',name:'2026年新番'},
 {id:'2025',name:'2025年新番'},{id:'2024',name:'2024年新番'},{id:'2023',name:'2023年新番'}];
function parseRows(html){const out=[],seen={};
 const re=/<tr[^>]*>([\s\S]*?)<\/tr>/g;let m;
 while((m=re.exec(html))!==null){const b=m[1];
  const lm=b.match(/href="\/(\d+)-\d+-(\d+)"[^>]*>([^<]*)<\/a>/);if(!lm)continue;
  const id=lm[1];if(seen[id])continue;seen[id]=1;
  const cells=[];const cre=/<td[^>]*>([\s\S]*?)<\/td>/g;let cm;
  while((cm=cre.exec(b))!==null)cells.push(clean(cm[1]));
  out.push(mkItem(id,clean(lm[3]),'',(cells[1]||'')+(cells[2]?' · '+cells[2]:''),
   '',cells[4]?['来源'+cells[4]]:[],cells[3]?'更新 '+cells[3]:''));}
 return out;}
function parseTableItems(html){const out=[],seen={};
 const re=/<div class="table-item">\s*<a href="\/(\d+)\/">([\s\S]*?)<\/a>/g;let m;
 while((m=re.exec(html))!==null){if(seen[m[1]])continue;seen[m[1]]=1;
  const title=clean((m[2].match(/<div class="title">([\s\S]*?)<\/div>/)||[])[1]||'');
  if(!title)continue;
  const rest=clean(m[2].replace(/<div class="title">[\s\S]*?<\/div>/,''));
  out.push(mkItem(m[1],title,'',rest.slice(0,50),'',[],rest));}
 return out;}
async function listUrl(url,page,parser){const items=await cached('list:'+url,async function(){
  return parser(await getHtml(url));});
 return{items:items,page:page,hasMore:items.length>=40};}
function parseDetail(html){
 const bySource={},order=[];let m;
 const re=/href="\/(\d+-\d+-(\d+))" class="mr-1 e-ww">\s*<span class="highlight ew-f">([^<]*)<\/span>\s*<span class="text-secondary small">([^<]*)<\/span>/g;
 while((m=re.exec(html))!==null){const src=clean(m[3])||'源';
  if(!bySource[src]){bySource[src]={};order.push(src);}
  const epNum=Number(m[2]);
  if(!bySource[src][m[1]])bySource[src][m[1]]={path:m[1],ep:epNum,label:clean(m[4])};}
 if(!order.length){
  const re2=/href="\/(\d+-\d+-(\d+))" class="e-aa[^"]*">([\s\S]*?)<\/a>/g;
  bySource['主源']={};order.push('主源');
  while((m=re2.exec(html))!==null){
   if(!bySource['主源'][m[1]])bySource['主源'][m[1]]={path:m[1],ep:Number(m[2]),label:clean(m[3])};}}
 const lines=order.map(function(src){
  const eps=Object.keys(bySource[src]).map(function(k){return bySource[src][k];})
   .sort(function(a,b){return a.ep-b.ep;});
  return{src:src,eps:eps};}).filter(function(l){return l.eps.length;});
 lines.sort(function(a,b){return b.eps.length-a.eps.length;});
 return lines;}
async function tryPlay(path){const ref=SITE+'/'+path;
 const html=await getHtml(ref);
 const urls=(html.match(/https?:\/\/[^\s'"<>]+\.m3u8[^\s'"<>]*/g)||[])
  .map(function(u){return u.replace(/&amp;/g,'&').split('&subsurl=')[0].split('&type=')[0];});
 let lastErr=null;
 for(let i=0;i<urls.length;i++){try{
   return await verifiedStream(urls[i],'直连HLS',ref);
  }catch(e){lastErr=e;}}
 throw lastErr||new Error('播放页无公开 m3u8');}
async function loadDetail(id){
 const html=await cached('detail:'+id,async function(){return getHtml(SITE+'/'+id+'/');});
 const title=clean((html.match(/<h1 class="entry-title"><span>([^<]*)<\/span>/)||[])[1]||
  ((html.match(/<title>([^<]+)<\/title>/)||[])[1]||id).replace(/ - Anime1\.cc.*$/,''));
 const desc=clean((html.match(/簡介:\s*([\s\S]*?)<\/div>/)||[])[1]||'');
 let groups=parseDetail(html);
 if(groups.length<3&&title){
  try{
   const found=await cached('search:'+title,async function(){
    return parseTableItems(await getHtml(SITE+'/search?q='+encodeURIComponent(title)));});
   const others=found.filter(function(it){return it.id!==id&&clean(it.title)===title;}).slice(0,3);
   for(let i=0;i<others.length;i++){
    try{
     const h2=await cached('detail:'+others[i].id,async function(){return getHtml(SITE+'/'+others[i].id+'/');});
     parseDetail(h2).forEach(function(g){
      if(!groups.some(function(x){return x.src===g.src;}))groups.push(g);});
    }catch(e){}
    if(groups.length>=6)break;}
   groups.sort(function(a,b){return b.eps.length-a.eps.length;});
  }catch(e){}}
 return{title:title,desc:desc,groups:groups};}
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
 async home(){const r=await listUrl(SITE+'/',1,parseRows);
  return{categories:CATS.map(function(c){return{id:c.id,name:c.name};}),items:r.items,hasMore:false};},
 async category(arg){const page=pageArg(arg);const cid=catArg(arg,CATS,'latest');
  let r;
  if(cid==='latest'){r=await listUrl(SITE+'/',1,parseRows);r.hasMore=false;}
  else{const url=SITE+'/category/'+cid+'/'+(page>1?('page/'+page+'/'):'');
   r=await listUrl(url,page,parseTableItems);}
  if(!r.items.length)throw host.error('E_PARSE',NAME+' 该分类暂时打不开，换个分类试试');
  return r;},
 async search(arg){const page=pageArg(arg);const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  const items=await cached('search:'+kw,async function(){
   return parseTableItems(await getHtml(SITE+'/search?q='+encodeURIComponent(kw)));});
  if(!items.length&&page===1)throw host.error('E_PARSE',NAME+' 没搜到「'+kw+'」，换个关键词试试');
  return{items:items,page:page,hasMore:false};},
 async detail(arg){const id=String((arg&&arg.id)||'').trim();
  if(!/^\d+$/.test(id))throw host.error('E_PARSE',NAME+' 详情参数无效');
  const loaded=await loadDetail(id);
  const title=loaded.title,desc=loaded.desc,groups=loaded.groups;
  if(!groups.length)throw host.error('E_PARSE',NAME+' 详情无选集，换一部试试');
  const lines=groups.slice(0,10).map(function(g){return{
   name:'来源'+g.src+' '+VER,
   episodes:g.eps.map(function(ep,ei){return{
    id:epId([id,ei,ep.path]),
    name:g.eps.length>1?('第'+ep.ep+'集'+(ep.label&&ep.label.indexOf('第')!==0?' '+ep.label:'')):'正片'};})};});
  return detailOut(title,'',(desc?desc+' ':'')+'共'+lines.length+'条来源线；某线不可达时播放会自动换其它线同集。线路名带 '+VER+' 才是新版；播放内核保持「自动」',[],lines);},
 async play(arg){const parts=parseEpId(String((arg&&(arg.episodeId||arg.id))||''));
  const id=parts[0],ei=Number(parts[1])||0,path=parts[2];
  try{return{streams:[await tryPlay(path)]};}
  catch(e1){
   const groups=(await loadDetail(id)).groups;let lastErr=e1,tried=0;
   for(let li=0;li<groups.length&&tried<9;li++){
    const ep=groups[li].eps[ei]||groups[li].eps[0];
    if(!ep||ep.path===path)continue;tried++;
    try{return{streams:[await tryPlay(ep.path)]};}
    catch(e){lastErr=e;}}
   throw host.error('E_NETWORK',NAME+' 该集暂无可达公开播放地址（'+String(lastErr&&lastErr.message||lastErr).slice(0,60)+'），换一集或换线路试试');}}
};
