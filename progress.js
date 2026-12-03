'use strict';

function validWeightDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validateBodyWeights(input) {
  if (input === undefined) return {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('Historial de peso inválido');
  for (const [date, kg] of Object.entries(input)) {
    if (!validWeightDate(date) || !Number.isFinite(kg) || kg <= 0) {
      throw Error('Medición de peso inválida');
    }
  }
  return input;
}

let progressView = 'gimnasio';

function renderProgress() {
  for (const button of document.querySelectorAll('[data-progress-view]')) {
    const active = button.dataset.progressView === progressView;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
    $(button.getAttribute('aria-controls')).hidden = !active;
  }
  if (progressView === 'peso') renderBodyWeights();
  else renderGymProgress();
}

function renderKgChart(target, {points, title, empty, fromZero = false, spaceByDate = false}) {
  if (!points.length) {
    target.innerHTML = `<div class="empty">${escapeHTML(empty)}</div>`;
    return;
  }

  const recent = points.slice(-12);
  const values = recent.map(point => point.kg);
  const highest = Math.max(...values);
  const lowest = Math.min(...values);
  const padding = Math.max(1, (highest - lowest) * 0.2);
  const min = fromZero ? Math.min(0, lowest) : Math.max(0, lowest - padding);
  const max = fromZero ? Math.max(1, highest * 1.15) : highest + padding;
  const width = Math.max(260, Math.min(720, target.clientWidth || 720));
  const height = width < 480 ? 200 : 235;
  const left = 48;
  const right = width - 26;
  const top = 18;
  const bottom = height - 29;
  const yFor = kg => bottom - (kg - min) / (max - min) * (bottom - top);
  const xValues = recent.map((point, index) => spaceByDate ? Date.parse(point.date) : index);
  const start = xValues[0];
  const span = xValues.at(-1) - start;
  const xy = recent.map((point, index) => ({
    ...point,
    x: span ? left + (xValues[index] - start) * (right - left) / span : (left + right) / 2,
    y: yFor(point.kg),
  }));

  const grid = Array.from({length: 5}, (_, index) => {
    const value = min + (max - min) * index / 4;
    const y = yFor(value);
    return `<line x1="${left}" y1="${y}" x2="${right}" y2="${y}" stroke="#34312a"/>
      <text x="${left - 7}" y="${y + 4}" fill="#a19a8d" text-anchor="end" font-size="11">${fmt(value)}</text>`;
  }).join('');
  const details = point => `${pretty(point.date)}${point.label ? ' · ' + point.label : ''} · ${fmt(point.kg)} kg`;

  let lastLabelX = -Infinity;
  const marks = xy.map((point, index) => {
    const last = index === xy.length - 1;
    const labelDate = last || point.x - lastLabelX >= 48 && xy.at(-1).x - point.x >= 48;
    if (labelDate) lastLabelX = point.x;
    return `<circle cx="${point.x}" cy="${point.y}" r="4" fill="#c9a96e"><title>${escapeHTML(details(point))}</title></circle>
      ${labelDate ? `<text x="${point.x}" y="${point.y - 9}" fill="#f5f0e8" text-anchor="middle" font-size="11">${fmt(point.kg)}</text>` : ''}
      ${labelDate ? `<text x="${point.x}" y="${height - 8}" fill="#a19a8d" text-anchor="middle" font-size="10">${point.date.slice(8)}/${point.date.slice(5, 7)}</text>` : ''}`;
  }).join('');

  target.innerHTML = `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHTML(title)}">
    <desc>${escapeHTML(recent.map(details).join('; '))}</desc>
    ${grid}
    <polyline points="${xy.map(point => point.x + ',' + point.y).join(' ')}" fill="none" stroke="#c9a96e" stroke-width="2.5"/>
    ${marks}
  </svg>`;
}

function weightStatus(message, error = false) {
  const el = $('weight-status');
  el.textContent = message;
  el.dataset.error = String(error);
  el.hidden = !message;
}

function renderBodyWeights() {
  const records = Object.entries(state.bodyWeights).sort(([a], [b]) => a.localeCompare(b))
    .map(([date, kg]) => ({date, kg}));
  const last = records.at(-1);
  const first = records[0];
  const delta = last ? Math.round((last.kg - first.kg) * 100) / 100 : 0;
  const stats = [
    ['Último peso', last ? fmt(last.kg) + ' kg' : '—'],
    ['Cambio desde la primera medición', records.length > 1 ? (delta > 0 ? '+' : '') + fmt(delta) + ' kg' : '—'],
    ['Mediciones', records.length],
  ];
  $('weight-stats').innerHTML = stats.map(([label, value]) =>
    `<div class="stat"><strong>${value}</strong><span>${label}</span></div>`).join('');
  renderKgChart($('weight-chart'), {
    points: records,
    title: 'Evolución del peso corporal en kilogramos',
    empty: 'El gráfico aparece al registrar tu primer peso.',
    spaceByDate: true,
  });
  $('weight-history').innerHTML = records.length ? [...records].reverse().map(({date, kg}) => `
    <div class="history-row">
      <div><b>${fmt(kg)} kg</b><small>${pretty(date)}</small></div>
      <div class="weight-actions">
        <button class="quiet" type="button" data-weight-edit="${date}" aria-label="Editar peso del ${pretty(date)}">Editar</button>
        <button class="quiet" type="button" data-weight-delete="${date}" aria-label="Eliminar peso del ${pretty(date)}">Eliminar</button>
      </div>
    </div>`).join('') : '<div class="empty">Aún no hay mediciones.</div>';
}

function changeBodyWeight(date, kg) {
  const bodyWeights = {...state.bodyWeights};
  if (kg === null) delete bodyWeights[date];
  else bodyWeights[date] = kg;
  const next = {...state, bodyWeights};
  if (!window.Cloud.save(next)) {
    weightStatus('El navegador no pudo guardar el cambio.', true);
    return false;
  }
  state = next;
  renderBodyWeights();
  return true;
}

function initializeProgress() {
  $('weight-date').value = today();
  $('weight-date').max = today();
  $('weight-date').onchange = () => {
    $('weight-kg').value = state.bodyWeights[$('weight-date').value] ?? '';
    weightStatus('');
  };
  $('weight-form').onsubmit = event => {
    event.preventDefault();
    const date = $('weight-date').value;
    const kg = $('weight-kg').valueAsNumber;
    if (!validWeightDate(date) || date > today() || !Number.isFinite(kg) || kg <= 0) {
      weightStatus('Ingresa una fecha válida y un peso mayor que cero.', true);
      return;
    }
    const updating = Object.hasOwn(state.bodyWeights, date);
    if (changeBodyWeight(date, kg)) weightStatus(updating ? 'Peso actualizado.' : 'Peso guardado.');
  };
  $('weight-history').onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.weightEdit) {
      const date = button.dataset.weightEdit;
      $('weight-date').value = date;
      $('weight-kg').value = state.bodyWeights[date];
      weightStatus('');
      $('weight-kg').focus();
    } else {
      const date = button.dataset.weightDelete;
      if (!date || !confirm('¿Eliminar el peso del ' + pretty(date) + '?')) return;
      if (changeBodyWeight(date, null)) {
        if ($('weight-date').value === date) $('weight-kg').value = '';
        weightStatus('Peso eliminado.');
      }
    }
  };
  for (const button of document.querySelectorAll('[data-progress-view]')) {
    button.onclick = () => {
      progressView = button.dataset.progressView;
      openMainTab('progreso');
    };
  }
  window.addEventListener('resize', () => {
    if (tab !== 'progreso') return;
    if (progressView === 'peso') renderBodyWeights();
    else drawChart();
  });
}
