const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const multer = require('multer');
const { v2: cloudinary } = require('cloudinary');
const streamifier = require('streamifier');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const Product = require('./models/Product');
const Article = require('./models/Article');
const User = require('./models/User');
const About = require('./models/About');
const Order = require('./models/Order');
const Fit = require('./models/Fit');
const auth = require('./middleware/auth');

const app = express();

// --- Validate required env vars ---
if (!process.env.JWT_SECRET) {
  console.error('❌ FATAL: JWT_SECRET is not set. Set JWT_SECRET in .env or environment variables.');
  process.exit(1);
}

// --- Cloudinary Configuration ---
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// --- Security Headers (Helmet) ---
app.use(helmet());
app.use(helmet.crossOriginResourcePolicy({ policy: 'cross-origin' }));

// --- CORS & Middleware (must run before rate limiters so errors keep CORS headers) ---
const defaultAllowedOrigins = [
  'http://localhost:3000',
  'http://localhost:3001',
  'https://blum-frontend.onrender.com',
  'https://blum-744u.onrender.com',
];
const envAllowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim()).filter(Boolean)
  : [];
const allowedOrigins = [...new Set([...defaultAllowedOrigins, ...envAllowedOrigins])];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) {
      callback(null, true);
      return;
    }
    if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
      callback(null, true);
    } else {
      console.warn(`🚫 CORS rejected origin: ${origin}`);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
}));

// --- Rate Limiting ---
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts per window
  message: { error: 'Too many login attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === 'OPTIONS',
});

const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 100, // 100 requests per minute per IP
  message: { error: 'Too many requests. Please slow down.' },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === 'OPTIONS',
});

app.use('/login', loginLimiter);
app.use('/api/', apiLimiter);

// --- Order Notification Email (Google Apps Script Webhook over HTTPS) ---
const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// Helper function to send order notification emails via Google Apps Script Web App
const sendOrderEmail = async (order) => {
  const recipientEmail = process.env.ORDER_NOTIFICATION_EMAIL || 'blummtl@gmail.com';
  const webhookUrl = process.env.EMAIL_WEBHOOK_URL;
  const webhookSecret = process.env.EMAIL_WEBHOOK_SECRET || '';

  if (!webhookUrl) {
    console.log(`ℹ️ [Email Skipped] EMAIL_WEBHOOK_URL not set in .env. Email prepared for ${recipientEmail}`);
    return;
  }

  const orderIdShort = order._id.toString().slice(-6);
  const totalAmount = Number(order.total || 0).toFixed(2);
  const items = Array.isArray(order.items) ? order.items : [];

  const itemsHtml = items.map(item => `
    <tr>
      <td style="padding: 8px; border: 1px solid #ddd;">${escapeHtml(item.name)}</td>
      <td style="padding: 8px; border: 1px solid #ddd; text-align: center;">${escapeHtml(item.quantity)}</td>
      <td style="padding: 8px; border: 1px solid #ddd; text-align: right;">$${escapeHtml(item.price)}</td>
    </tr>
  `).join('');

  const itemsText = items.map(item => `- ${item.name} x${item.quantity} ($${item.price})`).join('\n');

  const addressString = order.shippingAddress && order.shippingAddress.street
    ? `${order.shippingAddress.street}, ${order.shippingAddress.city}, ${order.shippingAddress.state} ${order.shippingAddress.zipCode}, ${order.shippingAddress.country}`
    : 'N/A';

  const subject = `🛒 New Order Received! (#${orderIdShort})`;
  const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 8px;">
        <h2 style="color: #ff7b00; text-align: center;">🌼 New Order Notification - Blum</h2>
        <p>A new order has just been placed on your website!</p>
        
        <h3>Customer Details:</h3>
        <p><strong>Name:</strong> ${escapeHtml(order.customerName || 'N/A')}</p>
        <p><strong>Email:</strong> ${escapeHtml(order.customerEmail)}</p>
        <p><strong>Phone:</strong> ${escapeHtml(order.customerPhone || 'N/A')}</p>
        <p><strong>Shipping Address:</strong> ${escapeHtml(addressString)}</p>
        <p><strong>Payment Status:</strong> ${escapeHtml(order.paymentStatus || 'unpaid')}</p>

        <h3>Order Items:</h3>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <thead>
            <tr style="background-color: #f8f8f8;">
              <th style="padding: 8px; border: 1px solid #ddd; text-align: left;">Item</th>
              <th style="padding: 8px; border: 1px solid #ddd; text-align: center;">Qty</th>
              <th style="padding: 8px; border: 1px solid #ddd; text-align: right;">Price</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>

        <h3 style="text-align: right; color: #222;">Total: $${totalAmount}</h3>
        <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="font-size: 12px; color: #888; text-align: center;">This notification was automatically sent to ${escapeHtml(recipientEmail)}</p>
      </div>
    `;

  const text = [
    `New Order Notification - Blum (#${orderIdShort})`,
    '',
    `Name: ${order.customerName || 'N/A'}`,
    `Email: ${order.customerEmail}`,
    `Phone: ${order.customerPhone || 'N/A'}`,
    `Shipping Address: ${addressString}`,
    `Payment Status: ${order.paymentStatus || 'unpaid'}`,
    '',
    'Order Items:',
    itemsText,
    '',
    `Total: $${totalAmount}`,
  ].join('\n');

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: webhookSecret,
        to: recipientEmail,
        replyTo: order.customerEmail,
        subject,
        text,
        html,
      }),
      signal: AbortSignal.timeout(15000),
    });

    const rawBody = await response.text();
    let result = null;
    try {
      result = JSON.parse(rawBody);
    } catch (_) {
      // Apps Script returns HTML if URL/permissions/deployment are misconfigured
    }

    if (!response.ok || !result || result.ok !== true) {
      throw new Error(
        result && result.error
          ? result.error
          : `Webhook returned HTTP ${response.status}: ${rawBody.slice(0, 200)}`
      );
    }

    console.log(`✉️ Order email notification sent to ${recipientEmail}`);
  } catch (err) {
    console.error('❌ Failed to send order email:', err.message || err);
  }
};

