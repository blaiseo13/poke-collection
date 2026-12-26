// Tests js/friends.js (pure logic). Run from the app folder:  node tools/test-friends.js
const F = require('../js/friends.js');
let pass = 0, fail = 0;
const ok = (name, c) => { c ? pass++ : fail++; if (!c) console.log('FAIL', name); };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const KEY = 'AbCdEfGhIjKlMnOpQrStUvWx';

// links
const f1 = F.parseFriendHash('#friend-abc12345-' + KEY + '/Sam%20R');
ok('hash parses', f1 && f1.fid === 'abc12345' && f1.key === KEY && f1.name === 'Sam R');
ok('hash without name', F.parseFriendHash('#friend-abc12345-' + KEY).name === '');
ok('bad hash', F.parseFriendHash('#friend-AB-short') === null && F.parseFriendHash('#edit-xyz') === null && F.parseFriendHash('') === null);
ok('name cleaned', F.parseFriendHash('#friend-abc12345-' + KEY + '/%3Cb%3EJo%3C%2Fb%3E').name === 'bJo/b');
ok('bad % in name', F.parseFriendHash('#friend-abc12345-' + KEY + '/%E0%A4%A').name === '');
ok('query parses', eq(F.friendFromUrl('', '?friend=abc12345-' + KEY), { fid: 'abc12345', key: KEY, name: '' }));
ok('hash beats query', F.friendFromUrl('#friend-zzz99999-' + KEY, '?friend=abc12345-' + KEY).fid === 'zzz99999');
ok('tab hash ignored', F.friendFromUrl('#collection', '') === null);
ok('friendQuery round trip', F.friendFromUrl('', F.friendQuery(f1)).key === KEY);

// mode
const sf = { fid: 'abc12345', key: KEY };
ok('url friend wins', F.pickMode(f1, null, 'EK', null).mode === 'friend');
ok('url edit beats stored friend', F.pickMode(null, 'EK', null, sf).mode === 'editor');
ok('stored edit beats stored friend', F.pickMode(null, null, 'EK', sf).mode === 'editor');
ok('stored friend', F.pickMode(null, null, null, sf).friend.fid === 'abc12345');
ok('plain visitor', F.pickMode(null, null, null, null).mode === 'view');

// binder docs
const b = F.binderFromDoc({ owned: { 25: [3, 'base1-58'], 6: [9, null], 0: [1, null], 2000: [1, null], x: [1, null], 7: { t: 2, c: 7 } }, toFile: [6, 999] });
ok('owned cleaned', eq(Object.keys(b.owned), ['6', '7', '25']) && b.owned[6].t === 5 && b.owned[7].c === null && b.owned[25].c === 'base1-58');
ok('toFile only owned', eq(b.toFile, { 6: 1 }));
const body = F.friendDocBody('abc12345', 'main', '<Sam>', { owned: { 25: { t: 3, c: 'x' }, 4: { t: 0, c: null } }, toFile: { 4: 1, 9: 1 } }, '2026-11-27T00:00:00Z');
ok('doc keys = rules keys', eq(Object.keys(body), ['f', 'b', 'name', 'owned', 'toFile', 'updatedAt']));
ok('doc body', body.f === 'abc12345' && body.b === 'main' && body.name === 'Sam' && eq(body.owned, { 4: [0, null], 25: [3, 'x'] }) && eq(body.toFile, [4]));
ok('doc id', F.docId('abc12345') === 'abc12345_main');
ok('round trip', eq(F.binderFromDoc(body), { owned: { 4: { t: 0, c: null }, 25: { t: 3, c: 'x' } }, toFile: { 4: 1 } }));

// quick edit cycle
const m = { owned: {}, toFile: {} };
ok('none -> binder', F.quickCycle(m, 1) === 'binder' && F.stateOf(m, 1) === 'binder');
ok('binder -> owned', F.quickCycle(m, 1) === 'owned' && F.stateOf(m, 1) === 'owned');
ok('owned -> none', F.quickCycle(m, 1) === 'none' && F.stateOf(m, 1) === 'none' && !m.toFile[1]);

