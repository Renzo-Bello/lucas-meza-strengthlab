'use strict';
const $=id=>document.getElementById(id);
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
let state=window.initialState, day=Math.min(4,(new Date().getDay()+6)%7), date=today(), tab='inicio', storageReady=true, selectedSessionKey=null;
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n).toLocaleString('es-CL',{maximumFractionDigits:2});
const pretty=d=>new Date(d+'T12:00:00').toLocaleDateString('es-CL',{day:'numeric',month:'short',year:'numeric'});
function setsFor(ex){return ex.blocks.flatMap(b=>Array.from({length:b.sets},()=>({type:b.type,reps:b.reps})));}
function sessionKey(s){
 const suffix='_v'+s.routineRevision;
 return s.date+'_'+s.day+suffix;
}
function session(){
 const current={date,day,routineRevision:Plan.REVISION};
 const key=selectedSessionKey||sessionKey(current);
 return state.sessions[key]??={...current,entries:{},finished:false,plan:Plan.forDay(day)};
}
function entry(ex,i){const s=session();return (s.entries[ex.id]||(s.entries[ex.id]=[]))[i]||{kg:'',reps:'',rpe:'',done:false};}
function persist(){return window.Cloud.save(state);}
function baseRoutineFor(s){return s.plan||Plan.routineForRevision(s.routineRevision)[s.day];}
function routineFor(s){
 const plan=baseRoutineFor(s);
 if(!s.exerciseSwaps)return plan;
 return {...plan,exercises:plan.exercises.map(ex=>swappedExercise(ex,s.exerciseSwaps[ex.id],s.routineRevision))};
}
function exerciseRest(ex){
 return ex.blocks[0]?.type === 'Accesorio' ? 'Según recuperación' : '3–5 min';
}
function dayPlan(){return routineFor(session());}
function exerciseImage(ex){return EXERCISE_MEDIA[ex.id]?.image||ex.image||'';}
function exerciseVideo(ex){return Plan.safeVideo(ex.video)||EXERCISE_MEDIA[ex.id]?.video||'';}
function videoLabel(video){
 if(/^https:\/\/(?:www\.)?youtube\.com\/shorts\//.test(video))return 'Ver Short ↗';
 return /^https:\/\/(?:www\.)?youtube\.com\/|^https:\/\/youtu\.be\//.test(video)?'Ver en YouTube ↗':'Ver video referencial ↗';
}
let toastTimer;
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4200);}
function recordedSessions(){return Object.values(state.sessions).filter(Plan.hasRecord).sort((a,b)=>a.date.localeCompare(b.date)||a.day-b.day);}
function completedCount(s){return Object.values(s.entries).flat().filter(x=>x&&x.done).length;}
function lastSession(ex){return recordedSessions().filter(s=>s.date<date&&s.day===day&&s.entries[ex.id]?.some(x=>x?.done)).at(-1);}
const rpeLabel=ProgramConfig.rpe;
function recordIntensity(rpe){return rpe?'RPE '+rpeLabel(rpe):'';}
function rpeOptions(value=''){
 return Plan.RPE.map(r=>`<option value="${r}" ${r===String(value)?'selected':''}>${rpeLabel(r)}</option>`).join('');
}
function targetRpe(ex,index){
 const value=rpeLabel(ex.targetRpe?.[index]);
 const label=`RPE pautado, serie ${index+1}${value==='—'?' sin pauta':': '+value}`;
 return `<button type="button" data-rpe-guide class="rpe-target" aria-haspopup="dialog" aria-label="${label}. Ver escala RPE">${value} <span aria-hidden="true">ⓘ</span></button>`;
}

function availableExerciseSwaps(plan, original, active, reason){
 const otherIds=new Set(plan.exercises.filter(ex=>ex.id!==active.id).map(ex=>ex.id));
 return suggestedSwaps(original.id,active.id,reason).filter(id=>!otherIds.has(id)).map(swapExercise);
}

function swapSummary(name,reason){
 return `En lugar de ${escapeHTML(name)}${reason?' · '+escapeHTML(reason):''}`;
}

