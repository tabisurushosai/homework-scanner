// Smoke test for upgrade (T033).
// Run with: node tests/upgrade.test.mjs
//
// Covers only the pure helpers (URL building, checksum, redemption parsing).
// chrome.storage / chrome.tabs paths are exercised manually.

import {
  STRIPE_CHECKOUT_URL,
  getCheckoutUrl,
  isValidLicenseCode,
  buildLicenseCode,
  normalizeLicenseCode,
  parseSuccessParams,
  LICENSE_PATTERN,
} from '../src/upgrade.ts';

let failed = 0;
let total = 0;

function check(label, cond, detail = '') {
  total++;
  const ok = !!cond;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? '  — ' + detail : ''}`);
  if (!ok) failed++;
}

// --- getCheckoutUrl: no options ---
{
  const url = getCheckoutUrl();
  check('checkout url: defaults to STRIPE_CHECKOUT_URL', url === STRIPE_CHECKOUT_URL || url === STRIPE_CHECKOUT_URL + '/');
}

// --- getCheckoutUrl: with client_reference_id ---
{
  const url = getCheckoutUrl({ clientReferenceId: 'abc123' });
  check('checkout url: includes client_reference_id', url.includes('client_reference_id=abc123'));
}

// --- getCheckoutUrl: with locale ---
{
  const url = getCheckoutUrl({ locale: 'ja' });
  check('checkout url: includes locale=ja', url.includes('locale=ja'));
}

// --- getCheckoutUrl: with both ---
{
  const url = getCheckoutUrl({ clientReferenceId: 'x', locale: 'en' });
  check('checkout url: both params', url.includes('client_reference_id=x') && url.includes('locale=en'));
}

// --- buildLicenseCode + isValidLicenseCode round-trip ---
{
  const code = buildLicenseCode('AAAA', 'BBBB');
  check('license: built code matches expected pattern', LICENSE_PATTERN.test(code), code);
  check('license: built code validates', isValidLicenseCode(code) === true, code);
}

// --- isValidLicenseCode: rejects bad checksum ---
{
  const code = buildLicenseCode('AAAA', 'BBBB');
  const bad = code.slice(0, -4) + '0000';
  check('license: rejects bad checksum', isValidLicenseCode(bad) === false, bad);
}

// --- isValidLicenseCode: rejects bad format ---
{
  check('license: rejects empty', isValidLicenseCode('') === false);
  check('license: rejects garbage', isValidLicenseCode('not a code') === false);
  check('license: rejects wrong prefix', isValidLicenseCode('XYZ-AAAA-BBBB-0000') === false);
  check('license: rejects short groups', isValidLicenseCode('HSP-AA-BB-0000') === false);
  check('license: rejects non-numeric checksum', isValidLicenseCode('HSP-AAAA-BBBB-ABCD') === false);
}

// --- isValidLicenseCode: accepts lowercase by normalization ---
{
  const code = buildLicenseCode('CDEF', 'GHIJ');
  check('license: accepts lowercase via normalization', isValidLicenseCode(code.toLowerCase()) === true, code);
  check('license: accepts whitespace via normalization', isValidLicenseCode(`  ${code}  `) === true);
}

// --- normalizeLicenseCode ---
{
  check('normalize: trims + uppercases', normalizeLicenseCode('  hsp-aaaa  ') === 'HSP-AAAA');
  check('normalize: empty -> null', normalizeLicenseCode('   ') === null);
  check('normalize: non-string -> null', normalizeLicenseCode(undefined) === null);
}

// --- parseSuccessParams ---
{
  check('success: purchased=1', parseSuccessParams('?purchased=1').purchased === true);
  check('success: purchased=1 without leading ?', parseSuccessParams('purchased=1').purchased === true);
  check('success: session_id triggers purchased', parseSuccessParams('?session_id=cs_test_123').purchased === true);
  check(
    'success: session_id captured',
    parseSuccessParams('?session_id=cs_test_123').sessionId === 'cs_test_123',
  );
  check('success: empty -> false', parseSuccessParams('').purchased === false);
  check('success: unrelated param -> false', parseSuccessParams('?foo=bar').purchased === false);
}

console.log(`\n${total - failed}/${total} passed`);
if (failed > 0) process.exit(1);
