const APP='https://roomradar-rental-leads.iridescentanchor5.chatgpt.site';
chrome.action.onClicked.addListener(()=>chrome.tabs.create({url:APP}));
async function current(){return (await chrome.storage.local.get('scan')).scan||null}
async function reconnect(appTab){
  const scan=await current();if(!scan)return null;
  scan.appTab=appTab;
  if(['discovering','scanning'].includes(scan.status)&&scan.runnerTab){try{await chrome.tabs.get(scan.runnerTab)}catch{scan.status='error';scan.message='The previous scanner tab is no longer open. Start a new scan.'}}
  await chrome.storage.local.set({scan});return scan;
}
async function notify(scan){try{await chrome.tabs.sendMessage(scan.appTab,{channel:'scan-update',scan})}catch{/* App can retrieve the last result after reopening. */}}
chrome.runtime.onMessage.addListener((m,sender,respond)=>{
  if(['send-comment','delivery-status','delivery-update'].includes(m.action))return false;
  (async()=>{
    const isApp=sender.frameId===0&&sender.tab&&new URL(sender.url).origin===APP;
    const isRunner=sender.url===chrome.runtime.getURL('runner.html');
    if(isApp){
      if(m.action==='ping'||m.action==='status')return {connected:true,version:chrome.runtime.getManifest().version,scan:await reconnect(sender.tab.id)};
      if(m.action==='cancel'){const scan=await current();if(scan&&['discovering','scanning'].includes(scan.status)){scan.status='cancelled';scan.message='Scan cancelled. Requests already collected are kept.';await chrome.storage.local.set({scan});await notify(scan)}return {connected:true,scan}}
      if(m.action==='start'){
        const previous=await reconnect(sender.tab.id);if(previous&&['discovering','scanning'].includes(previous.status))return {connected:true,version:chrome.runtime.getManifest().version,scan:previous};
        const mode=m.mode==='groups'?'groups':m.mode==='resolve'?'resolve':'search';
        let scan={id:crypto.randomUUID(),appTab:sender.tab.id,status:mode==='groups'?'discovering':'scanning',message:mode==='groups'?'Discovering joined groups…':'Opening Facebook post search…',groups:[],leads:[],errors:[],queries:[],checked:0,candidates:0,completed:0,discoveryComplete:false,mode,target:m.target?{text:String(m.target.text||'').slice(0,3000),searchUrl:String(m.target.searchUrl||'').slice(0,2000)}:null,criteria:m.criteria||{},passes:Math.min(20,Math.max(2,Number(m.passes)||5)),startedAt:new Date().toISOString()};
        await chrome.storage.local.set({scan});const runner=await chrome.tabs.create({url:chrome.runtime.getURL('runner.html'),active:true});scan={...await current(),runnerTab:runner.id};await chrome.storage.local.set({scan});return {connected:true,version:chrome.runtime.getManifest().version,scan};
      }
    }
    if(isRunner&&m.action==='runner-update'){
      const scan=await current();if(!scan||scan.id!==m.scan.id)return {error:'Scan session changed'};
      if(scan.status==='cancelled')return {scan};
      const next={...scan,...m.scan,appTab:scan.appTab,runnerTab:scan.runnerTab};await chrome.storage.local.set({scan:next});await notify(next);return {scan:next};
    }
    return {error:'Unsupported request'};
  })().then(respond).catch(e=>respond({error:e.message}));return true;
});
chrome.tabs.onRemoved.addListener(async id=>{const scan=await current();if(scan?.runnerTab===id&&['discovering','scanning'].includes(scan.status)){scan.status='error';scan.message='Scanner tab closed before finishing. Collected requests are kept. Start a new scan to try again.';await chrome.storage.local.set({scan});await notify(scan)}});
if(typeof importScripts==='function')importScripts('delivery-background.js');