function renderExerciseSwaps(session,plan,original,active){
 if(session.routineRevision!==Plan.REVISION)return '';
 const changed=original.id!==active.id;
 const note=changed?`<p class="swap-note">${swapSummary(original.name,swapReasonLabel(session.swapReasons?.[original.id]))}</p>`:'';
 if(!changed&&!availableExerciseSwaps(plan,original,active).length)return '';
 if(Plan.hasExerciseRecord(session.entries[active.id])){
  return note+'<p class="swap-note muted">Puedes cambiar el ejercicio antes de registrar series.</p>';
 }
 const isMain=['Principal','Top set','Serie Bilbo','Back off'].includes(original.blocks[0]?.type);
 const reasons=Object.entries(SWAP_REASONS).map(([id,label])=>`<button class="quiet" type="button" data-swap-reason="${id}" aria-pressed="false">${label}</button>`).join('');
 const back=changed?`<button class="quiet swap-back" type="button" data-swap-to="${original.id}">Volver a ${escapeHTML(original.name)}</button>`:'';
 return `${note}<details class="exercise-swap" data-swap-from="${original.id}"><summary>${changed?'Cambiar de nuevo':'Cambiar ejercicio'}</summary>
  ${isMain?'<p>Es un ejercicio principal de tu bloque. Si puedes esperar, mantenlo.</p>':''}
  <p id="swap-why-${original.id}">¿Por qué lo cambias?</p>
  <div class="swap-reasons" role="group" aria-labelledby="swap-why-${original.id}">${reasons}</div>
  <div class="swap-choices" aria-live="polite"></div>${back}</details>`;
}

