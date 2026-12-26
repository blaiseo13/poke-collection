/* Poké Collection: friend binders (pure logic, no DOM). Loaded by index.html (window.PKFR) and by tools/test-friends.js.
   Friends log their own binder through a private link; everyone reads every binder live.
   Firestore: friendBinders/{fid}_{binderId} {f, b, name, owned:{dex:[form, cardId|null]}, toFile:[dex], updatedAt}
              friends/{fid} {name, at}  (display name, public)   friendKeys/{fid} (editor only)   friendDevices/{uid} */
(function (root) {
'use strict';
const MAX_DEX = 1025, MAX_FORM = 5;
const COLORS = ['#0891B2', '#EA580C', '#7C3AED', '#DB2777', '#65A30D', '#CA8A04', '#2563EB', '#DC2626'];
const SELF_ME = 'me';

// ---- private links ----
// Link Claude makes: <site>#friend-<fid>-<key>/<name>. The page keeps it in the address as ?friend=<fid>-<key>
// (an iPhone home-screen app has its own storage, so the address must carry the key).
function parseFriendParam(s) {
  const m = /^([a-z0-9]{6,16})-([A-Za-z0-9]{20,64})(?:\/(.*))?$/.exec(String(s || '')); if (!m) return null;
  let name = ''; try { name = decodeURIComponent(m[3] || ''); } catch (e) { name = ''; }
  return { fid: m[1], key: m[2], name: cleanName(name) };
}
function parseFriendHash(h) { h = String(h || ''); return h.indexOf('#friend-') === 0 ? parseFriendParam(h.slice(8)) : null; }
function friendFromUrl(hash, search) {
  const fh = parseFriendHash(hash); if (fh) return fh;
  let q = null; try { q = new URLSearchParams(search || '').get('friend'); } catch (e) { q = null; }
  return q ? parseFriendParam(q) : null;
}
function friendQuery(f) { return '?friend=' + f.fid + '-' + f.key; }
function cleanName(n) { return String(n || '').replace(/[\u0000-\u001f<>&"]/g, '').trim().slice(0, 40); }

// Which mode this device is in for this page load. The address decides first (a friend link or an edit link);
// otherwise a stored edit key beats a stored friend link, so his own devices never turn into a friend by accident.
function pickMode(urlFriend, urlEdit, storedEdit, storedFriend) {
  if (urlFriend) return { mode: 'friend', friend: urlFriend };
  if (urlEdit) return { mode: 'editor', friend: null };
  if (storedEdit) return { mode: 'editor', friend: null };
  if (storedFriend && storedFriend.fid && storedFriend.key) return { mode: 'friend', friend: storedFriend };
  return { mode: 'view', friend: null };
}

// ---- one binder's data ----
const dexOk = d => Number.isInteger(d) && d >= 1 && d <= MAX_DEX;
// cloud doc -> {owned:{dex:{t,c}}, toFile:{dex:1}}; drops anything malformed; toFile only for owned cards
function binderFromDoc(doc) {
  const owned = {}, toFile = {};
  Object.entries((doc && doc.owned) || {}).forEach(([d, v]) => { const n = +d; if (!dexOk(n)) return;
    const t = Array.isArray(v) ? v[0] : v && v.t; const c = Array.isArray(v) ? v[1] : v && v.c;
    owned[n] = { t: Math.max(0, Math.min(MAX_FORM, Number(t) || 0)), c: typeof c === 'string' && c ? c.slice(0, 40) : null }; });
  ((doc && doc.toFile) || []).forEach(d => { const n = +d; if (owned[n]) toFile[n] = 1; });
  return { owned, toFile };
}
// what a friend's device writes (exact key set the rules allow)
function friendDocBody(fid, b, name, mine, nowIso) {
  const owned = {}; Object.keys((mine && mine.owned) || {}).map(Number).filter(dexOk).sort((a, c) => a - c)
    .forEach(d => { const o = mine.owned[d]; owned[String(d)] = [Math.max(0, Math.min(MAX_FORM, Number(o.t) || 0)), o.c || null]; });
  const toFile = Object.keys((mine && mine.toFile) || {}).map(Number).filter(d => owned[String(d)]).sort((a, c) => a - c);
  return { f: fid, b: b || 'main', name: cleanName(name) || 'Friend', owned, toFile, updatedAt: nowIso || new Date().toISOString() };
}
const docId = (fid, b) => fid + '_' + (b || 'main');

// Quick edit: one tap cycles in binder -> owned (not in binder) -> not owned -> in binder. Returns the new state.
function quickCycle(mine, dex) {
  if (mine.owned[dex] && !mine.toFile[dex]) { mine.toFile[dex] = 1; return 'owned'; }
  if (mine.owned[dex]) { delete mine.owned[dex]; delete mine.toFile[dex]; return 'none'; }
  mine.owned[dex] = { t: 0, c: null }; delete mine.toFile[dex]; return 'binder';
}
const stateOf = (p, dex) => !p || !p.owned[dex] ? 'none' : p.toFile[dex] ? 'owned' : 'binder';

// friendBinders docs + friends names -> people [{id, name, color, owned, toFile, count}] (one per friend, binders merged, best form wins)
function peopleFromDocs(docs, names, skipFid) {
  const by = {};
  (docs || []).forEach(d => { if (!d || typeof d.f !== 'string' || !/^[a-z0-9]{6,16}$/.test(d.f) || d.f === skipFid) return;
    const bd = binderFromDoc(d), p = by[d.f] = by[d.f] || { id: d.f, name: '', owned: {}, toFile: {}, inB: {} };
    if (!p.name) p.name = cleanName((names && names[d.f]) || d.name);
    Object.entries(bd.owned).forEach(([dex, o]) => { const cur = p.owned[dex]; if (!cur || o.t > cur.t) p.owned[dex] = o; if (!bd.toFile[dex]) p.inB[dex] = 1; }); });
  // in a binder anywhere = in binder; owned but in no binder = "owned, not in binder"
  const list = Object.values(by).map(p => { const toFile = {}; Object.keys(p.owned).forEach(d => { if (!p.inB[d]) toFile[d] = 1; });
    return { id: p.id, name: p.name || 'Friend', owned: p.owned, toFile, count: Object.keys(p.owned).length }; });
  list.sort((a, b) => a.name.localeCompare(b.name) || (a.id < b.id ? -1 : 1));
  list.forEach((p, i) => p.color = COLORS[i % COLORS.length]);
  return list;
}

// ---- owner selector (multi-select chips: Me + each friend). Never empty; falls back to self. ----
function cleanOwners(sel, avail, self) {
  const ok = new Set(avail || []); const s = (Array.isArray(sel) ? sel : []).filter((x, i, a) => ok.has(x) && a.indexOf(x) === i);
  return s.length ? orderOwners(s, avail, self) : [self];
}
function orderOwners(sel, avail, self) { const set = new Set(sel); return [self, ...(avail || []).filter(x => x !== self)].filter(x => set.has(x)); }
function toggleOwner(sel, id, avail, self) {
  const cur = cleanOwners(sel, avail, self); if (!(avail || []).includes(id)) return cur;
  const set = new Set(cur); if (set.has(id)) { if (set.size > 1) set.delete(id); } else set.add(id);
  return orderOwners([...set], avail, self);
}

// The grid shows one "base" binder. Self picked: base = self, the other picked people show as pills on each card.
// Self not picked: base = the picked people merged (has it = anyone has it), read-only, every picked person as a pill.
function buildView(sel, self, persons) {
  const pick = sel.map(id => persons[id]).filter(Boolean);
  if (sel.includes(self) && persons[self]) return { self: true, owned: persons[self].owned, toFile: persons[self].toFile, extras: pick.filter(p => p.id !== self) };
  const owned = {}, toFile = {};
  pick.forEach(p => Object.entries(p.owned).forEach(([d, o]) => { const cur = owned[d]; if (!cur || o.t > cur.t) owned[d] = o; }));
  Object.keys(owned).forEach(d => { if (pick.every(p => !p.owned[d] || p.toFile[d])) toFile[d] = 1; });
  return { self: false, owned, toFile, extras: pick.length > 1 ? pick : [] };
}
// "Who has it": every person, have/need, best first
function whoHas(dex, persons) {
  return persons.map(p => ({ id: p.id, name: p.name, color: p.color, state: stateOf(p, dex), t: p.owned[dex] ? p.owned[dex].t : -1 }))
    .sort((a, b) => (b.t >= 0) - (a.t >= 0) || b.t - a.t || a.name.localeCompare(b.name));
}
const initial = n => (String(n || '?').trim().charAt(0) || '?').toUpperCase();

// "New version" check: the loaded build vs version.json on the site
function isNewerVersion(loaded, remote) { const a = parseInt(loaded, 10), b = parseInt(remote, 10); return isFinite(a) && isFinite(b) && b > a; }

const API = { COLORS, SELF_ME, parseFriendParam, parseFriendHash, friendFromUrl, friendQuery, cleanName, pickMode, binderFromDoc, friendDocBody, docId,
  quickCycle, stateOf, peopleFromDocs, cleanOwners, toggleOwner, buildView, whoHas, initial, isNewerVersion };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PKFR = API;
})(typeof window !== 'undefined' ? window : this);
