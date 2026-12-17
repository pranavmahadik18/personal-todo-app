import express from 'express'; import cors from 'cors'; import mongoose from 'mongoose';
import bcrypt from 'bcryptjs'; import jwt from 'jsonwebtoken';
import { User, Task } from './models.js';
const { MONGODB_URI, JWT_SECRET, CLIENT_URL = 'http://localhost:5173', PORT = 5000 } = process.env;
if (!MONGODB_URI || !JWT_SECRET) throw new Error('Set MONGODB_URI and JWT_SECRET in .env');
const app = express();
app.use(cors({ origin: CLIENT_URL }), express.json({ limit: '20kb' }));
app.use((req, res, next) => { req.body ||= {}; next(); });
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const text = v => (typeof v === 'string' ? v.trim() : '');
const password = v => (typeof v === 'string' && v.length >= 8 && v.length <= 72 ? v : fail(400, 'Password must be 8 to 72 characters'));
const session = u => ({ token: jwt.sign({ id: u.id }, JWT_SECRET, { expiresIn: '7d' }), user: { name: u.name, email: u.email } });

async function auth(req, res, next) {
  let id;
  try { id = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), JWT_SECRET).id; } catch { fail(401, 'Please log in'); }
  req.user = await User.findById(id) || fail(401, 'Please log in');
  next();
}

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password: pw, confirmPassword } = req.body;
  if (!text(name) || !text(email)) fail(400, 'Name and email are required');
  password(pw);
  if (pw !== confirmPassword) fail(400, 'Passwords do not match');
  const u = await User.create({ name: text(name), email: text(email), password: await bcrypt.hash(pw, 12) });
  res.status(201).json(session(u));
});
app.post('/api/auth/login', async (req, res) => {
  const u = await User.findOne({ email: text(req.body.email).toLowerCase() }).select('+password');
  if (!u || !(await bcrypt.compare(String(req.body.password || ''), u.password))) fail(401, 'Wrong email or password');
  res.json(session(u));
});
const profile = (req, res) => res.json({ name: req.user.name, email: req.user.email });
app.get('/api/auth/me', auth, profile);
app.get('/api/users/profile', auth, profile);
app.put('/api/users/profile', auth, async (req, res) => {
  req.user.set({ name: text(req.body.name), email: text(req.body.email) });
  await req.user.save(); profile(req, res);
});
app.put('/api/users/change-password', auth, async (req, res) => {
  const u = await User.findById(req.user.id).select('+password');
  if (!(await bcrypt.compare(String(req.body.currentPassword || ''), u.password))) fail(400, 'Current password is wrong');
  u.password = await bcrypt.hash(password(req.body.newPassword), 12);
  await u.save(); res.json({ message: 'Password changed' });
});

// Privacy: every task query includes user: req.user._id (from the verified JWT).
// Another user's task returns 404, so its existence is not revealed.
const fields = body => Object.fromEntries(['title', 'description', 'priority', 'dueDate', 'dueTime', 'status']
  .filter(k => typeof body[k] === 'string').map(k => [k, body[k]]));
const mine = req => ({ _id: mongoose.isValidObjectId(req.params.id) ? req.params.id : fail(404, 'Task not found'), user: req.user._id });
const found = t => t || fail(404, 'Task not found');
const change = async (req, res, data) => res.json(found(await Task.findOneAndUpdate(mine(req), data, { new: true, runValidators: true })));
app.use('/api/tasks', auth);
app.get('/api/tasks', async (req, res) => res.json(await Task.find({ user: req.user._id }).sort({ createdAt: -1 })));
app.post('/api/tasks', async (req, res) => res.status(201).json(await Task.create({ ...fields(req.body), user: req.user._id })));
app.get('/api/tasks/:id', async (req, res) => res.json(found(await Task.findOne(mine(req)))));
app.put('/api/tasks/:id', (req, res) => change(req, res, fields(req.body)));
app.patch('/api/tasks/:id/status', (req, res) => {
  if (!['Pending', 'Completed'].includes(req.body.status)) fail(400, 'Invalid status');
  return change(req, res, { status: req.body.status });
});
app.delete('/api/tasks/:id', async (req, res) => { found(await Task.findOneAndDelete(mine(req))); res.status(204).end(); });

app.use((req, res) => res.status(404).json({ message: 'Not found' }));
app.use((e, req, res, next) => {
  const status = e.code === 11000 ? 409 : e.name === 'ValidationError' ? 400 : e.status || 500;
  if (status === 500) console.error(e);
  res.status(status).json({ message: status === 409 ? 'Email already registered' : status === 500 ? 'Server error' : e.message });
});
await mongoose.connect(MONGODB_URI);
app.listen(PORT, () => console.log(`API on port ${PORT}`));
