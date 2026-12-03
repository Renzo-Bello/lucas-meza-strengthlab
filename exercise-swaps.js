'use strict';
const EXERCISE_CATALOG = new Map(TRAINING_DAYS.flatMap(day => day.exercises).map(ex => [ex.id, ex]));
const alternatives = {
  'remo-unilateral-maquina': ['remo-t'], 'remo-t': ['remo-unilateral-maquina'],
  'jalon-cerrado': ['jalon'], 'jalon': ['jalon-cerrado'],
  'curl-inclinado': ['curl-martillo'], 'curl-martillo': ['curl-inclinado']
};
function allowedExerciseSwaps(id) { return alternatives[id] || []; }
function swappedExercise(original, replacementId) {
  const replacement = EXERCISE_CATALOG.get(replacementId);
  if (!replacement || !allowedExerciseSwaps(original.id).includes(replacementId)) return original;
  return {...original, id: replacement.id, name: replacement.name, image: replacement.image,
    video: replacement.video, body: replacement.body, note: replacement.note};
}
function validateExerciseSwaps(session, plan) {
  if (session.exerciseSwaps === undefined) return;
  const swaps = session.exerciseSwaps;
  if (!swaps || typeof swaps !== 'object' || Array.isArray(swaps)) throw Error('Intercambios inválidos.');
  const ids = plan.exercises.map(ex => ex.id);
  for (const [from, to] of Object.entries(swaps)) {
    if (!ids.includes(from) || !allowedExerciseSwaps(from).includes(to) || !EXERCISE_CATALOG.has(to)) throw Error('Intercambio inválido.');
  }
  if (new Set(ids.map(id => swaps[id] || id)).size !== ids.length) throw Error('Ejercicio repetido.');
}