// people
const docs = [
  { f: 'bbbbbbbb', b: 'main', name: 'Zed', owned: { 1: [0, null], 4: [2, null] }, toFile: [4] },
  { f: 'aaaaaaaa', b: 'main', name: 'Old name', owned: { 1: [1, null] }, toFile: [] },
  { f: 'aaaaaaaa', b: 'b2', owned: { 1: [4, null], 7: [0, null] }, toFile: [1, 7] },
  { f: 'BAD', owned: { 1: [0, null] } }, null
];
const P = F.peopleFromDocs(docs, { aaaaaaaa: 'Amy' });
ok('two people, sorted by name', eq(P.map(p => p.name), ['Amy', 'Zed']));
ok('names from friends docs', P[0].name === 'Amy');
ok('binders merged, best form', P[0].owned[1].t === 4 && P[0].count === 2);
ok('in a binder anywhere = in binder', !P[0].toFile[1] && P[0].toFile[7] === 1);
ok('colours', P[0].color === F.COLORS[0] && P[1].color === F.COLORS[1]);
ok('skip own fid', F.peopleFromDocs(docs, {}, 'aaaaaaaa').length === 1);
ok('fallback name', F.peopleFromDocs([{ f: 'cccccccc', owned: {} }], {})[0].name === 'Friend');

// owner chips
const av = ['me', 'aaaaaaaa', 'bbbbbbbb'];
ok('default self', eq(F.cleanOwners(null, av, 'me'), ['me']));
ok('gone friend dropped', eq(F.cleanOwners(['zzz', 'bbbbbbbb'], av, 'me'), ['bbbbbbbb']));
ok('all gone -> self', eq(F.cleanOwners(['zzz'], av, 'me'), ['me']));
ok('toggle on, ordered', eq(F.toggleOwner(['bbbbbbbb'], 'me', av, 'me'), ['me', 'bbbbbbbb']));
ok('toggle off', eq(F.toggleOwner(['me', 'aaaaaaaa'], 'me', av, 'me'), ['aaaaaaaa']));
ok('never empty', eq(F.toggleOwner(['aaaaaaaa'], 'aaaaaaaa', av, 'me'), ['aaaaaaaa']));
ok('unknown id ignored', eq(F.toggleOwner(['me'], 'nope', av, 'me'), ['me']));
ok('friend self first', eq(F.cleanOwners(['me', 'aaaaaaaa'], ['aaaaaaaa', 'me'], 'aaaaaaaa'), ['aaaaaaaa', 'me']));

// view
const me = { id: 'me', name: 'Me', owned: { 1: { t: 0 }, 2: { t: 1 } }, toFile: { 2: 1 } };
const persons = { me, aaaaaaaa: P[0], bbbbbbbb: P[1] };
const v1 = F.buildView(['me', 'aaaaaaaa'], 'me', persons);
ok('self view = live self data', v1.self && v1.owned === me.owned && v1.toFile === me.toFile && eq(v1.extras.map(p => p.id), ['aaaaaaaa']));
ok('self only: no pills', F.buildView(['me'], 'me', persons).extras.length === 0);
const v2 = F.buildView(['aaaaaaaa', 'bbbbbbbb'], 'me', persons);
ok('merged view', !v2.self && v2.owned[1].t === 4 && v2.owned[4].t === 2 && v2.owned[7].t === 0 && v2.extras.length === 2);
ok('merged toFile = nobody has it in a binder', v2.toFile[4] === 1 && v2.toFile[7] === 1 && !v2.toFile[1]);
ok('single friend: no pills', F.buildView(['bbbbbbbb'], 'me', persons).extras.length === 0);
const w = F.whoHas(1, [me, P[0], P[1]]);
ok('who has: best first', eq(w.map(x => x.id), ['aaaaaaaa', 'me', 'bbbbbbbb']) && w[0].state === 'binder');
ok('who has: need', F.whoHas(9, [me])[0].state === 'none');
ok('initial', F.initial(' sam') === 'S' && F.initial('') === '?');

// version
ok('newer', F.isNewerVersion('41', '42') && !F.isNewerVersion('42', '42') && !F.isNewerVersion('42', '41') && !F.isNewerVersion('41', 'x'));

console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
