import mongoose from 'mongoose';
const str = (max, extra) => ({ type: String, trim: true, maxlength: max, ...extra });
export const User = mongoose.model('User', new mongoose.Schema({
  name: str(60, { required: true }),
  email: str(120, { required: true, unique: true, lowercase: true, match: [/^\S+@\S+\.\S+$/, 'Invalid email'] }),
  password: { type: String, required: true, select: false }
}, { timestamps: true }));
const task = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: str(120, { required: [true, 'Title is required'] }),
  description: str(1000, { default: '' }),
  priority: { type: String, enum: ['Low', 'Medium', 'High'], default: 'Medium' },
  dueDate: { type: String, match: [/^(\d{4}-\d\d-\d\d)?$/, 'Invalid date'], default: '' },
  dueTime: { type: String, match: [/^(\d\d:\d\d)?$/, 'Invalid time'], default: '' },
  status: { type: String, enum: ['Pending', 'Completed'], default: 'Pending' }
}, { timestamps: true });
task.index({ user: 1, dueDate: 1 });
export const Task = mongoose.model('Task', task);
