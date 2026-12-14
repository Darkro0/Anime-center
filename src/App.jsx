import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Sparkles,
  Users,
  Play,
  Settings,
  User,
  Shuffle,
  Flame,
  Trophy,
  RotateCcw,
  CheckCircle2,
  X,
  ShieldAlert
} from "lucide-react";
import { fetchAniListPool, filterCharacterPool, DEFAULT_CHARACTERS } from "./services/anilist/anilistService";
import { MODIFIERS_REGISTRY, pickRandomModifier, pickChaosModifiers } from "./modifiers/modifiersRegistry";
import { computeVisualStyle } from "./games/gameEngine";
import { GAMES_MAP } from "./games/gamesMap";
import {
  generateRoomCode,
  loadProfile,
  saveProfile,
  recordGameCompletion,
  readRoomSnapshot,
  createRoomBus
} from "./state/roomSync";

export default function App() {
  const [profile, setProfile] = useState(loadProfile);
  const [screen, setScreen] = useState("MENU"); // MENU | LOBBY | GAME | RESULTS
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [room, setRoom] = useState(null);
  const [netStatus, setNetStatus] = useState("Prêt");

  const [rawPool, setRawPool] = useState(DEFAULT_CHARACTERS);
  const [animeCount, setAnimeCount] = useState(15);
  const [poolSource, setPoolSource] = useState("default");
  const [loadingAniList, setLoadingAniList] = useState(false);
  const [poolError, setPoolError] = useState("");
  const [filters, setFilters] = useState({
    statuses: [],
    yearMin: 1995,
    formats: [],
    role: "ALL",
    minPopularity: 0
  });

  const [showModifiersModal, setShowModifiersModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  const [gameState, setGameState] = useState(null);
  const [clueWord, setClueWord] = useState("");
  const [clueCount, setClueCount] = useState(2);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [timeLeft, setTimeLeft] = useState(15);

  const playerIdRef = useRef("player_" + Math.random().toString(36).slice(2, 8));
  const busRef = useRef(null);
  const roomRef = useRef(null);
  const gameStateRef = useRef(null);
  roomRef.current = room;
  gameStateRef.current = gameState;

  const activePool = useMemo(() => filterCharacterPool(rawPool, filters), [rawPool, filters]);

  function applyGameActionInternal(action, actorOverride = null) {
    const currentRoom = roomRef.current;
    const currentGameState = gameStateRef.current;
    if (!currentRoom || !currentGameState) return;

    const engine = GAMES_MAP[currentGameState.gameId] || GAMES_MAP["qui-est-ce"];
    const actor =
      actorOverride ||
      currentRoom.players.find((p) => p.id === playerIdRef.current) ||
      currentRoom.players[0] || { id: playerIdRef.current, name: profile.playerName };

    const nextState = engine.onAction(currentGameState, action, actor);
    setGameState(nextState);

    if (engine.isOver(nextState)) {
      const myScore = nextState.scores?.[playerIdRef.current] ?? nextState.scores?.[actor.id] ?? 0;
      const topScore = Math.max(0, ...Object.values(nextState.scores || { [actor.id]: 0 }));
      const updatedProfile = recordGameCompletion(profile, {
        won: myScore > 0 && myScore >= topScore,
        score: myScore,
        bestStreak: nextState.bestStreak || 0
      });
      setProfile(updatedProfile);
      const nextRoom = { ...currentRoom, phase: "RESULTS", gameState: nextState, updatedAt: Date.now() };
      setRoom(nextRoom);
      busRef.current?.broadcast(nextRoom);
      setScreen("RESULTS");
    } else {
      const nextRoom = { ...currentRoom, phase: "PLAYING", gameState: nextState, updatedAt: Date.now() };
      setRoom(nextRoom);
      busRef.current?.broadcast(nextRoom);
    }
  }

  useEffect(() => {
    const bus = createRoomBus({
      onStatusChange: (txt) => setNetStatus(txt),
      onRemoteUpdate: (remoteRoom) => {
        if (remoteRoom.gameState) {
          setGameState(remoteRoom.gameState);
        }
        if (remoteRoom.phase === "PLAYING" && remoteRoom.gameState) {
          setScreen("GAME");
        } else if (remoteRoom.phase === "RESULTS" && remoteRoom.gameState) {
          setScreen("RESULTS");
        } else if (remoteRoom.phase === "LOBBY") {
          setScreen("LOBBY");
        }
        setRoom(remoteRoom);
      },
      onClientJoin: (incomingPlayer) => {
        const current = roomRef.current;
        if (!current) return;
        const exists = current.players.some((p) => p.id === incomingPlayer.id);
        const nextPlayers = exists
          ? current.players.map((p) => (p.id === incomingPlayer.id ? incomingPlayer : p))
          : [...current.players, incomingPlayer];
        syncRoom({ ...current, players: nextPlayers });
      },
      onClientAction: (action, actor) => {
        applyGameActionInternal(action, actor);
      }
    });
    busRef.current = bus;
    return () => bus.close();
  }, []);

  function syncRoom(nextRoom) {
    const stamped = { ...nextRoom, updatedAt: Date.now() };
    setRoom(stamped);
    busRef.current?.broadcast(stamped);
  }

  useEffect(() => {
    if (screen !== "GAME" || !gameState || gameState.finished) return;
    setElapsedSec(0);
    setTimeLeft(gameState.timeLimitSec || 15);

    const interval = setInterval(() => {
      setElapsedSec((e) => e + 1);
      if (gameState.gameId === "quiz") {
        setTimeLeft((t) => {
          if (t <= 1) {
            handleGameAction({ type: "TIME_UP" });
            return gameState.timeLimitSec || 15;
          }
          return t - 1;
        });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [screen, gameState?.round, gameState?.finished]);

  async function handleImportAniList(forceRefresh = false) {
    setPoolError("");
    setLoadingAniList(true);
    try {
      const res = await fetchAniListPool(profile.anilistUsername, { forceRefresh });
      setRawPool(res.characters);
      setAnimeCount(res.animeCount);
      setPoolSource(res.source);
      saveProfile({ ...profile });
    } catch (err) {
      setPoolError(err.message || "Erreur lors de l'import AniList.");
    } finally {
      setLoadingAniList(false);
    }
  }

  function handleUseDefaultPool() {
    setPoolError("");
    setRawPool(DEFAULT_CHARACTERS);
    setAnimeCount(15);
    setPoolSource("default");
  }

  function handleCreateRoom() {
    const code = generateRoomCode();
    const me = {
      id: playerIdRef.current,
      name: profile.playerName || "Joueur 1",
      ready: true,
      isHost: true
    };
    const newRoom = {
      code,
      phase: "LOBBY",
      mode: "ONLINE",
      gameId: "qui-est-ce",
      modifiers: [],
      settings: { rounds: 8, allowHints: true },
      players: [me],
      gameState: null,
      updatedAt: Date.now()
    };
    syncRoom(newRoom);
    busRef.current?.startHost(code, () => roomRef.current);
    setScreen("LOBBY");
  }

  function handleJoinRoom() {
    const code = joinCodeInput.trim().toUpperCase();
    if (!code) return;
    const me = {
      id: playerIdRef.current,
      name: profile.playerName || "Invité",
      ready: true,
      isHost: false
    };
    const localFallback = readRoomSnapshot(code) || {
      code,
      phase: "LOBBY",
      mode: "ONLINE",
      gameId: "qui-est-ce",
      modifiers: [],
      settings: { rounds: 8, allowHints: true },
      players: [me],
      gameState: null,
      updatedAt: Date.now()
    };
    setRoom(localFallback);
    setScreen("LOBBY");
    busRef.current?.joinHost(code, me, () => {
      const hasMe = localFallback.players.some((p) => p.id === me.id);
      const updated = {
        ...localFallback,
        players: hasMe ? localFallback.players : [...localFallback.players, me]
      };
      syncRoom(updated);
    });
  }

  function toggleReady() {
    if (!room) return;
    const updated = {
      ...room,
      players: room.players.map((p) =>
        p.id === playerIdRef.current ? { ...p, ready: !p.ready } : p
      )
    };
    syncRoom(updated);
  }

  function addLocalBotPlayer() {
    if (!room) return;
    const bot = {
      id: "local_" + Math.random().toString(36).slice(2, 6),
      name: `Joueur ${room.players.length + 1}`,
      ready: true,
      isHost: false
    };
    syncRoom({ ...room, players: [...room.players, bot] });
  }

  function handleStartMatch() {
    if (!room) return;
    const engine = GAMES_MAP[room.gameId] || GAMES_MAP["qui-est-ce"];
    const roster =
      room.mode === "SOLO"
        ? [room.players[0] || { id: playerIdRef.current, name: profile.playerName || "Solo" }]
        : room.players.length > 0
        ? room.players
        : [{ id: playerIdRef.current, name: profile.playerName || "Joueur" }];

    const initial = engine.init(activePool, roster, room.modifiers || []);
    setGameState(initial);
    syncRoom({ ...room, phase: "PLAYING", gameState: initial });
    setScreen("GAME");
  }

  function handleGameAction(action) {
    const actor =
      roomRef.current?.players?.find((p) => p.id === playerIdRef.current) ||
      { id: playerIdRef.current, name: profile.playerName };
    const sentToHost = busRef.current?.sendActionToHost(action, actor);
    if (!sentToHost) {
      applyGameActionInternal(action, actor);
    }
  }

  function toggleModifier(modId) {
    if (!room) return;
    const current = room.modifiers || [];
    const nextMods = current.includes(modId)
      ? current.filter((id) => id !== modId)
      : [...current, modId];
    syncRoom({ ...room, modifiers: nextMods });
  }

  const rootMotionClass = profile.reducedMotion ? "reduced-motion" : "";

  return (
    <div className={`min-h-screen bg-[#07070e] text-slate-100 ${rootMotionClass}`}>
      <header className="sticky top-0 z-30 border-b border-fuchsia-500/20 bg-[#07070e]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <button
            onClick={() => setScreen("MENU")}
            className="flex items-center gap-2 text-left font-black tracking-wider text-fuchsia-400"
          >
            <Sparkles className="h-5 w-5 text-cyan-400" />
            <span className="neon-title text-base sm:text-lg">NEON ANIME ARENA</span>
          </button>

          <div className="flex items-center gap-2">
            {room && (
              <button
                onClick={() => setScreen("LOBBY")}
                className="rounded-lg border border-cyan-400/40 bg-cyan-500/10 px-2.5 py-1 text-xs font-bold text-cyan-300"
              >
                SALLE #{room.code}
              </button>
            )}
            <button
              onClick={() => setShowProfileModal(true)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 text-xs hover:border-fuchsia-400"
            >
              <User className="h-3.5 w-3.5 text-fuchsia-400" />
              <span className="max-w-[90px] truncate">{profile.playerName}</span>
            </button>
            <button
              onClick={() => setShowSettingsModal(true)}
              aria-label="Paramètres"
              className="rounded-lg border border-slate-700 bg-slate-900/80 p-1.5 hover:border-cyan-400"
            >
              <Settings className="h-4 w-4 text-cyan-300" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {screen === "MENU" && (
          <div className="space-y-6">
            <section className="manga-panel rounded-2xl p-6 text-center sm:p-8">
              <p className="mb-2 inline-block rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-cyan-300">
                Multijoueur & Solo • AniList GraphQL
              </p>
              <h1 className="neon-title text-3xl font-black tracking-tight text-white sm:text-5xl">
                ARÈNE DES PERSONNAGES
              </h1>
              <p className="mx-auto mt-2 max-w-xl text-sm text-slate-300">
                Crée d&apos;abord une salle à 4 lettres, puis choisis ton mode, ton jeu et tes modificateurs de gameplay.
              </p>

              <div className="mx-auto mt-6 grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="text-left">
                  <label className="mb-1 block text-xs font-semibold text-slate-300">Pseudo joueur</label>
                  <input
                    type="text"
                    value={profile.playerName}
                    onChange={(e) => {
                      const next = { ...profile, playerName: e.target.value };
                      setProfile(next);
                      saveProfile(next);
                    }}
                    placeholder="Ton pseudo"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 text-sm focus:border-fuchsia-400 focus:outline-none"
                  />
                </div>

                <div className="text-left">
                  <label className="mb-1 block text-xs font-semibold text-slate-300">Pseudo AniList (optionnel)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={profile.anilistUsername}
                      onChange={(e) => {
                        const next = { ...profile, anilistUsername: e.target.value };
                        setProfile(next);
                        saveProfile(next);
                      }}
                      placeholder="ex: Josh"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 text-sm focus:border-cyan-400 focus:outline-none"
                    />
                    <button
                      onClick={() => handleImportAniList(false)}
                      disabled={loadingAniList}
                      className="shrink-0 rounded-xl bg-gradient-to-r from-fuchsia-600 to-cyan-500 px-4 py-2.5 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
                    >
                      {loadingAniList ? "..." : "Importer"}
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-xs">
                <button
                  onClick={handleUseDefaultPool}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-slate-300 hover:border-cyan-400"
                >
                  Sans AniList (Pool populaire)
                </button>
                <span className="rounded-lg border border-fuchsia-500/30 bg-fuchsia-500/10 px-3 py-1.5 text-fuchsia-200">
                  Pool actif : <strong>{animeCount}</strong> anime • <strong>{activePool.length}</strong> personnages ({poolSource})
                </span>
              </div>

              {poolError && (
                <div className="mx-auto mt-3 flex max-w-xl items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-2 text-xs text-rose-200">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
                  <span>{poolError}</span>
                </div>
              )}

              <div className="mx-auto mt-6 flex max-w-xl flex-col items-stretch gap-3 sm:flex-row">
                <button
                  onClick={handleCreateRoom}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-fuchsia-600 px-5 py-3 text-sm font-black uppercase tracking-wide text-white shadow-lg shadow-fuchsia-600/30 hover:bg-fuchsia-500"
                >
                  <Play className="h-4 w-4" />
                  Créer une salle
                </button>

                <div className="flex flex-1 gap-2">
                  <input
                    type="text"
                    maxLength={4}
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="CODE 4L"
                    className="w-28 rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-center font-mono text-sm font-bold uppercase tracking-widest focus:border-cyan-400 focus:outline-none"
                  />
                  <button
                    onClick={handleJoinRoom}
                    className="flex-1 rounded-xl border border-cyan-400/50 bg-cyan-500/15 px-4 py-3 text-sm font-bold text-cyan-200 hover:bg-cyan-500/25"
                  >
                    Rejoindre
                  </button>
                </div>
              </div>
            </section>

            <section className="manga-panel rounded-2xl p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-300">
                  Filtres du pool de personnages
                </h2>
                <span className="text-xs text-slate-400">Mise en cache locale activée</span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div className="sm:col-span-4">
                  <label className="mb-1.5 block text-xs text-slate-400">
                    Statuts de liste AniList (aucun coché = tous les statuts)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: "COMPLETED", label: "Completed" },
                      { id: "CURRENT", label: "Watching" },
                      { id: "PAUSED", label: "On Hold" },
                      { id: "DROPPED", label: "Dropped" },
                      { id: "PLANNING", label: "Planning" }
                    ].map((st) => {
                      const active = (filters.statuses || []).includes(st.id);
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            const cur = filters.statuses || [];
                            const nextStatuses = cur.includes(st.id)
                              ? cur.filter((x) => x !== st.id)
                              : [...cur, st.id];
                            setFilters({ ...filters, statuses: nextStatuses });
                          }}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                            active
                              ? "border-fuchsia-400 bg-fuchsia-500/20 text-fuchsia-200"
                              : "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-600"
                          }`}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-400">Rôle</label>
                  <select
                    value={filters.role}
                    onChange={(e) => setFilters({ ...filters, role: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
                  >
                    <option value="ALL">Tous (MAIN + SUPPORTING)</option>
                    <option value="MAIN">MAIN uniquement</option>
                    <option value="SUPPORTING">SUPPORTING uniquement</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-400">Année min : {filters.yearMin}</label>
                  <input
                    type="range"
                    min="1970"
                    max="2026"
                    value={filters.yearMin}
                    onChange={(e) => setFilters({ ...filters, yearMin: Number(e.target.value) })}
                    className="w-full accent-fuchsia-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-400">Format</label>
                  <select
                    value={filters.formats[0] || ""}
                    onChange={(e) =>
                      setFilters({ ...filters, formats: e.target.value ? [e.target.value] : [] })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
                  >
                    <option value="">Tous formats</option>
                    <option value="TV">TV</option>
                    <option value="MOVIE">Film (MOVIE)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-400">Popularité / Favoris min</label>
                  <select
                    value={filters.minPopularity}
                    onChange={(e) => setFilters({ ...filters, minPopularity: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
                  >
                    <option value={0}>Aucune limite</option>
                    <option value={50000}>50 000+</option>
                    <option value={80000}>80 000+</option>
                    <option value={90000}>90 000+</option>
                  </select>
                </div>
              </div>
            </section>
          </div>
        )}

        {screen === "LOBBY" && room && (
          <div className="space-y-6">
            <div className="manga-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
              <div>
                <span className="text-xs uppercase tracking-widest text-cyan-400">{netStatus}</span>
                <h2 className="text-2xl font-black tracking-widest text-white">
                  CODE : <span className="text-fuchsia-400">{room.code}</span>
                </h2>
                <p className="text-xs text-slate-400">
                  Partage ce code à 4 lettres pour rejoindre la salle en ligne ou en local.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={toggleReady}
                  className="rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-300"
                >
                  Prêt / Statut
                </button>
                <button
                  onClick={() => setShowModifiersModal(true)}
                  className="flex items-center gap-1.5 rounded-xl border border-fuchsia-400/50 bg-fuchsia-500/20 px-4 py-2 text-xs font-bold text-fuchsia-200 hover:bg-fuchsia-500/30"
                >
                  <Flame className="h-4 w-4 text-fuchsia-400" />
                  Modificateurs ({room.modifiers?.length || 0})
                </button>
                <button
                  onClick={handleStartMatch}
                  className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-fuchsia-600 to-cyan-500 px-5 py-2 text-xs font-black uppercase text-white shadow-lg shadow-cyan-500/25"
                >
                  <Play className="h-4 w-4" />
                  Lancer la partie
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="manga-panel rounded-2xl p-5 lg:col-span-2 space-y-4">
                <div>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-cyan-300">
                    Mode de jeu
                  </h3>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "SOLO", label: "Solo" },
                      { id: "LOCAL", label: "Multi local" },
                      { id: "ONLINE", label: "Salon en ligne" }
                    ].map((m) => (
                      <button
                        key={m.id}
                        onClick={() => syncRoom({ ...room, mode: m.id })}
                        className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                          room.mode === m.id
                            ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                            : "border-slate-800 bg-slate-950/60 text-slate-400"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-fuchsia-300">
                    Choisir le jeu
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {Object.values(GAMES_MAP).map((g) => {
                      const selected = room.gameId === g.id;
                      return (
                        <button
                          key={g.id}
                          onClick={() => syncRoom({ ...room, gameId: g.id })}
                          className={`rounded-xl border p-3.5 text-left transition ${
                            selected
                              ? "border-fuchsia-400 bg-fuchsia-500/15 shadow-md shadow-fuchsia-500/20"
                              : "border-slate-800 bg-slate-950/70 hover:border-slate-600"
                          }`}
                        >
                          <div className="font-black text-white">{g.title}</div>
                          <p className="mt-1 text-xs text-slate-400">{g.subtitle}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {room.modifiers?.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {room.modifiers.map((id) => {
                      const mod = MODIFIERS_REGISTRY.find((m) => m.id === id);
                      return (
                        <span
                          key={id}
                          className="rounded-full border border-fuchsia-400/40 bg-fuchsia-500/15 px-3 py-1 text-xs font-semibold text-fuchsia-200"
                        >
                          ⚡ {mod?.nom || id}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="manga-panel rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-300">
                    <Users className="h-4 w-4" /> Joueurs ({room.players.length})
                  </h3>
                  {room.mode === "LOCAL" && (
                    <button
                      onClick={addLocalBotPlayer}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs hover:border-cyan-400"
                    >
                      + Joueur local
                    </button>
                  )}
                </div>

                <ul className="space-y-2">
                  {room.players.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2.5 text-xs"
                    >
                      <span className="font-bold text-white">{p.name}</span>
                      <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5" /> {p.ready ? "Prêt" : "Attente"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {screen === "GAME" && gameState && (
          <div className="space-y-5">
            <div className="manga-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
              <div>
                <h2 className="text-lg font-black text-white">
                  {GAMES_MAP[gameState.gameId]?.title || "Partie"}
                </h2>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {(gameState.activeModifiers || []).map((mId) => {
                    const m = MODIFIERS_REGISTRY.find((x) => x.id === mId);
                    return (
                      <span
                        key={mId}
                        className="rounded-md bg-fuchsia-500/20 px-2 py-0.5 text-[11px] font-semibold text-fuchsia-200"
                      >
                        {m?.nom}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs font-bold">
                {gameState.gameId === "quiz" && (
                  <span className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-cyan-200">
                    Temps : {timeLeft}s • Série : {gameState.streak}
                  </span>
                )}
                <span className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-slate-200">
                  Score : {Object.values(gameState.scores || {}).reduce((a, b) => a + b, 0)} pts
                </span>
              </div>
            </div>

            {gameState.gameId === "qui-est-ce" && (
              <div className="space-y-4">
                <div className="manga-panel rounded-2xl p-4 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-cyan-300">Question attribut :</span>
                  {[
                    { attr: "gender", val: "Female", label: "Féminin" },
                    { attr: "gender", val: "Male", label: "Masculin" },
                    { attr: "role", val: "MAIN", label: "Rôle MAIN" },
                    { attr: "hair", val: "Blanc", label: "Cheveux blancs" },
                    { attr: "hair", val: "Noir", label: "Cheveux noirs" }
                  ].map((q) => (
                    <button
                      key={q.label}
                      onClick={() =>
                        handleGameAction({ type: "ASK_ATTRIBUTE", attribute: q.attr, value: q.val })
                      }
                      className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 hover:border-cyan-400"
                    >
                      {q.label} ?
                    </button>
                  ))}
                  {gameState.lastQuestion && (
                    <span className="ml-auto rounded-lg bg-fuchsia-500/20 px-3 py-1.5 font-bold text-fuchsia-200">
                      Réponse : {gameState.lastQuestion.answer}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
                  {gameState.grid.map((char, idx) => {
                    const eliminated = (gameState.eliminatedMap?.[playerIdRef.current] || []).includes(
                      char.id
                    );
                    const vis = computeVisualStyle(gameState, elapsedSec, idx);
                    return (
                      <div
                        key={char.id}
                        className={`manga-panel overflow-hidden rounded-xl p-2 transition ${
                          eliminated ? "opacity-35 grayscale" : ""
                        }`}
                      >
                        <img
                          src={char.image}
                          alt={gameState.visual?.hideNames ? "Personnage" : char.name}
                          style={{ filter: vis.filter, transform: vis.transform }}
                          className="h-32 w-full rounded-lg object-cover"
                        />
                        <p className="mt-1.5 truncate text-xs font-bold text-white">
                          {gameState.visual?.hideNames ? "???" : char.name}
                        </p>
                        <p className="truncate text-[11px] text-slate-400">{char.anime}</p>
                        <div className="mt-2 flex gap-1.5">
                          <button
                            onClick={() =>
                              handleGameAction({ type: "TOGGLE_ELIMINATE", characterId: char.id })
                            }
                            className="flex-1 rounded-md border border-slate-700 bg-slate-900 py-1 text-[11px] hover:border-slate-500"
                          >
                            {eliminated ? "Rétablir" : "Éliminer"}
                          </button>
                          <button
                            onClick={() =>
                              handleGameAction({ type: "GUESS_SECRET", characterId: char.id })
                            }
                            className="flex-1 rounded-md bg-fuchsia-600 py-1 text-[11px] font-bold text-white hover:bg-fuchsia-500"
                          >
                            Deviner
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {gameState.gameId === "code-name" && (
              <div className="space-y-4">
                <div className="manga-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-xs">
                  <div className="flex items-center gap-3">
                    <span className="font-black text-white">
                      Équipe active :{" "}
                      <span className={gameState.activeTeam === "RED" ? "text-rose-400" : "text-cyan-400"}>
                        {gameState.activeTeam}
                      </span>
                    </span>
                    {gameState.clue && (
                      <span className="rounded-lg bg-slate-800 px-3 py-1 font-bold text-amber-300">
                        Indice : {gameState.clue.word} ({gameState.guessesLeft} essais)
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={clueWord}
                      onChange={(e) => setClueWord(e.target.value)}
                      placeholder="Mot-indice"
                      className="w-28 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5"
                    />
                    <input
                      type="number"
                      min="1"
                      max="6"
                      value={clueCount}
                      onChange={(e) => setClueCount(Number(e.target.value))}
                      className="w-14 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5"
                    />
                    <button
                      onClick={() => {
                        handleGameAction({ type: "GIVE_CLUE", word: clueWord || "OMBRE", count: clueCount });
                        setClueWord("");
                      }}
                      className="rounded-lg bg-cyan-600 px-3 py-1.5 font-bold text-white"
                    >
                      Indice
                    </button>
                    <button
                      onClick={() => handleGameAction({ type: "TOGGLE_SPYMASTER" })}
                      className="rounded-lg border border-fuchsia-400/50 bg-fuchsia-500/15 px-3 py-1.5 font-bold text-fuchsia-200"
                    >
                      {gameState.spymasterView ? "Masquer Espion" : "Vue Espion"}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                  {gameState.board.map((card, idx) => {
                    const vis = computeVisualStyle(gameState, elapsedSec, idx);
                    const showTeam = card.revealed || gameState.spymasterView;
                    let borderCls = "border-slate-800";
                    if (showTeam && card.team === "RED") borderCls = "border-rose-500 bg-rose-950/40";
                    if (showTeam && card.team === "BLUE") borderCls = "border-cyan-500 bg-cyan-950/40";
                    if (showTeam && card.team === "ASSASSIN") borderCls = "border-amber-400 bg-amber-950/60";

                    return (
                      <button
                        key={card.id}
                        disabled={card.revealed}
                        onClick={() => handleGameAction({ type: "REVEAL_CARD", characterId: card.id })}
                        className={`manga-panel rounded-xl border p-2 text-left transition ${borderCls} ${
                          card.revealed ? "opacity-55" : "hover:scale-[1.02]"
                        }`}
                      >
                        <img
                          src={card.image}
                          alt={card.name}
                          style={{ filter: vis.filter, transform: vis.transform }}
                          className="h-24 w-full rounded-lg object-cover"
                        />
                        <div className="mt-1.5 flex items-center justify-between gap-1">
                          <span className="truncate text-xs font-bold text-white">
                            {gameState.visual?.hideNames ? "???" : card.name}
                          </span>
                          {showTeam && (
                            <span className="text-[10px] font-black uppercase text-slate-200">
                              {card.team === "ASSASSIN" ? "💀" : card.team[0]}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {gameState.gameId === "quiz" && gameState.currentQuestion && (
              <div className="manga-panel rounded-2xl p-6 space-y-5">
                <div className="flex flex-col items-center text-center">
                  <p className="text-xs font-bold uppercase tracking-widest text-cyan-400">
                    Manche {gameState.round + 1} / {gameState.maxRounds}
                  </p>
                  <h3 className="mt-1 text-xl font-black text-white">
                    {gameState.currentQuestion.prompt}
                  </h3>

                  <div className="mt-4 h-48 w-48 overflow-hidden rounded-2xl border-2 border-fuchsia-500/40 bg-slate-950">
                    {(() => {
                      const vis = computeVisualStyle(gameState, elapsedSec, gameState.round);
                      const isSil = gameState.currentQuestion.revealMode === "SILHOUETTE";
                      const isZoom = gameState.currentQuestion.revealMode === "ZOOM";
                      return (
                        <img
                          src={gameState.currentQuestion.target.image}
                          alt="Indice visuel"
                          style={{
                            filter: isSil ? "brightness(0) invert(1)" : vis.filter,
                            transform: isZoom ? "scale(2.1)" : vis.transform
                          }}
                          className="h-full w-full object-cover"
                        />
                      );
                    })()}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {gameState.currentQuestion.options.map((opt) => {
                    const label =
                      gameState.currentQuestion.qType === "ANIME_ORIGIN"
                        ? opt.anime
                        : gameState.currentQuestion.qType === "SEIYUU"
                        ? opt.seiyuu
                        : opt.name;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => handleGameAction({ type: "ANSWER_OPTION", option: opt })}
                        className="rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-3.5 text-sm font-bold text-white transition hover:border-fuchsia-400 hover:bg-fuchsia-500/15"
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                {gameState.lastFeedback && (
                  <p
                    className={`text-center text-xs font-bold ${
                      gameState.lastFeedback.ok ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {gameState.lastFeedback.message}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {screen === "RESULTS" && gameState && (
          <div className="manga-panel rounded-2xl p-6 space-y-6">
            <div className="flex items-center gap-3">
              <Trophy className="h-8 w-8 text-amber-400" />
              <div>
                <h2 className="text-2xl font-black text-white">Résultats de la manche</h2>
                <p className="text-xs text-slate-400">
                  Série max : {gameState.bestStreak || 0} • Modificateurs actifs :{" "}
                  {(gameState.activeModifiers || []).length}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {Object.entries(gameState.scores || {}).map(([pid, pts]) => {
                const p = room?.players?.find((x) => x.id === pid);
                return (
                  <div
                    key={pid}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3"
                  >
                    <span className="font-bold text-white">{p?.name || profile.playerName}</span>
                    <span className="font-mono text-base font-black text-cyan-300">{pts} pts</span>
                  </div>
                );
              })}
            </div>

            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-rose-300">
                Personnages ratés / cibles notables ({gameState.missedCharacters?.length || 0})
              </h3>
              {gameState.missedCharacters?.length ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {gameState.missedCharacters.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-2.5 text-xs"
                    >
                      <img src={c.image} alt={c.name} className="h-24 w-full rounded-lg object-cover" />
                      <p className="mt-1.5 font-bold text-white">{c.name}</p>
                      <p className="text-[11px] text-slate-400">{c.anime}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">Aucun personnage raté sur cette partie.</p>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={handleStartMatch}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-cyan-500 px-5 py-3 text-xs font-black uppercase text-white"
              >
                <RotateCcw className="h-4 w-4" />
                Rejouer
              </button>
              <button
                onClick={() => setScreen("LOBBY")}
                className="rounded-xl border border-slate-700 bg-slate-900 px-5 py-3 text-xs font-bold text-slate-200"
              >
                Retour à la salle
              </button>
            </div>
          </div>
        )}
      </main>

      {showModifiersModal && room && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="manga-panel max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-black text-white">Modificateurs de gameplay</h3>
                <p className="text-xs text-slate-400">
                  Jeu sélectionné : <strong className="text-cyan-300">{room.gameId}</strong>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const rnd = pickRandomModifier(room.gameId, room.modifiers || []);
                    syncRoom({ ...room, modifiers: Array.from(new Set([...(room.modifiers || []), rnd])) });
                  }}
                  className="flex items-center gap-1 rounded-xl border border-cyan-400/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200"
                >
                  <Shuffle className="h-3.5 w-3.5" /> Aléatoire
                </button>
                <button
                  onClick={() => syncRoom({ ...room, modifiers: pickChaosModifiers(room.gameId) })}
                  className="flex items-center gap-1 rounded-xl bg-fuchsia-600 px-3 py-1.5 text-xs font-bold text-white"
                >
                  <Flame className="h-3.5 w-3.5" /> Chaos (3)
                </button>
                <button
                  onClick={() => setShowModifiersModal(false)}
                  aria-label="Fermer"
                  className="rounded-lg border border-slate-700 p-1.5"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {MODIFIERS_REGISTRY.map((mod) => {
                const checked = (room.modifiers || []).includes(mod.id);
                const compat = mod.jeuxCompatibles.includes(room.gameId);
                return (
                  <label
                    key={mod.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                      checked
                        ? "border-fuchsia-400 bg-fuchsia-500/15"
                        : "border-slate-800 bg-slate-950/70 hover:border-slate-700"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleModifier(mod.id)}
                      className="mt-1 h-4 w-4 accent-fuchsia-500"
                    />
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">{mod.nom}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            compat
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-amber-500/20 text-amber-300"
                          }`}
                        >
                          {compat ? "Compatible" : "Partiel"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">{mod.description}</p>
                      <p className="text-[11px] text-slate-500">
                        Jeux : {mod.jeuxCompatibles.join(", ")}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {showProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="manga-panel w-full max-w-md rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-white">Profil & Succès</h3>
              <button onClick={() => setShowProfileModal(false)} className="rounded-lg border border-slate-700 p-1">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                <span className="text-slate-400">Parties jouées</span>
                <p className="mt-1 text-lg font-black text-white">{profile.stats?.gamesPlayed || 0}</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                <span className="text-slate-400">Victoires</span>
                <p className="mt-1 text-lg font-black text-emerald-400">{profile.stats?.wins || 0}</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                <span className="text-slate-400">Points cumulés</span>
                <p className="mt-1 text-lg font-black text-cyan-300">{profile.stats?.totalPoints || 0}</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                <span className="text-slate-400">Meilleure série</span>
                <p className="mt-1 text-lg font-black text-fuchsia-400">{profile.stats?.bestStreak || 0}</p>
              </div>
            </div>
            <div>
              <h4 className="mb-2 text-xs font-bold uppercase text-amber-300">Succès débloqués</h4>
              {profile.achievements?.length ? (
                <div className="flex flex-wrap gap-2">
                  {profile.achievements.map((a) => (
                    <span key={a} className="rounded-full bg-amber-500/20 px-3 py-1 text-xs text-amber-200">
                      🏆 {a}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">Joue une partie pour débloquer ton premier succès.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="manga-panel w-full max-w-md rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-white">Paramètres & Accessibilité</h3>
              <button onClick={() => setShowSettingsModal(false)} className="rounded-lg border border-slate-700 p-1">
                <X className="h-4 w-4" />
              </button>
            </div>
            <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 p-3.5 text-xs">
              <div>
                <p className="font-bold text-white">Mode sans animation</p>
                <p className="text-slate-400">Réduit les animations et transitions néon.</p>
              </div>
              <input
                type="checkbox"
                checked={Boolean(profile.reducedMotion)}
                onChange={(e) => {
                  const next = { ...profile, reducedMotion: e.target.checked };
                  setProfile(next);
                  saveProfile(next);
                }}
                className="h-4 w-4 accent-cyan-400"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
