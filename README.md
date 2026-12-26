# Poké Collection

Personal trading-card tracker. Site: https://blaiseo13.github.io/poke-collection/ (GitHub Pages from this folder, branch `main`).
Live data: Firebase project `poke-collection-3f620` (Firestore). Private files (keys, links, rules) live in `private\` (gitignored).

- Open: the site link. Editing on a device = open the private edit link once (`private\edit-link.txt`).
- Before every push: `node tools/bump.js` (bumps every `?v=`, writes `version.json` + `version.txt`). Open pages show "✨ New version · tap to refresh"; the URL never changes.
- Old page copies: `archive\` (gitignored).

## Friend binders (11/27/26)
Friends log their OWN binder through a private link, no sign-in. Everyone sees every binder; only he edits his.

- Data: `friendBinders/{friendId}_main` {f, b, name, owned:{dex:[form, cardId]}, toFile:[dex], updatedAt} + `friends/{friendId}` {name}. Public read, like his binders.
- Locks: `friendKeys/{friendId}` {k, name, at} (editor devices only). A friend's device registers `friendDevices/{uid}` with its link key and can then write only its own binder docs, and only while its key doc exists.
- One-time setup: paste `private\firestore-rules-friends.txt` into Firebase → Firestore → Rules → Publish (static rules; never needs changing for new friends).
- New friend: `node tools/make-friend-link.js "<name>"` → link appended to `private\friend-links.txt` (prints only "made link for friend #N"; if the rules aren't published it refuses: no friend key, link or registry entry is written; the rules file and `private\script-device.json` may be).
- Trade-off: the page keeps the friend key in the address as `?friend=<id>-<key>` (same as `?edit=`), so the key is sent to GitHub Pages with each page load (it shows up in its request logs, not on the page). Kept because an iPhone "Add to Home Screen" app has its own storage and the query is the form known to survive that; not verified that iOS keeps a `#hash` there. If it does, switching to the hash (like Conshy) keeps the key off the wire.
- Cut a friend off: `node tools/make-friend-link.js --revoke "<name>"` (their binder stays visible; delete it in Firebase if wanted).
- On the site: 👥 Whose chips (Me + each friend, pick several). Me picked = his binder with a ✓/✗ pill per picked friend on every card, plus a "🤝 Friend has, I need" filter. Me not picked = the picked friends' binders merged, view only. Card view shows "👥 Who has it".
- On a friend's device: "Logging as <name>", Quick edit checklist on by default (tap = in binder → owned → not owned), saved live; other tabs show his collection.
- Tests: `node tools/test-friends.js`, `node tools/test-friend-link.js` (fake Firebase, no network).
