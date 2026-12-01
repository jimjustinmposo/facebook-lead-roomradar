// Injected only into the scanner-owned Facebook tab. Reads rendered DOM only.
async function readFacebook(mode,scroll){
  const visible=el=>Boolean(el.getClientRects().length);
  if(/checkpoint|\/login|\/recover/.test(location.pathname)||[...document.querySelectorAll('input[type="password"]')].some(visible))return {blocked:true,message:'Facebook requires login or account verification.'};
  if(mode==='groups'){
    if(!/^\/groups\/joins\/?$/.test(location.pathname))return {waiting:true,groups:[],message:'Facebook did not open the joined-groups list.'};
    const heading=[...document.querySelectorAll('h1,h2,h3,[role="heading"]')].find(h=>/(?:all\s+)?groups.*(?:joined|belong)|joined.*groups/i.test(h.innerText));
    const expected=heading?.innerText.match(/\(([\d,]+)\)/)?.[1];
    const mains=[...document.querySelectorAll('main,[role="main"]')];
    // The title can change or be absent. Membership comes from this list's URLs,
    // not from an exact English heading or a heading's immediate parent.
    const anchors=[...(mains.length?mains:[document]).flatMap(root=>[...root.querySelectorAll('a[href*="/groups/"]')])].filter(a=>!a.closest('nav,[role="navigation"],header,[role="banner"]'));
    const groups=[];const links=[];
    for(const a of anchors){
      let u;try{u=new URL(a.href,location.href)}catch{continue}
      const m=u.pathname.match(/^\/groups\/([^/]+)\/?$/);
      if(u.hostname!=='www.facebook.com'||!m||['feed','joins','discover','create','search','notifications'].includes(m[1]))continue;
      const name=(a.innerText||a.getAttribute('aria-label')||a.querySelector('img')?.alt||'').trim();
      if(!name||/^(?:view|visit|see) group$/i.test(name))continue;
      groups.push({url:`https://www.facebook.com/groups/${m[1]}/`,name});links.push(a);
    }
    if(scroll){links[links.length-1]?.scrollIntoView({block:'end'});window.scrollBy(0,innerHeight*.8)}
    return {groups,expected:Number(expected?.replace(/,/g,''))||0,waiting:!groups.length,message:groups.length?'Joined-group links read from the membership list.':'No joined-group links loaded yet. Facebook may be showing a loading or unavailable page.'};
  }
  const isComment=el=>el.getAttribute('aria-disabled')!=='true'&&Boolean(el.getClientRects().length)&&/^(?:comment(?: on .*post)?(?:,.*)?|comments?|[\d,.]+\s*[km]?\s+comments?)$/i.test((el.getAttribute('aria-label')||el.innerText||'').trim());
  const comments=card=>[...card.querySelectorAll('[role="button"],button,a[href]')].filter(isComment);
  const searching=location.pathname.startsWith('/search/');
  const feed=document.querySelector('[role="feed"]')||(searching?document.querySelector('main,[role="main"]'):null);
  if(!feed)return {waiting:true,posts:[],message:'No readable post results found; Facebook may still be loading.'};
  const roots=new Set();
  for(const message of feed.querySelectorAll('[data-ad-rendering-role="story_message"],[data-ad-preview="message"],[data-ad-comet-preview="message"]')){
    let card=message.parentElement;
    while(card&&card!==feed){if(comments(card).length&&(card.querySelector('[data-ad-rendering-role="profile_name"]')||[...card.querySelectorAll('h2,h3')].some(h=>!message.contains(h)))){roots.add(card);break}card=card.parentElement}
  }
  for(const heading of feed.querySelectorAll('h2,h3,[role="heading"][aria-level="3"]')){
    let card=heading.parentElement;
    while(card&&card!==feed){const controls=[...card.querySelectorAll('[role="button"],button')];if(controls.some(isComment)){roots.add(card);break}card=card.parentElement}
  }
  for(const unit of feed.querySelectorAll('[data-pagelet^="FeedUnit_"]'))roots.add(unit);
  const posts=[];
  for(const card of roots){
    if(!comments(card).length)continue;
    const message=card.querySelector('[data-ad-rendering-role="story_message"],[data-ad-preview="message"],[data-ad-comet-preview="message"]');
    const profile=card.querySelector('[data-ad-rendering-role="profile_name"]');
    const userLink=card.querySelector('a[href*="/user/"],a[href*="profile.php"]');
    const groupLink=[...card.querySelectorAll('a[href]')].find(a=>/^\/groups\/[^/]+\/?$/.test(new URL(a.href,location.href).pathname));
    const profileIsGroup=profile&&groupLink&&profile.contains(groupLink);
    const author=(userLink?.innerText||(!profileIsGroup?profile?.innerText:'')||'Unknown author').trim();
    let text=message?.innerText.trim();
    if(!text){const clone=card.cloneNode(true);clone.querySelectorAll('[role="article"],[role="button"],button,textarea,[contenteditable="true"],blockquote').forEach(e=>e.remove());const lines=(clone.innerText||clone.textContent||'').split('\n').map(t=>t.trim()).filter(Boolean);const start=lines.findIndex(t=>/looking\s+for|seeking|need|wanted|searching|naghahanap|hanap\s/i.test(t));if(start<0)continue;text=lines.slice(start).join('\n').slice(0,3000)}
    if(!text)continue;
    const anchor=[...card.querySelectorAll('a[href]')].find(a=>{if(message?.contains(a))return false;const u=new URL(a.href,location.href);return !u.searchParams.has('comment_id')&&(/\/(?:posts|permalink)\/[^/?]+/.test(u.pathname)||((u.pathname==='/permalink.php'||u.pathname==='/story.php')&&u.searchParams.has('story_fbid'))) });
    let url='';if(anchor){const u=new URL(anchor.href,location.href);const keep=new URLSearchParams();for(const key of ['story_fbid','id'])if(u.searchParams.has(key))keep.set(key,u.searchParams.get(key));u.search=keep.toString();u.hash='';url=u.href}
    const datetime=card.querySelector('time[datetime]')?.getAttribute('datetime');
    const unix=Number(card.querySelector('abbr[data-utime]')?.getAttribute('data-utime'));
    let postedAt=datetime&&Number.isFinite(Date.parse(datetime))?new Date(datetime).toISOString():unix>0?new Date(unix*1000).toISOString():'';
    if(!postedAt&&anchor){const label=anchor.getAttribute('aria-label')||anchor.getAttribute('title')||anchor.innerText;const relative=label?.match(/^\s*(\d+)\s*(minute|hour|day|week|m|h|d|w)s?(?:\s+ago)?\s*$/i);if(relative){const unit=relative[2].toLowerCase()[0],duration={m:60000,h:3600000,d:86400000,w:604800000}[unit];postedAt=new Date(Date.now()-Number(relative[1])*duration).toISOString()}}
    posts.push({hasCommentIcon:true,name:author.slice(0,150),text:text.slice(0,3000),url,postedAt,groupUrl:groupLink?new URL(groupLink.href,location.href).origin+new URL(groupLink.href,location.href).pathname:'',groupName:groupLink?.innerText?.trim()||'',searchUrl:searching?location.href:''});
  }
  if(scroll){const last=[...roots].pop();last?.scrollIntoView({block:'end'});window.scrollBy(0,innerHeight*.85)}
  return {posts};
}

