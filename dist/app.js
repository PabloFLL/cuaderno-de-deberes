'use strict';
const $ = id => document.getElementById(id);
const icons = {
  sheet:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 14h16M10 9v12"/>',
  chevron:'<path d="m7 10 5 5 5-5"/>', plus:'<path d="M12 5v14M5 12h14"/>',
  group:'<circle cx="9" cy="8" r="3"/><path d="M2 20v-2a7 7 0 0 1 14 0v2M16 5a3 3 0 0 1 0 6m2 3a6 6 0 0 1 4 6"/>',
  book:'<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18m3-12h5"/>',
  cards:'<rect x="8" y="3" width="12" height="16" rx="2"/><path d="m5 7-2 1 2 13 10-1"/>',
  x:'<path d="m6 6 12 12M18 6 6 18"/>', check:'<path d="m4 12 5 5L20 6"/>',
  undo:'<path d="M4 10h10a6 6 0 0 1 0 12M4 10l5-5M4 10l5 5" transform="translate(0 -2)"/>',
  order:'<path d="M3 6h11M3 12h9M3 18h6m9-14v16m-3-3 3 3 3-3"/>',
  chart:'<path d="M4 20V13m7 7V8m7 12V3"/>',arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>'
};
function icon(name){return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg>';}
document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
const storageKey='pasa.cuaderno.v1';
const uid=()=>crypto.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
const newTask=name=>({id:uid(),name,answers:{},history:[]});
function makeGroup(name,names,taskName){
  return {id:uid(),name,students:names.map(name=>({id:uid(),name})),tasks:[newTask(taskName)]};
}
function initial(){
  const group=makeGroup('Clase de ejemplo',['Nora Vidal','Hugo Ferrer','Alba Soler','Mateo Costa','Vega Ríos','Leo Serra'],'Lectura semanal');
  group.demo=true;
  return {groups:[group]};
}
const read=()=>{const raw=localStorage.getItem(storageKey);return raw?JSON.parse(raw):null;};
let data,storageOK=true;
try{data=read() || initial();localStorage.setItem(storageKey,JSON.stringify(data));}
catch{storageOK=false;data=data || initial();}
let selected;
try{selected=JSON.parse(sessionStorage.getItem('pasa.selection')||'{}');}catch{selected={};}
let gid=selected.group,tid=selected.task,view='review',modalType='',messageTimer;
const group=()=>data.groups.find(g=>g.id===gid)||data.groups.find(g=>!g.demo)||data.groups[0];
const task=()=>group().tasks.find(t=>t.id===tid)||group().tasks.at(-1);
const statuses=new Map();
let accountId=null, cloudReady=false, cloudBusy=false;
let cloudRevision=0;
function showSaveState(){
  const local=storageOK?'Guardado en este navegador':'Guardado local no disponible · Descarga el Excel';
  const state=accountId?(cloudBusy?'Guardando en tu cuenta…':'Guardado en tu cuenta'):local;
  $('saveState').textContent=[state,statuses.get(gid)].filter(Boolean).join(' · ');
  document.querySelectorAll('#answers button, #rows select, #newTask, #newGroup, #orderStudents').forEach(button=>button.disabled=cloudBusy);
  $('undo').disabled=cloudBusy || !task().history.length;
}
const number=new Intl.NumberFormat('es-ES',{maximumFractionDigits:2});
const date=new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'long',year:'numeric'});
$('today').textContent=date.format(new Date()).toLocaleUpperCase('es');
function notice(text){$('msg').textContent=text;clearTimeout(messageTimer);messageTimer=setTimeout(()=>$('msg').textContent='',4500);}
function options(el,items,value){el.replaceChildren(...items.map(i=>new Option(i.name,i.id)));el.value=value;}
function tag(type,txt,cls){const el=document.createElement(type);el.textContent=txt;if(cls)el.className=cls;return el;}
function setView(next){view=next;render();}
function render(){
  const g=group(),t=task(),students=g.students,remaining=students.filter(s=>!t.answers[s.id]),n=students.length-remaining.length;
  gid=g.id;tid=t.id;
  try{sessionStorage.setItem('pasa.selection',JSON.stringify({group:gid,task:tid}));}catch{}
  options($('groups'),data.groups,gid);options($('tasks'),g.tasks,tid);
  const review=view==='review';
  $('review').hidden=!review;$('register').hidden=review;
  $('title').replaceChildren(document.createTextNode(review?'Pasar deberes':'Registro de clase'),tag('span','.'));
  $('intro').textContent=review?'Una tarjeta por alumno. Marca y pasa al siguiente.':'Consulta las notas y corrige las respuestas de cada tarea.';
  document.querySelectorAll('nav button').forEach(b=>{if(b.dataset.view===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  $('reviewed').textContent=n;$('total').textContent='de '+students.length+' revisados';
  $('yesCount').textContent=students.filter(s=>t.answers[s.id]==='yes').length;
  $('noCount').textContent=students.filter(s=>t.answers[s.id]==='no').length;
  $('pendingCount').textContent=remaining.length;
  const bar=$('progressbar');bar.firstElementChild.style.width=(100*n/students.length)+'%';bar.setAttribute('aria-valuemax',students.length);bar.setAttribute('aria-valuenow',n);
  $('position').textContent=String(Math.min(n+1,students.length)).padStart(2,'0')+' / '+String(students.length).padStart(2,'0');
  const person=$('person'),s=remaining[0];
  person.replaceChildren();$('answers').hidden=!s;
  if(s){
    const parts=s.name.split(/\s+/), initials=parts[0][0]+(parts.length>1?parts.at(-1)[0]:'');
    person.append(tag('span',initials.toUpperCase(),'avatar'),tag('h2',s.name),tag('p','¿Tiene los deberes?'));
  }else{
    person.append(tag('span','✓','avatar'),tag('h2','Repaso completo.'),tag('p','Has revisado a toda la clase.'));
  }
  $('undo').disabled=!t.history.length;
  $('groupFoot').textContent=g.demo?'Clase de ejemplo · Datos ficticios':g.name+' · '+students.length+' alumnos';
  showSaveState();
  if(!review)renderRows(g,t);
}
function renderRows(g,t){
  const body=$('rows');body.replaceChildren();
  for(const s of g.students){
    const tr=document.createElement('tr'), count=g.tasks.filter(a=>a.answers[s.id]==='yes').length;
    const pending=g.tasks.some(a=>!a.answers[s.id]), control=document.createElement('select');
    control.setAttribute('aria-label','Respuesta de '+s.name);control.dataset.student=s.id;
    control.add(new Option('Pendiente',''));control.add(new Option('Sí','yes'));control.add(new Option('No','no'));control.value=t.answers[s.id]||'';
    const td=document.createElement('td');td.append(control);
    tr.append(tag('td',s.name),td,tag('td',count+' / '+g.tasks.length),tag('td',number.format(10*count/g.tasks.length)+(pending?' *':'')));body.append(tr);
  }
}
function locked(name,action){return navigator.locks?navigator.locks.request(name,action):Promise.resolve().then(action);}
async function change(groupId,edit,afterSave){
  if(accountId)return changeCloud(groupId,edit,afterSave);
  try{
    return await locked('pasa-data',()=>{
      if(accountId)return false;
      if(storageOK)data=read()||data;
      const result=edit(data.groups.find(g=>g.id===groupId),data);
      if(result===false){render();return true;}
      try{localStorage.setItem(storageKey,JSON.stringify(data));storageOK=true;}catch{storageOK=false;notice('El navegador no ha podido guardar. Descarga una copia de Excel.');}
      afterSave?.();render();if(groupId)queueExcel(groupId);return true;
    });
  }catch{notice('No se pudo guardar el cambio. Revisa el registro antes de continuar.');render();}
}
function answer(studentId,value,taskId=tid,groupId=gid,onlyPending=false){
  return change(groupId,g=>{
    const t=g.tasks.find(x=>x.id===taskId),old=t.answers[studentId]||'';
    if(old===value || (onlyPending && old))return false;
    t.history.push({studentId,old});
    if(value)t.answers[studentId]=value;else delete t.answers[studentId];
  });
}
function mark(value){const s=group().students.find(s=>!task().answers[s.id]);if(s)answer(s.id,value,tid,gid,true);}
function undo(){
  const taskId=tid, previous=task().history.at(-1), length=task().history.length;
  if(!previous)return;
  change(gid,g=>{
    const t=g.tasks.find(x=>x.id===taskId),last=t.history.at(-1);
    if(t.history.length!==length || last.studentId!==previous.studentId || last.old!==previous.old)return false;
    t.history.pop();
    if(last.old)t.answers[last.studentId]=last.old;else delete t.answers[last.studentId];
  });
}
document.querySelectorAll('[data-answer]').forEach(b=>b.onclick=()=>mark(b.dataset.answer));
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));
document.querySelector('.brand').onclick=e=>{e.preventDefault();setView('review');};
$('groups').onchange=e=>{gid=e.target.value;tid=null;render();checkLink(gid);};
$('tasks').onchange=e=>{tid=e.target.value;render();};
$('undo').onclick=undo;
$('rows').onchange=e=>{if(e.target.dataset.student)answer(e.target.dataset.student,e.target.value);};
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||$('notebook').hidden||view!=='review'||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();mark(e.key==='ArrowRight'?'yes':'no');}
});
window.addEventListener('storage',e=>{if(!accountId&&e.key===storageKey&&e.newValue){try{data=JSON.parse(e.newValue);render();}catch{}}});
function dialog(type,title,content,actions){
  modalType=type;$('dialogTitle').textContent=title;$('fields').innerHTML=content;$('dialogActions').innerHTML=actions;$('modal').showModal();
}
$('close').onclick=()=>$('modal').close();
$('newGroup').onclick=()=>dialog('group','Crear clase','<label for="name">Nombre de la clase</label><input id="name" required maxlength="70" placeholder="Por ejemplo, 2.º B"><label for="names">Alumnos · uno por línea</label><textarea id="names" required rows="5" placeholder="Nombre y apellidos"></textarea><label for="first">Primera tarea</label><input id="first" required maxlength="100" placeholder="Por ejemplo, Ejercicios de fracciones">','<button class="dark">Crear y empezar</button>');
$('newTask').onclick=()=>dialog('task','Nueva tarea','<p id="forClass"></p><label for="name">Nombre de la tarea</label><input id="name" required maxlength="100" placeholder="Por ejemplo, Lectura del capítulo 3">','<button class="dark">Empezar repaso</button>');
$('newTask').addEventListener('click',()=>{$('forClass').textContent='Se asignará a los '+group().students.length+' alumnos de '+group().name+'.';});

