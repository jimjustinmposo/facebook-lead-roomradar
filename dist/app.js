const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const KEY='roomradar-v1';
const groupName='Electra Street, Rooms,Bedspace,Partition, for kabyan';
const initial={groups:[{id:'electra',name:groupName,url:'https://www.facebook.com/groups/269727370368939/'},{id:'alain',name:'Al AIN ROOM FOR RENT AND PARTITION BED SPACE',url:'https://www.facebook.com/groups/1459731781131644/'}],offer:{area:'',rent:'',type:'Partition',availability:'',details:''},leads:[{id:'seed-1',name:'VioletCaribou311',type:'Partition',area:'Not stated',budget:'',moveIn:'End of December',group:'electra',text:'Am looking for a single partition by the end of the month of december. Really appreciated if you send photos with price.thank you',url:'https://www.facebook.com/groups/269727370368939/posts/2031045734237085/',status:'New',notes:'Observed in your joined group on 1 December 2026. Confirm that the request is still open.',added:'2026-12-01',source:'Post link verified'},{id:'seed-2',name:'Anonymous participant',type:'Room',area:'Electra Park',budget:'',moveIn:'Not stated',group:'electra',text:'Hello, looking for a room near electra park. Specifically near bus stop 184. Please comment your room pictures and contact numbers. Thank you!!!',url:'',status:'New',notes:'Observed in group search on 1 December 2026. Exact post link and date still need verification.',added:'2026-12-01',source:'Seen in group search'},{id:'seed-3',name:'pinoygzz',type:'Room',area:'Tourist Club / Electra / Al Falah',budget:'',moveIn:'Not stated',group:'electra',text:'Looking for regular room or loft bed for 1 person. Preferably not crowded and and Alcohol is prohibited. Around Tourist Club, Electra or Al Falah St',url:'',status:'New',notes:'Observed in group search on 1 December 2026. Exact post link still needs verification. Post also mentioned a flat preference; review the original request.',added:'2026-12-01',source:'Seen in group search'}]};
let db;try{const saved=JSON.parse(localStorage.getItem(KEY));db=saved&&Array.isArray(saved.leads)&&Array.isArray(saved.groups)?saved:structuredClone(initial)}catch{db=structuredClone(initial)}
db.criteria={...RoomCriteria.defaults,...db.criteria};
db.offer={...initial.offer,...db.offer};
if(db.offer.rentMin===undefined)db.offer.rentMin=db.offer.rent||'';
if(db.offer.rentMax===undefined)db.offer.rentMax=db.offer.rent||'';
let statusFilter='all',editing=null,current=null,toastTimer,scanInboxIds=null,replyPoll=null,replySyncing=false;
const sendingLeadIds=new Set();
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function safeFacebook(value){try{const u=new URL(value);return u.protocol==='https:'&&(u.hostname==='facebook.com'||u.hostname.endsWith('.facebook.com'))?u.href:''}catch{return ''}}
function originalPostUrl(value){
  const safe=safeFacebook(value);if(!safe)return '';const u=new URL(safe);u.hostname='www.facebook.com';
  const group=u.pathname.match(/^\/groups\/([^/]+)\/?$/),multi=u.searchParams.get('multi_permalinks');
  if(group&&multi&&/^[a-zA-Z0-9]+$/.test(multi))return `${u.origin}/groups/${group[1]}/posts/${multi}/`;
  if(/\/(?:posts|permalink)\/[^/?]+/.test(u.pathname)||/^\/share\/p\/[^/]+/.test(u.pathname)){u.search='';u.hash='';return u.href}
  if(['/story.php','/permalink.php'].includes(u.pathname)&&u.searchParams.has('story_fbid')){const keep=new URLSearchParams();for(const k of ['story_fbid','id'])if(u.searchParams.has(k))keep.set(k,u.searchParams.get(k));u.search=keep.toString();u.hash='';return u.href}
  return '';
}
function canonical(value){const safe=safeFacebook(value);if(!safe)return '';const u=new URL(safe);u.hostname='www.facebook.com';const keep=new URLSearchParams();if(u.pathname==='/permalink.php'||u.pathname==='/story.php')for(const key of ['story_fbid','id'])if(u.searchParams.has(key))keep.set(key,u.searchParams.get(key));u.search=keep.toString();u.hash='';return u.href.replace(/\/$/,'')}
function toast(s){$('#toast').textContent=s;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3300)}
function save(){try{localStorage.setItem(KEY,JSON.stringify(db));return true}catch{toast('Storage is full or unavailable. Export your leads before closing.');return false}}
function groupFor(l){return db.groups.find(g=>g.id===l.group)}
function visibleInStatus(lead,filter){return !lead.clearedAt&&(filter==='Archived'?Boolean(lead.archivedAt):!lead.archivedAt&&(filter==='all'||lead.status===filter))}
function archiveLead(id){const lead=db.leads.find(l=>l.id===id);if(!lead||lead.clearedAt)return;const restoring=Boolean(lead.archivedAt);lead.archivedAt=restoring?'':new Date().toISOString();save();render();if($('#detail-dialog').open&&current===id)$('#detail-dialog').close();toast(restoring?'Lead restored to inbox':'Lead archived')}
function clearNewLeads(){
  const pending=db.leads.filter(l=>!l.clearedAt&&!l.archivedAt&&l.status==='New');
  if(!pending.length)return 0;
  const previous=pending.map(l=>[l,l.clearedAt,l.clearedScanId]);const clearedAt=new Date().toISOString();
  const scanId=typeof scannerState!=='undefined'?scannerState?.id||'':'';
  for(const lead of pending){lead.clearedAt=clearedAt;lead.clearedScanId=scanId}
  if(!save()){for(const [lead,value,scanId]of previous){lead.clearedAt=value;lead.clearedScanId=scanId}return false}
  render();toast(`${pending.length} New lead${pending.length===1?'':'s'} cleared from the list`);return pending.length;
}
function postAction(lead){const url=originalPostUrl(lead.url);return (url?`<a class="button secondary" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open original post</a>`:'')+`<button class="button secondary" id="locate-original">${url?'Repair post link':'Find original post'}</button>`}
function render(){const areaValue=$('#area-filter').value;const areas=[...new Set(db.leads.filter(l=>!l.clearedAt).map(l=>l.area).filter(a=>a&&a!=='Not stated'))].sort();$('#area-filter').innerHTML='<option value="">All areas</option>'+areas.map(a=>`<option>${esc(a)}</option>`).join('');if(areas.includes(areaValue))$('#area-filter').value=areaValue;
const query=$('#search').value.toLowerCase();const list=db.leads.filter(l=>(scanInboxIds?scanInboxIds.has(l.id):(statusFilter==='Archived'||RoomCriteria.matches(l,db.criteria)))&&visibleInStatus(l,statusFilter)&&(!$('#type-filter').value||l.type===$('#type-filter').value)&&(!$('#area-filter').value||l.area===$('#area-filter').value)&&[l.name,l.area,l.text,groupFor(l)?.name,l.notes].join(' ').toLowerCase().includes(query));
renderCriteriaSummary(list.length);
$('#clear-new').disabled=!db.leads.some(l=>!l.clearedAt&&!l.archivedAt&&l.status==='New');
$('#total').textContent=db.leads.filter(l=>!l.clearedAt).length;$('#nav-count').textContent=db.leads.filter(l=>!l.clearedAt&&!l.archivedAt).length;$('#new-count').textContent=db.leads.filter(l=>!l.clearedAt&&!l.archivedAt&&l.status==='New').length;$('#contacted').textContent=db.leads.filter(l=>!l.clearedAt&&!l.archivedAt&&l.status==='Contacted').length;$('#result-count').textContent=list.length;
$('#cards').innerHTML=list.length?list.map(l=>`<article class="lead"><div class="avatar">${esc(l.name.split(' ').slice(0,2).map(w=>w[0]).join('').toUpperCase())}</div><div><h3>${esc(l.name)} <span class="tag">${esc(l.type)}</span></h3><p>${esc(l.text)}</p><div class="metadata"><span>⌖ <strong>${esc(l.area||'Area not stated')}</strong></span><span>Budget <strong>${l.budget?esc(l.budget)+' AED':'Not stated'}</strong></span><span>Move-in <strong>${esc(l.moveIn||'Not stated')}</strong></span></div><div class="source-line"><span>${esc(groupFor(l)?.name||(l.searchUrl?'Facebook search':'Group not specified'))}</span><span>· ${esc(l.source||'Added manually')}</span></div></div><div class="lead-right"><span class="status ${esc(l.archivedAt?'Archived':l.status)}">${esc(l.archivedAt?'Archived':l.status)}</span><button class="button secondary review" data-review="${esc(l.id)}">Review lead</button><button class="text-button" data-archive="${esc(l.id)}">${l.archivedAt?'Restore':'Archive'}</button></div></article>`).join(''):'<div class="empty"><h3>No requests here yet.</h3><p>Add a request or adjust your filters.</p><button class="button primary" id="empty-add">Add request</button></div>';
$$('[data-review]').forEach(b=>b.onclick=()=>openDetail(b.dataset.review));$$('[data-archive]').forEach(b=>b.onclick=()=>archiveLead(b.dataset.archive));$('#empty-add')?.addEventListener('click',()=>openRequest());renderGroups()}
function view(which){['leads','groups','settings'].forEach(v=>$(`#${v}-view`).hidden=v!==which);$$('.nav').forEach(b=>b.classList.toggle('active',b.dataset.view===which));$('#crumb').textContent={leads:'Lead inbox',groups:'Facebook groups',settings:'Your offer'}[which];if(which==='settings'){for(const [key,value]of Object.entries(db.offer))if($('#offer-form').elements[key])$('#offer-form').elements[key].value=value}window.scrollTo(0,0)}
$$('[data-view]').forEach(b=>b.onclick=()=>view(b.dataset.view));
function renderGroups(){$('#groups-list').innerHTML=db.groups.map(g=>`<article class="group-card"><p class="eyebrow">SAVED SOURCE</p><h2>${esc(g.name)}</h2>${g.lastSynced?`<p class="muted">Synced ${esc(new Date(g.lastSynced).toLocaleString())}</p>`:''}<div class="actions"><a class="button primary" target="_blank" rel="noopener noreferrer" href="${esc(safeFacebook(g.url))}">Open group</a><a class="button secondary" target="_blank" rel="noopener noreferrer" href="${esc(safeFacebook(g.url))}search/?q=looking%20for">Search requests</a></div></article>`).join('');$('#group-select').innerHTML='<option value="">Not specified</option>'+db.groups.map(g=>`<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('')}
function openRequest(id){
  editing=id||null;
  const f=$('#request-form');f.reset();
  $('#form-title').textContent=id?'Edit request':'Add a request';
  if(id){
    const l=db.leads.find(l=>l.id===id);
    for(const key of ['name','type','area','budget','moveIn','text','url','notes','group'])f.elements[key].value=l[key]??'';
    f.elements.postedAt.value=RoomCriteria.toLocalInput(l.postedAt);
  }else f.elements.group.value=db.groups[0]?.id||'';
  $('#request-dialog').showModal();
}
$('#add').onclick=()=>openRequest();
$$('.close-dialog').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('#request-form').onsubmit=e=>{e.preventDefault();const f=e.currentTarget;const values=Object.fromEntries(new FormData(f));for(const k in values)values[k]=values[k].trim();if(values.postedAt){const posted=new Date(values.postedAt);if(!Number.isFinite(posted.getTime())||posted.getTime()>Date.now()){toast('Use a valid posted date and time that is not in the future.');return}values.postedAt=posted.toISOString()}if(!values.text||!values.name){toast('Add the post text and display name.');return}if(values.url&&!safeFacebook(values.url)){toast('Use an HTTPS Facebook post link.');return}const duplicate=db.leads.find(l=>l.id!==editing&&((values.url&&canonical(l.url)===canonical(values.url))||l.text.trim().toLowerCase()===values.text.toLowerCase()));if(duplicate){toast('This request is already in your inbox.');return}if(editing){const l=db.leads.find(l=>l.id===editing);Object.assign(l,values)}else db.leads.unshift({...values,id:crypto.randomUUID(),status:'New',source:'Added manually',added:new Date().toISOString().slice(0,10)});save();render();$('#request-dialog').close();toast(editing?'Request updated':'Request added to your inbox')};
$('#extract').onclick=()=>{const f=$('#request-form'),text=f.elements.text.value;const t=text.toLowerCase();if(!text.trim()){toast('Paste the request first.');return}f.elements.type.value=/partition/.test(t)?'Partition':/bed\s*space|bedspace/.test(t)?'Bedspace':'Room';const locations=[['tourist club','Tourist Club'],['electra park','Electra Park'],['electra','Electra Street'],['al falah','Al Falah'],['alfalah','Al Falah'],['al ain','Al Ain'],['hamdan','Hamdan Street'],['khalidiya','Khalidiya'],['mussafah','Mussafah'],['abu dhabi','Abu Dhabi'],['dubai','Dubai'],['sharjah','Sharjah']];const area=locations.find(([k])=>t.includes(k));if(area)f.elements.area.value=area[1];const budget=text.match(/(?:budget\s*(?:is|of|:)?\s*(?:aed\s*)?|aed\s*)(\d[\d,]*)/i)||text.match(/(\d[\d,]*)\s*(?:aed|dirhams)/i);if(budget)f.elements.budget.value=budget[1].replace(/,/g,'');const timing=text.match(/(?:move[ -]?in|moving|from|by)\s+([^.!\n]{3,65})/i);if(timing)f.elements.moveIn.value=timing[1];toast('Suggestions filled in. Check them before saving.')};
function makeReply(l){
  const o=db.offer,low=o.rentMin??'',high=o.rentMax??'',amount=new Intl.NumberFormat('en-AE');
  const price=low!==''&&high!==''?(Number(low)===Number(high)?'AED '+amount.format(low):'AED '+amount.format(low)+'–'+amount.format(high)):low!==''?'from AED '+amount.format(low):high!==''?'up to AED '+amount.format(high):'';
  const greeting='Kabayan nag hahanap po ba kayo ng partition?';
  if(!o.area&&!price)return `${greeting}\n\nMagkano po ang budget ninyo at kailan po ang lipat? Maaari po akong mag-send ng details.`;
  const paragraphs=[greeting,`May available po akong ${String(o.type||'Partition').toLowerCase()}${o.area?' sa '+o.area:''}${price?' for '+price+' per month':''}.`];
  if(o.availability)paragraphs.push(String(o.availability).trim());
  if(o.details)paragraphs.push(String(o.details).trim());
  paragraphs.push('Gusto po ba ninyo ng photos at more details?');
  return paragraphs.join('\n\n');
}
function openDetail(id){current=id;const l=db.leads.find(l=>l.id===id);if(!l)return;const g=groupFor(l);$('#detail').innerHTML=`<div class="modal-title"><div><p class="eyebrow">REQUEST DETAILS</p><h2>${esc(l.name)}</h2></div><button class="icon-button" id="close-detail" aria-label="Close">×</button></div><div class="detail-text">${esc(l.text)}</div><div class="detail-grid"><div><small>Looking for</small>${esc(l.type)}</div><div><small>Area</small>${esc(l.area||'Not stated')}</div><div><small>Posted</small>${esc(l.postedAt?new Date(l.postedAt).toLocaleString():'Not stated')}</div><div><small>Monthly budget</small>${l.budget?'AED '+esc(l.budget):'Not stated'}</div><div><small>Move-in</small>${esc(l.moveIn||'Not stated')}</div></div><p class="muted">${esc(l.source)} · Collected ${esc(l.added)}<br>${esc(g?.name||'No group specified')}</p><div class="detail-controls"><label>Status<select id="lead-status">${['New','Contacted','Closed'].map(s=>`<option ${s===l.status?'selected':''}>${s}</option>`).join('')}</select></label><button class="button secondary" id="edit-lead">Edit request</button><span id="lead-source-action">${postAction(l)}</span></div><p id="post-link-status" class="muted">${originalPostUrl(l.url)?'Opens the recorded Facebook post.':'A direct post link was not recorded. Find original post will search for this request and try to recover it.'}</p><label>Follow-up notes<textarea id="lead-notes" rows="2">${esc(l.notes)}</textarea></label><button class="text-button" id="save-notes">Save notes</button><div class="reply-box"><h2>Your reply draft</h2><p class="muted">Review your draft below. Send posts it as a comment on this request’s original Facebook post.</p><textarea id="reply-draft" aria-label="Reply draft">${esc(l.replyDraft||makeReply(l))}</textarea><button class="button primary" id="send-reply">Send</button><button class="button secondary" id="copy-reply">Copy reply</button><p id="send-status" class="muted" role="status" aria-live="polite"></p><button class="text-button" id="offer-link">Edit your offer</button></div><div class="modal-actions"><button class="text-button" id="archive-detail">${l.archivedAt?'Restore to inbox':'Archive lead'}</button><button class="text-button delete" id="remove-lead">Remove request</button><button class="button secondary" id="done-detail">Done</button></div>`;
$('#send-reply').onclick=()=>sendReply(id);$('#reply-draft').onchange=()=>{l.replyDraft=$('#reply-draft').value;save()};paintReplyDelivery(l);$('#archive-detail').onclick=()=>archiveLead(id);$('#locate-original')?.addEventListener('click',()=>locateOriginalPost(id));$('#close-detail').onclick=$('#done-detail').onclick=()=>$('#detail-dialog').close();$('#lead-status').onchange=e=>{l.status=e.target.value;save();render();toast('Lead status updated')};$('#save-notes').onclick=()=>{l.notes=$('#lead-notes').value;save();toast('Notes saved')};$('#edit-lead').onclick=()=>{$('#detail-dialog').close();openRequest(id)};$('#offer-link').onclick=()=>{$('#detail-dialog').close();view('settings')};$('#copy-reply').onclick=async()=>{try{await navigator.clipboard.writeText($('#reply-draft').value);toast('Reply copied')}catch{$('#reply-draft').focus();$('#reply-draft').select();toast('Select and copy the reply text.')}};$('#remove-lead').onclick=()=>{if(confirm('Remove this request from your inbox? Export a backup first if you need a copy.')){db.leads=db.leads.filter(v=>v.id!==id);save();render();$('#detail-dialog').close();toast('Request removed')}};$('#detail-dialog').showModal()}
$('#offer-form').onsubmit=e=>{e.preventDefault();const f=e.currentTarget;const offer=Object.fromEntries(new FormData(f));if(offer.rentMin!==''&&offer.rentMax!==''&&Number(offer.rentMin)>Number(offer.rentMax)){f.elements.rentMax.setCustomValidity('Maximum rent must be at least the minimum rent.');f.elements.rentMax.reportValidity();return}db.offer=offer;save();toast('Rental offer saved')};
for(const key of ['rentMin','rentMax'])$('#offer-form').elements[key].oninput=()=>$('#offer-form').elements.rentMax.setCustomValidity('');
$('#add-group').onclick=()=>{$('#group-form').reset();$('#group-dialog').showModal()};$('#group-form').onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.currentTarget));const url=safeFacebook(v.url);if(!url||!new URL(url).pathname.startsWith('/groups/')){toast('Enter an HTTPS Facebook group link.');return}if(db.groups.some(g=>canonical(g.url)===canonical(url))){toast('This group is already saved.');return}const u=new URL(url);u.search='';u.hash='';db.groups.push({id:crypto.randomUUID(),name:v.name.trim(),url:u.href.replace(/\/$/,'')+'/'});save();renderGroups();$('#group-dialog').close();toast('Group saved')};
$$('[data-status]').forEach(b=>b.onclick=()=>{scanInboxIds=null;statusFilter=b.dataset.status;$$('[data-status]').forEach(x=>x.classList.toggle('selected',x===b));render()});['#search','#type-filter','#area-filter'].forEach(s=>$(s).addEventListener(s==='#search'?'input':'change',render));$('#reset').onclick=()=>{scanInboxIds=null;$('#search').value='';$('#type-filter').value='';$('#area-filter').value='';statusFilter='all';$$('[data-status]').forEach(b=>b.classList.toggle('selected',b.dataset.status==='all'));render()};
$('#export').onclick=()=>{const headings=['Name','Type','Area','Budget AED','Move in','Status','Group','Post URL','Request','Notes','Collected','Source','Posted at','Archived at'];const cell=v=>'"'+String(v??'').replace(/^[=+@\-\t\r]/,"'$&").replace(/"/g,'""')+'"';const lines=[headings,...db.leads.filter(l=>!l.clearedAt).map(l=>[l.name,l.type,l.area,l.budget,l.moveIn,l.status,groupFor(l)?.name,l.url,l.text,l.notes,l.added,l.source,l.postedAt,l.archivedAt])];const url=URL.createObjectURL(new Blob(['\uFEFF'+lines.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'}));const a=document.createElement('a');a.href=url;a.download='roomradar-leads-'+new Date().toISOString().slice(0,10)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Lead backup exported')};
function renderCriteriaSummary(count){if(scanInboxIds){$('#criteria-summary').hidden=false;$('#criteria-summary').innerHTML=`<div><strong>Showing this scan’s saved leads</strong><small>${count} in your inbox. Archived and cleared history stay hidden.</small></div><button class="text-button" id="exit-scan-view">Back to full inbox</button>`;$('#exit-scan-view').onclick=()=>{scanInboxIds=null;render()};return}const c=db.criteria;const parts=RoomCriteria.summary(c);const active=c.enabled&&parts.length>0;$('#criteria-open').textContent=active?'Lead criteria · On':'Lead criteria';$('#criteria-summary').hidden=!active;$('#criteria-summary').innerHTML=active?`<div><strong>Saved criteria applied</strong><span>${esc(parts.join(' · '))}</span><small>${count} matching request${count===1?'':'s'} · Unknown details ${c.includeUnknown?'included':'excluded'}</small></div><button class="text-button" id="criteria-pause">Pause criteria</button>`:'';$('#criteria-pause')?.addEventListener('click',()=>{db.criteria.enabled=false;save();render();toast('Criteria paused')})}
function openCriteria(){const f=$('#criteria-form');for(const [key,value] of Object.entries(db.criteria)){const el=f.elements[key];if(el){if(el.type==='checkbox')el.checked=Boolean(value);else el.value=value}}$('#criteria-dialog').showModal()}
$('#criteria-open').onclick=openCriteria;
$('#criteria-form').onsubmit=e=>{e.preventDefault();const f=e.currentTarget;const c={...RoomCriteria.defaults,...Object.fromEntries(new FormData(f)),enabled:f.elements.enabled.checked,includeUnknown:f.elements.includeUnknown.checked};c.keywords=c.keywords.trim();if(c.minPrice!==''&&c.maxPrice!==''&&Number(c.minPrice)>Number(c.maxPrice)){f.elements.maxPrice.setCustomValidity('Maximum price must be at least the minimum price.');f.elements.maxPrice.reportValidity();return}db.criteria=c;save();render();$('#criteria-dialog').close();toast(c.enabled?'Lead criteria saved and applied':'Lead criteria saved')};
$('#criteria-form').elements.maxPrice.oninput=()=>$('#criteria-form').elements.maxPrice.setCustomValidity('');
$('#criteria-form').elements.minPrice.oninput=()=>$('#criteria-form').elements.maxPrice.setCustomValidity('');
$('#criteria-clear').onclick=()=>{db.criteria={...RoomCriteria.defaults};save();render();$('#criteria-dialog').close();toast('Lead criteria cleared')};
render();

let scannerConnected=false,scannerState=null,scannerImportReport=null,scanPoll=null,scannerVersion='',leadScanStarting=false;
const scannerPending=new Map();
function scannerRequest(action,extra={}){return new Promise((resolve,reject)=>{const requestId=crypto.randomUUID();const timer=setTimeout(()=>{scannerPending.delete(requestId);reject(new Error('Scanner extension is not connected in this browser.'))},action==='send-comment'?10000:2000);scannerPending.set(requestId,{resolve,reject,timer});window.postMessage({channel:'roomradar-app',action,requestId,...extra},location.origin)})}
function importScan(scan){
  const before={leads:JSON.parse(JSON.stringify(db.leads)),groups:JSON.parse(JSON.stringify(db.groups))};
  let changed=false;const keys=new Set(db.leads.map(l=>l.url?canonical(l.url):'text:'+l.text.trim().toLowerCase()));const descriptions=new Set(db.leads.map(l=>l.text.trim().toLowerCase()));
  function syncGroup(rawUrl,rawName){
    const safe=safeFacebook(rawUrl);if(!safe)return null;const parsed=new URL(safe);
    if(!/^\/groups\/[^/]+\/?$/.test(parsed.pathname)||/^\/groups\/(feed|joins|discover|create|search|notifications)\/?$/.test(parsed.pathname))return null;
    const url=canonical(safe)+'/';let group=db.groups.find(g=>canonical(g.url)===canonical(url));
    const name=String(rawName||'Facebook group').trim().slice(0,200),syncedAt=scan.startedAt||scan.finishedAt||'';
    if(!group){group={id:crypto.randomUUID(),name,url};db.groups.push(group);changed=true}
    if(rawName&&group.name!==name){group.name=name;changed=true}
    if(syncedAt&&group.lastSynced!==syncedAt){group.lastSynced=syncedAt;changed=true}
    return group;
  }
  for(const raw of Array.isArray(scan.groups)?scan.groups:[])syncGroup(raw.url,raw.name);
  for(const raw of Array.isArray(scan.leads)?scan.leads:[]){
    const isSearch=scan.mode==='search'||scan.mode==='resolve';
    if(isSearch&&(!raw.hasCommentIcon||raw.linkMethod!=='comment'||!originalPostUrl(raw.url)))continue;
    if(typeof raw.text!=='string'||!raw.text.trim()||(isSearch?(!safeFacebook(raw.url)&&!safeFacebook(raw.searchUrl)):!safeFacebook(raw.groupUrl)))continue;
    // Match the criteria captured when this scan started, before persisting.
    // Inbox filters may change independently while a scan is running.
    if(scan.criteria&&scan.mode!=='groups'&&scan.mode!=='resolve'){
      const criteria={...RoomCriteria.defaults,...scan.criteria,enabled:true};
      const at=Number.isFinite(Date.parse(scan.startedAt))?Date.parse(scan.startedAt):Date.now();
      if(!RoomCriteria.matches(raw,criteria,at))continue;
    }
    const text=raw.text.trim().slice(0,3000),url=originalPostUrl(raw.url),key=url?canonical(url):'text:'+text.toLowerCase();
    const known=db.leads.find(l=>(url&&originalPostUrl(l.url)&&canonical(l.url)===canonical(url))||l.text.trim().toLowerCase()===(raw.targetText||text).trim().toLowerCase());
    if(known){
      if(scan.mode==='search'&&known.clearedAt&&!known.archivedAt&&(!known.clearedScanId||known.clearedScanId!==scan.id)){delete known.clearedAt;delete known.clearedScanId;known.status='New';changed=true}
      if(url&&(!originalPostUrl(known.url)||scan.mode==='resolve'||(raw.linkMethod==='comment'&&known.url!==url))){known.url=url;known.linkMethod=raw.linkMethod;known.hasCommentIcon=raw.hasCommentIcon;changed=true;if($('#detail-dialog')?.open&&current===known.id){$('#lead-source-action').innerHTML=postAction(known);$('#locate-original').onclick=()=>locateOriginalPost(known.id);$('#post-link-status').textContent='Original post link recovered. Click Open original post.'}}continue}
    if(scan.mode==='resolve')continue;
    if(keys.has(key)||descriptions.has(text.toLowerCase()))continue;
    const group=isSearch?db.groups.find(g=>canonical(g.url)===canonical(raw.groupUrl)):syncGroup(raw.groupUrl,raw.groupName);if(!isSearch&&!group)continue;
    db.leads.unshift({linkMethod:raw.linkMethod||'',hasCommentIcon:Boolean(raw.hasCommentIcon),id:crypto.randomUUID(),name:String(raw.name||'Unknown author').slice(0,150),text,url,searchUrl:isSearch?safeFacebook(raw.searchUrl):'',group:group?.id||'',type:['Room','Partition','Bedspace'].includes(raw.type)?raw.type:'Room',area:String(raw.area||''),budget:/^\d+$/.test(String(raw.budget))?String(raw.budget):'',moveIn:String(raw.moveIn||''),postedAt:Number.isFinite(Date.parse(raw.postedAt))?new Date(raw.postedAt).toISOString():'',notes:'Imported by browser scan. Verify suggested details and the original request before replying.',status:'New',source:isSearch?'Facebook search · review details':'Browser scan · review details',added:new Date().toISOString().slice(0,10)});keys.add(key);descriptions.add(text.toLowerCase());changed=true;
  }
  if(changed){if(save()===false){db.leads=before.leads;db.groups=before.groups;return false}render()}
  return true;
}
function scanImportSummary(scan,failed=false){
  const report={received:0,inbox:0,archived:0,cleared:0,repeated:0,linkConflicts:0,rejected:0,unsaved:0,leadIds:[],items:[]};
  const seen=new Set();
  for(const raw of Array.isArray(scan?.leads)?scan.leads:[]){
    report.received++;let reason='',lead;
    const text=String(raw.text||'').trim();const url=originalPostUrl(raw.url);
    if(!text||!raw.hasCommentIcon||raw.linkMethod!=='comment'||!url){report.rejected++;reason='Not saved: comment-opened original post link is missing.'}
    else if(scan.mode!=='resolve'&&scan.criteria&&!RoomCriteria.matches(raw,{...RoomCriteria.defaults,...scan.criteria,enabled:true},Date.parse(scan.startedAt)||Date.now())){report.rejected++;reason='Not saved: outside this scan’s criteria.'}
    else{
      lead=db.leads.find(l=>canonical(l.url)===canonical(url)||l.text.trim().toLowerCase()===(raw.targetText||text).trim().toLowerCase());
      if(!lead){report.unsaved++;reason=failed?'Not saved: browser storage could not save.':'Not saved: retry importing this scan.'}
      else if(lead.text.trim().toLowerCase()!==(raw.targetText||text).trim().toLowerCase()&&canonical(lead.url)===canonical(url)){report.linkConflicts++;reason='Not saved: this post link already belongs to a different request.'}
      else if(seen.has(lead.id)){report.repeated++;reason='Repeated result for the same saved request.'}
      else{seen.add(lead.id);report.leadIds.push(lead.id);if(lead.clearedAt){report.cleared++;reason='Cleared after this scan: eligible to return on a later scan.'}else if(lead.archivedAt){report.archived++;reason='Already archived.'}else{report.inbox++;reason='Saved in inbox ('+lead.status+').'}}
    }
    report.items.push({text:text.slice(0,160),reason});
  }
  return report;
}
function scanImportMarkup(){
  const report=scannerImportReport;if(!report)return '';
  const counts=[`${report.inbox} saved in inbox`,report.repeated&&`${report.repeated} repeated results`,report.archived&&`${report.archived} archived`,report.cleared&&`${report.cleared} previously cleared`,report.linkConflicts&&`${report.linkConflicts} conflicting post links`,report.rejected&&`${report.rejected} rejected`,report.unsaved&&`${report.unsaved} not saved`].filter(Boolean).join(' · ');
  return `<p class="notice" role="status">${esc(counts)}</p><details><summary>Collected requests and save status (${report.received})</summary><ul>${report.items.map(item=>`<li><strong>${esc(item.reason)}</strong><p>${esc(item.text)}</p></li>`).join('')}</ul></details>`;
}
function showScanInbox(){
  const report=scannerImportReport;if(!report)return;
  scanInboxIds=new Set(report.leadIds);statusFilter='all';
  for(const id of ['#search','#type-filter','#area-filter'])$(id).value='';
  $$('[data-status]').forEach(b=>b.classList.toggle('selected',b.dataset.status==='all'));
  if($('#scan-dialog').open)$('#scan-dialog').close();view('leads');render();
}
function paintScanner(){
  paintLeadScan();
  paintGroupSync();
  $('#scan-setup').hidden=scannerConnected;$('#scan-controls').hidden=!scannerConnected;
  const needsUpdate=scannerConnected&&!['1.0.6','1.0.7'].includes(scannerVersion);
  $('#scan-update').hidden=!needsUpdate;
  $('#scan-connection').textContent=scannerConnected?`Scanner ${scannerVersion||'1.0.0'} connected.${needsUpdate?' Update to scanner 1.0.7 for original-post links.':' Uses Facebook in this browser.'} Other browsers keep separate saved groups and leads.`:'Scanner setup required. Open RoomRadar in the same browser profile where the extension and your Facebook login are installed. Other browsers keep separate saved data.';
  const s=scannerState,running=s&&['discovering','scanning'].includes(s.status);
  $('#scan-start').disabled=Boolean(running)||needsUpdate;$('#scan-sync').disabled=Boolean(running)||needsUpdate;$('#scan-cancel').hidden=!running;$('#scan-passes').disabled=Boolean(running);$('#scan-report').hidden=!s;
  if(s){$('#scan-message').textContent=s.message||s.status;$('#scan-counts').textContent=`${(s.mode==='search'||s.mode==='resolve')?`${s.completed||0}/${s.queries?.length||0} searches completed · ${s.checked||0} posts checked`:`${s.groups?.length||0} groups discovered · ${s.completed||0} visited`} · ${s.leads?.length||0} matching requests collected`;
    const progress=$('#scan-progress');if((s.mode==='search'||s.mode==='resolve')&&s.queries?.length){progress.max=s.queries.length;progress.value=s.completed||0}else if(s.groups?.length){progress.max=s.groups.length;progress.value=s.completed||0}else progress.removeAttribute('value');
    $('#scan-coverage').textContent=(s.mode==='search'||s.mode==='resolve')?'Searches the Facebook posts visible to your account. Only loaded results are checked; complete Facebook search coverage is not guaranteed.':s.discoveryComplete?'All groups shown in the joined-groups count were discovered. Only loaded posts were checked.':'Group discovery is not yet confirmed complete. Only loaded posts are checked.';
    $('#scan-errors').innerHTML=(s.errors||[]).map(e=>`<li>${esc(e)}</li>`).join('');$('#scan-issues').hidden=!s.errors?.length;
  }
  if(running&&!scanPoll)scanPoll=setInterval(()=>scannerRequest('status').then(handleScanner).catch(()=>{clearInterval(scanPoll);scanPoll=null;scannerConnected=false;paintScanner()}),5000);
  if(!running&&scanPoll){clearInterval(scanPoll);scanPoll=null}
}
function handleScanner(result){if(result.error){toast(result.error);return}scannerConnected=true;if(result.version)scannerVersion=result.version;if(result.scan){scannerState=result.scan;const imported=importScan(result.scan);scannerImportReport=scanImportSummary(result.scan,imported===false)}paintScanner()}
window.addEventListener('message',e=>{if(e.source!==window||e.origin!==location.origin||e.data?.channel!=='roomradar-extension')return;const msg=e.data;if(msg.requestId&&scannerPending.has(msg.requestId)){const pending=scannerPending.get(msg.requestId);clearTimeout(pending.timer);scannerPending.delete(msg.requestId);pending.resolve(msg)}else if(msg.action==='update')handleScanner(msg);else if(msg.action==='delivery-update')applyDelivery(msg.delivery);else if(msg.action==='ready'){scannerVersion=msg.version||'';scannerRequest('status').then(handleScanner).catch(()=>{})}});
async function connectScanner(){try{handleScanner(await scannerRequest('ping'));recoverDeliveries()}catch{scannerConnected=false;paintScanner()}}
function openScanner(){$('#scan-dialog').showModal();connectScanner()}
let groupSyncStarting=false;
function paintGroupSync(){
  const banner=$('#group-sync-status');const s=scannerState;
  const running=Boolean(s&&['discovering','scanning'].includes(s.status));
  for(const id of ['#scan-open','#group-scan-open']){$(id).disabled=groupSyncStarting||running;$(id).textContent=groupSyncStarting?'Connecting…':running?'Collecting groups…':'Scan joined groups'}
  $('#saved-group-count').textContent=`${db.groups.length} saved groups`;
  if((!s||(s.mode==='search'||s.mode==='resolve'))&&!groupSyncStarting){banner.hidden=true;return}
  banner.hidden=false;
  const title=groupSyncStarting?'Getting your joined groups…':running?'Collecting and saving joined groups…':s.status==='error'?'Group sync needs attention':s.discoveryComplete?'Joined groups saved':'Group sync report';
  const message=groupSyncStarting?'Connecting to your Facebook scanner. The group list will save here automatically.':s.message;
  const count=s?.groups?.length||0;
  banner.innerHTML=`<strong>${esc(title)}</strong><p>${esc(message||'')}</p>${!groupSyncStarting?`<small>${count} groups discovered · ${db.groups.length} saved sources${s.discoveryComplete?' · Complete membership list confirmed':s.status==='cancelled'?' · Cancelled':' · Full membership coverage not confirmed'}</small>`:''}<div class="actions"><button class="text-button" id="group-sync-details">${running?'Progress and stop':'Scan details'}</button><button class="text-button" id="group-scan-leads">Scan posts for leads</button></div>`;
  $('#group-sync-details').onclick=openScanner;$('#group-scan-leads').onclick=scanPostsForLeads;
}
async function syncJoinedGroups(){
  if(groupSyncStarting)return;
  view('groups');groupSyncStarting=true;paintGroupSync();
  try{
    const connection=await scannerRequest('ping');
    if(connection.error)throw new Error(connection.error);
    handleScanner(connection);
    if(!scannerVersion||scannerVersion==='1.0.0'){openScanner();return}
    const result=await scannerRequest('start',{mode:'groups'});
    if(result.error)throw new Error(result.error);
    handleScanner(result);
  }catch(e){scannerConnected=false;paintScanner();openScanner();toast(e.message)}
  finally{groupSyncStarting=false;paintGroupSync()}
}
$('#scan-open').onclick=$('#group-scan-open').onclick=syncJoinedGroups;$('#scan-recheck').onclick=connectScanner;
function paintLeadScan(){
  const s=scannerState;const running=Boolean(s&&['discovering','scanning'].includes(s.status));
  for(const id of ['#posts-open','#group-tools-open']){$(id).disabled=leadScanStarting||running;$(id).textContent=leadScanStarting?'Connecting…':running?'Scan running…':id==='#posts-open'?'Scan posts':'Scan posts for leads'}
  const banner=$('#lead-scan-status');
  if(!leadScanStarting&&(!s||s.mode==='groups')){banner.hidden=true;return}
  banner.hidden=false;
  const criteria={...RoomCriteria.defaults,...s?.criteria,enabled:true};
  const at=Number.isFinite(Date.parse(s?.startedAt))?Date.parse(s.startedAt):Date.now();
  const matches=(s?.leads||[]).filter(l=>RoomCriteria.matches(l,criteria,at));
  const ruleSummary=RoomCriteria.summary(criteria).join(' · ')||'All rental requests';
  const title=leadScanStarting?'Opening Facebook search…':running?'Finding matching leads…':s.status==='error'?'Lead search needs attention':'Lead search results';
  banner.innerHTML=`<strong>${esc(title)}</strong><p>${esc(leadScanStarting?'Connecting to your Facebook scanner.':s.message||'')}</p><p class="muted">Scan criteria: ${esc(ruleSummary)} · Unknown details ${criteria.includeUnknown?'included':'excluded'}</p>${!leadScanStarting?`<small>${s.checked||0} posts checked · ${matches.length} match this scan’s criteria · Collected matches are reconciled with your saved history below.</small>`:''}<div class="actions"><button class="text-button" id="lead-scan-inbox">View saved scan leads</button><button class="text-button" id="lead-scan-retry">Retry import</button><button class="text-button" id="lead-scan-details">Progress and details</button><button class="text-button" id="lead-scan-criteria">Edit lead criteria</button></div>`;
  if(scannerImportReport)banner.insertAdjacentHTML('beforeend',scanImportMarkup());
  $('#lead-scan-inbox').onclick=showScanInbox;$('#lead-scan-retry').onclick=()=>scannerRequest('status').then(handleScanner).catch(e=>toast(e.message));
  $('#lead-scan-details').onclick=openScanner;$('#lead-scan-criteria').onclick=openCriteria;
}
async function scanPostsForLeads(){
  if(leadScanStarting||groupSyncStarting)return;
  if($('#scan-dialog').open)$('#scan-dialog').close();
  view('leads');leadScanStarting=true;paintLeadScan();
  // Always use saved criteria for scanning, even when inbox filtering is paused.
  const criteria={...RoomCriteria.defaults,...db.criteria,enabled:true};
  try{
    const connection=await scannerRequest('ping');if(connection.error)throw new Error(connection.error);handleScanner(connection);
    if(!['1.0.6','1.0.7'].includes(scannerVersion)){openScanner();return}
    const result=await scannerRequest('start',{mode:'search',criteria,passes:$('#scan-passes').value});if(result.error)throw new Error(result.error);handleScanner(result);
  }catch(e){scannerConnected=false;paintScanner();openScanner();toast(e.message)}
  finally{leadScanStarting=false;paintLeadScan()}
}
$('#posts-open').onclick=$('#group-tools-open').onclick=scanPostsForLeads;
$('#scan-start').onclick=scanPostsForLeads;
$('#scan-cancel').onclick=async()=>{try{handleScanner(await scannerRequest('cancel'))}catch(e){toast(e.message)}};

$('#scan-sync').onclick=async()=>{try{handleScanner(await scannerRequest('start',{mode:'groups'}))}catch(e){scannerConnected=false;paintScanner();toast(e.message)}};
// Recover discovered groups and results when reopening the app, even if the
// scanner completed while this tab was closed or not focused.
connectScanner();

async function locateOriginalPost(id){
  const lead=db.leads.find(l=>l.id===id);if(!lead)return;
  const button=$('#locate-original');if(button){button.disabled=true;button.textContent='Finding original…'}
  try{
    const connection=await scannerRequest('ping');if(connection.error)throw new Error(connection.error);handleScanner(connection);
    if(!['1.0.6','1.0.7'].includes(scannerVersion)){openScanner();return}
    if(scannerState&&['discovering','scanning'].includes(scannerState.status)){toast('A scan is already running. Wait for it to finish, then try again.');return}
    const result=await scannerRequest('start',{mode:'resolve',target:{text:lead.text,searchUrl:lead.searchUrl||''},passes:8});if(result.error)throw new Error(result.error);handleScanner(result);
    if($('#post-link-status'))$('#post-link-status').textContent='Searching for the original post. The button will update when its link is recovered.';
  }catch(e){toast(e.message);openScanner()}
  finally{if($('#locate-original')){$('#locate-original').disabled=false;$('#locate-original').textContent=originalPostUrl(lead.url)?'Repair post link':'Find original post'}}
}

$('#clear-new').onclick=()=>{const count=db.leads.filter(l=>!l.clearedAt&&!l.archivedAt&&l.status==='New').length;if(!count)return;$('#clear-new-summary').textContent=`Clear all ${count} New lead${count===1?'':'s'} from the list, including any hidden by your current filters?`;$('#clear-new-dialog').showModal()};
$('#confirm-clear-new').onclick=()=>{const result=clearNewLeads();if(result!==false)$('#clear-new-dialog').close()};

function paintReplyDelivery(lead){
  if(current!==lead.id||!$('#send-reply'))return;
  const delivery=lead.commentDelivery;const blocked=['pending','submitted','unknown','confirmed'].includes(delivery?.status);
  $('#send-reply').disabled=sendingLeadIds.has(lead.id)||blocked||Boolean(lead.sentCommentAt)||!originalPostUrl(lead.url)||Boolean(lead.archivedAt);
  $('#send-reply').textContent=lead.sentCommentAt?'Sent':['pending','submitted'].includes(delivery?.status)?'Sending…':'Send';
  $('#send-status').textContent=delivery?.message||(!originalPostUrl(lead.url)?'Find the original post link before sending.':lead.archivedAt?'Restore this archived lead before sending.':'Send posts this draft as a comment on the original Facebook post.');
}
function applyDelivery(delivery){
  if(!delivery)return;
  const lead=db.leads.find(l=>l.id===delivery.leadId);if(!lead||lead.commentDelivery?.id!==delivery.id)return;
  const alreadySent=Boolean(lead.sentCommentAt);
  lead.commentDelivery={id:delivery.id,status:delivery.status,text:delivery.text,url:delivery.url,message:delivery.message,sentAt:delivery.sentAt||''};
  if(delivery.status==='confirmed'){lead.status='Contacted';lead.sentCommentAt=delivery.sentAt||new Date().toISOString();lead.contactedAt=lead.sentCommentAt}
  const saved=save()!==false;paintReplyDelivery(lead);
  if(delivery.status==='confirmed'){
    render();
    if(saved&&!alreadySent){if(current===lead.id&&$('#detail-dialog').open)$('#detail-dialog').close();toast('Comment posted. Lead marked Contacted. Done.')}
    else if(!saved)toast('Comment posted, but browser storage could not save the Contacted status. Do not resend.');
  }
}
function watchDeliveries(){
  if(replyPoll)return;
  replyPoll=setInterval(recoverDeliveries,1500);
}
async function recoverDeliveries(){
  if(replySyncing)return;replySyncing=true;
  try{
    for(const lead of db.leads.filter(l=>['pending','submitted','unknown'].includes(l.commentDelivery?.status))){
      try{const r=await scannerRequest('delivery-status',{deliveryId:lead.commentDelivery.id});if(r.error)continue;if(r.delivery)applyDelivery(r.delivery);else if(lead.commentDelivery.status==='pending'){lead.commentDelivery.status='failed';lead.commentDelivery.message='Delivery was not started. You can try Send again.';save();paintReplyDelivery(lead)}}catch{/* Keep pending state for recovery; never resubmit automatically. */}
    }
  }finally{
    replySyncing=false;
    if(db.leads.some(l=>['pending','submitted'].includes(l.commentDelivery?.status)))watchDeliveries();
    else if(replyPoll){clearInterval(replyPoll);replyPoll=null}
  }
}
async function sendReply(id){
  const lead=db.leads.find(l=>l.id===id);if(!lead||sendingLeadIds.has(id)||lead.sentCommentAt||['pending','submitted','unknown','confirmed'].includes(lead.commentDelivery?.status))return;
  const text=$('#reply-draft').value.trim(),url=originalPostUrl(lead.url);
  if(!url||!text||text.length>5000){toast('Use an original post link and a draft of 1–5000 characters.');return}
  if(lead.archivedAt||lead.clearedAt){toast('Restore this lead to the inbox before sending.');return}
  sendingLeadIds.add(id);paintReplyDelivery(lead);
  try{
    const connection=await scannerRequest('ping');if(connection.error)throw new Error(connection.error);handleScanner(connection);
    if(!['1.0.6','1.0.7'].includes(scannerVersion)){toast('Update the scanner to 1.0.7 to send comments.');openScanner();return}
    const deliveryId=crypto.randomUUID();lead.replyDraft=text;
    lead.commentDelivery={id:deliveryId,status:'pending',text,url,message:'Connecting to Facebook…'};
    if(save()===false){delete lead.commentDelivery;return}
    paintReplyDelivery(lead);
    const result=await scannerRequest('send-comment',{deliveryId,leadId:id,url,text});
    if(result.error){lead.commentDelivery.status='failed';lead.commentDelivery.message=result.error;save();throw new Error(result.error)}
    if(result.delivery){lead.commentDelivery.id=result.delivery.id;applyDelivery(result.delivery)}
    watchDeliveries();
  }catch(e){toast(e.message);if(lead.commentDelivery?.status==='pending')watchDeliveries()}
  finally{sendingLeadIds.delete(id);paintReplyDelivery(lead)}
}
