'use strict';
const EXERCISE_CATALOG = new Map(TRAINING_DAYS.flatMap(day => day.exercises).map(ex => [ex.id, ex]));

const SWAP_REASONS = Object.freeze({
  ocupada: 'Está ocupada',
  falta: 'No está en mi gimnasio',
  tiempo: 'Tengo poco tiempo',
  molestia: 'Siento una molestia',
  otro: 'Otro motivo',
});
// Con poco tiempo van primero los equipos que no requieren cargar discos.
const SLOW_SETUP = ['Barra', 'Smith', 'Máquina de discos'];

// `muscles` apunta al ejercicio de muscles.js que trabaja los mismos grupos.
const SWAP_EXERCISES = {
  // Pecho
  'cruce-poleas': {name: 'Cruce de poleas', gear: 'Polea', muscles: 'peck', note: 'Codos semiflexionados; junta las manos sin adelantar los hombros.'},
  'press-inclinado-smith': {name: 'Press inclinado en Smith', gear: 'Smith', muscles: 'banca-plana', note: 'Banco a 30–45°. Baja la barra a la parte alta del pecho.'},
  'aperturas-mancuernas': {name: 'Aperturas con mancuernas', gear: 'Mancuernas', muscles: 'peck', note: 'Codos semiflexionados; baja hasta donde el hombro esté cómodo.'},
  'press-inclinado-maquina': {name: 'Press inclinado en máquina', gear: 'Máquina', muscles: 'banca-plana', note: 'Ajusta el asiento para empujar desde la parte alta del pecho.'},
  'press-inclinado-barra': {name: 'Press inclinado con barra', gear: 'Barra', muscles: 'banca-plana', note: 'Banco a 30–45°. Escápulas retraídas.'},
  'banca-smith': {name: 'Press banca en Smith', gear: 'Smith', muscles: 'banca-plana', note: 'Escápulas retraídas y pies firmes en el suelo.'},
  'press-mancuernas-plano': {name: 'Press plano con mancuernas', gear: 'Mancuernas', muscles: 'banca-plana', note: 'Escápulas retraídas. Anota los kg de cada mancuerna.'},
  'press-pecho-maquina': {name: 'Press de pecho en máquina', gear: 'Máquina', muscles: 'banca-plana', note: 'Ajusta el asiento para que los agarres queden a la altura del pecho.'},
  // Fondos
  'fondos-maquina': {name: 'Fondos en máquina', gear: 'Máquina', muscles: 'fondos-martes', note: 'Torso levemente inclinado; baja hasta un rango cómodo.'},
  'press-declinado-smith': {name: 'Press declinado en Smith', gear: 'Smith', muscles: 'fondos-martes', note: 'Baja la barra a la parte baja del pecho.'},
  'banca-agarre-cerrado': {name: 'Press banca con agarre cerrado', gear: 'Barra', muscles: 'fondos-martes', note: 'Manos al ancho de los hombros y codos cerca del torso.'},
  // Hombro
  'press-hombro-maquina': {name: 'Press de hombros en máquina', gear: 'Máquina', muscles: 'militar-unilateral', note: 'Espalda apoyada y sin impulso.'},
  'press-militar-mancuernas': {name: 'Press militar sentado con mancuernas', gear: 'Mancuernas', muscles: 'militar-unilateral', note: 'Espalda apoyada. Anota los kg de cada mancuerna.'},
  'press-landmine': {name: 'Press landmine unilateral', gear: 'Barra', muscles: 'militar-unilateral', note: 'Empuja en diagonal sin rotar el torso.'},
  'pajaros-maquina': {name: 'Pájaros en pec deck inverso', gear: 'Máquina', muscles: 'face-pull', note: 'Pecho apoyado; abre los brazos sin subir los hombros.'},
  'pajaros-mancuernas': {name: 'Pájaros con mancuernas', gear: 'Mancuernas', muscles: 'face-pull', note: 'Pecho apoyado en banco inclinado. Carga ligera y sin impulso.'},
  'pajaros-polea': {name: 'Pájaros en polea', gear: 'Polea', muscles: 'face-pull', note: 'Poleas a la altura del hombro; abre los brazos cruzando los cables.'},
  // Tríceps
  'triceps-maquina': {name: 'Extensión de tríceps en máquina', gear: 'Máquina', muscles: 'triceps-barra-amplia', note: 'Codos fijos en el apoyo.'},
  'triceps-mancuerna': {name: 'Extensión de tríceps sobre la cabeza con mancuerna', gear: 'Mancuernas', muscles: 'triceps-barra-amplia', note: 'Codos apuntando al frente; baja con control.'},
  'triceps-cuerda': {name: 'Extensión de tríceps con cuerda', gear: 'Polea', muscles: 'triceps-barra-amplia', note: 'Codos pegados al torso; separa la cuerda al final.'},
  'frances-mancuernas': {name: 'Press francés con mancuernas', gear: 'Mancuernas', muscles: 'press-frances-z', note: 'Codos fijos. Anota los kg de cada mancuerna.'},
  'triceps-polea-alta': {name: 'Extensión de tríceps sobre la cabeza en polea', gear: 'Polea', muscles: 'press-frances-z', note: 'De espaldas a la polea y codos estables.'},
  // Espalda
  'dominada-asistida': {name: 'Dominadas asistidas en máquina', gear: 'Máquina', muscles: 'dominada-lastrada', body: true, note: 'Reduce la asistencia hasta alcanzar el RPE pautado.'},
  'jalon-neutro': {name: 'Jalón al pecho con agarre neutro', gear: 'Polea', muscles: 'jalon', note: 'Sin impulso; controla el retorno.'},
  'jalon-unilateral': {name: 'Jalón unilateral en polea', gear: 'Polea', muscles: 'jalon', note: 'Lleva el codo a la cadera. Anota los kg por lado.'},
  'pullover-polea': {name: 'Pullover en polea', gear: 'Polea', muscles: 'pullover-polea', note: 'Brazos casi extendidos; lleva la barra a los muslos.'},
  'remo-mancuernas-apoyado': {name: 'Remo con mancuernas con pecho apoyado', gear: 'Mancuernas', muscles: 'remo-t', note: 'Banco inclinado; evita despegar el pecho. Anota los kg de cada mancuerna.'},
  'remo-polea': {name: 'Remo sentado en polea', gear: 'Polea', muscles: 'remo-t', note: 'Torso estable y sin impulso.'},
  'remo-t': {name: 'Remo T o remo con agarre amplio', gear: 'Barra', muscles: 'remo-t', note: 'Bajada controlada.'},
  'remo-unilateral-maquina': {name: 'Remo unilateral en máquina', gear: 'Máquina', muscles: 'remo-t', note: 'Evita despegar el pecho del apoyo.'},
  'jalon': {name: 'Jalón al pecho', gear: 'Polea', muscles: 'jalon', note: 'Controla el retorno.'},
  'jalon-cerrado': {name: 'Jalón al pecho con agarre cerrado', gear: 'Polea', muscles: 'jalon', note: 'Sin impulso; controla el retorno.'},
  // Bíceps
  'curl-polea': {name: 'Curl de bíceps en polea', gear: 'Polea', muscles: 'curl-inclinado', note: 'Codos pegados al torso.'},
  'curl-predicador': {name: 'Curl predicador en máquina', gear: 'Máquina', muscles: 'curl-inclinado', note: 'Brazos apoyados; no extiendas el codo de golpe.'},
  'curl-martillo': {name: 'Curl martillo', gear: 'Mancuernas', muscles: 'curl-martillo', note: 'Agarre neutro y muñecas estables.'},
  'curl-inclinado': {name: 'Curl de bíceps en banco inclinado', gear: 'Mancuernas', muscles: 'curl-inclinado', note: 'Mantén los codos estables.'},
  'curl-martillo-cuerda': {name: 'Curl martillo con cuerda en polea', gear: 'Polea', muscles: 'curl-martillo', note: 'Agarre neutro y codos pegados al torso.'},
  'curl-inverso-z': {name: 'Curl inverso con barra Z', gear: 'Barra', muscles: 'curl-martillo', note: 'Palmas hacia abajo y muñecas rectas. Usa menos carga.'},
  // Pierna
  'sentadilla-smith': {name: 'Sentadilla en Smith', gear: 'Smith', muscles: 'sentadilla-low-bar', note: 'Pies algo adelantados; profundidad consistente.'},
  'sentadilla-hack': {name: 'Sentadilla hack en máquina', gear: 'Máquina de discos', muscles: 'sentadilla-low-bar', note: 'Espalda apoyada; profundidad consistente.'},
  'prensa': {name: 'Prensa de piernas', gear: 'Máquina de discos', muscles: 'sentadilla-low-bar', note: 'Baja sin despegar la pelvis del respaldo.'},
  'rumano-mancuernas': {name: 'Peso muerto rumano con mancuernas', gear: 'Mancuernas', muscles: 'peso-muerto-rumano', note: 'Cadera atrás; espalda neutra. Anota los kg de cada mancuerna.'},
  'rumano-smith': {name: 'Peso muerto rumano en Smith', gear: 'Smith', muscles: 'peso-muerto-rumano', note: 'Cadera atrás; espalda neutra.'},
  'extension-cadera-45': {name: 'Extensión de cadera en banco a 45°', gear: 'Peso corporal', muscles: 'peso-muerto-rumano', body: true, note: 'Mueve la cadera, no la espalda baja.'},
  'curl-femoral-tumbado': {name: 'Curl femoral tumbado', gear: 'Máquina', muscles: 'curl-femoral-sentado', note: 'Pelvis pegada al banco.'},
  'curl-femoral-polea': {name: 'Curl femoral de pie en polea', gear: 'Polea', muscles: 'curl-femoral-sentado', note: 'Una pierna a la vez. Anota los kg por lado.'},
  'curl-femoral-balon': {name: 'Curl femoral con balón', gear: 'Peso corporal', muscles: 'curl-femoral-sentado', body: true, note: 'Cadera arriba durante toda la serie.'},
  'prensa-pies-bajos': {name: 'Prensa con pies bajos', gear: 'Máquina de discos', muscles: 'leg-extension', note: 'Pies en la parte baja de la plataforma, sin levantar los talones.'},
  'sentadilla-goblet': {name: 'Sentadilla goblet con talones elevados', gear: 'Mancuernas', muscles: 'leg-extension', note: 'Torso erguido; controla la bajada.'},
  'extension-polea': {name: 'Extensión de cuádriceps en polea', gear: 'Polea', muscles: 'leg-extension', note: 'Una pierna a la vez. Anota los kg por lado.'},
  'aductor-polea': {name: 'Aductor en polea', gear: 'Polea', muscles: 'aductores', note: 'Una pierna a la vez y torso estable. Anota los kg por lado.'},
  'sentadilla-sumo': {name: 'Sentadilla sumo con mancuerna', gear: 'Mancuernas', muscles: 'sentadilla-low-bar', note: 'Postura amplia; rodillas en línea con los pies.'},
  'zancada-lateral': {name: 'Zancada lateral con mancuerna', gear: 'Mancuernas', muscles: 'sentadilla-low-bar', note: 'Rango cómodo y pie de apoyo firme.'},
};