let seatingOrder;
let savingOrder = false;
const sameOrder = (left, right) => left.length === right.length && left.every((id, i) => id === right[i]);

$('orderStudents').onclick = () => {
  const { id, name, students } = group();
  seatingOrder = { groupId: id, original: students.map(student => student.id), draft: [...students] };
  dialog('order', 'Orden de clase',
    '<p id="orderHelp"></p><ol id="seatList" class="seat-list" aria-label="Alumnos en orden de repaso"></ol><p id="orderFeedback" role="status"></p>',
    '<button class="dark" id="saveOrder" type="submit">Guardar orden</button>');
  $('orderHelp').textContent = name + ' · Usa las flechas o elige un número para mover a un alumno.';
  renderSeatList();
};

function renderSeatList(focusIndex, focusControl) {
  const { original, draft } = seatingOrder;
  const list = $('seatList');
  list.replaceChildren(...draft.map((student, index) => {
    const row = tag('li', '', 'seat-row');
    const position = document.createElement('select');
    position.className = 'seat-position';
    position.setAttribute('aria-label', 'Posición de ' + student.name);
    for (let i = 0; i < draft.length; i++) position.add(new Option(i + 1, i));
    position.value = index;
    position.onchange = () => moveStudent(index, Number(position.value), 0);

    const name = tag('span', student.name, 'seat-name');
    const up = tag('button', '↑', 'seat-arrow');
    const down = tag('button', '↓', 'seat-arrow');
    up.type = down.type = 'button';
    up.setAttribute('aria-label', 'Subir a ' + student.name);
    down.setAttribute('aria-label', 'Bajar a ' + student.name);
    up.disabled = index === 0;
    down.disabled = index === draft.length - 1;
    up.onclick = () => moveStudent(index, index - 1, 2);
    down.onclick = () => moveStudent(index, index + 1, 3);
    row.append(position, name, up, down);
    return row;
  }));
  $('saveOrder').disabled = sameOrder(original, draft.map(student => student.id));
  if (focusIndex === undefined) return;
  const row = list.children[focusIndex];
  const control = row.children[focusControl];
  (control.disabled ? row.firstElementChild : control).focus();
}

