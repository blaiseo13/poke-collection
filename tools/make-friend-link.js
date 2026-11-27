// Makes a private friend-binder link for Poké Collection. The Firestore rules are STATIC (one paste, ever):
// each friend's key lives in Firestore friendKeys/{friendId}, which only editor devices can read or write.
// Usage (from the app folder):
//   node tools/make-friend-link.js "<display name>"    new friend -> key saved in Firestore + link appended to private\friend-links.txt
//   node tools/make-friend-link.js --revoke <id|name>  cut a friend off (deletes their friendKeys doc; every device of theirs stops saving)
//   node tools/make-friend-link.js --rules             (re)write private\firestore-rules-friends.txt (the one-time paste)
// Signs in as an editor device with the private edit key (private\edit-key.txt, never printed) and reuses that
// device next time (private\script-device.json), so it doesn't pile up devices. Prints counts only, never keys.
// If the rules aren't published yet, Firestore answers 403: no friend key, link or registry entry is written
// (the rules file and private\script-device.json may still be written).
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const P = dir => ({
  reg: path.join(dir, 'private', 'friends.json'),
  links: path.join(dir, 'private', 'friend-links.txt'),
  out: path.join(dir, 'private', 'firestore-rules-friends.txt'),
  cfg: path.join(dir, 'private', 'firebase-config.json'),
  key: path.join(dir, 'private', 'edit-key.txt'),
  dev: path.join(dir, 'private', 'script-device.json')
});
const SITE = 'https://blaiseo13.github.io/poke-collection/';
const rand = (n, chars) => Array.from({ length: n }, () => chars[crypto.randomInt(chars.length)]).join('');
const ALNUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const mdy = d => String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0') + '/' + String(d.getFullYear()).slice(2);

function rulesText(editKey) {
  if (!/^[A-Za-z0-9_-]{10,}$/.test(editKey || '')) throw new Error('edit key missing or malformed');
  return `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function editor() {
      return request.auth != null
        && exists(/databases/$(database)/documents/devices/$(request.auth.uid));
    }
    function friendDev() {
      return request.auth != null
        && exists(/databases/$(database)/documents/friendDevices/$(request.auth.uid));
    }
    function friendOf() {
      return get(/databases/$(database)/documents/friendDevices/$(request.auth.uid)).data.f;
    }
    // A friend stays active while their friendKeys doc exists (delete it to revoke every device of theirs).
    function activeFriend() {
      return friendDev() && exists(/databases/$(database)/documents/friendKeys/$(friendOf()));
    }

    match /binders/{id} { allow read: if true; allow write: if editor(); }
    match /box/{id}     { allow read: if true; allow write: if editor(); }
    match /prefs/{id}   { allow read: if true; allow write: if editor(); }
    match /devices/{uid} {
      allow read: if request.auth != null && request.auth.uid == uid;
      allow create: if request.auth != null && request.auth.uid == uid
        && request.resource.data.k == '${editKey}';
      allow update, delete: if false;
    }

    // Friend keys: editor devices only (no public read). Made by tools/make-friend-link.js.
    match /friendKeys/{fid} {
      allow read, create, update, delete: if editor();
    }
    // A friend's device registers itself with its link key, scoped to that friend id.
    match /friendDevices/{uid} {
      allow read: if (request.auth != null && request.auth.uid == uid) || editor();
      allow create: if request.auth != null && request.auth.uid == uid
        && request.resource.data.keys().hasOnly(['f', 'k', 'at'])
        && request.resource.data.f is string && request.resource.data.k is string
        && exists(/databases/$(database)/documents/friendKeys/$(request.resource.data.f))
        && get(/databases/$(database)/documents/friendKeys/$(request.resource.data.f)).data.k == request.resource.data.k;
      allow update, delete: if false;
    }
    // A friend's display name. Public read; only that friend (or an editor) writes it.
    match /friends/{fid} {
      allow read: if true;
      allow create, update: if editor() || (activeFriend() && friendOf() == fid
        && request.resource.data.keys().hasOnly(['name', 'at'])
        && request.resource.data.name is string
        && request.resource.data.name.size() > 0 && request.resource.data.name.size() <= 40);
      allow delete: if editor();
    }
    // A friend's binder: friendBinders/{fid}_{binderId}. Public read like his binders (no private fields).
    // Each friend writes ONLY their own binder docs, and only while their friendKeys doc exists.
    match /friendBinders/{id} {
      allow read: if true;
      allow create, update: if editor() || (activeFriend()
        && request.resource.data.f == friendOf()
        && request.resource.data.b is string && request.resource.data.b.size() > 0 && request.resource.data.b.size() <= 20
        && id == friendOf() + '_' + request.resource.data.b
        && (resource == null || resource.data.f == friendOf())
        && request.resource.data.keys().hasOnly(['f', 'b', 'name', 'owned', 'toFile', 'updatedAt'])
        && request.resource.data.name is string && request.resource.data.name.size() <= 40
        && request.resource.data.owned is map && request.resource.data.owned.size() <= 1100
        && request.resource.data.toFile is list && request.resource.data.toFile.size() <= 1100);
      allow delete: if editor() || (activeFriend() && resource.data.f == friendOf());
    }
  }
}
`;
}

