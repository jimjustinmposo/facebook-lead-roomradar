const APP_ORIGIN='https://roomradar-rental-leads.iridescentanchor5.chatgpt.site';
function emit(payload){window.postMessage({channel:'roomradar-extension',...payload},APP_ORIGIN)}
window.addEventListener('message',async e=>{
  if(e.source!==window||e.origin!==APP_ORIGIN||e.data?.channel!=='roomradar-app')return;
  const {action,requestId}=e.data;
  if(!['ping','start','status','cancel','send-comment','delivery-status'].includes(action)||typeof requestId!=='string')return;
  try{const reply=await chrome.runtime.sendMessage({action,mode:e.data.mode,criteria:e.data.criteria,passes:e.data.passes,target:e.data.target,deliveryId:e.data.deliveryId,leadId:e.data.leadId,text:e.data.text,url:e.data.url});emit({requestId,action,...reply})}catch{emit({requestId,action,error:'Extension connection lost. Refresh RoomRadar.'})}
});
chrome.runtime.onMessage.addListener(message=>{if(message.channel==='scan-update')emit({action:'update',...message});else if(message.channel==='delivery-update')emit({action:'delivery-update',delivery:message.delivery})});
emit({action:'ready',version:chrome.runtime.getManifest().version});
