"use strict";
const $=id=>document.getElementById(id),LIMIT=14*1024*1024,MAX_AUDIO=10*1024*1024;
let trustedDevice=null;
let db,assignment,entries=[],rating='',photos=[],audio=null,mediaUrls=[],rec=null,stream=null,recordTimer=null,recording=false,processing=false,exportBlob=null;
let selection={section:'',standard:''},selected=new Set(),rememberedFileName='';
const RATE={standard:['YES','NO','N/A'],information:['INFO','N/A'],rating:['Strongly Agree','Agree','Neutral','Disagree','Strongly Disagree'],star_staff:['STAR','N/A']};
function msg(s,error=false){const p=$('message');p.textContent=s;p.className='show'+(error?' error':'')}
function clearMsg(){$('message').className=''}
function guard(fn){return async(...args)=>{try{await fn(...args)}catch(e){msg(e.message||'Operation failed.',true)}}}
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open('dg-mobile-v1',1);r.onupgradeneeded=()=>{r.result.createObjectStore('assignments',{keyPath:'evaluation.id'});r.result.createObjectStore('captures',{keyPath:'id'})};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function dbOp(store,mode,action){return new Promise((resolve,reject)=>{const t=db.transaction(store,mode),r=action(t.objectStore(store));let value;r.onsuccess=()=>{value=r.result};t.oncomplete=()=>resolve(value);t.onerror=()=>reject(t.error||r.error);t.onabort=()=>reject(t.error||Error('Storage transaction was interrupted.'))})}
const all=s=>dbOp(s,'readonly',o=>o.getAll()),put=(s,v)=>dbOp(s,'readwrite',o=>o.put(v)),del=(s,k)=>dbOp(s,'readwrite',o=>o.delete(k));
function option(value,text){const o=document.createElement('option');o.value=value;o.textContent=text;return o}
function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
function validateAssignment(a){
 if(a?.type!=='dg-assignment'||a.version!==1||!a.evaluation||typeof a.evaluation.id!=='string'||typeof a.evaluation.hotel_name!=='string'||!Array.isArray(a.sections)||!Array.isArray(a.standards)||a.sections.length>100||a.standards.length>2000)throw Error('Select a valid assignment file from DG Workspace.');
 const ids=new Set(a.sections.map(s=>s.id));
 if(a.sections.some(s=>typeof s.id!=='string'||typeof s.name!=='string')||a.standards.some(s=>!ids.has(s.section_id)||typeof s.id!=='string'||typeof s.title!=='string'||!RATE[s.kind]))throw Error('The assignment catalog is invalid.');
}
function hasDraft(){return Boolean($('note').value.trim()||rating||photos.length||audio||recording||processing)}
function setBusy(flag){processing=flag;for(const id of ['save','record','photos','audioFile','section','standard','search','quickCapture','switchAssignment','captureTab','savedTab'])$(id).disabled=flag||recording;$('save').disabled=flag||recording||!validTarget();$('stop').disabled=flag&&!recording}
function totalBytes(){return photos.reduce((s,p)=>s+p.size,0)+(audio?.size||0)}
function clearMediaURLs(){for(const u of mediaUrls)URL.revokeObjectURL(u);mediaUrls=[]}
function renderQuickObservations(){const helper=globalThis.DGQuickObservations,host=$('quickObservationHost');if(!helper||!host)return;if(!selection.standard){host.replaceChildren();host.hidden=true;return}helper.mount(host,{section:selection.section,standard:selection.standard,note:$('note'),open:selection.standard==='@section',canEdit:()=>!recording&&!processing})}
function resetCapture(){clearMediaURLs();photos=[];audio=null;rating='';$('note').value='';$('photos').value='';$('audioFile').value='';$('audioPreview').removeAttribute('src');$('audioPreview').hidden=true;$('removeAudio').hidden=true;$('recordStatus').textContent='No recording';renderMedia();renderRating();renderQuickObservations()}
function generalTarget(){return selection.standard==='@section'}
function validTarget(){return generalTarget()||!!currentStandard()}
function currentStandard(){return assignment?.standards.find(s=>s.id===selection.standard)}
function renderRating(){const s=currentStandard();$('ratings').replaceChildren();if(!s)return;for(const r of RATE[s.kind]){const b=node('button',r==='INFO'?'Information':r==='STAR'?'Select':r);b.type='button';b.className=rating===r?'selected':'';b.setAttribute('aria-pressed',String(rating===r));b.onclick=()=>{if(!recording&&!processing){rating=rating===r?'':r;renderRating()}};$('ratings').append(b)}}
function setStandard(id){selection.standard=id;$('standard').value=id;const s=currentStandard();$('standardTitle').textContent=generalTarget()?'Capture text or voice now; match it to standards on your computer.':s?s.title:'No matching standard';$('photosWrap').hidden=!s?.photo_available;$('ratingWrap').hidden=generalTarget();$('save').disabled=!validTarget();renderRating();renderQuickObservations();const shortcut=$('quickCapture');if(shortcut)shortcut.hidden=!!($('search').value.trim()||generalTarget()||!assignment.standards.some(s=>s.section_id===selection.section&&s.kind==='standard')||!globalThis.DGQuickObservations?.choices(selection.section,'@section')?.length)}
function standards(prefer=''){const q=$('search').value.toLowerCase().trim();const allowGeneral=!q&&assignment.standards.some(s=>s.section_id===selection.section&&s.kind==='standard');const matches=assignment.standards.filter(s=>s.section_id===selection.section&&(!q||(s.number+' '+s.title).toLowerCase().includes(q)));$('standard').replaceChildren(...(allowGeneral?[option('@section','General section note — match later')]:[]),...matches.map(s=>option(s.id,s.number+' · '+s.title)));setStandard(allowGeneral&&prefer==='@section'?'@section':matches.some(s=>s.id===prefer)?prefer:matches[0]?.id||(allowGeneral?'@section':''))}
function renderSections(){ $('section').replaceChildren(...assignment.sections.map(s=>option(s.id,s.name)));selection.section=assignment.sections[0]?.id||'';$('section').value=selection.section;$('search').value='';standards()}
async function loadEntries(){entries=(await all('captures')).filter(e=>e.evaluation_id===assignment.evaluation.id).sort((a,b)=>b.recorded_at.localeCompare(a.recorded_at));$('count').textContent=entries.length;selected=new Set(entries.map(e=>e.id));renderSaved()}
async function activate(a){validateAssignment(a);assignment=a;resetCapture();$('hotelName').textContent=a.evaluation.hotel_name;$('hotelMonth').textContent=a.evaluation.evaluation_month||'';$('setup').hidden=true;$('workspace').hidden=false;renderSections();await loadEntries();showTab('capture');clearMsg()}
async function setup(){const list=await all('assignments');$('existingAssignment').replaceChildren(...list.map(a=>option(a.evaluation.id,a.evaluation.hotel_name+' · '+(a.evaluation.evaluation_month||''))));$('existingWrap').hidden=!list.length;$('workspace').hidden=true;$('setup').hidden=false}
function showTab(name){$('capture').hidden=name!=='capture';$('saved').hidden=name!=='saved';$('captureTab').classList.toggle('active',name==='capture');$('savedTab').classList.toggle('active',name==='saved');if(name==='saved')renderSaved()}
function renderMedia(){
 $('photoList').replaceChildren();for(let i=0;i<photos.length;i++){const p=photos[i],wrap=node('div',undefined,'attachment');const img=node('img');img.src=p.url;img.alt='Attached photo';const b=node('button','×');b.type='button';b.setAttribute('aria-label','Remove photo '+(i+1));b.onclick=()=>{if(recording||processing)return;photos.splice(i,1);URL.revokeObjectURL(p.url);renderMedia()};wrap.append(img,node('span',p.converted?'JPEG copy':'Photo '+(i+1)),b);$('photoList').append(wrap)}
 $('size').textContent=(totalBytes()/1048576).toFixed(1)+' / 14 MB in this capture. Start another capture for more photos.';
}
function previewAudio(){if(!audio)return;const url=URL.createObjectURL(audio.blob);mediaUrls.push(url);$('audioPreview').src=url;$('audioPreview').hidden=false;$('removeAudio').hidden=false;$('recordStatus').textContent=(audio.size/1048576).toFixed(2)+' MB recording';renderMedia()}
function validAudio(blob){let mime=blob.type.split(';')[0];if(['audio/x-m4a','audio/m4a','video/mp4'].includes(mime))mime='audio/mp4';if(!['audio/mp4','audio/webm','audio/ogg'].includes(mime))throw Error('Choose a supported M4A, WebM, or Ogg recording.');if(blob.size>MAX_AUDIO||!blob.size||totalBytes()-(audio?.size||0)+blob.size>LIMIT)throw Error('Recording is empty or too large.');return {blob:new Blob([blob],{type:mime}),size:blob.size}}
async function preparePhoto(file){
 if(!file.size)throw Error('Empty photo.');
 let blob=file,converted=false;
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)){
  if(!confirm('This photo format is not supported by the desktop. Create a JPEG copy? Your original in Photos is not changed.'))return null;
  const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;if(canvas.width*canvas.height>60e6)throw Error('Photo is too large to convert. Export a JPEG copy from Photos.');canvas.getContext('2d').drawImage(img,0,0);blob=await new Promise((r,j)=>canvas.toBlob(b=>b?r(b):j(Error('Could not create JPEG.')),'image/jpeg',.94));converted=true}finally{URL.revokeObjectURL(url)}
 }
 if(blob.size+totalBytes()>LIMIT)throw Error('This capture exceeds 14 MB. Save it and add the remaining photos in another capture.');
 const url=URL.createObjectURL(blob);mediaUrls.push(url);return {blob,size:blob.size,url,converted}
}
function stopTracks(){clearTimeout(recordTimer);if(stream)stream.getTracks().forEach(t=>t.stop());stream=null}
function finishRecording(){if(rec?.state==='recording')rec.stop()}
async function startRecording(){
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('Microphone not available. Open the installed HTTPS app, or choose a recording file.');
 if(audio&&!confirm('Replace the current unsaved recording?'))return;
 setBusy(true);
 try{stream=await navigator.mediaDevices.getUserMedia({audio:true});const type=['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg'].find(t=>MediaRecorder.isTypeSupported(t));if(!type)throw Error('No supported recording format. Use a recording file.');const chunks=[];let bytes=0;rec=new MediaRecorder(stream,{mimeType:type});rec.ondataavailable=e=>{if(e.data.size){chunks.push(e.data);bytes+=e.data.size;if(bytes>MAX_AUDIO)finishRecording()}};
 rec.onerror=()=>{stopTracks();recording=false;setBusy(false);$('record').hidden=false;$('stop').hidden=true;msg('Recording failed. Try again.',true)};
 rec.onstop=()=>{stopTracks();recording=false;setBusy(false);$('record').hidden=false;$('stop').hidden=true;try{audio=validAudio(new Blob(chunks,{type:rec.mimeType||type}));previewAudio();msg('Recording ready. Save your capture.')}catch(e){msg(e.message,true)}};
 rec.start(1000);recording=true;setBusy(false);$('record').hidden=true;$('stop').hidden=false;$('recordStatus').textContent='Recording…';recordTimer=setTimeout(finishRecording,5*60*1000)
 }catch(e){stopTracks();recording=false;setBusy(false);throw e}
}
function renderTrusted(){const enabled=!!trustedDevice;$('trustedTransfer').hidden=!enabled;$('trustedCode').textContent=enabled?'Trusted desktop · '+DGPack.shortCode(trustedDevice):'';$('exportPasswords').hidden=enabled&&$('useTrusted').checked}
async function acceptPairing(a){if(!a.trusted_device)return;const descriptor=a.trusted_device;await DGPack.publicKey(descriptor);if(trustedDevice?.key_id===descriptor.key_id)return;if(!confirm('Trust this desktop? Compare code '+DGPack.shortCode(descriptor)+' with your computer before confirming.'))return;await DGPack.trustStore('phone',descriptor);trustedDevice=descriptor;$('useTrusted').checked=true;renderTrusted()}
$('useTrusted').onchange=renderTrusted;
$('forgetTrusted').onclick=guard(async()=>{if(!trustedDevice||!confirm('Forget the paired desktop? Your saved captures remain on this phone. You can export with a passphrase or pair again later.'))return;await DGPack.trustStore('phone',null);trustedDevice=null;renderTrusted();msg('Trusted desktop forgotten. Passphrase transfers are available.')});
function renderSaved(){renderTrusted();
 $('captureList').replaceChildren();if(!entries.length){$('captureList').append(node('p','No captures yet.','hint'))}
 for(const e of entries){const card=node('article',undefined,'entry'),label=node('label'),checkbox=node('input');checkbox.type='checkbox';checkbox.checked=selected.has(e.id);checkbox.onchange=()=>checkbox.checked?selected.add(e.id):selected.delete(e.id);const body=node('div');const st=assignment.standards.find(s=>s.id===e.standard_id);body.append(node('strong',(e.version===2?(assignment.sections.find(s=>s.id===e.section_id)?.name||e.section_id)+' · General section note':st?st.number+' · '+st.title:e.standard_id)),node('small',e.recorded_at.replace('T',' ').slice(0,16)+(e.rating?' · '+e.rating:'')+' · '+e.photos.length+' photo(s)'+(e.audio?' · Voice':'')));if(e.note)body.append(node('p',e.note));label.append(checkbox,body);const actions=node('div',undefined,'entry-actions'),remove=node('button','Delete local capture','quiet danger');remove.onclick=guard(async()=>{if(!confirm('Delete this capture from this phone? Only delete after the desktop confirms import, or if you no longer need it.'))return;await del('captures',e.id);await loadEntries();msg('Local capture deleted.');});actions.append(remove);card.append(label,actions);$('captureList').append(card)}
}
async function saveCapture(){
 const s=currentStandard();if(!validTarget()||recording||processing)return;if(generalTarget()&&(rating||photos.length))throw Error('Choose a specific standard for ratings or photos.');if(!hasDraft())throw Error('Enter a rating, observation, photo, or recording.');
 setBusy(true);
 try{const value={version:generalTarget()?2:1,id:DGPack.id(),evaluation_id:assignment.evaluation.id,standard_id:s?.id||'',...(generalTarget()?{section_id:selection.section}:{}),rating,note:$('note').value.trim(),recorded_at:new Date().toISOString(),photos:[],audio:null};
 for(const p of photos)value.photos.push({...await DGPack.media(p.blob),converted:p.converted});
 if(audio)value.audio=await DGPack.media(audio.blob);
 await put('captures',value);resetCapture();await loadEntries();msg('Capture saved on this iPhone.');}
 finally{setBusy(false)}
}
async function createTransfer(){
 if(!selected.size)throw Error('Select at least one saved capture.');const paired=trustedDevice&&$('useTrusted').checked,p=$('exportPass').value;if(!paired&&p!==$('exportConfirm').value)throw Error('Passphrases do not match.');
 $('export').disabled=true;$('fileReady').hidden=true;exportBlob=null;
 try{const bundle={type:'dg-captures',version:1,evaluation_id:assignment.evaluation.id,captures:entries.filter(e=>selected.has(e.id))};exportBlob=paired?await DGPack.sealTrusted(bundle,trustedDevice):await DGPack.seal(bundle,p);rememberedFileName='DG-captures-'+new Date().toISOString().slice(0,10)+'-'+DGPack.id().slice(0,8)+'.dgpack';$('exportPass').value='';$('exportConfirm').value='';$('fileReady').hidden=false;msg('Encrypted transfer created. Save it before leaving.')}
 finally{$('export').disabled=false}
}
$('openAssignment').onclick=guard(async()=>{const b=$('openAssignment');b.disabled=true;try{const a=await DGPack.open($('assignmentFile').files[0],$('assignmentPass').value);validateAssignment(a);let pairingError='';if(a.trusted_device){try{await acceptPairing(a)}catch(e){pairingError='Assignment opened without new pairing: '+e.message}delete a.trusted_device}await put('assignments',a);$('assignmentPass').value='';$('assignmentFile').value='';await activate(a);if(pairingError)msg(pairingError,true)}finally{b.disabled=false}});
$('resumeAssignment').onclick=guard(async()=>{const a=(await all('assignments')).find(a=>a.evaluation.id===$('existingAssignment').value);await activate(a)});
$('switchAssignment').onclick=guard(async()=>{if(recording||processing)return;if(hasDraft()&&!confirm('Discard the unsaved capture?'))return;resetCapture();await setup()});
$('captureTab').onclick=()=>showTab('capture');$('savedTab').onclick=()=>{if(!recording&&!processing){showTab('saved');clearMsg()}};
$('section').onchange=()=>{if(hasDraft()&&!confirm('Discard the unsaved capture and change section?')){$('section').value=selection.section;return}resetCapture();selection.section=$('section').value;$('search').value='';standards()};
$('standard').onchange=()=>{if(hasDraft()&&!confirm('Discard the unsaved capture and change standard?')){$('standard').value=selection.standard;return}const id=$('standard').value;resetCapture();setStandard(id)};
$('quickCapture').onclick=()=>{if(recording||processing)return;if(hasDraft()){msg('Save your current capture before starting a quick section note.',true);return}$('search').value='';standards('@section')};
$('search').oninput=()=>{if(hasDraft()){$('search').value='';msg('Save your current capture before searching for another standard.',true);return}standards(selection.standard)};
$('photos').onchange=guard(async()=>{setBusy(true);try{for(const file of $('photos').files){if(photos.length>=12)throw Error('Save this capture before adding more photos.');const p=await preparePhoto(file);if(p)photos.push(p)}renderMedia()}finally{$('photos').value='';setBusy(false);renderMedia()}});
$('audioFile').onchange=guard(()=>{const f=$('audioFile').files[0];if(f){audio=validAudio(f);previewAudio()}$('audioFile').value=''});
$('record').onclick=guard(startRecording);$('stop').onclick=finishRecording;$('removeAudio').onclick=()=>{if(recording||processing)return;audio=null;$('audioPreview').removeAttribute('src');$('audioPreview').hidden=true;$('removeAudio').hidden=true;$('recordStatus').textContent='No recording';renderMedia()};
$('save').onclick=guard(saveCapture);$('selectAll').onclick=()=>{selected=new Set(selected.size===entries.length?[]:entries.map(e=>e.id));renderSaved()};
$('export').onclick=guard(createTransfer);$('download').onclick=()=>{if(exportBlob)DGPack.download(exportBlob,rememberedFileName)};
$('share').onclick=guard(async()=>{if(!exportBlob)return;const file=new File([exportBlob],rememberedFileName,{type:'application/octet-stream'});if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:'DG Workspace encrypted transfer'})}catch(e){if(e.name!=='AbortError')throw e}}else DGPack.download(exportBlob,rememberedFileName)});
window.addEventListener('pagehide',()=>{if(recording)finishRecording();stopTracks()});
window.addEventListener('beforeunload',e=>{if(hasDraft()){e.preventDefault();e.returnValue=''}});
async function init(){db=await openDB();try{const d=await DGPack.trustStore('phone');if(d){await DGPack.publicKey(d);trustedDevice=d;$('useTrusted').checked=true}}catch(_){}renderTrusted();await setup();if('serviceWorker' in navigator){try{await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready;const cached=await caches.match('./crypto.js',{cacheName:'dg-mobile-shell-v4'});if(!cached){$('offlineStatus').textContent='Update pending';msg('Close and reopen the app online to finish the offline update.');return}$('offlineStatus').textContent='Offline ready · v4';}catch(_){$('offlineStatus').textContent='Offline cache unavailable';msg('Do not rely on offline use until the app shows Offline ready.',true)}}else $('offlineStatus').textContent='Offline cache unavailable';navigator.storage?.persist?.().catch(()=>{})}
guard(init)();
