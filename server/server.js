const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { WebSocketServer, WebSocket } = require("ws");

const PORT = Number(process.env.PORT || 8080);
const PUBLIC_DIR = path.join(__dirname, "public");
const rooms = new Map();
const roomCoins = new Map();
const coinTimers = new Map();
const COIN_SPAWNS = [
  [210, 210], [400, 170], [590, 220], [250, 330],
  [530, 350], [350, 440], [620, 430]
];

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, "http://localhost").pathname;
  if (pathname === "/health") {
    res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ ok: true, service: "boombang-private-server", players: countPlayers() }));
    return;
  }
  const requested = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const filePath = path.resolve(PUBLIC_DIR, requested);
  if (!filePath.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403).end("Forbidden");
    return;
  }
  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Not found");
      return;
    }
    const type = filePath.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream";
    res.writeHead(200, { "content-type": type, "cache-control": "no-store" });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 4096 });

function countPlayers() {
  let total = 0;
  for (const room of rooms.values()) total += room.size;
  return total;
}
function ensureCoins(roomName) {
  if (!roomCoins.has(roomName)) {
    roomCoins.set(roomName, COIN_SPAWNS.map(([x, y], index) => ({ id: "coin-" + index, x, y })));
  }
  return roomCoins.get(roomName);
}
function publicPlayer(socket) {
  return { id: socket.playerId, name: socket.playerName, x: socket.x, y: socket.y, color: socket.color };
}
function send(socket, payload) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(payload));
}
function broadcast(roomName, payload, except) {
  const room = rooms.get(roomName);
  if (!room) return;
  for (const client of room) if (client !== except) send(client, payload);
}
function removeFromRoom(socket) {
  if (!socket.roomName || !rooms.has(socket.roomName)) return;
  const roomName = socket.roomName;
  const room = rooms.get(roomName);
  room.delete(socket);
  broadcast(roomName, { type: "player_left", playerId: socket.playerId });
  if (room.size === 0) {
    rooms.delete(roomName);
    roomCoins.delete(roomName);
    for (const [key, timer] of coinTimers) {
      if (key.startsWith(roomName + ":")) {
        clearTimeout(timer);
        coinTimers.delete(key);
      }
    }
  }
  socket.roomName = null;
}

