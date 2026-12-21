import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const code=ts.transpileModule(readFileSync(new URL('../src/remix/personality.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
const {keepLockedCues,validateLockedCues}=await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
test("locked cues must still fit the shortened clip before regeneration",()=>{
  const cue={id:"beat",at:8,duration:1,enabled:true,tool:"zoom"};
  const previous={events:[cue]};
  const next={events:[]};
  assert.throws(()=>validateLockedCues(previous,["beat"],9),/unlock/);
  assert.throws(()=>keepLockedCues(previous,next,["beat"],9),/unlock/);
  assert.deepEqual(keepLockedCues(previous,next,["beat"],10).events,[cue]);
  assert.equal(keepLockedCues(previous,next,[],9),next);
});
