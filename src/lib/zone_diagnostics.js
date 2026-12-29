// Diagnóstico local; nunca retorna o valor da chave, URL de mídia ou parâmetros.
export function resolveZoneConfig(env = {}, cfg = {}) {
  const envKey = String(env.ZONE_API_KEY || '').trim();
  const fileKey = String(cfg.zone?.apikey || '').trim();
  return {
    base: String(env.ZONE_API_URL || cfg.zone?.url || 'https://zone.api.br').replace(/\/+$/, ''),
    cdn: String(env.ZONE_CDN_URL || cfg.zone?.cdn || 'https://cdn.zone.api.br').replace(/\/+$/, ''),
    key: envKey || fileKey,
    keySource: envKey ? 'ZONE_API_KEY (ambiente/.env)' : fileKey ? 'config.json (zone.apikey)' : null,
  };
}
export function zoneConfigSummary(config) {
  let host = 'endereço inválido';
  try { host = new URL(config.base).hostname || host; } catch {}
  return { host, keySource: config.keySource || null, configured: Boolean(config.key) };
}
export function zoneFailure(stage, error) {
  if (error?.code === 'ZONE_KEY_MISSING') return 'Chave não configurada nesta host. Defina ZONE_API_KEY no ambiente/.env ou zone.apikey no config.json.';
  const status = Number(error?.zoneStatus || error?.response?.status);
  if (Number.isInteger(status) && status >= 100 && status <= 599) {
    if (status === 401 || status === 403) return `HTTP ${status}: acesso não autorizado. Verifique a chave e suas permissões.`;
    if (status === 429) return 'HTTP 429: limite de requisições atingido.';
    if (status >= 500) return `HTTP ${status}: falha do serviço remoto.`;
    if (status >= 400) return `HTTP ${status}: o serviço rejeitou a requisição.`;
    if (error?.zoneStatus) return `HTTP ${status}: o serviço respondeu, mas indicou falha na operação.`;
  }
  const codes = {
    ENOTFOUND: 'Falha de DNS (ENOTFOUND).',
    EAI_AGAIN: 'Falha temporária de DNS (EAI_AGAIN).',
    ECONNREFUSED: 'Conexão recusada (ECONNREFUSED).',
    ECONNRESET: 'Conexão interrompida (ECONNRESET).',
    ETIMEDOUT: 'Tempo limite de conexão (ETIMEDOUT).',
    ECONNABORTED: 'Tempo limite de requisição (ECONNABORTED).',
    CERT_HAS_EXPIRED: 'Certificado TLS expirado.',
    UNABLE_TO_VERIFY_LEAF_SIGNATURE: 'Não foi possível validar o certificado TLS.',
    ERR_INVALID_URL: 'Endereço da API inválido.',
    ERR_MODULE_NOT_FOUND: 'Uma dependência ou módulo da integração não foi encontrado.',
  };
  if (Object.hasOwn(codes, error?.code)) return codes[error.code];
  if (error?.request) return 'A requisição não recebeu resposta HTTP.';
  if (stage === 'carregar integração') return 'Falha ao carregar o módulo da integração.';
  if (stage === 'configuração Zone') return 'Falha ao ler a configuração local.';
  if (stage === 'obter arquivo') return 'Falha ao obter o arquivo retornado pelo serviço.';
  return 'Falha na integração sem status HTTP disponível.';
}
