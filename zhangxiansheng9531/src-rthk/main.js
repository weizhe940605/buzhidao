// 香港免費電視直播 v1.0.2 诊断版（i短剧 idj1 版）
// 数据源：香港电台 RTHK 官方公开直播 HLS（rthktv31-35-live.akamaized.net，免登录无 DRM）。
// 2026-12-28 手机实测：31台 v1.0.1 线路1/2 均 -1011，Famelack 同源直连同样 -1011；
// 云端与 corsproxy 中继出口拉 akamaized 均 403（Access Denied），目录站标 Geo-blocked。
// 结论：31-35 全部按「需香港IP/代理」标注，不再标全球可看；无香港出口中继可用
// （corsproxy 出口403、corsfix 需注册域名、codetabs 521、cors.lol 需 key）。
// v1.0.2 诊断四线（每线只变一个因素，截图线路名即知哪条通）：
// 线路1 真实窗口内联清单直连分片（不合成旧/未来分片，排除过期分片致整线失败）；
// 线路2 真实窗口内联清单中继分片 corsproxy.link；线路3 直连480p子清单；线路4 直连master。
// 真实窗口只有约3个10秒分片，播完重新进入续播。只播公开内容，不破解付费/VIP/DRM/登录。
// 播放内核保持「自动」。详情线路名带 v1.0.2 才是新版。
const NAME='香港免費電視直播';
const VER='v1.0.2';
const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const REF='https://www.rthk.hk/';
const RELAY='https://corsproxy.link/?url=';
const CHANNELS=[
 {n:31,name:'港台電視31',desc:'RTHK 主频道（综合）',geo:true,
  master:'https://rthktv31-live.akamaized.net/hls/live/2036818/RTHKTV31/master.m3u8',
  alt:'https://rthklive1-lh.akamaihd.net/i/rthk31_1@167495/master.m3u8'},
 {n:32,name:'港台電視32',desc:'立法会会议/记者会直播',geo:true,
  master:'https://rthktv32-live.akamaized.net/hls/live/2036819/RTHKTV32/master.m3u8',
  alt:'https://rthktv32-live.akamaized.net/hls/live/2036818/RTHKTV32/master.m3u8'},
 {n:33,name:'港台電視33',desc:'转播中央广播电视总台节目',geo:true,
  master:'https://rthktv33-live.akamaized.net/hls/live/2101641/RTHKTV33/master.m3u8',
  alt:'https://rthktv33-live.akamaized.net/hls/live/2036818/RTHKTV33/master.m3u8'},
 {n:34,name:'港台電視34',desc:'转播内地频道节目',geo:true,
  master:'https://rthktv34-live.akamaized.net/hls/live/2101642/RTHKTV34/master.m3u8',
  alt:'https://rthktv34-live.akamaized.net/hls/live/2036818/RTHKTV34/master.m3u8'},
 {n:35,name:'港台電視35',desc:'转播内地频道节目',geo:true,
  master:'https://rthktv35-live.akamaized.net/hls/live/2101643/RTHKTV35/master.m3u8',
  alt:'https://rthktv35-live.akamaized.net/hls/live/2036818/RTHKTV35/master.m3u8'}
];
const CATS=[{id:'all',name:'全部频道'},{id:'hk',name:'需香港IP/代理'}];
function clean(s){return String(s==null?'':s).replace(/\s+/g,' ').trim();}
function hostOf(u){const m=String(u).match(/^https?:\/\/([^\/]+)/i);return m?m[1]:'';}
function toItem(c){return {id:String(c.n),title:c.name,cover:'',author:'香港电台 RTHK',
 desc:c.desc+(c.geo?'（限香港 IP，需香港IP/代理）':'（全球可看）'),tags:[c.geo?'需香港IP/代理':'全球可看'],
 remarks:c.geo?'直播 · 需香港IP/代理':'直播 · 全球可看'};}
function pick(cid){if(cid==='hk')return CHANNELS.filter(function(c){return c.geo;});return CHANNELS;}
function catArg(a){let cid=String((a&&a.id)||'all');
 const f=(a&&Array.isArray(a.filters))?a.filters.map(String):[];
 if(cid==='__filter'||f.length){const hit=f.filter(function(x){return CATS.some(function(c){return c.id===x;});})[0];
  if(hit)cid=hit;else if(cid==='__filter')cid='all';}return cid;}
function lineDefs(c){
 const geo='·需香港IP/代理';
 return [
  {key:'inline',name:'线路1·真实窗口内联直连分片'+geo+' '+VER},
  {key:'relay',name:'线路2·真实窗口内联中继分片 corsproxy.link'+geo+' '+VER},
  {key:'sub',name:'线路3·直连子清单480p '+hostOf(c.master)+geo+' '+VER},
  {key:'master',name:'线路4·直连master '+hostOf(c.master)+geo+' '+VER}];}
async function getText(url){
 const r=await host.http.request({url:url,method:'GET',timeout:8000,
  headers:{'User-Agent':UA,'Referer':REF,'Accept':'*/*'}});
 const st=Number(r&&r.status)||0;
 if(st<200||st>=400)throw new Error('HTTP '+st+' '+hostOf(url));
 return String((r&&r.body)||'').replace(/\r/g,'');}
