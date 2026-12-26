# Poké Collection decisions
- 11/07/26: Personal project in its own folder; data from the public PokemonTCG dataset + PokeAPI; prices via TCGdex (TCGplayer market).
- 11/07/26: His list = Pokémon he did NOT have (dot = missing / want; checkmark = just got, not filed). Unlisted Gen 1-4 = owned.
- 11/07/26: Word is "binder", never "book". Box = downstairs cards, shared across binders.
- 11/07/26: Website on GitHub Pages (blaiseo13.github.io/poke-collection), app shell like Conshy Eats; standing OK to push this repo.
- 11/07/26: Trending tab refreshed daily by GitHub Actions (TCGdex; Cardmarket 7d vs 30d momentum).
- 11/07/26: No Pokémon "game" (no roaming/battles with franchise characters); detail view shows animated sprites from PokeAPI instead.
- 11/08/26: Points system approved ("we can always update and optimize over time"): card points = rarity points (Common/Uncommon 1, Reverse Holo 3, Rare 5, Holo Rare 10, Ultra Rare 25, Secret/Illustration 60) + value points ($1 = 1 pt, capped at 500), x1.5 if the card is over 10 years old. Binder score = sum over his binder cards.
- 11/08/26: No paid data sources. One app for all his trading cards later (One Piece, Yu-Gi-Oh, sports), not now. App icon = "Card on Fire" (chosen in the Conshy session) + launch intro.
- 11/07/26: Move the record to Firebase (option A, like Conshy): edit on the website from any device with a private edit link, live everywhere, no sync step. Separate Firebase project from Conshy. The claude.ai Pokédex Binder page stays for photo scanning only; Claude copies scans over on request.
- 11/08/26: Binder photos: he emails pages to himself, subject "Pokemon" (one 9-pocket page per photo; binder + page number in the body). Claude reads, matches cards, shows a verify list + "Trouble" list with best guesses; nothing written to Firebase until he approves.
- 11/08/26: Binders Best tab: themed 3x3 pages (Eeveelutions, starters, evolution lines, same set/artist, birds, most valuable 9...); owned = color, not owned = grey; tap a grey card = which pack/set it is in + pack cost; completion ring. Claude picks the first pages from his collection.
- 11/08/26: Binder scan saved to Firebase b1 at his ask ('save the 423 binder cards'): 391 Pokémon, 19 added, 137 form upgrades, 233 exact printings, 45 moved into the binder; never lowered a form; backup private/binder-b1-before-2026-11-08T23-25-02-208Z.json. 33 doubtful pockets still pending his answers (apply-answers.js -> scan-verify.js -> apply-scan.js --write).
- 11/08/26: Prices = raw/ungraded TCGplayer market, now labelled so. PSA 10 values can't be shown in-app for free (PriceCharting/pokeprice/eBay data is paid or no-redistribution); each card links to its PriceCharting graded page instead.

- 11/27/26: Friend binders YES (after Conshy): friends log their own binder through a private no-sign-in link; he sees all. Same URL forever; updates never need a new link.
- 11/27/26: Friend binders built (branch friends-1127): friendBinders/{fid}_main + friends/{fid}, static rules (friendKeys editor-only, friendDevices, revoke = delete key doc), tools/make-friend-link.js, Whose chips (Me + friends, multi-select) with per-friend pills, "Friend has, I need" filter, "Who has it" in the card view, friend mode = Quick edit on their own binder. New-version pill via version.json (version.txt kept for old builds).
