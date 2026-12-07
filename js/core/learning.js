// Metas educativas que guían la selección de juegos. Son preferencias del adulto,
// no una calificación ni un diagnóstico del aprendizaje de la niña o el niño.
export const LEARNING_GOALS = [
  { id: 'creativity', label: 'Crear y dibujar', icon: '🎨', skills: ['creativity'] },
  { id: 'colors-shapes', label: 'Colores y formas', icon: '🟣', skills: ['colors', 'shapes'] },
  { id: 'counting', label: 'Números y conteo', icon: '🔢', skills: ['counting'] },
  { id: 'attention', label: 'Atención y coordinación', icon: '🧩', skills: ['attention', 'fine_motor'] },
];

export function selectedLearningGoals(ids = []) {
  const selected = new Set(Array.isArray(ids) ? ids : []);
  return LEARNING_GOALS.filter((goal) => selected.has(goal.id));
}

/** Prioriza juegos por coincidencia con las metas y luego por edad recomendada. */
export function prioritizeGames(games, goalIds = [], age = null) {
  const targetSkills = new Set(selectedLearningGoals(goalIds).flatMap((goal) => goal.skills));
  const ageDistance = (game) => {
    if (age == null) return 0;
    if (age < game.minAge) return game.minAge - age;
    if (age > game.maxAge) return age - game.maxAge;
    return 0;
  };
  return games
    .map((game, order) => ({
      game,
      order,
      matches: (game.skills || []).filter((skill) => targetSkills.has(skill)).length,
      ageDistance: ageDistance(game),
    }))
    .sort((a, b) => b.matches - a.matches || a.ageDistance - b.ageDistance || a.order - b.order)
    .map(({ game }) => game);
}
