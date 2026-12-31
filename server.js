// 4자리 코드로 방을 만들고 두 폰의 메시지를 그대로 전달하는 중계 서버
const http = require('http');
const { WebSocketServer } = require('ws');
const web = http.createServer((q, r) => r.end('eraser relay ok'));
const wss = new WebSocketServer({ server: web, maxPayload: 16 * 1024 });
const rooms = new Map();
const send = (ws, m) => ws && ws.readyState === 1 && ws.send(JSON.stringify(m));
wss.on('connection', ws => {
  ws.alive = true;
  ws.on('pong', () => (ws.alive = true));
  ws.on('error', () => {});
  ws.on('message', raw => {
    if (ws.peer) return send(ws.peer, safe(raw));
    const m = safe(raw);
    if (!m) return;
    if (m.k === 'create' && !ws.code && rooms.size < 8000) {
      do ws.code = String(1000 + Math.floor(Math.random() * 9000)); while (rooms.has(ws.code));
      rooms.set(ws.code, ws);
      send(ws, { k: 'code', code: ws.code });
    } else if (m.k === 'join' && !ws.code) {
      const host = rooms.get(String(m.code));
      if (!host || host.peer) return send(ws, { k: 'error', why: host ? '방이 꽉 찼어' : '그 코드의 방이 없어' });
      ws.peer = host; host.peer = ws; ws.code = host.code;
      send(host, { k: 'start' }); send(ws, { k: 'start' });
    }
  });
  ws.on('close', () => {
    if (ws.peer) { send(ws.peer, { k: 'left' }); ws.peer.peer = null; }
    if (rooms.get(ws.code) === ws) rooms.delete(ws.code);
  });
});
function safe(raw) { try { return JSON.parse(raw); } catch { return null; } }
setInterval(() => wss.clients.forEach(ws => {
  if (!ws.alive) return ws.terminate();
  ws.alive = false; ws.ping();
}), 30000);
web.listen(process.env.PORT || 8080);
