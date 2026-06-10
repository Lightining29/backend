const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
require('dotenv').config();
const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));

const Contact = require('./models/Contact');
const Registration = require('./models/Registration');
const Blog = require('./models/Blog');
const Job = require('./models/Job');
const User = require('./models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Import route files
const authRoutes = require('./routes/auth');
const jobRoutes = require('./routes/jobs');

// Admin credentials (use env vars in production)
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'rancom@2026';

const app = express();
const PORT = process.env.PORT || 5000;


app.use(cors());
app.use(express.json());

// API ROUTES FIRST
app.use('/api/auth', authRoutes);
app.use('/api', jobRoutes);
app.post('/api/login', loginHandler);

// THEN static files
app.use(express.static(path.join(__dirname, 'client/dist')));

// LAST fallback
app.get('*', (req, res) => {
  if (req.url.startsWith('/api')) {
    return res.status(404).json({ error: 'API not found' });
  } res.sendFile(path.join(__dirname, 'client/dist/index.html'));
});


const resumeUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      return cb(new Error('Resume must be a PDF file'), false);
    }
    cb(null, true);
  }
});
app.get('/health', (req, res) => { res.status(200).send('OK'); });
// Middleware


// Mount route files
app.use('/api/auth', authRoutes);
app.use('/api', jobRoutes);

// User login endpoint (used by Login.jsx)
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

      if (!match) {return res.status(400).json({ error: 'Invalid credentials' });
      }

      user = new User({
        name: `${registration.first_name} ${registration.last_name}`.trim(),
        email: registration.email,
        password,
        phone: registration.mobno,
        city: registration.city,
        skills: registration.skills
          ? registration.skills.split(',').map(s => s.trim())
          : []
      });

      await user.save();
    } const token = jwt.sign(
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
    });} catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Login failed' });
  }
});
const buildPath = path.join(__dirname, 'client/dist');

app.use(express.static(buildPath));app.get('*', (req, res) => {

  // NEVER let API return HTML
  if (req.originalUrl.startsWith('/api')) {
    return res.status(404).json({
      error: 'API route not found'
    });
  }

  res.sendFile(path.join(buildPath, 'index.html'));
});
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('MongoDB connected'))
  .catch(err => console.log('MongoDB error:', err));

/* ================= START SERVER ================= */

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = app;
// Seed default blogs if database is empty
async function seedBlogs() {
  try {
    const count = await Blog.countDocuments();
    if (count === 0) {
      const defaultBlogs = [
        {
          title: 'Understanding Line of Sight (LOS) Surveys in Telecom Projects',
          content: 'A Line of Sight (LOS) Survey is a fundamental component of telecommunication planning, determining if a clear RF path exists between two points. It is crucial for microwave link installation and radio network planning. By analyzing topographical maps, physical obstacles, and tree lines, engineers determine the optimum antenna height to avoid signal attenuation and ensure 99.999% network availability. Our team at Rancom Technologies utilizes state-of-the-art GPS receivers, high-frequency binoculars, and automated path loss software to guarantee precise and reliable survey results.',
          author: 'Telecom Engineering Team',
          tags: ['LOS Survey', 'Microwave', 'Telecom', 'Infrastructure']
        },
        {
          title: 'The Essential Role of BTS Installation in Modern Cell Networks',
          content: 'Base Transceiver Stations (BTS) are the critical nodes connecting user devices to the core mobile network. Installing a BTS requires deep expertise in electrical systems, RF cabling, mechanical hoisting, and fiber optic configuration. With the transition to 5G, massive MIMO antennas and high-speed Baseband Units (BBUs) must be deployed with absolute precision. At Rancom Technologies, we provide full end-to-end BTS installation, integration, and commission services. Our certified technicians ensure structural integrity, grounding protection, and optimal antenna tilting to maximize cell coverage and throughput.',
          author: 'Network Deployment Unit',
          tags: ['BTS', '5G', 'Installation', 'Mobile Network']
        },
        {
          title: 'Why SEO and High-Performance Web Development Go Hand in Hand',
          content: 'In the digital age, a website is only as good as its visibility and performance. Clean coding, optimized database designs, and responsive layouts are not just developer preferences—they are vital search engine ranking factors. Google\'s core web vitals prioritize fast page loading, visual stability, and responsive interaction. By building web applications using modern, systematic design methods, organizations can achieve superior search engine rankings, leading to organic traffic growth and increased conversion rates. Our software services team specializes in designing high-speed, SEO-ready web applications customized to your corporate brand.',
          author: 'Software Development Division',
          tags: ['Web Development', 'SEO', 'Performance', 'Software Services']
        }
      ];
      await Blog.insertMany(defaultBlogs);
      console.log('Seeded default blog posts successfully.');
    }
  } catch (err) {
    console.error('Failed to seed default blogs:', err.message);
  }
}

