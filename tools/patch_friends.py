# Friend binders (11/27/26): owner chips (Me + each friend, multi-select), have/need pills per person, "Who has it" in the
# card view, friend mode ("Logging as <name>", same Quick edit checklist writing only their own binder).
# Run once from the app folder:  python tools/patch_friends.py   (asserts every anchor appears exactly once)
import io, re, sys
P = 'index.html'
s = io.open(P, encoding='utf8').read()
if 'friend binders (11/27/26)' in s:
    sys.exit('already patched')

def rep(old, new, scope=None):
    global s
    assert s.count(old) == 1, 'anchor count %d: %r' % (s.count(old), old[:80])
    s = s.replace(old, new)

def rep_in(fn_start, fn_end, pairs):
    """replace inside one function's text only: fn_start..fn_end (both unique anchors)"""
    global s
    a = s.index(fn_start); assert s.count(fn_start) == 1, fn_start
    b = s.index(fn_end, a) + len(fn_end)
    body = s[a:b]
    for old, new, n in pairs:
        assert body.count(old) == n, 'in %r: %r found %d, want %d' % (fn_start[:40], old, body.count(old), n)
        body = body.replace(old, new)
    s = s[:a] + body + s[b:]

# ---- head: friend link + edit link handling (friends.js first, so the link logic lives in one tested place) ----
old_head = re.search(r'<script>/\* private edit link: .*?</script>\n', s).group(0)
new_head = ('<script src="js/friends.js?v=41"></script>\n'
 '<script>/* private links: edit (#edit-KEY / ?edit=KEY) or friend binder (#friend-ID-KEY/name / ?friend=ID-KEY). Kept in the address so "Add to Home Screen" (own storage on iPhone) carries them. The address decides; else a stored edit key beats a stored friend link */'
 '(function(){var F=window.PKFR,h=location.hash,q=new URLSearchParams(location.search),k=null;if(h.indexOf("#edit-")===0)k=h.slice(6);else if(q.get("edit"))k=q.get("edit");'
 'var uf=F?F.friendFromUrl(h,location.search):null,sf=null,ek=null;try{sf=JSON.parse(localStorage.getItem("pkc.friend")||"null")}catch(e){}try{ek=localStorage.getItem("pkc.editKey")}catch(e){}'
 'if(uf&&!uf.name&&sf&&sf.fid===uf.fid)uf.name=sf.name||"";var m=F?F.pickMode(uf,k,ek,sf):{mode:k||ek?"editor":"view"};'
 'if(m.mode==="friend"){window.PKC_FRIEND=m.friend;try{localStorage.setItem("pkc.friend",JSON.stringify(m.friend))}catch(e){}if(h.indexOf("#friend-")===0||!q.get("friend"))history.replaceState(null,"",location.pathname+F.friendQuery(m.friend)+(h.indexOf("#friend-")===0?"":h))}'
 'else if(k){try{localStorage.setItem("pkc.editKey",k)}catch(e){}if(h.indexOf("#edit-")===0)history.replaceState(null,"",location.pathname+"?edit="+encodeURIComponent(k))}})();</script>\n')
rep(old_head, new_head)

