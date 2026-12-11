const http = require("http");
const { WebSocketServer } = require("ws");

const PORT = process.env.PORT || 8080;

const ARENA_WIDTH = 2800;
const ARENA_HEIGHT = 1400;
const PLAYER_HALF_W = 18;
const PLAYER_HALF_H = 44;

const OBSTACLES = [
  { x: 0, y: ARENA_HEIGHT - 76, w: ARENA_WIDTH, h: 76 },
  { x: 0, y: 0, w: 34, h: ARENA_HEIGHT },
  { x: ARENA_WIDTH - 34, y: 0, w: 34, h: ARENA_HEIGHT },
  { x: 320, y: ARENA_HEIGHT - 136, w: 260, h: 60 },
  { x: 2220, y: ARENA_HEIGHT - 136, w: 260, h: 60 },
  { x: 640, y: ARENA_HEIGHT - 196, w: 32, h: 120 },
  { x: 1130, y: ARENA_HEIGHT - 206, w: 34, h: 130 },
  { x: 1636, y: ARENA_HEIGHT - 206, w: 34, h: 130 },
  { x: 2128, y: ARENA_HEIGHT - 196, w: 32, h: 120 },
  { x: 860, y: ARENA_HEIGHT - 142, w: 96, h: 66 },
  { x: 1844, y: ARENA_HEIGHT - 142, w: 96, h: 66 },
  { x: 1340, y: ARENA_HEIGHT - 156, w: 120, h: 80 },
  { x: 150, y: 1020, w: 320, h: 28 },
  { x: 510, y: 820, w: 260, h: 26 },
  { x: 200, y: 610, w: 250, h: 28 },
  { x: 390, y: 920, w: 26, h: 100 },
  { x: 2330, y: 1020, w: 320, h: 28 },
  { x: 2030, y: 820, w: 260, h: 26 },
  { x: 2350, y: 610, w: 250, h: 28 },
  { x: 2384, y: 920, w: 26, h: 100 },
  { x: 1100, y: 910, w: 600, h: 28 },
  { x: 1386, y: 810, w: 28, h: 100 },
  { x: 840, y: 630, w: 280, h: 26 },
  { x: 1680, y: 630, w: 280, h: 26 },
  { x: 1260, y: 460, w: 280, h: 26 }
];

const SPAWN_POINTS = [
  [160, ARENA_HEIGHT - 140],
  [2640, ARENA_HEIGHT - 140],
  [280, 960],
  [2520, 960],
  [640, 760],
  [2160, 760],
  [1240, 850],
  [1560, 850]
];

function createInitialPickups() {
  return [
    { id: "pk_uzi_1", weapon: "UZI", x: 280, y: 1020 - 22, active: true },
    { id: "pk_mp40_1", weapon: "MP40", x: 2500, y: 1020 - 22, active: true },
    { id: "pk_mp5_1", weapon: "MP5", x: 640, y: 820 - 22, active: true },
    { id: "pk_ak47_1", weapon: "AK47", x: 2160, y: 820 - 22, active: true },
    { id: "pk_laser_1", weapon: "LASER_GUN", x: 1400, y: 460 - 22, active: true },
    { id: "pk_fire_1", weapon: "FIRE_GUN", x: 1220, y: 910 - 22, active: true },
    { id: "pk_knife_1", weapon: "KNIFE", x: 1580, y: 910 - 22, active: true },
    { id: "pk_ak47_2", weapon: "AK47", x: 980, y: 630 - 22, active: true },
    { id: "pk_laser_2", weapon: "LASER_GUN", x: 1820, y: 630 - 22, active: true },
    { id: "pk_mp5_2", weapon: "MP5", x: 760, y: ARENA_HEIGHT - 76 - 22, active: true },
    { id: "pk_fire_2", weapon: "FIRE_GUN", x: 2020, y: ARENA_HEIGHT - 76 - 22, active: true }
  ];
}

const WEAPONS = {
  KNIFE: { displayName: "Combat Knife", damage: 45, cooldownMs: 340, speed: 0, range: 98, spread: 0.75, pellets: 1, isMelee: true },
  UZI: { displayName: "Uzi SMG", damage: 11, cooldownMs: 75, speed: 880, range: 460, spread: 0.21, pellets: 1 },
  MP40: { displayName: "MP40 SMG", damage: 16, cooldownMs: 130, speed: 940, range: 560, spread: 0.09, pellets: 1 },
  MP5: { displayName: "MP5 Tactical", damage: 18, cooldownMs: 110, speed: 1040, range: 640, spread: 0.03, pellets: 1 },
  AK47: { displayName: "AK-47 Rifle", damage: 32, cooldownMs: 215, speed: 1160, range: 780, spread: 0.055, pellets: 1 },
  LASER_GUN: { displayName: "Laser Shooter", damage: 38, cooldownMs: 260, speed: 1680, range: 880, spread: 0.0, pellets: 1 },
  FIRE_GUN: { displayName: "Fire Gun", damage: 8, cooldownMs: 85, speed: 480, range: 290, spread: 0.30, pellets: 3, isFlame: true }
};

