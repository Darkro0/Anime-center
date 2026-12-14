export const MODIFIERS_REGISTRY = [
  {
    id: "flou",
    nom: "Flou",
    description: "L'image démarre floue et s'éclaircit progressivement au fil des secondes.",
    jeuxCompatibles: ["qui-est-ce", "code-name", "quiz"],
    appliquer(state) {
      return {
        ...state,
        visual: { ...state.visual, blurStartPx: 18, blurDecayPerSec: 2.2 }
      };
    }
  },
  {
    id: "transformation",
    nom: "Miroir / Rotation / Négatif",
    description: "Applique des transformations visuelles (effet miroir, rotation ou négatif) sur les portraits.",
    jeuxCompatibles: ["qui-est-ce", "code-name", "quiz"],
    appliquer(state) {
      return {
        ...state,
        visual: { ...state.visual, transformMode: "mirage" }
      };
    }
  },
  {
    id: "mort-subite",
    nom: "Mort subite",
    description: "La moindre erreur élimine immédiatement le joueur ou met fin à la partie.",
    jeuxCompatibles: ["qui-est-ce", "code-name", "quiz"],
    appliquer(state) {
      return {
        ...state,
        rules: { ...state.rules, suddenDeath: true, maxMistakes: 1 }
      };
    }
  },
  {
    id: "chrono-fou",
    nom: "Chrono fou",
    description: "Le chronomètre raccourcit à chaque bonne réponse pour accélérer le rythme.",
    jeuxCompatibles: ["quiz", "code-name"],
    appliquer(state) {
      return {
        ...state,
        rules: { ...state.rules, crazyTimer: true, timerStepDelta: -3 }
      };
    }
  },
  {
    id: "pas-de-nom",
    nom: "Pas de nom",
    description: "Masque les noms des personnages : seuls les visuels et attributs guident les joueurs.",
    jeuxCompatibles: ["qui-est-ce", "code-name", "quiz"],
    appliquer(state) {
      return {
        ...state,
        visual: { ...state.visual, hideNames: true }
      };
    }
  },
  {
    id: "inversion",
    nom: "Inversion",
    description: "Règle inversée : il faut cibler le personnage FAUX ou éviter la mauvaise cible.",
    jeuxCompatibles: ["quiz", "qui-est-ce"],
    appliquer(state) {
      return {
        ...state,
        rules: { ...state.rules, invertedTarget: true }
      };
    }
  }
];

export function pickRandomModifier(gameId, currentIds = []) {
  const compatible = MODIFIERS_REGISTRY.filter(
    (m) => m.jeuxCompatibles.includes(gameId) && !currentIds.includes(m.id)
  );
  const pool = compatible.length ? compatible : MODIFIERS_REGISTRY;
  return pool[Math.floor(Math.random() * pool.length)].id;
}

export function pickChaosModifiers(gameId) {
  const compatible = MODIFIERS_REGISTRY.filter((m) => m.jeuxCompatibles.includes(gameId));
  const shuffled = [...compatible].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(3, shuffled.length)).map((m) => m.id);
}
