const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const appSource=read('dist/app.js');
const fn=(name,end)=>appSource.slice(appSource.indexOf('function '+name+'('),appSource.indexOf(end,appSource.indexOf('function '+name+'(')));

test('reply begins with the requested Tagalog greeting and never uses a name or group name',()=>{
  const context={db:{offer:{type:'Partition',area:'Electra',rentMin:'1200',rentMax:'1500',availability:'Available now',details:'Wi-Fi included'}},Intl};
  vm.runInNewContext(fn('makeReply','function openDetail'),context);
  const reply=context.makeReply({name:'Room, Partition,Bed Space for Rent in Abu Dhabi Hamdan street, Electra stre',type:'Room'});
  assert.ok(reply.startsWith('Kabayan nag hahanap po ba kayo ng partition?'));assert.ok(reply.includes('\n\nMay available po akong partition sa Electra for AED 1,200–1,500 per month.'));assert.ok(reply.includes('\n\nAvailable now'));assert.ok(reply.includes('\n\nWi-Fi included'));assert.ok(reply.endsWith('\n\nGusto po ba ninyo ng photos at more details?'));assert.ok(!reply.includes('Hi '));assert.ok(!reply.includes('Room, Partition,Bed Space'));
});

async function deliveryBackground(){
  let listener,closed;const storage={};const opened=[],notified=[];
  const chrome={runtime:{onMessage:{addListener:f=>listener=f},getURL:p=>'chrome-extension://test/'+p},storage:{local:{get:async key=>({[key]:structuredClone(storage[key])}),set:async data=>Object.assign(storage,structuredClone(data))}},tabs:{create:async options=>{opened.push(options);return {id:91}},sendMessage:async(id,message)=>notified.push(message),onRemoved:{addListener:f=>closed=f}}};
  vm.runInNewContext(read('extension/delivery-background.js'),{chrome,APP:'https://roomradar-rental-leads.iridescentanchor5.chatgpt.site',URL,URLSearchParams});
  const app={frameId:0,tab:{id:12},url:'https://roomradar-rental-leads.iridescentanchor5.chatgpt.site/'};
  const sender={tab:{id:91},url:'chrome-extension://test/send.html?delivery=delivery-1'};
  const message={action:'send-comment',deliveryId:'delivery-1',leadId:'lead-1',text:'My edited draft',url:'https://www.facebook.com/groups/12/posts/34/'};
  const send=(m,s=app)=>new Promise(resolve=>listener(m,s,resolve));
  return {storage,opened,notified,app,sender,message,send,closed};
}

test('send is scoped to RoomRadar, validates direct post links, and stores exact text',async()=>{
  const f=await deliveryBackground();assert.ok((await f.send(f.message,{...f.app,url:'https://evil.test/'})).error);
  assert.ok((await f.send({...f.message,url:'https://www.facebook.com/search/posts/?q=partition'})).error);
  const result=await f.send(f.message);assert.equal(result.delivery.text,'My edited draft');assert.equal(result.delivery.status,'pending');assert.equal(f.opened.length,1);
  const repeated=await f.send(f.message);assert.equal(repeated.delivery.id,'delivery-1');assert.equal(f.opened.length,1);
  const duplicate=await f.send({...f.message,deliveryId:'delivery-2'});assert.equal(duplicate.delivery.id,'delivery-1');assert.equal(f.opened.length,1);
});

test('only the owning sender tab can advance delivery, and submitted jobs cannot be resubmitted',async()=>{
  const f=await deliveryBackground();await f.send(f.message);
  assert.ok((await f.send({action:'delivery-update',deliveryId:'delivery-1',status:'confirmed'},f.sender)).error);
  assert.ok((await f.send({action:'delivery-update',deliveryId:'delivery-1',status:'submitted'},{...f.sender,tab:{id:99}})).error);
  assert.equal((await f.send({action:'delivery-update',deliveryId:'delivery-1',status:'submitted'},f.sender)).delivery.status,'submitted');
  assert.ok((await f.send({action:'delivery-update',deliveryId:'delivery-1',status:'submitted'},f.sender)).error);
  const confirmed=await f.send({action:'delivery-update',deliveryId:'delivery-1',status:'confirmed',message:'Visible on Facebook'},f.sender);assert.equal(confirmed.delivery.status,'confirmed');assert.ok(confirmed.delivery.sentAt);
  assert.equal((await f.send({...f.message,deliveryId:'delivery-3'})).delivery.status,'confirmed');assert.equal(f.opened.length,1);
});

