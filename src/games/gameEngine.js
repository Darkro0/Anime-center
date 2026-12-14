import { MODIFIERS_REGISTRY } from "../modifiers/modifiersRegistry";
import { QuiEstCeGame } from "./quiEstCeGame";
import { CodeNameGame } from "./codeNameGame";
import { QuizGame } from "./quizGame";

export class Game {
  constructor(id, title, subtitle) {
    this.id = id;
    this.title = title;
    this.subtitle = subtitle;
  }
  init(_pool, _players, _modifierIds) {
    throw new Error("init() doit être implémenté");
  }
  onAction(_state, _action, _actor) {
    throw new Error("onAction() doit être implémenté");
  }
  getState(state) {
    return state;
  }
  isOver(state) {
    return Boolean(state?.finished);
  }
}

export function applyModifiersToState(baseState, modifierIds = []) {
  let state = {
    ...baseState,
    activeModifiers: modifierIds,
    visual: {
      blurStartPx: 0,
      blurDecayPerSec: 0,
      transformMode: "none",
      hideNames: false,
      ...(baseState.visual || {})
    },
    rules: {
      suddenDeath: false,
      maxMistakes: 3,
      crazyTimer: false,
      timerStepDelta: 0,
      invertedTarget: false,
      ...(baseState.rules || {})
    }
  };

  for (const modId of modifierIds) {
    const mod = MODIFIERS_REGISTRY.find((m) => m.id === modId);
    if (mod && typeof mod.appliquer === "function") {
      state = mod.appliquer(state);
    }
  }
  return state;
}

export function computeVisualStyle(state, elapsedSec = 0, cardIndex = 0) {
  const v = state?.visual || {};
  const blurPx = v.blurStartPx
    ? Math.max(0, v.blurStartPx - elapsedSec * (v.blurDecayPerSec || 2))
    : 0;

  let filter = blurPx > 0 ? `blur(${blurPx.toFixed(1)}px)` : "none";
  let transform = "none";

  if (v.transformMode === "mirage") {
    const mode = cardIndex % 3;
    if (mode === 0) transform = "scaleX(-1)";
    else if (mode === 1) transform = "rotate(180deg)";
    else filter = `${filter === "none" ? "" : `${filter} `}invert(1)`.trim();
  }

  return { filter, transform, blurPx };
}

export const GAMES_MAP = {
  "qui-est-ce": new QuiEstCeGame(),
  "code-name": new CodeNameGame(),
  quiz: new QuizGame()
};
