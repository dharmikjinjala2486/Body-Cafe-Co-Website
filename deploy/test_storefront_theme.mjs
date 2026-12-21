import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Exercise the real theme selection without starting the DOM/application runtime.
const source = fs.readFileSync('web/app.js', 'utf8');
const selection = source.split('const $ =')[0];
function select({connected = false, production = false, requested = '', stored = null} = {}) {
  const body = {dataset: {}};
  const window = {BCCConnectedHosted: connected, BCCRelease: {production},
    BCCSite: {themes: Object.fromEntries(['b', 'e'].map(d => [d, {}]))}};
  const sandbox = {window, URL, location: {href: 'https://store.example/' + requested, pathname: new URL('https://store.example/' + requested).pathname},
    document: {body}, sessionStorage: {getItem: () => stored, setItem: (_key, value) => {stored = value;}}};
  vm.runInNewContext(selection + '\n' + source.slice(source.indexOf('function designHref('), source.indexOf('function shell(')) + '\nwindow.bar = previewBar(); window.links = [designHref("e2"), designHref("e5"), designHref("e6"), designHref("b")];', sandbox);
  return {design: body.dataset.design, cafe: body.dataset.cafe, soon: body.dataset.soon, stored, part: body.dataset.variantEPart, focus:body.dataset.contentFocus, experimental:body.dataset.experimental, bar: window.bar, links: [...window.links]};
}
for (const options of [
  {}, {requested: '?design=b', stored: 'b'}, {requested: '?design=h', stored: 'f'}, {requested: '?design=i', stored: 'h'}, {stored: 'b'}, {requested: '?design=e&part=2'}, {requested: '?design=e&part=3'},
]) {
  const result = select({...options, production: true});
  assert.equal(result.design, 'e');
  assert.equal(result.stored, 'e');
  assert.equal(result.bar, '');
  assert.equal(result.part, '2'); // production opens Part 2, the connected store
}
assert.equal(select().design, 'e');
assert.equal(select().part, '2'); // Part 2 is the default part
assert.equal(select({requested:'ops?design=b',stored:'b'}).design, 'e');
assert.equal(select({requested: '?design=b'}).design, 'b');
assert.equal(select({stored: 'b'}).design, 'b');
assert.equal(select({requested: '?design=e', stored: 'b'}).design, 'e');
// Parts 1, 3 and 4 and variants A, C and D were removed (18 Dec 2026; F to I are new designs since 20 Dec 2026): their old links and a remembered
// choice of one open Part 2 · Creative, never a broken page.
for (const stored of [null, 'b', 'a']) {
  for (const design of 'acd') {
    const gone = select({requested: 'shop?design=' + design, stored});
    assert.deepEqual([gone.design, gone.part, gone.focus, gone.experimental], ['e', '2', '', ''], 'removed design ' + design);
    assert.ok(gone.bar.includes('value="e2" selected'));
  }
  for (const part of '134') {
    const gone = select({requested: 'shop?design=e&part=' + part, stored});
    assert.deepEqual([gone.design, gone.part, gone.focus, gone.experimental], ['e', '2', '', ''], 'removed part ' + part);
    assert.ok(gone.bar.includes('value="e2" selected'));
  }
}
assert.equal(select({stored: 'a'}).design, 'e');
assert.equal(select({requested: 'shop?part=4', stored: 'b'}).design, 'b'); // a removed part names no design: the open one stays
for (const connected of [false, true]) {
  assert.equal(select({connected}).design, 'e');
  for (const design of 'be') {
    const result = select({connected, requested: 'products/l-theanine?design=' + design + '&view=details#facts'});
    assert.equal(result.design, design);
    const [, variant, archive] = result.bar.match(/<optgroup label="Variant E">(.*?)<\/optgroup><optgroup label="A café with no coffee">.*?<\/optgroup><optgroup label="Archive">(.*?)<\/optgroup>/);
    assert.deepEqual([...variant.matchAll(/value="(.*?)"/g)].map(match => match[1]), ['e2', 'e5', 'e6']);
    assert.deepEqual([...archive.matchAll(/value="(.*?)"/g)].map(match => match[1]), ['b']);
    assert.ok(result.bar.includes('value="' + (design === 'e' ? 'e2' : design) + '" selected')); // design=e alone opens Part 2
    assert.ok(result.bar.includes('href="/ops"'));
    for (const gone of ['Finalized', 'Minimal', 'Index', 'State of Play', 'Everyday Elsewhere', 'The Other Side', 'Edition', 'Darkroom', 'Folio'])
      assert.ok(!result.bar.includes(gone), 'the Design list no longer offers ' + gone);
  }
}
// Variants F (The Café) and G (The Brew), 20 Dec 2026: their own homepage, and Part 2 for every page after it.
for (const design of 'fg') for (const stored of [null, 'b', 'e']) {
  const home = select({requested: '?design=' + design, stored});
  assert.deepEqual([home.design, home.cafe, home.part, home.focus, home.experimental, home.stored], [design, design, '', '', '', design]);
  assert.match(home.bar, new RegExp('<optgroup label="A café with no coffee">.*value="' + design + '" selected'));
  const inner = select({requested: 'shop?design=' + design, stored});
  assert.deepEqual([inner.design, inner.cafe, inner.part, inner.focus, inner.experimental, inner.stored], ['e', design, '2', '', '', design]);
  assert.ok(inner.bar.includes('value="' + design + '" selected'));
  assert.equal(select({requested: 'shop', stored: design}).cafe, design); // the choice is remembered
  const live = select({requested: '?design=' + design, stored, production: true});
  assert.deepEqual([live.design, live.part, live.cafe || ''], ['e', '2', '']); // production still opens Part 2 only
}
for (const requested of ['', '?design=e', '?design=e&part=5', '?design=e&part=6', '?design=b']) assert.equal(select({requested}).cafe || '', '', 'no café frame: ' + requested);
// Variants H (The Window) and I (The Countdown), before launch: their own homepage; inner pages borrow F's and G's dress.
for (const [design, cafe] of [['h', 'f'], ['i', 'g']]) for (const stored of [null, 'b', 'f']) {
  const home = select({requested: '?design=' + design, stored});
  assert.deepEqual([home.design, home.cafe, home.soon, home.part, home.stored], [design, cafe, design, '', design]);
  assert.match(home.bar, new RegExp('<optgroup label="Before launch · nothing on sale">.*value="' + design + '" selected'));
  const inner = select({requested: 'story?design=' + design, stored});
  assert.deepEqual([inner.design, inner.cafe, inner.soon, inner.part], ['e', cafe, design, '2']);
  assert.deepEqual([select({requested: '?design=' + design, stored, production: true}).design], ['e']);
}
// Variant J (Coming Soon) is one page, before launch too.
{ const j = select({requested: '?design=j'});
  assert.deepEqual([j.design, j.cafe, j.soon, j.part, j.stored], ['j', 'f', 'j', '', 'j']);
  assert.match(j.bar, /value="j" selected/);
  assert.equal(select({requested: '?design=j', connected: true}).bar, ''); // no Design bar on the hosted page
  assert.notEqual(select({requested: '?design=h', connected: true}).bar, '');
  assert.equal(select({requested: '?design=j', production: true}).design, 'e'); }
