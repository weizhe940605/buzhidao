// 采集站聚合成人版 v1.0.2（i短剧 idj1 版，天天更新，成人源）
// 数据源：pz.v88.qzz.io 公开配置（source=jingjian）中的成人 MacCMS 采集站，
// 插件内直连各站公开 /api.php/provide/vod/ 接口（云端实测可达的 https 站），免登录实时拉取（缓存≤10分钟）。
// 分类=采集站，搜索跨站合并。只播公开内容，不破解付费/VIP/DRM。播放内核保持「自动」。详情线路名带 v1.0.2 才是新版。
const CFG={"id": "aggregateadult", "name": "采集站聚合成人版", "base": "https://pz.v88.qzz.io", "sites": [{"name": "麻豆视频", "api": "https://91md.me/api.php/provide/vod"}, {"name": "155资源", "api": "https://155api.com/api.php/provide/vod"}, {"name": "玉兔资源", "api": "https://apiyutu.com/api.php/provide/vod"}, {"name": "老色P资源", "api": "https://apilsbzy1.com/api.php/provide/vod"}, {"name": "黄色仓库", "api": "https://hsckzy.xyz/api.php/provide/vod"}, {"name": "大奶子资源", "api": "https://apidanaizi.com/api.php/provide/vod"}, {"name": "jkun资源", "api": "https://jkunzyapi.com/api.php/provide/vod"}, {"name": "乐播资源", "api": "https://lbapi9.com/api.php/provide/vod"}, {"name": "奶香资源", "api": "https://naixxzy.com/api.php/provide/vod"}, {"name": "森林资源", "api": "https://beiyong.slapibf.com/api.php/provide/vod"}, {"name": "辣椒资源", "api": "https://apilj.com/api.php/provide/vod"}, {"name": "鲨鱼资源", "api": "https://shayuapi.com/api.php/provide/vod"}, {"name": "滴滴资源", "api": "https://api.ddapi.cc/api.php/provide/vod"}, {"name": "黑料资源", "api": "https://www.heiliaozyapi.com/api.php/provide/vod"}, {"name": "桃花资源", "api": "https://thzy1.me/api.php/provide/vod"}, {"name": "精品资源", "api": "https://www.jingpinx.com/api.php/provide/vod"}]};

