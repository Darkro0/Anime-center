import { Game, applyModifiersToState } from "./gameEngine";
import { QuiEstCeGame } from "./quiEstCeGame";
import { CodeNameGame } from "./codeNameGame";

const QUESTION_TYPES = ["CHARACTER_NAME", "ANIME_ORIGIN", "SEIYUU", "EXCERPT"];

export class QuizGame extends Game {
  constructor() {
    super("quiz", "Quiz personnage", "Silhouette, zoom, extrait, anime ou seiyuu : enchaîne les séries sous pression !");
  }

  buildQuestion(pool, roundIndex, invertedTarget = false) {
    const target = pool[roundIndex % pool.length];
    const qType = QUESTION_TYPES[roundIndex % QUESTION_TYPES.length];
    const distractors = pool
      .filter((c) => c.id !== target.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    const options = [target, ...distractors].sort(() => Math.random() - 0.5);

    let prompt = "Qui est ce personnage ?";
    let revealMode = "NORMAL";
    if (qType === "ANIME_ORIGIN") {
      prompt = `Dans quel anime apparaît ${target.name} ?`;
    } else if (qType === "SEIYUU") {
      prompt = `Qui est le seiyuu de ${target.name} ?`;
    } else if (qType === "EXCERPT") {
      prompt = `Indice d'extrait : « ${target.description.slice(0, 95)}… » — Qui est-ce ?`;
      revealMode = "ZOOM";
    } else {
      revealMode = roundIndex % 2 === 0 ? "SILHOUETTE" : "ZOOM";
      prompt = revealMode === "SILHOUETTE" ? "Devine la silhouette !" : "Image zoomée : quel est ce personnage ?";
    }

    if (invertedTarget) {
      prompt = `${prompt} (INVERSION : sélectionne une MAUVAISE réponse)`;
    }

    return {
      qType,
      revealMode,
      prompt,
      target,
      options
    };
  }

  init(pool, players, modifierIds = []) {
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const initialState = {
      gameId: this.id,
      pool: shuffled,
      round: 0,
      maxRounds: 8,
      streak: 0,
      bestStreak: 0,
      timeLimitSec: 15,
      scores: Object.fromEntries(players.map((p) => [p.id, 0])),
      mistakes: 0,
      missedCharacters: [],
      lastFeedback: null,
      finished: false
    };
    const withMods = applyModifiersToState(initialState, modifierIds);
    return {
      ...withMods,
      currentQuestion: this.buildQuestion(shuffled, 0, Boolean(withMods.rules?.invertedTarget))
    };
  }

  onAction(state, action, actor) {
    if (state.finished) return state;
    const actorId = actor?.id || Object.keys(state.scores)[0];
    const next = {
      ...state,
      scores: { ...state.scores },
      missedCharacters: [...(state.missedCharacters || [])]
    };

    if (action.type === "ANSWER_OPTION") {
      const q = next.currentQuestion;
      const chosen = action.option;
      const isRightAnswer =
        q.qType === "ANIME_ORIGIN"
          ? chosen.anime === q.target.anime
          : q.qType === "SEIYUU"
          ? chosen.seiyuu === q.target.seiyuu
          : chosen.id === q.target.id;

      const success = next.rules?.invertedTarget ? !isRightAnswer : isRightAnswer;

      if (success) {
        next.streak += 1;
        next.bestStreak = Math.max(next.bestStreak, next.streak);
        const gained = 50 + next.streak * 15;
        next.scores[actorId] = (next.scores[actorId] || 0) + gained;
        next.lastFeedback = { ok: true, message: `Bonne réponse ! +${gained} pts (Série : ${next.streak})` };
        if (next.rules?.crazyTimer) {
          next.timeLimitSec = Math.max(5, next.timeLimitSec + (next.rules.timerStepDelta || -3));
        }
      } else {
        next.streak = 0;
        next.mistakes += 1;
        if (!next.missedCharacters.some((m) => m.id === q.target.id)) {
          next.missedCharacters.push(q.target);
        }
        next.lastFeedback = {
          ok: false,
          message: `Raté ! C'était ${q.target.name} (${q.target.anime} — ${q.target.seiyuu}).`
        };
        if (next.rules?.suddenDeath || next.mistakes >= (next.rules?.maxMistakes || 3)) {
          next.finished = true;
          return next;
        }
      }

      next.round += 1;
      if (next.round >= next.maxRounds) {
        next.finished = true;
      } else {
        next.currentQuestion = this.buildQuestion(next.pool, next.round, Boolean(next.rules?.invertedTarget));
      }
      return next;
    }

    if (action.type === "TIME_UP") {
      next.streak = 0;
      next.mistakes += 1;
      if (next.currentQuestion?.target && !next.missedCharacters.some((m) => m.id === next.currentQuestion.target.id)) {
        next.missedCharacters.push(next.currentQuestion.target);
      }
      next.lastFeedback = { ok: false, message: "Temps écoulé !" };
      next.round += 1;
      if (next.rules?.suddenDeath || next.round >= next.maxRounds) {
        next.finished = true;
      } else {
        next.currentQuestion = this.buildQuestion(next.pool, next.round, Boolean(next.rules?.invertedTarget));
      }
      return next;
    }

    return state;
  }

  isOver(state) {
    return Boolean(state?.finished);
  }
}

export const GAMES_MAP = {
  "qui-est-ce": new QuiEstCeGame(),
  "code-name": new CodeNameGame(),
  quiz: new QuizGame()
};
