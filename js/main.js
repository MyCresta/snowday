import { L, setLang } from './i18n.js?v=2';
import { VERSION } from './config.js?v=2';
import { HostNet, GuestNet } from './net.js?v=2';
import { Room, HATS } from './room.js?v=2';
import { sfx, unlock, toggleMute, muted } from './audio.js?v=2';
import { esc, faceImg } from './ui/art.js?v=2';
import { SnowballUI } from './ui/snowball.js?v=2';
import { WorkshopUI, SHOUT, LISTEN } from './ui/workshop.js?v=2';
import { GrinchUI, tree } from './ui/grinch.js?v=2';
import qrcode from '../vendor/qrcode.mjs?v=2';

const UIS = { snowball: SnowballUI, workshop: WorkshopUI, grinch: GrinchUI };
const $ = s => document.querySelector(s), root = $('#app'), stage = $('#game'), chrome = $('#chrome'), netEl = $('#net'), modal = $('#modal');
const store = { get(k) { try { return JSON.parse(localStorage.getItem('sd-' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('sd-' + k, JSON.stringify(v)); } catch { /* private mode */ } }, del(k) { localStorage.removeItem('sd-' + k); } };
const rid = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
const params = new URLSearchParams(location.search);
let pid = store.get('pid'); if (!pid) store.set('pid', pid = rid(14));

const app = {
  pid, room: null, isHost: false, ui: null, net: null, server: null, linkKind: 'local',
  me() { return this.room?.players.find(p => p.id === pid); },
  send(m) { if (this.isHost) this.server.onMsg(pid, structuredClone(m)); else this.net?.send(m); },
  resync() { if (this.isHost) this.server.sendGame(pid); else this.net?.resync(); },
  slow() { return this.linkKind === 'relay'; },
};
window.__app = app;
let screen = '', code = (params.get('r') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4), wake = null;
setLang(store.get('lang') || (/^sv/i.test(navigator.language) ? 'sv' : 'en'));

const KNIT = '<div class="knit"></div>';
const LOGO = '<h1 class="logo" aria-label="Snowday"><span>S</span><span>n</span><i></i><span>w</span><span>d</span><span>a</span><span>y</span></h1>';
const ICON = {
  snowball: '<svg viewBox="0 0 120 90" preserveAspectRatio="xMidYMid slice"><rect width="120" height="90" fill="#bcd6fa"/><path d="M0 66Q40 52 70 64T120 58V90H0Z" fill="#fff"/><path d="M30 40Q58 8 84 34" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round"/><circle cx="86" cy="37" r="9" fill="#fff" stroke="#7fa5dd" stroke-width="2.500"/><g transform="translate(26 74)"><path d="M-13 0Q-15-22-7-26H7Q15-22 13 0Z" fill="#d8293a"/><circle cy="-33" r="13" fill="#ffd9b8"/><path d="M-14-37C-14-55 14-55 14-37Z" fill="#ffb627"/><rect x="-15" y="-41" width="30" height="7" rx="3.500" fill="#7a3b00"/><circle cx="1" cy="-31" r="1.700" fill="#33253a"/><circle cx="8" cy="-31" r="1.700" fill="#33253a"/></g><g transform="translate(97 78)"><ellipse cy="-11" rx="17" ry="14" fill="#f4f9ff" stroke="#b4cdf0" stroke-width="2"/><circle cy="-31" r="11" fill="#f4f9ff" stroke="#b4cdf0" stroke-width="2"/><rect x="-11" y="-24" width="22" height="6" rx="3" fill="#2b6be0"/><circle cx="-5" cy="-33" r="1.700" fill="#33253a"/><circle cx="2" cy="-33" r="1.700" fill="#33253a"/><path d="M-2-31-13-28-2-27.500Z" fill="#ff8a1f"/></g></svg>',
  workshop: '<svg viewBox="0 0 120 90" preserveAspectRatio="xMidYMid slice"><rect width="120" height="90" fill="#ffe0a8"/><g fill="none" stroke="#c98046" stroke-width="7"><circle cx="93" cy="24" r="14" stroke-dasharray="7 4.500"/><circle cx="93" cy="24" r="9"/></g><rect x="10" y="38" width="100" height="42" rx="8" fill="#8a3f22"/><rect x="10" y="38" width="100" height="8" rx="4" fill="#a9532f"/><circle cx="32" cy="63" r="11" fill="#5b2412"/><circle cx="32" cy="60" r="11" fill="#e4364a"/><rect x="53" y="55" width="22" height="12" rx="6" fill="#17a398"/><circle cx="69" cy="61" r="7" fill="#fff"/><g fill="#ffe9b0"><rect x="84" y="66" width="5" height="7"/><rect x="91" y="61" width="5" height="12"/><rect x="98" y="55" width="5" height="18"/></g><path d="M12 8h50a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H34l-8 8v-8H12a6 6 0 0 1-6-6V14a6 6 0 0 1 6-6Z" fill="#fff"/><path d="M16 16h40M16 23h26" stroke="#d8293a" stroke-width="4" stroke-linecap="round"/></svg>',
  grinch: '<svg viewBox="0 0 120 90" preserveAspectRatio="xMidYMid slice"><rect width="120" height="90" fill="#2c3f78"/><path d="M0 74Q60 62 120 74V90H0Z" fill="#dfeafc"/><path d="M60 8 88 46H78L98 78H22L42 46H32Z" fill="#23765b"/><path d="M60 4l3 6 7 .8-5 4.700 1.400 6.800L60 19l-6.400 3.300L55 15.500l-5-4.700 7-.8z" fill="#ffc93c"/><circle cx="52" cy="40" r="4.500" fill="#e4364a"/><circle cx="68" cy="50" r="4.500" fill="#ffc93c"/><circle cx="44" cy="66" r="4.500" fill="#3c8df0"/><circle cx="62" cy="68" r="4.500" fill="#e4364a"/><g transform="translate(90 64)"><circle r="17" fill="#7cb342"/><ellipse cx="-6" cy="-1" rx="5" ry="4" fill="#fff36b"/><ellipse cx="7" cy="-1" rx="5" ry="4" fill="#fff36b"/><circle cx="-5" r="1.900" fill="#a3122a"/><circle cx="6" r="1.900" fill="#a3122a"/><path d="M-11-7-2-4M12-7 3-4" stroke="#2d4a12" stroke-width="2.500" stroke-linecap="round"/><path d="M-7 7Q2 12 9 4" stroke="#2d4a12" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M-15-9C-14-27 14-27 15-9Z" fill="#d8293a"/><rect x="-17" y="-13" width="34" height="6" rx="3" fill="#fff"/></g></svg>',
};

// ---------- screens ----------
function show(name, html) { const fresh = screen !== name; screen = name; const y = root.scrollTop; root.className = 's-' + name + (fresh ? ' enter' : ''); root.innerHTML = html; if (!fresh) root.scrollTop = y; else root.scrollTop = 0; root.hidden = false; }
const nameField = () => `<label class="field"><span>${L.t.yourName}</span><input id="name" maxlength="12" autocomplete="given-name" autocapitalize="words" enterkeyhint="go" value="${esc(store.get('name') || '')}"></label>`;
function home() { stopAll(); history.replaceState(null, '', location.pathname + keep()); code = ''; show('home', `${LOGO}<p class="tag">${L.t.tag}</p><div class="card">${KNIT}${nameField()}<button class="btn go" data-a="create">${L.t.create}</button><div class="or"><span>${L.t.haveCode}</span></div><div class="codeform"><input id="code" maxlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCD" aria-label="${L.t.code}"><button class="btn ghost" data-a="code">${L.t.join}</button></div></div>`); bar(); }
function joinForm() { show('home', `${LOGO}<div class="card">${KNIT}<h2>${L.t.joinTitle}</h2><p class="mut">${L.t.joinSub}</p>${nameField()}<button class="btn go" data-a="join">${L.t.join}</button></div>`); bar(); const n = $('#name'); if (!n.value) n.focus(); }
function waiting(txt) { show('wait', `${LOGO}<div class="card center">${KNIT}<div class="ball"></div><h2>${txt}</h2><p class="mut code">${code}</p></div>`); bar(); }
function message(txt) { stopAll(); show('msg', `${LOGO}<div class="card center">${KNIT}<h2>${txt}</h2><button class="btn go" data-a="home">${L.t.home}</button></div>`); bar(); }
const keep = extra => { const q = new URLSearchParams(); for (const k of ['peer', 'relay', 'net']) if (params.get(k)) q.set(k, params.get(k)); if (extra) q.set('r', extra); const s = q.toString(); return s ? '?' + s : ''; };
const link = () => location.origin + location.pathname + keep(code);
let qr = {}; function qrSvg() { if (!qr[code]) { const q = qrcode(0, 'M'); q.addData(link()); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; qr[code] = `<svg class="qr" viewBox="-3 -3 ${n + 6} ${n + 6}" role="img" aria-label="QR"><rect x="-3" y="-3" width="${n + 6}" height="${n + 6}" fill="#fff"/><path d="${d}" fill="#1b2a52"/></svg>`; } return qr[code]; }

const hostName = () => app.room.players.find(p => p.id === app.room.host)?.name || '?';
function people(r) {
  return `<ul class="people">${r.players.map(p => `<li class="${p.on ? '' : 'off'} ${p.id === pid ? 'me' : ''}" ${p.id === pid ? 'data-a="hat" role="button" tabindex="0"' : app.isHost ? `data-a="kick" data-id="${esc(p.id)}" role="button" tabindex="0"` : ''}>${faceImg(p.hat)}<b>${esc(p.name)}</b>${p.stars ? `<em>★${p.stars}</em>` : ''}</li>`).join('')}</ul>`;
}
function lobby(r) {
  const n = r.players.filter(p => p.on).length;
  const inv = `<section class="card invite">${KNIT}<div class="inv"><div><h2>${L.t.invite}</h2><p class="bigcode">${r.code}</p><button class="btn go small" data-a="share">${navigator.share ? L.t.share : L.t.copy}</button></div><div class="qrbox">${qrSvg()}<small>${L.t.scan}</small></div></div></section>`;
  const games = `<section class="games"><h2>${app.isHost ? L.t.pickGame : esc(L.t.hostPicks(hostName()))}</h2>${['snowball', 'workshop', 'grinch'].map(g => `<button class="game g-${g}" data-a="pick" data-g="${g}" ${app.isHost ? '' : 'disabled'}>${ICON[g]}<span><b>${L.t.g[g][0]}</b><small>${g === 'grinch' && n < 4 ? L.t.few : L.t.g[g][1]}</small></span></button>`).join('')}</section>`;
  const pl = `<section class="card">${KNIT}<h2>${L.t.players(n)}</h2>${people(r)}<p class="mut">${L.t.hatTip}</p></section>`;
  show('lobby', app.isHost ? inv + pl + (n === 1 ? `<p class="note">${L.t.alone}</p>` : '') + games + `<p class="note">${L.t.keepOpen}</p>` : pl + games + inv);
}
const PIC = {
  snowball: ['<circle cx="40" cy="44" r="24" fill="#dbe8fb" stroke="#8fafdf" stroke-width="3" stroke-dasharray="5 6"/><circle cx="52" cy="34" r="12" fill="#1b2a52"/><path d="M58 28 72 14m0 0-11 2m11-2-2 11" stroke="#d8293a" stroke-width="4" fill="none" stroke-linecap="round"/>', '<circle cx="24" cy="54" r="16" fill="#fff" stroke="#8fafdf" stroke-width="3"/><path d="M36 42 66 12" stroke="#d8293a" stroke-width="5" stroke-dasharray="7 7" stroke-linecap="round"/><circle cx="67" cy="13" r="7" fill="none" stroke="#d8293a" stroke-width="4"/>', '<ellipse cx="28" cy="56" rx="18" ry="15" fill="#fff" stroke="#8fafdf" stroke-width="3"/><circle cx="28" cy="32" r="12" fill="#fff" stroke="#8fafdf" stroke-width="3"/><circle cx="24" cy="30" r="1.800" fill="#33253a"/><circle cx="32" cy="30" r="1.800" fill="#33253a"/><path d="M28 33l10 3-10 1z" fill="#ff8a1f"/><path d="M62 24c-6-9-16 2 0 13 16-11 6-22 0-13z" fill="#d8293a"/>'],
  workshop: ['<circle cx="26" cy="38" r="21" fill="#d8293a"/><circle cx="56" cy="38" r="21" fill="#2f8f57" opacity=".92"/><text x="26" y="49" text-anchor="middle" font-family="Lilita" font-size="30" fill="#fff">1</text>', `<rect x="2" y="2" width="76" height="72" rx="12" fill="#d8293a"/><svg x="8" y="8" width="64" height="60" viewBox="0 0 100 90">${SHOUT}</svg>`, `<rect x="2" y="2" width="76" height="72" rx="12" fill="#2f8f57"/><svg x="8" y="8" width="64" height="60" viewBox="0 0 100 90">${LISTEN}</svg>`],
  grinch: ['<path d="M40 8 60 38H52L68 66H12L28 38H20Z" fill="#23765b"/><circle cx="34" cy="34" r="4" fill="#e4364a"/><circle cx="46" cy="46" r="4" fill="#ffc93c"/><circle cx="28" cy="58" r="4" fill="#3c8df0"/>', '<path d="M40 8 60 38H52L68 66H12L28 38H20Z" fill="#23765b"/><path d="M40 8 60 38H52L68 66H40Z" fill="#9bd12f"/><path d="M40 4v68" stroke="#1b2a52" stroke-width="3" stroke-dasharray="4 5"/>', '<path d="M8 14h40a6 6 0 0 1 6 6v18a6 6 0 0 1-6 6H26L14 54V44H8a5 5 0 0 1-5-5V19a5 5 0 0 1 5-5Z" fill="#fff" stroke="#8fafdf" stroke-width="3"/><text x="22" y="39" font-family="Lilita" font-size="26" fill="#d8293a">?</text><circle cx="58" cy="56" r="15" fill="#7cb342"/><circle cx="53" cy="54" r="2.500" fill="#a3122a"/><circle cx="63" cy="54" r="2.500" fill="#a3122a"/>'],
};
function howto(r) {
  const g = r.game, mine = r.ready.includes(pid), on = r.players.filter(p => p.on);
  show('howto', `<section class="card">${KNIT}<div class="hero">${ICON[g]}</div><h2 class="xl">${L.t.g[g][0]}</h2><ol class="steps">${L.t.how[g].map((s, i) => `<li><svg viewBox="0 0 80 76">${PIC[g][i]}</svg><span>${s}</span></li>`).join('')}</ol>${g === 'workshop' ? `<p class="mut">${L.t.sameRoom}</p>` : ''}
    <button class="btn go" data-a="ready" ${mine ? 'disabled' : ''}>${mine ? L.t.waitOthers : L.t.gotIt}</button><div class="readyrow">${on.map(p => faceImg(p.hat, r.ready.includes(p.id) ? 'yes' : 'no')).join('')}</div>
    ${app.isHost ? `<div class="two"><button class="btn ghost" data-a="lobby">${L.t.back}</button><button class="btn ghost" data-a="start">${L.t.startNow}</button></div>` : ''}</section>`);
}
function result(r) {
  const s = r.res, win = s.winners.includes(pid), nm = id => esc(r.players.find(p => p.id === id)?.name || s.list?.find(p => p.id === id)?.name || '?'), hat = id => r.players.find(p => p.id === id)?.hat ?? s.list?.find(p => p.id === id)?.hat ?? 0; let h = '';
  const award = (t, x, f) => x ? `<div class="award">${faceImg(hat(x.id))}<small>${t}</small><b>${nm(x.id)}</b><span>${f(x.n)}</span></div>` : '';
  if (s.game === 'snowball') h = `<h2 class="xl t${s.win}">${s.win < 0 ? L.t.draw : L.t.teamWins(s.win ? L.t.blue : L.t.red)}</h2><div class="final"><b class="s0">${s.score[0]}</b><b class="s1">${s.score[1]}</b></div><div class="awards">${award(L.t.bestThrow, s.mvp, L.t.hits)}${award(L.t.bestHelp, s.helper, L.t.thaws)}</div><div class="teams">${s.teams.map((t, i) => `<ul class="s${i}">${t.map(p => `<li>${faceImg(p.hat)}<span>${esc(p.name)}${p.bot ? `<i>${L.t.elf}</i>` : ''}</span></li>`).join('')}</ul>`).join('')}</div>`;
  if (s.game === 'workshop') h = `<h2 class="xl">${s.win ? L.t.won : L.t.lostW}</h2><p class="lead">${s.win ? '' : L.t.reached(s.level, s.levels)}</p><div class="stats"><span>${L.t.ordersDone(s.done)}</span><span>${L.t.heartsLeft(s.hearts)}</span></div>`;
  if (s.game === 'grinch') { const v = Object.entries(s.votes || {}), c = {}; v.forEach(([, b]) => c[b] = (c[b] || 0) + 1); h = `<h2 class="xl">${L.t[s.outcome === 'left' ? 'leftG' : s.outcome]}</h2><div class="who">${faceImg(0, 'xxl', 'grinch')}<p>${L.t.reveal}</p><b>${nm(s.grinch)}</b></div>${tree(s.items || [], { cls: 'mini' })}${v.length ? `<ul class="votes">${Object.entries(c).sort((a, b) => b[1] - a[1]).map(([id, n]) => `<li>${faceImg(hat(id))}<b>${nm(id)}</b><span>${L.t.votesFor(n)}</span></li>`).join('')}</ul>` : ''}`; }
  show('result', `<section class="card">${KNIT}${h}${app.isHost ? `<button class="btn go" data-a="again">${L.t.again}</button><button class="btn ghost" data-a="lobby">${L.t.toLobby}</button>` : `<p class="mut">${esc(L.t.waitHost(hostName()))}</p>`}</section>`);
  if (r.res !== result.last) { result.last = r.res; setTimeout(() => sfx(win || (s.game === 'snowball' && s.win < 0) ? 'win' : 'lose'), 150); if (win) confetti(); }
}
function confetti() { const d = document.createElement('div'); d.className = 'confetti'; d.innerHTML = Array.from({ length: 36 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${['#d8293a', '#ffc93c', '#2b6be0', '#17a398', '#fff'][i % 5]};animation-delay:${Math.random() * .8}s;--r:${Math.random() * 900 - 450}deg"></i>`).join(''); document.body.append(d); setTimeout(() => d.remove(), 4200); }

function bar() {
  const inRoom = !!app.room, game = app.room?.phase === 'game';
  chrome.className = game ? 'ingame' : root.scrollTop > 24 ? 'away' : ''; const sig = [inRoom, game, app.isHost, L.lang, muted].join(); if (bar.sig === sig) return; bar.sig = sig;
  chrome.innerHTML = `${(!inRoom || app.isHost) && !game ? `<button data-a="lang" class="lang" aria-label="Language / Språk"><b class="${L.lang === 'en' ? 'on' : ''}">EN</b><b class="${L.lang === 'sv' ? 'on' : ''}">SV</b></button>` : ''}${game && app.isHost ? `<button data-a="quit" aria-label="${L.t.leave}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button>` : ''}<button data-a="mute" aria-label="${L.t.full2}"><svg viewBox="0 0 24 24"><path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z" fill="currentColor"/>${muted ? '<path d="M15.500 9.500l5 5m0-5-5 5" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/>' : '<path d="M15.500 9q2 3 0 6M18 6.500q4 5.500 0 11" stroke="currentColor" stroke-width="2.200" fill="none" stroke-linecap="round"/>'}</svg></button>`;
}
function ask(txt, yes, no, fn) { modal.hidden = false; modal.innerHTML = `<div class="card center"><h2>${txt}</h2><div class="two"><button class="btn ghost" data-m="0">${no}</button><button class="btn go" data-m="1">${yes}</button></div></div>`; modal.onclick = e => { const b = e.target.closest('[data-m]'); if (!b && e.target !== modal) return; modal.hidden = true; if (b?.dataset.m === '1') fn(); }; }
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 1800); }

// ---------- messages from the host ----------
function onMsg(m) {
  if (m.t === 'room') {
    if (m.v > VERSION && sessionStorage.getItem('sd-v') !== '' + m.v) { sessionStorage.setItem('sd-v', m.v); location.reload(); return; }
    const was = app.room; app.room = m; if (m.lang !== L.lang) { setLang(m.lang); bar.sig = ''; }
    if (m.phase === 'game') { if (!app.ui || app.uiGame !== m.game) { closeGame(); root.hidden = true; root.innerHTML = ''; screen = 'game'; stage.hidden = false; document.body.classList.add('playing'); modal.hidden = true; app.ui = new UIS[m.game](stage, app); app.uiGame = m.game; } keepAwake(); }
    else { closeGame(); if (m.phase === 'lobby') { if (was && was.players.length < m.players.length) sfx('pick'); lobby(m); } if (m.phase === 'howto') { if (was?.phase !== 'howto') sfx('bell'); howto(m); } if (m.phase === 'result') result(m); }
    bar();
  } else if (m.t === 'gi' || m.t === 's' || m.t === 'g') { if (app.room?.phase === 'game' && app.ui) { if (m.game && m.game !== app.uiGame) return; app.ui.msg(m); } }
  else if (m.t === 'full') message(L.t.full); else if (m.t === 'kicked') message(L.t.kicked);
}
function closeGame() { if (!app.ui) return; app.ui.destroy(); app.ui = null; app.uiGame = null; stage.hidden = true; stage.innerHTML = ''; document.body.classList.remove('playing'); }
function stopAll() { closeGame(); clearInterval(app.iv); app.iv = null; if (app.net) app.isHost ? app.net.destroy() : app.net.bye(); app.net = app.server = app.room = null; app.isHost = false; netEl.hidden = true; clearTimeout(app.wt); }

// ---------- starting ----------
function host(saved) {
  code = saved?.code || Array.from(crypto.getRandomValues(new Uint8Array(4)), b => 'ABCDEFGHJKLMNPRSTUVWXYZ'[b % 23]).join('');
  const token = saved?.token || rid(12), name = store.get('name');
  app.isHost = true; app.linkKind = 'local'; history.replaceState(null, '', location.pathname + keep(code));
  guard();
  const net = app.net = new HostNet(code, token, pid, { onMsg: (p, m) => app.server.onMsg(p, m), onDrop: p => app.server.drop(p), onLocal: m => { if (app.isHost) onMsg(m); }, onStatus: s => { app.netStatus = s; } });
  app.server = new Room(net, { code, host: pid, lang: L.lang, saved: saved?.state, save: state => store.set('host', { code, token, at: Date.now(), state }) });
  app.server.onMsg(pid, { t: 'hello', name, hat: store.get('hat') ?? Math.floor(Math.random() * HATS) });
  let last = performance.now(); app.iv = setInterval(() => {
    const n = performance.now(), dt = (n - last) / 1000; last = n; app.server.tick(dt);
    // Phones on the backup connection get the whole picture again now and then, in case a message was lost.
    if (net.tick(app.server.rv) && app.server.g?.dirty) for (const p of net.relayPids()) app.server.g.dirty.add(p);
  }, 33);
}
function join() {
  guard();
  waiting(L.t.connecting); app.wt = setTimeout(() => { if (screen === 'wait') waiting(L.t.connectingLong); }, 14000);
  app.net = new GuestNet(code, pid, { name: store.get('name'), hat: store.get('hat') ?? Math.floor(Math.random() * HATS) }, { onMsg, onStatus: (up, kind) => { if (up) { app.linkKind = kind; clearTimeout(app.wt); } netEl.hidden = up || !app.room; netEl.innerHTML = `<div class="ball"></div><b>${L.t.lost}</b><span>${L.t.connectingLong}</span>`; } });
}
function takeName() { const i = $('#name'), n = i.value.replace(/\s+/g, ' ').trim().slice(0, 12); if (!n) { i.classList.remove('nudge'); void i.offsetWidth; i.classList.add('nudge'); i.focus(); return false; } store.set('name', n); i.blur(); return true; }
async function share() { const url = link(); if (navigator.share) { try { await navigator.share({ title: 'Snowday', text: L.t.shareText, url }); return; } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(url); toast(L.t.copied); } catch { prompt(L.t.copy, url); } }
async function keepAwake() { if (wake || !navigator.wakeLock || document.hidden) return; try { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => wake = null); } catch { /* not allowed right now */ } }

const act = {
  create() { if (takeName()) { store.del('host'); host(); } }, join() { if (takeName()) join(); },
  code() { const c = $('#code').value.toUpperCase().replace(/[^A-Z]/g, ''); if (c.length !== 4) { $('#code').focus(); return; } if (takeName()) { code = c; history.replaceState(null, '', location.pathname + keep(code)); join(); } },
  home, share, hat() { app.send({ t: 'hat' }); const h = app.me()?.hat; store.set('hat', ((h ?? 0) + 1) % HATS); },
  kick(b) { const id = b.dataset.id; ask(L.t.kickQ(esc(app.room.players.find(p => p.id === id)?.name)), L.t.yes, L.t.no, () => app.send({ t: 'kick', id })); },
  pick(b) { app.send({ t: 'pick', game: b.dataset.g }); }, ready() { app.send({ t: 'ready' }); }, start() { app.send({ t: 'start' }); }, again() { app.send({ t: 'again' }); }, lobby() { app.send({ t: 'lobby' }); },
  quit() { ask(L.t.quit, L.t.leave, L.t.stay, () => app.send({ t: 'lobby' })); }, mute() { toggleMute(); bar(); },
  lang() { const l = L.lang === 'en' ? 'sv' : 'en'; store.set('lang', l); if (app.isHost) app.send({ t: 'lang', lang: l }); else { const n = $('#name')?.value; setLang(l); bar.sig = ''; code ? joinForm() : home(); if (n && $('#name')) $('#name').value = n; } },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; unlock(); if (!app.ui) sfx('tap'); if (app.room) keepAwake(); act[b.dataset.a](b); });
document.addEventListener('pointerdown', unlock, { passive: true }); document.addEventListener('touchend', unlock, { passive: true });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'name') (code ? act.join : act.create)(); if (e.key === 'Enter' && e.target.id === 'code') act.code(); });
for (const t of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden) return; app.net?.wake(); if (app.room) keepAwake(); });
root.addEventListener('scroll', () => chrome.classList.toggle('away', !app.ui && root.scrollTop > 24), { passive: true });
// A swipe from the edge of the screen or the back button must not throw anybody out of a game.
const guard = () => { if (!history.state?.sd) history.pushState({ sd: 1 }, ''); };
addEventListener('popstate', () => { if (!app.net) return; guard(); if (app.isHost && app.ui) act.quit(); });
addEventListener('online', () => app.net?.wake());
addEventListener('pagehide', e => { if (!e.persisted && app.net && !app.isHost) app.net.send({ t: 'bye' }); });
addEventListener('beforeunload', e => { if (app.isHost && app.room?.players.filter(p => p.on).length > 1) { e.preventDefault(); e.returnValue = ''; } });

// ---------- falling snow behind the menus ----------
{ const c = $('#flakes'), g = c.getContext('2d'), F = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.6, v: .02 + Math.random() * .04, p: Math.random() * 7 })); const fit = () => { c.width = innerWidth; c.height = innerHeight; }; fit(); addEventListener('resize', fit);
  let lt = 0; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; const f = t => { requestAnimationFrame(f); if (app.ui || t - lt < 32) return; const dt = Math.min(.1, (t - lt) / 1000); lt = t; g.clearRect(0, 0, c.width, c.height); g.fillStyle = 'rgba(255,255,255,.8)'; for (const k of F) { if (!calm) k.y += k.v * dt; if (k.y > 1.02) k.y = -.02; g.beginPath(); g.arc((k.x + Math.sin(t / 2600 + k.p) * .02) * c.width, k.y * c.height, k.r, 0, 7); g.fill(); } }; requestAnimationFrame(f); }

const saved = store.get('host');
if (code && saved?.code === code && Date.now() - saved.at < 72 * 36e5 && store.get('name')) host(saved);
else if (code) joinForm(); else home();
