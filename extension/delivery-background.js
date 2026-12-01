// Durable, one-at-a-time jobs started only by RoomRadar's explicit Send action.
let deliveryQueue=Promise.resolve();
function withDeliveries(task){const next=deliveryQueue.then(task);deliveryQueue=next.catch(()=>{});return next}
function deliveryPostUrl(raw){try{const u=new URL(raw);if(u.protocol!=='https:'||!['www.facebook.com','facebook.com','m.facebook.com'].includes(u.hostname))return '';u.hostname='www.facebook.com';if(!/^\/groups\/[^/]+\/(?:posts|permalink)\/[^/]+\/?$/.test(u.pathname)&&!/^\/[^/]+\/posts\/[^/]+\/?$/.test(u.pathname)&&!(['/story.php','/permalink.php'].includes(u.pathname)&&u.searchParams.has('story_fbid')))return '';u.hash='';const q=new URLSearchParams();for(const k of ['story_fbid','id'])if(u.searchParams.has(k))q.set(k,u.searchParams.get(k));u.search=q.toString();return u.href}catch{return ''}}
async function notifyDelivery(delivery){try{await chrome.tabs.sendMessage(delivery.appTab,{channel:'delivery-update',delivery})}catch{/* Recover through delivery-status after reopening. */}}
chrome.runtime.onMessage.addListener((m,sender,respond)=>{
  if(!['send-comment','delivery-status','delivery-update'].includes(m.action))return false;
  withDeliveries(async()=>{
    const entries=(await chrome.storage.local.get('deliveries')).deliveries||{};
    const isApp=sender.frameId===0&&sender.tab&&new URL(sender.url).origin===APP;
    if(isApp&&m.action==='delivery-status')return {delivery:entries[m.deliveryId]||null};
    if(isApp&&m.action==='send-comment'){
      const id=String(m.deliveryId||''),leadId=String(m.leadId||''),text=String(m.text||'').trim(),url=deliveryPostUrl(m.url);
      if(!/^[a-zA-Z0-9-]{8,100}$/.test(id)||!leadId||!url||!text||text.length>5000)return {error:'A valid original post and draft of 1–5000 characters are required.'};
      if(entries[id])return {delivery:entries[id]};
      const duplicate=Object.values(entries).find(d=>d.leadId===leadId&&d.url===url&&d.status!=='failed');
      if(duplicate)return {delivery:duplicate};
      const delivery={id,leadId,url,text,status:'pending',appTab:sender.tab.id,createdAt:new Date().toISOString(),message:'Opening the original Facebook post…'};
      entries[id]=delivery;await chrome.storage.local.set({deliveries:entries});
      try{const tab=await chrome.tabs.create({url:chrome.runtime.getURL('send.html')+'?delivery='+encodeURIComponent(id),active:true});delivery.runnerTab=tab.id}
      catch(e){delivery.status='failed';delivery.message='Could not open the comment sender: '+e.message}
      await chrome.storage.local.set({deliveries:entries});return {delivery};
    }
    const delivery=entries[m.deliveryId];
    const base=String(sender.url||'').split('?')[0];
    if(m.action!=='delivery-update'||base!==chrome.runtime.getURL('send.html')||!delivery||sender.tab?.id!==delivery.runnerTab)return {error:'Unsupported comment delivery request'};
    const allowed={pending:['submitted','failed'],submitted:['confirmed','failed','unknown']};
    if(!allowed[delivery.status]?.includes(m.status))return {error:'Comment delivery already advanced. It will not be submitted again.',delivery};
    delivery.status=m.status;delivery.message=String(m.message||'').slice(0,600);delivery.updatedAt=new Date().toISOString();
    if(m.status==='confirmed')delivery.sentAt=delivery.updatedAt;
    await chrome.storage.local.set({deliveries:entries});await notifyDelivery(delivery);return {delivery};
  }).then(respond).catch(e=>respond({error:e.message}));return true;
});
chrome.tabs.onRemoved.addListener(id=>withDeliveries(async()=>{
  const entries=(await chrome.storage.local.get('deliveries')).deliveries||{};let changed=false;
  for(const d of Object.values(entries))if(d.runnerTab===id&&['pending','submitted'].includes(d.status)){
    d.status=d.status==='pending'?'failed':'unknown';d.message=d.status==='failed'?'Sender closed before submitting.':'Sender closed after submission began. Check Facebook before trying again.';changed=true;await notifyDelivery(d);
  }
  if(changed)await chrome.storage.local.set({deliveries:entries});
}));