// Orden de sugerencia: primero la opción más parecida que usa otra estación.
const alternatives = {
  'dominada-cluster': ['dominada-asistida', 'jalon-neutro', 'jalon-unilateral'],
  'dominada-corporal-lastrada': ['dominada-asistida', 'jalon', 'jalon-unilateral'],
  'remo-unilateral-maquina': ['remo-mancuernas-apoyado', 'remo-polea', 'remo-t'],
  'jalon-cerrado': ['jalon-unilateral', 'dominada-asistida', 'jalon'],
  'curl-inclinado': ['curl-polea', 'curl-predicador', 'curl-martillo'],
  'face-pull': ['pajaros-maquina', 'pajaros-mancuernas', 'pajaros-polea'],
  'banca-bilbo': ['banca-smith', 'press-mancuernas-plano', 'press-pecho-maquina'],
  'banca-plana': ['banca-smith', 'press-mancuernas-plano', 'press-pecho-maquina'],
  'fondos-martes': ['fondos-maquina', 'press-declinado-smith', 'banca-agarre-cerrado'],
  'fondos-tempo': ['fondos-maquina', 'press-declinado-smith', 'banca-agarre-cerrado'],
  'peck': ['cruce-poleas', 'press-inclinado-smith', 'aperturas-mancuernas'],
  'triceps-barra-amplia': ['triceps-maquina', 'triceps-mancuerna', 'triceps-cuerda'],
  'sentadilla-low-bar': ['sentadilla-smith', 'sentadilla-hack', 'prensa'],
  'sentadilla-low-bar-tempo': ['sentadilla-smith', 'sentadilla-hack', 'prensa'],
  'peso-muerto-rumano': ['rumano-mancuernas', 'rumano-smith', 'extension-cadera-45'],
  'curl-femoral-sentado': ['curl-femoral-tumbado', 'curl-femoral-polea', 'curl-femoral-balon'],
  'leg-extension': ['prensa-pies-bajos', 'sentadilla-goblet', 'extension-polea'],
  'aductores': ['aductor-polea', 'sentadilla-sumo', 'zancada-lateral'],
  'fondos-jueves': ['fondos-maquina', 'press-declinado-smith', 'banca-agarre-cerrado'],
  'fondos-pausa': ['fondos-maquina', 'press-declinado-smith', 'banca-agarre-cerrado'],
  'press-inclinado-mancuernas': ['press-inclinado-smith', 'press-inclinado-maquina', 'press-inclinado-barra'],
  'militar-unilateral': ['press-hombro-maquina', 'press-militar-mancuernas', 'press-landmine'],
  'press-frances-z': ['frances-mancuernas', 'triceps-polea-alta', 'triceps-maquina'],
  'dominada-lastrada': ['dominada-asistida', 'jalon-neutro', 'jalon-unilateral'],
  'dominada-lastrada-back-off': ['dominada-asistida', 'jalon-neutro', 'jalon-unilateral'],
  'jalon': ['jalon-unilateral', 'pullover-polea', 'jalon-cerrado'],
  'remo-t': ['remo-unilateral-maquina', 'remo-polea', 'remo-mancuernas-apoyado'],
  'curl-martillo': ['curl-martillo-cuerda', 'curl-inverso-z', 'curl-inclinado'],
};