// Open the matching result through its comment control, then capture that post.
// Never accept a search-result timestamp as the original-post address.
async function resolveFacebookPost(text){
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const clean=s=>String(s||'').replace(/\s+/g,' ').trim().toLowerCase();
  const isComment=el=>el.getAttribute('aria-disabled')!=='true'&&Boolean(el.getClientRects().length)&&/^(?:comment(?: on .*post)?(?:,.*)?|comments?|[\d,.]+\s*[km]?\s+comments?)$/i.test((el.getAttribute('aria-label')||el.innerText||'').trim());
  const comments=card=>[...card.querySelectorAll('[role="button"],button,a[href]')].filter(isComment);
  function postUrl(raw){try{const u=new URL(raw,location.href);if(!['www.facebook.com','facebook.com','m.facebook.com'].includes(u.hostname))return '';u.hostname='www.facebook.com';const multi=u.searchParams.get('multi_permalinks');const group=u.pathname.match(/^\/groups\/([^/]+)\/?$/);if(group&&multi&&/^[a-zA-Z0-9]+$/.test(multi))return `${u.origin}/groups/${group[1]}/posts/${multi}/`;if(/\/(?:posts|permalink)\/[^/?]+/.test(u.pathname)){u.search='';u.hash='';return u.href}if(['/story.php','/permalink.php'].includes(u.pathname)&&u.searchParams.has('story_fbid')){const q=new URLSearchParams();for(const k of ['story_fbid','id'])if(u.searchParams.has(k))q.set(k,u.searchParams.get(k));u.search=q.toString();u.hash='';return u.href}return ''}catch{return ''}}
  const selector='[data-ad-rendering-role="story_message"],[data-ad-preview="message"],[data-ad-comet-preview="message"]';
  const target=clean(text).slice(0,180);
  if(!target)return {url:'',error:'No request text to match.'};
  const message=[...document.querySelectorAll(selector)].find(e=>clean(e.innerText).startsWith(target));
  let card=message?.parentElement;
  while(card&&card!==document.body){
    if(comments(card).length&&(card.querySelector('[data-ad-rendering-role="profile_name"]')||card.querySelector('h2,h3,[role="heading"]')))break;
    card=card.parentElement;
  }
  if(!card||card===document.body){
    const cards=new Set();
    for(const control of [...document.querySelectorAll('[role="button"],button,a[href]')].filter(isComment)){
      let parent=control.parentElement;
      while(parent&&parent!==document.body){
        if(parent.querySelector('h2,h3,[role="heading"]')&&clean(parent.innerText).includes(target)){cards.add(parent);break}
        parent=parent.parentElement;
      }
    }
    card=[...cards].sort((a,b)=>a.innerText.length-b.innerText.length)[0];
  }
  const comment=card&&comments(card)[0];
  if(!comment)return {url:'',error:'No comment icon on the matching result.'};
  const before=location.href;
  const oldDialogs=new Set(document.querySelectorAll('[role="dialog"]'));
  comment.scrollIntoView({block:'center'});comment.click();
  let url='',openedDialog;
  for(let i=0;i<32;i++){
    await sleep(250);
    const dialog=[...document.querySelectorAll('[role="dialog"]')].find(d=>!oldDialogs.has(d)&&clean(d.innerText).includes(target));
    if(dialog)openedDialog=dialog;
    const destination=postUrl(location.href);
    if(location.href!==before&&destination){url=destination;break}
    if(dialog){
      // Only inspect the opened post's header, not shared posts or comment links.
      const body=dialog.querySelector(selector);
      const headerLinks=[...dialog.querySelectorAll('a[href]')].filter(a=>!body?.contains(a)&&!a.closest('[role="article"]'));
      url=headerLinks.map(a=>postUrl(a.href)).find(Boolean)||'';
      if(url)break;
    }
  }
  if(openedDialog){const close=openedDialog.querySelector('[aria-label="Close"]');if(close)close.click();else if(location.href!==before)history.back()}
  else if(location.href!==before)history.back();
  for(let i=0;i<24&&location.href!==before;i++)await sleep(150);
  return {url,hasCommentIcon:true,linkMethod:'comment',error:url?'':'Comment opened, but no original-post address was exposed.'};
}
