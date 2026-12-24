# Snowday

Three winter party games for phones, played together in the browser. No app, no accounts.

**Play:** https://mycresta.github.io/snowday/

- **Snowball Mayhem**: two teams, two minutes. A hit turns you into a snowman until a teammate thaws you.
- **Santa's Broken Workshop**: everybody together. Your order is usually for a machine on someone else's phone, so shout!
- **The Secret Grinch**: decorate the tree, find out who keeps ruining it, and vote.

One person starts a lobby and shares the link. The games run on that person's phone, so that page has to stay open. The lobby and its link are remembered for three days, also after a reload. English and Swedish. Anyone alone can try every game with helper elves.

## How it works

Plain HTML, CSS and JavaScript modules, no build step. `js/logic/` holds the rules (run on the host's phone), `js/ui/` what each phone shows, `js/room.js` the lobby and `js/net.js` the connections.

Phones connect directly to the host (WebRTC, introduced by the PeerJS cloud). A phone that can't do that, for example on mobile data, goes through Supabase Realtime instead. Nothing is stored there. Settings are in `js/config.js`.

Test the rules with `node --test tests/logic.test.mjs`.
