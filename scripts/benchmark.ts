import { FileSystemProfileStorage } from '../apps/server/src/storage/FileSystemProfileStorage.js';
import fs from 'fs/promises';
import path from 'path';

async function runBenchmark() {
    const testDir = path.resolve(process.cwd(), 'data', 'benchmark-profiles');
    await fs.mkdir(testDir, { recursive: true });

    const storage = new FileSystemProfileStorage(testDir);
    await storage.initialize();

    console.log('Creating 500 profiles for benchmark...');
    const createStart = performance.now();
    // Create concurrently to speed up setup
    const promises = [];
    for (let i = 0; i < 500; i++) {
        promises.push(storage.createProfile(`Benchmark Profile ${i}`));
    }
    await Promise.all(promises);
    const createEnd = performance.now();
    console.log(`Created 500 profiles in ${(createEnd - createStart).toFixed(2)} ms`);

    console.log('Running benchmark for listProfiles()...');
    // Run multiple times to warmup
    for(let i=0; i<3; i++) {
        await storage.listProfiles();
    }

    const start = performance.now();
    const profiles = await storage.listProfiles();
    const end = performance.now();

    console.log(`Loaded ${profiles.length} profiles in ${(end - start).toFixed(2)} ms`);

    // Cleanup
    await fs.rm(testDir, { recursive: true, force: true });
}

runBenchmark().catch(console.error);