const VER='v1.0.2';
const UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const TTL=10*60*1000;
function clean(s){return String(s==null?'':s).replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&#(\d+);/g,function(_,n){return String.fromCharCode(Number(n));}).replace(/\s+/g,' ').trim();}
function cacheKey(s){let h=5381;const str=String(s);for(let i=0;i<str.length;i++)h=((h<<5)+h+str.charCodeAt(i))>>>0;return CFG.id+'_c_'+h.toString(36)+'_'+str.length;}
async function cached(key,loader){let hit=null;try{const c=host.storage.get(cacheKey(key));if(c){const o=typeof c==='string'?JSON.parse(c):c;if(o&&o.data!==undefined)hit=o;}}catch(e){}
 if(hit&&Date.now()-hit.t<TTL)return hit.data;
 try{const data=await loader();try{host.storage.set(cacheKey(key),JSON.stringify({t:Date.now(),data:data}));}catch(e){}return data;}
 catch(e){if(hit)return hit.data;throw e;}}
async function httpText(url,opts){opts=opts||{};const req={url:url,method:opts.method||'GET',timeout:opts.timeout||10000,headers:Object.assign({'User-Agent':UA,'Accept':'*/*','Referer':CFG.base+'/'},opts.headers||{})};
 if(opts.body!==undefined){req.body=opts.body;}
 if(opts.cookies)req.cookies=opts.cookies;
 const r=await __reqFallback(req);const status=Number(r&&r.status)||0;
 const body=String((r&&(r.body!==undefined?r.body:(r.text!==undefined?r.text:r.data)))||'');
 return {status:status,body:body,headers:(r&&r.headers)||{}};}
async function getText(url){const r=await httpText(url);if(r.status<200||r.status>=300)throw host.error('E_NETWORK',CFG.name+' 请求失败 HTTP '+r.status+'，稍后再试');return r.body;}
function absolutize(uri,baseUrl){uri=String(uri||'').trim().replace(/\\\//g,'/');if(!uri)return '';if(/^https?:\/\//i.test(uri))return uri;
 const m=String(baseUrl).match(/^(https?:\/\/[^/]+)(\/[^?#]*)?/i);if(!m)return uri;
 if(uri.indexOf('//')===0)return m[1].split(':')[0]+':'+uri;
 if(uri.charAt(0)==='/')return m[1]+uri;
 const dir=(m[2]||'/').replace(/[^/]*$/,'');const parts=(dir+uri).split('/');const out=[];
 parts.forEach(function(seg){if(seg==='..')out.pop();else if(seg!=='.')out.push(seg);});return m[1]+out.join('/');}
function badPort(url){const m=String(url).match(/^https?:\/\/[^/:]+:(\d+)(\/|$)/i);return m&&m[1]!=='443'&&m[1]!=='80';}
async function inlinePlaylist(url,cookies){const r=await httpText(url,{cookies:cookies});const text=r.body;
 if(r.status<200||r.status>=300||text.indexOf('#EXTM3U')!==0)throw new Error('清单拉取失败 HTTP '+r.status);
 let segs=0;const out=text.replace(/\r/g,'').split('\n').map(function(line){const t=line.trim();if(!t)return line;
  if(t.charAt(0)==='#')return line.replace(/URI="([^"]+)"/g,function(_,u){return 'URI="'+absolutize(u,url)+'"';});
  segs++;return absolutize(t,url);});
 if(!segs)throw new Error('清单无分片');return out.join('\n');}
async function streamFromUrl(url,label,cookies){url=String(url||'').trim();if(!url)throw new Error('无播放地址');
 const name=(label||'线路1')+' '+VER;
 if(/^https:\/\//i.test(url)&&!badPort(url)){const format=/\.m3u8(\?|#|$)/i.test(url)?'hls':(/\.flv(\?|#|$)/i.test(url)?'video/x-flv':'mp4');
  return {name:name,url:url,format:format,headers:{'User-Agent':UA,'Referer':CFG.base+'/','Accept':'*/*'}};}
 if(/^http:\/\//i.test(url)&&/\.m3u8(\?|#|$)/i.test(url)){const manifest=await inlinePlaylist(url,cookies);
  return {name:name,url:CFG.base+'/',format:'hls',hlsManifest:manifest,headers:{'User-Agent':UA,'Referer':CFG.base+'/'}};}
 if(/^http:\/\//i.test(url)){return {name:name,url:CFG.base+'/',format:'hls',hlsManifest:'#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:3600\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:3600.0,\n'+url+'\n',headers:{'User-Agent':UA,'Referer':CFG.base+'/'}};}
 throw new Error('播放地址格式异常');}

function parseJson(text){text=String(text||'').trim();try{return JSON.parse(text);}catch(e){}
 const i=text.indexOf('{');const j=text.lastIndexOf('}');if(i>=0&&j>i)return JSON.parse(text.slice(i,j+1));throw e;}
async function siteApi(site,params){const qs=Object.keys(params).filter(function(k){return params[k]!==undefined&&params[k]!=='';})
 .map(function(k){return encodeURIComponent(k)+'='+encodeURIComponent(params[k]);}).join('&');
 const r=await httpText(site.api+'/?'+qs,{headers:{'Accept':'application/json'}});
 if(r.status<200||r.status>=300)throw new Error(site.name+' HTTP '+r.status);
 return parseJson(r.body);}
function toItem(site,si,v){if(!v||!v.vod_id)return null;if(/最新入口|回家路|回家的路|防失联|防走失|永久地址|最新地址|官方公告|站点公告|发布页|收藏本站/.test(clean(v.vod_name||''))||/公告/.test(String(v.type_name||'')))return null;let cover=String(v.vod_pic||'');if(badPort(cover))cover='';
 const remarks=[site.name];if(v.vod_remarks)remarks.push(clean(v.vod_remarks));if(v.type_name)remarks.push(clean(v.type_name));
 return {id:si+':'+v.vod_id,title:clean(v.vod_name)||String(v.vod_id),cover:cover,
  coverHeaders:cover?{'User-Agent':UA,'Referer':CFG.base+'/'}:undefined,
  author:clean(v.vod_actor||'').slice(0,60),desc:clean(v.vod_blurb||v.vod_content||'').slice(0,200),
  tags:[site.name],remarks:remarks.join(' · ').slice(0,56)};}
async function siteList(si,params,page){const site=CFG.sites[si];
 return cached('s'+si+':'+JSON.stringify(params)+':'+page,async function(){
  const j=await siteApi(site,Object.assign({ac:'list',pg:page},params));
  const seen={},items=[];(Array.isArray(j.list)?j.list:[]).forEach(function(v){const it=toItem(site,si,v);if(!it||seen[it.id])return;seen[it.id]=1;items.push(it);});
  return {items:items,pagecount:Number(j.pagecount)||0};});}
async function fetchDetail(si,id){return cached('detail:'+si+':'+id,async function(){
 const j=await siteApi(CFG.sites[si],{ac:'detail',ids:id});const v=(Array.isArray(j.list)?j.list:[])[0];
 if(!v)throw host.error('E_PARSE',CFG.name+' 内容不存在，换一部试试');return v;});}
function parseLines(v){const froms=String(v.vod_play_from||'').split('$$$');const urls=String(v.vod_play_url||'').split('$$$');
 const lines=[];urls.forEach(function(u,li){const eps=[];String(u||'').split('#').forEach(function(part){
   if(!part)return;const idx=part.indexOf('$');let name='',url=part;
   if(idx>=0){name=part.slice(0,idx);url=part.slice(idx+1);}
   url=url.trim();if(!/^https?:\/\//i.test(url))return;
   eps.push({name:clean(name)||('第'+(eps.length+1)+'集'),url:url});});
  if(eps.length)lines.push({name:clean(froms[li]||('线路'+(li+1))),eps:eps});});
 lines.sort(function(a,b){return b.eps.length-a.eps.length;});return lines;}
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
export default {
 async home(){let items=[];const fails=[];
  for(let si=0;si<Math.min(3,CFG.sites.length)&&items.length<30;si++){
   try{const r=await siteList(si,{},1);items=items.concat(r.items);}catch(e){fails.push(CFG.sites[si].name);}}
  if(!items.length)throw host.error('E_NETWORK',CFG.name+' 接口失败（'+fails.join('、')+'），稍后再试');
  return {categories:CFG.sites.map(function(s,i){return {id:String(i),name:s.name};}),items:items.slice(0,36),hasMore:false};},
 async category(arg){const page=Math.max(1,Number(arg&&arg.page)||1);let si=Number(arg&&arg.id);
  if(isNaN(si)||si<0||si>=CFG.sites.length)si=0;
  const r=await siteList(si,{},page);
  return {items:r.items,page:page,hasMore:r.pagecount?page<r.pagecount:r.items.length>=10,nextOffset:page+1};},
 async search(arg){const page=Math.max(1,Number(arg&&arg.page)||1);const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return {items:[],page:page,hasMore:false};
  const results=[];for(let bi=0;bi<CFG.sites.length;bi+=4){
   const batch=await Promise.all(CFG.sites.slice(bi,bi+4).map(async function(site,off){
    try{const r=await siteList(bi+off,{wd:kw},page);return r.items;}catch(e){return [];}}));
   batch.forEach(function(x){results.push(x);});}
  let items=[];results.forEach(function(list){items=items.concat(list.slice(0,6));});
  const seen={};items=items.filter(function(it){const k=it.title;if(seen[k])return false;seen[k]=1;return true;});
  if(!items.length&&page===1)throw host.error('E_PARSE',CFG.name+' 没搜到「'+kw+'」，换个关键词试试');
  return {items:items.slice(0,60),page:page,hasMore:false,nextOffset:page+1};},
 async detail(arg){const raw=String((arg&&arg.id)||'');const p=raw.split(':');
  if(p.length<2)throw host.error('E_PARSE',CFG.name+' 详情参数无效');
  const si=Number(p[0])||0;const v=await fetchDetail(si,p[1]);const lines=parseLines(v);
  if(!lines.length)throw host.error('E_PARSE',CFG.name+' 该内容暂无可播放线路，换一部试试');
  let cover=String(v.vod_pic||'');if(badPort(cover))cover='';
  const total=lines[0].eps.length;
  const desc=[[CFG.sites[si].name,v.type_name,v.vod_year,v.vod_remarks].filter(Boolean).join(' · '),
   clean(v.vod_content||v.vod_blurb||'').slice(0,1200),'线路名带 '+VER+' 才是新版；播放内核保持「自动」'].filter(Boolean).join('\n\n');
  return {title:clean(v.vod_name)||p[1],cover:cover,coverHeaders:cover?{'User-Agent':UA,'Referer':CFG.base+'/'}:undefined,
   author:clean(v.vod_actor||'').slice(0,80),description:desc.slice(0,800),desc:desc,tags:[CFG.sites[si].name],
   totalEps:total,episodeLabel:total>1?('共'+total+'集'):'正片',
   lines:lines.map(function(line,li){return {name:'线路'+(li+1)+'·'+CFG.sites[si].name+'·'+line.name+(total>1?('·'+line.eps.length+'集'):'')+' '+VER,
    episodes:line.eps.map(function(ep,ei){return {id:si+':'+p[1]+'|'+li+'|'+ei,name:ep.name};})};})};},
 async play(arg){const raw=String((arg&&(arg.episodeId||arg.id))||'');const p=raw.split('|');
  if(p.length<3)throw host.error('E_PARSE',CFG.name+' 播放信息无效，返回详情重新进入');
  const idp=p[0].split(':');const si=Number(idp[0])||0;
  const v=await fetchDetail(si,idp[1]);const lines=parseLines(v);
  const li=Math.min(Number(p[1])||0,lines.length-1);const ei=Number(p[2])||0;
  const order=[li].concat(lines.map(function(_,i){return i;}).filter(function(i){return i!==li;}));
  const streams=[],fails=[];
  for(let oi=0;oi<order.length&&streams.length<2;oi++){const line=lines[order[oi]];
   const ep=line.eps[Math.min(ei,line.eps.length-1)];if(!ep)continue;
   try{streams.push(await streamFromUrl(ep.url,'线路'+(order[oi]+1)+'·'+line.name));}
   catch(e){fails.push(line.name+' '+String((e&&e.message)||e).slice(0,50));}}
  if(streams.length)return {streams:streams};
  throw host.error('E_NETWORK',CFG.name+' 这一集解析失败（'+fails.join('、')+'），换条线路或稍后再试');}
};
