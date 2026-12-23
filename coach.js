'use strict';

const el = id => document.getElementById(id);
const safeText = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
})[character]);
const draftKey = 'strengthlab-lucas-coach-draft-v1';
const publishedBranch = 'gh-pages';
const endpoint = 'https://api.github.com/repos/Renzo-Bello/lucas-meza-strengthlab/contents/published-program.js';
const catalog = [...EXERCISE_CATALOG.values()].sort((a,b) => a.name.localeCompare(b.name, 'es'));
const dayContainer = el('coach-days');

let baseId = PUBLISHED_PROGRAM_ID;
let draft = structuredClone(TRAINING_DAYS);
let dirty = false;
let pendingRemote = null;
let publishing = false;

const dateLabel = value => new Intl.DateTimeFormat('es-CL',{dateStyle:'medium'}).format(new Date(value));
const numberLabel = value => new Intl.NumberFormat('es-CL',{maximumFractionDigits:2}).format(value);
const blocksTotal = ex => ex.blocks.reduce((sum,block) => sum + block.sets, 0);
const blockStart = (ex,index) => ex.blocks.slice(0,index).reduce((sum,block) => sum + block.sets, 0);
const fullDate = date => dateLabel(date + 'T12:00:00');
const planSelection = index => el('coach-days').querySelector('[data-add-catalog="' + index + '"]');

function setStatus(message, error = false) {
  const target = el('publish-status');
  target.textContent = message;
  target.dataset.error = String(error);
}

function recallDraft() {
  try {
    const stored = ProgramConfig.readSavedJSON(localStorage.getItem(draftKey));
    if (stored?.baseId === baseId && Array.isArray(stored.days)) {
      draft = ProgramConfig.normalizeDays(stored.days);
      dirty = true;
    }
  } catch { /* A saved draft can be unavailable in private browsing. */ }
}

function saveDraft() {
  dirty = true;
  el('program-status').textContent = 'Borrador en edición';
  try { localStorage.setItem(draftKey, JSON.stringify({baseId, days:draft})); }
  catch { /* The current tab still holds the draft. */ }
}

function rpeOptions(value) {
  return ProgramConfig.RPE_VALUES.map(option => `<option value="${option}" ${option === value ? 'selected' : ''}>${ProgramConfig.rpe(option)}</option>`).join('');
}

function renderBlock(ex,block,index) {
  const offset = blockStart(ex,index);
  const repFields = Array.from({length:block.sets},(_,series) => `<label>RPE serie ${offset + series + 1}
    <select data-field="rpe" data-series="${offset + series}">${rpeOptions(ex.targetRpe[offset + series])}</select>
  </label>`).join('');
  return `<fieldset class="trainer-block" data-block="${index}">
   <legend>Bloque ${index + 1}</legend>
   <div class="trainer-block-fields">
    <label>Tipo<select data-field="type">${ProgramConfig.BLOCK_TYPES.map(type =>
      `<option ${type === block.type ? 'selected' : ''} value="${type}">${type === 'Main' ? 'Principal' : type}</option>`).join('')}</select></label>
    <label>Series<input data-field="sets" type="number" inputmode="numeric" value="${block.sets}" min="1" max="8"></label>
    <label>Repeticiones<input data-field="reps" maxlength="60" value="${safeText(block.reps)}"></label>
    <button type="button" class="quiet" data-action="remove-block" ${ex.blocks.length < 2 ? 'disabled' : ''}>Quitar bloque</button>
   </div>
   <div class="trainer-rpe">${repFields}</div>
  </fieldset>`;
}

