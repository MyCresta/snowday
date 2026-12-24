// How the phones find each other.
// 1) Direct phone-to-phone connection (WebRTC). The PeerJS cloud only introduces the phones to each other.
// 2) Backup for phones that cannot reach each other directly (mobile data, guest Wi-Fi): messages pass through
//    Supabase Realtime. Nothing is stored. The key below is a publishable key, made to be public.
const q = new URLSearchParams(location.search);
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
export const PEER = local && q.get('peer') ? { host: 'localhost', port: +q.get('peer'), path: '/', secure: false } : {};
export const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
export const RELAY = local && q.get('relay') ? { url: q.get('relay'), key: 'test' }
  : local && q.get('peer') ? null
  : { url: 'wss://rawwfinasnhmptxxuccf.supabase.co/realtime/v1', key: 'sb_publishable_-2ElCSVWG6STeSWGX5gJSA_ijL0_gWf' };
export const VERSION = 2;   // raise together with the ?v= in the imports when the games change
export const FORCE = q.get('net');   // "p2p" or "relay", for testing
