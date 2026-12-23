'use strict';

const Plan = (() => {
  const REVISION = 1;
  const RPE = ProgramConfig.RPE_VALUES;
  const BLOCK_TYPES = ProgramConfig.BLOCK_TYPES;

  const key = (day, id) => day + ':' + id;
  const slots = () => ROUTINE.flatMap((day, index) => day.exercises.map((ex, i) => ({
    id: key(index, ex.id),
    ex,
    base: TRAINING_DAYS[index].exercises[i],
  })));
  const repsText = ex => ex.blocks.map(block => block.reps).join(' / ');

  const safeVideo = ProgramConfig.video;
  const belongsToProgram = input => (input?.programId || '') === PUBLISHED_PROGRAM_ID;

  function validDose(item) {
    return item && Number.isInteger(item.sets) && item.sets >= 1 && item.sets <= 8 &&
      typeof item.reps === 'string' && item.reps.length <= 60 &&
      Array.isArray(item.rpe) && item.rpe.length === item.sets && item.rpe.every(rpe => RPE.includes(rpe));
  }

  function validate(input) {
    if (!belongsToProgram(input)) throw Error('La pauta corresponde a una publicación anterior.');
    const available = new Set(slots().map(slot => slot.id));
    if (!input || input.version !== 1 || input.revision !== REVISION || !PROFILE.acceptsAthlete(input.athlete) ||
        !Array.isArray(input.exercises) || input.exercises.length !== available.size) {
      throw Error(`Pauta inválida para ${PROFILE.name}.`);
    }

    const exercises = input.exercises.map(raw => {
      const item = ProgramConfig.upgradeEffortRecord(raw);
      if (!available.delete(item?.id) || !validDose(item) ||
          typeof item.video !== 'string' || (item.video && !safeVideo(item.video))) {
        throw Error('Revisa la intensidad y las direcciones de los videos.');
      }
      return { id: item.id, sets: item.sets, reps: item.reps, rpe: [...item.rpe], video: safeVideo(item.video) };
    });
    return { version: 1, revision: REVISION, athlete: PROFILE.id, programId: PUBLISHED_PROGRAM_ID, exercises };
  }

  function current() {
    return {
      version: 1, revision: REVISION, athlete: PROFILE.id, programId: PUBLISHED_PROGRAM_ID,
      exercises: slots().map(({ id, ex }) => ({
        id,
        sets: ex.targetRpe.length,
        reps: repsText(ex),
        rpe: [...ex.targetRpe],
        video: ex.video,
      })),
    };
  }

  function apply(input) {
    const clean = validate(input);
    const byId = new Map(clean.exercises.map(item => [item.id, item]));
    for (const { id, ex, base } of slots()) {
      const item = byId.get(id);
      if (item.sets === ex.targetRpe.length && item.reps === repsText(ex)) {
        ex.targetRpe = item.rpe;
        ex.video = item.video || EXERCISE_MEDIA[ex.id]?.video || '';
        continue;
      }
      const [first, backOff] = base.blocks;
      // A pair of rep ranges edits the first set and back off independently.
      // One range applies to both blocks.
      const ranges = backOff ? item.reps.split(/\s*\/\s*/, 2) : [item.reps];
      const firstReps = ranges[0] || 'Por pautar';
      const hasBackOff = backOff && item.sets > 1;
      ex.blocks = [{ type: first.type, sets: hasBackOff ? 1 : item.sets, reps: firstReps }];
      if (hasBackOff) {
        ex.blocks.push({ type: backOff.type, sets: item.sets - 1, reps: ranges[1] || firstReps });
      }
      ex.targetRpe = item.rpe;
      ex.video = item.video || EXERCISE_MEDIA[ex.id]?.video || '';
    }
    return clean;
  }

  function hasExerciseRecord(sets) {
    return sets?.some(set => set && (set.kg !== '' || set.reps !== '' || (set.rpe ?? '') !== '' || set.done)) ?? false;
  }

  function hasRecord(session) {
    return session.finished ||
      Object.values(session.entries || {}).some(hasExerciseRecord);
  }

  const forDay = day => structuredClone(ROUTINE[day]);
  function routineForRevision() { return ROUTINE; }
  function refreshEmptySessions(state) {
    for (const session of Object.values(state.sessions)) {
      if (session.routineRevision === REVISION && !hasRecord(session)) {
        session.plan = forDay(session.day);
        session.entries = {};
        try { validateExerciseSwaps(session, session.plan); }
        catch { delete session.exerciseSwaps; delete session.swapReasons; }
      }
    }
  }

  const upgrade = validate;

  function encode(plan) {
    const bytes = new TextEncoder().encode(JSON.stringify(validate(plan)));
    return btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''))
      .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  }

  function decode(text) {
    if (text.length > 140000) throw Error('Enlace demasiado largo.');
    const bytes = Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
    const input = ProgramConfig.readSavedJSON(new TextDecoder().decode(bytes));
    return validate(input);
  }

  return { REVISION, RPE, BLOCK_TYPES, key, repsText, safeVideo, belongsToProgram, validate, current, apply, upgrade,
    forDay, routineForRevision, hasExerciseRecord, hasRecord, refreshEmptySessions, encode, decode };
})();
