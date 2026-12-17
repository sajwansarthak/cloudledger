import mongoose from 'mongoose';
import { applyToJSON } from './toJSON.js';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Never returned by queries unless explicitly requested with .select('+passwordHash').
    passwordHash: { type: String, required: true, select: false },
  },
  { timestamps: true },
);

applyToJSON(userSchema, (ret) => {
  delete ret.passwordHash;
});

export const User = mongoose.model('User', userSchema);