// --- Body Parsing ---
app.use(express.json());

// Multer setup for memory storage
const upload = multer({ storage: multer.memoryStorage() });

// --- MongoDB Connection ---
if (process.env.MONGO_URI) {
  mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('✅ MongoDB connected'))
  .catch(err => console.error('❌ MongoDB connection error:', err));
} else {
  console.warn('⚠️  [Warning] MONGO_URI is not set in environment variables or .env file.');
  console.warn('⚠️  Please create Backend/.env with MONGO_URI to connect to your database.');
}

// --- Helper: Extract Cloudinary Public ID ---
const extractPublicIdFromUrl = (url) => {
  try {
    const parts = url.split('/upload/');
    if (parts.length < 2) return null;
    const pathAndExt = parts[1].replace(/^v\d+\//, '');
    const publicId = pathAndExt.substring(0, pathAndExt.lastIndexOf('.'));
    return publicId;
  } catch (e) {
    return null;
  }
};

// --- Health Check Route ---
app.get('/', (req, res) => {
  res.status(200).send('Blum Backend is running!');
});

// --- Login Route (JWT & bcrypt with plain-text fallback auto-hashing) ---
app.post('/login', async (req, res) => {
  const { username, password } = req.body;

  try {
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password required' });
    }

    const user = await User.findOne({ username: username.trim() });
    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const trimmedPassword = password.trim();
    let isMatch = false;

    if (user.password.startsWith('$2a$') || user.password.startsWith('$2b$')) {
      isMatch = await user.comparePassword(trimmedPassword);
    } else {
      // If password in DB is stored in plain text, compare directly and auto-hash it
      if (user.password === trimmedPassword) {
        isMatch = true;
        user.password = trimmedPassword;
        user.markModified('password');
        await user.save();
        console.log(`🔒 Auto-hashed plain-text password for user: ${user.username}`);
      }
    }

    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const token = jwt.sign(
      { userId: user._id, username: user.username },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({ token, user: { id: user._id, username: user.username } });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error during login' });
  }
});

// --- Single Image Upload Route (Protected) ---
app.post('/upload', auth, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  const cld_upload_stream = cloudinary.uploader.upload_stream(
    { folder: 'blum_uploads' },
    (error, result) => {
      if (error) {
        console.error('Cloudinary upload error:', error);
        return res.status(500).json({ error: 'Cloudinary upload failed' });
      }
      res.json({ imageUrl: result.secure_url });
    }
  );

  streamifier.createReadStream(req.file.buffer).pipe(cld_upload_stream);
});

