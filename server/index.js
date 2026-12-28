import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import rateLimit from 'express-rate-limit';

const { MONGO_URI, JWT_SECRET, CLIENT_URL = 'http://localhost:5173', PORT = 5000, NODE_ENV } = process.env;
if (!MONGO_URI || !JWT_SECRET) throw new Error('Set MONGO_URI and JWT_SECRET in server/.env');

const User = mongoose.model('User', new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
}, { timestamps: true }));

const prod = NODE_ENV === 'production';
// httpOnly: page scripts cannot read the token. secure + sameSite none: needed when hosted on two domains.
const cookie = { httpOnly: true, secure: prod, sameSite: prod ? 'none' : 'lax' };
const publicUser = u => ({ id: u.id, name: u.name, email: u.email });
const startSession = (res, user, status = 200) => {
  const token = jwt.sign({ sub: user.id }, JWT_SECRET, { expiresIn: '1h' });
  res.cookie('token', token, { ...cookie, maxAge: 3600000 }).status(status).json({ user: publicUser(user) });
};

const app = express();
app.set('trust proxy', 1);
app.use(cors({ origin: CLIENT_URL, credentials: true }), express.json({ limit: '10kb' }), cookieParser());
// Blocks cross-site form posts (CSRF): browsers send Origin on POST requests.
app.use((req, res, next) =>
  req.method === 'POST' && req.headers.origin && req.headers.origin !== CLIENT_URL
    ? res.status(403).json({ message: 'Origin not allowed' }) : next());
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, message: { message: 'Too many attempts. Try again in 15 minutes.' } });

const text = v => (typeof v === 'string' ? v : '');

app.post('/api/auth/register', limiter, async (req, res) => {
  const name = text(req.body?.name).trim(), email = text(req.body?.email).trim().toLowerCase(), password = text(req.body?.password);
  if (name.length < 2) return res.status(400).json({ message: 'Enter your name' });
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email' });
  if (password.length < 8 || Buffer.byteLength(password) > 72) return res.status(400).json({ message: 'Password must be 8 to 72 characters' });
  try {
    const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 12) });
    startSession(res, user, 201);
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ message: 'That email is already registered' });
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
});

app.post('/api/auth/login', limiter, async (req, res) => {
  const user = await User.findOne({ email: text(req.body?.email).trim().toLowerCase() });
  const ok = user && await bcrypt.compare(text(req.body?.password), user.passwordHash);
  if (!ok) return res.status(401).json({ message: 'Email or password is incorrect' });
  startSession(res, user);
});

app.get('/api/auth/me', async (req, res) => {
  let payload;
  try { payload = jwt.verify(req.cookies.token, JWT_SECRET, { algorithms: ['HS256'] }); }
  catch { return res.status(401).json({ message: 'Not logged in' }); }
  const user = await User.findById(payload.sub);
  user ? res.json({ user: publicUser(user) }) : res.status(401).json({ message: 'Not logged in' });
});

app.post('/api/auth/logout', (req, res) => res.clearCookie('token', cookie).json({ message: 'Logged out' }));

await mongoose.connect(MONGO_URI);
app.listen(PORT, () => console.log(`API running on port ${PORT}`));
