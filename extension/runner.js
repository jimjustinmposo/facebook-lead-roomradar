let scan,facebookTab,stopped=false;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function paint(){document.querySelector('#state').textContent=scan.message;document.querySelector('#counts').textContent=scan.mode==='search'?`${scan.completed}/${scan.queries?.length||0} searches completed · ${scan.checked||0} posts checked · ${scan.leads.length} matches collected`:`${scan.groups.length} groups discovered · ${scan.completed} visited`;document.querySelector('#issues').textContent=scan.errors.join('\n');const p=document.querySelector('#progress');const total=scan.mode==='search'?scan.queries?.length:scan.groups.length;if(total){p.max=total;p.value=scan.mode==='search'?scan.completed:scan.groups.length}document.querySelector('#cancel').disabled=!['discovering','scanning'].includes(scan.status)}
async function update(patch){Object.assign(scan,patch);const result=await chrome.runtime.sendMessage({action:'runner-update',scan});if(result.error)throw new Error(result.error);scan=result.scan;paint();if(scan.status==='cancelled'){stopped=true;throw new Error('Cancelled')}}
async function check(){const saved=(await chrome.storage.local.get('scan')).scan;if(!saved||saved.id!==scan.id||saved.status==='cancelled'||stopped)throw new Error('Cancelled')}
async function load(url){await check();await chrome.tabs.update(facebookTab,{url});for(let i=0;i<40;i++){await sleep(500);await check();const tab=await chrome.tabs.get(facebookTab);if(tab.status==='complete'&&tab.url?.startsWith('https://www.facebook.com/')){await sleep(1500);return}}throw new Error('Facebook page took too long to load')}
async function read(mode,scroll=true){const [r]=await chrome.scripting.executeScript({target:{tabId:facebookTab},func:readFacebook,args:[mode,scroll]});if(r.result?.blocked)throw new Error(r.result.message);return r.result||{}}
async function recoverPostLink(text,searchUrl){
  let result;
  try{const [response]=await chrome.scripting.executeScript({target:{tabId:facebookTab},func:resolveFacebookPost,args:[text]});result=response?.result}catch{/* Full page navigation destroys the injected execution context. Read its destination below. */}
  if(result?.url)return result.url;
  if(result&&!result.hasCommentIcon)return '';
  for(let attempt=0;attempt<16;attempt++){
    await check();const tab=await chrome.tabs.get(facebookTab);const url=ScannerRules.postUrl(tab.url);
    if(url){await load(searchUrl);return url}
    if(tab.status==='complete'&&tab.url?.includes('/search/'))break;
    await sleep(250);
  }
  return '';
}
async function searchPosts(){
  const repairing=scan.mode==='resolve';
  const criteria={...RoomCriteria.defaults,...scan.criteria,enabled:true};
  let jobs=ScannerRules.searchQueries(criteria);const seen=new Set();
  const normal=s=>String(s||'').replace(/\s+/g,' ').trim().toLowerCase();
  if(repairing){let saved;try{saved=new URL(scan.target?.searchUrl);if(saved.protocol!=='https:'||!['www.facebook.com','facebook.com'].includes(saved.hostname)||saved.pathname!=='/search/posts/')saved=null}catch{}const query=String(scan.target?.text||'').split(/\s+/).slice(0,14).join(' ');jobs=[{query:saved?.searchParams.get('q')||query,url:saved?.href||'https://www.facebook.com/search/posts/?q='+encodeURIComponent(query)}]}
  await update({status:'scanning',criteria,queries:jobs.map(j=>j.query),message:'Opening Facebook post search…'});
  facebookTab=(await chrome.tabs.create({url:'https://www.facebook.com/',active:true})).id;
  for(const job of jobs){
    let readCount=0;
    try{
      await load(job.url);
      for(let pass=0;pass<scan.passes;pass++){
        await check();const result=await read('search',false);readCount+=(result.posts||[]).length;
        for(const post of result.posts||[]){
          const key=post.url||post.text.toLowerCase();if(seen.has(key))continue;seen.add(key);scan.checked++;
          if(!post.hasCommentIcon){scan.skippedNoComment=(scan.skippedNoComment||0)+1;continue}
          if(repairing){const target=normal(scan.target?.text);if(!target||!(normal(post.text).startsWith(target.slice(0,180))||target.startsWith(normal(post.text).slice(0,180))))continue}else if(!ScannerRules.rentalRequest(post.text))continue;scan.candidates++;
          const candidate={...post,...ScannerRules.details(post.text),searchUrl:job.url};
          if(repairing||RoomCriteria.matches(candidate,criteria,Date.parse(scan.startedAt))){
            candidate.url=await recoverPostLink(candidate.text,job.url);
            if(!candidate.url){scan.unresolvedLinks=(scan.unresolvedLinks||0)+1;continue}
            candidate.hasCommentIcon=true;candidate.linkMethod='comment';
            if(repairing){if(candidate.url){candidate.targetText=scan.target.text;scan.leads.push(candidate);await update({status:'complete',completed:1,message:'Original post link found and sent to RoomRadar.',finishedAt:new Date().toISOString()});return}}
            else scan.leads.push(candidate);
          }
        }
        await read('search',true);
        await update({message:`Searching Facebook: ${job.query} · pass ${pass+1}/${scan.passes}`});await sleep(1800);
      }
      if(!readCount)scan.errors.push(`Search “${job.query}”: no readable posts loaded. Open Facebook search and check the results manually.`);
    }catch(e){if(/cancelled|login|verification/i.test(e.message))throw e;scan.errors.push(`Search “${job.query}”: ${e.message}`)}
    await update({completed:scan.completed+1});
  }
  await update({status:repairing||scan.errors.length?'partial':'complete',message:repairing?'The original post link could not be recovered from the loaded results. The post may have moved or been removed.':`Facebook search finished: ${scan.checked} loaded posts checked, ${scan.leads.length} matching rental requests collected for RoomRadar.${scan.unresolvedLinks?' '+scan.unresolvedLinks+' results skipped because their comment action did not expose an original-post link.':''}`,finishedAt:new Date().toISOString()});
}
document.querySelector('#cancel').onclick=()=>{stopped=true;chrome.runtime.sendMessage({action:'runner-update',scan:{...scan,status:'cancelled',message:'Scan cancelled. Requests already collected are kept.'}}).then(r=>{if(r.scan){scan=r.scan;paint()}})};
(async()=>{
try{
  scan=(await chrome.storage.local.get('scan')).scan;if(!scan||!['discovering','scanning'].includes(scan.status))throw new Error('No active scan. Start a new scan from RoomRadar.');paint();
  if(scan.mode!=='groups'){await searchPosts();return}
  const tab=await chrome.tabs.create({url:'https://www.facebook.com/groups/joins/?nav_source=tab&ordering=viewer_added',active:true});facebookTab=tab.id;
  await load('https://www.facebook.com/groups/joins/?nav_source=tab&ordering=viewer_added');
  const found=new Map();let stable=0,expected=0,lastDiscoveryMessage='';
  for(let pass=0;pass<100;pass++){
    await check();const result=await read('groups');expected=result.expected||expected;lastDiscoveryMessage=result.message||'';const before=found.size;
    for(const item of result.groups||[]){const url=ScannerRules.groupUrl(item.url);if(url&&!found.has(url))found.set(url,{url,name:item.name})}
    stable=found.size===before?stable+1:0;await update({groups:[...found.values()],message:`Discovering joined groups… ${found.size}${expected?' of '+expected:''} found`});
    if(expected&&found.size>=expected){scan.discoveryComplete=true;break}if(stable>=8&&found.size)break;if(!found.size&&pass>=11)break;await sleep(1600);
  }
  if(!found.size)throw new Error('No joined groups were discovered. '+lastDiscoveryMessage+' Open Facebook Groups > Your groups to check the list, then try again.');
  if(!scan.discoveryComplete)scan.errors.push(`Group discovery may be incomplete (${found.size}${expected?' of '+expected:''} found). Facebook stopped loading or the scan limit was reached.`);
  if(scan.mode==='groups'){await update({status:scan.errors.length?'partial':'complete',message:`Saved sources refreshed: ${scan.groups.length} joined groups found.`,finishedAt:new Date().toISOString()});return}
}catch(e){if(scan){const cancelled=e.message==='Cancelled';try{await update({status:cancelled?'cancelled':'error',message:cancelled?'Scan cancelled. Requests already collected are kept.':e.message})}catch{paint()}}else document.querySelector('#state').textContent=e.message}
finally{if(facebookTab)try{await chrome.tabs.remove(facebookTab)}catch{}}
})();