// Dos ejercicios del mismo día pueden cambiar al mismo movimiento (top set y back-off en Smith).
// Cada uno necesita su propio id para que los registros no se mezclen.
const SWAP_VARIANTS = {
  'dominada-cluster': ['cluster', 'clúster', 'Una repetición cada 30 segundos.'],
  'banca-bilbo': ['bilbo', 'Bilbo', 'Elige una carga para 15 a 25 repeticiones.'],
  'fondos-tempo': ['tempo', 'tempo', ''],
  'fondos-pausa': ['pausa', 'pausa', 'Haz una pausa abajo en cada repetición.'],
  'sentadilla-low-bar-tempo': ['tempo', 'tempo', 'Usa 8–12% menos que en la serie pesada.'],
  'dominada-lastrada-back-off': ['back-off', 'back-off', ''],
};
for (const [original, [suffix, label, dose]] of Object.entries(SWAP_VARIANTS)) {
  alternatives[original] = alternatives[original].map(id => {
    const base = SWAP_EXERCISES[id], variant = id + '-' + suffix;
    SWAP_EXERCISES[variant] = {...base, name: base.name + ' · ' + label, note: [dose, base.note].filter(Boolean).join(' ')};
    return variant;
  });
}

function allowedExerciseSwaps(id) { return Object.hasOwn(alternatives, id) ? alternatives[id] : []; }

