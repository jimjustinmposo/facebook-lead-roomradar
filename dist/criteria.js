/* Shared, deterministic criteria rules. Dates are post dates, never collection dates. */
(function(root){
  const defaults={days:'',keywords:'',keywordMode:'all',minPrice:'',maxPrice:'',includeUnknown:false,enabled:true};
  function terms(c){return String(c.keywords||'').split(',').map(t=>t.trim().toLowerCase()).filter(Boolean)}
  function matches(lead,c,now=Date.now()){
    if(!c?.enabled)return true;
    if(c.days){const posted=Date.parse(lead.postedAt||'');if(!Number.isFinite(posted)){if(!c.includeUnknown)return false}else{const age=now-posted;if(age<0||age>Number(c.days)*86400000)return false}}
    const keys=terms(c),description=String(lead.text||'').toLowerCase();
    if(keys.length&&!(c.keywordMode==='any'?keys.some(k=>description.includes(k)):keys.every(k=>description.includes(k))))return false;
    if(c.minPrice!==''||c.maxPrice!==''){const budget=lead.budget;const amount=Number(budget);if(budget==null||String(budget).trim()===''||!Number.isFinite(amount)||amount<0){if(!c.includeUnknown)return false}else if((c.minPrice!==''&&amount<Number(c.minPrice))||(c.maxPrice!==''&&amount>Number(c.maxPrice)))return false}
    return true;
  }
  function summary(c){const result=[];if(c.days)result.push(Number(c.days)===1?'Last 24 hours':`Last ${c.days} days`);if(terms(c).length)result.push(`${c.keywordMode==='any'?'Any':'All'}: ${String(c.keywords).trim()}`);if(c.minPrice!==''||c.maxPrice!=='')result.push(c.minPrice!==''&&c.maxPrice!==''?`AED ${c.minPrice}–${c.maxPrice} / month`:c.minPrice!==''?`From AED ${c.minPrice} / month`:`Up to AED ${c.maxPrice} / month`);return result}
  function toLocalInput(value){const d=new Date(value||'');if(!Number.isFinite(d.getTime()))return '';return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
  root.RoomCriteria={defaults,matches,summary,toLocalInput};
})(typeof globalThis!=='undefined'?globalThis:this);
