import { MongoMemoryServer } from 'mongodb-memory-server';

export default async function setup({ provide }) {
  const mongo = await MongoMemoryServer.create();
  provide('mongoUri', mongo.getUri());
  return async () => {
    await mongo.stop();
  };
}
