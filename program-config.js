'use strict';

const ProgramConfig = (() => {
  const PREFIX = 'window.LUCAS_PROGRAM = ';
  const BLOCK_TYPES = ['Principal', 'Pull Basic', 'Técnica', 'Básico', 'Top set', 'Serie Bilbo', 'Back off', 'Accesorio', 'Abdominales'];
  const RESERVE_VALUES = ['', '5+', '5', '4', '3.5', '3', '2.5', '2', '1.5', '1', '0.5', '0', 'F'];
  const ID = /^[-a-z0-9]+$/;

  function video(value) {
    if (!value) return '';
    try {
      const url = new URL(value);
      return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password &&
        value.length <= 2048 ? url.href : '';
    } catch {
      return '';
    }
  }

  function shortText(value, limit) {
    return typeof value === 'string' && value.trim().length > 0 && value.length <= limit;
  }

  function normalizeDays(days) {
    if (!Array.isArray(days) || days.length !== 5) throw Error('La pauta necesita cinco días.');
    return days.map((day, index) => {
      if (!day || !shortText(day.name, 40) || typeof day.subtitle !== 'string' || day.subtitle.length > 140 ||
          !Array.isArray(day.exercises) || day.exercises.length < 1 ||
          day.exercises.length > 20) {
        throw Error('Revisa el nombre y los ejercicios del día ' + (index + 1) + '.');
      }
      const ids = new Set();
      const exercises = day.exercises.map(exercise => {
        const ex = exercise;
        if (!ex || typeof ex.id !== 'string' || !ID.test(ex.id) || ids.has(ex.id) ||
            !shortText(ex.name, 120) || typeof ex.note !== 'string' || ex.note.length > 800 ||
            typeof ex.body !== 'boolean' || typeof ex.image !== 'string' ||
            (ex.image && !/^assets\/[-a-z0-9]+\.(?:jpg|png|webp)$/.test(ex.image)) ||
            typeof ex.video !== 'string' || (ex.video && !video(ex.video)) ||
            (ex.tempo && !/^\d{1,2}-\d{1,2}-\d{1,2}$/.test(ex.tempo)) ||
            !Array.isArray(ex.blocks) || ex.blocks.length < 1 || ex.blocks.length > 8) {
          throw Error('Revisa los datos de ' + (ex?.name || 'un ejercicio') + ' en el día ' + (index + 1) + '.');
        }
        ids.add(ex.id);
        const blocks = ex.blocks.map(block => {
          if (!block || !BLOCK_TYPES.includes(block.type) || !Number.isInteger(block.sets) ||
              block.sets < 1 || block.sets > 8 || !shortText(block.reps, 60)) {
            throw Error('Revisa las series o repeticiones de ' + ex.name + '.');
          }
          return {type: block.type, sets: block.sets, reps: block.reps.trim()};
        });
        const total = blocks.reduce((sum, block) => sum + block.sets, 0);
        if (total > 8 || !Array.isArray(ex.targetRir) || ex.targetRir.length !== total ||
            ex.targetRir.some(value => !RESERVE_VALUES.includes(value))) {
          throw Error('Revisa el RPE de las series de ' + ex.name + '. El editor admite hasta ocho por ejercicio.');
        }
        return {
          id: ex.id, name: ex.name.trim(), image: ex.image, video: video(ex.video), body: ex.body,
          note: ex.note.trim(), intensity: 'RPE', ...(ex.tempo ? {tempo: ex.tempo} : {}),
          blocks, targetRir: [...ex.targetRir],
        };
      });
      return {name: day.name.trim(), subtitle: day.subtitle.trim(), exercises};
    });
  }

  function normalize(input) {
    if (input === null) return null;
    if (!input || typeof input.id !== 'string' || !/^[0-9a-f-]{36}$/.test(input.id) ||
        typeof input.publishedAt !== 'string' || !Number.isFinite(Date.parse(input.publishedAt))) {
      throw Error('El archivo de publicación tiene un formato inválido.');
    }
    return {id: input.id, publishedAt: input.publishedAt, days: normalizeDays(input.days)};
  }

  function parse(source) {
    const text = source.trim();
    if (!text.startsWith(PREFIX) || !text.endsWith(';')) throw Error('El archivo de publicación no es compatible.');
    return normalize(JSON.parse(text.slice(PREFIX.length, -1)));
  }

  function serialize(input) {
    return PREFIX + JSON.stringify(normalize(input), null, 2) + ';\n';
  }

  function rpe(value) {
    if (!value) return '—';
    if (value === '5+') return '≤5';
    if (value === 'F') return '10 · fallo';
    return String(10 - Number(value));
  }

  return {BLOCK_TYPES, RESERVE_VALUES, video, normalizeDays, normalize, parse, serialize, rpe};
})();
