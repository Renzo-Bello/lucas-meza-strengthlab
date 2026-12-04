'use strict';

const PROFILE = Object.freeze({
  name: 'Lucas Meza', id: 'lucas-meza', storageKey: 'strengthlab-lucas-meza-v1',
  acceptsAthlete(id) { return id === this.id; }
});
const PROGRAM_CALENDAR = Object.freeze({
  firstMonth: 2, firstWeek: 4, totalWeeks: 14, weeksPerMonth: 4,
  firstWeekStart: '2026-11-30'
});
const PUBLISHED_PROGRAM = ProgramConfig.normalize(window.LUCAS_PROGRAM);
const PUBLISHED_PROGRAM_ID = PUBLISHED_PROGRAM.id;
const TRAINING_DAYS = PUBLISHED_PROGRAM.days;
const ROUTINE = structuredClone(TRAINING_DAYS);
