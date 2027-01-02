// 专属全网聚合 v1.0.0（i短剧 idj1 版，天天更新）
// 专属全网聚合（成人向）：公开 MacCMS 采集站聚合版——155/91麻豆/奥斯卡/滴滴/豆豆/黑黑/火速 7站今日聚合+分站分类，同名去重、详情跨站同名补线、关键词跨站搜索，列表实时拉取天天更新。原源26站中其余站址未公开、大奶子站播放带非标准端口宿主不可达，均未接入。只播公开内容。播放内核保持自动；详情线路名带 v1.0.0 才是新版。
// 列表/详情实时拉取公开采集接口（缓存最多 10 分钟，失败回退上次成功结果）；播放时现取地址。
// 只播公开内容，不绕登录/人机验证/年龄门/实名，不破解付费/VIP/DRM/签名。播放内核保持「自动」；详情线路名带 v1.0.0 才是新版。
const NAME = '专属全网聚合';
const SLUG = 'juhe';
const SITE = 'https://155api.com';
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


const STATIONS = [
  { name: '155资源', site: 'https://155api.com' },
  { name: '91麻豆', site: 'https://91md.me' },
  { name: '奥斯卡', site: 'https://aosikazy1.com' },
  { name: '滴滴资源', site: 'https://api.ddapi.cc' },
  { name: '豆豆资源', site: 'https://api.douapi.cc' },
  { name: '黑黑资源', site: 'https://api.heiapi.cc' },
  { name: '火速资源', site: 'https://api.huosuapi.cc' }
];
async function api(si, params) {
  const st = STATIONS[si];
  const r = await httpText(st.site + '/api.php/provide/vod/?' + qs(params), {
    timeout: 15000, headers: { 'User-Agent': UA, 'Accept': 'application/json', 'Referer': st.site + '/' } });
  if (r.status === 429) throw new Error(st.name + '限流429');
  let j = null; try { j = JSON.parse(r.body); } catch (e) {}
  if (r.status < 200 || r.status >= 300 || !j || !Array.isArray(j.list))
    throw new Error(st.name + '接口失败 HTTP ' + r.status);
  return j;
}
function toItem(si, v) {
  if (!v || !v.vod_id || !v.vod_name) return null;
  if (/最新入口|回家路|官方公告|防失联|备用入口|永久地址|最新地址|公告/.test(String(v.vod_name))) return null;
  let pic = String(v.vod_pic || '');
  if (/^https?:\/\/\d+\.\d+\.\d+\.\d+/.test(pic)) pic = '';
  const remarks = [STATIONS[si].name, v.type_name, v.vod_year].filter(Boolean).join(' · ');
  return mkItem(si + '|' + v.vod_id, v.vod_name, pic, remarks, '',
    [v.type_name, STATIONS[si].name], v.vod_blurb || '');
}
async function stationList(si, params, page) {
  params.pg = page;
  const j = await cached('list:' + si + ':' + JSON.stringify(params), function () { return api(si, params); });
  const items = [];
  (j.list || []).forEach(function (v) { const it = toItem(si, v); if (it) items.push(it); });
  return { items: items, pagecount: Number(j.pagecount) || 0 };
}
async function merged(params, page) {
  const rs = await Promise.all(STATIONS.map(function (st, si) {
    return stationList(si, Object.assign({}, params), page).catch(function () { return { items: [], pagecount: 0 }; });
  }));
  const seen = {}, items = [];
  rs.forEach(function (r) { r.items.forEach(function (it) {
    const k = it.title.replace(/\s+/g, '');
    if (!seen[k]) { seen[k] = 1; items.push(it); } }); });
  if (!items.length) throw host.error('E_NETWORK', NAME + ' 各采集站暂时都拉不到，稍后再试');
  return { items: items.slice(0, 80), page: page, hasMore: true, nextOffset: page + 1 };
}
function categories() {
  const out = [{ id: 'latest', name: '今日聚合' }];
  STATIONS.forEach(function (st, si) { out.push({ id: 'st:' + si, name: st.name }); });
  return out;
}
async function fetchDetail(si, vodId) {
  return cached('detail:' + si + ':' + vodId, async function () {
    const j = await api(si, { ac: 'detail', ids: vodId });
    const v = (j.list || [])[0];
    if (!v) throw host.error('E_PARSE', NAME + ' 该内容不存在或已下架');
    const froms = String(v.vod_play_from || '').split('$$$');
    const urls = String(v.vod_play_url || '').split('$$$');
    const lines = [];
    froms.forEach(function (from, li) {
      const eps = String(urls[li] || '').split('#').map(function (seg) {
        const p = seg.split('$'); if (p.length < 2) return null;
        const url = p.slice(1).join('$').trim();
        if (!/^https?:\/\//i.test(url)) return null;
        const pm = url.match(/^https?:\/\/[^/:]+:(\d+)(\/|$)/i);
        if (pm && pm[1] !== '443' && pm[1] !== '80') return null;
        return { name: clean(p[0]) || '正片', url: url };
      }).filter(Boolean);
      if (eps.length) lines.push({ si: si, vodId: String(vodId),
        from: STATIONS[si].name + '·' + (clean(from) || ('线路' + (li + 1))), episodes: eps });
    });
    let pic = String(v.vod_pic || '');
    if (/^https?:\/\/\d+\.\d+\.\d+\.\d+/.test(pic)) pic = '';
    return { title: v.vod_name, cover: pic, typeName: v.type_name || '',
      content: clean(v.vod_content || v.vod_blurb || '').slice(0, 800), lines: lines };
  });
}
export default {
  async home() {
    const r = await merged({ ac: 'detail' }, 1);
    return { categories: categories(), items: r.items.slice(0, 60), hasMore: false };
  },
  async category(arg) {
    const page = pageArg(arg);
    const cid = catArg(arg, categories(), 'latest');
    if (cid === 'latest') return merged({ ac: 'detail' }, page);
    const si = Number(cid.replace(/^st:/, ''));
    if (!(si >= 0 && si < STATIONS.length)) throw host.error('E_PARSE', NAME + ' 分类无效，返回首页刷新');
    const r = await stationList(si, { ac: 'detail' }, page);
    if (!r.items.length) throw host.error('E_NETWORK', NAME + ' ' + STATIONS[si].name + ' 暂时拉不到，稍后再试');
    return { items: r.items.slice(0, 60), page: page, hasMore: page < r.pagecount, nextOffset: page + 1 };
  },
  async search(arg) {
    const page = pageArg(arg);
    const kw = String((arg && arg.keyword) || '').trim();
    if (!kw) return { items: [], page: page, hasMore: false };
    try { return await merged({ ac: 'detail', wd: kw }, page); }
    catch (e) {
      if (page === 1) throw host.error('E_PARSE', NAME + ' 没搜到「' + kw + '」，换个关键词试试');
      return { items: [], page: page, hasMore: false };
    }
  },
  async detail(arg) {
    const parts = String((arg && arg.id) || '').split('|');
    const si = Number(parts[0]), vodId = String(parts[1] || '').trim();
    if (!(si >= 0 && si < STATIONS.length) || !/^\d+$/.test(vodId))
      throw host.error('E_PARSE', NAME + ' 详情参数无效');
    const d = await fetchDetail(si, vodId);
    // 跨站同名补线（精确同名才补，失败不影响主线）
    const others = await Promise.all(STATIONS.map(function (st, oi) {
      if (oi === si) return Promise.resolve([]);
      return stationList(oi, { ac: 'detail', wd: d.title }, 1).then(function (r) {
        const hit = r.items.filter(function (it) {
          return it.title.replace(/\s+/g, '') === d.title.replace(/\s+/g, ''); })[0];
        if (!hit) return [];
        return fetchDetail(oi, hit.id.split('|')[1]).then(function (od) { return od.lines; })
          .catch(function () { return []; });
      }).catch(function () { return []; });
    }));
    const allLines = d.lines.concat.apply(d.lines, others);
    if (!allLines.length) throw host.error('E_PARSE', NAME + ' 该内容暂无公开可播放线路，换一部试试');
    const desc = [d.typeName, d.content, '线路名带 ' + VER + ' 才是新版；播放内核保持「自动」']
      .filter(Boolean).join('\n\n');
    const cover = d.cover ? absolutize(clean(d.cover), STATIONS[si].site + '/') : '';
    const lines = allLines.map(function (line, li) {
      return { name: '线路' + (li + 1) + '·' + line.from +
          (line.episodes.length > 1 ? '·' + line.episodes.length + '集' : '') + ' ' + VER,
        episodes: line.episodes.map(function (ep, ei) {
          return { id: epId([line.si, line.vodId, li, ei]),
            name: ep.name || (line.episodes.length > 1 ? ('第' + (ei + 1) + '集') : '正片') };
        }) };
    });
    return detailOut(d.title, cover, desc, [d.typeName].filter(Boolean), lines, '');
  },
  async play(arg) {
    const parts = parseEpId(String((arg && (arg.episodeId || arg.id)) || ''));
    if (parts.length < 4) throw host.error('E_PARSE', NAME + ' 播放信息无效，返回详情重新进入');
    const si = Number(parts[0]), vodId = parts[1], ei = Number(parts[3]) || 0;
    const d = await fetchDetail(si, vodId);
    const streams = [], fails = [];
    for (let li = 0; li < d.lines.length && streams.length < 2; li++) {
      const line = d.lines[li];
      const ep = line.episodes[Math.min(ei, line.episodes.length - 1)];
      if (!ep) continue;
      try { streams.push(await streamFromUrl(ep.url, '线路·' + line.from, STATIONS[si].site + '/')); }
      catch (e) { fails.push(line.from + ' ' + String((e && e.message) || e).slice(0, 40)); }
    }
    if (streams.length) return { streams: streams };
    throw host.error('E_NETWORK', NAME + ' 这一集解析失败（' + fails.join('、') + '），换条线路或稍后再试');
  }
};
// 网络兜底（2026-12-27）：直连抛错（如 TLS 失败）时依次试 www 镜像、corsproxy.link 转发、api.corsproxy.link 转发；
// 只对无 body 的 GET 生效，全部失败时错误里标明每条路线。转发会丢弃 cookies。
async function __reqFallback(req){var __r0=null;try{__r0=await host.http.request(req);
 var __st0=Number(__r0&&__r0.status)||0;
 if(!(__st0===403||__st0>=500))return __r0;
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