test('closing before submission permits a retry; closing after submission records an uncertain outcome',async()=>{
  const f=await deliveryBackground();await f.send(f.message);await f.closed(91);assert.equal(f.storage.deliveries['delivery-1'].status,'failed');
  await f.send({...f.message,deliveryId:'delivery-2'});await f.send({action:'delivery-update',deliveryId:'delivery-2',status:'submitted'},f.sender);await f.closed(91);
  assert.equal(f.storage.deliveries['delivery-2'].status,'unknown');assert.equal((await f.send({...f.message,deliveryId:'delivery-3'})).delivery.id,'delivery-2');
});

test('Contacted and Done happen only for the matching confirmed delivery',()=>{
  const lead={id:'one',status:'New',commentDelivery:{id:'delivery-1',status:'pending'}};let closed=0,saves=0;const context={db:{leads:[lead]},save:()=>{saves++;return true},paintReplyDelivery:()=>{},render:()=>{},current:'one',$:()=>({open:true,close:()=>closed++}),toast:()=>{}};
  vm.runInNewContext(fn('applyDelivery','function watchDeliveries'),context);
  const delivery={id:'delivery-1',leadId:'one',text:'Edited draft',url:'https://www.facebook.com/groups/12/posts/34/'};
  for(const status of ['pending','submitted','unknown','failed']){context.applyDelivery({...delivery,status});assert.equal(lead.status,'New');assert.equal(closed,0)}
  context.applyDelivery({...delivery,id:'wrong',status:'confirmed'});assert.equal(lead.status,'New');
  context.applyDelivery({...delivery,status:'confirmed',sentAt:'2026-12-01T12:00:00Z'});assert.equal(lead.status,'Contacted');assert.equal(closed,1);assert.equal(lead.sentCommentAt,'2026-12-01T12:00:00Z');
  context.applyDelivery({...delivery,status:'confirmed'});assert.equal(closed,1);assert.ok(saves>0);
});

function facebookFixture({url='https://www.facebook.com/groups/12/posts/34/',composer=true,allowPost=true,confirm=true}={}){
  let clicks=0,comments=[];
  const node={getClientRects:()=>[{}],getAttribute:()=>null};
  const button={...node,getAttribute:key=>key==='aria-label'?'Post comment':null,click:()=>{clicks++;if(confirm){editor.innerText='';comments=[{innerText:'Jim Justin My exact edited draft',getAttribute:()=> 'Comment by Jim Justin just now'}]}}};
  const scope={...node,parentElement:null,querySelectorAll:q=>q.includes('contenteditable')?[editor]:allowPost?[button]:[]};
  const editor={...node,innerText:'',getAttribute:key=>key==='aria-label'?'Comment as Jim Justin':null,focus:()=>{},closest:()=>scope,parentElement:scope};
  const document={querySelectorAll:q=>q.includes('input[type')?[]:q.includes('contenteditable')?(composer?[editor]:[]):q==='[role="article"]'?comments:[],execCommand:(cmd,ui,text)=>{editor.innerText=text;return true}};
  const context={document,location:{href:url,pathname:new URL(url).pathname},URL,getComputedStyle:()=>({visibility:'visible'}),setTimeout:fn=>fn()};
  vm.runInNewContext(read('extension/comment.js'),context);
  return {context,editor,clicks:()=>clicks};
}