# ---- CSS ----
CSS = r'''
/* ---------- friend binders (11/27/26) ---------- */
.owners{display:flex;align-items:center;gap:10px;margin:0 0 12px;min-width:0}
.owners[hidden],.chip[hidden]{display:none!important}
.owners .olab{flex:none;font:800 11px Inter,system-ui,sans-serif;color:var(--text3);text-transform:uppercase;letter-spacing:.06em}
.ochips{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;min-width:0;padding:2px;-webkit-overflow-scrolling:touch}
.ochips::-webkit-scrollbar{display:none}
.och{flex:none;display:inline-flex;align-items:center;gap:7px;border:1.5px solid var(--border);background:#fff;border-radius:999px;padding:4px 12px 4px 4px;font:700 13px Inter,system-ui,sans-serif;color:var(--text2);cursor:pointer;transition:all .15s;user-select:none;-webkit-user-select:none;touch-action:manipulation}
.och b{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;background:#E5E7EB;color:#6B7280;font:900 12px Inter,system-ui,sans-serif;transition:all .15s}
.och small{font:700 11px Inter,system-ui,sans-serif;color:var(--text3)}
.och.on{border-color:var(--pc);background:#fff;color:var(--text);box-shadow:0 0 0 3px color-mix(in srgb,var(--pc) 18%,transparent)}
.och.on b{background:var(--pc);color:#fff}
.och:active{transform:scale(.95)}
.fppl{display:flex;flex-wrap:wrap;gap:3px;padding:2px 2px 6px;min-width:0}
.fpp{font:800 10px Inter,system-ui,sans-serif;border-radius:99px;padding:2px 7px;color:#fff;background:var(--pc);white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.fpp.none{background:#FEF2F2;color:#B91C1C;box-shadow:inset 0 0 0 1.5px #FCA5A5}
.fpp.owned{box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.55)}
.fpp.more{background:#E5E7EB;color:var(--text2)}
.qp{display:flex;gap:2px;margin-top:2px}
.qp i{font:900 9px Inter,system-ui,sans-serif;font-style:normal;width:15px;height:15px;border-radius:50%;display:grid;place-items:center;background:#F3F4F6;color:#9CA3AF}
.qp i.binder,.qp i.owned{background:var(--pc);color:#fff}
.who{margin:12px 0;border:1px solid var(--border);border-radius:12px;padding:10px 12px;background:#fff}
.who .wh{font:800 11px Inter,system-ui,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:var(--text3);margin-bottom:4px}
.wr{display:flex;align-items:center;gap:8px;padding:6px 0;border-top:1px solid #F3F4F6;font-size:13px;min-width:0}
.wh+.wr{border-top:0}
.wr b{flex:none;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:var(--pc);color:#fff;font:900 11px Inter,system-ui,sans-serif}
.wr span{font-weight:700;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wr em{margin-left:auto;flex:none;font:800 11px Inter,system-ui,sans-serif;font-style:normal;border-radius:99px;padding:3px 9px;color:#fff;background:var(--green);white-space:nowrap}
.wr.owned em{background:var(--accent)}
.wr.none em{background:#FEE2E2;color:#B91C1C}
.wr.none b{background:#D1D5DB}
.fmode{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:6px 12px;font:800 12px Inter,system-ui,sans-serif;background:#ECFDF5;color:#065F46;border:1.5px solid #A7F3D0;white-space:nowrap;max-width:62vw;overflow:hidden;text-overflow:ellipsis}
.fmode[hidden]{display:none}
.fmode i{flex:none;width:8px;height:8px;border-radius:50%;background:#F59E0B}
.fmode.ok i{background:var(--green)}
.fmode.off{background:#FEF3C7;color:#92400E;border-color:#FCD34D}
.fm #binderSel,.fm .phonelink{display:none!important}
body.viewonly.fm .quickbtn{display:inline-flex}
body.peek .quickbtn,body.peek .acts,body.peek .stagebtns{display:none!important}
'''
rep('\n</style>\n</head>', CSS + '</style>\n</head>')

# ---- HTML: owner chips above the filters; friend chip in the header ----
rep('    <div class="filters">\n      <button class="quickbtn" id="quickBtn"',
    '    <div class="owners" id="owners" hidden><span class="olab">👥 Whose</span><div class="ochips" id="ownerChips" role="group" aria-label="Whose binders to show"></div></div>\n    <div class="filters">\n      <button class="quickbtn" id="quickBtn"')
rep('<button data-g="op" type="button">One Piece</button></div>\n', '<button data-g="op" type="button">One Piece</button></div>\n    <span class="fmode" id="fmode" hidden></span>\n')