// Memory fallback database for DEMO MODE (in case MongoDB is not running/configured)
let contactInMemoryDb = [];
let registrationInMemoryDb = [];
let blogInMemoryDb = [
  {
    _id: 'demo-blog-1',
    title: 'Understanding Line of Sight (LOS) Surveys in Telecom Projects (Demo Mode)',
    content: 'A Line of Sight (LOS) Survey is a fundamental component of telecommunication planning, determining if a clear RF path exists between two points. It is crucial for microwave link installation and radio network planning. By analyzing topographical maps, physical obstacles, and tree lines, engineers determine the optimum antenna height to avoid signal attenuation and ensure 99.999% network availability. Our team at Rancom Technologies utilizes state-of-the-art GPS receivers, high-frequency binoculars, and automated path loss software to guarantee precise and reliable survey results.',
    author: 'Telecom Engineering Team',
    tags: ['LOS Survey', 'Microwave', 'Telecom', 'Infrastructure'],
    createdAt: new Date()
  },
  {
    _id: 'demo-blog-2',
    title: 'The Essential Role of BTS Installation in Modern Cell Networks (Demo Mode)',
    content: 'Base Transceiver Stations (BTS) are the critical nodes connecting user devices to the core mobile network. Installing a BTS requires deep expertise in electrical systems, RF cabling, mechanical hoisting, and fiber optic configuration. With the transition to 5G, massive MIMO antennas and high-speed Baseband Units (BBUs) must be deployed with absolute precision. At Rancom Technologies, we provide full end-to-end BTS installation, integration, and commission services. Our certified technicians ensure structural integrity, grounding protection, and optimal antenna tilting to maximize cell coverage and throughput.',
    author: 'Network Deployment Unit',
    tags: ['BTS', '5G', 'Installation', 'Mobile Network'],
    createdAt: new Date()
  },
  {
    _id: 'demo-blog-3',
    title: 'Why SEO and High-Performance Web Development Go Hand in Hand (Demo Mode)',
    content: 'In the digital age, a website is only as good as its visibility and performance. Clean coding, optimized database designs, and responsive layouts are not just developer preferences—they are vital search engine ranking factors. Google\'s core web vitals prioritize fast page loading, visual stability, and responsive interaction. By building web applications using modern, systematic design methods, organizations can achieve superior search engine rankings, leading to organic traffic growth and increased conversion rates. Our software services team specializes in designing high-speed, SEO-ready web applications customized to your corporate brand.',
    author: 'Software Development Division',
    tags: ['Web Development', 'SEO', 'Performance', 'Software Services'],
    createdAt: new Date()
  }
];

// API Routes

// 1. Submit Contact Form
app.post('/api/contact', async (req, res) => {
  const { name, subject, email, tel, msg } = req.body;
  if (!name || !subject || !email || !tel || !msg) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  if (mongoose.connection.readyState === 1) {
    try {
      const newContact = new Contact({ name, subject, email, tel, msg });
      await newContact.save();
      return res.status(201).json({ message: 'Contact message submitted successfully!' });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'Failed to submit contact message' });
    }
  } else {
    // Demo mode: save to memory
    const mockContact = { _id: Date.now().toString(), name, subject, email, tel, msg, createdAt: new Date() };
    contactInMemoryDb.push(mockContact);
    console.log('Demo Mode: Contact submitted', mockContact);
    return res.status(201).json({ message: 'Submitted successfully (Demo Mode - Saved in memory)' });
  }
});