function swapExercise(id) {
  const extra = Object.hasOwn(SWAP_EXERCISES, id) ? SWAP_EXERCISES[id] : null;
  const planned = EXERCISE_CATALOG.get(id);
  if (!extra && !planned) return null;
  return {image: '', video: '', body: false, note: '', gear: '', ...extra, ...planned, id};
}

function swapReasonLabel(reason) { return Object.hasOwn(SWAP_REASONS, reason) ? SWAP_REASONS[reason] : ''; }

// Tras un cambio, la lista sigue por la opción siguiente: pec deck → poleas → Smith.
function suggestedSwaps(originalId, activeId, reason) {
  const chain = allowedExerciseSwaps(originalId);
  const next = chain.indexOf(activeId) + 1;
  const ordered = [...chain.slice(next), ...chain.slice(0, next)].filter(id => id !== activeId);
  if (reason !== 'tiempo') return ordered;
  const slow = id => Number(SLOW_SETUP.includes(swapExercise(id).gear));
  return ordered.sort((a, b) => slow(a) - slow(b));
}

function swappedExercise(original, replacementId) {
  if (!allowedExerciseSwaps(original.id).includes(replacementId)) return original;
  const {id, name, image, video, body, note} = swapExercise(replacementId);
  return {...original, id, name, image, video, body, note};
}

// Lista de cambios de una sesión para el historial, los reportes y el panel del entrenador.
function sessionSwaps(session, plan) {
  return plan.exercises.flatMap(original => {
    const id = session.exerciseSwaps?.[original.id];
    if (!id || !allowedExerciseSwaps(original.id).includes(id)) return [];
    return [{id, name: swapExercise(id).name, original: original.name, reason: swapReasonLabel(session.swapReasons?.[original.id])}];
  });
}

function validateExerciseSwaps(session, plan) {
  const isRecord = value => value && typeof value === 'object' && !Array.isArray(value);
  const swaps = session.exerciseSwaps ?? {}, reasons = session.swapReasons ?? {};
  if (!isRecord(swaps) || !isRecord(reasons)) throw Error('Cambios de ejercicio inválidos.');
  const ids = plan.exercises.map(ex => ex.id);
  for (const [from, to] of Object.entries(swaps)) {
    if (!ids.includes(from) || !allowedExerciseSwaps(from).includes(to)) throw Error('Cambio de ejercicio inválido.');
  }
  for (const [from, reason] of Object.entries(reasons)) {
    if (!Object.hasOwn(swaps, from) || !swapReasonLabel(reason)) throw Error('Motivo de cambio inválido.');
  }
  if (new Set(ids.map(id => swaps[id] || id)).size !== ids.length) throw Error('Ejercicio repetido.');
}
