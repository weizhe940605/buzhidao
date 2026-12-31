// 麻豆舍 v1.0.2（i短剧 idj1 版，天天更新）
// 麻豆舍（madou.club 公开站，成人源，可能需代理）：最新/工作室分类、搜索、单集 HLS（公开 share 页现解析），列表实时拉取天天更新。只播公开内容，不登录不破解。播放内核保持自动；详情线路名带 v1.0.2 才是新版。
// 列表/详情实时拉取（缓存最多 10 分钟，失败回退上次成功结果）；播放时现解析地址。
// 只播公开内容，不绕登录/人机验证/年龄门，不破解付费/VIP/DRM/签名。播放内核保持「自动」；详情线路名带 v1.0.2 才是新版。
const NAME='麻豆舍';
const SLUG='madouclub';
const SITE='https://madou.club';

const VER='v1.0.2';
const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const TTL=10*60*1000;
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

const CATS=[{id:'new',name:'最新',path:'/'},
 {id:'mdcm',name:'麻豆传媒',path:'/category/%e9%ba%bb%e8%b1%86%e4%bc%a0%e5%aa%92'},
 {id:'91zpc',name:'91制片厂',path:'/category/91%e5%88%b6%e7%89%87%e5%8e%82'},
 {id:'gdcn',name:'果冻传媒',path:'/category/%e6%9e%9c%e5%86%bb%e4%bc%a0%e5%aa%92'},
 {id:'mtyy',name:'蜜桃影像',path:'/category/%e8%9c%9c%e6%a1%83%e5%bd%b1%e5%83%8f'},
 {id:'tmcm',name:'天美传媒',path:'/category/%e5%a4%a9%e7%be%8e%e4%bc%a0%e5%aa%92'},
 {id:'hjhr',name:'皇家华人',path:'/category/%e7%9a%87%e5%ae%b6%e5%8d%8e%e4%ba%ba'},
 {id:'tzxs',name:'兔子先生',path:'/category/%e5%85%94%e5%ad%90%e5%85%88%e7%94%9f'},
 {id:'xkwx',name:'星空无限',path:'/category/%e6%98%9f%e7%a9%ba%e6%97%a0%e9%99%90%e4%bc%a0%e5%aa%92'},
 {id:'jdym',name:'精东影业',path:'/category/%E7%B2%BE%E4%B8%9C%E5%BD%B1%E4%B8%9A'},
 {id:'xb',name:'杏吧',path:'/category/%e6%9d%8f%e5%90%a7'},
 {id:'lbcm',name:'乐播传媒',path:'/category/%e4%b9%90%e6%92%ad%e4%bc%a0%e5%aa%92'},
 {id:'dxcm',name:'大象传媒',path:'/category/%e5%a4%a7%e8%b1%a1%e4%bc%a0%e5%aa%92'}];
function parseCards(html){const out=[],seen={};
 const re=/<article class="excerpt[^"]*">([\s\S]*?)<\/article>/g;let m;
 while((m=re.exec(html))!==null){const block=m[1];
  const link=block.match(/class="thumbnail" href="https:\/\/madou\.club\/([^"]+\.html)"/);
  const title=clean((block.match(/<h2><a[^>]*>([\s\S]*?)<\/a>/)||[])[1]||'');
  if(!link||!title||seen[link[1]])continue;seen[link[1]]=1;
  const cover=(block.match(/data-src="([^"]+)"/)||[])[1]||'';
  const views=clean((block.match(/post-view">([^<]*)</)||[])[1]||'');
  out.push(mkItem(link[1],title,cover,views,'',[],''));}
 return out;}
async function listUrl(url,page){const items=await cached('list:'+url,async function(){
  return parseCards(await getHtml(url));});
 return{items:items,page:page,hasMore:items.length>=10};}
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
 async home(){const r=await listUrl(SITE+'/',1);
  return{categories:CATS.map(function(c){return{id:c.id,name:c.name};}),items:r.items,hasMore:r.hasMore};},
 async category(arg){const page=pageArg(arg);const cid=catArg(arg,CATS,'new');
  const cat=CATS.filter(function(c){return c.id===cid;})[0]||CATS[0];
  const url=SITE+cat.path+(page>1?((cat.path==='/'?'/page/':'/page/')+page):'');
  const r=await listUrl(url,page);
  if(!r.items.length)throw host.error('E_PARSE',NAME+' 该分类暂时无内容，换个分类试试');
  return r;},
 async search(arg){const page=pageArg(arg);const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  const r=await listUrl(SITE+'/?s='+encodeURIComponent(kw)+(page>1?('&paged='+page):''),page);
  if(!r.items.length&&page===1)throw host.error('E_PARSE',NAME+' 没搜到「'+kw+'」，换个关键词试试');
  return r;},
 async detail(arg){const id=String((arg&&arg.id)||'').trim();
  if(!/\.html$/.test(id)||id.indexOf('..')>=0)throw host.error('E_PARSE',NAME+' 详情参数无效');
  const html=await cached('detail:'+id,async function(){return getHtml(SITE+'/'+id);});
  const title=clean((html.match(/<title>([^<]+)<\/title>/)||[])[1]||id).replace(/-麻豆社\s*$/,'');
  const cover=clean((html.match(/property="og:image" content="([^"]+)"/)||[])[1]||'');
  if(html.indexOf('dash.madou.club/share/')<0)
   throw host.error('E_PARSE',NAME+' 该条无公开播放页，换一条试试');
  return detailOut(title,cover,'单集 HLS，播放时现解析公开 share 页。可能需代理。线路名带 '+VER+' 才是新版；播放内核保持「自动」',
   [],[{name:'线路1·直连HLS '+VER,episodes:[{id:epId([id]),name:'正片'}]}]);},
 async play(arg){const parts=parseEpId(String((arg&&(arg.episodeId||arg.id))||''));
  const id=parts[0];
  const html=await getHtml(SITE+'/'+id);
  const share=(html.match(/https:\/\/dash\.madou\.club\/share\/([A-Za-z0-9]+)/)||[])[1];
  if(!share)throw host.error('E_NETWORK',NAME+' 该条无公开播放页，换一条试试');
  const shareUrl='https://dash.madou.club/share/'+share;
  const sp=await getHtml(shareUrl,SITE+'/'+id);
  const token=(sp.match(/var token = "([^"]+)"/)||[])[1]||'';
  const mpath=(sp.match(/var m3u8 = '([^']+)'/)||[])[1]||'';
  if(!mpath)throw host.error('E_NETWORK',NAME+' 公开播放页无清单地址，换一条试试');
  const m3u8='https://dash.madou.club'+mpath+(token?('?token='+token):'');
  const streams=[];
  try{const manifest=await inlinePlaylist(m3u8,shareUrl);
   streams.push({name:'线路1·内联HLS '+VER,url:SITE+'/',format:'hls',hlsManifest:manifest,headers:streamHeaders(shareUrl)});}
  catch(e){}
  try{streams.push(await streamFromUrl(m3u8,'线路2·直连HLS',shareUrl));}catch(e){}
  if(!streams.length)throw host.error('E_NETWORK',NAME+' 播放清单拉取失败（可能需代理），换一条试试');
  return{streams:streams};}
};