function renderExercise(ex,index,dayIndex,count,open){
 const key=dayIndex+'-'+ex.id;
 return `<details class="trainer-ex" data-ex="${index}" data-key="${key}" ${open.has(key)?'open':''}>
  <summary><strong>${safeText(ex.name)}</strong><span class="summary-count">${blocksTotal(ex)} series</span></summary>
  <div class="trainer-ex-content">
   <div class="trainer-ex-actions">
    <button type="button" class="quiet" data-action="move-up" ${index===0?'disabled':''}>Subir ↑</button>
    <button type="button" class="quiet" data-action="move-down" ${index===count-1?'disabled':''}>Bajar ↓</button>
    <button type="button" class="quiet" data-action="remove-exercise" ${count===1?'disabled':''}>Quitar ejercicio</button>
   </div>
   ${ex.blocks.map((block,i)=>renderBlock(ex,block,i)).join('')}
   <div class="trainer-block-actions"><button type="button" class="quiet" data-action="add-block" ${blocksTotal(ex)>=8?'disabled':''}>Añadir bloque +</button></div>
   <div class="trainer-grid">
    <label>Tempo<input data-field="tempo" placeholder="Ej. 3-0-0" maxlength="8" value="${safeText(ex.tempo || '')}"></label>
    <label>Video de referencia<input data-field="video" type="url" maxlength="2048" value="${safeText(ex.video)}"></label>
   </div>
   <label>Indicaciones para Lucas<textarea data-field="note" rows="2" maxlength="800">${safeText(ex.note)}</textarea></label>
  </div>
 </details>`;
}

function renderDays() {
  const hadRows=Boolean(dayContainer.children.length);
  const open = new Set([...dayContainer.querySelectorAll('details[open]')].map(detail=>detail.dataset.key));
  dayContainer.innerHTML = draft.map((day,index)=>{
    const choices=catalog.filter(ex=>!day.exercises.some(active=>active.id===ex.id));
    const total=day.exercises.reduce((sum,ex)=>sum+blocksTotal(ex),0);
    const key='day-'+index;
    return `<details class="trainer-day" data-day="${index}" data-key="${key}" ${open.has(key)||(!hadRows&&index===0)?'open':''}>
      <summary><strong>Día ${index+1} · ${safeText(day.name)}</strong><span class="summary-count">${day.exercises.length} ejercicios · ${total} series</span></summary>
      <div class="trainer-grid">
        <label>Nombre del día<input data-field="name" maxlength="40" value="${safeText(day.name)}"></label>
        <label>Enfoque<input data-field="subtitle" maxlength="140" value="${safeText(day.subtitle)}"></label>
      </div>
      <div>${day.exercises.map((ex,i)=>renderExercise(ex,i,index,day.exercises.length,open)).join('')}</div>
      <div class="trainer-add">
        <label>Ejercicio de la biblioteca<select data-add-catalog="${index}">
          ${choices.map(ex=>`<option value="${ex.id}">${safeText(ex.name)}</option>`).join('')}
        </select></label>
        <button type="button" class="quiet" data-action="add-exercise" ${choices.length&&day.exercises.length<20?'':'disabled'}>Añadir +</button>
      </div>
    </details>`;
  }).join('');
}

function context(control) {
  const dayIndex=Number(control.closest('[data-day]').dataset.day);
  const day=draft[dayIndex];
  const exIndex=Number(control.closest('[data-ex]')?.dataset.ex);
  const blockIndex=Number(control.closest('[data-block]')?.dataset.block);
  const ex=day.exercises[exIndex];
  return {day,dayIndex,ex,exIndex,blockIndex,block:ex?.blocks[blockIndex]};
}

dayContainer.addEventListener('change',event=>{
  const input=event.target, field=input.dataset.field;
  if(!field)return;
  const {day,ex,block,blockIndex}=context(input);
  const value=input.value.trim();
  if(field==='sets'){
    const sets=Number(value);
    if(!Number.isInteger(sets)||sets<1||blocksTotal(ex)-block.sets+sets>8){
      input.value=block.sets;
      setStatus('Puedes pautar hasta ocho series por ejercicio.',true);
      return;
    }
    const start=blockStart(ex,blockIndex);
    const previous=ex.targetRpe.slice(start,start+block.sets);
    const next=Array.from({length:sets},(_,i)=>previous[i]??previous.at(-1)??'10');
    ex.targetRpe.splice(start,block.sets,...next);
    block.sets=sets;
  }else if(field==='rpe'){
    ex.targetRpe[Number(input.dataset.series)]=value;
  }else if(field==='type'||field==='reps'){
    block[field]=value;
  }else if(ex){
    ex[field]=field==='tempo'?value.replace(/[\s–—]+/g,'-'):value;
  }else{
    day[field]=value;
  }
  saveDraft();
  if(field==='sets'||field==='name')renderDays();
});

