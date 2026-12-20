import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read=p=>fs.readFileSync(p,'utf8');
const focus=read('web/content-focus-e.js').replace('  if (window.BCCExperimentalMode) return;\n','');
const baseline=read('web/experimental-base-e.js').replace('  if (!window.BCCExperimentalMode) return;\n','');
assert.equal(baseline,focus,'Experimental starts with an exact Content Focus JS snapshot');
assert.equal(read('web/experimental-base-e.css'),'/* Frozen Content Focus presentation, copied 1 Dec 2026. */\n@scope (body[data-experimental="1"]) {\n'+read('web/content-focus-e.css')+'\n}\n','CSS snapshot preserves every original rule');
for(const [path,expected] of [['/?design=e&part=6',true],['/shop?part=6',true],['/?design=unknown&part=6',true],['/?design=a&part=6',true],['/shop?design=h&part=6',true],['/?design=e&part=5',false],['/?design=b&part=6',false],['/ops?part=6',false]]) {
  const location=new URL('https://example.com'+path),window={};
  vm.runInNewContext(read('web/experimental-mode-e.js'),{location,window,URL});assert.equal(window.BCCExperimentalMode,expected,path);
}
const productionWindow={BCCRelease:{production:true}};
vm.runInNewContext(read('web/experimental-mode-e.js'),{location:new URL('https://example.com/?part=6'),window:productionWindow,URL});
assert.equal(productionWindow.BCCExperimentalMode,false,'Experimental never promotes itself into the production default');
// Both registration layers must exit before touching the other variant's page functions.
vm.runInNewContext(read('web/content-focus-e.js'),{window:{BCCExperimentalMode:true}});
vm.runInNewContext(read('web/experimental-base-e.js'),{window:{BCCExperimentalMode:false}});
vm.runInNewContext(read('web/experimental-e.js'),{window:{BCCExperimentalMode:false}});

const labels=['Bottle','Support','Bottle with name','Dose','The form','Routine','Label facts','Source','Support','Routine','Extra'];
const images=labels.map((label,i)=>({src:'/image-'+i,label}));
const document={body:{dataset:{experimental:'1'}},addEventListener(){},getElementById(){return null;}};
const window={BCCExperimentalMode:true,BCCSite:{themes:{e:{}}},BCCGalleryE:{images:()=>images},BCCContentFocusCopy:{}};
vm.runInNewContext(read('web/experimental-e.js'),{window,document});
const curated=window.BCCGalleryE.images({id:'test'});
assert.equal(curated.length,7);
assert.equal(curated[0].src,images[0].src);
assert.equal(new Set(curated.map(g=>g.src)).size,curated.length);
assert.ok(curated.some(g=>g.label==='Routine'));
assert.ok(curated.some(g=>g.label==='Label facts'));
assert.equal(images.length,11,'Admin image list is never mutated');
document.body.dataset.experimental='';assert.equal(window.BCCGalleryE.images({}),images,'Other variants receive every admin image unchanged');
console.log('Experimental snapshot, registration isolation, theme mode and gallery curation checks passed.');

// Responsive URLs must point at real files, including after any future source-list changes.
const sources=JSON.parse(read('deploy/experimental-image-sources.json'));
let originalBytes=0, thumbnailBytes=0;
for(const src of sources) {
  const candidates=window.BCCExperimental.imageCandidates(src).split(', ');
  assert.ok(candidates.length>=1,src);
  for(const candidate of candidates) assert.ok(fs.existsSync(candidate.split(' ')[0].slice(1)),candidate);
  originalBytes+=fs.statSync(src.slice(1)).size;
  thumbnailBytes+=fs.statSync(candidates[0].split(' ')[0].slice(1)).size;
}
assert.ok(thumbnailBytes<originalBytes*.15,'Thumbnail candidates substantially reduce gallery transfer');
assert.equal(window.BCCExperimental.imageCandidates('/api/catalog-media/new-upload'),'','New admin images retain their original URL');

const labelsByProduct=JSON.parse(read('web/label-records.json'));
for(const [id,p] of Object.entries(labelsByProduct)) {
  const qs=window.BCCExperimental.productQuestions(p,['Delivery: ₹75.','Dispatch: Ships in 3–4 days.']);
  assert.equal(qs.length,5,id);
  assert.ok(qs.some(q=>q[1]===p.directions),id+' keeps the full directions');
  assert.ok(qs.some(q=>q[1]===p.allergens),id+' keeps the full allergen statement');
  assert.ok(qs.some(q=>q[1]===p.storage),id+' keeps the full storage statement');
}

// Opt-in, deduplication and event payload privacy: no IDs, search terms or customer fields.
const sent=[],preferences={analytics:false},sessionData=new Map();
const eventDoc={body:{dataset:{experimental:'1'}},addEventListener(){},getElementById(){return null;}};
const eventWindow={BCCExperimentalMode:true,BCCSite:{themes:{e:{}}},BCCContentFocusCopy:{},BCCApp:{api:async(path,payload)=>sent.push({path,payload})}};
const scope={window:eventWindow,document:eventDoc,location:{pathname:'/omega3-fishoil'},
  localStorage:{getItem:()=>JSON.stringify(preferences)},sessionStorage:{getItem:k=>sessionData.get(k),setItem:(k,v)=>sessionData.set(k,v)}};
// Expose the real stage function only in this test VM, without adding a public production test API.
vm.runInNewContext(read('web/experimental-e.js').replace('  function detailPicture(tile) {','  window.stageForTest=flowStage;\n  function detailPicture(tile) {'),scope);
eventWindow.BCCExperimental.event('cart_add');eventWindow.stageForTest('checkout entered');
assert.equal(sent.length,0,'No tracking without opt-in');assert.equal(sessionData.size,0);
preferences.analytics=true;
eventWindow.BCCExperimental.event('product_view');eventWindow.BCCExperimental.event('product_view');
assert.equal(sent.length,1,'Product redraws count once');
scope.location.pathname='/checkout';
for(const stage of ['checkout entered','details started','checkout submitted','payment reached','payment started']) {
  eventWindow.stageForTest(stage,'BCC-PRIVATE-ORDER');eventWindow.stageForTest(stage,'BCC-PRIVATE-ORDER');
}
eventWindow.stageForTest('order confirmed','BCC-UNRELATED');assert.equal(sent.length,6);
scope.location.pathname='/orders/BCC-PRIVATE-ORDER';eventWindow.stageForTest('order confirmed','BCC-PRIVATE-ORDER');
assert.equal(sent.length,7);assert.equal(sent.at(-1).payload.page,'/orders');
assert.ok(sent.every(e=>Object.keys(e.payload).sort().join(',')==='detail,name,page'));
assert.ok(!JSON.stringify(sent).includes('BCC-'),'Order IDs never enter analytics');
preferences.analytics=false;eventWindow.BCCExperimental.event('cart_add');assert.equal(sent.length,7,'Revoking consent stops tracking');
console.log('Responsive assets, label-backed FAQs, opt-in analytics, stage deduplication and payload privacy passed.');