// --- Multiple Images Upload Route (Protected) ---
app.post('/upload-multiple', auth, upload.array('images', 10), async (req, res) => {
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ error: 'No files uploaded' });
  }

  try {
    const uploadPromises = req.files.map(file => {
      return new Promise((resolve, reject) => {
        const cld_upload_stream = cloudinary.uploader.upload_stream(
          { folder: 'blum_uploads' },
          (error, result) => {
            if (error) reject(error);
            else resolve(result.secure_url);
          }
        );
        streamifier.createReadStream(file.buffer).pipe(cld_upload_stream);
      });
    });

    const imageUrls = await Promise.all(uploadPromises);
    res.json({ imageUrls });
  } catch (error) {
    console.error('Multiple upload error:', error);
    res.status(500).json({ error: 'Failed to upload multiple images' });
  }
});

// --- Article Routes ---

// GET: All articles (Public)
app.get('/articles', async (req, res) => {
  try {
    const articles = await Article.find().sort({ order: 1, createdAt: -1 });
    res.json(articles);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch articles' });
  }
});

// PUT: Reorder articles (Protected)
app.put('/articles/reorder', auth, async (req, res) => {
  try {
    const { orderedIds } = req.body;
    if (!Array.isArray(orderedIds)) {
      return res.status(400).json({ error: 'orderedIds array required' });
    }

    const updates = orderedIds.map((id, index) =>
      Article.findByIdAndUpdate(id, { order: index }, { new: true })
    );

    await Promise.all(updates);
    const articles = await Article.find().sort({ order: 1, createdAt: -1 });
    res.json(articles);
  } catch (err) {
    console.error('Reorder error:', err);
    res.status(500).json({ error: 'Failed to reorder articles' });
  }
});

// GET: Single article (Public)
app.get('/articles/:id', async (req, res) => {
  try {
    const article = await Article.findById(req.params.id);
    if (!article) return res.status(404).json({ error: 'Article not found' });
    res.json(article);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch article' });
  }
});

// POST: Create article (Protected)
app.post('/articles', auth, async (req, res) => {
  try {
    const { title, content, author, image, images } = req.body;
    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required' });
    }
    const finalImages = Array.isArray(images) && images.length > 0 ? images : (image ? [image] : []);
    const mainImage = finalImages[0] || image || '';

    const article = new Article({ title, content, author, image: mainImage, images: finalImages });
    await article.save();
    res.status(201).json(article);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add article' });
  }
});

// PUT: Update article (Protected)
app.put('/articles/:id', auth, async (req, res) => {
  try {
    const { title, content, author, image, images } = req.body;
    const finalImages = Array.isArray(images) && images.length > 0 ? images : (image ? [image] : []);
    const mainImage = finalImages[0] || image || '';

    const article = await Article.findByIdAndUpdate(
      req.params.id,
      { title, content, author, image: mainImage, images: finalImages },
      { new: true }
    );
    if (!article) return res.status(404).json({ error: 'Article not found' });
    res.json(article);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update article' });
  }
});

// DELETE: Remove article (Protected)
app.delete('/articles/:id', auth, async (req, res) => {
  try {
    const article = await Article.findByIdAndDelete(req.params.id);
    if (!article) return res.status(404).json({ error: 'Article not found' });
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete article' });
  }
});

// --- Product Routes ---

