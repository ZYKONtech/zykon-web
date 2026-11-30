import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const platHtml = fs.readFileSync(path.join(root, 'plataforma.html'), 'utf8');

test('both pages avoid CSS light-dark() and outline:none', () => {
  assert.equal(/light-dark\s*\(/.test(indexHtml), false, 'index.html should not use CSS light-dark()');
  assert.equal(/light-dark\s*\(/.test(platHtml), false, 'plataforma.html should not use CSS light-dark()');
  assert.equal(/outline\s*:\s*none/i.test(indexHtml), false, 'index.html must preserve focus outline for forced-colors');
  assert.equal(/outline\s*:\s*none/i.test(platHtml), false, 'plataforma.html must preserve focus outline for forced-colors');
});

test('all canvas elements include role="img"', () => {
  for (const [name, html] of [['index.html', indexHtml], ['plataforma.html', platHtml]]) {
    const matches = html.match(/<canvas\b[^>]*>/g) || [];
    assert.ok(matches.length > 0, `${name} should contain canvas elements`);
    for (const tag of matches) {
      assert.ok(/\brole=["']img["']/.test(tag), `${name} canvas missing role="img": ${tag}`);
    }
  }
});

test('security invariants: sandboxed iframe, noopener noreferrer, referrer meta, no select=*', () => {
  assert.ok(indexHtml.includes('sandbox="allow-scripts"') || indexHtml.includes("setAttribute('sandbox', 'allow-scripts')"));
  assert.equal(/target=["']_blank["'](?![^>]*rel=["'][^"']*noopener noreferrer)/.test(indexHtml), false);
  assert.ok(indexHtml.includes('name="referrer" content="strict-origin-when-cross-origin"'));
  assert.ok(platHtml.includes('name="referrer" content="strict-origin-when-cross-origin"'));
  assert.equal(/select=\*/.test(indexHtml), false, 'index.html should select explicit columns');
  assert.equal(/\.select\(['"]\*['"]\)/.test(platHtml), false, 'plataforma.html should select explicit columns');
});

test('accessibility invariants: skip links, main landmark on login, reduced-motion pseudo-elements, no empty <th>', () => {
  assert.ok(indexHtml.includes('class="skip" href="#main"'));
  assert.ok(platHtml.includes('class="skip" href="#main"'));
  assert.ok(platHtml.includes('<main class="login-main" id="main"'));
  assert.ok(platHtml.includes('*, *::before, *::after'));
  assert.equal(/<th>\s*<\/th>/.test(platHtml), false, 'plataforma.html must not have empty <th>');
  assert.equal(/aria-selected=/.test(platHtml), false, 'plataforma.html should not use aria-selected on table rows');
});

test('2-level portal and mechatronics focus architecture are wired in index.html', () => {
  assert.ok(indexHtml.includes('./lib/portal.js'), 'index.html should load lib/portal.js');
  assert.ok(indexHtml.includes('id="auth-dialog"'), 'index.html should include auth dialog');
  assert.ok(indexHtml.includes('id="admin-dialog"'), 'index.html should include admin dialog');
  assert.ok(indexHtml.includes('id="cf-gate"'), 'index.html should gate contact form behind optional client login');
  assert.ok(indexHtml.includes('class="focus-strip"'), 'index.html should render 4-layer mechatronics focus strip');
  assert.ok(indexHtml.includes('class="stack-groups"'), 'index.html should group mechatronics engineering stack by domain');
});
