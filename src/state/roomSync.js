const PROFILE_KEY = "naa_profile_v1";
const ROOMS_KEY = "naa_rooms_v1";
const CHANNEL_NAME = "neon_anime_arena_channel_v1";

export function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function loadProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return {
    playerName: "OtakuNéon",
    anilistUsername: "",
    reducedMotion: false,
    stats: { gamesPlayed: 0, wins: 0, totalPoints: 0, bestStreak: 0 },
    achievements: []
  };
}

export function saveProfile(profile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {}
}

export function recordGameCompletion(profile, { won, score, bestStreak = 0 }) {
  const stats = {
    gamesPlayed: (profile.stats?.gamesPlayed || 0) + 1,
    wins: (profile.stats?.wins || 0) + (won ? 1 : 0),
    totalPoints: (profile.stats?.totalPoints || 0) + Math.max(0, score || 0),
    bestStreak: Math.max(profile.stats?.bestStreak || 0, bestStreak || 0)
  };
  const achievements = new Set(profile.achievements || []);
  if (stats.gamesPlayed >= 1) achievements.add("Première arène");
  if (stats.wins >= 1) achievements.add("Premier triomphe");
  if (stats.totalPoints >= 200) achievements.add("Chasseur néon (200+ pts)");
  if (stats.bestStreak >= 3) achievements.add("Série brûlante (3+ d'affilée)");

  const updated = { ...profile, stats, achievements: Array.from(achievements) };
  saveProfile(updated);
  return updated;
}

export function readRoomSnapshot(code) {
  try {
    const all = JSON.parse(localStorage.getItem(ROOMS_KEY) || "{}");
    return all[code.toUpperCase()] || null;
  } catch {
    return null;
  }
}

export function writeRoomSnapshot(room) {
  if (!room?.code) return;
  try {
    const all = JSON.parse(localStorage.getItem(ROOMS_KEY) || "{}");
    all[room.code.toUpperCase()] = room;
    localStorage.setItem(ROOMS_KEY, JSON.stringify(all));
  } catch {}
}

export function createRoomBus({ onRemoteUpdate, onClientJoin, onClientAction, onStatusChange }) {
  let channel = null;
  let peer = null;
  const connections = new Map();
  let hostConn = null;

  if (typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (ev) => {
      if (ev.data?.type === "ROOM_SYNC" && ev.data.room) {
        onRemoteUpdate?.(ev.data.room);
      }
    };
  }

  const onStorage = (ev) => {
    if (ev.key === ROOMS_KEY && ev.newValue) {
      try {
        const parsed = JSON.parse(ev.newValue);
        Object.values(parsed).forEach((r) => onRemoteUpdate?.(r));
      } catch {}
    }
  };
  window.addEventListener("storage", onStorage);

  function cleanupPeer() {
    connections.forEach((c) => c.close());
    connections.clear();
    hostConn = null;
    if (peer) {
      peer.destroy();
      peer = null;
    }
  }

  function startHost(code, getLatestRoom) {
    cleanupPeer();
    if (!window.Peer) {
      onStatusChange?.("Mode local uniquement");
      return;
    }
    const peerId = `naa-room-${code.toUpperCase()}`;
    peer = new window.Peer(peerId);

    peer.on("open", () => {
      onStatusChange?.(`En ligne • Code ${code.toUpperCase()}`);
    });

    peer.on("connection", (conn) => {
      connections.set(conn.peer, conn);
      conn.on("open", () => {
        const current = getLatestRoom();
        if (current) conn.send({ type: "ROOM_SYNC", room: current });
      });
      conn.on("data", (msg) => {
        if (msg?.type === "PLAYER_JOIN" && msg.player) {
          onClientJoin?.(msg.player);
        } else if (msg?.type === "CLIENT_ACTION") {
          onClientAction?.(msg.action, msg.actor);
        }
      });
      conn.on("close", () => connections.delete(conn.peer));
    });

    peer.on("error", () => {
      onStatusChange?.("Relais local actif");
    });
  }

  function joinHost(code, player, onConnectedFallback) {
    cleanupPeer();
    if (!window.Peer) {
      onConnectedFallback?.();
      return;
    }
    onStatusChange?.(`Connexion à ${code.toUpperCase()}...`);
    peer = new window.Peer();

    peer.on("open", () => {
      const targetId = `naa-room-${code.toUpperCase()}`;
      const conn = peer.connect(targetId, { reliable: true });
      hostConn = conn;

      const fallbackTimer = setTimeout(() => {
        onStatusChange?.("Mode local / hors-ligne");
        onConnectedFallback?.();
      }, 3500);

      conn.on("open", () => {
        clearTimeout(fallbackTimer);
        onStatusChange?.(`Connecté à la salle ${code.toUpperCase()}`);
        conn.send({ type: "PLAYER_JOIN", player });
      });

      conn.on("data", (msg) => {
        if (msg?.type === "ROOM_SYNC" && msg.room) {
          writeRoomSnapshot(msg.room);
          onRemoteUpdate?.(msg.room);
        }
      });

      conn.on("error", () => {
        clearTimeout(fallbackTimer);
        onConnectedFallback?.();
      });
    });

    peer.on("error", () => {
      onConnectedFallback?.();
    });
  }

  function sendActionToHost(action, actor) {
    if (hostConn && hostConn.open) {
      hostConn.send({ type: "CLIENT_ACTION", action, actor });
      return true;
    }
    return false;
  }

  return {
    startHost,
    joinHost,
    sendActionToHost,
    broadcast(room) {
      writeRoomSnapshot(room);
      channel?.postMessage({ type: "ROOM_SYNC", room });
      connections.forEach((conn) => {
        if (conn.open) {
          conn.send({ type: "ROOM_SYNC", room });
        }
      });
    },
    close() {
      cleanupPeer();
      channel?.close();
      window.removeEventListener("storage", onStorage);
    }
  };
}