dayContainer.addEventListener('click',event=>{
  const button=event.target.closest('[data-action]');
  if(!button||publishing)return;
  const {day,dayIndex,ex,exIndex,blockIndex,block}=context(button);
  switch(button.dataset.action){
    case 'add-exercise': {
      const chosen=EXERCISE_CATALOG.get(planSelection(dayIndex)?.value);
      if(!chosen||day.exercises.some(item=>item.id===chosen.id)||day.exercises.length>=20)return;
      day.exercises.push(structuredClone(chosen));
      break;
    }
    case 'remove-exercise': day.exercises.splice(exIndex,1);break;
    case 'move-up':
    case 'move-down': {
      const insertion=exIndex+(button.dataset.action==='move-up'?-1:1);
      day.exercises.splice(exIndex,1);
      day.exercises.splice(insertion,0,ex);
      break;
    }
    case 'add-block':
      if(blocksTotal(ex)>=8)return;
      ex.blocks.push({type:'Accesorio',sets:1,reps:'10'});
      ex.targetRpe.push('10');
      break;
    case 'remove-block':
      if(ex.blocks.length<2)return;
      ex.targetRpe.splice(blockStart(ex,blockIndex),block.sets);
      ex.blocks.splice(blockIndex,1);
      break;
    default: return;
  }
  saveDraft();
  renderDays();
});

function encodeUtf8(source) {
  const bytes=new TextEncoder().encode(source);
  return btoa(Array.from(bytes,byte=>String.fromCharCode(byte)).join(''));
}

function decodeUtf8(value) {
  return new TextDecoder().decode(Uint8Array.from(atob(value.replace(/\s/g,'')),char=>char.charCodeAt(0)));
}

async function githubRequest(method,token,body) {
  const headers={Accept:'application/vnd.github+json'};
  if(token)headers.Authorization='Bearer '+token;
  if(body)headers['Content-Type']='application/json';
  const response=await fetch(endpoint+(method==='GET'?'?ref='+publishedBranch:''),{
    method,headers,body:body?JSON.stringify(body):undefined,
    credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',
  });
  if(!response.ok){
    if(response.status===401)throw Error('El token de GitHub es inválido o venció.');
    if(response.status===403||response.status===404)throw Error('GitHub requiere acceso al repositorio con permiso Contents: Read and write.');
    if(response.status===409||response.status===422)throw Error('El archivo cambió en GitHub. Carga la pauta reciente y vuelve a publicar.');
    throw Error('GitHub respondió con un error ('+response.status+').');
  }
  return response.json();
}

function readGithubProgram(file) {
  if(file.encoding!=='base64'||typeof file.content!=='string')throw Error('GitHub no devolvió el archivo de la pauta.');
  return ProgramConfig.parse(decodeUtf8(file.content));
}

function loadProgram(program) {
  baseId=program?.id||'';
  draft=structuredClone(program?.days||TRAINING_DAYS);
  dirty=false;
  pendingRemote=null;
  el('load-current').hidden=true;
  el('program-status').textContent=program?'Publicada el '+dateLabel(program.publishedAt):'Pauta base del registro';
  try { localStorage.removeItem(draftKey); } catch {}
  renderDays();
}

async function consultLatest() {
  const file=await githubRequest('GET');
  return readGithubProgram(file);
}

async function verifyPublicProgram(program) {
  for(let attempt=0;attempt<6;attempt++){
    if(attempt)await new Promise(resolve=>setTimeout(resolve,6000));
    try{
      const response=await fetch('published-program.js?publicacion='+program.id+'&intento='+attempt,{cache:'no-store'});
      if(response.ok&&ProgramConfig.parse(await response.text())?.id===program.id)return true;
    }catch{}
  }
  return false;
}

el('load-current').onclick=async ()=>{
  if(dirty&&!confirm('¿Reemplazar el borrador con la pauta publicada?'))return;
  try{
    loadProgram(pendingRemote??await consultLatest());
    setStatus('Ya estás viendo la pauta más reciente.');
  }catch(error){setStatus(error.message,true);}
};

