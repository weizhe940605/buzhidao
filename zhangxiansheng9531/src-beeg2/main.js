// Beeg v1.0.0（i短剧 idj1 版，成人源，天天更新）
// Beeg（store.externulls.com 公开接口，成人源，可能需代理）：最新推荐/热门榜/精选榜+23 标签分类、按标签/创作者/厂商名或数字视频ID搜索、HLS 自适应（含1080p），列表实时拉取天天更新。免登录，只播公开内容。详情线路名带 v1.0.0 才是新版；播放内核保持自动。
// 列表/详情实时拉取（缓存最多 10 分钟，失败回退上次成功结果）；播放时现解析地址。
// 只播公开内容，不绕登录/人机验证/年龄门，不破解付费/VIP/DRM/签名。播放内核保持「自动」；详情线路名带 v1.0.0 才是新版。
const NAME = 'Beeg';
const SLUG = 'beeg2';
const SITE = 'https://beeg.com';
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


const STORE='https://store.externulls.com';
const CATS=[{id:'index',name:'最新推荐'},{id:'hot',name:'热门榜'},{id:'top',name:'精选榜'},
 {id:'asian',name:'亚洲'},{id:'japanese',name:'日本'},{id:'korean',name:'韩国'},
 {id:'amateur',name:'业余'},{id:'lesbian',name:'女同'},{id:'milf',name:'熟女'},
 {id:'mature',name:'成熟'},{id:'anal',name:'肛交'},{id:'bigtits',name:'巨乳'},
 {id:'blonde',name:'金发'},{id:'brunette',name:'黑发'},{id:'ebony',name:'黑人'},
 {id:'latina',name:'拉丁'},{id:'pov',name:'第一视角'},{id:'threesome',name:'三人'},
 {id:'creampie',name:'内射'},{id:'hardcore',name:'重口'},{id:'massage',name:'按摩'},
 {id:'office',name:'办公室'},{id:'cosplay',name:'角色扮演'},{id:'public',name:'公共场所'},
 {id:'wife',name:'妻子'},{id:'girlfriend',name:'女友'}];
function apiHeaders(){return{'User-Agent':UA,'Accept':'application/json,*/*','Origin':SITE,'Referer':SITE+'/'};}
async function apiJson(url){
 const r=await httpText(url,{headers:apiHeaders()});
 if(r.status===429)throw host.error('E_NETWORK',NAME+' 接口限流（HTTP 429），稍后再试');
 if(r.status<200||r.status>=300)throw host.error('E_NETWORK',NAME+' 请求失败（HTTP '+r.status+'），稍后再试');
 try{return JSON.parse(r.body);}catch(e){throw host.error('E_PARSE',NAME+' 接口返回异常，稍后再试');}}
function durText(sec){sec=Number(sec)||0;if(!sec)return'';
 const m=Math.floor(sec/60),s=sec%60;return m+'分'+(s<10?'0':'')+s+'秒';}
function itemFromFact(f){
 if(!f||!f.file||!f.file.id)return null;
 const file=f.file;let title='';
 (file.data||[]).forEach(function(d){if(d.cd_column==='sf_name'&&d.cd_value)title=d.cd_value;});
 const tags=(f.tags||[]).map(function(t){return t.tg_name;}).filter(function(t){return t&&t!=='Intro';});
 const owner=(f.tags||[]).filter(function(t){return t.is_owner;})[0];
 let thumbOff=0;const fc=(f.fc_facts||[])[0];
 if(fc&&fc.fc_thumbs&&fc.fc_thumbs.length)thumbOff=fc.fc_thumbs[Math.floor(fc.fc_thumbs.length/2)];
 const cover='https://thumbs.externulls.com/videos/'+file.id+'/'+thumbOff+'.webp?w=640';
 const remarks=['1集',durText(file.fl_duration),file.fl_height?(file.fl_height+'P'):''].filter(Boolean).join(' · ');
 return mkItem(String(file.id),title||('Beeg '+file.id),cover,remarks,owner?owner.tg_name:'',tags,'');}