function moveStudent(from, to, focusControl) {
  const { draft } = seatingOrder;
  const [student] = draft.splice(from, 1);
  draft.splice(to, 0, student);
  renderSeatList(to, focusControl);
  $('orderFeedback').textContent = student.name + ' · Posición ' + (to + 1) + ' de ' + draft.length;
}

async function saveSeatingOrder() {
  if (savingOrder || $('saveOrder').disabled) return;
  const { groupId, original, draft } = seatingOrder;
  const desired = draft.map(student => student.id);
  let latest;
  savingOrder = true;
  $('seatList').inert = true;
  $('saveOrder').disabled = $('close').disabled = true;
  $('orderFeedback').textContent = 'Guardando orden…';
  const saved = await change(groupId, current => {
    const currentIds = current.students.map(student => student.id);
    if (!sameOrder(currentIds, original) && !sameOrder(currentIds, desired)) {
      latest = current.students;
      return false;
    }
    const studentsById = new Map(current.students.map(student => [student.id, student]));
    current.students = desired.map(id => studentsById.get(id));
  });
  savingOrder = false;
  $('close').disabled = false;
  if (modalType !== 'order' || !$('modal').open) return;
  $('seatList').inert = false;
  if (latest) {
    seatingOrder = { groupId, original: latest.map(student => student.id), draft: [...latest] };
    renderSeatList();
    $('orderFeedback').textContent = 'El orden cambió en otro dispositivo. Ya puedes editar el orden más reciente.';
  } else if (saved) {
    $('modal').close();
    notice('Orden de clase guardado.');
  } else {
    $('saveOrder').disabled = false;
    $('orderFeedback').textContent = 'No se ha podido guardar el orden. Vuelve a intentarlo.';
  }
}