# ---- JS: friend state + view helpers (after nextTier) ----
rep("const nextTier = sp => {", r'''/* ---------- friend binders (11/27/26) ---------- */
// SELF = whose binder this device logs: 'me' on his devices, the friend's id on a friend's device (opened with their private link).
const PF = window.PKFR, FRIEND = window.PKC_FRIEND || null, SELF = FRIEND ? FRIEND.fid : 'me';
const escH = x => String(x == null ? '' : x).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
let PEOPLE = [], FR_LOADED = false, FR_SIG = '', MINE = { owned: {}, toFile: {} }, MINE_PENDING = false;
if (FRIEND) { try { const m = JSON.parse(localStorage.getItem('pkc.friendMine') || 'null'); if (m && m.fid === FRIEND.fid && m.doc) { MINE = PF.binderFromDoc(m.doc); MINE_PENDING = !!m.pending; } } catch (e) {} }
let OWNERS; try { OWNERS = JSON.parse(localStorage.getItem('pkc.owners') || 'null'); } catch (e) { OWNERS = null; }
function persons() {
  const me = { id: 'me', name: FRIEND ? 'Owner' : 'Me', color: '#4F46E5', owned: S.owned, toFile: S.toFile };
  return (FRIEND ? [{ id: FRIEND.fid, name: FRIEND.name ? FRIEND.name + ' (you)' : 'You', color: '#059669', owned: MINE.owned, toFile: MINE.toFile }, me] : [me]).concat(PEOPLE);
}
let V = null;
function view() { const ps = persons(); OWNERS = PF.cleanOwners(OWNERS, ps.map(p => p.id), SELF);
  V = PF.buildView(OWNERS, SELF, Object.fromEntries(ps.map(p => [p.id, p]))); V.isMe = V.self && !FRIEND; document.body.classList.toggle('peek', !V.self); return V; }
const selfData = () => FRIEND ? MINE : { owned: S.owned, toFile: S.toFile };
const vMap = () => { const v = V || view(); return v.self ? selfData() : v; };
const vOwned = dex => vMap().owned[dex];
const vTF = dex => !!vMap().toFile[dex];
const vWant = dex => (V || view()).isMe && WANT.has(dex);
const selfOwned = dex => selfData().owned[dex];
const shortName = n => n.length > 10 ? n.slice(0, 9) + '…' : n;
function pplTile(dex) { const ex = (V || view()).extras; if (!ex.length) return '';
  return `<div class="fppl">${ex.slice(0, 5).map(p => { const st = PF.stateOf(p, dex);
    return `<span class="fpp ${st}" style="--pc:${p.color}" title="${escH(p.name)}: ${st === 'none' ? 'needs it' : st === 'owned' ? 'has it, not in binder' : 'in binder'}">${st === 'none' ? '✗' : '✓'} ${escH(shortName(p.name))}</span>`; }).join('')}${ex.length > 5 ? `<span class="fpp more">+${ex.length - 5}</span>` : ''}</div>`; }
function pplQuick(dex) { const ex = (V || view()).extras; if (!ex.length) return '';
  return `<span class="qp">${ex.slice(0, 6).map(p => `<i class="${PF.stateOf(p, dex)}" style="--pc:${p.color}" title="${escH(p.name)}">${escH(PF.initial(p.name))}</i>`).join('')}</span>`; }
function whoHTML(sp) { const ps = persons(); if (ps.length < 2) return '';
  return `<div class="who"><div class="wh">👥 Who has it</div>${PF.whoHas(sp.dex, ps).map(w => `<div class="wr ${w.state}"><b style="--pc:${w.color}">${escH(PF.initial(w.name))}</b><span>${escH(w.name)}</span><em>${w.state === 'none' ? '✗ Need' : (w.state === 'owned' ? '✓ Have · not in binder' : '📒 In binder') + (w.t >= 0 ? ' · ' + TIERS[w.t].l : '')}</em></div>`).join('')}</div>`; }
function renderOwners() {
  const ps = persons(), el = $('#owners'), show = ps.length > 1; el.hidden = !show;
  const tb = $('#showChips [data-v="trade"]'), tradeOk = !!(V && V.self && V.extras.length);
  if (tb) { tb.hidden = !tradeOk; if (!tradeOk && UI.show === 'trade') { UI.show = 'all'; document.querySelectorAll('#showChips .chip').forEach(c => c.classList.toggle('on', c.dataset.v === 'all')); } }
  if (!show) return; const sel = new Set(OWNERS || []);
  $('#ownerChips').innerHTML = ps.map(p => `<button class="och${sel.has(p.id) ? ' on' : ''}" type="button" data-o="${escH(p.id)}" style="--pc:${p.color}" aria-pressed="${sel.has(p.id)}"><b>${escH(PF.initial(p.name))}</b><span>${escH(p.name)}</span><small>${Object.keys(p.owned).length}</small></button>`).join('');
}
// friend's own binder: local first (kept on the device, pending until the cloud confirms), then one debounced write
function persistMine() { if (!FRIEND) return; try { localStorage.setItem('pkc.friendMine', JSON.stringify({ fid: FRIEND.fid, pending: MINE_PENDING, doc: PF.friendDocBody(FRIEND.fid, 'main', FRIEND.name, MINE) })); } catch (e) {} }
let mineT = null, mineV = 0, FR_STATUS = null;
function flushMine(wait) { if (!FRIEND) return; clearTimeout(mineT); mineT = setTimeout(() => {
  if (!window.PKCloud || !PKCloud.pushFriend) return; const v = ++mineV;
  PKCloud.pushFriend(PF.friendDocBody(FRIEND.fid, 'main', FRIEND.name || 'Friend', MINE)).then(() => { if (v === mineV) { MINE_PENDING = false; persistMine(); setFriendUI(); } })
    .catch(err => { const m = String((err && (err.code || err.message)) || '');
      if (/connecting/.test(m)) { flushMine(1500); return; }
      if (/denied|permission/i.test(m)) { toast('Your friend link isn’t switched on yet. Your taps are kept on this device.', '#D97706'); return; }
      toast('Couldn’t save. Kept on this device, trying again.', '#DC2626'); flushMine(5000); }); }, wait == null ? 600 : wait); }
function friendToggle(dex) {
  if (!FR_LOADED) { toast('Loading your binder… one second', '#D97706'); return; }
  PF.quickCycle(MINE, dex); MINE_PENDING = true; persistMine(); setFriendUI(); flushMine();
}
function setFriendUI() { const el = $('#fmode'); if (!FRIEND || !el) return; el.hidden = false;
  el.className = 'fmode' + (FR_STATUS === true ? ' ok' : FR_STATUS === false ? ' off' : '');
  el.innerHTML = '<i></i>' + (FR_STATUS === false ? 'Friend link not switched on yet' : FR_STATUS ? `Logging as ${escH(FRIEND.name || 'friend')}${MINE_PENDING ? ' · saving…' : ' · saved live'}` : 'Connecting your binder…'); }
function setFriendStatus(ok) { FR_STATUS = !!ok; setFriendUI(); if (ok && MINE_PENDING && FR_LOADED) flushMine(0); }
function setFriendName(n) { if (!FRIEND) return; FRIEND.name = PF.cleanName(n); try { localStorage.setItem('pkc.friend', JSON.stringify(FRIEND)); } catch (e) {} setFriendUI(); renderOwners(); }
// live friend binders from Firebase (cloud.js). Redraw only when something actually changed, so taps never jump the page.
function setPeople(docs, names, ok) {
  FR_LOADED = true;
  if (FRIEND) { const d = (docs || []).find(x => x && x.f === FRIEND.fid && (x.b || 'main') === 'main');
    if (d && !MINE_PENDING) { MINE = PF.binderFromDoc(d); persistMine(); }
    if (MINE_PENDING && FR_STATUS) flushMine(0); }
  PEOPLE = PF.peopleFromDocs(docs || [], names || {}, FRIEND ? FRIEND.fid : null);
  const sig = JSON.stringify([PEOPLE.map(p => [p.id, p.name, p.owned, p.toFile]), FRIEND ? [MINE.owned, MINE.toFile] : 0]);
  if (sig === FR_SIG) return; FR_SIG = sig;
  renderGrid(); if ($('#modal').classList.contains('on')) renderInfo();
}
const nextTier = sp => {''')