function absolutize(u,base){
 if(/^https?:\/\//i.test(u))return u;
 if(u.charAt(0)==='/'){const m=base.match(/^(https?:\/\/[^\/]+)/i);return (m?m[1]:'')+u;}
 return base.replace(/[^\/]*$/,'')+u;}
// 拉 master 选 480p 档（无则取中间档），再拉子清单。只用源站真实窗口分片，
// 不合成旧分片（已过期）也不合成未来分片（未生成），避免 AVPlayer 整线 -1011。
async function fetchVariant(c){
 const master=await getText(c.master);
 const lines=master.split('\n');let variant='',best=-1;
 for(let i=0;i<lines.length;i++){
  const m=lines[i].match(/RESOLUTION=(\d+)x(\d+)/);
  if(m&&lines[i+1]&&lines[i+1].charAt(0)!=='#'){
   const h=Number(m[2]);const score=h<=480?h:480-(h-480)/10;
   if(score>best){best=score;variant=lines[i+1].trim();}}}
 if(!variant)throw new Error('master 无子清单');
 const vUrl=absolutize(variant,c.master);
 const pl=await getText(vUrl);
 return {vUrl:vUrl,pl:pl};}
function realWindowInline(v,wrap){
 const pl=v.pl;
 const seqM=pl.match(/#EXT-X-MEDIA-SEQUENCE:(\d+)/);
 const durM=pl.match(/#EXT-X-TARGETDURATION:([\d.]+)/);
 const dur=durM?Math.max(1,Math.round(Number(durM[1]))):10;
 const raw=pl.split('\n');const segs=[];let inf='';
 for(let i=0;i<raw.length;i++){const t=raw[i].trim();if(!t)continue;
  if(t.indexOf('#EXTINF')===0)inf=t;
  else if(t.charAt(0)!=='#'){segs.push({inf:inf||('#EXTINF:'+dur+','),uri:t});inf='';}}
 if(!segs.length)throw new Error('子清单无分片');
 const out=['#EXTM3U','#EXT-X-VERSION:3','#EXT-X-TARGETDURATION:'+dur,
  '#EXT-X-PLAYLIST-TYPE:VOD','#EXT-X-MEDIA-SEQUENCE:'+(seqM?seqM[1]:'0')];
 segs.forEach(function(sg){out.push(sg.inf);
  const u=absolutize(sg.uri,v.vUrl);
  out.push(wrap?RELAY+encodeURIComponent(u):u);});
 out.push('#EXT-X-ENDLIST');
 return out.join('\n')+'\n';}
export default {
 async home(){return {categories:CATS,items:CHANNELS.map(toItem),hasMore:false};},
 async category(arg){const page=Math.max(1,Number(arg&&arg.page)||1);
  const items=pick(catArg(arg)).map(toItem);
  if(!items.length)throw host.error('E_PARSE',NAME+' 该分类暂无频道');
  return {items:page===1?items:[],page:page,hasMore:false,nextOffset:page+1};},
 async search(arg){const page=Math.max(1,Number(arg&&arg.page)||1);
  const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return {items:[],page:page,hasMore:false};
  const items=CHANNELS.filter(function(c){return (c.name+' '+c.n+' '+c.desc).indexOf(kw)>=0;}).map(toItem);
  if(!items.length&&page===1)throw host.error('E_PARSE',NAME+' 没搜到「'+kw+'」，只有港台電視31-35');
  return {items:page===1?items:[],page:page,hasMore:false,nextOffset:page+1};},
 async detail(arg){const id=String((arg&&arg.id)||'').trim();
  const c=CHANNELS.filter(function(x){return String(x.n)===id;})[0];
  if(!c)throw host.error('E_PARSE',NAME+' 频道不存在，只有港台電視31-35');
  const geoNote='本台限香港 IP：akamaized 对非香港出口返回 403，手机实测 -1011，需香港IP/代理（代理出口须是香港）。诊断版四线依次试，截图线路名。';
  const desc=[c.desc,geoNote,'线路名带 '+VER+' 才是新版；播放内核保持「自动」'].join('\n\n');
  return {title:c.name,cover:'',author:'香港电台 RTHK',description:desc,desc:desc,
   tags:[c.geo?'需香港IP/代理':'全球可看'],totalEps:1,episodeLabel:'直播',
   lines:lineDefs(c).map(function(l){return {name:l.name,
    episodes:[{id:c.n+'|'+l.key,name:'直播'}]};})} ;},
 async play(arg){const raw=String((arg&&(arg.episodeId||arg.id))||'');
  const p=raw.split('|');const c=CHANNELS.filter(function(x){return String(x.n)===p[0];})[0];
  if(!c)throw host.error('E_PARSE',NAME+' 播放信息无效，返回详情重新进入');
  const defs=lineDefs(c);
  const start=Math.max(0,defs.map(function(d){return d.key;}).indexOf(p[1]));
  const order=[defs[start]].concat(defs.filter(function(_,i){return i!==start;}));
  const headers={'User-Agent':UA,'Referer':REF,'Accept':'*/*'};
  let variant=null,vErr='';
  try{variant=await fetchVariant(c);}catch(e){vErr=String((e&&e.message)||e).slice(0,80);}
  const streams=[];const errs=[];
  for(const d of order){
   if(d.key==='master'){
    streams.push({name:d.name,url:c.master,format:'hls',headers:headers});
   }else if(!variant){
    errs.push(d.name+': 清单拉取失败 '+vErr);
   }else if(d.key==='sub'){
    streams.push({name:d.name,url:variant.vUrl,format:'hls',headers:headers});
   }else{
    try{streams.push({name:d.name,url:c.master,format:'hls',
      hlsManifest:realWindowInline(variant,d.key==='relay'),headers:headers});}
    catch(e){errs.push(d.name+': '+String((e&&e.message)||e).slice(0,60));}
   }
  }
  if(!streams.length)throw host.error('E_NETWORK',NAME+' 清单拉取失败（'+errs.join('；')+'），本台需香港IP/代理');
  return {streams:streams};}
};
