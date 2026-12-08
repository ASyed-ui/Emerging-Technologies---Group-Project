import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, trim: true, minlength: 3, maxlength: 40 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['developer', 'admin'], default: 'developer' },
  createdAt: { type: Date, default: Date.now }
}, { versionKey: false });

export const User = mongoose.model('User', userSchema);
