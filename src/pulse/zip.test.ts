import test from 'node:test';
import assert from 'node:assert/strict';
import { buildZipBytes, crc32 } from './zip';

test('computes standard IEEE CRC-32 for known vector', () => {
  const bytes = new TextEncoder().encode('123456789');
  assert.equal(crc32(bytes), 0xcbf43926);
});

test('builds valid ZIP container with local headers, central directory, and EOCD', () => {
  const zip = buildZipBytes([
    { path: 'Pulse/settings.gradle.kts', content: 'rootProject.name = "Pulse"\n' },
    { path: 'Pulse/README.md', content: '# Pulse\n' },
  ]);
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  // First local file header signature PK\x03\x04
  assert.equal(view.getUint32(0, true), 0x04034b50);
  // EOCD signature PK\x05\x06 at the end (no comment)
  assert.equal(view.getUint32(zip.length - 22, true), 0x06054b50);
  // Total entries count == 2
  assert.equal(view.getUint16(zip.length - 12, true), 2);
});
