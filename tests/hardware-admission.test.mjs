import {test} from 'node:test';
import assert from 'node:assert/strict';
import {preflightModelLoad} from '../packages/hardware/profiles.ts';
test('game-safe admission rejects measured file lower bounds that exceed available memory and unknown runtime estimates', () => {
  const args={modelId:'qwen',weightsBytes:23362148727,availableRamBytes:26671968*1024,availableVirtualBytes:20678952*1024};
  assert.equal(preflightModelLoad(args).allowed,false);
  assert.equal(preflightModelLoad({...args,runtimeOverheadBytes:0,kvCacheBytes:0}).decision,'does_not_fit');
  const fit=preflightModelLoad({...args,weightsBytes:1024**3,runtimeOverheadBytes:1024**3,kvCacheBytes:1024**3});
  assert.equal(fit.allowed,true); assert.equal(fit.estimatesAreMeasurements,false); assert.equal(fit.reserveBytes,8*1024**3);
});