const sv = v => ({ stringValue: String(v) });
async function editorToken(paths, cfg, editKey, fetchFn) {
  const J = async r => { let j = {}; try { j = await r.json(); } catch (e) {} return j; };
  if (fs.existsSync(paths.dev)) {
    const d = JSON.parse(fs.readFileSync(paths.dev, 'utf8'));
    const r = await fetchFn('https://securetoken.googleapis.com/v1/token?key=' + cfg.apiKey, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(d.refreshToken) });
    const j = await J(r);
    if (r.ok && j.id_token) return { idToken: j.id_token, uid: j.user_id, reused: true };
  }
  const r = await fetchFn('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + cfg.apiKey, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true }) });
  const su = await J(r);
  if (!su.idToken) throw new Error('anonymous sign-in failed');
  const base = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents`;
  const rr = await fetchFn(`${base}/devices?documentId=${su.localId}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + su.idToken }, body: JSON.stringify({ fields: { k: sv(editKey), at: sv(new Date().toISOString()), device: sv('make-friend-link script') } }) });
  if (!rr.ok) throw new Error('editor device register failed: HTTP ' + rr.status);
  fs.writeFileSync(paths.dev, JSON.stringify({ uid: su.localId, refreshToken: su.refreshToken, made: new Date().toISOString() }));
  return { idToken: su.idToken, uid: su.localId, reused: false };
}

async function run(args, opt = {}) {
  const paths = P(opt.root || ROOT), fetchFn = opt.fetch || fetch, log = opt.log || console.log;
  const editKey = fs.readFileSync(paths.key, 'utf8').trim();
  fs.writeFileSync(paths.out, rulesText(editKey));
  if (args[0] === '--rules') { log('rules written: paste private\\firestore-rules-friends.txt into Firebase Rules once'); return 0; }
  const cfg = JSON.parse(fs.readFileSync(paths.cfg, 'utf8'));
  const reg = fs.existsSync(paths.reg) ? JSON.parse(fs.readFileSync(paths.reg, 'utf8')) : { friends: [] };
  const base = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents`;
  const denied = s => s === 403 ? ' (rules not published yet? paste private\\firestore-rules-friends.txt into Firebase Rules, then run this again)' : '';

  if (args[0] === '--revoke') {
    const who = (args[1] || '').trim(); const f = reg.friends.find(x => !x.revoked && (x.id === who || x.name.toLowerCase() === who.toLowerCase()));
    if (!f) { log('no active friend matches'); return 1; }
    const t = await editorToken(paths, cfg, editKey, fetchFn);
    const r = await fetchFn(`${base}/friendKeys/${f.id}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + t.idToken } });
    if (!r.ok) { log('revoke failed: HTTP ' + r.status + denied(r.status)); return 1; }
    f.revoked = new Date().toISOString().slice(0, 10); fs.writeFileSync(paths.reg, JSON.stringify(reg, null, 1));
    log(`revoked friend #${reg.friends.indexOf(f) + 1}`); return 0;
  }

  const name = String(args[0] || '').replace(/[\u0000-\u001f<>&"]/g, '').trim().slice(0, 40);
  if (!name || name.startsWith('--')) { log('usage: node tools/make-friend-link.js "<display name>" | --revoke <id|name> | --rules'); return 1; }
  let id; do { id = rand(8, 'abcdefghijklmnopqrstuvwxyz0123456789'); } while (reg.friends.some(f => f.id === id));
  const key = rand(24, ALNUM), now = new Date();
  const t = await editorToken(paths, cfg, editKey, fetchFn);
  const r = await fetchFn(`${base}/friendKeys/${id}?currentDocument.exists=false`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t.idToken }, body: JSON.stringify({ fields: { k: sv(key), name: sv(name), at: sv(now.toISOString()) } }) });
  if (!r.ok) { log('could not save the friend key: HTTP ' + r.status + denied(r.status)); return 1; }
  reg.friends.push({ id, name, key, made: now.toISOString().slice(0, 10) });
  fs.writeFileSync(paths.reg, JSON.stringify(reg, null, 1));
  const link = `${SITE}#friend-${id}-${key}/${encodeURIComponent(name)}`;
  if (!fs.existsSync(paths.links)) fs.writeFileSync(paths.links, 'FRIEND BINDER LINKS (private: each one lets that friend log ONLY their own binder; text each friend their own line)\n\n');
  fs.appendFileSync(paths.links, `${name} (made ${mdy(now)}):\n${link}\n\n`);
  log(`made link for friend #${reg.friends.length}`);
  return 0;
}

module.exports = { rulesText, run };
if (require.main === module) run(process.argv.slice(2)).then(c => process.exit(c)).catch(e => { console.error(String(e.message).replace(/[A-Za-z0-9_-]{20,}/g, '<hidden>')); process.exit(1); });
