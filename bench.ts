async function simulateNetworkRequest(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function sequentialSync(tasks: any[]) {
  const start = performance.now();
  for (const task of tasks) {
    await simulateNetworkRequest(50); // getDocumentContent
    await simulateNetworkRequest(100); // syncTaskToCraft
    await simulateNetworkRequest(20);  // prisma.task.update
  }
  return performance.now() - start;
}

async function concurrentSync(tasks: any[]) {
  const start = performance.now();
  await Promise.allSettled(
    tasks.map(async (task) => {
      await simulateNetworkRequest(50);
      await simulateNetworkRequest(100);
      await simulateNetworkRequest(20);
    })
  );
  return performance.now() - start;
}

async function run() {
  const tasks = Array.from({ length: 10 }, (_, i) => ({ id: i }));

  const seqTime = await sequentialSync(tasks);
  console.log(`Sequential: ${seqTime.toFixed(2)}ms`);

  const concTime = await concurrentSync(tasks);
  console.log(`Concurrent: ${concTime.toFixed(2)}ms`);
}

run();