// 2. Submit Career Registration
app.post('/api/register', resumeUpload.single('resume'), async (req, res) => {
  try {
    const {
      first_name,
      last_name,
      email,
      mobno,
      qualification,
      city,
      job_title,
      password,
      skills
    } = req.body;

    if (!first_name || !last_name || !email || !mobno) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    // 🔥 STEP 1: CHECK EMAIL IN BOTH COLLECTIONS
    const existingUser = await User.findOne({ email });
    const existingRegistration = await Registration.findOne({ email });

    if (existingUser || existingRegistration) {
      return res.status(409).json({
        error: 'Email already registered. Please login.'
      });
    }

    // 🔥 STEP 2: HASH PASSWORD
    const hashedPassword = password
      ? await bcrypt.hash(password, 10)
      : undefined;

    // 🔥 STEP 3: SAVE REGISTRATION
    const newRegistration = new Registration({
      first_name,
      last_name,
      email,
      mobno,
      qualification,
      city,
      password: hashedPassword,
      skills,
      job_title: job_title || 'General Application'
    });

    if (req.file) {
      newRegistration.resume = req.file.buffer;
      newRegistration.resumeContentType = req.file.mimetype;
      newRegistration.resumeFileName = req.file.originalname;
    }

    await newRegistration.save();

    // 🔥 STEP 4: CREATE USER (ONLY IF PASSWORD GIVEN)
    if (password) {
      const user = new User({
        name: `${first_name} ${last_name}`.trim(),
        email,
        password: hashedPassword, // IMPORTANT FIX
        phone: mobno,
        city,
        skills: skills
          ? skills.split(',').map(s => s.trim()).filter(Boolean)
          : []
      });

      if (req.file) {
        user.resume = req.file.buffer;
        user.resumeContentType = req.file.mimetype;
        user.resumeFileName = req.file.originalname;
      }

      await user.save();
    }

    return res.status(201).json({
      message: 'Career registration submitted successfully!'
    });

  } catch (err) {
    console.error('REGISTER ERROR:', err);
    return res.status(500).json({
      error: 'Failed to submit career registration'
    });
  }
});
// 3. Get Blog Posts
app.get('/api/blogs', async (req, res) => {
  if (mongoose.connection.readyState === 1) {
    try {
      const blogs = await Blog.find().sort({ createdAt: -1 });
      return res.status(200).json(blogs);
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'Failed to fetch blogs' });
    }
  } else {
    // Demo mode: return memory blogs
    return res.status(200).json(blogInMemoryDb);
  }
});

// 4. Create Blog Post
app.post('/api/blogs', async (req, res) => {
  const { title, content, author, tags } = req.body;
  if (!title || !content) {
    return res.status(400).json({ error: 'Title and content are required' });
  }

  if (mongoose.connection.readyState === 1) {
    try {
      const newBlog = new Blog({ title, content, author, tags });
      await newBlog.save();
      return res.status(201).json({ message: 'Blog post created successfully!' });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'Failed to create blog post' });
    }
  } else {
    // Demo mode: save to memory
    const mockBlog = { _id: Date.now().toString(), title, content, author: author || 'Demo Admin', tags: tags || [], createdAt: new Date() };
    blogInMemoryDb.unshift(mockBlog);
    console.log('Demo Mode: Blog created', mockBlog);
    return res.status(201).json({ message: 'Blog post created successfully (Demo Mode)' });
  }
});

// ===================== ADMIN ENDPOINTS =====================

// 5. Admin Login
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;
  if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
    return res.status(200).json({ message: 'Login successful', token: 'admin-session-active' });
  }
  return res.status(401).json({ error: 'Invalid credentials' });
});

// 6. Get all job applications (registrations)
app.get('/api/admin/applications', async (req, res) => {
  if (mongoose.connection.readyState === 1) {
    try {
      const applications = await Registration.find().select('-resume').sort({ createdAt: -1 });
      return res.status(200).json(applications);
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'Failed to fetch applications' });
    }
  } else {
    return res.status(200).json(registrationInMemoryDb);
  }
});

