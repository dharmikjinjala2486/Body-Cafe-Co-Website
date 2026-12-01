import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read=p=>fs.readFileSync(p,'utf8');
const focus=read('web/content-focus-e.js').replace('  if (window.BCCExperimentalMode) return;\n','');
const baseline=read('web/experimental-base-e.js').replace('  if (!window.BCCExperimentalMode) return;\n','');
assert.equal(baseline,focus,'Experimental starts with an exact Content Focus JS snapshot');
assert.equal(read('web/experimental-base-e.css'),'/* Frozen Content Focus presentation, copied 1 Dec 2026. */\n@scope (body[data-experimental="1"]) {\n'+read('web/content-focus-e.css')+'\n}\n','CSS snapshot preserves every original rule');
for(const [path,expected] of [['/?design=e&part=6',true],['/shop?part=6',true],['/?design=unknown&part=6',true],['/?design=e&part=5',false],['/?design=b&part=6',false],['/ops?part=6',false]]) {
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
