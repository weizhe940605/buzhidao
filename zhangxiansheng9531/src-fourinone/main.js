// 国外四合一并发版 v1.0.0（i短剧 idj1 版，成人源，天天更新）
// 国外四合一并发版（Pornhub/YouPorn/XVideos/XNXX 四站汇总，成人源，可能需代理）：四站热门/最新/亚洲/熟女/女同/自拍分类并发汇总（单站失败不拖垮全列表）、四站搜索、HLS/MP4 多画质，列表实时拉取天天更新。只播公开内容。详情线路名带 v1.0.0 才是新版；播放内核保持自动。
// 列表/详情实时拉取（缓存最多 10 分钟，失败回退上次成功结果）；播放时现解析地址。
// 只播公开内容，不绕登录/人机验证/年龄门，不破解付费/VIP/DRM/签名。播放内核保持「自动」；详情线路名带 v1.0.0 才是新版。
const NAME = '国外四合一并发版';
const SLUG = 'fourinone';
const SITE = 'https://cn.pornhub.com';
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


const PH='https://cn.pornhub.com',YP='https://www.youporn.com',XV='https://www.xvideos.com',XN='https://www.xnxx.com';
function phParse(html){const out=[],seen={};
 const re=/data-video-vkey="([A-Za-z0-9]+)"([\s\S]*?)(?=data-video-vkey=|<\/ul>)/g;let m;
 while((m=re.exec(html))!==null&&out.length<40){if(seen[m[1]])continue;
  const block=m[2];
  const img=block.match(/<img[^>]*class="[^"]*videoThumb[^"]*"[^>]*>/);
  if(!img)continue;
  const title=clean((img[0].match(/alt="([^"]*)"/)||[])[1]||'');
  const cover=(img[0].match(/src="([^"]+)"/)||[])[1]||'';
  if(!title)continue;seen[m[1]]=1;
  const dur=clean((block.match(/class="duration"[^>]*>([^<]*)</)||[])[1]||'');
  out.push(mkItem(m[1],title,cover,dur,'',[],''));}
 return out;}
function ypParse(html){const titles={},covers={};let m;
 const tre=/<a href="\/watch\/(\d+)\/[^"]*" class="video-title[^"]*"[^>]*>([\s\S]*?)<\/a>/g;
 while((m=tre.exec(html))!==null){const t=clean(m[2]);if(t&&t!=='{title}')titles[m[1]]=t;}
 const cre=/<a href="\/watch\/(\d+)\/[^"]*"[^>]*data-poster='([^']+)'/g;
 while((m=cre.exec(html))!==null){if(!covers[m[1]])covers[m[1]]=m[2];}
 const out=[],seen={};const are=/<a href="\/watch\/(\d+)\/[^"]*"/g;
 while((m=are.exec(html))!==null&&out.length<40){const id=m[1];
  if(seen[id]||!titles[id])continue;seen[id]=1;
  const seg=html.slice(m.index,m.index+3000);
  const dur=(seg.match(/video-duration[^>]*>\s*<span>\s*([\d:]+)/)||[])[1]||'';
  out.push(mkItem(id,titles[id],covers[id]||'',dur?('时长 '+dur):'','','',''));}
 return out;}
function xvParse(html){const titles={};let m;
 const tre=/<a href="(\/video\.[a-z0-9]+\/[^"]+)" title="([^"]+)"/g;
 while((m=tre.exec(html))!==null){if(!titles[m[1]])titles[m[1]]=clean(m[2]);}
 const out=[],seen={};
 const re=/href="(\/video\.[a-z0-9]+\/[^"]+)"[\s\S]{0,900}?data-src="(https:\/\/thumbs?[^"]+)"/g;
 while((m=re.exec(html))!==null&&out.length<40){const path=m[1];
  if(seen[path])continue;seen[path]=1;
  const seg=html.slice(m.index,m.index+2500);
  const dur=clean((seg.match(/class="duration">([^<]+)</)||[])[1]||'');
  const slug=clean((path.split('/').pop()||'').replace(/_/g,' '));
  out.push(mkItem(path,titles[path]||slug,m[2],dur?('时长 '+dur):'','','',''));}
 return out;}
function xnParse(html){const out=[],seen={};
 const re=/<a (?:class="title" )?href="(\/video-[^"]+)" title="([^"]*)">/g;let m;
 const covers={};const cre=/(?:class="thumb-link" )?href="(\/video-[^"]+)"[^>]*>(?:<img[^>]*?data-src="([^"]+)"|[\s\S]*?data-src="([^"]+)")/g;let cm;
 while((cm=cre.exec(html))!==null)covers[cm[1]]=cm[2]||cm[3];
 while((m=re.exec(html))!==null&&out.length<40){if(seen[m[1]])continue;seen[m[1]]=1;
  const rest=html.slice(m.index,m.index+900);
  const meta=clean((rest.match(/<span class="left">([\s\S]*?)<\/span>/)||rest.match(/class="metadata">([\s\S]*?)<\/p>/)||[])[1]||'');
  out.push(mkItem(m[1].slice(1),m[2],covers[m[1]]||'',meta,'',[],''));}
 return out;}
