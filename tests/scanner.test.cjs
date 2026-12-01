const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');const path=require('node:path');
require('../extension/rules.js');const rules=global.ScannerRules;
test('joined group URLs exclude navigation and foreign origins',()=>{assert.equal(rules.groupUrl('https://www.facebook.com/groups/269727370368939/?x=1'),'https://www.facebook.com/groups/269727370368939/');for(const url of ['https://evil.test/groups/123/','https://www.facebook.com/groups/feed/','https://www.facebook.com/groups/123/posts/456/','https://www.facebook.com/groups/joins/'])assert.equal(rules.groupUrl(url),'')});
test('rental request classifier separates seekers from advertisements',()=>{assert.equal(rules.rentalRequest('Looking for a single partition by end of December.'),true);assert.equal(rules.rentalRequest('Need room near Electra, budget AED 1200'),true);assert.equal(rules.rentalRequest('Are you looking for a partition? Rooms available, book now'),false);assert.equal(rules.rentalRequest('Room for rent AED 1200'),false);assert.equal(rules.rentalRequest('Looking for a job'),false)});
test('extraction keeps unknown dates and prices unknown',()=>{assert.deepEqual(rules.details('Looking for partition in Electra Park, budget AED 1,200'),{type:'Partition',area:'Electra Park',budget:'1200',moveIn:''});assert.equal(rules.details('Need a room').budget,'')});
test('extension validates origin, keeps results on cancellation, and detects closed runner',async()=>{
  let listener,removed;const storage={};const chrome={storage:{local:{get:async key=>({[key]:structuredClone(storage[key])}),set:async data=>Object.assign(storage,structuredClone(data))}},runtime:{onMessage:{addListener:f=>listener=f},getURL:p=>'chrome-extension://test/'+p,getManifest:()=>({version:'1.0.1'})},action:{onClicked:{addListener:()=>{}}},tabs:{get:async()=>({id:77}),create:async()=>({id:77}),sendMessage:async()=>{},onRemoved:{addListener:f=>removed=f}}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/background.js'),'utf8'),{chrome,crypto:require('node:crypto').webcrypto,URL});
  const send=(message,sender)=>new Promise(resolve=>listener(message,sender,resolve));const app={frameId:0,tab:{id:12},url:'https://roomradar-rental-leads.iridescentanchor5.chatgpt.site/'};
  assert.equal((await send({action:'start'},{...app,url:'https://evil.test/'})).error,'Unsupported request');
  const started=await send({action:'start',mode:'groups'},app);assert.equal(started.scan.status,'discovering');
  await send({action:'runner-update',scan:{id:started.scan.id,leads:[{text:'Need room'}],status:'scanning'}},{url:'chrome-extension://test/runner.html'});
  const stopped=await send({action:'cancel'},app);assert.equal(stopped.scan.status,'cancelled');assert.equal(stopped.scan.leads.length,1);
  const next=await send({action:'start'},app);assert.notEqual(next.scan.id,started.scan.id);await removed(77);assert.equal(storage.scan.status,'error');
});
test('progress imports deduplicate requests and retain existing notes',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../dist/app.js'),'utf8');
  const getFunction=(name,end)=>source.slice(source.indexOf('function '+name+'('),source.indexOf(end,source.indexOf('function '+name+'(')));
  const db={groups:[],leads:[{id:'existing',text:'Need room',url:'https://www.facebook.com/groups/12/posts/34/',notes:'Keep my notes'}]};let saves=0;
  const context={db,URL,URLSearchParams,crypto:require('node:crypto').webcrypto,save:()=>saves++,render:()=>{}};
  vm.runInNewContext(getFunction('safeFacebook','function canonical')+getFunction('canonical','function toast')+getFunction('importScan','function paintScanner'),context);
  const request={name:'Person',text:'Need partition at Electra',groupUrl:'https://www.facebook.com/groups/12/',groupName:'Housing group',budget:'1200',postedAt:'',type:'Partition'};
  context.importScan({leads:[request,{...request,groupUrl:'https://evil.test/groups/12/'}]});context.importScan({leads:[request]});
  assert.equal(db.leads.length,2);assert.equal(db.groups.length,1);assert.equal(saves,1);assert.equal(db.leads[0].postedAt,'');assert.equal(db.leads[1].notes,'Keep my notes');
});
test('discovered groups sync with no leads and refresh names without losing records',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../dist/app.js'),'utf8');
  const getFunction=(name,end)=>source.slice(source.indexOf('function '+name+'('),source.indexOf(end,source.indexOf('function '+name+'(')));
  const db={groups:[{id:'keep-id',url:'https://www.facebook.com/groups/12/',name:'Old name'}],leads:[]};let saves=0;
  const context={db,URL,URLSearchParams,crypto:require('node:crypto').webcrypto,save:()=>saves++,render:()=>{}};
  vm.runInNewContext(getFunction('safeFacebook','function canonical')+getFunction('canonical','function toast')+getFunction('importScan','function paintScanner'),context);
  const scan={startedAt:'2026-12-01T12:00:00Z',groups:[{url:'https://www.facebook.com/groups/12/?x=1',name:'Updated name'},{url:'https://www.facebook.com/groups/56/',name:'New source'},{url:'https://www.facebook.com/groups/feed/',name:'Not a group'}],leads:[]};
  context.importScan(scan);context.importScan(scan);
  assert.equal(db.groups.length,2);assert.equal(db.groups[0].id,'keep-id');assert.equal(db.groups[0].name,'Updated name');assert.equal(db.groups[0].lastSynced,scan.startedAt);assert.equal(db.leads.length,0);assert.equal(saves,1);
});
test('discovery works without the exact English heading and excludes sidebar links',async()=>{
  const link=(url,name,sidebar=false)=>({href:url,innerText:name,closest:()=>sidebar?{}:null,getAttribute:()=>null,querySelector:()=>null});
  const links=[link('https://www.facebook.com/groups/12/','Housing group'),link('https://www.facebook.com/groups/12/?x=1','View group'),link('https://www.facebook.com/groups/56/','New source'),link('https://www.facebook.com/groups/feed/','Feed'),link('https://www.facebook.com/groups/78/','Sidebar shortcut',true)];
  const main={querySelectorAll:()=>links};const document={querySelectorAll:q=>q==='main,[role="main"]'?[main]:[]};
  const context={document,location:{pathname:'/groups/joins/',href:'https://www.facebook.com/groups/joins/'},URL};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/reader.js'),'utf8'),context);
  const result=await context.readFacebook('groups',false);assert.equal(result.groups.length,2);assert.equal(result.waiting,false);assert.equal(result.groups[1].name,'New source');
});
test('one click opens the groups page and immediately starts membership collection',async()=>{
  const source=fs.readFileSync(path.join(__dirname,'../dist/app.js'),'utf8');
  const start=source.indexOf('async function syncJoinedGroups()');const end=source.indexOf("$('#scan-open').onclick",start);
  const calls=[];const context={groupSyncStarting:false,scannerConnected:false,scannerVersion:'1.0.1',view:v=>calls.push(['view',v]),paintGroupSync:()=>{},paintScanner:()=>{},openScanner:()=>calls.push(['setup']),toast:()=>{},handleScanner:r=>calls.push(['result',r]),scannerRequest:async(action,args)=>{calls.push([action,args]);return {connected:true,version:'1.0.1',scan:{groups:[],leads:[]}}}};
  vm.runInNewContext(source.slice(start,end),context);await context.syncJoinedGroups();
  assert.equal(calls[0][0],'view');assert.equal(calls[0][1],'groups');assert.equal(calls.filter(c=>c[0]==='start').length,1);assert.equal(calls.find(c=>c[0]==='start')[1].mode,'groups');assert.equal(calls.some(c=>c[0]==='setup'),false);assert.equal(context.groupSyncStarting,false);
});
test('post scan imports only matches to its captured criteria, independent of current inbox filters',()=>{
  require('../dist/criteria.js');
  const source=fs.readFileSync(path.join(__dirname,'../dist/app.js'),'utf8');
  const getFunction=(name,end)=>source.slice(source.indexOf('function '+name+'('),source.indexOf(end,source.indexOf('function '+name+'(')));
  const db={groups:[],leads:[],criteria:{keywords:'does not match',enabled:false}};
  const context={db,URL,URLSearchParams,RoomCriteria:global.RoomCriteria,crypto:require('node:crypto').webcrypto,save:()=>{},render:()=>{}};
  vm.runInNewContext(getFunction('safeFacebook','function canonical')+getFunction('canonical','function toast')+getFunction('importScan','function paintScanner'),context);
  const candidate={name:'Person',text:'Looking for partition at Electra',groupUrl:'https://www.facebook.com/groups/12/',groupName:'Housing',type:'Partition',budget:'1300',postedAt:'2026-12-01T11:00:00Z'};
  const scan={mode:'leads',startedAt:'2026-12-01T12:00:00Z',criteria:{days:'1',keywords:'partition, Electra',keywordMode:'all',minPrice:'1200',maxPrice:'1500',includeUnknown:false,enabled:true},leads:[candidate,{...candidate,text:'Need partition at Electra - expensive',budget:'1800'},{...candidate,text:'Need room at Electra'},{...candidate,text:'Need partition at Electra - old',postedAt:'2026-11-29T12:00:00Z'},{...candidate,text:'Need partition at Electra - unknown',budget:''}]};
  context.importScan(scan);context.importScan(scan);assert.equal(db.leads.length,1);assert.equal(db.leads[0].budget,'1300');
});
test('scan posts starts immediately with a snapshot of saved lead criteria',async()=>{
  require('../dist/criteria.js');const source=fs.readFileSync(path.join(__dirname,'../dist/app.js'),'utf8');
  const start=source.indexOf('async function scanPostsForLeads()');const end=source.indexOf("$('#posts-open').onclick",start);
  const requests=[];const criteria={keywords:'partition',minPrice:'1200',maxPrice:'1500',days:'7',enabled:false};
  const context={leadScanStarting:false,groupSyncStarting:false,scannerConnected:true,scannerVersion:'1.0.6',db:{criteria},RoomCriteria:global.RoomCriteria,$:s=>s==='#scan-dialog'?{open:false}:{value:'5'},view:()=>{},paintLeadScan:()=>{},paintScanner:()=>{},openScanner:()=>{},toast:()=>{},handleScanner:()=>{},scannerRequest:async(action,data)=>{requests.push({action,data});return {connected:true}}};
  vm.runInNewContext(source.slice(start,end),context);await context.scanPostsForLeads();
  const job=requests.find(r=>r.action==='start').data;assert.equal(job.mode,'search');assert.equal(job.criteria.minPrice,'1200');assert.equal(job.criteria.enabled,true);assert.notEqual(job.criteria,criteria);assert.equal(context.leadScanStarting,false);
});
test('Facebook search plans use description criteria and safely encode the query',()=>{
  const all=rules.searchQueries({keywords:'partition, Electra',keywordMode:'all'});assert.equal(all.length,1);assert.equal(new URL(all[0].url).searchParams.get('q'),'partition Electra');assert.equal(new URL(all[0].url).pathname,'/search/posts/');
  const any=rules.searchQueries({keywords:'room, partition & rent',keywordMode:'any'});assert.equal(any.length,2);assert.equal(new URL(any[1].url).searchParams.get('q'),'partition & rent');assert.equal(rules.searchQueries({keywords:''}).length,3);
});
test('Facebook search matches can be saved without membership and unrelated groups stay out of saved sources',()=>{
  require('../dist/criteria.js');const source=fs.readFileSync(path.join(__dirname,'../dist/app.js'),'utf8');
  const fn=(name,end)=>source.slice(source.indexOf('function '+name+'('),source.indexOf(end,source.indexOf('function '+name+'(')));
  const db={groups:[],leads:[]};const context={db,URL,URLSearchParams,RoomCriteria:global.RoomCriteria,crypto:require('node:crypto').webcrypto,save:()=>{},render:()=>{}};
  vm.runInNewContext(fn('safeFacebook','function canonical')+fn('canonical','function toast')+fn('importScan','function paintScanner'),context);
  const raw={hasCommentIcon:true,linkMethod:'comment',url:'https://www.facebook.com/groups/12/posts/34/',name:'Person',text:'Looking for partition near Electra',type:'Partition',budget:'1300',postedAt:'2026-12-01T11:00:00Z',groupUrl:'https://www.facebook.com/groups/notjoined/',groupName:'Other group',searchUrl:'https://www.facebook.com/search/posts/?q=partition'};
  const scan={mode:'search',startedAt:'2026-12-01T12:00:00Z',criteria:{days:'1',keywords:'partition',minPrice:'1200',maxPrice:'1500'},leads:[raw,{...raw,text:'Looking for partition - expensive',budget:'2200'}]};
  context.importScan(scan);context.importScan(scan);assert.equal(db.leads.length,1);assert.equal(db.groups.length,0);assert.equal(db.leads[0].group,'');assert.equal(db.leads[0].searchUrl,raw.searchUrl);assert.equal(db.leads[0].source,'Facebook search · review details');
});
test('the search runner opens Facebook search and returns matching results without visiting joined groups',async()=>{
  require('../dist/criteria.js');const source=fs.readFileSync(path.join(__dirname,'../extension/runner.js'),'utf8');
  const start=source.indexOf('async function searchPosts()');const end=source.indexOf("document.querySelector('#cancel')",start);const visited=[];
  const scan={mode:'search',criteria:{keywords:'partition',minPrice:'1200',maxPrice:'1500',includeUnknown:true},startedAt:'2026-12-01T12:00:00Z',leads:[],queries:[],checked:0,candidates:0,completed:0,passes:2,errors:[]};
  const context={scan,RoomCriteria:global.RoomCriteria,ScannerRules:rules,chrome:{tabs:{create:async()=>({id:1})}},facebookTab:null,load:async url=>visited.push(url),check:async()=>{},sleep:async()=>{},update:async patch=>Object.assign(scan,patch),recoverPostLink:async()=> 'https://www.facebook.com/someone/posts/1/',read:async()=>({posts:[{hasCommentIcon:true,text:'Looking for partition, budget AED 1300',url:'https://www.facebook.com/someone/posts/1/'},{hasCommentIcon:true,text:'Looking for partition, budget AED 2200',url:'https://www.facebook.com/someone/posts/2/'}]})};
  vm.runInNewContext(source.slice(start,end),context);await context.searchPosts();
  assert.equal(visited.length,1);assert.equal(new URL(visited[0]).pathname,'/search/posts/');assert.equal(scan.checked,2);assert.equal(scan.leads.length,1);assert.equal(scan.leads[0].budget,'1300');assert.equal(scan.status,'complete');assert.equal(scan.completed,1);
});
test('archive hides a lead from active and New lists, with restore preserving status',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../dist/app.js'),'utf8');const start=source.indexOf('function visibleInStatus('),end=source.indexOf('function postAction(',start);
  const lead={id:'one',status:'New',notes:'Keep this note'};const context={db:{leads:[lead]},save:()=>{},render:()=>{},$:()=>({open:false}),toast:()=>{},current:null};
  vm.runInNewContext(source.slice(start,end),context);context.archiveLead('one');
  assert.equal(context.visibleInStatus(lead,'New'),false);assert.equal(context.visibleInStatus(lead,'all'),false);assert.equal(context.visibleInStatus(lead,'Archived'),true);
  context.archiveLead('one');assert.equal(context.visibleInStatus(lead,'New'),true);assert.equal(lead.status,'New');assert.equal(lead.notes,'Keep this note');
});
test('direct-post validation rejects search URLs and normalizes Facebook hoisted post URLs',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../dist/app.js'),'utf8');const context={URL,URLSearchParams};vm.runInNewContext(source.slice(source.indexOf('function safeFacebook('),source.indexOf('function canonical(')),context);
  assert.equal(context.originalPostUrl('https://www.facebook.com/search/posts/?q=partition'),'');
  assert.equal(context.originalPostUrl('https://www.facebook.com/groups/12/?multi_permalinks=34&hoisted_section_header_type=recently_seen'),'https://www.facebook.com/groups/12/posts/34/');
  assert.equal(context.originalPostUrl('https://www.facebook.com/groups/12/posts/34/?comment_id=56'),'https://www.facebook.com/groups/12/posts/34/');
});
test('recovered post links enrich archived leads without restoring or duplicating them',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../dist/app.js'),'utf8');const fn=(name,end)=>source.slice(source.indexOf('function '+name+'('),source.indexOf(end,source.indexOf('function '+name+'(')));
  const lead={id:'one',text:'Looking for partition',url:'',archivedAt:'2026-12-01T12:00:00Z',status:'Contacted',notes:'Already followed up'};
  const db={groups:[],leads:[lead]};const context={db,URL,URLSearchParams,crypto:require('node:crypto').webcrypto,$:()=>({open:false}),save:()=>{},render:()=>{}};
  vm.runInNewContext(fn('safeFacebook','function canonical')+fn('canonical','function toast')+fn('importScan','function paintScanner'),context);
  context.importScan({mode:'resolve',leads:[{hasCommentIcon:true,linkMethod:'comment',text:lead.text,targetText:lead.text,url:'https://www.facebook.com/groups/12/posts/34/',searchUrl:'https://www.facebook.com/search/posts/?q=partition'}]});
  assert.equal(db.leads.length,1);assert.equal(lead.url,'https://www.facebook.com/groups/12/posts/34/');assert.equal(lead.archivedAt,'2026-12-01T12:00:00Z');assert.equal(lead.status,'Contacted');assert.equal(lead.notes,'Already followed up');
});
test('the app bridge forwards scanner mode and repair target to the extension',async()=>{
  const origin='https://roomradar-rental-leads.iridescentanchor5.chatgpt.site';let onMessage,sent;
  const window={addEventListener:(name,fn)=>onMessage=fn,postMessage:()=>{}};
  const chrome={runtime:{sendMessage:async m=>{sent=m;return {connected:true}},onMessage:{addListener:()=>{}},getManifest:()=>({version:'1.0.3'})}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/bridge.js'),'utf8'),{window,chrome});
  await onMessage({source:window,origin,data:{channel:'roomradar-app',action:'start',requestId:'test',mode:'resolve',target:{text:'Need room'}}});
  assert.equal(sent.mode,'resolve');assert.equal(sent.target.text,'Need room');
});
test('Clear New list hides only active New leads without archiving and replaying the same scan does not restore them',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../dist/app.js'),'utf8');const fn=(name,end)=>source.slice(source.indexOf('function '+name+'('),source.indexOf(end,source.indexOf('function '+name+'(')));
  const leads=[{id:'new',text:'Need partition',status:'New',url:'https://www.facebook.com/a/posts/1/'},{id:'archived',text:'Old request',status:'New',archivedAt:'2026-11-20T12:00:00Z'},{id:'contacted',text:'Contacted request',status:'Contacted'},{id:'closed',text:'Closed request',status:'Closed'}];
  const db={groups:[],leads};const context={scannerState:{id:'same-scan'},db,URL,URLSearchParams,crypto:require('node:crypto').webcrypto,save:()=>true,render:()=>{},toast:()=>{},$:()=>({open:false}),current:null};
  vm.runInNewContext(fn('safeFacebook','function canonical')+fn('canonical','function toast')+fn('visibleInStatus','function postAction')+fn('importScan','function paintScanner'),context);
  assert.equal(context.clearNewLeads(),1);assert.ok(leads[0].clearedAt);assert.equal(leads[0].archivedAt,undefined);assert.equal(leads[1].archivedAt,'2026-11-20T12:00:00Z');assert.equal(leads[2].archivedAt,undefined);assert.equal(leads[3].archivedAt,undefined);
  context.importScan({id:'same-scan',mode:'search',leads:[{hasCommentIcon:true,linkMethod:'comment',...leads[0],searchUrl:'https://www.facebook.com/search/posts/?q=partition'}]});assert.equal(db.leads.length,4);for(const filter of ['all','New','Archived','Contacted','Closed'])assert.equal(context.visibleInStatus(leads[0],filter),false);assert.equal(context.visibleInStatus(leads[1],'Archived'),true);context.archiveLead('new');assert.equal(leads[0].archivedAt,undefined);assert.equal(context.clearNewLeads(),0);
});
test('Clear New list rolls back if browser storage cannot save',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../dist/app.js'),'utf8');const start=source.indexOf('function clearNewLeads('),end=source.indexOf('function postAction(',start);
  const lead={id:'one',status:'New'};const context={db:{leads:[lead]},save:()=>false,render:()=>{throw new Error('Should not render failed change')},toast:()=>{}};
  vm.runInNewContext(source.slice(start,end),context);assert.equal(context.clearNewLeads(),false);assert.equal(lead.clearedAt,undefined);assert.equal(lead.archivedAt,undefined);
});
test('the visible app version matches the tracked release version',()=>{
  const version=JSON.parse(fs.readFileSync(path.join(__dirname,'../version.json'),'utf8')).version;const html=fs.readFileSync(path.join(__dirname,'../dist/index.html'),'utf8');assert.ok(html.includes(`aria-label="App version">v${version}</span>`));
});

test('full document navigation recovers its address after the injected script is destroyed',async()=>{
  const source=fs.readFileSync(path.join(__dirname,'../extension/runner.js'),'utf8');const visited=[];
  const context={ScannerRules:rules,chrome:{scripting:{executeScript:async()=>{throw new Error('Frame was removed')}},tabs:{get:async()=>({url:'https://www.facebook.com/groups/12/?multi_permalinks=34',status:'complete'})}},facebookTab:1,resolveFacebookPost:()=>{},check:async()=>{},sleep:async()=>{},load:async url=>visited.push(url)};
  vm.runInNewContext(source.slice(source.indexOf('async function recoverPostLink('),source.indexOf('async function searchPosts(')),context);
  const search='https://www.facebook.com/search/posts/?q=partition';assert.equal(await context.recoverPostLink('Looking for partition',search),'https://www.facebook.com/groups/12/posts/34/');assert.deepEqual(visited,[search]);
});

test('explicit repair replaces an incorrect saved post URL without changing lead state',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../dist/app.js'),'utf8');const fn=(name,end)=>source.slice(source.indexOf('function '+name+'('),source.indexOf(end,source.indexOf('function '+name+'(')));
  const lead={id:'one',text:'Looking for partition',url:'https://www.facebook.com/groups/12/posts/999/',archivedAt:'2026-12-01',notes:'Keep my note',status:'Contacted'};
  const db={groups:[],leads:[lead]};const context={db,URL,URLSearchParams,$:()=>({open:false}),save:()=>true,render:()=>{}};
  vm.runInNewContext(fn('safeFacebook','function canonical')+fn('canonical','function toast')+fn('importScan','function paintScanner'),context);
  context.importScan({mode:'resolve',leads:[{hasCommentIcon:true,linkMethod:'comment',text:lead.text,targetText:lead.text,url:'https://www.facebook.com/groups/12/posts/34/'}]});
  assert.equal(lead.url,'https://www.facebook.com/groups/12/posts/34/');assert.equal(lead.archivedAt,'2026-12-01');assert.equal(lead.notes,'Keep my note');assert.equal(lead.status,'Contacted');assert.equal(db.leads.length,1);
});

function commentFixture({hasComment=true,disabled=false,hidden=false,plainText=false,dialogOnly=false,exposeLink=true}={}){
  const source=fs.readFileSync(path.join(__dirname,'../extension/reader.js'),'utf8');
  const before='https://www.facebook.com/search/posts/?q=partition',destination='https://www.facebook.com/groups/12/permalink/34/';
  const location={href:before};let clicked=0,opened=false;
  const link={href:destination+'?comment_id=56',closest:()=>null};
  const close={click:()=>{opened=false;location.href=before}};
  const dialog={innerText:'Person’s Post Looking for partition near Electra',querySelector:q=>q==='[aria-label="Close"]'?close:null,querySelectorAll:()=>exposeLink?[link]:[]};
  const comment={innerText:'9',getAttribute:key=>key==='aria-label'?"Comment on Person's post, 9 comments":key==='aria-disabled'&&disabled?'true':null,getClientRects:()=>hidden?[]:[{}],scrollIntoView:()=>{},click:()=>{clicked++;opened=true;if(!dialogOnly&&exposeLink)location.href=destination}};
  const card={innerText:'Group Person Looking for partition near Electra 9',parentElement:null,querySelector:()=>({}),querySelectorAll:q=>q==='a[href]'?[{href:'https://www.facebook.com/groups/12/posts/999/'}]:hasComment?[comment]:[]};
  comment.parentElement=card;
  const message={innerText:'Looking for partition near Electra',parentElement:card,contains:()=>false};
  const document={body:{},querySelectorAll:q=>q==='[role="dialog"]'?(opened?[dialog]:[]):q.includes('story_message')?(plainText?[]:[message]):hasComment?[comment]:[]};
  const context={document,location,URL,URLSearchParams,setTimeout:fn=>fn(),history:{back:()=>{location.href=before;opened=false}}};
  vm.runInNewContext(source.slice(source.indexOf('async function resolveFacebookPost(')),context);
  return {context,location,before,destination,clicked:()=>clicked};
}

test('comment icon opens the original post, ignoring a misleading link on the result',async()=>{
  for(const options of [{},{plainText:true},{dialogOnly:true}]){
    const f=commentFixture(options);const result=await f.context.resolveFacebookPost('Looking for partition near Electra');
    assert.equal(f.clicked(),1);assert.equal(result.url,f.destination);assert.equal(result.linkMethod,'comment');assert.equal(result.hasCommentIcon,true);assert.equal(f.location.href,f.before);
  }
});

test('missing, disabled, or hidden comment controls cannot produce a saved post link',async()=>{
  for(const options of [{hasComment:false},{disabled:true},{hidden:true}]){
    const f=commentFixture(options);const result=await f.context.resolveFacebookPost('Looking for partition near Electra');assert.equal(result.url,'');assert.equal(f.clicked(),0);
  }
  const f=commentFixture({dialogOnly:true,exposeLink:false});assert.equal((await f.context.resolveFacebookPost('Looking for partition near Electra')).url,'');assert.equal(f.clicked(),1);
});

test('RoomRadar rejects search results without a comment-confirmed original post link',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../dist/app.js'),'utf8');const fn=(name,end)=>source.slice(source.indexOf('function '+name+'('),source.indexOf(end,source.indexOf('function '+name+'(')));
  const db={groups:[],leads:[]};const context={db,URL,URLSearchParams,crypto:require('node:crypto').webcrypto,save:()=>true,render:()=>{}};
  vm.runInNewContext(fn('safeFacebook','function canonical')+fn('canonical','function toast')+fn('importScan','function paintScanner'),context);
  const post={text:'Looking for partition',url:'https://www.facebook.com/groups/12/posts/34/',searchUrl:'https://www.facebook.com/search/posts/?q=partition'};
  context.importScan({mode:'search',leads:[post,{...post,hasCommentIcon:true},{...post,hasCommentIcon:true,linkMethod:'comment',url:post.searchUrl}]});assert.equal(db.leads.length,0);
  context.importScan({mode:'search',leads:[{...post,hasCommentIcon:true,linkMethod:'comment'}]});assert.equal(db.leads.length,1);
});

test('scan saves only criteria matches with comments and a recovered original address',async()=>{
  require('../dist/criteria.js');const source=fs.readFileSync(path.join(__dirname,'../extension/runner.js'),'utf8');
  const start=source.indexOf('async function searchPosts()'),end=source.indexOf("document.querySelector('#cancel')",start),calls=[];
  const scan={mode:'search',criteria:{keywords:'partition',minPrice:'1200',maxPrice:'1500',includeUnknown:true},startedAt:'2026-12-01T12:00:00Z',leads:[],checked:0,candidates:0,completed:0,passes:1,errors:[]};
  const post=(suffix,hasCommentIcon=true)=>({text:'Looking for partition AED 1300 '+suffix,url:'https://www.facebook.com/groups/12/posts/'+suffix+'/',hasCommentIcon});
  const context={scan,RoomCriteria:global.RoomCriteria,ScannerRules:rules,chrome:{tabs:{create:async()=>({id:1})}},load:async()=>{},check:async()=>{},sleep:async()=>{},update:async patch=>Object.assign(scan,patch),recoverPostLink:async text=>{calls.push(text);return text.endsWith('valid')?'https://www.facebook.com/groups/12/posts/123/':''},read:async(mode,scroll)=>{calls.push(scroll?'scroll':'read');return {posts:[post('missing',false),post('unresolved'),post('valid'),{...post('expensive'),text:'Looking for partition AED 2200 expensive'}]}}};
  vm.runInNewContext(source.slice(start,end),context);await context.searchPosts();
  assert.equal(scan.leads.length,1);assert.equal(scan.leads[0].url,'https://www.facebook.com/groups/12/posts/123/');assert.equal(scan.leads[0].linkMethod,'comment');assert.equal(scan.skippedNoComment,1);assert.equal(scan.unresolvedLinks,1);
  assert.deepEqual(calls,['read','Looking for partition AED 1300 unresolved','Looking for partition AED 1300 valid','scroll']);
});

test('scan save summary accounts for every collected match without reviving hidden history',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../dist/app.js'),'utf8');const fn=(name,end)=>source.slice(source.indexOf('function '+name+'('),source.indexOf(end,source.indexOf('function '+name+'(')));
  const post=(id,text)=>({id,text,url:`https://www.facebook.com/groups/12/posts/${id}/`,hasCommentIcon:true,linkMethod:'comment',status:'New'});
  const active=post('1','Looking for partition one'),archived={...post('2','Looking for partition two'),archivedAt:'2026-12-01'},cleared={...post('3','Looking for partition three'),clearedAt:'2026-12-01'};
  const db={leads:[active,archived,cleared]};const context={db,URL,URLSearchParams};
  vm.runInNewContext(fn('safeFacebook','function canonical')+fn('canonical','function toast')+fn('scanImportSummary','function scanImportMarkup'),context);
  const scan={mode:'search',leads:[active,{...active},{...active,text:'A different request with the same link'},archived,cleared,{text:'No verified link'},post('4','Not imported yet')]};
  const r=context.scanImportSummary(scan);assert.equal(r.received,7);assert.equal(r.inbox,1);assert.equal(r.repeated,1);assert.equal(r.linkConflicts,1);assert.equal(r.archived,1);assert.equal(r.cleared,1);assert.equal(r.rejected,1);assert.equal(r.unsaved,1);assert.equal(r.items.length,7);
  assert.equal(archived.archivedAt,'2026-12-01');assert.equal(cleared.clearedAt,'2026-12-01');
});

test('a failed scan save rolls back and the same collected scan can be retried',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../dist/app.js'),'utf8');const fn=(name,end)=>source.slice(source.indexOf('function '+name+'('),source.indexOf(end,source.indexOf('function '+name+'(')));
  const db={groups:[],leads:[]};let writable=false;const context={db,URL,URLSearchParams,crypto:require('node:crypto').webcrypto,save:()=>writable,render:()=>{}};
  vm.runInNewContext(fn('safeFacebook','function canonical')+fn('canonical','function toast')+fn('importScan','function paintScanner'),context);
  const scan={mode:'search',leads:[{hasCommentIcon:true,linkMethod:'comment',text:'Looking for partition',url:'https://www.facebook.com/groups/12/posts/34/'}]};
  assert.equal(context.importScan(scan),false);assert.equal(db.leads.length,0);assert.equal(context.scanImportSummary(scan,true).unsaved,1);
  writable=true;assert.equal(context.importScan(scan),true);assert.equal(db.leads.length,1);assert.equal(context.scanImportSummary(scan).inbox,1);
});

test('view saved scan leads clears display filters without changing saved lead criteria',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../dist/app.js'),'utf8');const start=source.indexOf('function showScanInbox('),end=source.indexOf('function paintScanner(',start);
  const fields=new Map();for(const id of ['#search','#type-filter','#area-filter'])fields.set(id,{value:'old filter'});fields.set('#scan-dialog',{open:false});
  const context={scannerImportReport:{leadIds:['saved']},scanInboxIds:null,statusFilter:'Archived',$:id=>fields.get(id),$$:()=>[],view:()=>{},render:()=>{}};
  vm.runInNewContext(source.slice(start,end),context);context.showScanInbox();assert.equal(context.statusFilter,'all');assert.equal(context.scanInboxIds.has('saved'),true);for(const id of ['#search','#type-filter','#area-filter'])assert.equal(fields.get(id).value,'');
});

test('later scans restore cleared requests in place while archived records never return',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../dist/app.js'),'utf8');const fn=(name,end)=>source.slice(source.indexOf('function '+name+'('),source.indexOf(end,source.indexOf('function '+name+'(')));
  const request=(id)=>({id,text:'Looking for partition '+id,url:`https://www.facebook.com/groups/12/posts/${id}/`,hasCommentIcon:true,linkMethod:'comment',status:'New',notes:'Keep note '+id});
  const cleared={...request('1'),clearedAt:'2026-12-01',clearedScanId:'previous'},legacy={...request('2'),clearedAt:'2026-12-01'},archived={...request('3'),archivedAt:'2026-12-01',clearedAt:'2026-12-01',clearedScanId:'previous'};
  const db={groups:[],leads:[cleared,legacy,archived]};const context={db,URL,URLSearchParams,save:()=>true,render:()=>{}};
  vm.runInNewContext(fn('safeFacebook','function canonical')+fn('canonical','function toast')+fn('importScan','function paintScanner'),context);
  const scan={id:'previous',mode:'search',leads:[request('1'),request('2'),request('3')]};context.importScan(scan);
  assert.equal(cleared.clearedAt,'2026-12-01');assert.equal(legacy.clearedAt,undefined);
  const next={...scan,id:'next'};context.importScan(next);context.importScan(next);
  assert.equal(cleared.clearedAt,undefined);assert.equal(cleared.clearedScanId,undefined);assert.equal(cleared.id,'1');assert.equal(cleared.status,'New');assert.equal(cleared.notes,'Keep note 1');assert.equal(db.leads.length,3);
  assert.equal(archived.archivedAt,'2026-12-01');assert.equal(archived.clearedAt,'2026-12-01');assert.equal(context.scanImportSummary(next).inbox,2);
});