async function listSlug(slug,page){
 const offset=(page-1)*24;
 const items=await cached('list:'+slug+':'+page,async function(){
  const d=await apiJson(STORE+'/tag/videos/'+encodeURIComponent(slug)+'?'+qs({limit:24,offset:offset}));
  if(!Array.isArray(d))return[];
  return d.map(itemFromFact).filter(Boolean);});
 items.forEach(function(it){cacheWrite('item:'+it.id,it);});
 return items;}
export default{
 async home(){const items=await listSlug('index',1);
  if(!items.length)throw host.error('E_PARSE',NAME+' 列表暂时打不开，稍后再试');
  return{categories:CATS.map(function(c){return{id:c.id,name:c.name};}),items:items,hasMore:items.length>=24};},
 async category(arg){const page=pageArg(arg);const cid=catArg(arg,CATS,'index');
  const cat=CATS.filter(function(c){return c.id===cid;})[0]||CATS[0];
  const items=await listSlug(cat.id,page);
  if(!items.length&&page===1)throw host.error('E_PARSE',NAME+' 该分类暂时打不开，换个分类试试');
  return{items:items,page:page,hasMore:items.length>=24};},
 async search(arg){const page=pageArg(arg);
  const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  if(/^\d+$/.test(kw)){try{const fact=await apiJson(STORE+'/facts/file/'+kw);
    const it=itemFromFact(fact);if(it)return{items:[it],page:page,hasMore:false};}catch(e){}}
  let slug=kw.toLowerCase().replace(/[\s\-_]+/g,'');
  const byName=CATS.filter(function(c){return c.name===kw;})[0];
  if(byName)slug=byName.id;
  else if(/^[a-z0-9]+$/.test(slug)&&slug.length>=3){
   const pre=CATS.filter(function(c){return c.id.indexOf(slug)===0;});
   if(pre.length===1)slug=pre[0].id;}
  if(!/^[a-z0-9]+$/.test(slug))
   throw host.error('E_PARSE',NAME+' 请用英文标签/创作者/厂商名或数字视频ID搜索（如 asian），或中文分类名（如 亚洲）');
  let items=[];
  try{items=await listSlug(slug,page);}catch(e){
   if(page===1)throw host.error('E_PARSE',NAME+' 没搜到标签「'+kw+'」，换个英文标签/创作者名试试');
   throw e;}
  if(!items.length&&page===1)
   throw host.error('E_PARSE',NAME+' 没搜到标签「'+kw+'」，换个英文标签/创作者名试试');
  return{items:items,page:page,hasMore:items.length>=24};},
 async detail(arg){const id=String((arg&&arg.id)||'').trim();
  if(!/^\d+$/.test(id))throw host.error('E_PARSE',NAME+' 详情参数无效');
  const fact=await cached('fact:'+id,async function(){return apiJson(STORE+'/facts/file/'+id);});
  const it=itemFromFact(fact);
  const hit=cacheRead('item:'+id);
  const base=it||(hit?hit.data:null);
  if(!base)throw host.error('E_PARSE',NAME+' 详情暂时打不开，换一部试试');
  const lines=[{name:'线路1·HLS多画质 '+VER,episodes:[{id:epId([id]),name:'正片'}]}];
  return detailOut(base.title,base.cover,
   (base.remarks?base.remarks+'。':'')+'HLS 自适应（含1080p）。线路名带 '+VER+' 才是新版；播放内核保持「自动」',
   base.tags,lines,base.author);},
 async play(arg){const parts=parseEpId(String((arg&&(arg.episodeId||arg.id))||''));
  const id=parts[0];
  if(!/^\d+$/.test(id||''))throw host.error('E_PARSE',NAME+' 播放参数无效');
  const r=await httpText(STORE+'/video/play_url/'+id,{headers:apiHeaders()});
  if(r.status===429)throw host.error('E_NETWORK',NAME+' 接口限流（HTTP 429），稍后再试');
  const path=String(r.body||'').trim();
  if(r.status<200||r.status>=300||path.indexOf('.m3u8')<0)
   throw host.error('E_NETWORK',NAME+' 暂无可播放地址（HTTP '+r.status+'），换一部试试');
  const url=path.indexOf('http')===0?path:('https://video.beeg.com/'+path.replace(/^\//,''));
  return{streams:[await streamFromUrl(url,'线路1·HLS多画质',SITE+'/')]};}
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
