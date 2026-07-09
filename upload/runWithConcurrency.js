// Simple FIFO queue with a hard concurrency cap.
// Returns an array of resolved values in input order.
//
// tasks: Array<() => Promise<T>>
// cap:   positive integer, max concurrent workers
async function runWithConcurrency(tasks, cap) {
  if (!Number.isInteger(cap) || cap < 1) {
    throw new RangeError(`cap must be a positive integer, got ${cap}`);
  }
  const results = new Array(tasks.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(cap, tasks.length) }, async () => {
    while (true) {
      const i = next++;
      if (i >= tasks.length) return;
      results[i] = await tasks[i]();
    }
  });
  await Promise.all(workers);
  return results;
}

module.exports = { runWithConcurrency };