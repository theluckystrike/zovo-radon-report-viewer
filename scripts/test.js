'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  parseRadon,
  buildAuditMarkdown,
  buildDiffMarkdown,
  buildInventoryMarkdown,
  buildInventoryCsv,
} = require('../src/radon');
const { RadonViewModel } = require('../src/view');

const SAMPLE1 = path.join(__dirname, '..', 'samples', 'billing_service.radon.json');
const SAMPLE2 = path.join(__dirname, '..', 'samples', 'billing_service_v2.radon.json');

test('parses Radon JSON complexity sample cleanly', () => {
  const parsed = parseRadon(fs.readFileSync(SAMPLE1), 'billing_service.radon.json');
  assert.equal(parsed.meta.blockCount, 8);
  assert.equal(parsed.meta.criticalCount, 2);
  assert.equal(parsed.meta.highCount, 2);
  assert.equal(parsed.meta.moderateCount, 2);
  assert.equal(parsed.meta.lowCount, 2);
  assert.equal(parsed.meta.maxComplexity, 44);
  assert.equal(parsed.meta.moduleCount, 4);
  assert.equal(parsed.meta.closureCount, 1);
});

test('extracts nested closures, class methods, and rank badges', () => {
  const parsed = parseRadon(fs.readFileSync(SAMPLE1), 'billing_service.radon.json');
  const top = parsed.rows[0];
  assert.equal(top.name, 'CheckoutOrchestrator.process_subscription_checkout');
  assert.equal(top.rank, 'F');
  assert.equal(top.badge, 'CRIT');
  assert.equal(top.complexity, 44);
  const closure = parsed.rows.find((r) => r.rawName === 'apply_proration_rules');
  assert.ok(closure);
  assert.equal(closure.rank, 'C');
});

test('detects critical blocks, high hotspots, dense modules, and closures', () => {
  const parsed = parseRadon(fs.readFileSync(SAMPLE1), 'billing_service.radon.json');
  assert.equal(parsed.hotspots.length, 4);
  assert.ok(parsed.findings.some((f) => f.code === 'CRITICAL_COMPLEXITY_BLOCKS'));
  assert.ok(parsed.findings.some((f) => f.code === 'HIGH_COMPLEXITY_HOTSPOTS'));
  assert.ok(parsed.findings.some((f) => f.code === 'HIGH_COMPLEXITY_MODULES'));
  assert.ok(parsed.findings.some((f) => f.code === 'NESTED_CLOSURES_DETECTED'));
});

test('rejects empty or non-Radon JSON cleanly', () => {
  assert.throws(() => parseRadon('', 'empty.json'), /empty/i);
  assert.throws(() => parseRadon('{"foo":"bar"}', 'other.json'), /Unrecognized Radon/i);
});

test('RadonViewModel filters by kind and text and returns detail', () => {
  const parsed = parseRadon(fs.readFileSync(SAMPLE1), 'billing_service.radon.json');
  const vm = new RadonViewModel(parsed, 'billing_service.radon.json', 2048);
  assert.equal(vm.setFilter({ kind: 'critical', text: '' }), 2);
  assert.equal(vm.setFilter({ kind: 'closures', text: 'checkout' }), 1);
  const first = vm.rows(0, 1)[0];
  assert.ok(first);
  assert.equal(vm.detail(first.index).name, 'CheckoutOrchestrator.process_subscription_checkout');
});

test('builds Markdown complexity audit report', () => {
  const parsed = parseRadon(fs.readFileSync(SAMPLE1), 'billing_service.radon.json');
  const md = buildAuditMarkdown([{ fileName: 'billing_service.radon.json', parsed }]);
  assert.match(md, /Radon Python Complexity Audit/);
  assert.match(md, /process_subscription_checkout/);
  assert.match(md, /CRITICAL_COMPLEXITY_BLOCKS/);
});

test('builds Markdown diff between v1 and v2 Radon reports', () => {
  const p1 = parseRadon(fs.readFileSync(SAMPLE1), 'billing_service.radon.json');
  const p2 = parseRadon(fs.readFileSync(SAMPLE2), 'billing_service_v2.radon.json');
  const md = buildDiffMarkdown('billing_service.radon.json', p1, 'billing_service_v2.radon.json', p2);
  assert.match(md, /Radon Complexity Report Diff/);
  assert.match(md, /reconcile_refund_ledger/);
  assert.match(md, /dispatch_stripe_event/);
});

test('builds Markdown and CSV complexity inventories', () => {
  const parsed = parseRadon(fs.readFileSync(SAMPLE1), 'billing_service.radon.json');
  const md = buildInventoryMarkdown(parsed, 'billing_service.radon.json');
  const csv = buildInventoryCsv(parsed);
  assert.match(md, /Radon Complexity Inventory/);
  assert.match(csv, /^badge,severity,rank,complexity,block_type,symbol,file,lineno,endline,span,closures/);
  assert.match(csv, /process_subscription_checkout/);
});
