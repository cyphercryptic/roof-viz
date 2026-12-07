/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS harness loads TypeScript modules in an isolated VM. */
// Offline contract tests: transpile the actual modules and stub every paid/network boundary.
// Run: node scripts/test-unified-domain.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
function modules(mocks = {}, globals = {}) {
  const cache = new Map();
  function load(filename) {
    if (!path.extname(filename)) filename = fs.existsSync(`${filename}.ts`) ? `${filename}.ts` : path.join(filename, 'index.ts');
    if (cache.has(filename)) return cache.get(filename).exports;
    const testModule = { exports: {} };
    cache.set(filename, testModule);
    const js = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
    vm.runInNewContext(js, {
      module: testModule, exports: testModule.exports, Buffer, URL, Response, Request, AbortSignal, console,
      process: { env: {} }, setTimeout: (fn) => fn(),
      fetch: () => { throw new Error('Unexpected network access'); },
      require: (id) => Object.hasOwn(mocks, id) ? mocks[id] : id.startsWith('@/') ? load(path.join(root, 'src', id.slice(2))) : id.startsWith('.') ? load(path.resolve(path.dirname(filename), id)) : require(id),
      ...globals,
    }, { filename });
    return testModule.exports;
  }
  return (relative) => load(path.join(root, relative));
}
const load = modules();
const { MASTER_PRODUCTS } = load('src/lib/master-products.ts');
const { normalizeProduct, ENABLED_CATEGORIES } = load('src/types/index.ts');
const { buildPrompt, buildRoofSidingPrompt } = load('src/lib/prompts.ts');
const { visualizeSchema, catalogSeedSchema } = load('src/lib/validation.ts');
const uuid = '11111111-1111-4111-8111-111111111111';
const tenant = '22222222-2222-4222-8222-222222222222';
const counts = {};
for (const product of MASTER_PRODUCTS) counts[product.category] = (counts[product.category] || 0) + 1;
assert.deepEqual({ ...counts, siding: undefined }, { roofing: 155, siding: undefined, window: 52, sliding_glass_door: 88, entry_door: 208 });
assert.ok(counts.siding > 0, 'Siding catalog is populated');
assert.deepEqual([...ENABLED_CATEGORIES], ['roofing', 'siding']);
const enabledMaster = MASTER_PRODUCTS.filter((p) => ENABLED_CATEGORIES.includes(p.category));
assert.equal(new Set(MASTER_PRODUCTS.map((p) => JSON.stringify([p.category, p.brand, p.name, p.color]))).size, MASTER_PRODUCTS.length);
assert.equal(catalogSeedSchema.safeParse({ products: enabledMaster }).success, true);
assert.equal(catalogSeedSchema.safeParse({ products: [MASTER_PRODUCTS.find((p) => p.category === 'window')] }).success, false, 'Hidden categories cannot be imported');
assert.equal(visualizeSchema.safeParse({ productId: uuid, originalImagePath: `${tenant}/photo.png`, category: 'siding' }).success, true);
assert.equal(visualizeSchema.safeParse({ productId: uuid, originalImagePath: `${tenant}/photo.png`, category: 'gutters' }).success, false);
assert.equal(visualizeSchema.safeParse({ productId: uuid, sidingProductId: 'not-a-uuid', originalImagePath: `${tenant}/photo.png` }).success, false);
assert.equal(normalizeProduct({ name: 'Old roof', attributes: null }).category, 'roofing');
assert.equal(Object.keys(normalizeProduct({ attributes: null }).attributes).length, 0);
for (const product of MASTER_PRODUCTS) {
  const prompt = buildPrompt(normalizeProduct(product), { perspective: 'exterior' });
  assert.ok(prompt.includes(product.color));
  if (product.category === 'sliding_glass_door' && product.name.includes('Hinged')) {
    assert.match(prompt, /FRENCH HINGED PATIO DOOR/);
    assert.doesNotMatch(prompt, /brand-new SLIDING/);
  }
}