# displayCard with an explicit owned entry (tiles show the printing of whoever's binder is on screen)
rep("function displayCard(sp) {\n  const o = ownedOf(sp.dex);\n", "function displayCard(sp) { return cardFor(sp, ownedOf(sp.dex)); }\nfunction cardFor(sp, o) {\n")

# binder points for any binder map (default: his current binder)
rep_in("function binderPoints() {", "return total; }", [
  ("function binderPoints() {", "function binderPoints(m) { m = m || { owned: S.owned, toFile: S.toFile };", 1),
  ("const o = ownedOf(sp.dex); if (!o || S.toFile[sp.dex]) return; const c = displayCard(sp);", "const o = m.owned[sp.dex]; if (!o || m.toFile[sp.dex]) return; const c = cardFor(sp, o);", 1)])

rep_in("function stats() {", "holoPlus: tiers[3]+tiers[4]+tiers[5] };", [
  ("function stats() {", "function stats(own) { own = own || S.owned;", 1),
  ("Object.keys(S.owned).length", "Object.keys(own).length", 1),
  ("Object.values(S.owned)", "Object.values(own)", 1)])

rep_in("function renderKpis() {", "$('#kb-miss').style.width = (100 - pct) + '%'; });", [
  ("const s = stats(),", "const vm = vMap(), s = stats(vm.owned),", 1),
  ("Object.keys(S.toFile).filter(d => S.owned[d]).length", "Object.keys(vm.toFile).filter(d => vm.owned[d]).length", 1),
  ("binderPoints()", "binderPoints(vm)", 1),
  ("ownedOf(x.dex)", "vOwned(x.dex)", 1)])

