// AI色 v1.0.2（i短剧 idj1 版，成人源，实时拉取天天更新）
// cmyy.dblawqg.com 公开站：最新/AI短剧/普通视频/五分类，详情分集 HLS（stream11.shdtjx.cn）。
// 图集图文不做；只播公开内容，不绕登录/年龄门/付费；播放内核保持「自动」；详情线路名带 v1.0.2 才是新版。
const NAME='AI色';const SLUG='aise';
const SITE='https://cmyy.dblawqg.com';
const STREAM='https://stream11.shdtjx.cn';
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


const CATS=[{id:'home',name:'最新',path:'/'},{id:'series',name:'AI短剧',path:'/series'},
 {id:'movies',name:'普通视频',path:'/movies'},
 {id:'ns-category-6',name:'网红自拍',path:'/list/ns-category-6'},
 {id:'ns-category-1',name:'日韩性爱',path:'/list/ns-category-1'},
 {id:'ns-category-2',name:'欧美性爱',path:'/list/ns-category-2'},
 {id:'ns-category-4',name:'成人卡通',path:'/list/ns-category-4'},
 {id:'ns-category-12',name:'同性自慰',path:'/list/ns-category-12'}];
function parseCards(html){const out=[],seen={};
 const re=/<a[^>]+href="\/watch\/(mc-[0-9a-f]+|ns-video-\d+)"[^>]*>([\s\S]*?)<\/a>/g;let m;
 while((m=re.exec(html))!==null){if(seen[m[1]])continue;
  const inner=m[2];
  const cover=(inner.match(/<img[^>]+src="([^"]+)"/)||[])[1]||'';
  let text=clean(inner);
  const dur=(text.match(/^\d{1,2}:\d{2}(:\d{2})?/)||[])[0]||'';
  text=text.replace(/^\d{1,2}:\d{2}(:\d{2})?\s*/,'')
   .replace(/\s*[\d.]+[万千]?次播放.*$/,'').trim();
  if(!text)continue;seen[m[1]]=1;
  out.push(mkItem(m[1],text,cover,(dur?('时长 '+dur+' · '):'')+'多集/单集','',[],''));
  if(out.length>=48)break;}
 return out;}
async function listPath(path,page){const url=SITE+path+(page>1?('?page='+page):'');
 const items=await cached('list:'+url,async function(){return parseCards(await getHtml(url));});
 return{items:items,page:page,hasMore:items.length>=20,nextOffset:page+1};}
function episodesOf(html){const t=html.replace(/\\"/g,'"').replace(/\\\//g,'/');
 const eps=[],seen={};
 const re=/"episodeNumber":(\d+),"displayTitle":"([^"]*)","sortOrder":\d+,"videoPath":"([^"]+)"/g;let m;
 while((m=re.exec(t))!==null){if(seen[m[3]])continue;seen[m[3]]=1;
  eps.push({n:Number(m[1]),name:clean(m[2]),path:m[3]});}
 if(!eps.length){const re2=/"videoPath":"([^"]+\.m3u8)"/g;let k=0;
  while((m=re2.exec(t))!==null){if(seen[m[1]])continue;seen[m[1]]=1;k++;
   eps.push({n:k,name:'',path:m[1]});if(k>=60)break;}}
 eps.sort(function(a,b){return a.n-b.n;});
 return eps;}
async function watchHtml(id){return cached('detail:'+id,async function(){
 return getHtml(SITE+'/watch/'+id);});}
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
 async home(){const r=await listPath('/',1);
  return{categories:CATS.map(function(c){return{id:c.id,name:c.name};}),items:r.items,hasMore:true};},
 async category(arg){const page=pageArg(arg);const cid=catArg(arg,CATS,'home');
  const cat=CATS.filter(function(c){return c.id===cid;})[0]||CATS[0];
  const r=await listPath(cat.path,page);
  if(!r.items.length)throw host.error('E_PARSE',NAME+'「'+cat.name+'」暂时没内容，换个分类试试');
  return r;},
 async search(arg){const page=pageArg(arg);const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  const low=kw.toLowerCase();let pool=[];
  const paths=['/','/series','/movies'];
  for(let i=0;i<paths.length;i++){
   try{const r=await listPath(paths[i],1);pool=pool.concat(r.items);}catch(e){}}
  const seen={},items=pool.filter(function(it){
   if(seen[it.id])return false;seen[it.id]=1;
   return it.title.toLowerCase().indexOf(low)>=0;});
  if(!items.length&&page===1)
   throw host.error('E_PARSE',NAME+' 没搜到「'+kw+'」（站内搜索为前端页，插件按最新/AI短剧/普通视频标题匹配），换个关键词试试');
  return{items:items,page:page,hasMore:false};},
 async detail(arg){const id=String((arg&&arg.id)||'').trim();
  if(!/^(mc-[0-9a-f]+|ns-video-\d+)$/i.test(id))throw host.error('E_PARSE',NAME+' 详情参数无效');
  const html=await watchHtml(id);
  const title=clean((html.match(/<title>([^<]+)<\/title>/)||[])[1]||id)
   .replace(/\s*·\s*AI色.*$/,'');
  const cover=clean((html.match(/property="og:image" content="([^"]+)"/)||[])[1]||'');
  const eps=episodesOf(html);
  if(!eps.length)throw host.error('E_PARSE',NAME+' 该内容暂无公开分集播放地址，换一部试试');
  return detailOut(title,cover,'分集 HLS 直连；图集图文不做。线路名带 '+VER+' 才是新版；播放内核保持「自动」',
   [],[{name:'线路1·HLS'+(eps.length>1?('·'+eps.length+'集'):'')+' '+VER,
    episodes:eps.map(function(ep,i){return{id:epId([id,String(i),ep.path]),
     name:eps.length>1?('第'+(i+1)+'集'+(ep.name&&ep.name!=='正片'?(' '+ep.name):'')):'正片'};})} ]);},
 async play(arg){const parts=parseEpId(String((arg&&(arg.episodeId||arg.id))||''));
  const id=parts[0],idx=Number(parts[1])||0;let path=parts[2]||'';
  const html=await getHtml(SITE+'/watch/'+id);
  const eps=episodesOf(html);
  if(eps[idx])path=eps[idx].path;
  if(!path)throw host.error('E_NETWORK',NAME+' 暂无公开播放地址，换一部试试');
  const url=/^https?:\/\//i.test(path)?path:(STREAM+(path.charAt(0)==='/'?path:('/'+path)));
  return{streams:[await streamFromUrl(url,'线路1·HLS',SITE+'/watch/'+id)]};}
};
