const http = require("node:http");
const { randomUUID } = require("node:crypto");
const { WebSocketServer, WebSocket } = require("ws");

const PORT = Number(process.env.PORT || 8080);
const rooms = new Map();

const server = http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ ok: true, service: "boombang-private-server", players: countPlayers() }));
    return;
  }
  res.writeHead(404, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify({ error: "not_found" }));
});

const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 4096 });

function countPlayers() {
  let total = 0;
  for (const room of rooms.values()) total += room.size;
  return total;
}

function send(socket, payload) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(payload));
}

function broadcast(roomName, payload, except) {
  const room = rooms.get(roomName);
  if (!room) return;
  for (const client of room) if (client !== except) send(client, payload);
}

wss.on("connection", (socket) => {
  socket.playerId = randomUUID();
  socket.roomName = null;
  send(socket, { type: "welcome", playerId: socket.playerId });

  socket.on("message", (raw) => {
    let message;
    try { message = JSON.parse(raw.toString()); } catch { return send(socket, { type: "error", code: "invalid_json" }); }

    if (message.type === "join") {
      const roomName = typeof message.room === "string" ? message.room.trim().slice(0, 32) : "";
      if (!/^[a-zA-Z0-9_-]{1,32}$/.test(roomName)) return send(socket, { type: "error", code: "invalid_room" });
      if (socket.roomName && rooms.has(socket.roomName)) {
        rooms.get(socket.roomName).delete(socket);
        broadcast(socket.roomName, { type: "player_left", playerId: socket.playerId });
      }
      if (!rooms.has(roomName)) rooms.set(roomName, new Set());
      socket.roomName = roomName;
      rooms.get(roomName).add(socket);
      send(socket, { type: "joined", room: roomName, players: rooms.get(roomName).size });
      broadcast(roomName, { type: "player_joined", playerId: socket.playerId }, socket);
      return;
    }

    if (message.type === "ping") return send(socket, { type: "pong", at: Date.now() });
    if (message.type === "say") {
      if (!socket.roomName) return send(socket, { type: "error", code: "join_room_first" });
      const text = typeof message.text === "string" ? message.text.trim().slice(0, 180) : "";
      if (!text) return;
      broadcast(socket.roomName, { type: "chat", playerId: socket.playerId, text }, socket);
      return;
    }
    send(socket, { type: "error", code: "unknown_message" });
  });

  socket.on("close", () => {
    if (!socket.roomName || !rooms.has(socket.roomName)) return;
    const room = rooms.get(socket.roomName);
    room.delete(socket);
    broadcast(socket.roomName, { type: "player_left", playerId: socket.playerId });
    if (room.size === 0) rooms.delete(socket.roomName);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Private game server listening on port ${PORT}`);
});
