import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveZoneConfig, zoneConfigSummary, zoneFailure } from '../src/lib/zone_diagnostics.js';

test('chave no ambiente tem prioridade; espaços não ocultam arquivo', () => {
  const cfg = { zone: { apikey: 'fake-file-key' } };
  assert.equal(resolveZoneConfig({ ZONE_API_KEY: ' fake-env-key ' }, cfg).key, 'fake-env-key');
  assert.equal(resolveZoneConfig({ ZONE_API_KEY: '  ' }, cfg).key, 'fake-file-key');
  assert.equal(resolveZoneConfig({}, {}).key, '');
});
test('diagnóstico não expõe chave ou parâmetros', () => {
  const cfg = resolveZoneConfig({ ZONE_API_URL: 'https://zone.api.br?secret=example', ZONE_API_KEY: 'fake-secret' });
  assert.deepEqual(zoneConfigSummary(cfg), { host: 'zone.api.br', keySource: 'ZONE_API_KEY (ambiente/.env)', configured: true });
});
test('distingue falhas da configuração, HTTP, rede e módulos sem vazar dados', () => {
  assert.match(zoneFailure('configuração Zone', { code: 'ZONE_KEY_MISSING' }), /Chave não configurada/);
  assert.match(zoneFailure('requisição Zone', { zoneStatus: 401 }), /HTTP 401/);
  assert.match(zoneFailure('requisição Zone', { code: 'ENOTFOUND' }), /DNS/);
  assert.match(zoneFailure('requisição Zone', { zoneStatus: 200 }), /HTTP 200/);
  assert.match(zoneFailure('obter arquivo', { response: { status: 502 } }), /HTTP 502/);
  assert.match(zoneFailure('carregar integração', { code: 'ERR_MODULE_NOT_FOUND' }), /dependência/);
  assert.doesNotMatch(zoneFailure('requisição Zone', { message: 'https://example.test?key=SECRET' }), /SECRET/);
});
