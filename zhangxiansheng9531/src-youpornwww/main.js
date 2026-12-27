// YouPorn 全站（18+） v1.0.1（i短剧 idj1 版，成人源，实时拉取天天更新）
// YouPorn 全站版（www.youporn.com 公开站）：首页推荐/观看最多/评分最高/最多收藏/分类、搜索、MP4 多画质，列表实时拉取天天更新。只播公开内容，需登录/年龄验证不绕过。播放内核保持自动；详情线路名带 v1.0.1 才是新版。
// 只播公开免费内容，不绕登录/人机验证/年龄门，不破解付费/VIP/DRM/私有签名。
const NAME = 'YouPorn 全站（18+）';
const SLUG = 'youpornwww';
const SITE = 'https://www.youporn.com';

const VER = 'v1.0.1';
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

const CATS=[{id:'home',name:'首页推荐',path:'/'},
 {id:'mv',name:'观看最多',path:'/most_viewed/'},
 {id:'tr',name:'评分最高',path:'/top_rated/'},
 {id:'mf',name:'最多收藏',path:'/most_favorited/'},
 {id:'amateur',name:'自拍',path:'/category/amateur/'},
 {id:'lesbian',name:'女同',path:'/category/lesbian/'},
 {id:'mature',name:'熟女',path:'/category/mature/'},
 {id:'milf',name:'人妻',path:'/category/milf/'},
 {id:'anal',name:'肛交',path:'/category/anal/'}];
function parseCards(html){const titles={},covers={},durs={};
 let m;const tre=/<a href="\/watch\/(\d+)\/[^"]*" class="video-title[^"]*"[^>]*>([\s\S]*?)<\/a>/g;
 while((m=tre.exec(html))!==null){const t=clean(m[2]);if(t&&t!=='{title}')titles[m[1]]=t;}
 const cre=/<a href="\/watch\/(\d+)\/[^"]*"[^>]*data-poster='([^']+)'/g;
 while((m=cre.exec(html))!==null){if(!covers[m[1]])covers[m[1]]=m[2];}
 const ire=/<img[^>]*data-src="(https:\/\/[^"]+)"[^>]*alt="([^"]*)"/g;
 const altIds=Object.keys(titles);
 const out=[],seen={};
 const are=/<a href="\/watch\/(\d+)\/[^"]*"/g;
 while((m=are.exec(html))!==null&&out.length<60){const id=m[1];
  if(seen[id]||!titles[id])continue;seen[id]=1;
  const seg=html.slice(m.index,m.index+3000);
  const dur=(seg.match(/video-duration[^>]*>\s*<span>\s*([\d:]+)/)||[])[1]||'';
  out.push(mkItem(id,titles[id],covers[id]||'',dur?('时长 '+dur):'','','',''));}
 return out;}
async function listUrl(url,page){const items=await cached('list:'+url,async function(){
  return parseCards(await getHtml(url));});
 return{items:items,page:page,hasMore:items.length>=20,nextOffset:page+1};}
function mediaDefs(html){const out=[];
 const re=/"format":"(hls|mp4)","videoUrl":"([^"]+)"/g;let m;
 while((m=re.exec(html))!==null){const tail=html.slice(m.index,m.index+260);
  const qm=tail.match(/"quality":"(\d+)"/);
  out.push({format:m[1],url:m[2].replace(/\\\//g,'/').replace(/&amp;/g,'&'),q:qm?Number(qm[1]):0});}
 return out;}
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
 async home(){const r=await listUrl(SITE+'/?page=1',1);
  return{categories:CATS.map(function(c){return{id:c.id,name:c.name};}),items:r.items,hasMore:r.hasMore};},
 async category(arg){const page=pageArg(arg);const cid=catArg(arg,CATS,'home');
  const cat=CATS.filter(function(c){return c.id===cid;})[0]||CATS[0];
  const r=await listUrl(SITE+cat.path+'?page='+page,page);
  if(!r.items.length)throw host.error('E_PARSE',NAME+' 该分类暂时打不开，换个分类试试');
  return r;},
 async search(arg){const page=pageArg(arg);const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  const r=await listUrl(SITE+'/search/?'+qs({query:kw,page:page}),page);
  if(!r.items.length&&page===1)throw host.error('E_PARSE',NAME+' 没搜到「'+kw+'」，换个关键词试试');
  return r;},
 async detail(arg){const id=String((arg&&arg.id)||'').trim();
  if(!/^\d+$/.test(id))throw host.error('E_PARSE',NAME+' 详情参数无效');
  const html=await cached('detail:'+id,async function(){return getHtml(SITE+'/watch/'+id+'/');});
  const title=clean((html.match(/<title>([^<]+)<\/title>/)||[])[1]||id)
   .replace(/\s*-\s*YouPorn.*$/i,'').replace(/\s*\|\s*YouPorn.*$/i,'');
  if(!mediaDefs(html).length)
   throw host.error('E_PARSE',NAME+' 该视频无公开播放地址（可能需登录/年龄验证，不绕过），换一条试试');
  return detailOut(title,'','全站分类/榜单版；免费公开内容，需登录/年龄验证的内容不绕过。线路名带 '+VER+' 才是新版；播放内核保持「自动」',
   [],[{name:'线路1·MP4多画质 '+VER,episodes:[{id:epId([id]),name:'正片'}]}]);},
 async play(arg){const parts=parseEpId(String((arg&&(arg.episodeId||arg.id))||''));
  const id=parts[0];const ref=SITE+'/watch/'+id+'/';
  const html=await getHtml(ref);
  let defs=mediaDefs(html);
  if(!defs.length)throw host.error('E_NETWORK',NAME+' 暂无公开播放地址（可能需登录/年龄验证，不绕过）');
  if(defs[0].url.indexOf('/media/')>=0){
   const r=await httpText(defs[0].url,{headers:streamHeaders(ref)});
   if(r.status<200||r.status>=300)throw host.error('E_NETWORK',NAME+' 播放地址解析失败 HTTP '+r.status);
   let arr=[];try{arr=JSON.parse(r.body);}catch(e){}
   if(Array.isArray(arr)&&arr.length)defs=arr.map(function(x){
    return{format:x.format||'mp4',url:String(x.videoUrl||'').replace(/\\\//g,'/'),q:Number(x.quality)||0};})
    .filter(function(x){return x.url;});}
  defs.sort(function(a,b){return b.q-a.q;});
  const pref=defs.filter(function(d){return d.q>0&&d.q<=720;})[0]||defs[0];
  const ordered=[pref].concat(defs.filter(function(d){return d!==pref;}));
  const streams=[];
  for(let i=0;i<ordered.length&&streams.length<3;i++){
   try{streams.push(await streamFromUrl(ordered[i].url,
    '线路'+(streams.length+1)+'·'+(ordered[i].q?ordered[i].q+'P':ordered[i].format.toUpperCase()),ref));}catch(e){}}
  if(!streams.length)throw host.error('E_NETWORK',NAME+' 播放地址不可达，换一条试试');
  return{streams:streams};}
};
