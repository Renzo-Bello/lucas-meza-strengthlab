'use strict';
const DAY_MS=86400000;
const dayNumber=value=>Date.parse(value+'T00:00:00Z')/DAY_MS;
const addDays=(value,n)=>new Date((dayNumber(value)+n)*DAY_MS).toISOString().slice(0,10);
function programStart(){return state.programStart || PROGRAM_CALENDAR.firstWeekStart;}
const lastReportIndex=PROGRAM_CALENDAR.totalWeeks-PROGRAM_CALENDAR.firstWeek;
const weekIndexFor=value=>Math.floor((dayNumber(value)-dayNumber(programStart()))/7);
const monthIndexFor=index=>Math.floor(index/PROGRAM_CALENDAR.weeksPerMonth);
let reportIndex=Math.max(0,Math.min(lastReportIndex,weekIndexFor(today())));
function weekInfo(index){
 const start=addDays(programStart(),index*7);
 return {start,end:addDays(start,6),month:PROGRAM_CALENDAR.firstMonth+monthIndexFor(index),week:PROGRAM_CALENDAR.firstWeek+index};
}
function periodLabel(w){return `Mes ${w.month} · Semana ${w.week} de ${PROGRAM_CALENDAR.totalWeeks}`;}
function weekSessions(index){const w=weekInfo(index);return recordedSessions().filter(s=>s.date>=w.start&&s.date<=w.end);}
function periodForDate(value){
 const i=weekIndexFor(value);
 if(i<0)return 'Antes del inicio del registro en la app';
 if(i>lastReportIndex)return `Bloque de ${PROGRAM_CALENDAR.totalWeeks} semanas finalizado`;
 return periodLabel(weekInfo(i));
}
function updatePeriodCaption(){
 $('session-period').textContent=periodForDate(date);
 $('current-period').textContent=periodForDate(today());
}
function renderReportControls(){
 $('program-start').value=programStart();
 const activeMonth=monthIndexFor(reportIndex);
 document.querySelectorAll('[data-month]').forEach(b=>{const active=Number(b.dataset.month)===activeMonth;b.classList.toggle('active',active);b.setAttribute('aria-pressed',active);});
 const base=activeMonth*PROGRAM_CALENDAR.weeksPerMonth;
 const count=Math.min(PROGRAM_CALENDAR.weeksPerMonth,lastReportIndex-base+1);
 $('report-weeks').innerHTML=Array.from({length:count},(_,n)=>{const i=base+n,w=weekInfo(i),finished=weekSessions(i).filter(s=>s.finished).length;return `<button data-week="${i}" class="week ${i===reportIndex?'active':''}" aria-pressed="${i===reportIndex}"><span>Semana ${w.week}</span><small>${w.start.slice(8)}/${w.start.slice(5,7)} — ${w.end.slice(8)}/${w.end.slice(5,7)}</small><i>${finished} ${finished===1?'sesión':'sesiones'}</i></button>`;}).join('');
 $('report-weeks').querySelectorAll('button').forEach(b=>b.onclick=()=>selectWeek(Number(b.dataset.week)));
 const w=weekInfo(reportIndex);$('report-range').textContent=`${pretty(w.start)} — ${pretty(w.end)}`;
}
function selectWeek(index){reportIndex=index;renderReportControls();$('report-output').innerHTML='<div class="empty">Genera el reporte de la semana seleccionada.</div>';}
document.querySelectorAll('[data-month]').forEach(b=>b.onclick=()=>selectWeek(Number(b.dataset.month)*PROGRAM_CALENDAR.weeksPerMonth));
$('program-start').onchange=()=>{const value=$('program-start').value;if(!value||!Number.isFinite(dayNumber(value))){$('program-start').value=programStart();return;}window.Cloud.saveStart(value).then(ok=>{if(ok){state.programStart=value;Plan.refreshEmptySessions(state);persist();render();selectWeek(reportIndex);}else $('program-start').value=programStart();});};
function weekMaximum(sessions,id){const values=sessions.flatMap(s=>s.entries[id]||[]).filter(v=>v?.done&&v.kg!=='').map(v=>Number(v.kg));return values.length?Math.max(...values):null;}
function reportRows(sessions){
 const rows=[];
 for(const s of sessions){
  const details={date:s.date,day:s.day,sessionKey:sessionKey(s)};
  const swaps=sessionSwaps(s,baseRoutineFor(s));
  for(const ex of routineFor(s).exercises){
   const swap=swaps.find(item=>item.id===ex.id);
   setsFor(ex).forEach((set,i)=>{
    const v=s.entries[ex.id]?.[i];
    if(v&&(v.kg!==''||v.reps!==''||(v.rpe??'')!==''||v.done)){
     rows.push({...details,name:ex.name,bodyWeight:ex.body?state.bodyWeights[s.date]:undefined,index:i+1,type:set.type,target:set.reps,
      kg:v.kg,reps:v.reps,targetRpe:recordIntensity(ex.targetRpe?.[i]),actualRpe:recordIntensity(v.rpe),done:v.done,body:ex.body,swap});
    }
   });
  }
 }
 return rows;
}
function generateReport(){
 fillExerciseSelect();
 const w=weekInfo(reportIndex),list=weekSessions(reportIndex),prev=reportIndex?weekSessions(reportIndex-1):[],rows=reportRows(list),done=list.filter(s=>s.finished).length,series=rows.filter(r=>r.done).length;
 const comparisons=uniqueExercises.map(ex=>({ex,current:weekMaximum(list,ex.id),previous:weekMaximum(prev,ex.id)})).filter(x=>x.current!==null);
 const swaps=list.flatMap(s=>sessionSwaps(s,baseRoutineFor(s)).map(swap=>({...swap,date:s.date,day:s.day})));
 const currentWeek=list.filter(s=>s.routineRevision===Plan.REVISION);
 const table=()=>list.flatMap(s=>{const selected=rows.filter(r=>r.sessionKey===sessionKey(s));return selected.length?[`<div class="report-session"><div class="report-session-title"><h4>Día ${s.day+1} · ${escapeHTML(routineFor(s).name)}</h4><span>${pretty(s.date)} · ${s.finished?'Completada':'En curso'}</span></div><div class="table-scroll"><table><thead><tr><th>Ejercicio</th><th>Serie / bloque</th><th>Repeticiones objetivo</th><th>Kg</th><th>Reps</th><th>RPE pautado</th><th>RPE real</th><th>Estado</th></tr></thead><tbody>${selected.map(r=>`<tr><td>${escapeHTML(r.name)}${r.body?'<small>Carga externa ± kg'+(r.bodyWeight?' · Peso corporal '+fmt(r.bodyWeight)+' kg':'')+'</small>':''}${r.swap?`<small>${swapSummary(r.swap.original,r.swap.reason)}</small>`:''}</td><td>${r.index} · ${escapeHTML(r.type)}</td><td>${escapeHTML(r.target)}</td><td>${r.kg===''?'—':fmt(r.kg)}</td><td>${r.reps===''?'—':fmt(r.reps)}</td><td>${escapeHTML(r.targetRpe||'—')}</td><td>${escapeHTML(r.actualRpe||'—')}</td><td>${r.done?'✓ Hecha':r.skipped?'Omitida por molestias':'Pendiente'}</td></tr>`).join('')}</tbody></table></div></div>`]:[];}).join('');
 $('report-output').innerHTML=`<div class="report-actions"><span class="mono">REPORTE GENERADO</span><div><button id="report-csv" class="quiet" ${rows.length?'':'disabled'}>Descargar CSV</button><button id="report-pdf" class="primary">Descargar PDF ↓</button><button id="share-pdf" class="quiet">Compartir PDF ↗</button></div></div><article class="report-paper" id="print-report"><div class="report-heading"><div><p class="eyebrow">STRENGTHLAB · REPORTE SEMANAL</p><h2>${escapeHTML(PROFILE.name)}</h2></div><div><strong>${periodLabel(w)}</strong><p>${pretty(w.start)} — ${pretty(w.end)}</p></div></div><div class="report-summary"><div><b>${done}</b><span>Sesiones completas</span></div><div><b>${series}</b><span>Series completadas</span></div><div><b>${new Set(currentWeek.filter(s=>completedCount(s)>0).map(s=>s.day)).size} / ${ROUTINE.length}</b><span>Días de rutina registrados</span></div></div><div class="report-day-status">${ROUTINE.map((d,i)=>{const found=currentWeek.filter(s=>s.day===i);return `<span><b>Día ${i+1}</b> ${found.some(s=>s.finished)?'Completado':found.length?'En curso':'Sin registro'}</span>`;}).join('')}</div>${list.length?`${comparisons.length?`<h3>Cargas máximas</h3><p class="report-note">Solo series completadas. Comparación con la semana anterior del programa; en ejercicios con peso corporal se muestra la carga externa (asistencia en negativo).</p><div class="table-scroll"><table><thead><tr><th>Ejercicio</th><th>Esta semana</th><th>Anterior</th><th>Cambio</th></tr></thead><tbody>${comparisons.map(({ex,current,previous})=>`<tr><td>${escapeHTML(exerciseHistoryLabel(ex))}</td><td>${fmt(current)} kg</td><td>${previous===null?'—':fmt(previous)+' kg'}</td><td>${previous===null?'Sin comparación':(current-previous>0?'+':'')+fmt(current-previous)+' kg'}</td></tr>`).join('')}</tbody></table></div>`:''}${swaps.length?`<h3>Cambios de ejercicio</h3><div class="table-scroll"><table><thead><tr><th>Fecha</th><th>Ejercicio pautado</th><th>Cambio</th><th>Motivo</th></tr></thead><tbody>${swaps.map(x=>`<tr><td>${pretty(x.date)}</td><td>${escapeHTML(x.original)}</td><td>${escapeHTML(x.name)}</td><td>${escapeHTML(x.reason||'—')}</td></tr>`).join('')}</tbody></table></div>`:''}<h3>Detalle por sesión</h3>${table()}`:'<div class="report-empty">Sin registros para esta semana.</div>'}<p class="report-note report-end">Generado el ${pretty(today())}. Los campos «—» no fueron registrados. Datos del registro de entrenamiento.</p></article>`;
 const buildPDF=()=>{
  if(!window.jspdf){toast('No se pudo cargar el generador de PDF. Recarga la página.');return;}
  const pdf=new window.jspdf.jsPDF();
  const clean=s=>String(s).replace(/[–—]/g,'-').replace(/✓/g,'');
  pdf.setFont('helvetica','bold');pdf.setFontSize(10);pdf.setTextColor(145,113,60);pdf.text('STRENGTHLAB',14,18);
  pdf.setTextColor(25);pdf.setFontSize(24);pdf.text(PROFILE.name,14,32);
  pdf.setFont('helvetica','normal');pdf.setFontSize(11);pdf.text(periodLabel(w),14,42);
  pdf.setTextColor(90);pdf.setFontSize(9);pdf.text(clean(`${pretty(w.start)} — ${pretty(w.end)}`),14,49);
  pdf.text(`${done} sesiones completas  /  ${series} series completadas`,14,59);
  let y=69;
  const options={theme:'grid',styles:{font:'helvetica',fontSize:8,cellPadding:3,lineColor:[225,225,225],lineWidth:.1},headStyles:{fillColor:[31,29,26],textColor:[255,255,255]},alternateRowStyles:{fillColor:[249,247,243]},margin:{left:14,right:14,top:16,bottom:18}};
  if(comparisons.length){pdf.setTextColor(25);pdf.setFontSize(12);pdf.text('Cargas máximas · kg',14,y);pdf.autoTable({...options,startY:y+5,head:[['Ejercicio','Esta semana','Anterior','Cambio']],body:comparisons.map(({ex,current,previous})=>[exerciseHistoryLabel(ex),fmt(current),previous===null?'-':fmt(previous),previous===null?'-':(current>previous?'+':'')+fmt(current-previous)])});y=pdf.lastAutoTable.finalY+12;}
  if(swaps.length){if(y>240){pdf.addPage();y=22;}pdf.setTextColor(25);pdf.setFontSize(12);pdf.text('Cambios de ejercicio',14,y);pdf.autoTable({...options,startY:y+5,head:[['Fecha / Día','Ejercicio pautado','Cambio','Motivo']],body:swaps.map(x=>[x.date+' / D'+(x.day+1),clean(x.original),clean(x.name),x.reason||'-'])});y=pdf.lastAutoTable.finalY+12;}
  if(rows.length){if(y>240){pdf.addPage();y=22;}pdf.setTextColor(25);pdf.setFontSize(12);pdf.text('Detalle por sesión',14,y);pdf.autoTable({...options,startY:y+5,head:[['Fecha / Día','Ejercicio','Serie / Bloque','Repeticiones objetivo','Kg','Reps','RPE pautado','RPE real','Estado']],body:rows.map(r=>[r.date+' / D'+(r.day+1),r.name+(r.body?' (carga externa'+(r.bodyWeight?', PC '+fmt(r.bodyWeight)+' kg':'')+')':''),r.index+' / '+r.type,clean(r.target),r.kg===''?'-':fmt(r.kg),r.reps===''?'-':fmt(r.reps),r.targetRpe||'-',r.actualRpe||'-',r.done?'Hecha':r.skipped?'Omitida por molestias':'Pendiente'])});}
  else{pdf.setFontSize(11);pdf.text('Sin registros para esta semana.',14,y);}
  const pages=pdf.internal.getNumberOfPages();for(let i=1;i<=pages;i++){pdf.setPage(i);pdf.setFontSize(7);pdf.setTextColor(110);pdf.text('RPE: esfuerzo al terminar la serie. Vacío: sin registrar. Peso corporal: carga externa (+ lastre / - asistencia).',14,285);pdf.text(`${i} / ${pages}`,195,285,{align:'right'});}
  return pdf;
 };
 const pdfName=`${PROFILE.id}-mes-${w.month}-semana-${w.week}.pdf`;
 $('report-pdf').onclick=()=>buildPDF()?.save(pdfName);
 $('share-pdf').onclick=async()=>{
  const pdf=buildPDF();if(!pdf)return;
  const file=new File([pdf.output('blob')],pdfName,{type:'application/pdf'});
  if(navigator.canShare?.({files:[file]})){
   try{await navigator.share({files:[file],title:'Reporte semanal · '+PROFILE.name,text:'Renzo, te comparto mi reporte semanal de entrenamiento.'});}
   catch(error){if(error.name!=='AbortError'){pdf.save(pdfName);toast('PDF descargado. Adjunta el archivo en tu conversación con Renzo.');}}
  }else{pdf.save(pdfName);toast('PDF descargado. Adjunta el archivo en WhatsApp para enviarlo a Renzo.');}
 };
 $('report-csv').onclick=()=>{const values=[['Mes','Semana','Fecha','Día','Ejercicio','Serie','Bloque','Repeticiones objetivo','Kg','Peso corporal (kg)','Reps','RPE pautado','RPE real','Estado','En lugar de','Motivo del cambio'],...rows.map(r=>[w.month,w.week,r.date,r.day+1,r.name,r.index,r.type,r.target,r.kg,r.bodyWeight??'',r.reps,r.targetRpe||'',r.actualRpe||'',r.done?'Hecha':r.skipped?'Omitida por molestias':'Pendiente',r.swap?.original||'',r.swap?.reason||''])];download(`${PROFILE.id}-mes-${w.month}-semana-${w.week}.csv`,'\uFEFF'+values.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(';')).join('\r\n'),'text/csv;charset=utf-8');};
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('report-output').animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:240,easing:'ease-out'});
}
$('generate-report').onclick=generateReport;
updatePeriodCaption();renderReportControls();
// A single navigation marker follows the selected section and adapts on resize.
const nav=document.querySelector('nav'),marker=document.createElement('i');marker.className='nav-marker';nav.appendChild(marker);
function moveMarker(){const active=nav.querySelector('button.active');marker.hidden=!active;if(!active)return;marker.style.width=active.offsetWidth+'px';marker.style.transform=`translateX(${active.offsetLeft}px)`;}
new MutationObserver(moveMarker).observe(nav,{subtree:true,attributes:true,attributeFilter:['class']});new ResizeObserver(moveMarker).observe(nav);document.fonts.ready.then(moveMarker);moveMarker();