rep_in("function filtered() {", "  return list;\n}", [
  ("const o = ownedOf(sp.dex);", "const o = vOwned(sp.dex);", 1),
  ("(o || !WANT.has(sp.dex))", "(o || !vWant(sp.dex))", 1),
  ("S.toFile[sp.dex]", "vTF(sp.dex)", 2),
  ("    if (UI.show === 'fav'", "    if (UI.show === 'trade' && (o || !V.extras.some(p => p.owned[sp.dex]))) return false;\n    if (UI.show === 'fav'", 1),
  ("const t = sp => ownedOf(sp.dex) ? ownedOf(sp.dex).t : -1;", "const t = sp => vOwned(sp.dex) ? vOwned(sp.dex).t : -1;", 1)])

rep_in("function quickTile(sp) {", "</div>`; }", [
  ("const o = ownedOf(sp.dex), inB = o && !S.toFile[sp.dex];", "const o = vOwned(sp.dex), inB = o && !vTF(sp.dex);", 1),
  ("<span class=\"qc\">", "${pplQuick(sp.dex)}<span class=\"qc\">", 1)])

rep_in("function tileHTML(sp, i) {", "  </div>`;\n}", [
  ("const o = ownedOf(sp.dex), c = displayCard(sp), nt = nextTier(sp);", "const o = vOwned(sp.dex), c = cardFor(sp, o), nt = V.isMe ? nextTier(sp) : null;", 1),
  ("S.toFile[sp.dex]", "vTF(sp.dex)", 4),
  ("WANT.has(sp.dex)", "vWant(sp.dex)", 3),
  ("FAVS.has(sp.dex)", "(V.isMe && FAVS.has(sp.dex))", 1),
  ("    <div class=\"acts\">", "    ${pplTile(sp.dex)}\n    <div class=\"acts\">", 1)])

