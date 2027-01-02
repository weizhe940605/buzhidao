// 尤物百科 v1.0.0（i短剧 idj1 版，天天更新）
// 尤物百科（u5book.com 公开站，成人源）：最新推荐/尤物热门/今日更新/推特/onlyfans/糖心vlog/麻豆女神/尤物短剧/尤物混剪/尤物吃瓜/UP主作者/尤物标签，列表实时拉取天天更新，搜索、选集与站内 HLS 播放。付费/登录内容不绕过。播放内核保持自动；详情线路名带 v1.0.0 才是新版。
// 列表/详情实时拉取公开页面/接口（缓存最多 10 分钟，失败回退上次成功结果）；播放时现取地址。
// 只播公开内容，不绕登录/人机验证/年龄门，不破解付费/VIP/DRM/签名/加密。播放内核保持「自动」；详情线路名带 v1.0.0 才是新版。
const NAME = '尤物百科';
const SLUG = 'u5book';
const SITE = 'https://u5book.com';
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


const CATS = [
 {id:'latest',name:'最新推荐',path:'/'},
 {id:'hot',name:'尤物热门',path:'/sort/hot/'},
 {id:'today',name:'今日更新',path:'/sort/today/'},
 {id:'twitter',name:'推特',path:'/category/twitter/'},
 {id:'onlyfans',name:'onlyfans',path:'/category/onlyfans/'},
 {id:'tangxin',name:'糖心vlog',path:'/category/tangxin/'},
 {id:'madou',name:'麻豆女神',path:'/category/madou/'},
 {id:'duanju',name:'尤物短剧',path:'/category/duanju/'},
 {id:'hunjian',name:'尤物混剪',path:'/category/hunjian/'},
 {id:'chigua',name:'尤物吃瓜',path:'/category/chigua/'},
 {id:'ups',name:'UP主作者',path:'/ups/sort/post_order/'},
 {id:'tags',name:'尤物标签',path:'/tags'}
];
function pagePath(path,page){return page>1?(path.replace(/\/?$/,'/')+'page/'+page+'/'):path;}
function parseCards(html){
 const out=[],seen={};
 const re=/<a class="link[^"]*" href="\/archives\/(\d+)\/">\s*<h2[^>]*>([\s\S]*?)<\/h2>/g;
 let m;
 while((m=re.exec(html))!==null){
  if(seen[m[1]]||!clean(m[2]))continue;seen[m[1]]=1;
  const chunk=html.slice(m.index,m.index+1800);
  const cov=(chunk.match(/data-src="(https:\/\/[^"]+\.cloudfront\.net[^"]*)"/)||[])[1]||'';
  out.push(mkItem(m[1],m[2],cov,'','','',''));
 }
 if(!out.length){
  const re2=/"@id":"https?:\/\/u5book\.com\/archives\/(\d+)\/","headline":"([^"]+)"[\s\S]{0,600}?"image":"([^"]+)"/g;
  while((m=re2.exec(html))!==null){
   if(seen[m[1]])continue;seen[m[1]]=1;
   out.push(mkItem(m[1],m[2],m[3].replace(/\\\//g,'/'),'','','',''));
  }
 }
 return out;
}
function parseUps(html){
 const out=[],seen={};
 const re=/<a class="flex items-center" href="\/author\/(\d+)\/">[\s\S]{0,500}?<h2[^>]*>([\s\S]*?)<\/h2>/g;
 let m;
 while((m=re.exec(html))!==null){
  if(seen[m[1]])continue;seen[m[1]]=1;
  const chunk=html.slice(m.index,m.index+900);
  const cov=(chunk.match(/data-src="(https:\/\/[^"]+\.cloudfront\.net[^"]*)"/)||[])[1]||'';
  out.push(mkItem('author:'+m[1],clean(m[2])||('博主 '+m[1]),cov,'点开看该博主作品','','',''));
 }
 return out;
}
function parseTags(html){
 const out=[],seen={};
 const re=/<a class="dx-tag" href="\/tag\/([^"/]+)\/">\s*<p>([\s\S]*?)<\/p>/g;
 let m;
 while((m=re.exec(html))!==null){
  if(seen[m[1]])continue;seen[m[1]]=1;
  out.push(mkItem('tag:'+m[1],clean(m[2])||m[1],'','点开看该标签作品','','',''));
 }
 return out;
}
async function listPath(path,page,kind){
 const url=SITE+pagePath(path,page);
 const items=await cached('list:'+url,async function(){
  const html=await getHtml(url);
  return kind==='ups'?parseUps(html):(kind==='tags'?parseTags(html):parseCards(html));
 });
 return{items:items,page:page,hasMore:items.length>=10,nextOffset:page+1};
}
function unpack(s){
 const m=String(s).match(/\}\('([\s\S]*?)',(\d+),(\d+),'([^']*)'\.split\('\|'\)/);
 if(!m)return '';
 const p=m[1],a=Number(m[2]),c=Number(m[3]),words=m[4].split('|');
 function enc(n){return (n<a?'':enc(Math.floor(n/a)))+((n%a)>35?String.fromCharCode(n%a+29):'0123456789abcdefghijklmnopqrstuvwxyz'.charAt(n%a));}
 const d={};
 for(let i=0;i<c;i++){if(words[i])d[enc(i)]=words[i];}
 return p.replace(/\b\w+\b/g,function(w){return d[w]||w;});
}
function playerTokens(html){
 const out=[];
 const re=/eval\(function\(p,a,c,k,e,d\)[\s\S]*?<\/script>/g;
 let m;
 while((m=re.exec(html))!==null){
  const un=unpack(m[0]);
  const t=un.match(/\/api\/player\/([A-Za-z0-9_-]+)\//);
  if(t)out.push(t[1]);
 }
 return out;
}
async function detailHtml(id){return getHtml(SITE+'/archives/'+id+'/');}
async function collectionDetail(kind,key,label){
 const path=kind==='author'?('/author/'+key+'/'):('/tag/'+encodeURIComponent(key)+'/');
 const html=await cached('col:'+path,async function(){return getHtml(SITE+path);});
 const cards=parseCards(html);
 if(!cards.length)throw host.error('E_PARSE',NAME+' 该'+label+'暂时没有可播放作品，换一个试试');
 const title=clean((html.match(/<title>([^<]+)/)||[])[1]||key).replace(/\s*[-|].*$/,'');
 return detailOut(title||key,cards[0].cover||'',
  label+'作品（本页 '+cards.length+' 部，点选集播放）。线路名带 '+VER+' 才是新版；播放内核保持「自动」',[],
  [{name:'线路1·'+label+'作品·'+cards.length+'部 '+VER,
    episodes:cards.map(function(it,i){return{id:epId([it.id,0]),name:(i+1)+'. '+it.title.slice(0,40)};})}]);
}
export default {
 async home(){const r=await listPath('/',1);
  return{categories:CATS.map(function(c){return{id:c.id,name:c.name};}),items:r.items,hasMore:true};},
 async category(arg){const page=pageArg(arg);const cid=catArg(arg,CATS,'latest');
  const cat=CATS.filter(function(c){return c.id===cid;})[0]||CATS[0];
  if(cat.id==='tags'&&page>1)return{items:[],page:page,hasMore:false};
  const r=await listPath(cat.path,page,cat.id);
  if(cat.id==='tags')r.hasMore=false;
  if(!r.items.length)throw host.error('E_PARSE',NAME+' 该分类暂时打不开，换个分类试试');
  return r;},
 async search(arg){const page=pageArg(arg);const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  const url=SITE+'/search/'+encodeURIComponent(kw)+'/';
  let items=await cached('search:'+kw,async function(){return parseCards(await getHtml(url));});
  if(!items.length){
   const pool=(await listPath('/',1)).items.concat((await listPath('/sort/hot/',1)).items);
   const seen={};
   items=pool.filter(function(it){return it.title.indexOf(kw)>=0&&!seen[it.id]&&(seen[it.id]=1);});
  }
  if(!items.length&&page===1)throw host.error('E_PARSE',NAME+' 没搜到「'+kw+'」，换个关键词试试');
  return{items:page===1?items:[],page:page,hasMore:false};},
 async detail(arg){const id=String((arg&&arg.id)||'').trim();
  if(id.indexOf('author:')===0)return collectionDetail('author',id.slice(7),'博主');
  if(id.indexOf('tag:')===0)return collectionDetail('tag',id.slice(4),'标签');
  if(!/^\d+$/.test(id))throw host.error('E_PARSE',NAME+' 详情参数无效');
  const html=await cached('detail:'+id,async function(){return detailHtml(id);});
  const toks=playerTokens(html);
  if(!toks.length)throw host.error('E_PARSE',NAME+' 该内容暂无公开可播放视频（可能需登录/付费，插件不绕过），换一部试试');
  const title=clean((html.match(/property="og:title" content="([^"]+)"/)||[])[1]||id).replace(/\s*[-|].*$/,'');
  const cover=clean(((html.match(/"thumbnailUrl"\s*:\s*"([^"]+)"/)||[])[1]||'').replace(/\\\//g,'/'));
  return detailOut(title,cover,'共 '+toks.length+' 个视频。线路名带 '+VER+' 才是新版；播放内核保持「自动」',[],
   [{name:'线路1·站内HLS·'+toks.length+'集 '+VER,
     episodes:toks.map(function(_,i){return{id:epId([id,i]),name:toks.length>1?('第'+(i+1)+'集'):'正片'};})} ]);},
 async play(arg){const parts=parseEpId(String((arg&&(arg.episodeId||arg.id))||''));
  const id=parts[0],idx=Number(parts[1])||0;
  if(!/^\d+$/.test(id||''))throw host.error('E_PARSE',NAME+' 播放信息无效，返回详情重新进入');
  const html=await detailHtml(id);
  const toks=playerTokens(html);
  const tok=toks[Math.min(idx,toks.length-1)];
  if(!tok)throw host.error('E_NETWORK',NAME+' 暂无公开播放地址，换一部试试');
  const bucket=Math.floor(Date.now()/1000/2000);
  const cfg=await getHtml(SITE+'/api/player/'+tok+'/'+bucket);
  const un=unpack(cfg).replace(/\\/g,'');
  const vm=un.match(/"url"\s*:\s*"([^"]+\.(?:m3u8|mp4)[^"]*)"/);
  if(!vm)throw host.error('E_NETWORK',NAME+' 播放配置里没有公开地址（可能需登录/付费，插件不绕过）');
  const url=absolutize(clean(vm[1]),SITE+'/');
  return{streams:[await streamFromUrl(url,'线路1·站内HLS',SITE+'/archives/'+id+'/')]};}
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