const rooms = new Map();

function overlapsRect(x, y, halfW, halfH, r) {
  return x + halfW > r.x && x - halfW < r.x + r.w && y + halfH > r.y && y - halfH < r.y + r.h;
}

function pointInsideObstacle(x, y, radius) {
  for (const r of OBSTACLES) {
    const cx = Math.max(r.x, Math.min(x, r.x + r.w));
    const cy = Math.max(r.y, Math.min(y, r.y + r.h));
    const dx = x - cx;
    const dy = y - cy;
    if (dx * dx + dy * dy < radius * radius) return true;
  }
  return false;
}

function normalizeAngle(a) {
  let res = a;
  while (res > Math.PI) res -= 2 * Math.PI;
  while (res < -Math.PI) res += 2 * Math.PI;
  return res;
}

function generateRoomCode() {
  let code;
  do {
    code = String(Math.floor(10000 + Math.random() * 90000));
  } while (rooms.has(code));
  return code;
}

function buildSnapshot(room) {
  return {
    roomCode: room.roomCode,
    roomName: room.roomName,
    hostIp: "ONLINE SERVER",
    matchMinutes: room.matchMinutes,
    phase: room.phase,
    countdownSec: Math.max(0, Math.ceil(room.countdownMs / 1000)),
    matchRemainingSec: Math.max(0, Math.ceil(room.matchMs / 1000)),
    lobbyPlayers: Array.from(room.lobbyPlayers.values()).sort((a, b) => (b.isHost ? 1 : 0) - (a.isHost ? 1 : 0)),
    gamePlayers: Array.from(room.simPlayers.values())
      .map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        isHost: p.isHost,
        x: p.x,
        y: p.y,
        angle: p.angle,
        facingRight: p.facingRight,
        hp: p.hp,
        maxHp: p.maxHp,
        weapon: p.weapon,
        kills: p.kills,
        deaths: p.deaths,
        isAlive: p.isAlive,
        respawnRemainingSec: Math.max(0, Math.ceil(p.respawnMs / 1000)),
        lastKillerName: p.lastKillerName,
        slashTimerMs: p.slashTimerMs,
        jetpackFuel: p.jetpackFuel,
        isJetpacking: p.isJetpacking,
        isGrounded: p.isGrounded
      }))
      .sort((a, b) => b.kills - a.kills),
    projectiles: room.projectiles.map((pr) => ({
      id: pr.id,
      ownerId: pr.ownerId,
      weapon: pr.weapon,
      x: pr.x,
      y: pr.y,
      vx: pr.vx,
      vy: pr.vy
    })),
    pickups: room.pickups,
    killFeed: room.killFeed
  };
}

function broadcastRoom(room) {
  const payload = JSON.stringify({ type: "SNAPSHOT", data: buildSnapshot(room) });
  for (const ws of room.clients.values()) {
    if (ws.readyState === 1) ws.send(payload);
  }
}

function pickFarthestSpawn(room, playerId) {
  const others = Array.from(room.simPlayers.values()).filter((p) => p.id !== playerId && p.isAlive);
  if (others.length === 0) return SPAWN_POINTS[Math.floor(Math.random() * SPAWN_POINTS.length)];
  let best = SPAWN_POINTS[0];
  let bestDist = -1;
  for (const sp of SPAWN_POINTS) {
    let minDist = Infinity;
    for (const o of others) {
      const d = Math.hypot(sp[0] - o.x, sp[1] - o.y);
      if (d < minDist) minDist = d;
    }
    if (minDist > bestDist) {
      bestDist = minDist;
      best = sp;
    }
  }
  return best;
}

function applyDamage(room, victim, damage, killerId, killerName, weaponName) {
  if (!victim.isAlive) return;
  victim.hp = Math.max(0, victim.hp - damage);
  if (victim.hp <= 0) {
    victim.isAlive = false;
    victim.isJetpacking = false;
    victim.deaths += 1;
    victim.respawnMs = 5000;
    victim.burnTicks = 0;
    victim.lastKillerName = killerName;
    const killer = room.simPlayers.get(killerId);
    if (killer) killer.kills += 1;
    room.killFeed.unshift({ killerName, victimName: victim.name, weaponName });
    if (room.killFeed.length > 6) room.killFeed.pop();
  }
}

