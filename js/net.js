// ===== FLAGS — rede P2P (PeerJS/WebRTC) + salas públicas (Neon via /api/rooms) =====
const PREFIX = 'flagsfrz-v1-';
let lib = null;
function loadPeer() {
  if (lib) return lib;
  return lib = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'; s.onload = () => ok(window.Peer); s.onerror = () => no(new Error('peerjs')); document.head.appendChild(s); });
}
export const randCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join('');

export async function host(code, h) {
  const Peer = await loadPeer();
  return new Promise((ok, no) => {
    const peer = new Peer(PREFIX + code, { debug: 0 });
    const conns = new Map(); let open = false;
    peer.on('open', () => { open = true; ok(api); });
    peer.on('error', e => { if (!open) no(e.type === 'unavailable-id' ? new Error('taken') : e); else h.error && h.error(e); });
    peer.on('connection', c => {
      c.on('open', () => { conns.set(c.peer, c); h.join(c.peer); });
      c.on('data', d => h.data(c.peer, d));
      c.on('close', () => { conns.delete(c.peer); h.leave(c.peer); });
      c.on('error', () => { conns.delete(c.peer); h.leave(c.peer); });
    });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { } });
    const api = {
      send(pid, m) { const c = conns.get(pid); if (c && c.open) c.send(m); },
      all(m) { for (const c of conns.values()) if (c.open) c.send(m); },
      kick(pid) { const c = conns.get(pid); if (c) c.close(); },
      close() { for (const c of conns.values()) c.close(); peer.destroy(); },
      get count() { return conns.size; }, id: PREFIX + code,
    };
  });
}
export async function join(code, h) {
  const Peer = await loadPeer();
  return new Promise((ok, no) => {
    const peer = new Peer({ debug: 0 }); let done = false;
    const fail = e => { if (!done) { done = true; no(e); peer.destroy(); } else h.close && h.close(); };
    peer.on('error', e => fail(e.type === 'peer-unavailable' ? new Error('notfound') : e));
    peer.on('open', () => {
      const c = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
      const to = setTimeout(() => fail(new Error('timeout')), 9000);
      c.on('open', () => { clearTimeout(to); done = true; ok({ send: m => c.open && c.send(m), close: () => { c.close(); peer.destroy(); } }); });
      c.on('data', d => h.data(d));
      c.on('close', () => { if (done) h.close(); });
    });
  });
}
export const rooms = {
  async list() { try { const r = await fetch('/api/rooms'); return (await r.json()).rooms || []; } catch (e) { return []; } },
  beat(b) { return fetch('/api/rooms', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).catch(() => { }); },
  del(code) { return fetch('/api/rooms', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }), keepalive: true }).catch(() => { }); },
};
