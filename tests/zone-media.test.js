import test from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { zoneSocialDownload, sendZoneMedia, zoneGet } from '../src/lib/zone.js';

test('Zone: contrato de mídia e falhas simuladas', async t => {
  const original = axios.get;
  try {
    await t.test('TikTok: rota, parâmetro e entrega simulada de vídeo, áudio e imagem', async () => {
      axios.get = async (url, options) => {
        assert.match(url, /\/api\/v2\/tiktok$/);
        assert.equal(options.params.url, 'https://www.tiktok.com/@test/video/123');
        return {status:200,data:{video_url:'https://example.test/a.mp4',audio_url:'https://example.test/a.mp3',images:['https://example.test/a.jpg']}};
      };
      const sent=[];
      const result=await sendZoneMedia({from:'test',conn:{sendMessage:async (jid,payload)=>sent.push(payload)}},'tiktok','https://www.tiktok.com/@test/video/123');
      assert.equal(result.count,3);
      assert.ok(sent.some(x=>x.video));
      assert.ok(sent.some(x=>x.audio));
      assert.ok(sent.some(x=>x.image));
    });
    await t.test('Resposta vazia não é sucesso',async()=>{
      axios.get=async()=>({status:200,data:{}});
      await assert.rejects(zoneSocialDownload('tiktok','https://example.test'),/link de mídia/);
    });
    await t.test('HTTP 401 e 429 são detectados',async()=>{
      for(const status of [401,429]){
        axios.get=async()=>({status,data:{}});
        await assert.rejects(zoneGet('test'),e=>e.zoneStatus===status);
      }
    });
    await t.test('Falha lógica HTTP 200 é detectada',async()=>{
      axios.get=async()=>({status:200,data:{success:false}});
      await assert.rejects(zoneGet('test'));
    });
    await t.test('Timeout é propagado',async()=>{
      axios.get=async()=>{throw Object.assign(new Error('timeout'),{code:'ECONNABORTED'});};
      await assert.rejects(zoneGet('test'),{code:'ECONNABORTED'});
    });
  } finally {axios.get=original;}
});
