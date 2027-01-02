// 66影视 v1.0.0（i短剧 idj1 版，天天更新）
// 66影视（66dyy.net）：最新、电影/电视剧/动漫剧集/短剧/综艺及二级分类，列表实时拉取天天更新，搜索，详情多线路选集 HLS 播放；只提供网盘下载的条目会明确提示无在线播放。只播公开内容。播放内核保持自动；详情线路名带 v1.0.0 才是新版。
// 列表/详情实时拉取（缓存最多 10 分钟，失败回退上次成功结果）；播放时现取地址。
// 只播公开内容，不绕登录/人机验证/年龄门/实名，不破解付费/VIP/DRM/签名/清单解密。成人向分类不收录。播放内核保持「自动」；详情线路名带 v1.0.0 才是新版。
const NAME = '66影视';
const SLUG = 'dy66';
const SITE = 'https://www.66dyy.net';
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
  { id: 'latest', name: '最新', path: '/' },
  { id: 'dy', name: '电影', path: '/dy/' },
  { id: 'dy-bangumi', name: '电影·动作片', path: '/dy/bangumi/' },
  { id: 'dy-tvplay', name: '电影·喜剧片', path: '/dy/tvplay/' },
  { id: 'dy-aqp', name: '电影·爱情片', path: '/dy/aqp/' },
  { id: 'dy-khp', name: '电影·科幻片', path: '/dy/khp/' },
  { id: 'dy-kbp', name: '电影·恐怖片', path: '/dy/kbp/' },
  { id: 'dy-jqp', name: '电影·剧情片', path: '/dy/jqp/' },
  { id: 'dy-zzp', name: '电影·战争片', path: '/dy/zzp/' },
  { id: 'dy-donghuapian', name: '电影·动画片', path: '/dy/donghuapian/' },
  { id: 'dy-jlp', name: '电影·纪录片', path: '/dy/jlp/' },
  { id: 'dsj', name: '电视剧', path: '/dsj/' },
  { id: 'dsj-dlj', name: '电视剧·国剧', path: '/dsj/dlj/' },
  { id: 'dsj-omj', name: '电视剧·欧美剧', path: '/dsj/omj/' },
  { id: 'dsj-rhj', name: '电视剧·日韩剧', path: '/dsj/rhj/' },
  { id: 'dmjj', name: '动漫剧集', path: '/dmjj/' },
  { id: 'duanju', name: '短剧', path: '/duanju/' },
  { id: 'zyjm', name: '综艺节目', path: '/zyjm/' }
];
async function getPage(url) {
  return cached('page:' + url, async function () { return getHtml(url, SITE + '/'); });
}
function parseItems(html) {
  const items = [], seen = {};
  const re = /<a class="link-hover" href="([^"]+)" title="([^"]*)"[^>]*>([\s\S]{0,900}?)<\/a>/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const path = m[1];
    if (!/^\/(dy|dsj|dmjj|duanju|zyjm)\/[a-z]+\/\d+\.html$/.test(path) &&
        !/^\/(duanju|zyjm)\/\d+\.html$/.test(path)) continue;
    if (seen[path]) continue;
    seen[path] = 1;
    const block = m[3];
    const cov = block.match(/data-original="([^"]+)"/);
    const oth = block.match(/<p class="other"><i>([\s\S]*?)<\/i>/);
    items.push(mkItem(path, m[2], cov ? cov[1] : '', oth ? clean(oth[1]) : '', '', [], ''));
  }
  return items;
}
async function listPath(path, page) {
  const url = SITE + path + (page > 1 ? ('index_' + page + '.html') : '');
  const html = await getPage(url);
  const items = parseItems(html);
  const hasMore = html.indexOf('index_' + (page + 1) + '.html') >= 0;
  return { items: items.slice(0, 60), page: page, hasMore: hasMore, nextOffset: page + 1 };
}
async function fetchDetail(path) {
  return cached('detail:' + path, async function () {
    const html = await getHtml(SITE + path, SITE + '/');
    const tm = html.match(/<title>([^<]+)<\/title>/);
    const title = tm ? clean(tm[1].replace(/-66影视.*$/, '')) : '66影视';
    // 封面取无端口的 www.66tutup.com 图（tu 子域带 667 端口宿主会拦）
    const covs = [];
    const cre = /(?:data-original|src)="(https:\/\/www\.66tutup\.com\/[^"]+\.(?:jpg|png))"/g;
    let cm;
    while ((cm = cre.exec(html)) !== null) covs.push(cm[1]);
    const cover = covs.length ? covs[0] : '';
    const info = [];
    const ire = /◉\s*([^◉<]{2,120})/g;
    let im;
    while ((im = ire.exec(html)) !== null && info.length < 14) {
      const t = clean(im[1]);
      if (t && !/IMDb链接|豆瓣链接/.test(t)) info.push(t);
    }
    // 播放线路：每个「视频播列表X」块内 videourl 的选集链接
    const lines = [];
    const blocks = html.split(/视频播列表/);
    for (let bi = 1; bi < blocks.length; bi++) {
      const eps = [], eseen = {};
      const ere = /<a title='([^']*)' href=\s*"([^"]*DownSys\/play\/[^"]+)"/g;
      let em;
      while ((em = ere.exec(blocks[bi])) !== null) {
        const href = em[2].replace(/&amp;/g, '&');
        if (eseen[href]) continue;
        eseen[href] = 1;
        eps.push({ name: clean(em[1]) || '正片', href: href });
      }
      if (eps.length) lines.push({ from: '线路' + (lines.length + 1), episodes: eps });
    }
    return { title: title, cover: cover, info: info, lines: lines };
  });
}
export default {
  async home() {
    const r = await listPath('/', 1);
    return { categories: CATS.map(function (c) { return { id: c.id, name: c.name }; }),
             items: r.items.slice(0, 36), hasMore: false };
  },
  async category(arg) {
    const page = pageArg(arg);
    const cid = catArg(arg, CATS, 'latest');
    const cat = CATS.filter(function (c) { return c.id === cid; })[0] || CATS[0];
    if (cat.id === 'latest') {
      if (page === 1) return listPath('/', 1);
      return listPath('/dy/', page - 1);
    }
    return listPath(cat.path, page);
  },
  async search(arg) {
    const page = pageArg(arg);
    const kw = String((arg && arg.keyword) || '').trim();
    if (!kw) return { items: [], page: page, hasMore: false };
    if (page > 1) return { items: [], page: page, hasMore: false };
    const r = await httpText(SITE + '/e/search/index.php', {
      method: 'POST', timeout: 25000,
      headers: { 'User-Agent': UA, 'Referer': SITE + '/',
                 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'keyboard=' + encodeURIComponent(kw) + '&show=title,zhuyan&tempid=1'
    });
    if (r.status === 429) throw host.error('E_NETWORK', NAME + ' 站点限流（HTTP 429），稍后再试');
    const items = parseItems(r.body);
    if (!items.length)
      throw host.error('E_PARSE', NAME + ' 没搜到「' + kw + '」，换个关键词试试');
    return { items: items.slice(0, 60), page: 1, hasMore: false };
  },
  async detail(arg) {
    const path = String((arg && arg.id) || '').trim();
    if (!/^\/(dy|dsj|dmjj|duanju|zyjm)\//.test(path))
      throw host.error('E_PARSE', NAME + ' 详情参数无效');
    const d = await fetchDetail(path);
    if (!d.lines.length) {
      // 只提供网盘下载的条目：详情正常打开并明确提示无在线播放，不报错
      const desc0 = ['该条目只提供网盘下载，无在线播放地址，换一部带播放列表的试试。']
        .concat(d.info).join('\n');
      return detailOut(d.title, d.cover, desc0, [], [{
        name: '无在线播放（仅网盘下载） ' + VER,
        episodes: [{ id: epId([path, 'none', 0]), name: '无在线播放' }]
      }], '');
    }
    const desc = d.info.concat(['线路名带 ' + VER + ' 才是新版；播放内核保持「自动」']).join('\n');
    const lines = d.lines.map(function (line, li) {
      return {
        name: line.from + (line.episodes.length > 1 ? '·' + line.episodes.length + '集' : '') + ' ' + VER,
        episodes: line.episodes.map(function (ep, ei) {
          return { id: epId([path, li, ei]), name: ep.name };
        })
      };
    });
    return detailOut(d.title, d.cover, desc, [], lines, '');
  },
  async play(arg) {
    const parts = parseEpId(String((arg && (arg.episodeId || arg.id)) || ''));
    if (parts.length < 3) throw host.error('E_PARSE', NAME + ' 播放信息无效，返回详情重新进入');
    const path = parts[0];
    if (parts[1] === 'none')
      throw host.error('E_PARSE', NAME + ' 该条目只提供网盘下载，无在线播放地址');
    const li = Number(parts[1]) || 0, ei = Number(parts[2]) || 0;
    const d = await fetchDetail(path);
    const order = d.lines.map(function (l, i) { return i; })
      .sort(function (a, b) { return (a === li ? -1 : 0) - (b === li ? -1 : 0); });
    const streams = [], fails = [];
    for (let oi = 0; oi < order.length && streams.length < 2; oi++) {
      const line = d.lines[order[oi]];
      const ep = line.episodes[Math.min(ei, line.episodes.length - 1)];
      if (!ep) continue;
      try {
        const playHtml = await getHtml(SITE + ep.href, SITE + path);
        const dm = playHtml.match(/https?:\/\/[^'"\s]+\.m3u8(?=['"\s])/);
        if (dm) { streams.push(await streamFromUrl(dm[0], line.from, SITE + '/')); continue; }
        const fm = playHtml.match(/<iframe[^>]*src="([^"]+)"/);
        if (!fm) throw new Error('播放页无播放器');
        let player = fm[1].replace(/&amp;/g, '&');
        if (player.indexOf('//') === 0) player = 'https:' + player;
        let m3u8 = '';
        if (/\.m3u8(\?|#|$)/i.test(player)) m3u8 = player;
        else {
          // 播放器页内 vid 为明文 m3u8；拉不到时按 /index.m3u8 拼
          try {
            const ph = await getHtml(player, SITE + '/');
            const vm = ph.match(/https?:\/\/[^'"\s]+\.m3u8[^'"\s]*/);
            if (vm) m3u8 = vm[0];
          } catch (e2) {}
          if (!m3u8) m3u8 = player.replace(/\/?$/, '/index.m3u8');
        }
        streams.push(await streamFromUrl(m3u8, line.from, SITE + '/'));
      } catch (e) { fails.push(line.from + ' ' + String((e && e.message) || e).slice(0, 40)); }
    }
    if (streams.length) return { streams: streams };
    throw host.error('E_NETWORK', NAME + ' 这一集解析失败（' + fails.join('、') + '），换条线路或稍后再试');
  }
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