wss.on("connection", (socket) => {
  socket.playerId = randomUUID();
  socket.playerName = "Visitante-" + socket.playerId.slice(0, 4);
  socket.x = 400;
  socket.y = 300;
  socket.coins = 0;
  socket.characters = [{ id: "lumi-" + socket.playerId, name: "Lumi", kind: "lumi" }];
  socket.displaySlots = [null, null, null];
  socket.color = ["#ffca55", "#70d6ff", "#c7f464", "#ff91b8"][Math.floor(Math.random() * 4)];
  send(socket, { type: "welcome", playerId: socket.playerId });

  socket.on("message", (raw) => {
    let message;
    try { message = JSON.parse(raw.toString()); }
    catch { return send(socket, { type: "error", code: "invalid_json" }); }

    if (message.type === "join") {
      const requestedRoom = typeof message.room === "string" ? message.room.trim().slice(0, 32) : "";
      if (!/^(home|[a-zA-Z0-9_-]{1,32})$/.test(requestedRoom)) return send(socket, { type: "error", code: "invalid_room" });
      removeFromRoom(socket);
      const roomName = requestedRoom === "home" ? "home-" + socket.playerId : requestedRoom;
      socket.roomLabel = requestedRoom;
      socket.roomName = roomName;
      if (!rooms.has(roomName)) rooms.set(roomName, new Set());
      const room = rooms.get(roomName);
      const existing = Array.from(room, publicPlayer);
      room.add(socket);
      send(socket, { type: "joined", room: requestedRoom, players: existing, coins: requestedRoom === "home" ? [] : ensureCoins(roomName), wallet: socket.coins, characters: socket.characters, displaySlots: socket.displaySlots });
      broadcast(roomName, { type: "player_joined", player: publicPlayer(socket) }, socket);
      return;
    }
    if (message.type === "move") {
      if (!socket.roomName) return;
      const x = Number(message.x), y = Number(message.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      socket.x = Math.max(24, Math.min(776, x));
      socket.y = Math.max(24, Math.min(576, y));
      broadcast(socket.roomName, { type: "player_moved", player: publicPlayer(socket) }, socket);
      return;
    }
    if (message.type === "collect_coin") {
      if (!socket.roomName) return;
      const coins = ensureCoins(socket.roomName);
      const coin = coins.find(item => item.id === message.coinId);
      if (!coin || Math.hypot(socket.x - coin.x, socket.y - coin.y) > 48) return;
      const remaining = coins.filter(item => item.id !== coin.id);
      roomCoins.set(socket.roomName, remaining);
      socket.coins += 1;
      broadcast(socket.roomName, { type: "coin_taken", coinId: coin.id, playerId: socket.playerId, wallet: socket.coins });
      const roomName = socket.roomName;
      const timerKey = roomName + ":" + coin.id;
      const timer = setTimeout(() => {
        if (!rooms.has(roomName)) return;
        const respawned = roomCoins.get(roomName) || [];
        const [x, y] = COIN_SPAWNS[Number(coin.id.split("-")[1])] || [400, 300];
        respawned.push({ id: coin.id, x, y });
        roomCoins.set(roomName, respawned);
        broadcast(roomName, { type: "coin_spawn", coin: { id: coin.id, x, y } });
        coinTimers.delete(timerKey);
      }, 8000);
      coinTimers.set(timerKey, timer);
      return;
    }
    if (message.type === "buy_character") {
      const price = 5;
      if (socket.coins < price) return send(socket, { type: "purchase_result", ok: false, code: "not_enough_coins", wallet: socket.coins });
      if (socket.characters.some(item => item.kind === "nubi")) return send(socket, { type: "purchase_result", ok: false, code: "already_owned", wallet: socket.coins });
      socket.coins -= price;
      socket.characters.push({ id: "nubi-" + socket.playerId, name: "Nubi", kind: "nubi" });
      send(socket, { type: "purchase_result", ok: true, wallet: socket.coins, characters: socket.characters, displaySlots: socket.displaySlots });
      return;
    }
    if (message.type === "place_character") {
      if (socket.roomLabel !== "home") return send(socket, { type: "error", code: "only_in_home" });
      const slot = Number(message.slot);
      const characterId = typeof message.characterId === "string" ? message.characterId : "";
      if (!Number.isInteger(slot) || slot < 0 || slot > 2) return send(socket, { type: "error", code: "invalid_slot" });
      const character = socket.characters.find(item => item.id === characterId);
      if (!character) return send(socket, { type: "error", code: "character_not_owned" });
      if (socket.displaySlots[slot]) return send(socket, { type: "error", code: "slot_occupied" });
      socket.displaySlots[slot] = character.id;
      send(socket, { type: "home_state", characters: socket.characters, displaySlots: socket.displaySlots });
      return;
    }
    if (message.type === "remove_character") {
      if (socket.roomLabel !== "home") return send(socket, { type: "error", code: "only_in_home" });
      const slot = Number(message.slot);
      if (!Number.isInteger(slot) || slot < 0 || slot > 2) return send(socket, { type: "error", code: "invalid_slot" });
      socket.displaySlots[slot] = null;
      send(socket, { type: "home_state", characters: socket.characters, displaySlots: socket.displaySlots });
      return;
    }
    if (message.type === "say") {
      if (!socket.roomName) return send(socket, { type: "error", code: "join_room_first" });
      const text = typeof message.text === "string" ? message.text.trim().slice(0, 120) : "";
      if (text) broadcast(socket.roomName, { type: "chat", playerId: socket.playerId, name: socket.playerName, text });
      return;
    }
    if (message.type === "ping") return send(socket, { type: "pong", at: Date.now() });
    send(socket, { type: "error", code: "unknown_message" });
  });

  socket.on("close", () => removeFromRoom(socket));
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("Private game server listening on port " + PORT);
});