function showSwapChoices(button){
 const panel=button.closest('[data-swap-from]'),reason=button.dataset.swapReason;
 const current=session(),base=baseRoutineFor(current),plan=routineFor(current);
 const index=base.exercises.findIndex(ex=>ex.id===panel.dataset.swapFrom);
 if(index<0)return;
 panel.querySelectorAll('[data-swap-reason]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
 const choices=availableExerciseSwaps(plan,base.exercises[index],plan.exercises[index],reason);
 const care=reason==='molestia'?'<p class="swap-care">Si hay dolor, no sigas con el ejercicio y <a href="https://wa.me/56957528873" target="_blank" rel="noopener noreferrer">escríbele a Renzo</a>. Si solo es una molestia, prueba con poca carga.</p>':'';
 panel.querySelector('.swap-choices').innerHTML=care+(choices.length
  ?`${care?'':'<p>Mantén las series, repeticiones y RPE. Ajusta la carga.</p>'}<div class="swap-options">${choices.map((choice,i)=>`<button class="quiet swap-option" type="button" data-swap-to="${choice.id}"><strong>${escapeHTML(choice.name)}</strong><small>${i===0?'Sugerido · ':''}${escapeHTML(choice.gear)}</small></button>`).join('')}</div>`
  :'<p>Las alternativas ya están en tu sesión de hoy. Escríbele a Renzo.</p>');
}

function changeExercise(originalId,replacementId,reason){
 const current=session(),base=baseRoutineFor(current),plan=routineFor(current);
 const index=base.exercises.findIndex(ex=>ex.id===originalId);
 if(current.routineRevision!==Plan.REVISION||index<0)return;
 const active=plan.exercises[index],original=base.exercises[index];
 if(Plan.hasExerciseRecord(current.entries[active.id])){
  toast('Este ejercicio ya tiene series registradas.');
  return;
 }
 const restoring=replacementId===originalId;
 if(!restoring&&(!swapReasonLabel(reason)||!availableExerciseSwaps(plan,original,active,reason).some(ex=>ex.id===replacementId)))return;

 const exerciseSwaps={...current.exerciseSwaps},swapReasons={...current.swapReasons};
 if(restoring){
  delete exerciseSwaps[originalId];
  delete swapReasons[originalId];
 }else{
  exerciseSwaps[originalId]=replacementId;
  swapReasons[originalId]=reason;
 }

 const entries={...current.entries};
 delete entries[active.id];
 const nextSession={...current,exerciseSwaps,swapReasons,entries};
 const next={...state,sessions:{...state.sessions,[sessionKey(current)]:nextSession}};
 if(!window.Cloud.save(next)){
  toast('No se pudo guardar el cambio.');
  return;
 }

 state=next;
 render();
 const changed=$('exercises').querySelector(`[data-photo="${replacementId}"]`);
 changed?.focus({preventScroll:true});
 toast(restoring?'Volviste al ejercicio de la pauta.':'Ejercicio cambiado para esta sesión.');
}

function render(){
 Plan.refreshEmptySessions(state);
 $('date').value=date;$('date').removeAttribute('max');
 $('days').innerHTML=ROUTINE.map((d,i)=>`<button class="day ${i===day&&!selectedSessionKey?'active':''}" aria-pressed="${i===day&&!selectedSessionKey}" data-day="${i}"><small>DÍA 0${i+1}</small><strong>${escapeHTML(d.name)}</strong></button>`).join('');
 $('days').querySelectorAll('button').forEach(b=>b.onclick=()=>{selectedSessionKey=null;day=Number(b.dataset.day);render();});
 $('day-title').textContent=`Día ${day+1} · ${dayPlan().name}`;$('day-description').textContent=dayPlan().subtitle+(session().routineRevision===Plan.REVISION?'':' · Pauta anterior');
 const activeSession=session(),plan=routineFor(activeSession),originals=baseRoutineFor(activeSession).exercises;
 $('exercises').innerHTML=plan.exercises.map((ex,index)=>{
  const image=exerciseImage(ex),video=exerciseVideo(ex);
  const exchange=renderExerciseSwaps(activeSession,plan,originals[index],ex);
  const tempo=ex.tempo?`<small class="target-tempo">TEMPO ${escapeHTML(ex.tempo.replaceAll('-',' '))}</small>`:'';
  const previous=lastSession(ex), prev=previous?Math.max(...previous.entries[ex.id].filter(x=>x?.done).map(x=>Number(x.kg))):null;
  const note=[ex.note,ex.body?'Carga externa: 0 kg con peso corporal, positiva con lastre y negativa con asistencia. Registra tu peso del día en Progreso → Peso corporal.':''].filter(Boolean).join(' ');
  return `<article class="exercise"><button type="button" class="ex-head exercise-details" data-photo="${ex.id}" aria-label="Ver indicaciones de ${escapeHTML(ex.name)}"><span class="photo-btn">${image?`<img src="${escapeHTML(image)}" alt="${escapeHTML(ex.name)}" loading="lazy" width="88" height="88">`:`<span class="exercise-number-art">${String(index+1).padStart(2,'0')}</span>`}</span><span class="ex-meta"><span class="ex-number">EJERCICIO ${String(index+1).padStart(2,'0')}</span><h3>${escapeHTML(ex.name)}</h3><p>${setsFor(ex).length} series · ${ex.blocks.map(b=>b.sets+' × '+escapeHTML(b.reps)).join(' / ')}</p>${ex.tempo?`<p class="exercise-tempo">Tempo ${escapeHTML(ex.tempo)}</p>`:''}<span class="exercise-rest">Descanso: ${exerciseRest(ex)} · Ver técnica ↗</span></span></button>${muscleCard(ex.id)}${note?`<p class="note">${escapeHTML(note)}</p>`:''}${video?`<a class="exercise-video quiet" href="${escapeHTML(video)}" target="_blank" rel="noopener noreferrer">${videoLabel(video)}</a>`:''}${exchange}<div class="sets-scroll"><div class="sets"><div class="set-row labels"><span>#</span><span>BLOQUE</span><span>REPETICIONES OBJETIVO</span><span>${ex.body?'CARGA ± KG':'KG'}</span><span>REPS</span><span>RPE PAUTADO</span><span>RPE REAL</span><span>LISTO</span></div>${setsFor(ex).map((set,i)=>{const v=entry(ex,i);return `<div class="set-row ${v.done?'completed':''}" data-row="${ex.id}-${i}"><span class="set-no">${i+1}</span><span class="badge ${set.type==='Top set'||set.type==='Serie Bilbo'?'top':''}">${escapeHTML(set.type)}</span><span class="target"><span class="target-reps">${escapeHTML(set.reps)}</span>${tempo}</span><label class="set-field kg-field"><span>${ex.body?'CARGA ± KG':'KG'}</span><input type="number" min="${ex.body ? -2000 : 0}" max="2000" step="any" inputmode="decimal" value="${v.kg}" placeholder="—" data-ex="${ex.id}" data-set="${i}" data-field="kg" aria-label="${escapeHTML(ex.name)}, serie ${i+1}, kilos"></label><label class="set-field reps-field"><span>REPS</span><input type="number" min="0" max="1000" step="1" inputmode="numeric" value="${v.reps}" placeholder="—" data-ex="${ex.id}" data-set="${i}" data-field="reps" aria-label="${escapeHTML(ex.name)}, serie ${i+1}, repeticiones realizadas"></label>${targetRpe(ex,i)}<label class="set-field rpe-field"><span>RPE REAL</span><select class="rpe-real" data-ex="${ex.id}" data-set="${i}" aria-label="${escapeHTML(ex.name)}, serie ${i+1}, RPE real">${rpeOptions(v.rpe)}</select></label><button class="done" data-ex="${ex.id}" data-set="${i}" aria-label="Completar ${escapeHTML(ex.name)}, serie ${i+1}" aria-pressed="${v.done}">${v.done?'✓':'○'}</button></div>`;}).join('')}<p class="previous">${previous?`ÚLTIMA SESIÓN · ${pretty(previous.date)} · máxima ${fmt(prev)} kg${ex.body?' de carga externa':''}`:'SIN REGISTRO ANTERIOR'}</p></div></div></article>`;
 }).join('');
 $('exercises').querySelectorAll('input').forEach(input=>input.oninput=()=>{
  const ex=dayPlan().exercises.find(e=>e.id===input.dataset.ex), i=Number(input.dataset.set), val=input.value;
  if(!input.validity.valid){input.setAttribute('aria-invalid','true');return;}input.removeAttribute('aria-invalid');
  const v={...entry(ex,i),[input.dataset.field]:val===''?'':Number(val)};if(v.kg===''||v.reps==='')v.done=false;
  session().entries[ex.id][i]=v;session().finished=false;persist();updateRow(ex.id,i,v);updateCompletion();
 });
 $('exercises').querySelectorAll('.rpe-real').forEach(input=>input.onchange=()=>{const ex=dayPlan().exercises.find(e=>e.id===input.dataset.ex),i=Number(input.dataset.set);if(!Plan.RPE.includes(input.value))return;const v={...entry(ex,i),rpe:input.value};session().entries[ex.id][i]=v;persist();});
 $('exercises').querySelectorAll('.done').forEach(b=>b.onclick=()=>{
  const ex=dayPlan().exercises.find(e=>e.id===b.dataset.ex),i=Number(b.dataset.set),v={...entry(ex,i)};
  if(!v.done&&(v.kg===''||v.reps==='')){toast('Registra la carga y las repeticiones. Usa 0 kg si entrenaste con tu peso corporal.');b.parentElement.querySelector(v.kg===''?'[data-field=kg]':'[data-field=reps]').focus();return;}
  if(b.parentElement.querySelector('[aria-invalid="true"]')){toast('Revisa el valor introducido.');return;}
  v.done=!v.done;session().entries[ex.id][i]=v;session().finished=false;persist();updateRow(ex.id,i,v);updateCompletion();
 });
 $('exercises').querySelectorAll('[data-photo]').forEach(b=>b.onclick=()=>{const ex=dayPlan().exercises.find(e=>e.id===b.dataset.photo);const image=exerciseImage(ex);$('photo').querySelector('img').hidden=!image;if(image)$('photo').querySelector('img').src=image;$('photo').querySelector('img').alt=ex.name;$('photo-title').textContent=ex.name;$('photo-rest').textContent=exerciseRest(ex);$('photo-muscles').innerHTML=muscleCard(ex.id);$('photo-caption').textContent=(image?'Imagen de referencia':'Músculos trabajados');const tips=EXERCISE_TECHNIQUE[ex.id]||['Realiza cada repetición con control, manteniendo una postura estable.','Sigue las indicaciones de Renzo para este ejercicio.'];$('photo-technique').innerHTML=tips.map(t=>'<li>'+escapeHTML(t)+'</li>').join('');$('photo-coach-note').textContent=ex.note||'';$('photo-coach-note').hidden=!ex.note;const video=exerciseVideo(ex);let link=$('photo-video');if(!link){link=document.createElement('a');link.id='photo-video';link.className='quiet exercise-video';link.target='_blank';link.rel='noopener noreferrer';$('photo').appendChild(link);}link.hidden=!video;link.textContent=videoLabel(video);if(video)link.href=video;$('photo').showModal();});
 updateCompletion();window.Cloud.applyRole();if(typeof updatePeriodCaption==='function')updatePeriodCaption();if(typeof renderTrainingWeeks==='function')renderTrainingWeeks();if(!storageReady)$('save-status').textContent='Almacenamiento no disponible. Descarga una copia desde Progreso antes de salir.';
}
function updateRow(id,i,v){const row=document.querySelector(`[data-row="${id}-${i}"]`);row.classList.toggle('completed',v.done);const b=row.querySelector('.done');b.setAttribute('aria-pressed',v.done);b.textContent=v.done?'✓':'○';}
function updateCompletion(){const s=session(),n=completedCount(s),t=dayPlan().exercises.reduce((n,e)=>n+setsFor(e).length,0);$('completion').textContent=`${n} / ${t} SERIES`;$('meter').style.width=(n/t*100)+'%';$('finish').disabled=n!==t||s.finished;$('finish').textContent=s.finished?'Sesión completada ✓':'Finalizar sesión ↗';}
$('finish').onclick=()=>{if(completedCount(session())!==dayPlan().exercises.reduce((n,e)=>n+setsFor(e).length,0))return;session().finished=true;if(persist()){toast('Sesión completada y guardada en este navegador.');updateCompletion();}else{session().finished=false;updateCompletion();}};
$('date').onchange=()=>{if(!$('date').value||!$('date').validity.valid){$('date').value=date;return;}selectedSessionKey=null;date=$('date').value;render();};
const mainTabs=['inicio','registro','progreso','reporte'];
function showTab(next){
 tab=next;
 document.querySelectorAll('[data-tab]').forEach(button=>{
  const active=button.dataset.tab===tab;
  button.classList.toggle('active',active);
  button.setAttribute('aria-current',active?'page':'false');
 });
 for(const id of [...mainTabs,'coach'])$(id).hidden=tab!==id;
 if(tab==='progreso')renderProgress();
 if(tab==='reporte'&&typeof renderReportControls==='function')renderReportControls();
}
function openMainTab(next){
 const hash=next==='progreso'&&progressView==='peso'?'#progreso-peso':'#'+next;
 if(location.hash!==hash)history.pushState(null,'',hash);
 showTab(next);
}
function openPageHash(){
 const route=location.hash.slice(1);
 if(route==='progreso-peso'){
  progressView='peso';
  showTab('progreso');
 }else{
  if(route==='progreso')progressView='gimnasio';
  showTab(route.startsWith('plan=')?'registro':mainTabs.includes(route)?route:'inicio');
 }
}
document.querySelectorAll('[data-tab]').forEach(button=>button.onclick=()=>openMainTab(button.dataset.tab));
document.querySelector('.brand').onclick=event=>{event.preventDefault();openMainTab('inicio');};
window.addEventListener('hashchange',openPageHash);
const rpeGuide=$('rpe-guide');
$('open-rpe-guide').onclick=()=>rpeGuide.showModal();
$('exercises').addEventListener('click',event=>{
 if(event.target.closest('[data-rpe-guide]'))rpeGuide.showModal();
 const reasonButton=event.target.closest('[data-swap-reason]');
 if(reasonButton)showSwapChoices(reasonButton);
 const swapButton=event.target.closest('[data-swap-to]');
 if(swapButton){
  const panel=swapButton.closest('[data-swap-from]');
  changeExercise(panel.dataset.swapFrom,swapButton.dataset.swapTo,panel.querySelector('[data-swap-reason][aria-pressed="true"]')?.dataset.swapReason);
 }
});
rpeGuide.onclick=event=>{if(event.target===rpeGuide)rpeGuide.close();};
$('close-photo').onclick=()=>$('photo').close();$('photo').onclick=e=>{if(e.target===$('photo'))$('photo').close();};
let uniqueExercises=[];
function exerciseHistoryLabel(ex) {
 const days = TRAINING_DAYS.filter(day => day.exercises.some(item => item.id === ex.id));
 const duplicate = uniqueExercises.some(item => item.id !== ex.id && item.name === ex.name);
 return duplicate && days.length ? ex.name+' · '+days.map(day=>day.name.split(' · ')[0]).join(' / ') : ex.name;
}
function fillExerciseSelect(){
 const select=$('exercise-select'),current=select.value;
 const past=recordedSessions().flatMap(s=>routineFor(s).exercises.filter(ex=>s.entries[ex.id]?.some(Boolean)));
 const active=ROUTINE.flatMap(d=>d.exercises);
 const byId=new Map(active.map(ex=>[ex.id,ex]));
 for(const ex of past)if(!byId.has(ex.id))byId.set(ex.id,ex);
 uniqueExercises=[...byId.values()];
 select.innerHTML=uniqueExercises.map(e=>`<option value="${e.id}">${escapeHTML(exerciseHistoryLabel(e))}</option>`).join('');
 if(uniqueExercises.some(ex=>ex.id===current))select.value=current;
}
fillExerciseSelect();
$('exercise-select').onchange=drawChart;
function renderGymProgress(){fillExerciseSelect();const list=recordedSessions(),done=list.filter(s=>s.finished).length,sets=list.reduce((n,s)=>n+completedCount(s),0);$('stats').innerHTML=[['Sesiones completas',done],['Series registradas',sets],['Días entrenados',new Set(list.filter(s=>completedCount(s)>0).map(s=>s.date)).size]].map(([label,n])=>`<div class="stat"><strong>${n}</strong><span>${label}</span></div>`).join('');drawChart();$('history').innerHTML=list.length?list.slice().reverse().map(s=>`<div class="history-row"><div><b>Día ${s.day+1} · ${escapeHTML(routineFor(s).name)}</b><small>${pretty(s.date)} · ${completedCount(s)} / ${routineFor(s).exercises.reduce((n,e)=>n+setsFor(e).length,0)} series · ${s.finished?'Completada':'En curso'}</small>${sessionSwaps(s,baseRoutineFor(s)).map(swap=>`<small>${escapeHTML(swap.name)}: ${swapSummary(swap.original,swap.reason).replace(/^E/,'e')}</small>`).join('')}</div><button class="quiet" data-session="${sessionKey(s)}">Ver registro ↗</button></div>`).join(''):'<div class="empty">Sin sesiones registradas.</div>';$('history').querySelectorAll('button').forEach(b=>b.onclick=()=>{window.openTrainingSession(b.dataset.session);});}
function drawChart(){
 const id=$('exercise-select').value,ex=uniqueExercises.find(ex=>ex.id===id);
 const points=recordedSessions().filter(s=>s.entries[id]?.some(v=>v?.done)).map(s=>({
  date:s.date,label:'Día '+(s.day+1),kg:Math.max(...s.entries[id].filter(v=>v?.done).map(v=>Number(v.kg))),
 }));
 renderKgChart($('chart'), {
  points,title:'Evolución de '+(ex?.name||'la carga')+' en kilogramos',
  empty:'Sin cargas registradas para este ejercicio.',fromZero:true,
 });
 const last=points.at(-1);
 if(last){
  const caption=document.createElement('p');
  caption.className='previous';
  caption.textContent='Última carga · '+fmt(last.kg)+' kg'+(ex?.body?' de carga externa':'')+' · '+pretty(last.date);
  $('chart').appendChild(caption);
 }
}
function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
const weekLinks=$('home-week');
const todayIndex=new Date().getDay()-1;
weekLinks.innerHTML=TRAINING_DAYS.map((d,i)=>`<button type="button" class="day${i===todayIndex?' today':''}" data-open-day="${i}"${i===todayIndex?' aria-label="Hoy: '+escapeHTML(d.name)+'"':''}><small>DÍA ${i+1}${i===todayIndex?' · HOY':''}</small><strong>${escapeHTML(d.name)}</strong></button>`).join('');
weekLinks.addEventListener('click',event=>{
 const button=event.target.closest('[data-open-day]');
 if(!button)return;
 day=Number(button.dataset.openDay); selectedSessionKey=null; render(); openMainTab('registro');
});
const publishedOverview=$('program-overview');
if(PUBLISHED_PROGRAM_ID&&publishedOverview){
 publishedOverview.textContent='Objetivo: mejorar banca, sentadilla y fondos. Cinco sesiones de lunes a viernes. Sábado y domingo, descanso o actividad suave.';
}
$('backup').onclick=()=>download(PROFILE.id+'-copia-'+today()+'.json',JSON.stringify(state,null,2),'application/json');
$('export').onclick=()=>{const rows=[['Fecha','Día','Ejercicio','Serie','Bloque','Repeticiones objetivo','Kg','Reps realizadas','RPE pautado','RPE real','Completada','En lugar de','Motivo del cambio']];for(const s of recordedSessions())for(const ex of routineFor(s).exercises){const swap=sessionSwaps(s,baseRoutineFor(s)).find(item=>item.id===ex.id);setsFor(ex).forEach((set,i)=>{const v=s.entries[ex.id]?.[i];if(v&&(v.kg!==''||v.reps!==''||(v.rpe??'')!==''||v.done))rows.push([s.date,s.day+1,ex.name,i+1,set.type,set.reps,v.kg,v.reps,recordIntensity(ex.targetRpe?.[i]),recordIntensity(v.rpe),v.done?'Sí':'No',swap?.original||'',swap?.reason||'']);});}if(rows.length===1){toast('Todavía no hay registros para descargar.');return;}download(PROFILE.id+'-historial.csv','\uFEFF'+rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(';')).join('\r\n'),'text/csv;charset=utf-8');};
function validateBackup(data){if(data?.coachPlan&&Plan.belongsToProgram(data.coachPlan))Plan.upgrade(data.coachPlan);if(!PROFILE.acceptsAthlete(data?.athlete))throw Error('La copia no corresponde a '+PROFILE.name);validateBodyWeights(data.bodyWeights);if(data?.programStart&&!/^\d{4}-\d{2}-\d{2}$/.test(data.programStart))throw Error('Fecha de inicio inválida');if(!data||data.version!==1||!data.sessions||typeof data.sessions!=='object'||Array.isArray(data.sessions))throw Error('Formato incorrecto');const sessions=Object.entries(data.sessions);if(sessions.length>10000)throw Error('Copia demasiado grande');for(const [key,s]of sessions){if(!s||s.routineRevision!==Plan.REVISION||!/^\d{4}-\d{2}-\d{2}$/.test(s.date)||!Number.isInteger(s.day)||s.day<0||s.day>=Plan.routineForRevision(s.routineRevision).length||key!==sessionKey(s)||typeof s.finished!=='boolean'||!s.entries||Array.isArray(s.entries))throw Error('Sesión inválida');if(s.plan)window.Cloud.validateDay(s.plan);validateExerciseSwaps(s,baseRoutineFor(s));const allowed=routineFor(s).exercises;for(const [id,arr]of Object.entries(s.entries)){const ex=allowed.find(e=>e.id===id);if(!ex||!Array.isArray(arr)||arr.length>setsFor(ex).length)throw Error('Ejercicio inválido');for(const v of arr){if(v===null)continue;if(v?.rpe!==undefined&&!Plan.RPE.includes(v.rpe))throw Error('RPE inválido');if(!v||typeof v.done!=='boolean'||!['kg','reps'].every(k=>v[k]===''||(typeof v[k]==='number'&&Number.isFinite(v[k])&&v[k]>=(k==='kg'&&ex.body?-2000:0)&&v[k]<=(k==='kg'?2000:1000)))||v.done&&v.kg==='')throw Error('Carga inválida');}}}}
$('import').onchange=async event=>{
 const file=event.target.files[0];
 if(!file)return;
 try{
  if(file.size>5000000)throw Error('Archivo demasiado grande');
  const data=ProgramConfig.readSavedJSON(await file.text());
  validateBackup(data);
  if(!confirm('¿Importar esta copia? Las sesiones coincidentes y los pesos de la misma fecha se reemplazarán.'))return;
  const next={
   ...state,
   sessions:{...state.sessions,...data.sessions},
   bodyWeights:{...state.bodyWeights,...data.bodyWeights},
   programStart:data.programStart||state.programStart,
   coachPlan:data.coachPlan&&Plan.belongsToProgram(data.coachPlan)?Plan.upgrade(data.coachPlan):state.coachPlan,
  };
  if(!window.Cloud.save(next))throw Error('El navegador no pudo guardar la copia.');
  state=next;
  if(state.coachPlan)Plan.apply(state.coachPlan);
  storageReady=true;
  fillExerciseSelect();
  render();
  renderProgress();
  toast('Copia importada.');
 }catch(error){toast('No se pudo importar: '+error.message);}
 finally{event.target.value='';}
};
window.acceptCloudState=next=>{state=next;selectedSessionKey=null;fillExerciseSelect();render();if(tab==='progreso')renderProgress();if(tab==='reporte'&&typeof renderReportControls==='function'){renderReportControls();$('report-output').innerHTML='<div class="empty">Genera el reporte actualizado.</div>';}};
render();
initializeProgress();
openPageHash();

window.showTrainingTab=showTab;
window.openTrainingSession=key=>{const s=state.sessions[key];if(!s)return;selectedSessionKey=s.routineRevision===Plan.REVISION?null:key;day=s.day;date=s.date;render();openMainTab('registro');window.scrollTo({top:0,behavior:'smooth'});};

