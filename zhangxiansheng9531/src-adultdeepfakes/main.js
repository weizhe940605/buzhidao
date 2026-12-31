// AdultDeepFakes v1.0.0（i短剧 idj1 版，天天更新）
// AdultDeepFakes（adultdeepfakes.com 公开站）：最新/最多观看/最高评分/Asian/Japanese/Korean、站内搜索、MP4 播放。列表实时拉取天天更新；播放直链按站点播放器公开算法还原后现取 CDN 地址。全站公开免费无需登录。详情线路名带 v1.0.0 才是新版；播放内核保持自动。
// 列表/详情实时拉取（缓存最多 10 分钟，失败回退上次成功结果）；播放时现取地址。
// 只播公开内容，不绕登录/人机验证/年龄门/实名，不破解付费/VIP/DRM/私有签名/清单解密。播放内核保持「自动」；详情线路名带 v1.0.0 才是新版。
const NAME = 'AdultDeepFakes';
const SLUG = 'adultdeepfakes';
const SITE = 'https://adultdeepfakes.com';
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


const CATS=[{id:'new',name:'最新',path:'/videos/'},
 {id:'viewed',name:'最多观看',path:'/most-viewed/'},
 {id:'rated',name:'最高评分',path:'/top-rated/'},
 {id:'asian',name:'Asian',path:'/categories/asian/'},
 {id:'japanese',name:'Japanese',path:'/categories/japanese/'},
 {id:'korean',name:'Korean',path:'/categories/2-korean/'}];