app.get('/api/admin/applications/:id/resume', async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(404).json({ error: 'Resume unavailable in demo mode' });
  }

  try {
    const application = await Registration.findById(req.params.id);
    if (!application || !application.resume) {
      return res.status(404).json({ error: 'Resume not found' });
    }

    res.setHeader('Content-Type', application.resumeContentType || 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${application.resumeFileName || 'resume.pdf'}"`);
    return res.send(application.resume);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to fetch resume' });
  }
});

// 7. Get all contact messages
app.get('/api/admin/contacts', async (req, res) => {
  if (mongoose.connection.readyState === 1) {
    try {
      const contacts = await Contact.find().sort({ createdAt: -1 });
      return res.status(200).json(contacts);
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'Failed to fetch contacts' });
    }
  } else {
    return res.status(200).json(contactInMemoryDb);
  }
});

// 8. Create a Job posting
app.post('/api/admin/jobs', async (req, res) => {
  const { title, department, location, type, experience, salary, description, requirements } = req.body;
  if (!title || !department || !location || !description) {
    return res.status(400).json({ error: 'Title, department, location and description are required' });
  }

  if (mongoose.connection.readyState === 1) {
    try {
      const newJob = new Job({ title, department, location, type, experience, salary, description, requirements });
      await newJob.save();
      return res.status(201).json({ message: 'Job posting created successfully!' });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'Failed to create job posting' });
    }
  } else {
    return res.status(201).json({ message: 'Job created (Demo Mode)' });
  }
});

// 9. Get all Job postings
app.get('/api/jobs', async (req, res) => {
  if (mongoose.connection.readyState === 1) {
    try {
      const jobs = await Job.find().sort({ createdAt: -1 });
      return res.status(200).json(jobs);
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'Failed to fetch jobs' });
    }
  } else {
    return res.status(200).json([]);
  }
});

// 10. Toggle job active status
app.patch('/api/admin/jobs/:id', async (req, res) => {
  if (mongoose.connection.readyState === 1) {
    try {
      const job = await Job.findById(req.params.id);
      if (!job) return res.status(404).json({ error: 'Job not found' });
      job.isActive = !job.isActive;
      await job.save();
      return res.status(200).json({ message: `Job ${job.isActive ? 'activated' : 'deactivated'}`, job });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'Failed to update job' });
    }
  } else {
    return res.status(200).json({ message: 'Updated (Demo Mode)' });
  }
});

// 11. Delete a job
app.delete('/api/admin/jobs/:id', async (req, res) => {
  if (mongoose.connection.readyState === 1) {
    try {
      await Job.findByIdAndDelete(req.params.id);
      return res.status(200).json({ message: 'Job deleted successfully' });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'Failed to delete job' });
    }
  } else {
    return res.status(200).json({ message: 'Deleted (Demo Mode)' });
  }
});


// Generic webhook proxy – forwards any POST body to the configured N8N webhook
app.post('/api/webhook', async (req, res) => {
  try {
    const response = await fetch(process.env.N8N_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body),
    });
    const data = await response.json();
    res.status(response.status).json(data);
  } catch (err) {
    console.error('Generic webhook proxy error:', err);
    res.status(500).json({ error: 'Webhook proxy failed' });
  }
});

// Serve frontend client static build in production
if (process.env.NODE_ENV === 'production' ) {
  // We'll serve the static client files if they exist
  app.use(express.static(path.join(__dirname, 'client/dist')));
  
  app.get('*', (req, res) => {
    // If it's an API route that didn't match, return 404
    if (req.url.startsWith('/api')) {
      return res.status(404).json({ error: 'API route not found' });
    }
    res.sendFile(path.join(__dirname, 'client/dist/index.html'), (err) => {
      if (err) {
        // Fallback for development if index.html is missing
        res.status(200).send('Rancom Technologies API is running. Client build is currently not deployed. Run frontend server using: npm run dev');
      }
    });
  });
}

// Start Server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

module.exports = app;
