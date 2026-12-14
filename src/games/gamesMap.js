import { QuiEstCeGame } from "./quiEstCeGame";
import { CodeNameGame } from "./codeNameGame";
import { QuizGame } from "./quizGame";

export const GAMES_MAP = {
  "qui-est-ce": new QuiEstCeGame(),
  "code-name": new CodeNameGame(),
  quiz: new QuizGame()
};
