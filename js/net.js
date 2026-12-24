// Connections between the phones. The host's phone is the centre of a star.
import { PEER, ICE, RELAY, FORCE } from './config.js?v=2';
import { RealtimeClient } from '../vendor/realtime.mjs?v=2';
const ID = code => 'snowday-mc-' + code.toLowerCase();
const now = () => performance.now();
const useP2P = FORCE !== 'relay', useRelay = RELAY && FORCE !== 'p2p';

const relayClient = () => new RealtimeClient(RELAY.url, { params: { apikey: RELAY.key }, heartbeatIntervalMs: 15000 });
function channel(client, name, onMsg, onUp) {
  const ch = client.channel(name, { config: { broadcast: { self: false, ack: false } } });
  ch.up = false;
  ch.on('broadcast', { event: 'm' }, ({ payload }) => onMsg(payload));
  ch.subscribe(s => { ch.up = s === 'SUBSCRIBED'; if (ch.up) onUp?.(); });
  // Before the channel is joined, send() would fall back to slow HTTP calls, so messages are dropped instead.
  ch.push = m => { if (ch.up && client.isConnected()) ch.send({ type: 'broadcast', event: 'm', payload: m }); };
  return ch;
}

export class HostNet {
  constructor(code, token, pid, { onMsg, onDrop, onLocal, onStatus }) {
    Object.assign(this, { code, token, pid, onMsg, onDrop, onLocal, onStatus });
    this.links = new Map(); this.evP = []; this.evR = []; this.tP = this.tR = 0; this.beat = 0; this.last = now(); this.dead = false;
    if (useP2P) this.openPeer();
    if (useRelay) this.openRelay();
  }
  status() { this.onStatus?.({ p2p: !!this.peer?.open, relay: !!this.shared?.up }); }
  openPeer() {
    if (this.dead) return; clearTimeout(this.peerT);
    const peer = this.peer = new Peer(ID(this.code), { ...PEER, token: this.token, config: ICE, debug: 0 });
    const again = ms => { if (this.peer !== peer || this.dead) return; clearTimeout(this.peerT); this.peerT = setTimeout(() => { if (this.peer !== peer) return; if (peer.destroyed || !peer.open) { peer.destroyed || peer.destroy(); this.openPeer(); } }, ms); };
    again(12000);
    peer.on('open', () => { clearTimeout(this.peerT); this.status(); });
    peer.on('connection', c => {
      c.on('data', m => this.incoming(m, c.metadata?.pid, { kind: 'p2p', c, send: x => { if (c.open) c.send(x); }, close: () => c.close() }));
    });
    // Losing the introduction server does not hurt phones that are already connected.
    peer.on('disconnected', () => { this.status(); if (!peer.destroyed && !this.dead) setTimeout(() => { if (!peer.destroyed && peer.disconnected) try { peer.reconnect(); } catch { /* retried below */ } }, 1500); });
    peer.on('error', e => { this.status(); if (['unavailable-id', 'network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type) && !this.links.size) again(3000); });
  }
  openRelay() {
    this.rc = relayClient(); this.rc.connect(); this.chans = new Map();
    this.shared = channel(this.rc, 'sd-' + this.code, m => { if (m?.t === 'knock' && typeof m.pid === 'string') this.answer(m.pid); }, () => this.status());
  }
  answer(pid) {
    const old = this.chans.get(pid); if (old) { old.push({ t: 'open' }); return; }
    const ch = channel(this.rc, `sd-${this.code}-${pid}`, m => { if (!m?.h) this.incoming(m, pid, { kind: 'relay', ch, send: x => ch.push({ ...x, h: 1 }), close: () => {} }); }, () => ch.push({ t: 'open', h: 1 }));
    ch.push2 = ch.push; ch.push = m => ch.push2({ ...m, h: 1 }); this.chans.set(pid, ch);
  }
  incoming(m, pid, link) {
    if (!pid || pid === this.pid || !m) return;
    const cur = this.links.get(pid), same = cur && (cur.c ? cur.c === link.c : cur.ch === link.ch);
    if (m.t === 'hello') { if (!same) { if (cur) cur.close(); this.links.set(pid, link); } }
    else if (!same) return;
    this.links.get(pid).last = now();
    if (m.t === 'pi') return;
    this.onMsg(pid, m);
    if (m.t === 'bye') this.links.delete(pid);
  }
  send(pid, m) { if (pid === this.pid) this.local(m); else this.links.get(pid)?.send(m); }
  local(m) { const c = structuredClone(m); queueMicrotask(() => this.onLocal(c)); }
  relays() { let n = 0; for (const l of this.links.values()) if (l.kind === 'relay') n++; return n; }
  cast(m) { this.local(m); this.castTo('p2p', m); if (this.relays()) this.shared.push(m); }
  castTo(kind, m) { for (const l of this.links.values()) if (l.kind === kind && (m.t !== 's' || m.e.length || !(l.c?.dataChannel?.bufferedAmount > 20000))) l.send(m); }
  flushEvery() { return this.relays() ? .2 : .08; }
  /** Snowball positions: every frame for the host itself, 20 a second directly, fewer through the relay (its limit is 100 messages a second). */
  snapshot(g, dt) {
    const s = g.snap(); this.evP.push(...s.e); this.evR.push(...s.e); this.local(s);
    if ((this.tP -= dt) <= 0) { this.tP = Math.max(0, this.tP + .05); this.castTo('p2p', { ...s, e: this.evP.splice(0) }); }
    const r = this.relays();
    if (!r) this.evR.length = 0;
    else if ((this.tR -= dt) <= 0) { this.tR = Math.max(.1, (1 + r) / 48); this.shared.push({ ...s, r, e: this.evR.splice(0) }); }
  }
  tick(rv) {
    const t = now();
    if (t - this.last > 2500) for (const l of this.links.values()) l.last = t;   // this phone was asleep: give everybody time to come back
    this.last = t;
    for (const [pid, l] of this.links) if (t - l.last > 9000) { l.close(); this.links.delete(pid); this.onDrop(pid); }
    if (t - this.beat > 1500) { this.beat = t; this.castTo('p2p', { t: 'hb', rv }); if (this.relays()) this.shared.push({ t: 'hb', rv }); return true; }
    return false;
  }
  relayPids() { return [...this.links].filter(([, l]) => l.kind === 'relay').map(([p]) => p); }
  wake() { if (this.peer && !this.peer.destroyed && this.peer.disconnected) try { this.peer.reconnect(); } catch { /* retried by timer */ } if (this.rc && !this.rc.isConnected()) this.rc.connect(); }
  destroy() { this.dead = true; clearTimeout(this.peerT); this.peer?.destroy(); this.rc?.disconnect(); }
}

export class GuestNet {
  constructor(code, pid, hello, { onMsg, onStatus }) {
    Object.assign(this, { code, pid, hello, onMsg, onStatus }); this.link = null; this.heard = 0; this.up = false; this.dead = false; this.began = now();
    if (useP2P) this.dial();
    if (useRelay) setTimeout(() => { if (!this.dead && this.link?.kind !== 'p2p') this.openRelay(); }, useP2P ? 2500 : 0);
    this.iv = setInterval(() => this.tick(), 500);
  }
  dial() {
    if (this.dead) return; clearTimeout(this.dialT); this.peer?.destroy();
    const peer = this.peer = new Peer({ ...PEER, config: ICE, debug: 0 }); this.dialed = now();
    const again = ms => { if (this.peer !== peer || this.dead) return; clearTimeout(this.dialT); this.dialT = setTimeout(() => { if (this.peer === peer && this.link?.kind !== 'p2p') this.dial(); }, ms); };
    again(12000);
    peer.on('open', () => {
      const c = peer.connect(ID(this.code), { serialization: 'json', reliable: true, metadata: { pid: this.pid } });
      c.on('open', () => { if (this.peer === peer) this.setLink({ kind: 'p2p', c, send: m => { if (c.open) c.send(m); } }); });
      c.on('data', m => { if (this.link?.c === c) this.recv(m); });
      c.on('close', () => { if (this.link?.c === c) { this.link = null; this.lost(); again(500); } });
      c.on('error', () => again(2500));
    });
    peer.on('error', () => { if (this.link?.kind !== 'p2p') again(this.relay?.up ? 15000 : 2500); });
  }
  openRelay() {
    if (this.rc) return; this.rc = relayClient(); this.rc.connect(); const got = m => { if (this.link?.kind === 'relay') this.recv(m); };
    this.shared = channel(this.rc, 'sd-' + this.code, m => { if (m?.t !== 'knock') got(m); });
    this.relay = channel(this.rc, `sd-${this.code}-${this.pid}`, m => {
      if (!m?.h) return;
      if (m.t === 'open') { if (!this.link) this.setLink({ kind: 'relay', send: x => this.relay.push(x) }); return; }
      got(m);
    });
  }
  setLink(l) { this.link = l; this.linkAt = now(); this.heard = now(); l.send({ t: 'hello', ...this.hello }); if (l.kind === 'p2p') this.closeRelay(); }
  closeRelay() { if (this.rc) { this.rc.disconnect(); this.rc = this.shared = this.relay = null; } }
  recv(m) {
    this.heard = now(); if (!this.up) { this.up = true; this.onStatus(true, this.link.kind); }
    if (m.t !== 'hb') { if (m.t === 'room') this.rv = m.rv; this.onMsg(m); }
    else if (this.rv !== undefined && m.rv !== this.rv) { if (now() - (this.asked || 0) > 1000) { this.asked = now(); this.send({ t: 'hello', ...this.hello }); } }
  }
  lost() { if (this.up) { this.up = false; this.onStatus(false); } }
  send(m) { this.link?.send(m); }
  resync() { if (now() - (this.asked || 0) > 1000) { this.asked = now(); this.send({ t: 'hello', ...this.hello }); } }
  tick() {
    const t = now();
    if (this.link) {
      if (t - (this.pinged || 0) > 2000) { this.pinged = t; this.send({ t: 'pi' }); }
      if (t - this.heard > 6000) this.restart();
    } else {
      if (this.relay?.up && this.shared.up && t - (this.knocked || 0) > 2000) { this.knocked = t; this.shared.push({ t: 'knock', pid: this.pid }); }
      if (useRelay && !this.rc && t - this.dialed > 3000) this.openRelay();
    }
  }
  restart() { this.link = null; this.lost(); this.closeRelay(); if (useP2P) this.dial(); else this.openRelay(); }
  wake() { if (!this.link || now() - this.heard > 3500) this.restart(); }
  bye() { this.send({ t: 'bye' }); this.destroy(); }
  destroy() { this.dead = true; clearInterval(this.iv); clearTimeout(this.dialT); setTimeout(() => { this.peer?.destroy(); this.rc?.disconnect(); }, 150); }
}
