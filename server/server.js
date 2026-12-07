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
  return { id: socket.playerId, name: socket.playerName, x: socket.x, y: socket.y, color: socket.color, accessory: socket.accessory || "none", companionId: socket.companionId || null, companionKind: socket.characters.find(item => item.id === socket.companionId)?.kind || "lumi" };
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
  socket.companionId = socket.characters[0].id;
  socket.displaySlots = [null, null, null];
  socket.lastPunchAt = 0;
  socket.lastCoconutAt = 0;
  socket.lastEmoteAt = 0;
  socket.lastChatAt = 0;
  socket.lastMoveAt = 0;
  socket.color = ["#ffca55", "#70d6ff", "#c7f464", "#ff91b8"][Math.floor(Math.random() * 4)];
  socket.accessory = "none";
  send(socket, { type: "welcome", playerId: socket.playerId });

  socket.on("message", (raw) => {
    let message;
    try { message = JSON.parse(raw.toString()); }
    catch { return send(socket, { type: "error", code: "invalid_json" }); }

    if (message.type === "join") {
      const requestedRoom = typeof message.room === "string" ? message.room.trim().slice(0, 32) : "";
      if (!/^(home|[a-zA-Z0-9_-]{1,32})$/.test(requestedRoom)) return send(socket, { type: "error", code: "invalid_room" });
      const requestedName = typeof message.name === "string" ? message.name.replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, 18) : "";
      socket.playerName = requestedName || ("Visitante-" + socket.playerId.slice(0, 4));
      removeFromRoom(socket);
      const roomName = requestedRoom === "home" ? "home-" + socket.playerId : requestedRoom;
      socket.roomLabel = requestedRoom;
      socket.roomName = roomName;
      if (!rooms.has(roomName)) rooms.set(roomName, new Set());
      const room = rooms.get(roomName);
      const existing = Array.from(room, publicPlayer);
      room.add(socket);
      send(socket, { type: "joined", room: requestedRoom, players: existing, coins: requestedRoom === "home" ? [] : ensureCoins(roomName), wallet: socket.coins, characters: socket.characters, displaySlots: socket.displaySlots, companionId: socket.companionId });
      broadcast(roomName, { type: "player_joined", player: publicPlayer(socket) }, socket);
      return;
    }
    if (message.type === "set_style") {
      if (!socket.roomName) return send(socket, { type: "error", code: "join_room_first" });
      const allowedColors = new Set(["#ffca55", "#70d6ff", "#c7f464", "#ff91b8", "#c5a3ff"]);
      const color = typeof message.color === "string" ? message.color : "";
      if (!allowedColors.has(color)) return send(socket, { type: "error", code: "invalid_style" });
      socket.color = color;
      broadcast(socket.roomName, { type: "player_style", playerId: socket.playerId, color });
      return;
    }
    if (message.type === "set_accessory") {
      if (!socket.roomName) return send(socket, { type: "error", code: "join_room_first" });
      const allowed = new Set(["none", "cap", "crown", "glasses"]);
      const accessory = typeof message.accessory === "string" ? message.accessory : "";
      if (!allowed.has(accessory)) return send(socket, { type: "error", code: "invalid_accessory" });
      socket.accessory = accessory;
      broadcast(socket.roomName, { type: "player_accessory", playerId: socket.playerId, accessory });
      return;
    }
    if (message.type === "move") {
      if (!socket.roomName) return;
      const x = Number(message.x), y = Number(message.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const boundedX = Math.max(24, Math.min(776, x));
      const boundedY = Math.max(24, Math.min(576, y));
      const now = Date.now();
      if (socket.lastMoveAt) {
        const elapsed = Math.max(1, now - socket.lastMoveAt);
        const allowedDistance = Math.max(18, elapsed * 0.18 + 8);
        if (Math.hypot(boundedX - socket.x, boundedY - socket.y) > allowedDistance) return;
      }
      socket.lastMoveAt = now;
      socket.x = boundedX;
      socket.y = boundedY;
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
    if (message.type === "punch") {
      if (!socket.roomName || socket.roomLabel === "home") return;
      const now = Date.now();
      if (now - socket.lastPunchAt < 650) return;
      socket.lastPunchAt = now;
      const room = rooms.get(socket.roomName);
      let target = null;
      for (const other of room || []) {
        if (other === socket) continue;
        const distance = Math.hypot(other.x - socket.x, other.y - socket.y);
        if (distance <= 54 && (!target || distance < target.distance)) target = { socket: other, distance };
      }
      broadcast(socket.roomName, { type: "punch_action", playerId: socket.playerId, x: socket.x, y: socket.y });
      if (target) {
        const dx = target.socket.x - socket.x, dy = target.socket.y - socket.y;
        const length = Math.hypot(dx, dy) || 1;
        target.socket.x = Math.max(24, Math.min(776, target.socket.x + dx / length * 34));
        target.socket.y = Math.max(24, Math.min(576, target.socket.y + dy / length * 34));
        broadcast(socket.roomName, { type: "player_hit", playerId: target.socket.playerId, x: target.socket.x, y: target.socket.y, by: socket.playerId, effect: "bump" });
        broadcast(socket.roomName, { type: "player_moved", player: publicPlayer(target.socket) }, target.socket);
      }
      return;
    }
    if (message.type === "throw_coconut") {
      if (!socket.roomName || socket.roomLabel === "home") return;
      const now = Date.now();
      if (now - socket.lastCoconutAt < 1500) return;
      socket.lastCoconutAt = now;
      let dx = Number(message.dx), dy = Number(message.dy);
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
      const length = Math.hypot(dx, dy);
      if (length < 0.5 || length > 1.5) return;
      dx /= length; dy /= length;
      const projectile = { id: randomUUID(), x: socket.x, y: socket.y, endX: Math.max(24, Math.min(776, socket.x + dx * 150)), endY: Math.max(24, Math.min(576, socket.y + dy * 150)) };
      broadcast(socket.roomName, { type: "coconut_thrown", playerId: socket.playerId, projectile });
      const roomName = socket.roomName;
      setTimeout(() => {
        const room = rooms.get(roomName);
        if (!room) return;
        let target = null;
        for (const other of room) {
          if (other === socket) continue;
          const distance = Math.hypot(other.x - projectile.endX, other.y - projectile.endY);
          if (distance <= 34 && (!target || distance < target.distance)) target = { socket: other, distance };
        }
        if (target) {
          const vx = target.socket.x - projectile.x, vy = target.socket.y - projectile.y;
          const vlen = Math.hypot(vx, vy) || 1;
          target.socket.x = Math.max(24, Math.min(776, target.socket.x + vx / vlen * 48));
          target.socket.y = Math.max(24, Math.min(576, target.socket.y + vy / vlen * 48));
          broadcast(roomName, { type: "player_hit", playerId: target.socket.playerId, x: target.socket.x, y: target.socket.y, by: socket.playerId, effect: "coconut" });
          broadcast(roomName, { type: "player_moved", player: publicPlayer(target.socket) }, target.socket);
        }
      }, 450);
      return;
    }
    if (message.type === "buy_character") {
      const catalog = { nubi: { name: "Nubi", price: 5 }, pipo: { name: "Pipo", price: 8 } };
      const kind = typeof message.kind === "string" ? message.kind : "nubi";
      const item = catalog[kind];
      if (!item) return send(socket, { type: "purchase_result", ok: false, code: "unknown_character", wallet: socket.coins });
      if (socket.characters.some(character => character.kind === kind)) return send(socket, { type: "purchase_result", ok: false, code: "already_owned", wallet: socket.coins });
      if (socket.coins < item.price) return send(socket, { type: "purchase_result", ok: false, code: "not_enough_coins", wallet: socket.coins });
      socket.coins -= item.price;
      socket.characters.push({ id: kind + "-" + socket.playerId, name: item.name, kind });
      send(socket, { type: "purchase_result", ok: true, wallet: socket.coins, characters: socket.characters, displaySlots: socket.displaySlots });
      return;
    }
    if (message.type === "select_companion") {
      const characterId = typeof message.characterId === "string" ? message.characterId : "";
      const character = socket.characters.find(item => item.id === characterId);
      if (!character) return send(socket, { type: "error", code: "companion_not_owned" });
      socket.companionId = character.id;
      broadcast(socket.roomName, { type: "player_companion", playerId: socket.playerId, companionId: socket.companionId, companionKind: character.kind });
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
    if (message.type === "emote") {
      if (!socket.roomName) return send(socket, { type: "error", code: "join_room_first" });
      const allowed = new Set(["wave", "laugh", "heart"]);
      const emote = typeof message.emote === "string" ? message.emote : "";
      if (!allowed.has(emote)) return send(socket, { type: "error", code: "invalid_emote" });
      const now = Date.now();
      if (now - socket.lastEmoteAt < 800) return;
      socket.lastEmoteAt = now;
      broadcast(socket.roomName, { type: "emote", playerId: socket.playerId, emote });
      return;
    }
    if (message.type === "say") {
      if (!socket.roomName) return send(socket, { type: "error", code: "join_room_first" });
      const now = Date.now();
      if (now - socket.lastChatAt < 800) return;
      const text = typeof message.text === "string" ? message.text.trim().slice(0, 120) : "";
      if (!text) return;
      socket.lastChatAt = now;
      broadcast(socket.roomName, { type: "chat", playerId: socket.playerId, name: socket.playerName, text });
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
