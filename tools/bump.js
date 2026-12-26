// Bumps the site version: every ?v=N in index.html -> N+1, the self-update check's version, version.json (and version.txt for old builds).
// Run before every push (replaces bumping ?v by hand). The page fetches version.json (no cache) on open,
// when it comes back on screen, and every 5 min, so the iPhone home-screen app never sticks on an old build.
const fs = require('fs'), path = require('path');
const p = path.join(__dirname, '..', 'index.html'); let h = fs.readFileSync(p, 'utf8');
const cur = Math.max(...[...h.matchAll(/\?v=(\d+)/g)].map(m => +m[1])), next = cur + 1;
h = h.split(`?v=${cur}`).join(`?v=${next}`);
// Same URL forever: the check keeps ?edit= / ?friend= and the #tab. On open, a newer build reloads straight away (nothing to lose yet);
// once the page is in use it shows a "New version - tap to refresh" pill instead, so a tap in Quick edit is never cut off.
const CHECK = `<script id="stayfresh">/* stay fresh: version.json on the site vs this build */(function(){var V='${next}',t0=Date.now(),shown=false;function go(t){var u=new URL(location.href);if(u.searchParams.get('v')===t)return;u.searchParams.set('v',t);location.replace(u.toString())}function pill(t){if(shown)return;shown=true;var b=document.createElement('button');b.id='newver';b.type='button';b.textContent='\u2728 New version \u00b7 tap to refresh';b.style.cssText='position:fixed;z-index:9999;left:50%;top:calc(12px + env(safe-area-inset-top,0px));transform:translateX(-50%);border:0;border-radius:999px;padding:10px 18px;font:800 14px Inter,system-ui,sans-serif;color:#fff;background:linear-gradient(135deg,#F59E0B,#EF4444 55%,#4F46E5);box-shadow:0 8px 24px rgba(0,0,0,.25);cursor:pointer;white-space:nowrap';b.onclick=function(){go(t)};(document.body||document.documentElement).appendChild(b)}function chk(){try{fetch('version.json?t='+Date.now(),{cache:'no-store'}).then(function(r){return r.ok?r.json():null}).then(function(j){var t=j&&String(j.v||'');if(!t||!(parseInt(t,10)>parseInt(V,10)))return;if(Date.now()-t0<5000)go(t);else pill(t)}).catch(function(){})}catch(e){}}chk();document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')chk()});setInterval(chk,300000)})();</script>`;
if (/<script id="stayfresh">[\s\S]*?<\/script>/.test(h)) h = h.replace(/<script id="stayfresh">[\s\S]*?<\/script>/, CHECK);
else h = h.replace('</title>', '</title>\n' + CHECK);
fs.writeFileSync(p, h); fs.writeFileSync(path.join(__dirname, '..', 'version.txt'), String(next)); // version.txt: builds before v42 still poll it
fs.writeFileSync(path.join(__dirname, '..', 'version.json'), JSON.stringify({ v: String(next) }) + '\n');
console.log('version', cur, '->', next);
