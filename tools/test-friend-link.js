// Tests tools/make-friend-link.js against a fake Firebase (no network, temp folder, fake keys).
// Run from the app folder:  node tools/test-friend-link.js
const fs = require('fs'), path = require('path'), os = require('os');
const M = require('./make-friend-link.js');
let pass = 0, fail = 0;
const ok = (name, c) => { c ? pass++ : fail++; if (!c) console.log('FAIL', name); };
const FAKE = 'FakeEditKey0123456789';
function tmp() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pkfl-')); fs.mkdirSync(path.join(d, 'private'));
  fs.writeFileSync(path.join(d, 'private', 'edit-key.txt'), FAKE + '\n');
  fs.writeFileSync(path.join(d, 'private', 'firebase-config.json'), JSON.stringify({ apiKey: 'api', projectId: 'proj' }));
  return d;
}
function fakeFetch(status) {
  const calls = [];
  const f = async (url, o = {}) => { calls.push({ url, method: o.method || 'GET', body: o.body || '' });
    const res = (s, j) => ({ ok: s >= 200 && s < 300, status: s, json: async () => j });
    if (url.includes('accounts:signUp')) return res(200, { idToken: 'ID1', localId: 'uid1', refreshToken: 'R1' });
    if (url.includes('securetoken')) return res(200, { id_token: 'ID2', user_id: 'uid1' });
    if (url.includes('/devices?documentId=')) return res(200, {});
    if (url.includes('/friendKeys/')) return res(status, {});
    return res(404, {}); };
  f.calls = calls; return f;
}
(async () => {
  const rules = M.rulesText(FAKE);
  ok('rules: editor key in', rules.includes(`== '${FAKE}'`));
  ok('rules: static (no per-friend list)', !/friendKeys\(\)/.test(rules));
  ok('rules: friendKeys editor-only', /match \/friendKeys\/\{fid\} \{\s*allow read, create, update, delete: if editor\(\);\s*\}/.test(rules));
  ok('rules: device create checks friendKeys doc', rules.includes('friendKeys/$(request.resource.data.f)).data.k == request.resource.data.k'));
  ok('rules: revoke by deleting key doc', rules.includes('exists(/databases/$(database)/documents/friendKeys/$(friendOf()))'));
  ok('rules: braces balance', (rules.match(/\{/g) || []).length === (rules.match(/\}/g) || []).length);
  ok('rules: parens balance', (rules.match(/\(/g) || []).length === (rules.match(/\)/g) || []).length);
  ok('rules: his binders public read, editor write', rules.includes('match /binders/{id} { allow read: if true; allow write: if editor(); }'));
  ok('rules: friendBinders public read', /match \/friendBinders\/\{id\} \{\s*allow read: if true;/.test(rules));
  ok('rules: friend writes only own binder id', rules.includes("id == friendOf() + '_' + request.resource.data.b") && rules.includes('request.resource.data.f == friendOf()'));
  ok('rules: friend cannot take over another doc', rules.includes('(resource == null || resource.data.f == friendOf())'));
  ok('rules: friend binder keys fixed', rules.includes("hasOnly(['f', 'b', 'name', 'owned', 'toFile', 'updatedAt'])"));
  ok('rules: friend write needs active key', /match \/friendBinders[\s\S]*?activeFriend\(\)/.test(rules));
  ok('rules: friendKeys never public', !/match \/friendKeys\/\{fid\} \{[^}]*if true/.test(rules));
  ok('rules: no Conshy collections', !/spots|menus|friendScores|notes/.test(rules));
  ok('rules: doc keys match the page', (() => { const F = require('../js/friends.js'); return JSON.stringify(Object.keys(F.friendDocBody('abcdefgh', 'main', 'A', { owned: {}, toFile: {} }))) === JSON.stringify(['f', 'b', 'name', 'owned', 'toFile', 'updatedAt']); })());
  let threw = false; try { M.rulesText('bad key!'); } catch (e) { threw = true; } ok('rules: bad key rejected', threw);

  // new friend, rules live
  const d = tmp(), out = [], f = fakeFetch(200);
  ok('new friend exit 0', await M.run(['Sam R'], { root: d, fetch: f, log: s => out.push(s) }) === 0);
  ok('prints count only', out.join('|') === 'made link for friend #1');
  const reg = JSON.parse(fs.readFileSync(path.join(d, 'private', 'friends.json'), 'utf8'));
  const fr = reg.friends[0];
  const put = f.calls.find(c => c.url.includes('/friendKeys/'));
  ok('PATCH friendKeys/<id>, create-only', put && put.method === 'PATCH' && put.url.includes(`/friendKeys/${fr.id}?currentDocument.exists=false`));
  ok('key sent = key in link', JSON.parse(put.body).fields.k.stringValue === fr.key);
  const links = fs.readFileSync(path.join(d, 'private', 'friend-links.txt'), 'utf8');
  ok('link written', links.includes(`#friend-${fr.id}-${fr.key}/Sam%20R`));
  ok('device registered with edit key', f.calls.some(c => c.url.includes('/devices?documentId=uid1') && c.body.includes(FAKE)));
  ok('rules file written', fs.readFileSync(path.join(d, 'private', 'firestore-rules-friends.txt'), 'utf8') === rules);
  ok('output has no key', !out.join('').includes(fr.key) && !out.join('').includes(FAKE));

  // second friend reuses the saved editor device (no new sign-up)
  const f2 = fakeFetch(200);
  await M.run(['Jo'], { root: d, fetch: f2, log: () => {} });
  ok('reuses device', f2.calls.some(c => c.url.includes('securetoken')) && !f2.calls.some(c => c.url.includes('signUp')));

  // revoke
  const f3 = fakeFetch(200), o3 = [];
  ok('revoke exit 0', await M.run(['--revoke', 'sam r'], { root: d, fetch: f3, log: s => o3.push(s) }) === 0);
  ok('revoke = DELETE key doc', f3.calls.some(c => c.method === 'DELETE' && c.url.endsWith(`/friendKeys/${fr.id}`)));
  ok('revoked marked', JSON.parse(fs.readFileSync(path.join(d, 'private', 'friends.json'), 'utf8')).friends[0].revoked);

  // rules not published yet: nothing saved locally
  const d2 = tmp(), o4 = [];
  ok('403 exit 1', await M.run(['Pat'], { root: d2, fetch: fakeFetch(403), log: s => o4.push(s) }) === 1);
  ok('403 hint', /rules not published yet/.test(o4.join('')));
  ok('403 no link file', !fs.existsSync(path.join(d2, 'private', 'friend-links.txt')));
  ok('403 no registry entry', !fs.existsSync(path.join(d2, 'private', 'friends.json')));

  console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})();