$('modal').addEventListener('cancel', event => { if (savingOrder) event.preventDefault(); });
$('form').onsubmit=async e=>{
  e.preventDefault();if(modalType==='excel')return;
  if(modalType==='order'){await saveSeatingOrder();return;}
  const name=$('name').value.trim();if(!name){$('name').focus();return;}
  if(modalType==='group'){
    const names=$('names').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean),first=$('first').value.trim();
    if(!names.length||!first){notice('Escribe al menos un alumno y una tarea.');return;}
    const g=makeGroup(name,names,first);
    if(!await change(null,(_,book)=>{book.groups.push(g);},()=>{gid=g.id;tid=g.tasks[0].id;view='review';}))return;
  }else{
    const t=newTask(name);
    if(!await change(gid,g=>{g.tasks.push(t);},()=>{tid=t.id;view='review';}))return;
  }
  $('modal').close();
};
const supportsLink=typeof window.showSaveFilePicker==='function' && !!window.indexedDB;
let dbPromise;
function handles(){
  if(!dbPromise)dbPromise=new Promise((res,rej)=>{const req=indexedDB.open('pasa-excel',1);req.onupgradeneeded=()=>req.result.createObjectStore('files');req.onsuccess=()=>res(req.result);req.onerror=()=>rej(req.error);});
  return dbPromise;
}
async function fileEntry(id,handle){
  if(accountId)id=accountId+':'+id;
  const db=await handles();
  return new Promise((res,rej)=>{const tx=db.transaction('files',handle?'readwrite':'readonly'),store=tx.objectStore('files');
    const req=handle?store.put(handle,id):store.get(id);tx.oncomplete=()=>res(req.result);tx.onabort=()=>rej(tx.error);tx.onerror=()=>rej(tx.error);
  });
}
function status(id,text){statuses.set(id,text);if(gid===id)showSaveState();}
async function checkLink(id){
  if(!supportsLink)return;
  try{const h=await fileEntry(id);if(h)queueExcel(id);}catch{}
}
function queueExcel(id){
  if(!supportsLink)return Promise.resolve();
  const owner=accountId;
  return locked('pasa-excel-'+(owner||'local')+id,async()=>{
    if(owner!==accountId)return;
    let handle;
    try{
      handle=await fileEntry(id);if(!handle)return;
      if(owner!==accountId)return;
      if(await handle.queryPermission({mode:'readwrite'})!=='granted'){status(id,'Excel pendiente · Pulsa Excel para reanudar');return;}
      if(owner!==accountId)return;
      status(id,'Guardando en Excel…');
      const latest=(!owner&&storageOK?read():null)||data,g=latest.groups.find(x=>x.id===id);
      const writer=await handle.createWritable();await writer.write(buildWorkbook(g));await writer.close();
      status(id,'Guardado en Excel · '+handle.name);
    }catch{if(handle)status(id,'Excel pendiente · Cierra el archivo y reintenta');}
  });
}
function filename(g){return 'Deberes - '+g.name.replace(/[<>:"/\\|?*]/g,'-')+'.xlsx';}
$('excel').onclick=async()=>{
  const id=gid,g=group();
  dialog('excel','Hoja de Excel','<p id="exportInfo"></p><button type="button" id="download" class="fileaction">'+icon('sheet')+' Descargar Excel</button><div id="linkOptions"></div>','');
  $('exportInfo').textContent='El archivo de '+g.name+' incluye todas sus tareas, las respuestas y la nota de cada alumno.';
  $('download').onclick=()=>{const url=URL.createObjectURL(buildWorkbook(group()));const a=document.createElement('a');a.href=url;a.download=filename(g);a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);$('modal').close();};
  const area=$('linkOptions');
  if(!supportsLink){area.append(tag('p','Para actualizar un archivo con cada respuesta, abre la web en una pestaña de Chrome o Edge de escritorio.'));return;}
  let h;try{h=await fileEntry(id);}catch{area.append(tag('p','El guardado automático no está disponible en este navegador.'));return;}
  if(!area.isConnected)return;
  const bind=tag('button',h?'Vincular otro archivo':'Vincular un Excel','fileaction');bind.type='button';area.append(bind,tag('p','Elige un archivo nuevo para esta clase. Pasa lo actualizará con cada respuesta. Mantén el archivo cerrado en Excel durante el repaso.'));
  bind.onclick=async()=>{try{
    const handle=await showSaveFilePicker({suggestedName:filename(g),types:[{description:'Libro de Excel',accept:{'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':['.xlsx']}}]});
    for(const other of data.groups.filter(x=>x.id!==id)){const existing=await fileEntry(other.id);if(existing&&await handle.isSameEntry(existing)){notice('Ese archivo ya está vinculado a otra clase. Elige uno distinto.');return;}}
    await fileEntry(id,handle);await queueExcel(id);$('modal').close();
  }catch(e){if(e.name!=='AbortError')notice('No se pudo vincular el archivo. Puedes descargar una copia.');}};
  if(h){const retry=tag('button','Sincronizar '+h.name,'fileaction');retry.type='button';area.prepend(retry);retry.onclick=async()=>{try{if(await h.requestPermission({mode:'readwrite'})==='granted'){await queueExcel(id);$('modal').close();}else notice('Se necesita permiso de escritura para actualizar el Excel.');}catch{notice('No se pudo acceder al archivo. Puedes vincular otro.');}};}
};
render();
