/** Textos editoriais do experimento oficial usados na página, no destaque e no compartilhamento. */
const editorial = {
  "EXP-0001": {
    seoTitle: "Qual IA criou o melhor jogo de corrida? Codex vs. Gemini vs. Claude | VERO LABS",
    seoDescription: "Três inteligências artificiais competiram na criação de um jogo de corrida 3D. Jogue gratuitamente, consulte os códigos-fonte, acesse o prompt original e vote no seu favorito.",
    featuredTitle: "3 IAs. 1 desafio. Quem criou o melhor jogo?",
    featuredDescription: "Codex, Gemini e Claude competiram na criação de um jogo de corrida 3D. Agora é sua vez de testar os resultados e escolher seu favorito.",
    pollDescription: "Teste os três jogos, explore suas funcionalidades e vote naquele que você considera o melhor resultado deste desafio.",
  },
};

export function getExperimentEditorial(code: string) {
  return code === "EXP-0001" ? editorial[code] : undefined;
}
