'use strict';
(() => {
 const key=PROFILE.storageKey;
 const blank=()=>({version:1,athlete:PROFILE.id,sessions:{},bodyWeights:{},programStart:'',routineRevision:Plan.REVISION});
 let initial=blank(),readError=false;
 try {const raw=localStorage.getItem(key);if(raw){initial=ProgramConfig.readSavedJSON(raw);if(!PROFILE.acceptsAthlete(initial?.athlete)||initial.version!==1||!initial.sessions||Array.isArray(initial.sessions))throw Error('Formato inválido');}} catch {initial=blank();readError=true;}
 initial.athlete=PROFILE.id;
 try { initial.bodyWeights=validateBodyWeights(initial.bodyWeights); }
 catch { initial.bodyWeights={};readError=true; }
 const now=new Date(),localToday=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
 const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7);
 initial.programStart ||= Object.values(initial.sessions).filter(Plan.hasRecord).map(s=>s.date).sort()[0] ||
  [monday.getFullYear(),String(monday.getMonth()+1).padStart(2,'0'),String(monday.getDate()).padStart(2,'0')].join('-');
 if(PUBLISHED_PROGRAM_ID && initial.publishedProgramId!==PUBLISHED_PROGRAM_ID){
  if(initial.coachPlan&&!Plan.belongsToProgram(initial.coachPlan)){
   initial.previousCoachPlan=initial.coachPlan;
   delete initial.coachPlan;
  }
  initial.publishedProgramId=PUBLISHED_PROGRAM_ID;
  window.planLoadMessage='Ya está disponible la pauta publicada por Renzo.';
 }
 if(initial.routineRevision!==Plan.REVISION){
  if(initial.coachPlan){initial.previousCoachPlan=initial.coachPlan;try{initial.coachPlan=Plan.upgrade(initial.coachPlan);}catch{delete initial.coachPlan;}}
  initial.routineRevision=Plan.REVISION;window.planLoadMessage='La pauta actualizada ya está disponible. Las sesiones anteriores siguen en Progreso.';
 }
 try{if(initial.coachPlan)initial.coachPlan=Plan.apply(initial.coachPlan);}catch{window.planLoadMessage='No se pudo recuperar la pauta. Puedes volver a importarla.';}
 Plan.refreshEmptySessions(initial);
 try{localStorage.setItem(key,JSON.stringify(initial));}catch{}
 const planHash=new URLSearchParams(location.hash.slice(1)).get('plan');
 if(planHash&&initial.lastPlanLink!==planHash){try{const clean=Plan.decode(planHash);Plan.apply(clean);initial.coachPlan=clean;initial.lastPlanLink=planHash;Plan.refreshEmptySessions(initial);localStorage.setItem(key,JSON.stringify(initial));window.planLoadMessage='Pauta de entrenamiento recibida. Las sesiones anteriores se conservan.';}catch{window.planLoadMessage='No se pudo aplicar el enlace de pauta. Pide un enlace nuevo a Renzo.';}}
 window.initialState=initial;
 const status=text=>{document.getElementById('save-status').textContent=text;};
 window.Cloud={
  save(next){try{localStorage.setItem(key,JSON.stringify(next));status('Guardado en este navegador');return true;}catch{status('No se pudo guardar. Descarga una copia desde Progreso antes de salir.');return false;}},
  async saveStart(value){const next={...state,programStart:value};return this.save(next);},
  applyRole(){},
  validateDay(plan){if(!plan||typeof plan.name!=='string'||typeof plan.subtitle!=='string'||!Array.isArray(plan.exercises)||plan.exercises.length>40)throw Error('Plan inválido');for(const ex of plan.exercises){if((ex?.intensity!==undefined&&ex.intensity!=='RPE')||(ex?.tempo!==undefined&&!/^\d+-\d+-\d+$/.test(ex.tempo)))throw Error('Intensidad o tempo inválido');if(ex?.targetRpe!==undefined&&(!Array.isArray(ex.targetRpe)||ex.targetRpe.length!==ex.blocks?.reduce((n,b)=>n+b.sets,0)||ex.targetRpe.some(r=>!Plan.RPE.includes(r))))throw Error('RPE pautado inválido');if(ex?.video!==undefined&&(typeof ex.video!=='string'||(ex.video&&!Plan.safeVideo(ex.video))))throw Error('Video inválido');if(!ex||typeof ex.name!=='string'||!/^[-a-z0-9]+$/.test(ex.id)||typeof ex.note!=='string'||(ex.image!==''&&!/^assets\/[-a-z0-9]+\.(jpg|png|webp)$/.test(ex.image))||typeof ex.body!=='boolean'||!Array.isArray(ex.blocks)||ex.blocks.length>10)throw Error('Ejercicio inválido');for(const b of ex.blocks)if(!b||!Plan.BLOCK_TYPES.includes(b.type)||!Number.isInteger(b.sets)||b.sets<1||b.sets>20||typeof b.reps!=='string'||b.reps.length>80)throw Error('Series inválidas');}}
 };
 window.addEventListener('DOMContentLoaded',()=>{if(readError)status('No se pudo recuperar el registro local. Importa una copia desde Progreso.');});
})();
