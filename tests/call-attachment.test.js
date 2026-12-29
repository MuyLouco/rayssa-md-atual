import { test } from "node:test";
import assert from "node:assert/strict";
import { findCallAttachment, readCallAttachment, MAX_CALL_ATTACHMENT_BYTES } from "../src/sistemas/call_attachment.js";

test("recognizes ordinary quoted audio and MP3 documents, not view-once",()=>{
  const audioMessage={mimetype:"audio/ogg"};
  assert.equal(findCallAttachment({quotedMsg:{audioMessage}}).type,"audio");
  assert.equal(findCallAttachment({msg:{message:{documentMessage:{mimetype:"audio/mpeg",fileName:"audio.mp3"}}}}).type,"document");
  assert.equal(findCallAttachment({quotedMsg:{viewOnceMessage:{message:{audioMessage}}}}),null);
  assert.equal(findCallAttachment({quotedMsg:{documentMessage:{mimetype:"application/pdf"}}}),null);
});
test("reads only supplied audio bytes, rejecting empty or oversized input",async()=>{
  const source=findCallAttachment({quotedMsg:{audioMessage:{}}});
  const result=await readCallAttachment(source,async function*(media,type){assert.equal(media,source.media);assert.equal(type,"audio");yield Buffer.from([1,2]);yield Buffer.from([3]);});
  assert.deepEqual(result,Buffer.from([1,2,3]));
  await assert.rejects(readCallAttachment(source,async function*(){}),/Não foi possível ler/);
  await assert.rejects(readCallAttachment(source,async function*(){yield Buffer.alloc(MAX_CALL_ATTACHMENT_BYTES+1)}),/12 MB/);
});
