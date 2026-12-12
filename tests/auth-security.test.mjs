import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const source=read('functions/api/analyze.js');
const {onRequestPost}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const fixture='fixture-only-not-a-real-secret-1234';
function req(password,check=true){
 const headers=new Headers({'x-app-password':password});
 if(check)headers.set('x-app-password-check','1');
 return new Request('https://example.test/api/analyze',{method:'POST',headers});
}
test('missing or weak deployment secret fails closed before processing any request',async()=>{
 for(const APP_PASSWORD of [undefined,'short',' '+fixture]){
  const r=await onRequestPost({request:req(fixture),env:{APP_PASSWORD}});
  assert.equal(r.status,503);
 }
});
test('wrong password rejects, including normal analysis; valid check requires no OpenAI key',async()=>{
 for(const check of [true,false]){
  const r=await onRequestPost({request:req('wrong',check),env:{APP_PASSWORD:fixture}});
  assert.equal(r.status,401);
 }
 const r=await onRequestPost({request:req(fixture),env:{APP_PASSWORD:fixture}});
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true});
 const noKey=await onRequestPost({request:req(fixture,false),env:{APP_PASSWORD:fixture}});
 assert.equal(noKey.status,500);
});
test('browser no longer trusts local marker or embeds fallback; only authentication keys removed',()=>{
 const app=read('app.js');new vm.Script(app);
 assert.doesNotMatch(app,/AUTH_FALLBACK_PASSWORD/);
 assert.doesNotMatch(app,/localStorage\.setItem\(AUTH_KEY/);
 assert.doesNotMatch(app,/sessionStorage\.setItem\('kakei-bo-password'/);
 assert.match(app,/activeAppPassword = password/);
 assert.match(app,/return !!activeAppPassword/);
 assert.match(app,/localStorage\.removeItem\(AUTH_KEY\)/);
 assert.match(app,/sessionStorage\.removeItem\('kakei-bo-password'\)/);
 assert.doesNotMatch(source,/env\.APP_PASSWORD\s*\|\|/);
});
