const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../dist/criteria.js');
const {matches,defaults}=global.RoomCriteria;
const now=Date.parse('2026-12-01T12:00:00Z');
const rule=changes=>({...defaults,...changes});
test('posting-age bounds use post time and include the exact cutoff',()=>{
  const c=rule({days:'1'});
  assert.equal(matches({postedAt:'2026-11-30T12:00:00Z'},c,now),true);
  assert.equal(matches({postedAt:'2026-11-30T11:59:59Z'},c,now),false);
  assert.equal(matches({postedAt:'2026-12-02T12:00:00Z'},c,now),false);
  assert.equal(matches({added:'2026-12-01'},c,now),false);
});
test('unknown values require explicit inclusion; known out-of-range values still fail',()=>{
  const c=rule({days:'7',minPrice:'800',maxPrice:'1200'});
  assert.equal(matches({},c,now),false);
  assert.equal(matches({}, {...c,includeUnknown:true},now),true);
  assert.equal(matches({budget:'1201'},{...c,includeUnknown:true},now),false);
  assert.equal(matches({budget:'not stated'},{...c,includeUnknown:false},now),false);
});
test('price ranges include boundaries and preserve zero',()=>{
  const c=rule({minPrice:'800',maxPrice:'1200'});
  for(const budget of ['800','1200'])assert.equal(matches({budget},c,now),true);
  for(const budget of ['799','1201',''])assert.equal(matches({budget},c,now),false);
  assert.equal(matches({budget:0},rule({minPrice:'0',maxPrice:'0'}),now),true);
});
test('description phrases are case insensitive with all/any matching',()=>{
  const c=rule({keywords:' PARTITION , Electra Park '});
  assert.equal(matches({text:'Partition near ELECTRA PARK'},c,now),true);
  assert.equal(matches({text:'Partition near Al Ain'},c,now),false);
  assert.equal(matches({text:'Partition near Al Ain'},{...c,keywordMode:'any'},now),true);
  assert.equal(matches({text:'Room',notes:'Partition Electra Park'},c,now),false);
});
test('all criteria combine and pausing restores all requests',()=>{
  const c=rule({days:'3',keywords:'partition',minPrice:'900',maxPrice:'1300'});
  const lead={postedAt:'2026-11-30T12:00:00Z',text:'Single partition',budget:'1100'};
  assert.equal(matches(lead,c,now),true);
  assert.equal(matches({...lead,budget:'1500'},c,now),false);
  assert.equal(matches({}, {...c,enabled:false},now),true);
});
