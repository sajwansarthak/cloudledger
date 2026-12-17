import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { afterAll, afterEach, beforeAll, inject } from 'vitest';
import '../src/models/index.js';

beforeAll(async () => {
  await mongoose.connect(inject('mongoUri'), { dbName: `cloudledger-test-${randomUUID()}` });
  // Build unique indexes up front: several tests rely on them to reject duplicates.
  await Promise.all(Object.values(mongoose.models).map((model) => model.createIndexes()));
});

afterEach(async () => {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
