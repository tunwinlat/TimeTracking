const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function mockPrismaUpdate() {
  await delay(10); // simulate 10ms DB operation
  return { status: 'COMPLETED' };
}

async function runBenchmark() {
  const tasks = Array.from({ length: 50 }, (_, i) => ({ id: i }));

  console.log('--- Benchmarking Sequential Updates ---');
  const startSeq = performance.now();
  for (const task of tasks) {
    await mockPrismaUpdate();
  }
  const endSeq = performance.now();
  console.log(`Sequential: ${(endSeq - startSeq).toFixed(2)}ms`);

  console.log('--- Benchmarking Concurrent Updates (Promise.all) ---');
  const startConc = performance.now();
  const promises = tasks.map(task => mockPrismaUpdate());
  await Promise.all(promises);
  const endConc = performance.now();
  console.log(`Concurrent: ${(endConc - startConc).toFixed(2)}ms`);
}

runBenchmark();