function prepareMatch(room) {
  room.simPlayers.clear();
  room.projectiles = [];
  room.killFeed = [];
  room.pickups = createInitialPickups();
  const shuffled = [...SPAWN_POINTS].sort(() => Math.random() - 0.5);
  let idx = 0;
  for (const lp of room.lobbyPlayers.values()) {
    const sp = shuffled[idx % shuffled.length];
    idx++;
    room.simPlayers.set(lp.id, {
      id: lp.id,
      name: lp.name,
      avatar: lp.avatar,
      isHost: lp.isHost,
      x: sp[0],
      y: sp[1],
      vx: 0,
      vy: 0,
      angle: 0,
      facingRight: true,
      hp: 100,
      maxHp: 100,
      weapon: lp.weapon || "AK47",
      kills: 0,
      deaths: 0,
      isAlive: true,
      respawnMs: 0,
      lastFireMs: 0,
      burnTicks: 0,
      burnOwnerId: "",
      burnOwnerName: "",
      lastBurnTickMs: 0,
      lastKillerName: "",
      slashTimerMs: 0,
      jetpackFuel: 100,
      isJetpacking: false,
      isGrounded: false
    });
  }
  room.matchMs = room.matchMinutes * 60000;
}

function stepRoom(room, now, dtMs, dtSec) {
  const moveSpeed = 300;
  const gravity = 860;
  const jetpackAccel = 1650;

  for (const p of room.simPlayers.values()) {
    if (p.slashTimerMs > 0) p.slashTimerMs = Math.max(0, p.slashTimerMs - dtMs);
    if (!p.isAlive) {
      p.respawnMs -= dtMs;
      if (p.respawnMs <= 0) {
        const sp = pickFarthestSpawn(room, p.id);
        p.x = sp[0];
        p.y = sp[1];
        p.vx = 0;
        p.vy = 0;
        p.hp = p.maxHp;
        p.jetpackFuel = 100;
        p.isJetpacking = false;
        p.isAlive = true;
        p.respawnMs = 0;
        p.burnTicks = 0;
      }
      continue;
    }

    if (p.burnTicks > 0 && now - p.lastBurnTickMs >= 650) {
      p.lastBurnTickMs = now;
      p.burnTicks -= 1;
      applyDamage(room, p, 6, p.burnOwnerId, p.burnOwnerName, "Fire Burn");
      if (!p.isAlive) continue;
    }

    const input = room.inputs.get(p.id) || { moveX: 0, moveY: 0, aimAngle: 0, firing: false };
    p.angle = input.aimAngle;
    p.facingRight = Math.cos(p.angle) >= 0;

    p.vx = Math.abs(input.moveX) > 0.08 ? Math.max(-1, Math.min(1, input.moveX)) * moveSpeed : 0;

    const wantsFly = input.moveY < -0.25;
    if (wantsFly && p.jetpackFuel > 0) {
      const thrustScale = Math.max(0.35, Math.min(1, -input.moveY));
      p.vy = Math.max(-420, p.vy - jetpackAccel * thrustScale * dtSec);
      p.isJetpacking = true;
      p.jetpackFuel = Math.max(0, p.jetpackFuel - 24 * dtSec);
    } else {
      p.isJetpacking = false;
      p.vy = Math.min(640, p.vy + gravity * dtSec);
      const regen = p.isGrounded ? 50 : 18;
      p.jetpackFuel = Math.min(100, p.jetpackFuel + regen * dtSec);
    }

    const nextX = Math.max(34 + PLAYER_HALF_W, Math.min(ARENA_WIDTH - 34 - PLAYER_HALF_W, p.x + p.vx * dtSec));
    let blockedX = false;
    for (const r of OBSTACLES) {
      if (overlapsRect(nextX, p.y, PLAYER_HALF_W, PLAYER_HALF_H, r)) {
        blockedX = true;
        break;
      }
    }
    if (!blockedX) p.x = nextX;

    let resolvedY = Math.max(PLAYER_HALF_H + 16, Math.min(ARENA_HEIGHT - 76 - PLAYER_HALF_H, p.y + p.vy * dtSec));
    let landed = false;
    for (const r of OBSTACLES) {
      if (overlapsRect(p.x, resolvedY, PLAYER_HALF_W, PLAYER_HALF_H, r)) {
        if (p.vy >= 0) {
          resolvedY = r.y - PLAYER_HALF_H;
          landed = true;
        } else {
          resolvedY = r.y + r.h + PLAYER_HALF_H;
        }
        p.vy = 0;
      }
    }
    p.y = resolvedY;
    p.isGrounded = landed;

    const w = WEAPONS[p.weapon] || WEAPONS.AK47;
    if (input.firing && now - p.lastFireMs >= w.cooldownMs) {
      p.lastFireMs = now;
      if (w.isMelee) {
        p.slashTimerMs = 190;
        for (const t of room.simPlayers.values()) {
          if (t.id === p.id || !t.isAlive) continue;
          if (Math.hypot(t.x - p.x, t.y - p.y) <= w.range) {
            const ang = Math.atan2(t.y - p.y, t.x - p.x);
            if (Math.abs(normalizeAngle(ang - p.angle)) <= 1.1) {
              applyDamage(room, t, w.damage, p.id, p.name, w.displayName);
            }
          }
        }
      } else {
        for (let i = 0; i < w.pellets; i++) {
          const spread = w.spread > 0 ? (Math.random() * 2 - 1) * w.spread : 0;
          const shotAngle = p.angle + spread;
          const speedJitter = w.isFlame ? 0.85 + Math.random() * 0.35 : 1;
          room.projectiles.push({
            id: `${p.id}_${now}_${i}_${Math.floor(Math.random() * 999)}`,
            ownerId: p.id,
            ownerName: p.name,
            weapon: p.weapon,
            x: p.x + Math.cos(p.angle) * 32,
            y: p.y - 6 + Math.sin(p.angle) * 32,
            vx: Math.cos(shotAngle) * w.speed * speedJitter,
            vy: Math.sin(shotAngle) * w.speed * speedJitter,
            traveled: 0
          });
        }
        if (p.weapon === "AK47" || p.weapon === "LASER_GUN") {
          p.x = Math.max(40, Math.min(ARENA_WIDTH - 40, p.x - Math.cos(p.angle) * 3.5));
        }
      }
    }
  }

  const remaining = [];
  for (const pr of room.projectiles) {
    const w = WEAPONS[pr.weapon] || WEAPONS.AK47;
    const sx = pr.vx * dtSec;
    const sy = pr.vy * dtSec;
    pr.x += sx;
    pr.y += sy;
    pr.traveled += Math.hypot(sx, sy);
    if (pr.traveled >= w.range || pointInsideObstacle(pr.x, pr.y, 5)) continue;

    let hit = false;
    for (const t of room.simPlayers.values()) {
      if (t.id === pr.ownerId || !t.isAlive) continue;
      if (Math.abs(pr.x - t.x) <= PLAYER_HALF_W + 8 && Math.abs(pr.y - t.y) <= PLAYER_HALF_H + 6) {
        applyDamage(room, t, w.damage, pr.ownerId, pr.ownerName, w.displayName);
        if (w.isFlame && t.isAlive) {
          t.burnTicks = 2;
          t.burnOwnerId = pr.ownerId;
          t.burnOwnerName = pr.ownerName;
          t.lastBurnTickMs = now;
        }
        hit = true;
        break;
      }
    }
    if (!hit) remaining.push(pr);
  }
  room.projectiles = remaining;
}

