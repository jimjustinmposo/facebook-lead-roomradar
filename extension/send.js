const deliveryId=new URL(location.href).searchParams.get('delivery');
let job,postTab;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function advance(status,message){const r=await chrome.runtime.sendMessage({action:'delivery-update',deliveryId,status,message});if(r.error)throw new Error(r.error);job=r.delivery;document.querySelector('#state').textContent=job.message}
(async()=>{
  try{
    job=(await chrome.storage.local.get('deliveries')).deliveries?.[deliveryId];
    if(!job)throw new Error('Comment delivery not found. Start from the lead’s Send button.');
    document.querySelector('#draft').textContent=job.text;document.querySelector('#post').href=job.url;
    if(job.status!=='pending'){document.querySelector('#state').textContent=job.message||'This delivery has already been handled. It will not be sent again.';return}
    postTab=(await chrome.tabs.create({url:job.url,active:true})).id;
    let loaded=false;
    for(let i=0;i<60;i++){await sleep(500);const tab=await chrome.tabs.get(postTab);if(tab.status==='complete'){loaded=true;break}}
    if(!loaded)throw new Error('Facebook took too long to load. Nothing was submitted.');
    const [prepared]=await chrome.scripting.executeScript({target:{tabId:postTab},func:facebookComment,args:[job,false]});
    if(prepared?.result?.status!=='prepared'){await advance('failed',prepared?.result?.message||'Could not prepare the draft. Nothing was submitted.');return}
    await advance('submitted','Submitting your reviewed draft to the original Facebook post…');
    const [result]=await chrome.scripting.executeScript({target:{tabId:postTab},func:facebookComment,args:[job,true]});
    const state=result?.result;
    await advance(['confirmed','failed','unknown'].includes(state?.status)?state.status:'unknown',state?.message||'The submission outcome could not be confirmed. Check the original post before trying again.');
    if(job.status==='confirmed'){await chrome.tabs.remove(postTab);postTab=null}
  }catch(e){
    if(job&&['pending','submitted'].includes(job.status)){try{await advance(job.status==='pending'?'failed':'unknown',e.message)}catch{document.querySelector('#state').textContent=e.message}}
    else document.querySelector('#state').textContent=e.message;
  }
})();
