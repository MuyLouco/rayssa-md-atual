RAYSSA — PACK2 / ZONE API FIX

Mudanças:
- autenticação Zone somente via query param `apikey`, conforme docs públicas;
- removidos headers duplicados x-api-key/apikey/Authorization;
- retry único em HTTP 5xx;
- log detalhado de status, corpo da resposta, URL e params sem expor a key;
- parser mais flexível para formatos diferentes de retorno;
- prioriza URLs original/HD antes de preview;
- removida dependência ativa de systemzone.store no PACK2;
- se a busca retornar somente metadados do pack e nenhuma URL de sticker, a Rayssa avisa claramente em vez de chamar API antiga.