for (const requested of ['', '?design=e&part=5', '?design=b', '?design=f', '?design=g', 'ops?design=h']) assert.equal(select({requested}).soon, undefined, 'on sale: ' + requested);
const ops = fs.readFileSync('web/operations.js', 'utf8');
assert.ok(!ops.includes('?design=b'));
assert.ok(ops.includes("BCCProductRoutes.href('/products/' + saved.id + '?design=e', 'e')"));

// E's homepage uses the shared media helpers. Admin-created products need a real image
// rather than a fabricated render path; original product cap renders remain available.
const sandbox = {document: {addEventListener() {}}, window: {BCCSite: {STATUS: {label: "Pending"}}, BCCBottleAssets: {url: id => '/api/media/' + id}}};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync('web/site.js', 'utf8'), sandbox);
vm.runInContext(fs.readFileSync('web/site-eh.js', 'utf8'), sandbox);
const helpers = sandbox.window.BCCEH.h;
const ctx = {escape: s => s, bottleWidth: {'iron-bisglycinate': 774}};
assert.ok(helpers.front(ctx, {id: 'new-product', name: 'New'}).includes('/api/media/new-product'));
assert.ok(helpers.render(ctx, {id: 'new-product', name: 'New'}, 'cap').includes('/api/media/new-product'));
assert.ok(helpers.render(ctx, {id: 'iron-bisglycinate', name: 'Iron'}, 'cap').includes('/web/media/renders/iron-bisglycinate-cap.webp'));
const working = select({requested: 'l-theanine?view=details&part=2#facts', stored: 'b'});
assert.equal(working.design, 'e');
assert.equal(working.part, '2');
assert.ok(working.bar.includes('value="e2" selected'));
assert.deepEqual(working.links, [
  '/l-theanine?view=details&design=e#facts',
  '/l-theanine?view=details&part=5&design=e#facts',
  '/l-theanine?view=details&part=6&design=e#facts',
  '/l-theanine?view=details&design=b#facts',
]);
assert.equal(select({requested: '?design=e&part=9'}).part, '2');
// Part 5 (Part 2 · Content Focus) runs as Part 2 on the connected store.
assert.equal(select({requested: '?design=e&part=5'}).part, '2');
assert.equal(select({requested: '?design=e&part=5'}).focus, '1');
assert.equal(select({requested: '?design=e&part=5'}).experimental, '');
assert.ok(select({requested: 'shop?part=5', stored: 'b'}).bar.includes('value="e5" selected'));
assert.equal(select({requested: '?design=e&part=6'}).part, '2');
assert.equal(select({requested: '?design=e&part=6'}).focus, '1');
assert.equal(select({requested: '?design=e&part=6'}).experimental, '1');
assert.ok(select({requested: '?design=e&part=6'}).bar.includes('value="e6" selected'));
// The Design dropdown must accept every working part (Part 2 → Part 3 used to be ignored).
assert.ok(/matches\("\[data-design-select\]"\) && \(WORKING_PARTS\.some\(\(n\) => e\.target\.value === "e" \+ n\)/.test(source), 'design dropdown accepts every working part');
// Variant B and the admin portal carry no Variant E part, so Part 2's styles never reach them.
for (const requested of ['?design=b&part=2', '?design=b&part=5', 'ops?design=e&part=2', 'ops?part=6', 'ops/orders']) {
  const r = select({requested});
  assert.deepEqual([r.part, r.focus, r.experimental], ['', '', ''], requested);
}
// Connected builds: Variant E (Part 2 and its Content Focus and Experimental copies) and /ops reach the store API; variant B is the static preview.
function runtime(requested, stored = null, production = false) {
  const window = {BCCRelease: {production}};
  vm.runInNewContext(fs.readFileSync('deploy/connected-runtime.js', 'utf8'), {window, URL, location: {href: 'https://store.example/' + requested}, sessionStorage: {getItem: () => stored}});
  return [window.BCCConnectedPage, !!window.BCCConnectedHosted];
}
for (const [url, stored] of [['', null], ['shop', null], ['?design=e', null], ['?design=e&part=2', 'b'], ['l-theanine?part=2', 'b'], ['ops', 'b'], ['ops/orders?design=b', null], ['cart', 'e'], ['?design=e&part=5', null], ['shop?part=5', 'b'],
  ['?design=e&part=6', null], ['?design=e&part=1', null], ['?design=e&part=3', 'b'], ['shop?design=a', null], ['cart?design=h', 'b'], ['shop', 'h'], ['?design=f', null], ['?design=g', 'b'], ['shop', 'g'], ['cart?design=f', 'b']])
  assert.deepEqual(runtime(url, stored), [true, true], 'connected: ' + url);
for (const [url, stored] of [['?design=b', null], ['shop', 'b'], ['?design=b&part=2', null], ['?part=3', 'b']])
  assert.deepEqual(runtime(url, stored), [false, false], 'static: ' + url);
assert.deepEqual(runtime('?design=b&part=1', null, true), [true, true]); // production is Part 2 only
// Each design matches between connected-runtime.js and app.js.
for (const [url, stored] of [['', null], ['?design=e&part=1', null], ['?part=3', 'b'], ['?part=5', 'b'], ['?design=b', null], ['shop', 'h'], ['shop', 'b'], ['?design=e&part=9', null], ['?design=e&part=5', null], ['?design=a', 'b'], ['story?design=h', 'b'], ['story?design=i', null], ['story', 'i']]) {
  const r = select({requested: url, stored});
  assert.equal(runtime(url, stored)[0], r.design === 'e' && r.part === '2', 'runtime and app.js agree: ' + url);
}
console.log('Grouped Variant E and Archive previews, production selection, admin links, catalogue media and connected-design checks passed.');

const labels = JSON.parse(fs.readFileSync('web/label-records.json', 'utf8'));
vm.runInContext(fs.readFileSync('web/label-content.js', 'utf8'), sandbox);
const merge = sandbox.window.BCCLabelContent.merge;
const initial = {id:'creatine-chews', subtitle:'Meet creatine in a chew.', ingredients:'Creatine; complete formulation pending',
  label_note:'Full formulation, quantities, directions and warnings await approved rear labels.', price:749, stock:9, published:true};
const merged = merge([initial], labels)[0];
assert.equal(merged.pack_size, '60 chewable tablets');
assert.equal(merged.serving_size, '2 chewable tablets');
assert.equal(merged.ingredients, 'Creatine monohydrate');
assert.equal(merged.price, 749);
assert.equal(merged.stock, 9);
assert.equal(merged.published, true);
assert.equal(initial.pack_size, undefined);
const edited = merge([{...initial, subtitle:'Admin copy', pack_size:'Updated pack', directions:'Updated directions', description:''}], labels)[0];
assert.equal(edited.subtitle, 'Admin copy');
assert.equal(edited.pack_size, 'Updated pack');
assert.equal(edited.directions, 'Updated directions');
assert.equal(edited.description, '');
const fresh = {id:'admin-product',name:'New product',price:100,stock:2,published:true};
assert.equal(merge([fresh], labels)[0], fresh);
assert.equal(Object.keys(labels).length, 7);
for (const product of Object.values(labels)) {
  for (const field of ['pack_size','serving_size','amount_per_serving','allergens','warnings','directions','label_source']) assert.ok(product[field]);
  for (const field of ['price','stock','published','rating']) assert.equal(product[field], undefined);
}
console.log('Label defaults preserve admin edits, commerce data and source records.');

// Choose your pack (owner, 4 Nov 2026): 2 bottles of one product save 5%, 3 or more 10%. The product page (web/packs-e.js),
// the hosted API (supabase/functions/operations/core.js) and the static preview (deploy/hosted-preview.js) must agree.
const packWin = {};
vm.runInNewContext(fs.readFileSync('web/packs-e.js', 'utf8'), {window: packWin});
const pk = packWin.BCCPacks;
assert.deepEqual([1, 2, 3, 4].map(pk.pct), [0, 5, 10, 10]);
assert.equal(pk.packPrice(899, 2), 1708);
assert.equal(pk.packPrice(899, 3), 2427);
assert.equal(pk.packPrice(1699, 1), 1699);
assert.equal(pk.days({servings_per_pack: '60'}), 60);
const serverRule = (file, pctName, savingName) => {
  const src = fs.readFileSync(file, 'utf8');
  const pick = (name) => (src.match(new RegExp('function ' + name + '\\([^)]*\\)\\{[^}]*\\}')) || src.match(new RegExp('const ' + name + ' = [^;]*;')))[0];
  return vm.runInNewContext(pick(pctName) + '\n' + pick(savingName) + '\n;(' + savingName + ')');
};
for (const [file, a, b] of [['supabase/functions/operations/core.js', 'packPct', 'packSaving'], ['deploy/hosted-preview.js', 'packPct', 'packSaving']]) {
  const saving = serverRule(file, a, b);
  for (const price of [749, 899, 949, 1049, 1499, 1699, 1949]) for (const q of [1, 2, 3, 5]) assert.equal(saving(price, q), pk.saving(price, q), file + ' ' + price + ' x ' + q);
}
console.log('Pack savings agree between the product page, the hosted API and the static preview.');