for (const product of MASTER_PRODUCTS.filter((p) => p.category === 'siding')) {
  const prompt = buildPrompt(normalizeProduct(product), { perspective: 'exterior' });
  assert.match(prompt, /replace only the siding/);
  assert.match(prompt, /masonry/);
  assert.match(prompt, /house number/);
  assert.ok(product.attributes.profile && /^#[0-9a-f]{6}$/i.test(product.attributes.hex) && product.attributes.colorDescription, `${product.name} has profile, hex and color description`);
}
{
  const roofProduct = normalizeProduct(MASTER_PRODUCTS.find((p) => p.category === 'roofing'));
  const sidingProduct = normalizeProduct(MASTER_PRODUCTS.find((p) => p.category === 'siding'));
  const combo = buildRoofSidingPrompt(roofProduct, sidingProduct);
  assert.match(combo, /replace BOTH the roof covering and the siding/);
  assert.ok(combo.includes(roofProduct.color) && combo.includes(sidingProduct.color));
  assert.match(combo, /Do not invent new lights/);
}

async function routeCase(product, body = {}, options = {}) {
  const events = [];
  const db = {
    auth: { getUser: async () => ({ data: { user: { id: uuid } } }) },
    from(table) {
      let operation, payload, idFilter;
      const query = {
        select() { return query; },
        eq(column, value) { events.push(['filter', table, column, value]); if (column === 'id') idFilter = value; return query; },
        insert(value) { operation = 'insert'; payload = value; events.push(['insert', table, value]); return query; },
        update(value) { operation = 'update'; payload = value; events.push(['update', table, value]); return query; },
        single: async () => ({ data: table === 'profiles' ? { tenant_id: tenant, role: 'owner' } : table === 'products' ? (options.productsById ? options.productsById[idFilter] ?? null : product) : { id: uuid }, error: table === 'visualizations' && options.insertError ? { code: options.insertError } : null }),
        then(resolve) { return Promise.resolve({ data: [], error: operation === 'update' && payload.status === 'completed' && options.failCompletion ? { message: 'failed' } : null }).then(resolve); },
      };
      return query;
    },
    storage: { from() { return {
      download: async () => ({ data: new Blob([Buffer.from([0xff, 0xd8, 0xff])]) }),
      upload: async () => ({ error: null }),
      createSignedUrl: async () => ({ data: { signedUrl: 'https://example.test/signed-result' } }),
    }; } },
  };
  class ContentRefusedError extends Error {}
  const POST = modules({
    'next/server': { NextResponse: Response },
    '@/lib/supabase/server': { createClient: async () => db },
    '@/lib/supabase/admin': { createAdminClient: () => db },
    '@sentry/nextjs': { captureException: () => {} },
    '@/lib/usage': { checkUsage: async () => { if (options.failUsage) throw new Error('database detail'); return { allowed: true }; }, recordUsage: async () => { events.push(['usage']); } },
    '@/lib/rate-limit': { checkRateLimit: async () => ({ allowed: true }), RATE_LIMITS: { visualize: {} } },
    '@/lib/product-images': { getProductImageUrl: () => null, extractProductLine: () => 'Line' },
    '@/lib/gemini': {
      ContentRefusedError,
      fetchProductReference: async () => { events.push(['reference']); return Buffer.from('reference'); },
      generateProductVisualization: async (input) => { events.push(['generate', input]); return Buffer.from('result'); },
    },
  })('src/app/api/visualize/route.ts').POST;
  const response = await POST(new Request('https://example.test/api/visualize', {
    method: 'POST', body: JSON.stringify({ productId: uuid, originalImagePath: `${tenant}/photo.png`, ...body }),
  }));
  return { response, events };
}
async function seedCase(products, existing = [], dbError = null) {
  let inserted = [];
  let restored = [];
  const db = {
    auth: { getUser: async () => ({ data: { user: { id: uuid } } }) },
    from() {
      const query = {
        select() { return query; }, eq() { return query; },
        update() { return query; },
        in(_column, ids) { restored = existing.filter((product) => ids.includes(product.id)); return query; },
        insert(rows) { inserted = rows; return query; },
        single: async () => ({ data: { tenant_id: tenant, role: 'owner' } }),
        then(resolve) { return Promise.resolve({ data: restored.length ? restored : inserted.length ? inserted : existing, error: dbError }).then(resolve); },
      };
      return query;
    },
  };
  const POST = modules({
    'next/server': { NextResponse: Response },
    '@/lib/supabase/server': { createClient: async () => db },
    '@/lib/supabase/admin': { createAdminClient: () => db },
    '@/lib/rate-limit': { checkRateLimit: async () => ({ allowed: true }), RATE_LIMITS: { general: {} } },
  })('src/app/api/catalog/seed/route.ts').POST;
  const response = await POST(new Request('https://example.test/api/catalog/seed', { method: 'POST', body: JSON.stringify({ products }) }));
  return { response, inserted, restored };
}

(async () => {
  for (const category of Object.keys(counts)) {
    const product = { ...MASTER_PRODUCTS.find((p) => p.category === category), id: uuid, tenant_id: tenant, is_active: true, color: 'Black' };
    const { response, events } = await routeCase(product);
    if (!ENABLED_CATEGORIES.includes(category)) {
      assert.equal(response.status, 400, `${category} is switched off`);
      assert.ok(!events.some((e) => e[0] === 'generate' || e[0] === 'insert'));
      continue;
    }
    assert.equal(response.status, 200, category);
    assert.equal((await response.json()).resultUrl, 'https://example.test/signed-result');
    assert.ok(events.find((e) => e[0] === 'generate')[1].prompt.includes('Black'));
    assert.equal(events.find((e) => e[0] === 'insert')[2].category, category);
    assert.ok(!Object.hasOwn(events.find((e) => e[0] === 'insert')[2], 'secondary_product_id'));
    assert.ok(events.some((e) => e[0] === 'filter' && e[2] === 'tenant_id' && e[3] === tenant));
    assert.ok(events.some((e) => e[0] === 'filter' && e[2] === 'is_active' && e[3] === true));
    assert.equal(events.filter((e) => e[0] === 'usage').length, 1);
  }
  const roof = MASTER_PRODUCTS.find((p) => p.category === 'roofing');
  for (const body of [{ category: 'window' }, { perspective: 'interior' }, { originalImagePath: 'another-tenant/photo.png' }, { originalImagePath: `${tenant}/../secret` }, { originalImagePath: `${tenant}/%2e%2e/secret` }]) {
    const { response, events } = await routeCase(roof, body);
    assert.equal(response.status, 400);
    assert.ok(!events.some((e) => e[0] === 'generate'));
  }
  const siding = { ...MASTER_PRODUCTS.find((p) => p.category === 'siding'), id: '33333333-3333-4333-8333-333333333333', tenant_id: tenant, is_active: true };
  {
    // Curated siding has no swatch image: rendered from the text description, no reference fetch.
    const { response, events } = await routeCase(siding);
    assert.equal(response.status, 200);
    assert.ok(!events.some((e) => e[0] === 'reference'));
    assert.equal(events.find((e) => e[0] === 'generate')[1].references.length, 0);
    const interior = await routeCase(siding, { perspective: 'interior' });
    assert.equal(interior.response.status, 400, 'Siding is exterior-only');
  }
  {
    // Roof + siding: one render, one usage record, both products recorded.
    const roofRow = { ...roof, id: uuid, tenant_id: tenant, is_active: true };
    const productsById = { [uuid]: roofRow, [siding.id]: siding };
    const { response, events } = await routeCase(roofRow, { sidingProductId: siding.id, category: 'roofing' }, { productsById });
    assert.equal(response.status, 200);
    const insert = events.find((e) => e[0] === 'insert')[2];
    assert.equal(insert.secondary_product_id, siding.id);
    assert.equal(insert.category, 'roofing');
    const prompt = events.find((e) => e[0] === 'generate')[1].prompt;
    assert.match(prompt, /replace BOTH the roof covering and the siding/);
    assert.ok(prompt.includes(roof.color) && prompt.includes(siding.color));
    assert.equal(events.filter((e) => e[0] === 'generate').length, 1);
    assert.equal(events.filter((e) => e[0] === 'usage').length, 1);
    assert.ok(events.some((e) => e[0] === 'filter' && e[1] === 'products' && e[2] === 'id' && e[3] === siding.id));
    // Invalid pairings never reach the provider.
    for (const [primary, sidingId, map, status] of [
      [siding, siding.id, { [uuid]: { ...siding, id: uuid }, [siding.id]: siding }, 400], // siding as the "roof"
      [roofRow, uuid, productsById, 400],                                   // same product twice
      [roofRow, siding.id, { [uuid]: roofRow, [siding.id]: { ...roofRow, id: siding.id } }, 400], // second product is not siding
      [roofRow, siding.id, { [uuid]: roofRow }, 404],                       // other tenant / inactive / missing
    ]) {
      const outcome = await routeCase(primary, { sidingProductId: sidingId }, { productsById: map });
      assert.equal(outcome.response.status, status);
      assert.ok(!outcome.events.some((e) => e[0] === 'generate' || e[0] === 'insert'));
    }
  }
  const failed = await routeCase(roof, {}, { failCompletion: true });
  assert.equal(failed.response.status, 500);
  assert.ok(!failed.events.some((e) => e[0] === 'usage'));
  for (const [options, expected] of [[{ failUsage: true }, 503], [{ insertError: 'P0001' }, 429], [{ insertError: '42501' }, 403]]) {
    const outcome = await routeCase(roof, {}, options);
    assert.equal(outcome.response.status, expected);
    assert.ok(!outcome.events.some((e) => e[0] === 'generate'));
  }
  const legacy = { ...roof }; delete legacy.category;
  const old = await routeCase(legacy);
  assert.equal(old.response.status, 200);
  assert.ok(!Object.hasOwn(old.events.find((e) => e[0] === 'insert')[2], 'category'));
  const seeds = ENABLED_CATEGORIES.map((category) => MASTER_PRODUCTS.find((p) => p.category === category));
  const seeded = await seedCase([...seeds, seeds[0]]);
  assert.equal(seeded.response.status, 200);
  assert.equal(seeded.inserted.length, ENABLED_CATEGORIES.length, 'Repeated products are seeded once');
  assert.equal((await seedCase([MASTER_PRODUCTS.find((p) => p.category === 'entry_door')])).response.status, 400, 'Hidden categories cannot be seeded');
  assert.equal((await seedCase(seeds, seeded.inserted)).inserted.length, 0, 'Existing products are not duplicated');
  const archived = await seedCase([seeds[1]], [{ ...seeds[1], id: uuid, is_active: false }]);
  assert.equal(archived.restored.length, 1);
  assert.equal(archived.inserted.length, 0, 'Restore the original product ID instead of duplicating it');
  assert.equal((await archived.response.json()).added, 1);
  const windowSeed = MASTER_PRODUCTS.find((p) => p.category === 'window');
  const whitePrompt = buildPrompt(normalizeProduct({ ...windowSeed, color: 'White' }), { perspective: 'exterior' });
  assert.ok(!whitePrompt.includes('Do not leave the windows looking white'));
  for (const category of ['window', 'sliding_glass_door', 'entry_door']) {
    const product = normalizeProduct(MASTER_PRODUCTS.find((p) => p.category === category));
    const prompt = buildPrompt({ ...product, description: 'Special custom appearance', attributes: { ...product.attributes, ...(category === 'entry_door' ? {} : { glassType: 'frosted' }) } }, { perspective: 'exterior' });
    assert.ok(prompt.includes('Special custom appearance'));
    if (category !== 'entry_door') assert.ok(prompt.includes('frosted translucent privacy glass'));
  }
  const forged = { ...seeds[1], reference_image_url: 'https://attacker.example/private.png', attributes: { profile: 'attacker', hex: '#000000' } };
  const canonical = await seedCase([forged]);
  assert.equal(canonical.inserted[0].reference_image_url, null);
  assert.equal(JSON.stringify(canonical.inserted[0].attributes), JSON.stringify(seeds[1].attributes), "Curated attributes win over client-supplied ones");
  assert.equal((await seedCase([{ ...seeds[0], name: 'Invented SKU' }])).response.status, 400);
  assert.equal((await seedCase(seeds, [], { code: '42703' })).response.status, 503);
  const validImage = await require('sharp')({ create: { width: 4, height: 4, channels: 3, background: '#abcdef' } }).png().toBuffer();
  const providerCalls = [];
  let refuse = false;
  let fetches = 0;
  const provider = modules({
    '@google/genai': { GoogleGenAI: class {
      constructor(options) { this.options = options; this.models = { generateContent: async (params) => {
        providerCalls.push({ options, params });
        return refuse ? { candidates: [{ finishReason: 'SAFETY' }] } : { candidates: [{ content: { parts: [{ inlineData: { data: validImage.toString('base64') } }] } }] };
      } }; }
    } },
  }, { fetch: async () => { fetches++; return new Response(validImage, { headers: { 'content-type': 'image/png' } }); } })('src/lib/gemini.ts');
  const image = validImage;
  await provider.generateProductVisualization({ houseImage: image, references: [{ category: 'entry_door', image }], prompt: 'Door' });
  const first = providerCalls[0].params;
  assert.equal(first.model, 'gemini-3.1-flash-image');
  assert.equal(providerCalls[0].options.httpOptions.retryOptions.attempts, 1, 'SDK retries are disabled; the module owns retry policy');
  const parts = first.contents[0].parts;
  assert.equal(parts[0].inlineData.mimeType, 'image/png');
  assert.match(parts[1].text, /entry door style reference/);
  assert.equal(parts.at(-1).text, 'Door');
  assert.ok(first.config.abortSignal);
  assert.equal(JSON.stringify(first.config.responseModalities), JSON.stringify(['TEXT', 'IMAGE']));
  await provider.generateProductVisualization({ houseImage: image, references: [{ category: 'roofing', image }, { category: 'siding', image }], prompt: 'Both' });
  const comboParts = providerCalls[1].params.contents[0].parts;
  assert.equal(comboParts.length, 6, 'photo + two labeled references + prompt');
  assert.match(comboParts[1].text, /roof product swatch/);
  assert.match(comboParts[3].text, /siding product swatch/);
  refuse = true;
  await assert.rejects(provider.generateProductVisualization({ houseImage: image, category: 'window', prompt: 'Window' }), (error) => error instanceof provider.ContentRefusedError);
  assert.equal(providerCalls.length, 3, 'Refusals must not retry');
  assert.equal(await provider.fetchProductReference('http://127.0.0.1/private', new Set()), null);
  assert.equal(await provider.fetchProductReference('https://untrusted.example/asset.png', new Set()), null);
  assert.equal(fetches, 0);
  assert.equal((await require('sharp')(await provider.fetchProductReference('https://manufacturer.example/product.png', new Set(['https://manufacturer.example/product.png']))).metadata()).format, 'png');
  assert.equal(fetches, 1);
  console.log('PASS: catalog variants incl. siding, enabled-category gating (windows/doors refused), siding + roof+siding prompts, roof+siding route pairing/tenant checks, legacy rows, private result URLs, reference policy, completion-before-billing, @google/genai model/parts/refusal contracts, trusted reference fetches, canonical/idempotent catalog seeding. No external requests.');
})().catch((error) => { console.error(error); process.exitCode = 1; });