el('publish-form').onsubmit=async event=>{
  event.preventDefault();
  if(publishing)return;
  const button=el('publish-program'),tokenInput=el('github-token');
  let token=tokenInput.value.trim();
  if(!token)return;
  tokenInput.value='';
  el('load-current').hidden=true;
  publishing=true;
  button.disabled=true;
  dayContainer.inert=true;
  try{
    const program=ProgramConfig.normalize({id:crypto.randomUUID(),publishedAt:new Date().toISOString(),days:draft});
    setStatus('Comprobando la versión publicada…');
    const file=await githubRequest('GET',token);
    const current=readGithubProgram(file);
    if((current?.id||'')!==baseId){
      pendingRemote=current;
      el('load-current').hidden=false;
      throw Error('Ya existe una publicación más reciente. Cárgala antes de sobrescribir cambios.');
    }
    setStatus('Publicando la pauta en GitHub…');
    await githubRequest('PUT',token,{
      message:'Actualizar la pauta de entrenamiento de Lucas',
      content:encodeUtf8(ProgramConfig.serialize(program)),sha:file.sha,branch:publishedBranch,
    });
    token='';
    loadProgram(program);
    setStatus('Guardada en GitHub. Esperando que aparezca en el registro…');
    const live=await verifyPublicProgram(program);
    setStatus(live?'La nueva pauta ya está disponible en el registro de Lucas.':'La pauta ya está en GitHub. El registro se actualiza cuando finaliza GitHub Pages.');
  }catch(error){
    setStatus(error.message,true);
    el('load-current').hidden=false;
  }finally{
    token='';
    publishing=false;
    button.disabled=false;
    dayContainer.inert=false;
  }
};

for(const button of document.querySelectorAll('[data-area]')){
  button.onclick=()=>{
    const area=button.dataset.area;
    for(const tab of document.querySelectorAll('[data-area]')){
      const active=tab.dataset.area===area;
      tab.classList.toggle('active',active);
      tab.setAttribute('aria-current',active?'page':'false');
    }
    el('program-area').hidden=area!=='program';
    el('history-area').hidden=area!=='history';
  };
}

function historyData(raw) {
  if(!PROFILE.acceptsAthlete(raw?.athlete)||raw?.version!==1||!raw.sessions||typeof raw.sessions!=='object'||Array.isArray(raw.sessions)){
    throw Error('Este respaldo no corresponde a Lucas.');
  }
  const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value));
  const weights=Object.entries(raw.bodyWeights||{}).filter(([date,kg])=>validDate(date)&&Number.isFinite(kg)&&kg>0).sort(([a],[b])=>a.localeCompare(b));
  const sessions=[];
  for(const session of Object.values(raw.sessions)){
    if(!validDate(session?.date)||!Number.isInteger(session.day)||session.day<0||session.day>=TRAINING_DAYS.length||!session.entries||typeof session.entries!=='object')continue;
    const fallback=Plan.routineForRevision(session.routineRevision)[session.day]||TRAINING_DAYS[session.day];
    const name=typeof session.plan?.name==='string'?session.plan.name:fallback.name;
    const exercises=Array.isArray(session.plan?.exercises)?session.plan.exercises:fallback.exercises;
    const swaps=sessionSwaps(session,{exercises:exercises.filter(ex=>ex&&typeof ex.name==='string')});
    const names=new Map(exercises.filter(ex=>ex&&typeof ex.name==='string').map(ex=>[ex.id,ex.name]));
    const rows=[];
    for(const [id,series] of Object.entries(session.entries)){
      if(!Array.isArray(series))continue;
      series.forEach((entry,index)=>{
        if(!entry||typeof entry!=='object'||!(Number.isFinite(entry.kg)||Number.isFinite(entry.reps)||entry.done))return;
        rows.push({name:names.get(id)||swapExercise(id)?.name||id,index:index+1,
          kg:Number.isFinite(entry.kg)?entry.kg:null,reps:Number.isFinite(entry.reps)?entry.reps:null,
          rpe:ProgramConfig.RPE_VALUES.includes(entry.rpe)?ProgramConfig.rpe(entry.rpe):'—',done:entry.done===true});
      });
    }
    if(rows.length||session.finished){
      sessions.push({date:session.date,name,rows,swaps,finished:session.finished===true});
    }
  }
  sessions.sort((a,b)=>b.date.localeCompare(a.date));
  return {sessions,weights};
}