function parseCards(html){const out=[],seen={};
 const re=/<a href="https:\/\/adultdeepfakes\.com\/videos\/(\d+-[^"]+?)\/" title="([^"]+)"\s*>/g;let m;
 while((m=re.exec(html))!==null){const slug=m[1];if(seen[slug])continue;
  const seg=html.slice(m.index,m.index+1400);
  const cover=(seg.match(/<img[^>]+src="(https:\/\/adultdeepfakes\.com\/contents\/[^"]+)"/)||[])[1]||'';
  seen[slug]=1;out.push(mkItem(slug,m[2],cover,'','',[],''));}
 return out;}
async function listUrl(url){return cached('list:'+url,async function(){
 return parseCards(await getHtml(url));});}
function catUrl(cid,page){const c=CATS.filter(function(x){return x.id===cid;})[0]||CATS[0];
 return SITE+c.path+(page>1?(page+'/'):'');}
function kvsToken(code){code=String(code||'').replace(/\$/g,'');
 if(!/^\d+$/.test(code))return null;
 const values=code.split('').map(Number);
 const mod=code.replace(/0/g,'1');const center=Math.floor(mod.length/2);
 const front=Number(mod.slice(0,center+1));const back=Number(mod.slice(center));
 const product=String(4*Math.abs(front-back));
 const digits=product.slice(0,center+1).split('').map(Number);
 const tok=[];
 for(let i=0;i<digits.length;i++)for(let o=0;o<4;o++){
  if(values[i+o]===undefined)return null;
  tok.push((values[i+o]+digits[i])%10);}
 return tok;}
function kvsReal(url,code){if(url.indexOf('function/0/')!==0)return url;
 const rest=url.slice(11);const tok=kvsToken(code);
 if(!tok||tok.length<32)return rest;
 const scheme=rest.indexOf('://')+3;const ps=scheme+rest.slice(scheme).indexOf('/');
 const head=rest.slice(0,ps);const parts=rest.slice(ps).split('/');
 const seg=parts[3]||'';if(seg.length<32)return rest;
 const h=seg.slice(0,32).split('');const idx=[];
 for(let i=0;i<32;i++)idx.push(i);
 let accum=0;
 for(let src=31;src>=0;src--){accum+=tok[src];const dest=(src+accum)%32;
  const t=idx[src];idx[src]=idx[dest];idx[dest]=t;}
 parts[3]=idx.map(function(i){return h[i];}).join('')+seg.slice(32);
 return head+parts.join('/');}
async function rawGet(url,ref,cookies,range){const req={url:url,method:'GET',timeout:20000,
  headers:{'User-Agent':UA,'Accept':'*/*','Referer':ref||(SITE+'/')}};
 if(range)req.headers['Range']=range;
 if(cookies&&Object.keys(cookies).length)req.cookies=cookies;
 const r=await host.http.request(req);
 const b=(r&&(r.body!==undefined?r.body:(r.text!==undefined?r.text:r.data)))||'';
 return{status:Number(r&&r.status)||0,body:typeof b==='string'?b:'',
  url:String((r&&r.url)||''),headers:(r&&r.headers)||{}};}
function parseCookies(headers){const out={};
 const sc=String(headers['set-cookie']||headers['Set-Cookie']||'');
 const re=/(?:^|,\s*)([A-Za-z0-9_\-]+)=([^;,]*)/g;let m;
 while((m=re.exec(sc))!==null){if(!/^(expires|max-age|path|domain|secure|httponly|samesite)$/i.test(m[1]))out[m[1]]=m[2];}
 return out;}
export default{
 async home(){const items=await listUrl(catUrl('new',1));
  return{categories:CATS.map(function(c){return{id:c.id,name:c.name};}),items:items,hasMore:false};},
 async category(arg){const page=pageArg(arg);const cid=catArg(arg,CATS,'new');
  const items=await listUrl(catUrl(cid,page));
  if(!items.length&&page===1)throw host.error('E_PARSE',NAME+' 该分类暂时打不开，换个分类试试');
  return{items:items,page:page,hasMore:items.length>=15};},
 async search(arg){const page=pageArg(arg);const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  const items=await listUrl(SITE+'/search/?q='+encodeURIComponent(kw)+(page>1?('&page='+page):''));
  if(!items.length&&page===1)throw host.error('E_PARSE',NAME+' 没搜到「'+kw+'」，换个关键词试试');
  return{items:items,page:page,hasMore:items.length>=15};},
 async detail(arg){const slug=String((arg&&arg.id)||'').trim();
  if(!/^\d+-[a-z0-9\-_]+$/i.test(slug))throw host.error('E_PARSE',NAME+' 详情参数无效');
  const html=await cached('detail:'+slug,async function(){return getHtml(SITE+'/videos/'+slug+'/');});
  const title=clean((html.match(/video_title:\s*'([^']+)'/)||[])[1]||slug);
  const cover=(html.match(/https:\/\/adultdeepfakes\.com\/contents\/videos_screenshots\/[^"']+\.jpg/)||[])[0]||'';
  const lines=[{name:'公开线 '+VER,episodes:[{id:epId([slug]),name:'正片'}]}];
  return detailOut(title,cover,'全站公开免费，播放时现取 MP4。线路名带 '+VER+' 才是新版；播放内核保持「自动」',[],lines);},
 async play(arg){const parts=parseEpId(String((arg&&(arg.episodeId||arg.id))||''));
  const slug=parts[0];const ref=SITE+'/videos/'+slug+'/';
  const page=await rawGet(ref,SITE+'/');
  if(page.status===429)throw host.error('E_NETWORK',NAME+' 站点限流（HTTP 429），稍后再试');
  if(page.status<200||page.status>=300)throw host.error('E_NETWORK',NAME+' 详情请求失败（HTTP '+page.status+'）');
  const code=(page.body.match(/license_code:\s*'([^']+)'/)||[])[1]||'';
  const cookies=parseCookies(page.headers);
  const cands=[];let m;
  const re=/(video_alt_url2|video_alt_url|video_url):\s*'([^']+)'/g;
  const found={};
  while((m=re.exec(page.body))!==null){if(!found[m[1]])found[m[1]]=m[2];}
  ['video_alt_url2','video_alt_url','video_url'].forEach(function(k){
   if(found[k])cands.push({label:(found[k].match(/_(\d+p)\.mp4/)||[])[1]||'MP4',url:kvsReal(found[k],code)});});
  if(!cands.length)throw host.error('E_PARSE',NAME+' 详情无公开播放地址，换一部试试');
  const streams=[];let lastErr=null;
  for(let i=0;i<cands.length&&streams.length<2;i++){
   try{const probe=await rawGet(cands[i].url,ref,cookies,'bytes=0-1023');
    if(probe.status===429)throw new Error('HTTP 429');
    const finalUrl=(probe.url&&probe.url!==cands[i].url)?probe.url:
     String(probe.headers.location||probe.headers.Location||'');
    if(finalUrl&&/^https:\/\//.test(finalUrl))
     streams.push({name:'线路'+(streams.length+1)+'·'+cands[i].label+' '+VER,
      url:finalUrl,format:'mp4',headers:streamHeaders(ref)});
    else if(probe.status>=200&&probe.status<400)
     streams.push({name:'线路'+(streams.length+1)+'·'+cands[i].label+' '+VER,
      url:cands[i].url,format:'mp4',
      headers:Object.assign({},streamHeaders(ref),
       cookies.kt_ips?{'Cookie':'kt_ips='+cookies.kt_ips}:{})});
    else throw new Error('HTTP '+probe.status);
   }catch(e){lastErr=e;if(/429/.test(String(e&&e.message||e)))break;}}
  if(!streams.length)throw host.error('E_NETWORK',NAME+' 播放地址暂不可达（'+String(lastErr&&lastErr.message||lastErr).slice(0,60)+'），稍后再试');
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
