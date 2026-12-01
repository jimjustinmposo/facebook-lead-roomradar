// Runs only in the sender-owned Facebook tab for a single user-reviewed draft.
async function facebookComment(job,submit){
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
  const visible=e=>Boolean(e.getClientRects().length)&&getComputedStyle(e).visibility!=='hidden';
  const postId=raw=>{try{const u=new URL(raw);return u.pathname.match(/\/(?:posts|permalink)\/([^/]+)/)?.[1]||u.searchParams.get('story_fbid')||''}catch{return ''}};
  if(/checkpoint|\/login|\/recover/.test(location.pathname)||[...document.querySelectorAll('input[type="password"]')].some(visible))return {status:'failed',message:'Facebook requires login or verification. Sign in, then try Send again.'};
  if(!postId(job.url)||postId(job.url)!==postId(location.href))return {status:'failed',message:'Facebook did not open the expected original post. No comment was submitted.'};
  const editors=()=>{
    const candidates=[...document.querySelectorAll('[contenteditable="true"][role="textbox"]')].filter(e=>visible(e)&&/^(?:comment as\b|write a (?:public )?comment\b|comment\b)/i.test(e.getAttribute('aria-label')||e.getAttribute('data-placeholder')||'')&&!/reply/i.test(e.getAttribute('aria-label')||''));
    const dialog=[...document.querySelectorAll('[role="dialog"]')].reverse().find(d=>candidates.some(e=>d.contains(e)));
    return dialog?candidates.filter(e=>dialog.contains(e)):candidates;
  };
  let editor;
  for(let i=0;i<60;i++){editor=editors()[0];if(editor)break;await sleep(250)}
  if(!editor)return {status:'failed',message:'No comment composer is available on this post. No comment was submitted.'};
  if(!editor.isConnected||!visible(editor)){editor.scrollIntoView?.({behavior:'instant',block:'center'});await sleep(500);}
  if(!submit){
    if(clean(editor.innerText))return {status:'failed',message:'Facebook already has text in the composer. The sender did not overwrite or submit it.'};
    editor.focus();
    if(!document.execCommand('insertText',false,job.text)||clean(editor.innerText)!==clean(job.text))return {status:'failed',message:'Could not place the complete draft in Facebook’s composer. No comment was submitted.'};
    return {status:'prepared',message:'Draft placed in the original post’s comment composer.'};
  }
  if(clean(editor.innerText)!==clean(job.text))return {status:'failed',message:'The Facebook composer no longer matches your draft. No comment was submitted.'};
  let button;
  for(let attempt=0;attempt<12&&!button;attempt++){
    let scope=editor.closest('form')||editor.parentElement;
    for(let depth=0;scope&&depth<8;depth++,scope=scope.parentElement){
      if(scope.querySelectorAll('[contenteditable="true"][role="textbox"]').length>1)break;
      button=[...scope.querySelectorAll('button,[role="button"]')].find(e=>visible(e)&&!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&/^(?:post comment|comment|submit)$/i.test(e.getAttribute('aria-label')||e.innerText||''));
      if(button||scope.getAttribute('role')==='dialog')break;
    }
    if(!button)await sleep(250);
  }
  if(!button)return {status:'failed',message:'The Post comment button is unavailable. No comment was submitted.'};
  const ownName=(editor.getAttribute('aria-label')||'').match(/^Comment as (.+)$/i)?.[1];
  const comments=()=>[...document.querySelectorAll('[role="article"]')].filter(e=>clean(e.innerText).includes(clean(job.text))&&(!ownName||(e.getAttribute('aria-label')||'').startsWith('Comment by '+ownName+' ')));
  const before=comments().length;
  button.click();
  for(let i=0;i<60;i++){
    await sleep(250);
    const published=comments();
    const currentEditors=editors();const cleared=currentEditors.length?currentEditors.every(e=>!clean(e.innerText)):!editor.isConnected;
    if(cleared&&published.length>before&&!published.some(e=>/posting…|posting\.\.\.|couldn.t post|try again/i.test(e.innerText)))return {status:'confirmed',message:'Your comment is visible on the original Facebook post.'};
    if([...document.querySelectorAll('[role="alert"]')].some(e=>visible(e)&&/couldn.t (?:post|comment)|unable to (?:post|comment)|try again|comments? (?:are |is )?(?:turned off|disabled)/i.test(e.innerText)))return {status:'unknown',message:'Facebook reported a problem after submission. Check the original post before trying again.'};
  }
  return {status:'unknown',message:'Submission started, but the posted comment could not be confirmed. Check the original post. RoomRadar has not marked this lead Contacted.'};
}