function weightChart(weights){
  const recent=weights.slice(-12);
  if(!recent.length)return '<p class="muted">El respaldo no incluye mediciones de peso.</p>';
  if(recent.length===1)return `<p>Último registro · ${fullDate(recent[0][0])} · ${numberLabel(recent[0][1])} kg</p>`;
  const low=Math.min(...recent.map(row=>row[1]))-0.5,high=Math.max(...recent.map(row=>row[1]))+0.5;
  const points=recent.map(([date,kg],i)=>({date,kg,x:26+i*468/(recent.length-1),y:109-(kg-low)*88/(high-low)}));
  return `<svg class="trainer-chart" viewBox="0 0 520 138" role="img" aria-label="Evolución del peso corporal">
    <path d="M26 109H494" stroke="#555"/>
    <polyline points="${points.map(p=>p.x+','+p.y).join(' ')}" fill="none" stroke="#c9a96e" stroke-width="2.5"/>
    ${points.map(p=>`<circle cx="${p.x}" cy="${p.y}" r="4" fill="#c9a96e"><title>${fullDate(p.date)}: ${numberLabel(p.kg)} kg</title></circle>`).join('')}
    <text x="26" y="131" fill="#b7afa3" font-size="12">${fullDate(recent[0][0])}</text>
    <text x="494" y="131" text-anchor="end" fill="#b7afa3" font-size="12">${fullDate(recent.at(-1)[0])}</text>
  </svg>`;
}

function renderHistory(data){
  const latest=data.weights.at(-1);
  const count=data.sessions.reduce((sum,s)=>sum+s.rows.filter(row=>row.done).length,0);
  const cards=[[data.sessions.length,'Sesiones con registro'],[count,'Series completadas'],[latest?numberLabel(latest[1])+' kg':'—','Último peso']];
  el('coach-history').innerHTML=`<div class="trainer-stats">${cards.map(([value,label])=>`<div class="trainer-card"><strong>${value}</strong><span>${label}</span></div>`).join('')}</div>
  <div class="trainer-card"><h3>Peso corporal</h3>${weightChart(data.weights)}</div>
  <div class="trainer-card"><h3>Sesiones y cargas</h3>
    ${data.sessions.map(s=>`<details class="trainer-session"><summary><strong>${safeText(s.name)}</strong> · ${fullDate(s.date)} · ${s.finished?'Finalizada':'En curso'}</summary>
      ${s.swaps.map(swap=>`<p class="trainer-swap"><strong>${safeText(swap.name)}</strong> en lugar de ${safeText(swap.original)}${swap.reason?' · '+safeText(swap.reason):''}</p>`).join('')}
      <ul class="trainer-history-list">${s.rows.map(row=>`<li><strong>${safeText(row.name)}</strong> · serie ${row.index} · ${row.kg===null?'—':numberLabel(row.kg)+' kg'} · ${row.reps===null?'—':numberLabel(row.reps)+' reps'} · RPE ${row.rpe}</li>`).join('')}</ul>
    </details>`).join('')||'<p class="muted">El respaldo no incluye entrenamientos registrados.</p>'}
  </div>`;
}

el('coach-backup').onchange=async event=>{
  const input=event.target,file=input.files[0],status=el('history-status');
  if(!file)return;
  try{
    if(file.size>5000000)throw Error('El respaldo supera los 5 MB.');
    renderHistory(historyData(ProgramConfig.readSavedJSON(await file.text())));
    status.dataset.error='false';
    status.textContent='Respaldo cargado en esta pestaña.';
  }catch(error){
    status.dataset.error='true';
    status.textContent=error.message;
  }finally{input.value='';}
};

recallDraft();
el('program-status').textContent=dirty?'Borrador en edición':PUBLISHED_PROGRAM?'Publicada el '+dateLabel(PUBLISHED_PROGRAM.publishedAt):'Pauta base del registro';
renderDays();
consultLatest().then(program=>{
  if((program?.id||'')===baseId)return;
  if(dirty){
    pendingRemote=program;
    el('load-current').hidden=false;
    setStatus('Hay una pauta más reciente en GitHub.');
  }else loadProgram(program);
}).catch(()=>{});