const SITES={
 ph:{label:'Pornhub',base:PH,parse:phParse},
 yp:{label:'YouPorn',base:YP,parse:ypParse},
 xv:{label:'XVideos',base:XV,parse:xvParse},
 xn:{label:'XNXX',base:XN,parse:xnParse}};
async function siteList(key,url){const s=SITES[key];
 const items=await cached('list:'+url,async function(){return s.parse(await getHtml(url));});
 return items.map(function(it){const c={};Object.keys(it).forEach(function(k){c[k]=it[k];});
  c.id=key+'|'+it.id;c.remarks=(s.label+(it.remarks?' · '+it.remarks:'')).slice(0,56);return c;});}
async function safeList(key,url){try{return await siteList(key,url);}catch(e){return[];}}
function phMedia(html){const out=[];
 const re=/"format":"hls","videoUrl":"([^"]+)","quality":"(\d+)"/g;let m;
 while((m=re.exec(html))!==null)out.push({url:m[1].replace(/\\\//g,'/').replace(/&amp;/g,'&'),q:Number(m[2])});
 out.sort(function(a,b){return b.q-a.q;});
 const seen={},res=[];out.forEach(function(x){if(!seen[x.q]){seen[x.q]=1;res.push(x);}});
 return res;}
function ypMedia(html){const out=[];
 const re=/"format":"(hls|mp4)","videoUrl":"([^"]+)"/g;let m;
 while((m=re.exec(html))!==null){const tail=html.slice(m.index,m.index+260);
  const qm=tail.match(/"quality":"(\d+)"/);
  out.push({format:m[1],url:m[2].replace(/\\\//g,'/').replace(/&amp;/g,'&'),q:qm?Number(qm[1]):0});}
 return out;}
async function fourDetail(key,id){
 if(key==='ph'){const html=await cached('detail:ph:'+id,async function(){return getHtml(PH+'/view_video.php?viewkey='+id);});
  const title=clean((html.match(/<title>([^<]+)<\/title>/)||[])[1]||id).replace(/\s*&#124;\s*Pornhub.*$/,'').replace(/\s*\|\s*Pornhub.*$/,'');
  if(!phMedia(html).length)throw host.error('E_PARSE',NAME+' 该视频无公开播放地址（可能需登录/年龄验证，不绕过），换一条试试');
  return detailOut(title,'','Pornhub 免费公开内容。线路名带 '+VER+' 才是新版；播放内核保持「自动」',[],
   [{name:'线路1·Pornhub HLS多画质 '+VER,episodes:[{id:epId(['ph',id]),name:'正片'}]}]);}
 if(key==='yp'){const html=await cached('detail:yp:'+id,async function(){return getHtml(YP+'/watch/'+id+'/');});
  const title=clean((html.match(/<title>([^<]+)<\/title>/)||[])[1]||id).replace(/\s*-\s*YouPorn.*$/i,'').replace(/\s*\|\s*YouPorn.*$/i,'');
  if(!ypMedia(html).length)throw host.error('E_PARSE',NAME+' 该视频无公开播放地址（可能需登录/年龄验证，不绕过），换一条试试');
  return detailOut(title,'','YouPorn 免费公开内容。线路名带 '+VER+' 才是新版；播放内核保持「自动」',[],
   [{name:'线路1·YouPorn MP4多画质 '+VER,episodes:[{id:epId(['yp',id]),name:'正片'}]}]);}
 if(key==='xv'){const html=await cached('detail:xv:'+id,async function(){return getHtml(XV+id);});
  const title=clean((html.match(/property="og:title" content="([^"]+)"/)||[])[1]||id);
  const cover=clean((html.match(/property="og:image" content="([^"]+)"/)||[])[1]||'');
  if(!/setVideoHLS\(|setVideoUrlHigh\(|contentUrl/.test(html))throw host.error('E_PARSE',NAME+' 该视频无公开播放地址，换一条试试');
  return detailOut(title,cover,'XVideos 免费公开内容。线路名带 '+VER+' 才是新版；播放内核保持「自动」',[],
   [{name:'线路1·XVideos HLS '+VER,episodes:[{id:epId(['xv',id]),name:'正片'}]}]);}
 const html=await cached('detail:xn:'+id,async function(){return getHtml(XN+'/'+id);});
 const title=clean((html.match(/<title>([^<]+)<\/title>/)||[])[1]||id).replace(/\s*-\s*XNXX\.COM\s*$/i,'');
 const cover=clean((html.match(/property="og:image" content="([^"]+)"/)||[])[1]||'');
 return detailOut(title,cover,'XNXX 单集 HLS/MP4。线路名带 '+VER+' 才是新版；播放内核保持「自动」',[],
  [{name:'线路1·XNXX HLS '+VER,episodes:[{id:epId(['xn',id]),name:'正片'}]}]);}
async function fourPlay(key,id){
 if(key==='ph'){const ref=PH+'/view_video.php?viewkey='+id;
  const defs=phMedia(await getHtml(ref));
  if(!defs.length)throw host.error('E_NETWORK',NAME+' 暂无公开播放地址（可能需登录/年龄验证，不绕过）');
  const pref=defs.filter(function(d){return d.q<=720;})[0]||defs[defs.length-1];
  const ordered=[pref].concat(defs.filter(function(d){return d!==pref;}));
  const streams=[];
  for(let i=0;i<ordered.length&&streams.length<3;i++){
   try{streams.push(await streamFromUrl(ordered[i].url,'线路'+(streams.length+1)+'·Pornhub '+ordered[i].q+'P',ref));}catch(e){}}
  if(!streams.length)throw host.error('E_NETWORK',NAME+' 播放地址不可达，换一条试试');
  return{streams:streams};}
 if(key==='yp'){const ref=YP+'/watch/'+id+'/';
  let defs=ypMedia(await getHtml(ref));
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
   try{streams.push(await streamFromUrl(ordered[i].url,'线路'+(streams.length+1)+'·YouPorn '+(ordered[i].q?ordered[i].q+'P':ordered[i].format.toUpperCase()),ref));}catch(e){}}
  if(!streams.length)throw host.error('E_NETWORK',NAME+' 播放地址不可达，换一条试试');
  return{streams:streams};}
 const ref=(key==='xv'?XV+id:XN+'/'+id);
 const html=await getHtml(ref);const streams=[];
 const hls=(html.match(/setVideoHLS\('([^']+)'\)/)||[])[1];
 const high=(html.match(/setVideoUrlHigh\('([^']+)'\)/)||[])[1];
 const low=(html.match(/setVideoUrlLow\('([^']+)'\)/)||[])[1];
 const lab=key==='xv'?'XVideos':'XNXX';
 if(hls){try{streams.push(await streamFromUrl(hls,'线路1·'+lab+' HLS',ref));}catch(e){}}
 if(high){try{streams.push(await streamFromUrl(high,'线路2·'+lab+' MP4高清',ref));}catch(e){}}
 if(low&&streams.length<3){try{streams.push(await streamFromUrl(low,'线路3·'+lab+' MP4标清',ref));}catch(e){}}
 if(!streams.length){const cu=(html.match(/"contentUrl":\s*"(https:[^"]+\.mp4[^"]*)"/)||[])[1];
  if(cu){try{streams.push(await streamFromUrl(cu.replace(/&amp;/g,'&'),'线路1·'+lab+' MP4',ref));}catch(e){}}}
 if(!streams.length)throw host.error('E_NETWORK',NAME+' 暂无公开播放地址，换一条试试');
 return{streams:streams};}
function splitId(raw){const s=String(raw||'');const i=s.indexOf('|');
 if(i<0)return['ph',s];return[s.slice(0,i),s.slice(i+1)];}
async function fourSearch(kw,page){
 const lists=await Promise.all([
  safeList('ph',PH+'/video/search?'+qs({search:kw,page:page})),
  safeList('yp',YP+'/search/?'+qs({query:kw,page:page})),
  safeList('xv',XV+'/?'+qs({k:kw,p:page-1})),
  safeList('xn',XN+'/search/'+encodeURIComponent(kw.replace(/\s+/g,'+'))+'/'+(page-1))]);
 const out=[];const max=Math.max.apply(null,lists.map(function(l){return l.length;}).concat([0]));
 for(let i=0;i<max;i++)lists.forEach(function(l){if(l[i])out.push(l[i]);});
 return out;}

const CATS=[
 {id:'hot',name:'四站热门',urls:{ph:'/video?o=mv',yp:'/most_viewed/',xv:'/best',xn:'/hits/day'}},
 {id:'new',name:'四站最新',urls:{ph:'/video?o=mr',yp:'/',xv:'/new/',xn:'/hits'}},
 {id:'asian',name:'亚洲',urls:{ph:'/video?c=111',yp:'/search/?query=asian',xv:'/?k=asian',xn:'/search/asian'}},
 {id:'milf',name:'熟女/人妻',urls:{ph:'/video?c=28',yp:'/category/milf/',xv:'/?k=milf',xn:'/search/milf'}},
 {id:'lesbian',name:'女同',urls:{ph:'/video?c=27',yp:'/category/lesbian/',xv:'/?k=lesbian',xn:'/search/lesbian'}},
 {id:'amateur',name:'自拍',urls:{ph:'/video?o=mv&c=3',yp:'/category/amateur/',xv:'/c/Amateur-65/',xn:'/search/amateur'}}];
function pageUrl(key,path,page){
 if(key==='xv'&&path==='/new/')return XV+'/new/'+page;
 if(page<=1)return SITES[key].base+path;
 if(key==='ph')return PH+path+(path.indexOf('?')>=0?'&':'?')+'page='+page;
 if(key==='yp')return YP+path+(path.indexOf('?')>=0?'&':'?')+'page='+page;
 if(key==='xv'){if(path==='/best')return XV+'/best';
  if(path==='/new/')return XV+'/new/'+page;
  if(path.indexOf('/?k=')===0)return XV+path+'&p='+(page-1);
  return XV+path+page;}
 if(path.indexOf('/search/')===0)return XN+path+'/'+(page-1);
 return XN+path+'/'+page;}
async function merged(cat,page){
 const keys=['ph','yp','xv','xn'];
 const lists=await Promise.all(keys.map(function(k){return safeList(k,pageUrl(k,cat.urls[k],page));}));
 const out=[];const max=Math.max.apply(null,lists.map(function(l){return l.length;}).concat([0]));
 for(let i=0;i<max;i++)lists.forEach(function(l){if(l[i])out.push(l[i]);});
 return out;}
export default{
 async home(){const items=await merged(CATS[0],1);
  if(!items.length)throw host.error('E_NETWORK',NAME+' 四站暂时都打不开（可能需代理），稍后再试');
  return{categories:CATS.map(function(c){return{id:c.id,name:c.name};}),items:items,hasMore:true};},
 async category(arg){const page=pageArg(arg);const cid=catArg(arg,CATS,'hot');
  const cat=CATS.filter(function(c){return c.id===cid;})[0]||CATS[0];
  const items=await merged(cat,page);
  if(!items.length)throw host.error('E_PARSE',NAME+' 该分类暂时打不开（可能需代理），换个分类试试');
  return{items:items,page:page,hasMore:items.length>=20};},
 async search(arg){const page=pageArg(arg);const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  const items=await fourSearch(kw,page);
  if(!items.length&&page===1)throw host.error('E_PARSE',NAME+' 没搜到「'+kw+'」，换个关键词试试');
  return{items:items,page:page,hasMore:items.length>=20};},
 async detail(arg){const p=splitId(String((arg&&arg.id)||''));return fourDetail(p[0],p[1]);},
 async play(arg){const parts=parseEpId(String((arg&&(arg.episodeId||arg.id))||''));
  return fourPlay(parts[0],parts[1]);}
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
