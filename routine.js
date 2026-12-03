'use strict';

const PROFILE = Object.freeze({
  name: 'Lucas Meza', id: 'lucas-meza', storageKey: 'strengthlab-lucas-meza-v1',
  acceptsAthlete(id) { return id === this.id; }
});
const PUBLISHED_PROGRAM = ProgramConfig.normalize(window.LUCAS_PROGRAM);
const PUBLISHED_PROGRAM_ID = PUBLISHED_PROGRAM.id;
const TRAINING_DAYS = PUBLISHED_PROGRAM.days;
const ROUTINE = structuredClone(TRAINING_DAYS);
