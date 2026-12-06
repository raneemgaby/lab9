
import mongoose from 'mongoose';
import { transformDocument } from './shared.js';

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, trim: true, lowercase: true, unique: true, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['user', 'admin'], default: 'user' }
}, { timestamps: true, toJSON: { transform: transformDocument } });

const User = mongoose.model('User', userSchema);

export default User;
