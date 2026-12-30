// Rule34Video v1.0.1（i短剧 idj1 版，天天更新）
// Rule34Video（rule34video.com 公开站）：最新/最多观看/最高评分/最长/随机、搜索、单集 MP4 多画质，列表实时拉取天天更新。仅播公开内容，不登录不破解。播放内核保持自动；详情线路名带 v1.0.1 才是新版。
const NAME = 'Rule34Video';
const VER = 'v1.0.1';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const SITE = 'https://rule34video.com';
const TTL = 10 * 60 * 1000;
function clean(s) {
  return String(s === undefined || s === null ? '' : s)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&ndash;|&mdash;/g, '-')
    .replace(/\s+/g, ' ').trim();
}
function qs(obj) {
  const parts = [];
  Object.keys(obj).forEach(function (k) {
    if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '')
      parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(obj[k]));
  });
  return parts.join('&');
}
function cacheKey(s) {
  let h = 5381; const str = String(s);
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return 'rule34v_c1_' + h.toString(36) + '_' + str.length;
}
function cacheRead(key) {
  try {
    const c = host.storage.get(cacheKey(key));
    if (!c) return null;
    const o = typeof c === 'string' ? JSON.parse(c) : c;
    return (o && o.data !== undefined) ? o : null;
  } catch (e) { return null; }
}
function cacheWrite(key, data) {
  try { host.storage.set(cacheKey(key), JSON.stringify({ t: Date.now(), data: data })); } catch (e) {}
}
async function cached(key, loader) {
  const hit = cacheRead(key);
  if (hit && Date.now() - hit.t < TTL) return hit.data;
  try {
    const data = await loader();
    cacheWrite(key, data);
    return data;
  } catch (e) {
    if (hit) return hit.data;
    throw e;
  }
}
async function httpText(url, opts) {
  opts = opts || {};
  const req = {
    url: url,
    method: opts.method || 'GET',
    timeout: opts.timeout || 20000,
    headers: opts.headers || { 'User-Agent': UA, 'Accept': '*/*', 'Referer': SITE + '/' }
  };
  if (opts.body !== undefined) req.body = opts.body;
  if (opts.cookies) req.cookies = opts.cookies;
  const r = await __reqFallback(req);
  const body = (r && (r.body !== undefined ? r.body : (r.text !== undefined ? r.text : r.data))) || '';
  return { status: Number(r && r.status) || 0, body: typeof body === 'string' ? body : JSON.stringify(body) };
}
async function httpJson(url, opts) {
  const r = await httpText(url, opts);
  let j = null;
  try { j = JSON.parse(r.body); } catch (e) {}
  if (r.status < 200 || r.status >= 300 || !j || typeof j !== 'object')
    throw host.error('E_NETWORK', NAME + ' 接口失败（HTTP ' + r.status + '），稍后再试');
  return j;
}
function absolutize(uri, baseUrl) {
  uri = String(uri || '').trim();
  if (/^https?:\/\//i.test(uri)) return uri;
  const m = String(baseUrl).match(/^(https?:\/\/[^/]+)(\/[^?#]*)?/i);
  if (!m) return uri;
  if (uri.indexOf('//') === 0) return m[1].split(':')[0] + ':' + uri;
  if (uri.charAt(0) === '/') return m[1] + uri;
  const dir = (m[2] || '/').replace(/[^/]*$/, '');
  const parts = (dir + uri).split('/');
  const out = [];
  parts.forEach(function (seg) {
    if (seg === '..') out.pop();
    else if (seg !== '.') out.push(seg);
  });
  return m[1] + out.join('/');
}
function streamHeaders(referer) {
  return { 'User-Agent': UA, 'Referer': referer || (SITE + '/'), 'Accept': '*/*' };
}
async function inlinePlaylist(url, referer, cookies) {
  const r = await httpText(url, { timeout: 20000, headers: streamHeaders(referer), cookies: cookies });
  if (r.status < 200 || r.status >= 300 || r.body.indexOf('#EXTM3U') !== 0)
    throw new Error('清单拉取失败 HTTP ' + r.status);
  let segs = 0;
  const out = r.body.replace(/\r/g, '').split('\n').map(function (line) {
    const t = line.trim();
    if (!t) return line;
    if (t.charAt(0) === '#') {
      return line.replace(/URI="([^"]+)"/g, function (_, u) {
        return 'URI="' + absolutize(u, url) + '"';
      });
    }
    segs++;
    return absolutize(t, url);
  });
  if (!segs) throw new Error('清单无分片');
  return out.join('\n');
}
// https 直连优先；http m3u8 内联清单；http flv/mp4 内联单分片（宿主拉取跟随代理规则）
async function streamFromUrl(url, label, referer, cookies, extraHeaders) {
  url = String(url || '').trim();
  if (!url) throw new Error('无播放地址');
  const headers = streamHeaders(referer);
  if (extraHeaders) Object.keys(extraHeaders).forEach(function (k) { headers[k] = extraHeaders[k]; });
  const name = label + ' ' + VER;
  if (/^https:\/\//i.test(url)) {
    const pm = url.match(/^https:\/\/[^/:]+:(\d+)(\/|$)/i);
    if (pm && pm[1] !== '443') throw new Error('播放地址带非标准端口 :' + pm[1]);
    const format = /\.m3u8(\?|#|$)/i.test(url) ? 'hls'
      : (/\.flv(\?|#|$)/i.test(url) ? 'video/x-flv' : 'mp4');
    return { name: name, url: url, format: format, headers: headers };
  }
  if (/^http:\/\//i.test(url) && /\.m3u8(\?|#|$)/i.test(url)) {
    const manifest = await inlinePlaylist(url, referer, cookies);
    return { name: name, url: SITE + '/', format: 'hls', hlsManifest: manifest, headers: headers };
  }
  if (/^http:\/\//i.test(url)) {
    return {
      name: name, url: SITE + '/', format: 'hls',
      hlsManifest: '#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:3600\n' +
        '#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:3600.0,\n' + url + '\n',
      headers: headers
    };
  }
  throw new Error('播放地址格式异常');
}
function b64decode(s) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  s = String(s || '').replace(/[^A-Za-z0-9+/=]/g, '');
  let out = '';
  for (let i = 0; i < s.length; i += 4) {
    const a = chars.indexOf(s.charAt(i)), b = chars.indexOf(s.charAt(i + 1));
    const c = s.charAt(i + 2) === '=' ? -1 : chars.indexOf(s.charAt(i + 2));
    const d = s.charAt(i + 3) === '=' ? -1 : chars.indexOf(s.charAt(i + 3));
    if (a < 0 || b < 0) break;
    out += String.fromCharCode((a << 2) | (b >> 4));
    if (c >= 0) out += String.fromCharCode(((b & 15) << 4) | (c >> 2));
    if (d >= 0) out += String.fromCharCode(((c & 3) << 6) | d);
  }
  return out;
}
function decodePlayerUrl(url, encrypt) {
  url = String(url || '');
  try {
    if (String(encrypt) === '2') return decodeURIComponent(b64decode(url));
    if (String(encrypt) === '1') return decodeURIComponent(url);
  } catch (e) {}
  return url;
}
function seasonTag(title) {
  const m = String(title || '').match(/第\s*([0-9一二三四五六七八九十]+)\s*季/);
  return m ? ('第' + m[1] + '季') : '';
}
function mkItem(id, title, cover, remarks, author, tags, desc) {
  cover = cover ? absolutize(clean(cover), SITE + '/') : '';
  if (cover.indexOf('http://') === 0) cover = 'https://' + cover.slice(7);
  const t = [];
  const st = seasonTag(title);
  if (st) t.push(st);
  (tags || []).forEach(function (x) { x = clean(x); if (x && t.indexOf(x) < 0) t.push(x); });
  return {
    id: String(id), title: clean(title), cover: cover,
    coverHeaders: cover ? { 'User-Agent': UA, 'Referer': SITE + '/' } : undefined,
    author: clean(author || '').slice(0, 60),
    desc: clean(desc || '').slice(0, 200),
    tags: t.slice(0, 6),
    remarks: clean(remarks || '').slice(0, 56)
  };
}
function epId(parts) {
  return parts.map(function (p) { return encodeURIComponent(String(p)); }).join('|');
}
function parseEpId(raw) {
  return String(raw || '').split('|').map(function (p) {
    try { return decodeURIComponent(p); } catch (e) { return p; }
  });
}



function pageArg(arg){return Math.max(1,Number(arg&&arg.page)||1);}
function catArg(arg,cats,def){let cid=String((arg&&arg.id)||def);const f=(arg&&Array.isArray(arg.filters))?arg.filters.map(String):[];
 if(cid==='__filter'||f.length){const hit=f.filter(function(x){return cats.some(function(c){return c.id===x||('cat:'+c.id)===x;});})[0];
  if(hit)cid=hit.replace(/^cat:/,'');else if(cid==='__filter')cid=def;}return cid;}
function detailOut(title,cover,desc,tags,lines){const first=lines[0]?lines[0].episodes.length:0;
 return{title:clean(title),cover:cover||'',coverHeaders:cover?{'User-Agent':UA,'Referer':SITE+'/'}:undefined,
 author:'',description:String(desc||'').slice(0,800),desc:String(desc||''),tags:(tags||[]).slice(0,8),
 totalEps:first,episodeLabel:first>1?('共'+first+'集'):'正片',lines:lines};}
async function getHtml(url){const r=await httpText(url);
 if(r.status===429)throw host.error('E_NETWORK',NAME+' 站点限流（HTTP 429），稍后再试');
 if(r.status<200||r.status>=300)throw host.error('E_NETWORK',NAME+' 请求失败（HTTP '+r.status+'），稍后再试');
 return r.body;}

const CATS=[
 {id:'latest',name:'最新',sort:''},
 {id:'viewed',name:'最多观看',sort:'video_viewed'},
 {id:'rated',name:'最高评分',sort:'rating'},
 {id:'longest',name:'最长',sort:'duration'},
 {id:'random',name:'随机',sort:'pseudo_rand'}
];
function parseCards(html){
 const out=[],seen={};
 const chunks=html.split('data-video-card-id="');
 for(let i=1;i<chunks.length;i++){
  const c=chunks[i].slice(0,4000);
  const a=c.match(/href="https:\/\/rule34video\.com\/video\/(\d+)\/([^"\/]+)\/"\s+title="([^"]*)"/);
  if(!a||seen[a[1]]||!clean(a[3]))continue;seen[a[1]]=1;
  const img=c.match(/<img[^>]+src="([^"]+)"/);
  const tm=c.match(/<div class="time">([^<]*)<\/div>/);
  out.push(mkItem(a[1]+'/'+a[2],clean(a[3]),img?clean(img[1]):'',tm?clean(tm[1]):'','',[],''));
 }
 return out;
}
async function listUrl(url,page){
 const items=await cached('list:'+url,async function(){return parseCards(await getHtml(url));});
 return{items:items,page:page,hasMore:items.length>=20,nextOffset:page+1};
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
 async home(){const r=await listUrl(SITE+'/',1);
  return{categories:CATS.map(function(c){return{id:c.id,name:c.name};}),items:r.items,hasMore:true};},
 async category(arg){const page=pageArg(arg);const cid=catArg(arg,CATS,'latest');
  const cat=CATS.filter(function(c){return c.id===cid;})[0]||CATS[0];
  const url=SITE+(page>1?('/'+page+'/'):'/')+(cat.sort?('?sort_by='+cat.sort):'');
  const r=await listUrl(url,page);
  if(!r.items.length)throw host.error('E_PARSE',NAME+' 该分类暂时无内容，换个分类试试');
  return r;},
 async search(arg){const page=pageArg(arg);const kw=String((arg&&arg.keyword)||'').trim();
  if(!kw)return{items:[],page:page,hasMore:false};
  const r=await listUrl(SITE+'/search/'+encodeURIComponent(kw)+'/'+(page>1?(page+'/'):''),page);
  if(!r.items.length&&page===1)throw host.error('E_PARSE',NAME+' 没搜到「'+kw+'」，换个关键词试试');
  return r;},
 async detail(arg){const id=String((arg&&arg.id)||'').trim();
  if(!/^\d+\/[A-Za-z0-9_-]+$/.test(id))throw host.error('E_PARSE',NAME+' 详情参数无效');
  const html=await cached('detail:'+id,async function(){return getHtml(SITE+'/video/'+id+'/');});
  const title=clean((html.match(/property="og:title" content="([^"]+)"/)||[])[1]||
   (html.match(/<title>([^<]+)<\/title>/)||[])[1]||id);
  const cover=clean((html.match(/property="og:image" content="([^"]+)"/)||[])[1]||'');
  return detailOut(title,cover,'单集 MP4 多画质，播放时现解析。线路名带 '+VER+' 才是新版；播放内核保持「自动」',[],
   [{name:'线路1·MP4 '+VER,episodes:[{id:epId([id]),name:'正片'}]}]);},
 async play(arg){const parts=parseEpId(String((arg&&(arg.episodeId||arg.id))||''));
  const id=parts[0];
  const html=await getHtml(SITE+'/video/'+id+'/');
  const found={},order=[];
  const re=/https:\/\/rule34video\.com\/get_file\/[^'"\s]+?\/(\d+)(?:_(\d+p?))?\.mp4\/\?v-acctoken=[^'"\s&]+/g;
  let m;
  while((m=re.exec(html))!==null){
   const q=m[2]?(m[2].indexOf('p')>0?m[2]:m[2]+'p'):'原画';
   if(found[q])continue;found[q]=m[0];order.push(q);
  }
  const pref=['720p','480p','1080p','360p','原画'];
  order.sort(function(a,b){return pref.indexOf(a)-pref.indexOf(b);});
  const streams=[];
  for(let i=0;i<order.length&&streams.length<3;i++){
   try{streams.push(await streamFromUrl(found[order[i]],'线路'+(streams.length+1)+'·'+order[i],SITE+'/video/'+id+'/'));}catch(e){}}
  if(!streams.length)throw host.error('E_NETWORK',NAME+' 暂无公开播放地址，换一条试试');
  return{streams:streams};}
};
