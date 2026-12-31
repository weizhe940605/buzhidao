// 糖心Vlog·Daniel精品版 v1.0.1（i短剧 idj1 版，成人源，实时拉取天天更新）
// 双域名 tangxinvlog.pro/.app 故障转移；列表走官网 search-index.json + 标签页，HLS 直链官网 CDN t.5gcdn.xyz。
// 只播公开内容，不绕登录/付费/VIP/DRM；播放内核保持「自动」；详情线路名带 v1.0.1 才是新版。
const NAME='糖心Vlog·Daniel精品版';const SLUG='tangxindaniel';
const SITE='https://tangxinvlog.pro';
const BASES=['https://tangxinvlog.pro','https://tangxinvlog.app'];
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


const CATS=[{id:'latest',name:'最新'},{id:'内射',name:'内射'},{id:'一周销冠',name:'一周销冠'},
 {id:'黑丝',name:'黑丝'},{id:'人妻',name:'人妻'},{id:'原创',name:'原创'},{id:'高清无码',name:'高清无码'}];
async function getAny(path){
 const fails=[];
 for(let i=0;i<BASES.length;i++){
  try{const r=await httpText(BASES[i]+path,{timeout:18000,
   headers:{'User-Agent':UA,'Accept':'text/html,application/json,*/*','Referer':BASES[i]+'/'}});
   if(r.status===429)throw host.error('E_NETWORK',NAME+' 站点限流（HTTP 429），稍后再试');
   if(r.status>=200&&r.status<300&&r.body.length>200)return r.body;
   fails.push(BASES[i].replace('https://','')+' HTTP '+r.status);
  }catch(e){if(e&&e.code)throw e;fails.push(BASES[i].replace('https://','')+' '+String((e&&e.message)||e).slice(0,30));}}
 throw host.error('E_NETWORK',NAME+' 双域名都打不开（'+fails.join('、')+'），稍后再试');}
async function indexAll(){return cached('index',async function(){
 const t=await getAny('/search-index.json');let arr;
 try{arr=JSON.parse(t);}catch(e){throw host.error('E_PARSE',NAME+' 索引返回异常，稍后再试');}
 return arr.map(function(x){return{id:String(x[0]),title:clean(x[1]),author:clean(x[2]),
  tags:(x[3]||[]).map(clean).filter(Boolean),dur:clean(x[4]),hash:String(x[5]||'')};})
  .filter(function(x){return x.id&&x.title;});});}
function toItem(x){return mkItem(x.id,x.title,
 x.hash?('https://t.5gcdn.xyz/videos/'+x.hash+'/cover.jpg'):'',
 (x.dur?('时长 '+x.dur+' · '):'')+'1集',x.author,x.tags,'');}
function pageSlice(items,page){const per=36;const s=(page-1)*per;
 return{items:items.slice(s,s+per).map(toItem),page:page,hasMore:s+per<items.length,nextOffset:page+1};}
async function detailHtml(id){return cached('detail:'+id,async function(){
 return getAny('/videos/'+id+'/');});}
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
 async home(){const all=await indexAll();const r=pageSlice(all,1);
  return{categories:CATS.map(function(c){return{id:c.id,name:c.name};}),items:r.items,hasMore:true};},
 async category(arg){const page=pageArg(arg);const cid=catArg(arg,CATS,'latest');
  const all=await indexAll();
  const items=cid==='latest'?all:all.filter(function(x){return x.tags.indexOf(cid)>=0;});
  if(!items.length)throw host.error('E_PARSE',NAME+' 该分类暂时没内容，换个分类试试');
  return pageSlice(items,page);},
 async search(arg){const page=pageArg(arg);const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  const all=await indexAll();const low=kw.toLowerCase();
  const items=all.filter(function(x){
   return (x.title+' '+x.author+' '+x.tags.join(' ')).toLowerCase().indexOf(low)>=0;});
  if(!items.length&&page===1)throw host.error('E_PARSE',NAME+' 没搜到「'+kw+'」，换个关键词试试');
  return pageSlice(items,page);},
 async detail(arg){const id=String((arg&&arg.id)||'').trim();
  if(!/^[0-9a-f]{6,}$/i.test(id))throw host.error('E_PARSE',NAME+' 详情参数无效');
  const html=await detailHtml(id);
  const title=clean((html.match(/property="og:title" content="([^"]+)"/)||[])[1]||id)
   .replace(/\s*\|\s*糖心Vlog.*$/,'');
  const cover=clean((html.match(/property="og:image" content="([^"]+)"/)||[])[1]||'');
  if(!/\.m3u8/.test(html))throw host.error('E_PARSE',NAME+' 该内容暂无公开播放地址，换一部试试');
  return detailOut(title,cover,'公开直连 HLS（官网 CDN）；双域名故障转移。线路名带 '+VER+' 才是新版；播放内核保持「自动」',
   [],[{name:'线路1·直连HLS '+VER,episodes:[{id:epId([id]),name:'正片'}]}]);},
 async play(arg){const parts=parseEpId(String((arg&&(arg.episodeId||arg.id))||''));
  const id=parts[0];
  const html=await getAny('/videos/'+id+'/');
  const urls=[];const re=/https?:\/\/[^\s"'<>\\]+\.m3u8[^\s"'<>\\]*/g;let m;
  while((m=re.exec(html))!==null){const u=m[0].replace(/&amp;/g,'&');
   if(urls.indexOf(u)<0)urls.push(u);}
  if(!urls.length)throw host.error('E_NETWORK',NAME+' 暂无公开播放地址，换一部试试');
  const streams=[];
  for(let i=0;i<Math.min(urls.length,2);i++){
   try{streams.push(await streamFromUrl(urls[i],'线路'+(i+1)+'·直连HLS',SITE+'/videos/'+id+'/'));}catch(e){}}
  if(!streams.length)throw host.error('E_NETWORK',NAME+' 播放地址不可达，换一部试试');
  return{streams:streams};}
};
