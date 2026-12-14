import { Game, applyModifiersToState } from "./gameEngine";

export class QuiEstCeGame extends Game {
  constructor() {
    super("qui-est-ce", "Qui est-ce ?", "Élimine les suspects selon leurs attributs et devine le secret adverse.");
  }

  init(pool, players, modifierIds = []) {
    const grid = [...pool].sort(() => Math.random() - 0.5).slice(0, 12);
    const secretMap = {};
    const eliminatedMap = {};
    const scores = {};

    players.forEach((p, idx) => {
      secretMap[p.id] = grid[(idx + 1) % grid.length]?.id || grid[0].id;
      eliminatedMap[p.id] = [];
      scores[p.id] = 0;
    });

    return applyModifiersToState(
      {
        gameId: this.id,
        grid,
        secretMap,
        eliminatedMap,
        scores,
        currentTurnPlayerId: players[0]?.id,
        lastQuestion: null,
        missedCharacters: [],
        finished: false,
        winnerId: null,
        log: ["Partie lancée ! Pose une question d'attribut ou tente de deviner le personnage secret."]
      },
      modifierIds
    );
  }

  onAction(state, action, actor) {
    if (state.finished) return state;
    const actorId = actor?.id || state.currentTurnPlayerId;
    const next = {
      ...state,
      eliminatedMap: { ...state.eliminatedMap },
      scores: { ...state.scores },
      missedCharacters: [...(state.missedCharacters || [])],
      log: [...(state.log || [])]
    };

    if (action.type === "ASK_ATTRIBUTE") {
      const { attribute, value } = action;
      const opponent = Object.keys(state.secretMap).find((id) => id !== actorId) || actorId;
      const targetChar = state.grid.find((c) => c.id === state.secretMap[opponent]);
      const actualVal = String(targetChar?.[attribute] ?? "");
      const matches = actualVal.toLowerCase() === String(value).toLowerCase();
      next.lastQuestion = {
        by: actor?.name || "Joueur",
        attribute,
        value,
        answer: matches ? "OUI" : "NON"
      };
      next.log.unshift(`${next.lastQuestion.by} demande [${attribute} = ${value}] → ${next.lastQuestion.answer}`);
      return next;
    }

    if (action.type === "TOGGLE_ELIMINATE") {
      const list = new Set(next.eliminatedMap[actorId] || []);
      if (list.has(action.characterId)) list.delete(action.characterId);
      else list.add(action.characterId);
      next.eliminatedMap[actorId] = Array.from(list);
      return next;
    }

    if (action.type === "GUESS_SECRET") {
      const opponent = Object.keys(state.secretMap).find((id) => id !== actorId) || actorId;
      const targetChar = state.grid.find((c) => c.id === state.secretMap[opponent]);
      const guessedChar = state.grid.find((c) => c.id === action.characterId);
      const isCorrect = state.rules?.invertedTarget
        ? action.characterId !== state.secretMap[opponent]
        : action.characterId === state.secretMap[opponent];

      if (isCorrect) {
        next.scores[actorId] = (next.scores[actorId] || 0) + 100;
        next.finished = true;
        next.winnerId = actorId;
        next.log.unshift(`Victoire de ${actor?.name || "Joueur"} qui a trouvé ${guessedChar?.name} !`);
      } else {
        next.scores[actorId] = Math.max(0, (next.scores[actorId] || 0) - 25);
        if (targetChar && !next.missedCharacters.some((m) => m.id === targetChar.id)) {
          next.missedCharacters.push(targetChar);
        }
        next.log.unshift(`Raté pour ${actor?.name || "Joueur"} sur ${guessedChar?.name}.`);
        if (state.rules?.suddenDeath) {
          next.finished = true;
          next.log.unshift("Mort subite activée : fin de partie immédiate !");
        }
      }
      return next;
    }

    return state;
  }

  isOver(state) {
    return Boolean(state?.finished);
  }
}
