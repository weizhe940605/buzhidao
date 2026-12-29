// 6181105 视频 v1.0.1（i短剧 idj1 版，天天更新）
// 6181105.xyz 导航的公开镜像站（6181029/6181030/618041/6181028.xyz）：15 个分类、搜索、单集 HLS（AES-128），
// 列表实时拉取（缓存≤10分钟）；播放时现拉清单并内联（密钥/分片地址绝对化），另给直连清单线路。
// 封面在非标准端口上，宿主拦截，故不显示封面。只播公开内容，不绕登录、不破解付费/VIP/DRM/签名。
// 播放内核保持「自动」；详情线路名带 v1.0.1 才是新版。
const NAME='6181105 视频';const PREFIX='v6181105';
const BASES=['https://6181029.xyz','https://6181030.xyz','https://618041.xyz','https://6181028.xyz'];
const SITE=BASES[0];

const VER='v1.0.1';
const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const TTL=10*60*1000;
function clean(s){return String(s===undefined||s===null?'':s).replace(/<[^>]+>/g,' ')
 .replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"')
 .replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>')
 .replace(/&#(\d+);/g,function(_,n){return String.fromCharCode(Number(n));})
 .replace(/\s+/g,' ').trim();}
function cacheKey(s){let h=5381;const str=String(s);
 for(let i=0;i<str.length;i++)h=((h<<5)+h+str.charCodeAt(i))>>>0;
 return PREFIX+'_c1_'+h.toString(36)+'_'+str.length;}
function cacheRead(key){try{const c=host.storage.get(cacheKey(key));if(!c)return null;
 const o=typeof c==='string'?JSON.parse(c):c;return(o&&o.data!==undefined)?o:null;}catch(e){return null;}}
function cacheWrite(key,data){try{host.storage.set(cacheKey(key),JSON.stringify({t:Date.now(),data:data}));}catch(e){}}
async function cached(key,loader){const hit=cacheRead(key);
 if(hit&&Date.now()-hit.t<TTL)return hit.data;
 try{const data=await loader();cacheWrite(key,data);return data;}
 catch(e){if(hit)return hit.data;throw e;}}
async function httpText(url,opts){opts=opts||{};
 const req={url:url,method:opts.method||'GET',timeout:opts.timeout||20000,
  headers:opts.headers||{'User-Agent':UA,'Accept':'*/*','Referer':SITE+'/'}};
 if(opts.body!==undefined)req.body=opts.body;
 if(opts.cookies)req.cookies=opts.cookies;
 const r=await __reqFallback(req);
 const body=(r&&(r.body!==undefined?r.body:(r.text!==undefined?r.text:r.data)))||'';
 return{status:Number(r&&r.status)||0,body:typeof body==='string'?body:JSON.stringify(body)};}
async function getHtml(url){const r=await httpText(url);
 if(r.status===429)throw host.error('E_NETWORK',NAME+' 站点限流（HTTP 429），稍后再试');
 if(r.status<200||r.status>=300)throw host.error('E_NETWORK',NAME+' 请求失败（HTTP '+r.status+'），稍后再试');
 return r.body;}
function absolutize(uri,baseUrl){uri=String(uri||'').trim();
 if(/^https?:\/\//i.test(uri))return uri;
 const m=String(baseUrl).match(/^(https?:\/\/[^/]+)(\/[^?#]*)?/i);
 if(!m)return uri;
 if(uri.indexOf('//')===0)return m[1].split(':')[0]+':'+uri;
 if(uri.charAt(0)==='/')return m[1]+uri;
 const dir=(m[2]||'/').replace(/[^/]*$/,'');
 const parts=(dir+uri).split('/');const out=[];
 parts.forEach(function(seg){if(seg==='..')out.pop();else if(seg!=='.')out.push(seg);});
 return m[1]+out.join('/');}
function streamHeaders(referer){return{'User-Agent':UA,'Referer':referer||(SITE+'/'),'Accept':'*/*'};}
async function inlinePlaylist(url,referer){
 const r=await httpText(url,{timeout:20000,headers:streamHeaders(referer)});
 if(r.status<200||r.status>=300||r.body.indexOf('#EXTM3U')!==0)
  throw new Error('清单拉取失败 HTTP '+r.status);
 let segs=0;
 const out=r.body.replace(/\r/g,'').split('\n').map(function(line){
  const t=line.trim();if(!t)return line;
  if(t.charAt(0)==='#')return line.replace(/URI="([^"]+)"/g,function(_,u){
   return 'URI="'+absolutize(u,url)+'"';});
  segs++;return absolutize(t,url);});
 if(!segs)throw new Error('清单无分片');
 return out.join('\n');}
async function streamFromUrl(url,label,referer){
 url=String(url||'').trim();if(!url)throw new Error('无播放地址');
 const headers=streamHeaders(referer);const name=label+' '+VER;
 if(/^https:\/\//i.test(url)){
  const pm=url.match(/^https:\/\/[^/:]+:(\d+)(\/|$)/i);
  if(pm&&pm[1]!=='443')throw new Error('播放地址带非标准端口 :'+pm[1]);
  const format=/\.m3u8(\?|#|$)/i.test(url)?'hls':(/\.flv(\?|#|$)/i.test(url)?'video/x-flv':'mp4');
  return{name:name,url:url,format:format,headers:headers};}
 if(/^http:\/\//i.test(url)&&/\.m3u8(\?|#|$)/i.test(url)){
  const manifest=await inlinePlaylist(url,referer);
  return{name:name,url:SITE+'/',format:'hls',hlsManifest:manifest,headers:headers};}
 if(/^http:\/\//i.test(url)){
  return{name:name,url:SITE+'/',format:'hls',
   hlsManifest:'#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:3600\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:3600.0,\n'+url+'\n',
   headers:headers};}
 throw new Error('播放地址格式异常');}
function mkItem(id,title,cover,remarks,tags,desc){
 cover=cover?absolutize(clean(cover),SITE+'/'):'';
 if(cover.indexOf('http://')===0)cover='https://'+cover.slice(7);
 if(/:\d+\//.test(cover.replace(/^https?:\/\/[^/]+/,'').slice(0,0))){}
 const pm=cover.match(/^https:\/\/[^/:]+:(\d+)\//i);
 if(pm&&pm[1]!=='443')cover='';
 return{id:String(id),title:clean(title),cover:cover,
  coverHeaders:cover?{'User-Agent':UA,'Referer':SITE+'/'}:undefined,
  author:'',desc:clean(desc||'').slice(0,200),
  tags:(tags||[]).map(clean).filter(function(x){return x;}).slice(0,6),
  remarks:clean(remarks||'').slice(0,56)};}
function epId(parts){return parts.map(function(p){return encodeURIComponent(String(p));}).join('|');}
function parseEpId(raw){return String(raw||'').split('|').map(function(p){
 try{return decodeURIComponent(p);}catch(e){return p;}});}
function pageArg(arg){return Math.max(1,Number(arg&&arg.page)||1);}
function catArg(arg,cats,def){let cid=String((arg&&arg.id)||def);
 const f=(arg&&Array.isArray(arg.filters))?arg.filters.map(String):[];
 if(cid==='__filter'||f.length){const hit=f.filter(function(x){
  return cats.some(function(c){return c.id===x||('cat:'+c.id)===x;});})[0];
  if(hit)cid=hit.replace(/^cat:/,'');else if(cid==='__filter')cid=def;}return cid;}
function detailOut(title,cover,desc,tags,lines){const first=lines[0]?lines[0].episodes.length:0;
 return{title:clean(title),cover:cover||'',
  coverHeaders:cover?{'User-Agent':UA,'Referer':SITE+'/'}:undefined,
  author:'',description:String(desc||'').slice(0,800),desc:String(desc||''),
  tags:(tags||[]).slice(0,8),totalEps:first,
  episodeLabel:first>1?('共'+first+'集'):'正片',lines:lines};}

const CATS=[
 {id:'1',name:'全部视频'},{id:'13',name:'香蕉精品'},{id:'22',name:'制服诱惑'},
 {id:'6',name:'国产视频'},{id:'8',name:'清纯少女'},{id:'9',name:'辣妹大奶'},
 {id:'10',name:'女同专属'},{id:'11',name:'素人出演'},{id:'12',name:'角色扮演'},
 {id:'20',name:'人妻熟女'},{id:'23',name:'日韩剧情'},{id:'21',name:'经典伦理'},
 {id:'7',name:'成人动漫'},{id:'14',name:'精品二区'},{id:'40',name:'精品三区'}
];
function dec(s){let out='';s=String(s||'');
 for(let i=0;i<s.length;i++)out+=String.fromCharCode(128^s.charCodeAt(i));return out;}
async function getHtmlAny(path){
 let lastErr=null;
 for(let i=0;i<BASES.length;i++){
  try{const html=await getHtml(BASES[i]+path);
   if(html.indexOf('vodbox')>=0||path.indexOf('/wd/')>=0)return html;
   lastErr=host.error('E_PARSE',NAME+' 镜像返回异常');}
  catch(e){lastErr=e;if(String(e&&e.message).indexOf('429')>=0)throw e;}
 }
 throw lastErr||host.error('E_NETWORK',NAME+' 站点打不开，稍后再试');
}
function parseCards(html){
 const out=[],seen={};
 const re=/<a class="vodbox" href="[^"]*[?&](?:v=(https:\/\/[^&"]+\.m3u8)|m=(\d+))[^"]*">[\s\S]{0,400}?<p class="km-script">([^<]+)<\/p>/g;
 let m;
 while((m=re.exec(html))!==null){
  const url=m[1]?clean(m[1]):('m:'+m[2]);const title=clean(dec(m[3]));
  if(seen[url]||!title)continue;seen[url]=1;
  out.push(mkItem(epId([title,url]),title,'','',[],''));
 }
 return out;
}
async function listPath(path,page){
 const items=await cached('list:'+path,async function(){return parseCards(await getHtmlAny(path));});
 return{items:items,page:page,hasMore:items.length>=16,nextOffset:page+1};
}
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
 async home(){const r=await listPath('/index.php/vod/type/id/1/page/1.html',1);
  return{categories:CATS.map(function(c){return{id:c.id,name:c.name};}),items:r.items,hasMore:true};},
 async category(arg){const page=pageArg(arg);const cid=catArg(arg,CATS,'1');
  const cat=CATS.filter(function(c){return c.id===cid;})[0]||CATS[0];
  const r=await listPath('/index.php/vod/type/id/'+cat.id+'/page/'+page+'.html',page);
  if(!r.items.length)throw host.error('E_PARSE',NAME+' 该分类暂时打不开，换个分类试试');
  return r;},
 async search(arg){const page=pageArg(arg);const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  const r=await listPath('/index.php/vod/type/id/2/wd/'+encodeURIComponent(kw)+'/page/'+page+'.html',page);
  if(!r.items.length)throw host.error('E_PARSE',NAME+' 没搜到「'+kw+'」，换个关键词试试');
  return r;},
 async detail(arg){const parts=parseEpId(String((arg&&arg.id)||''));
  const title=parts[0]||NAME;const url=parts[1]||'';
  if(!url)throw host.error('E_PARSE',NAME+' 详情参数无效');
  return detailOut(title,'','单集 HLS（AES-128，播放时现拉清单内联）。线路名带 '+VER+' 才是新版；播放内核保持「自动」',[],
   [{name:'线路1·内联清单 '+VER,episodes:[{id:epId([title,url]),name:'正片'}]}]);},
 async play(arg){const parts=parseEpId(String((arg&&(arg.episodeId||arg.id))||''));
  let url=parts[1]||'';
  if(url.indexOf('m:')===0){
   const r=await httpText('https://h5.xxoo475.org/api/v2/vod/reqplay/'+url.slice(2),
    {timeout:20000,headers:streamHeaders(SITE+'/')});
   let j=null;try{j=JSON.parse(r.body);}catch(e){}
   const d=j&&j.data;
   url=clean((d&&(j.retcode===3?d.httpurl_preview:d.httpurl))||'').replace('?300','');
  }
  if(!/^https:\/\//i.test(url))throw host.error('E_NETWORK',NAME+' 无公开播放地址，换一部试试');
  const streams=[];
  try{
   const master=await httpText(url,{timeout:20000,headers:streamHeaders(SITE+'/')});
   let variant='';
   if(master.status>=200&&master.status<300){
    const lines=master.body.replace(/\r/g,'').split('\n');
    for(let i=0;i<lines.length;i++){
     const t=lines[i].trim();
     if(t&&t.charAt(0)!=='#'){variant=absolutize(t,url);break;}
    }
   }
   const manifest=await inlinePlaylist(variant||url,SITE+'/');
   streams.push({name:'线路1·内联清单 '+VER,url:SITE+'/',format:'hls',
    hlsManifest:manifest,headers:streamHeaders(SITE+'/')});
  }catch(e){}
  try{streams.push(await streamFromUrl(url,'线路2·直连HLS',SITE+'/'));}catch(e){}
  if(!streams.length)throw host.error('E_NETWORK',NAME+' 播放清单拉取失败，稍后再试');
  return{streams:streams};}
};
