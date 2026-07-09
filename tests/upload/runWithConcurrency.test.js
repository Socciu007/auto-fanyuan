const assert = require('node:assert/strict');
const { runWithConcurrency } = require('../../upload/runWithConcurrency');

async function taskFactory(durations, results) {
  let i = 0;
  return async () => {
    const idx = i++;
    await new Promise(r => setTimeout(r, durations[idx]));
    results.push(idx);
    return idx;
  };
}

(async () => {
  // Case 1: completes all 5 jobs in order with cap=2
  {
    const durations = [30, 30, 10, 10, 10];
    const results = [];
    const taskFn = await taskFactory(durations, results);
    const out = await runWithConcurrency(
      Array.from({ length: durations.length }, () => taskFn),
      2
    );
    assert.equal(out.length, 5);
    assert.deepEqual(results, [0, 1, 2, 3, 4]);
    assert.equal(out[2], 2);
  }

  // Case 2: cap=1 runs strictly sequentially. (Pass an ARRAY of 3 task functions.)
  {
    const results = [];
    const taskFn = await taskFactory([10, 10, 10], results);
    await runWithConcurrency([taskFn, taskFn, taskFn], 1);
    assert.deepEqual(results, [0, 1, 2]);
  }

  // Case 3: empty list returns []
  {
    const out = await runWithConcurrency([], 2);
    assert.deepEqual(out, []);
  }

  // Case 4: cap <= 0 throws RangeError
  {
    await assert.rejects(
      runWithConcurrency([() => Promise.resolve(1)], 0),
      /cap must be a positive integer/
    );
    await assert.rejects(
      runWithConcurrency([() => Promise.resolve(1)], -3),
      /cap must be a positive integer/
    );
  }

  console.log('runWithConcurrency.test.js: OK');
})().catch(e => { console.error(e); process.exit(1); });