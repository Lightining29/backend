const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
require('dotenv').config();

const fetch = (...args) =>
  import('node-fetch').then(({ default: fetch }) => fetch(...args));

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Models
const Contact = require('./models/Contact');
const Registration = require('./models/Registration');
const Blog = require('./models/Blog');
const Job = require('./models/Job');
const User = require('./models/User');

// Routes
const authRoutes = require('./routes/auth');
const jobRoutes = require('./routes/jobs');

const app = express();
const PORT = process.env.PORT || 5000;

// ================= MIDDLEWARE =================
app.use(cors());
app.use(express.json());

// ================= ROUTES =================
app.use('/api/auth', authRoutes);
app.use('/api', jobRoutes);

// ================= HEALTH CHECK =================
app.get('/health', (req, res) => {
  res.status(200).send('OK');
});

// ================= MULTER =================
const resumeUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      return cb(new Error('Resume must be PDF'), false);
    }
    cb(null, true);
  }
});

// ================= LOGIN API (FIXED) =================
app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    let user = await User.findOne({ email });

    if (!user) {
      const registration = await Registration.findOne({ email });

      if (!registration || !registration.password) {
        return res.status(400).json({ error: 'Invalid credentials' });
      }

      const match = await bcrypt.compare(password, registration.password);

      if (!match) {
        return res.status(400).json({ error: 'Invalid credentials' });
      }

      user = new User({
        name: `${registration.first_name} ${registration.last_name}`,
        email: registration.email,
        password: registration.password,
        phone: registration.mobno,
        city: registration.city,
        skills: registration.skills
          ? registration.skills.split(',').map(s => s.trim())
          : []
      });

      await user.save();
    } else {
      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(400).json({ error: 'Invalid credentials' });
      }
    }

    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET || 'fallback-secret',
      { expiresIn: '7d' }
    );

    return res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        city: user.city,
        skills: user.skills
      }
    });

  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Login failed' });
  }
});

// ================= CONTACT =================
app.post('/api/contact', async (req, res) => {
  try {
    const newContact = new Contact(req.body);
    await newContact.save();
    res.status(201).json({ message: 'Contact submitted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

// ================= REGISTER =================
app.post('/api/register', resumeUpload.single('resume'), async (req, res) => {
  try {
    const {
      first_name,
      last_name,
      email,
      mobno,
      city,
      password,
      skills
    } = req.body;

    const hashedPassword = password
      ? await bcrypt.hash(password, 10)
      : undefined;

    const reg = new Registration({
      first_name,
      last_name,
      email,
      mobno,
      city,
      password: hashedPassword,
      skills
    });

    await reg.save();

    res.status(201).json({ message: 'Registered successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Register failed' });
  }
});

// ================= BLOGS =================
app.get('/api/blogs', async (req, res) => {
  const blogs = await Blog.find();
  res.json(blogs);
});

// ================= JOBS =================
app.get('/api/jobs', async (req, res) => {
  const jobs = await Job.find();
  res.json(jobs);
});

// ================= ADMIN LOGIN =================
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;

  if (
    username === process.env.ADMIN_USERNAME &&
    password === process.env.ADMIN_PASSWORD
  ) {
    return res.json({ token: 'admin-ok' });
  }

  return res.status(401).json({ error: 'Invalid credentials' });
});

// ================= STATIC FRONTEND =================
const buildPath = path.join(__dirname, 'client/dist');

app.use(express.static(buildPath));

app.get('*', (req, res) => {
  if (req.originalUrl.startsWith('/api')) {
    return res.status(404).json({ error: 'API not found' });
  }

  res.sendFile(path.join(buildPath, 'index.html'));
});

// ================= MONGODB =================
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => console.log('MongoDB connected'))
  .catch(err => console.log(err));

// ================= START SERVER =================
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = app;