rep_in("function renderGrid() {", "  renderKpis();\n}", [
  ("const list = filtered(), g = $('#grid');", "view(); renderOwners(); const list = filtered(), g = $('#grid');", 1),
  ("ownedOf(x.dex)", "vOwned(x.dex)", 1)])

rep_in("function quickCount() {", "}", [
  ("const n = SPECIES.filter(sp => ownedOf(sp.dex)).length, out = Object.keys(S.toFile).filter(d => S.owned[d]).length;",
   "const vm = vMap(), n = SPECIES.filter(sp => vm.owned[sp.dex]).length, out = Object.keys(vm.toFile).filter(d => vm.owned[d]).length;", 1)])

rep("function quickToggle(dex) {\n", "function quickToggle(dex) {\n  if (!(V || view()).self) return;\n  if (FRIEND) { friendToggle(dex); refreshTile(dex); const fe = document.querySelector(`.tile[data-dex=\"${dex}\"]`); fe && fe.classList.add('pop'); renderKpis(); quickCount(); try { navigator.vibrate && navigator.vibrate(8); } catch (e) {} return; }\n")

# card view: "you" = whoever this device logs for; plus "Who has it"
rep_in("function renderInfo() {", "    ${ownHtml}", [
  ("own = ownedOf(sp.dex), mine = own && displayCard(sp) === c;", "own = selfOwned(sp.dex), mine = own && cardFor(sp, own) === c;", 1),
  ("S.toFile[sp.dex]", "selfData().toFile[sp.dex]", 1),
  ("WANT.has(sp.dex)", "(!FRIEND && WANT.has(sp.dex))", 1),
  ("    ${ownHtml}", "    ${ownHtml}${whoHTML(sp)}", 1)])

# show-chip for trades + owner chip clicks
rep("['unpicked','Printing not set']], () => UI.show, v => UI.show = v);",
    "['unpicked','Printing not set'],['trade','🤝 Friend has, I need']], () => UI.show, v => UI.show = v);\n"
    "$('#ownerChips').onclick = e => { const b = e.target.closest('[data-o]'); if (!b) return;\n"
    "  OWNERS = PF.toggleOwner(OWNERS, b.dataset.o, persons().map(p => p.id), SELF); try { localStorage.setItem('pkc.owners', JSON.stringify(OWNERS)); } catch (e) {}\n"
    "  view(); if (!V.self && UI.quick) $('#quickBtn').click(); else renderGrid(); try { navigator.vibrate && navigator.vibrate(6); } catch (e) {} };")

# exports + friend mode start
rep("window.PKC = { wheelGo: i => go(i), tierOfRarity, cardPoints, binderPoints, applyCloud, setEditor,",
    "window.PKC = { wheelGo: i => go(i), tierOfRarity, cardPoints, binderPoints, applyCloud, setEditor, setPeople, setFriendStatus, setFriendName, persons, get friend() { return FRIEND; },")
rep("renderGrid(); placePill(); window.PKX && PKX.start();",
    "if (FRIEND) { document.body.classList.add('fm'); if (Array.isArray(OWNERS) && !OWNERS.includes(SELF)) OWNERS = [SELF].concat(OWNERS); setFriendUI(); UI.quick = true; document.body.classList.add('quick'); $('#quickBtn').classList.add('on'); $('#quickBtn').setAttribute('aria-pressed', true); $('#quickBtn').textContent = '✓ Done editing'; }\n"
    "renderGrid(); quickCount(); placePill(); window.PKX && PKX.start();")

io.open(P, 'w', encoding='utf8', newline='\n').write(s)
print('patched')