const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ ok: true, service: "OMAN Online Server", rooms: rooms.size }));
});

const wss = new WebSocketServer({ server });

wss.on("connection", (ws) => {
  let activeRoomCode = null;
  let activePlayerId = null;

  ws.on("message", (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    switch (msg.type) {
      case "CREATE_ROOM": {
        const code = generateRoomCode();
        const rName = (msg.roomName || "OMAN ONLINE").trim().slice(0, 22) || "OMAN ONLINE";
        const mins = Math.max(1, Math.min(60, Number(msg.matchMinutes) || 5));
        const room = {
          roomCode: code,
          roomName: rName,
          matchMinutes: mins,
          phase: "LOBBY",
          countdownMs: 0,
          matchMs: mins * 60000,
          clients: new Map(),
          lobbyPlayers: new Map(),
          simPlayers: new Map(),
          inputs: new Map(),
          projectiles: [],
          pickups: createInitialPickups(),
          killFeed: [],
          lastTickMs: Date.now()
        };
        rooms.set(code, room);
        activeRoomCode = code;
        activePlayerId = msg.id;
        room.clients.set(msg.id, ws);
        room.lobbyPlayers.set(msg.id, {
          id: msg.id,
          name: msg.name || "Host",
          avatar: msg.avatar || {},
          isHost: true,
          isReady: true,
          weapon: "AK47"
        });
        broadcastRoom(room);
        break;
      }
      case "JOIN": {
        const code = String(msg.roomCode || "").trim();
        const room = rooms.get(code);
        if (!room) {
          ws.send(JSON.stringify({ type: "ERROR", message: `Online Room ${code} not found.` }));
          return;
        }
        if (room.phase !== "LOBBY") {
          ws.send(JSON.stringify({ type: "ERROR", message: `Match already started in Room ${code}.` }));
          return;
        }
        activeRoomCode = code;
        activePlayerId = msg.id;
        room.clients.set(msg.id, ws);
        room.lobbyPlayers.set(msg.id, {
          id: msg.id,
          name: msg.name || "Player",
          avatar: msg.avatar || {},
          isHost: false,
          isReady: false,
          weapon: "MP5"
        });
        broadcastRoom(room);
        break;
      }
      case "TOGGLE_READY": {
        const room = rooms.get(activeRoomCode);
        if (!room) return;
        const lp = room.lobbyPlayers.get(msg.id);
        if (lp) {
          lp.isReady = !lp.isReady;
          broadcastRoom(room);
        }
        break;
      }
      case "SELECT_WEAPON": {
        const room = rooms.get(activeRoomCode);
        if (!room) return;
        const lp = room.lobbyPlayers.get(msg.id);
        if (lp && WEAPONS[msg.weapon]) {
          lp.weapon = msg.weapon;
          if (room.phase === "LOBBY") broadcastRoom(room);
        }
        break;
      }
      case "START_GAME": {
        const room = rooms.get(activeRoomCode);
        if (!room || room.phase !== "LOBBY") return;
        const lp = room.lobbyPlayers.get(activePlayerId);
        if (!lp || !lp.isHost) return;
        room.phase = "COUNTDOWN";
        room.countdownMs = 5000;
        prepareMatch(room);
        broadcastRoom(room);
        break;
      }
      case "RESTART_LOBBY": {
        const room = rooms.get(activeRoomCode);
        if (!room) return;
        const lp = room.lobbyPlayers.get(activePlayerId);
        if (!lp || !lp.isHost) return;
        room.phase = "LOBBY";
        room.projectiles = [];
        room.killFeed = [];
        for (const player of room.lobbyPlayers.values()) {
          player.isReady = player.isHost;
        }
        broadcastRoom(room);
        break;
      }
      case "SWAP_WEAPON": {
        const room = rooms.get(activeRoomCode);
        if (!room || room.phase !== "PLAYING") return;
        const p = room.simPlayers.get(msg.id);
        const pk = room.pickups.find((x) => x.id === msg.pickupId && x.active);
        if (p && p.isAlive && pk && Math.hypot(p.x - pk.x, p.y - pk.y) <= 110) {
          const old = p.weapon;
          p.weapon = pk.weapon;
          pk.weapon = old;
        }
        break;
      }
      case "INPUT": {
        const room = rooms.get(activeRoomCode);
        if (!room) return;
        room.inputs.set(msg.id, {
          moveX: Number(msg.moveX) || 0,
          moveY: Number(msg.moveY) || 0,
          aimAngle: Number(msg.aimAngle) || 0,
          firing: Boolean(msg.firing)
        });
        break;
      }
    }
  });

  ws.on("close", () => {
    if (!activeRoomCode || !activePlayerId) return;
    const room = rooms.get(activeRoomCode);
    if (!room) return;
    room.clients.delete(activePlayerId);
    room.lobbyPlayers.delete(activePlayerId);
    room.simPlayers.delete(activePlayerId);
    room.inputs.delete(activePlayerId);
    if (room.lobbyPlayers.size === 0) {
      rooms.delete(activeRoomCode);
    } else {
      // Promote another host if host left
      const hasHost = Array.from(room.lobbyPlayers.values()).some((p) => p.isHost);
      if (!hasHost) {
        const first = room.lobbyPlayers.values().next().value;
        if (first) {
          first.isHost = true;
          first.isReady = true;
        }
      }
      broadcastRoom(room);
    }
  });
});

setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    const dtMs = Math.max(10, Math.min(100, now - room.lastTickMs));
    room.lastTickMs = now;
    const dtSec = dtMs / 1000;

    if (room.phase === "COUNTDOWN") {
      room.countdownMs -= dtMs;
      if (room.countdownMs <= 0) {
        room.countdownMs = 0;
        room.phase = "PLAYING";
      }
      broadcastRoom(room);
    } else if (room.phase === "PLAYING") {
      room.matchMs -= dtMs;
      if (room.matchMs <= 0) {
        room.matchMs = 0;
        room.phase = "ENDED";
      } else {
        stepRoom(room, now, dtMs, dtSec);
      }
      broadcastRoom(room);
    }
  }
}, 33);

server.listen(PORT, () => {
  console.log(`OMAN Online Server listening on port ${PORT}`);
});
