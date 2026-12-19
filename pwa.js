'use strict';
// Instalación de la app en la pantalla de inicio y modo sin conexión.
(() => {
  const el = id => document.getElementById(id);
  const card = el('install-card'), steps = el('install-steps'), installButton = el('install-app'), progressButton = el('install-progress');
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const shareIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
  const copyStep = '<li>Si ya registraste sesiones aquí, descarga una copia en <strong>Progreso → Guardar o recuperar una copia</strong>. La app instalada empieza sin registros.</li>';
  let installPrompt = null;

  function show(title, eyebrow, items) {
    el('install-title').textContent = title;
    el('install-eyebrow').textContent = eyebrow;
    steps.innerHTML = items.join('');
    card.hidden = false;
  }

  function render() {
    installButton.hidden = true;
    progressButton.hidden = true;
    if (installed()) {
      // La app instalada en iPhone no ve los registros guardados en Safari.
      if (typeof recordedSessions === 'function' && recordedSessions().length === 0) {
        show('¿Tenías registros en Safari?', 'APP INSTALADA', [
          '<li>Importa la copia que descargaste en <strong>Progreso → Guardar o recuperar una copia → Importar copia</strong>.</li>',
          '<li>Si aún no la tienes, abre StrengthLab en Safari, descarga la copia desde el mismo lugar y vuelve aquí.</li>',
        ]);
        progressButton.hidden = false;
      } else {
        card.hidden = true;
      }
      return;
    }
    if (isIOS) {
      show('Ten StrengthLab en tu pantalla de inicio', 'INSTALA LA APP', [
        '<li>Primero toca <strong>Añadir al calendario</strong> en los dos recordatorios de arriba.</li>',
        copyStep,
        '<li>Toca <strong>Compartir</strong> ' + shareIcon + ' (si no lo ves, toca <strong>···</strong> primero) y elige <strong>Añadir a pantalla de inicio</strong>.</li>',
        '<li>Abre StrengthLab desde tu pantalla de inicio e importa la copia en Progreso.</li>',
      ]);
      return;
    }
    if (installPrompt) {
      show('Ten StrengthLab en tu pantalla de inicio', 'INSTALA LA APP', [copyStep, '<li>Toca <strong>Instalar app</strong> y abre StrengthLab desde tu pantalla de inicio.</li>']);
      installButton.hidden = false;
      return;
    }
    card.hidden = true;
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    render();
  });
  window.addEventListener('appinstalled', () => { installPrompt = null; render(); });
  installButton.addEventListener('click', async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    render();
  });
  progressButton.addEventListener('click', () => {
    openMainTab('progreso');
    const backup = document.querySelector('.backup');
    backup.open = true;
    backup.scrollIntoView({behavior: 'smooth', block: 'center'});
  });

  // En la app instalada, los calendarios se abren en una hoja de Safari.
  if (installed()) {
    for (const id of ['training-calendar', 'meeting-calendar']) Object.assign(el(id), {target: '_blank', rel: 'noopener'});
  }
  render();
  // Tras importar la copia, el aviso desaparece al volver a Inicio.
  el('main-nav').addEventListener('click', render);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
