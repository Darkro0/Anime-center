import { Game, applyModifiersToState } from "./gameEngine";

export class CodeNameGame extends Game {
  constructor() {
    super("code-name", "Code Name", "Grille 5×5 : fais deviner les agents de ton équipe sans toucher l'assassin.");
  }

  init(pool, players, modifierIds = []) {
    const board = [...pool]
      .sort(() => Math.random() - 0.5)
      .slice(0, 25)
      .map((char, idx) => {
        let team = "NEUTRAL";
        if (idx < 9) team = "RED";
        else if (idx < 17) team = "BLUE";
        else if (idx === 24) team = "ASSASSIN";
        return { ...char, team, revealed: false };
      })
      .sort(() => Math.random() - 0.5);

    const scores = {};
    players.forEach((p) => {
      scores[p.id] = 0;
    });

    return applyModifiersToState(
      {
        gameId: this.id,
        board,
        activeTeam: "RED",
        clue: null,
        guessesLeft: 0,
        spymasterView: false,
        scores,
        missedCharacters: [],
        finished: false,
        winnerTeam: null,
        log: ["Équipe ROUGE commence : l'espion donne un indice (1 mot + nombre)."]
      },
      modifierIds
    );
  }

  onAction(state, action, actor) {
    if (state.finished) return state;
    const actorId = actor?.id || Object.keys(state.scores)[0];
    const next = {
      ...state,
      board: state.board.map((c) => ({ ...c })),
      scores: { ...state.scores },
      missedCharacters: [...(state.missedCharacters || [])],
      log: [...(state.log || [])]
    };

    if (action.type === "TOGGLE_SPYMASTER") {
      next.spymasterView = !next.spymasterView;
      return next;
    }

    if (action.type === "GIVE_CLUE") {
      const count = Math.max(1, Number(action.count) || 1);
      next.clue = { word: (action.word || "AURA").trim().toUpperCase(), count, team: state.activeTeam };
      next.guessesLeft = count + 1;
      next.log.unshift(`Indice ${state.activeTeam} : « ${next.clue.word} » (${count})`);
      return next;
    }

    if (action.type === "REVEAL_CARD") {
      const card = next.board.find((c) => c.id === action.characterId);
      if (!card || card.revealed) return next;
      card.revealed = true;
      next.guessesLeft = Math.max(0, next.guessesLeft - 1);

      if (card.team === "ASSASSIN") {
        next.finished = true;
        next.winnerTeam = state.activeTeam === "RED" ? "BLUE" : "RED";
        next.missedCharacters.push(card);
        next.log.unshift(`ASSASSIN révélé (${card.name}) ! L'équipe ${next.activeTeam} perd immédiatement.`);
        return next;
      }

      if (card.team === state.activeTeam) {
        next.scores[actorId] = (next.scores[actorId] || 0) + 30;
        next.log.unshift(`Agent allié trouvé : ${card.name} (${card.team}).`);
      } else {
        if (card.team !== "NEUTRAL") next.missedCharacters.push(card);
        next.activeTeam = state.activeTeam === "RED" ? "BLUE" : "RED";
        next.guessesLeft = 0;
        next.log.unshift(`${card.name} (${card.team}) : tour passé à l'équipe ${next.activeTeam}.`);
      }

      const redLeft = next.board.filter((c) => c.team === "RED" && !c.revealed).length;
      const blueLeft = next.board.filter((c) => c.team === "BLUE" && !c.revealed).length;
      if (redLeft === 0 || blueLeft === 0) {
        next.finished = true;
        next.winnerTeam = redLeft === 0 ? "RED" : "BLUE";
        next.log.unshift(`Tous les agents ${next.winnerTeam} ont été trouvés !`);
      } else if (next.guessesLeft === 0) {
        next.activeTeam = state.activeTeam === "RED" ? "BLUE" : "RED";
      }

      return next;
    }

    return state;
  }

  isOver(state) {
    return Boolean(state?.finished);
  }
}
