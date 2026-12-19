'use strict';
// Tarjetas de Inicio con la sesión de hoy y la próxima reunión de feedback.
// Los avisos con la app cerrada los da el calendario del teléfono (recordatorios/*.ics).
(() => {
  const config = window.LUCAS_REMINDERS;
  if (!config) return;
  const el = id => document.getElementById(id);
  const parts = value => value.split('-').map(Number);
  const localDate = value => { const [y, m, d] = parts(value); return new Date(y, m - 1, d); };
  const addDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  const daysBetween = (from, to) => Math.round((to - from) / 86400000);
  const capital = text => text.charAt(0).toUpperCase() + text.slice(1);
  const weekday = date => date.toLocaleDateString('es-CL', {weekday: 'long'});
  const longDate = date => capital(weekday(date)) + ' ' + date.getDate() + ' de ' + date.toLocaleDateString('es-CL', {month: 'long'});
  const times = list => list.length > 1 ? 'a las ' + list.slice(0, -1).join(', a las ') + ' y a las ' + list.at(-1) : 'a las ' + list[0];

  // «Lunes · empuje · banca» → «Empuje · banca».
  function sessionName(index) {
    const name = ROUTINE[index]?.name || '';
    return capital(name.split(' · ').slice(1).join(' · ') || name);
  }

  function nextMeeting(today) {
    const first = localDate(config.meeting.firstDate);
    if (today <= first) return first;
    const every = config.meeting.everyDays;
    return addDays(first, Math.ceil(daysBetween(first, today) / every) * every);
  }

  function renderTraining(today) {
    const index = today.getDay() - 1;
    const schedule = 'Te avisa ' + times(config.training.times) + ', de lunes a viernes, con la sesión que toca.';
    if (index >= 0 && index < 5) {
      el('training-today').textContent = 'Hoy toca ' + sessionName(index);
      el('training-detail').textContent = 'Día ' + (index + 1) + '. ' + schedule;
    } else {
      el('training-today').textContent = 'Hoy descansas';
      el('training-detail').textContent = 'El lunes toca ' + sessionName(0) + '. ' + schedule;
    }
  }

  function renderMeeting(today) {
    const meeting = config.meeting;
    const next = nextMeeting(today);
    const left = daysBetween(today, next);
    const when = left === 0 ? 'hoy' : left === 1 ? 'mañana' : 'en ' + left + ' días';
    el('meeting-next').textContent = longDate(next) + ' · ' + when;
    el('meeting-reminder').classList.toggle('soon', left <= 1);
    const place = meeting.time ? 'A las ' + meeting.time + ' por Google Meet.' : 'Por Google Meet. Renzo te enviará la hora y el enlace.';
    const alerts = meeting.time ? 'Te avisa el día antes y 30 minutos antes.' : 'Te avisa el día antes y ese mismo día a las 09:00.';
    el('meeting-detail').textContent = place + ' ' + alerts + ' Lleva tu reporte semanal para revisarlo juntos.';
    const link = el('meeting-link');
    const url = ProgramConfig.video(meeting.url);
    link.hidden = !url;
    if (url) link.href = url;
  }

  function render() {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    renderTraining(today);
    renderMeeting(today);
  }

  el('training-calendar').href = config.files.training;
  el('meeting-calendar').href = config.files.meeting;
  render();
  // Si la app queda abierta de un día para otro, se actualiza al volver a ella.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
})();