// GET: Products with search, filtering, and optional pagination (Public)
app.get('/products', async (req, res) => {
  try {
    const { search, category, page, limit, sort } = req.query;
    let query = {};

    if (category && category !== 'All') {
      query.category = category;
    }

    if (search) {
      query.$text = { $search: search };
    }

    if (page && limit) {
      const pageNum = Math.max(1, parseInt(page, 10) || 1);
      const limitNum = Math.max(1, parseInt(limit, 10) || 10);
      const skip = (pageNum - 1) * limitNum;

      const sortOption = sort === 'asc' ? { price: 1 } : sort === 'desc' ? { price: -1 } : { createdAt: -1 };

      const [products, total] = await Promise.all([
        Product.find(query).sort(sortOption).skip(skip).limit(limitNum),
        Product.countDocuments(query),
      ]);

      return res.json({
        products,
        total,
        page: pageNum,
        totalPages: Math.ceil(total / limitNum),
      });
    }

    const products = await Product.find(query).sort({ createdAt: -1 });
    res.json(products);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

// POST: Add product (Protected)
app.post('/products', auth, async (req, res) => {
  try {
    const productData = { ...req.body };
    if (productData.images && productData.images.length > 0 && !productData.imageUrl) {
      productData.imageUrl = productData.images[0];
    } else if (productData.imageUrl && (!productData.images || productData.images.length === 0)) {
      productData.images = [productData.imageUrl];
    }

    const product = new Product(productData);
    await product.save();
    res.status(201).json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add product' });
  }
});

// PUT: Update product (Protected)
app.put('/products/:id', auth, async (req, res) => {
  try {
    const productData = { ...req.body };
    if (productData.images && productData.images.length > 0 && !productData.imageUrl) {
      productData.imageUrl = productData.images[0];
    } else if (productData.imageUrl && (!productData.images || productData.images.length === 0)) {
      productData.images = [productData.imageUrl];
    }

    const updated = await Product.findByIdAndUpdate(
      req.params.id,
      productData,
      { new: true }
    );
    if (!updated) return res.status(404).json({ error: 'Product not found' });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update product' });
  }
});

// DELETE: Delete product (Protected)
app.delete('/products/:id', auth, async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

// --- User Routes (Protected) ---

app.post('/users', auth, async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password)
      return res.status(400).json({ error: 'Username and password required' });

    const existingUser = await User.findOne({ username: username.trim() });
    if (existingUser)
      return res.status(409).json({ error: 'Username already exists' });

    const user = new User({ username: username.trim(), password: password.trim() });
    await user.save();

    res.status(201).json({ id: user._id, username: user.username });
  } catch (err) {
    res.status(500).json({ error: 'Failed to add user' });
  }
});

app.get('/users', auth, async (req, res) => {
  try {
    const users = await User.find({}, { password: 0 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

app.delete('/users/:id', auth, async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

// --- About Routes ---

// GET: Current about content (Public)
app.get('/about', async (req, res) => {
  try {
    let about = await About.findOne();
    if (!about) {
      about = new About({ text: '', media: [], projects: [] });
      await about.save();
    }
    res.json(about);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch about content' });
  }
});

// PUT: Update about content (Protected)
app.put('/about', auth, upload.array('media'), async (req, res) => {
  try {
    let about = await About.findOne();
    if (!about) about = new About();

    about.text = req.body.text || '';

    let uploadedUrls = [];
    if (req.files?.length) {
      uploadedUrls = await Promise.all(
        req.files.map(file =>
          new Promise((resolve, reject) => {
            cloudinary.uploader.upload_stream(
              { folder: 'about_media' },
              (err, result) => err ? reject(err) : resolve(result.secure_url)
            ).end(file.buffer);
          })
        )
      );
    }

    const mediaOrder = req.body.mediaOrder
      ? Array.isArray(req.body.mediaOrder)
        ? req.body.mediaOrder
        : [req.body.mediaOrder]
      : [];

    about.media = [
      ...mediaOrder,
      ...uploadedUrls.filter(url => !mediaOrder.includes(url))
    ];

    if (req.body.externalLinks) {
      about.externalLinks = Array.isArray(req.body.externalLinks)
        ? req.body.externalLinks
        : [req.body.externalLinks];
    }

    if (req.body.projects) {
      try {
        about.projects = typeof req.body.projects === 'string'
          ? JSON.parse(req.body.projects)
          : req.body.projects;
      } catch (e) {
        console.error('Error parsing projects:', e);
      }
    }

    await about.save();
    res.json(about);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update about content' });
  }
});

// DELETE: Media URL from about.media + Cloudinary deletion (Protected)
app.delete('/about/media', auth, async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: 'Media URL required' });

    const about = await About.findOne();
    if (!about) return res.status(404).json({ error: 'About not found' });

    about.media = about.media.filter(mediaUrl => mediaUrl !== url);
    await about.save();

    const publicId = extractPublicIdFromUrl(url);
    if (publicId) {
      cloudinary.uploader.destroy(publicId, (err, result) => {
        if (err) console.error('Cloudinary destroy error:', err);
        else console.log('Cloudinary destroy result:', result);
      });
    }

    res.status(200).json({ message: 'Media URL removed and asset cleaned from Cloudinary' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete media' });
  }
});

// --- Daily Fits Routes ---

// GET: All fits (Public)
app.get('/fits', async (req, res) => {
  try {
    const fits = await Fit.find().sort({ date: -1, createdAt: -1 });
    res.json(fits);
  } catch (err) {
    console.error('Fetch fits error:', err);
    res.status(500).json({ error: 'Failed to fetch fits' });
  }
});

// GET: Single fit (Public)
app.get('/fits/:id', async (req, res) => {
  try {
    const fit = await Fit.findById(req.params.id);
    if (!fit) return res.status(404).json({ error: 'Fit not found' });
    res.json(fit);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch fit' });
  }
});

// POST: Add fit (Protected)
app.post('/fits', auth, async (req, res) => {
  try {
    const { title, description, date, images } = req.body;
    const fitImages = Array.isArray(images) ? images.filter(Boolean) : [];
    if (fitImages.length === 0) {
      return res.status(400).json({ error: 'At least one image is required' });
    }

    const fit = new Fit({
      title: title || '',
      description: description || '',
      date: date ? new Date(date) : new Date(),
      images: fitImages,
    });
    await fit.save();
    res.status(201).json(fit);
  } catch (err) {
    console.error('Add fit error:', err);
    res.status(500).json({ error: 'Failed to add fit' });
  }
});

// PUT: Update fit (Protected)
app.put('/fits/:id', auth, async (req, res) => {
  try {
    const { title, description, date, images } = req.body;
    const fitImages = Array.isArray(images) ? images.filter(Boolean) : [];
    if (fitImages.length === 0) {
      return res.status(400).json({ error: 'At least one image is required' });
    }

    const update = {
      title: title || '',
      description: description || '',
      images: fitImages,
    };
    if (date) update.date = new Date(date);

    const fit = await Fit.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!fit) return res.status(404).json({ error: 'Fit not found' });
    res.json(fit);
  } catch (err) {
    console.error('Update fit error:', err);
    res.status(500).json({ error: 'Failed to update fit' });
  }
});

// DELETE: Delete fit (Protected)
app.delete('/fits/:id', auth, async (req, res) => {
  try {
    const fit = await Fit.findByIdAndDelete(req.params.id);
    if (!fit) return res.status(404).json({ error: 'Fit not found' });
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete fit' });
  }
});

// --- Orders Routes ---

// POST: Create Order (Public for customer checkout)
app.post('/orders', async (req, res) => {
  try {
    const { customerName, customerEmail, customerPhone, shippingAddress, items } = req.body;

    if (!customerEmail) {
      return res.status(400).json({ error: 'Customer email is required' });
    }

    if (!items || !items.length) {
      return res.status(400).json({ error: 'Order must contain at least one item' });
    }

    // Verify every item exists and price matches the database
    const verifiedItems = [];
    let serverTotal = 0;

    for (const item of items) {
      const product = await Product.findById(item._id);
      if (!product) {
        return res.status(400).json({ error: `Product not found: ${item._id}` });
      }

      const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
      const lineTotal = Number(product.price) * quantity;
      serverTotal += lineTotal;

      verifiedItems.push({
        name: product.name,
        price: Number(product.price),
        quantity,
        _id: product._id.toString(),
      });
    }

    const order = new Order({
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress,
      items: verifiedItems,
      total: serverTotal,
      status: 'pending',
      paymentStatus: 'unpaid',
    });

    await order.save();

    // Trigger order notification email to blummtl@gmail.com
    sendOrderEmail(order);

    res.status(201).json(order);
  } catch (error) {
    console.error('Error creating order:', error);
    res.status(500).json({ error: 'Failed to create order' });
  }
});

// GET: All Orders (Protected)
app.get('/orders', auth, async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

// PUT: Update order status & payment status (Protected)
app.put('/orders/:id/status', auth, async (req, res) => {
  try {
    const { status, paymentStatus, trackingNumber } = req.body;
    let updateFields = {};

    if (status) {
      const allowedStatuses = ['pending', 'received', 'processing', 'shipped', 'delivered', 'cancelled', 'sent'];
      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid status value' });
      }
      updateFields.status = status;
    }

    if (paymentStatus) {
      if (!['unpaid', 'paid', 'refunded'].includes(paymentStatus)) {
        return res.status(400).json({ error: 'Invalid payment status' });
      }
      updateFields.paymentStatus = paymentStatus;
    }

    if (trackingNumber !== undefined) {
      updateFields.trackingNumber = trackingNumber;
    }

    const updatedOrder = await Order.findByIdAndUpdate(
      req.params.id,
      updateFields,
      { new: true }
    );

    if (!updatedOrder) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json(updatedOrder);
  } catch (error) {
    console.error('Error updating order status:', error);
    res.status(500).json({ error: 'Failed to update order status' });
  }
});

// DELETE: Order (Protected)
app.delete('/orders/:id', auth, async (req, res) => {
  try {
    const deletedOrder = await Order.findByIdAndDelete(req.params.id);

    if (!deletedOrder) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.status(200).json({ message: 'Order deleted successfully' });
  } catch (error) {
    console.error('Error deleting order:', error);
    res.status(500).json({ error: 'Failed to delete order' });
  }
});

// --- Global Error Handler ---
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

// --- Start Server ---
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
