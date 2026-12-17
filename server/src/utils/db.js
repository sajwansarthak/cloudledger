import mongoose from 'mongoose';

/**
 * Aggregation pipelines bypass Mongoose's casting, so string ids from the request
 * must be converted to ObjectIds by hand before being used in a $match.
 */
export const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

/** MongoDB reports unique-index violations with error code 11000. */
export const isDuplicateKeyError = (err) => err?.code === 11000;

/** Turn aggregation rows like [{ _id, cents }] into a Map keyed by the string form of _id. */
export function mapById(rows, field) {
  return new Map(rows.map((row) => [String(row._id), row[field]]));
}