test('Facebook sender prepares exact text, clicks once, and requires a visible posted comment',async()=>{
  const job={url:'https://www.facebook.com/groups/12/posts/34/',text:'My exact edited draft'};
  const f=facebookFixture();assert.equal((await f.context.facebookComment(job,false)).status,'prepared');assert.equal(f.editor.innerText,job.text);assert.equal(f.clicks(),0);
  assert.equal((await f.context.facebookComment(job,true)).status,'confirmed');assert.equal(f.clicks(),1);
  const uncertain=facebookFixture({confirm:false});await uncertain.context.facebookComment(job,false);assert.equal((await uncertain.context.facebookComment(job,true)).status,'unknown');assert.equal(uncertain.clicks(),1);
});

test('wrong post, missing composer, existing text, edited-away draft and disabled comments never submit',async()=>{
  const job={url:'https://www.facebook.com/groups/12/posts/34/',text:'My exact edited draft'};
  for(const options of [{url:'https://www.facebook.com/groups/12/posts/999/'},{composer:false}]){const f=facebookFixture(options);assert.equal((await f.context.facebookComment(job,false)).status,'failed');assert.equal(f.clicks(),0)}
  const occupied=facebookFixture();occupied.editor.innerText='Existing user text';assert.equal((await occupied.context.facebookComment(job,false)).status,'failed');assert.equal(occupied.editor.innerText,'Existing user text');
  const changed=facebookFixture();await changed.context.facebookComment(job,false);changed.editor.innerText='Different';assert.equal((await changed.context.facebookComment(job,true)).status,'failed');assert.equal(changed.clicks(),0);
  const disabled=facebookFixture({allowPost:false});await disabled.context.facebookComment(job,false);assert.equal((await disabled.context.facebookComment(job,true)).status,'failed');assert.equal(disabled.clicks(),0);
});

test('bridge forwards the reviewed comment and delivery identity only from the RoomRadar origin',async()=>{
  let listener,sent;const origin='https://roomradar-rental-leads.iridescentanchor5.chatgpt.site';const window={addEventListener:(n,fn)=>listener=fn,postMessage:()=>{}};
  const chrome={runtime:{sendMessage:async m=>{sent=m;return {}},onMessage:{addListener:()=>{}},getManifest:()=>({version:'1.0.6'})}};
  vm.runInNewContext(read('extension/bridge.js'),{window,chrome});const data={channel:'roomradar-app',action:'send-comment',requestId:'request-1',deliveryId:'delivery-1',leadId:'lead-1',text:'Reviewed exact draft',url:'https://www.facebook.com/groups/12/posts/34/'};
  await listener({source:window,origin:'https://evil.test',data});assert.equal(sent,undefined);await listener({source:window,origin,data});assert.equal(sent.text,data.text);assert.equal(sent.url,data.url);assert.equal(sent.deliveryId,data.deliveryId);
});

test('Send captures the edited draft once and leaves status New until confirmation arrives',async()=>{
  const lead={id:'lead-1',status:'New',url:'https://www.facebook.com/groups/12/posts/34/'};const commands=[];
  const context={db:{leads:[lead]},sendingLeadIds:new Set(),scannerVersion:'1.0.6',crypto:require('node:crypto').webcrypto,$:()=>({value:'My manually edited draft'}),originalPostUrl:url=>url,paintReplyDelivery:()=>{},save:()=>true,handleScanner:()=>{},watchDeliveries:()=>{},toast:()=>{},openScanner:()=>{},applyDelivery:()=>{},scannerRequest:async(action,args)=>{if(action==='ping')return {version:'1.0.6'};commands.push(args);return {delivery:{id:args.deliveryId,status:'pending'}}}};
  vm.runInNewContext(appSource.slice(appSource.indexOf('async function sendReply(')),context);
  await Promise.all([context.sendReply(lead.id),context.sendReply(lead.id)]);
  assert.equal(commands.length,1);assert.equal(commands[0].text,'My manually edited draft');assert.equal(commands[0].url,lead.url);assert.equal(lead.replyDraft,'My manually edited draft');assert.equal(lead.status,'New');
});
