require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { GoogleGenAI } = require('@google/genai');
const { User, Brand, CommentLog } = require('./models');

const app = express();
app.set('trust proxy', 1);
const JWT_SECRET = process.env.JWT_SECRET || 'fallback_dev_secret_change_in_prod';

// Security Middlewares
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '1mb' }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  message: { error: 'Too many requests, please try again later.' }
});
app.use('/api/', apiLimiter);

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB Connected!'))
  .catch(err => console.error('MongoDB Error:', err));

// JWT Auth Middleware
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Login required' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
}

// Reusable AI Engine with Fallback
async function processCommentWithAI({ userId, platform, username, commentText, isRealEvent = false }) {
  let brand = await Brand.findOne({ userId });
  if (!brand) brand = await Brand.create({ userId });

  const catalogText = brand.products.map((p, i) => 
    `${i + 1}. Product: ${p.name} | Price: ${p.price} | Link: ${p.link} | Promo Code: ${p.promoCode || 'None'}`
  ).join('\n');

  const prompt = `
    You are an AI Social Media & Conversion Manager for "${brand.brandName}".
    Brand Voice: ${brand.brandVoice}
    General Policies / Knowledge Base: ${brand.knowledgeBase}

    Product Catalog:
    ${catalogText}

    Analyze this incoming comment on ${platform} from user "@${username}":
    "${commentText}"

    Instructions:
    1. "HIDE": If the comment is spam, abusive, hate speech, competitor promo, or overly toxic/negative without constructive feedback.
    2. "DM_AND_REPLY": If the user shows purchase intent (asking price, link, how to buy, discounts, availability). Match the relevant product from the Product Catalog if mentioned (or recommend the best fit). Write a short engaging public reply AND a personalized private DM with the exact product price, link, and promo code.
    3. "REPLY": For general questions (shipping, returns, usage), compliments, or feedback. Reply publicly in the Brand Voice using the Knowledge Base.
  `;

  const config = {
    responseMimeType: "application/json",
    responseSchema: {
      type: "OBJECT",
      properties: {
        action: { type: "STRING", enum: ["HIDE", "REPLY", "DM_AND_REPLY"] },
        matchedProduct: { type: "STRING" },
        publicReply: { type: "STRING" },
        privateDM: { type: "STRING" },
        reason: { type: "STRING" }
      },
      required: ["action", "matchedProduct", "publicReply", "privateDM", "reason"]
    }
  };

  let response;
  try {
    response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config
    });
  } catch (err) {
    response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config
    });
  }

  const aiResult = JSON.parse(response.text);

  const log = await CommentLog.create({
    userId,
    platform,
    username,
    commentText,
    action: aiResult.action,
    matchedProduct: aiResult.matchedProduct,
    publicReply: aiResult.publicReply,
    privateDM: aiResult.privateDM,
    reason: aiResult.reason,
    isRealEvent
  });

  return { log, brand };
}

// Meta Graph API Real Action Executor (v21.0)
async function executeMetaAction(commentId, aiLog, accessToken, igUserId) {
  if (!accessToken || !commentId) return;
  const baseUrl = 'https://' + 'graph.facebook.com' + '/v21.0';

  console.log(`Executing ${aiLog.action} for comment ${commentId} (IG User: ${igUserId})`);

  try {
    if (aiLog.action === 'HIDE') {
      const res = await fetch(`${baseUrl}/${commentId}?hide=true&access_token=${accessToken}`, { method: 'POST' });
      console.log('IG Hide Status:', res.status, await res.text());
    } else if (aiLog.action === 'REPLY') {
      const res = await fetch(`${baseUrl}/${commentId}/replies?message=${encodeURIComponent(aiLog.publicReply)}&access_token=${accessToken}`, { method: 'POST' });
      console.log('IG Reply Status:', res.status, await res.text());
    } else if (aiLog.action === 'DM_AND_REPLY') {
      const replyRes = await fetch(`${baseUrl}/${commentId}/replies?message=${encodeURIComponent(aiLog.publicReply)}&access_token=${accessToken}`, { method: 'POST' });
      console.log('IG Public Reply Status:', replyRes.status, await replyRes.text());

      const targetId = igUserId || 'me';
      const dmRes = await fetch(`${baseUrl}/${targetId}/messages?access_token=${accessToken}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipient: { comment_id: commentId },
          message: { text: aiLog.privateDM }
        })
      });
      console.log('IG Private DM Status:', dmRes.status, await dmRes.text());
    }
  } catch (err) {
    console.error('Meta Graph API Error:', err);
  }
}

// ================= AUTH ROUTES =================
app.post('/api/auth/signup', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password || password.length < 6) {
      return res.status(400).json({ error: 'Name, valid email, and 6+ char password required' });
    }
    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ error: 'Email already registered' });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, passwordHash });

    // Migrate legacy brand settings if they exist without a userId
    const legacyBrand = await Brand.findOne({ userId: { $exists: false } });
    if (legacyBrand) {
      legacyBrand.userId = user._id;
      await legacyBrand.save();
    } else {
      await Brand.create({ userId: user._id });
    }

    const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user._id, name: user.name, email: user.email } });
  } catch (err) {
    res.status(500).json({ error: 'Signup failed' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ error: 'Invalid email or password' });

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) return res.status(400).json({ error: 'Invalid email or password' });

    const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user._id, name: user.name, email: user.email } });
  } catch (err) {
    res.status(500).json({ error: 'Login failed' });
  }
});

// ================= PROTECTED BRAND ROUTES =================
app.get('/api/brand', authMiddleware, async (req, res) => {
  let brand = await Brand.findOne({ userId: req.userId });
  if (!brand) brand = await Brand.create({ userId: req.userId });

  const safeBrand = brand.toObject();
  safeBrand.hasAccessToken = Boolean(brand.metaAccessToken);
  safeBrand.metaAccessToken = brand.metaAccessToken ? `••••••••${brand.metaAccessToken.slice(-6)}` : '';
  res.json(safeBrand);
});

app.post('/api/brand', authMiddleware, async (req, res) => {
  const { brandName, brandVoice, knowledgeBase, products, igBusinessAccountId, metaVerifyToken, metaAccessToken, isLiveMode } = req.body;
  let brand = await Brand.findOne({ userId: req.userId });
  if (!brand) brand = new Brand({ userId: req.userId });

  brand.brandName = brandName;
  brand.brandVoice = brandVoice;
  brand.knowledgeBase = knowledgeBase;
  if (products) brand.products = products;
  if (igBusinessAccountId !== undefined) brand.igBusinessAccountId = igBusinessAccountId.trim();
  if (metaVerifyToken !== undefined) brand.metaVerifyToken = metaVerifyToken;
  if (metaAccessToken && !metaAccessToken.startsWith('••••')) {
    brand.metaAccessToken = metaAccessToken.trim();
  }
  if (isLiveMode !== undefined) brand.isLiveMode = isLiveMode;

  await brand.save();
  res.json({ message: 'Settings saved securely' });
});

// ================= SIMULATOR & BULK TESTER =================
app.post('/api/analyze-comment', authMiddleware, async (req, res) => {
  try {
    const { platform, username, commentText } = req.body;
    const { log } = await processCommentWithAI({
      userId: req.userId,
      platform: platform || 'Instagram',
      username: username || 'user_123',
      commentText,
      isRealEvent: false
    });
    res.json(log);
  } catch (error) {
    res.status(500).json({ error: 'AI processing failed' });
  }
});

app.post('/api/bulk-simulate', authMiddleware, async (req, res) => {
  try {
    const sampleComments = [
      { username: 'priya_verma', commentText: 'Vitamin C serum ka price kya hai? Link bhejo pls' },
      { username: 'rahul_k', commentText: 'Worst product ever, total scam!!' },
      { username: 'sneha_glow', commentText: 'Cash on delivery available hai Jaipur mein?' },
      { username: 'ankit_09', commentText: 'Hyaluronic moisturizer par koi discount code milega?' },
      { username: 'spam_bot_99', commentText: 'Buy cheap followers at xyz-spam.com' }
    ];

    const results = [];
    for (const item of sampleComments) {
      const { log } = await processCommentWithAI({
        userId: req.userId,
        platform: 'Instagram',
        username: item.username,
        commentText: item.commentText,
        isRealEvent: false
      });
      results.push(log);
    }
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: 'Bulk simulation failed' });
  }
});

// ================= MULTI-TENANT META WEBHOOKS =================
app.get('/api/webhook', async (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  const brand = await Brand.findOne({ metaVerifyToken: token });
  if (mode === 'subscribe' && (brand || token === 'comment2cart_secret_2026')) {
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

app.post('/api/webhook', async (req, res) => {
  const body = req.body;

  if (body.object === 'instagram' || body.object === 'page') {
    res.status(200).send('EVENT_RECEIVED');

    for (const entry of body.entry || []) {
      const igUserId = entry.id;
      let brand = await Brand.findOne({ igBusinessAccountId: igUserId, isLiveMode: true, userId: { $exists: true } });
      if (!brand) brand = await Brand.findOne({ isLiveMode: true, userId: { $exists: true } });
      if (!brand) {
        console.log('Webhook ignored: No logged-in user has saved Live Mode yet.');
        continue;
      }

      for (const change of entry.changes || []) {
        if (change.field === 'comments' && change.value?.text) {
          const commentId = change.value.id;
          const commentText = change.value.text;
          const username = change.value.from?.username || 'ig_user';

          if (change.value.from?.id === igUserId) continue;

          try {
            const { log } = await processCommentWithAI({
              userId: brand.userId,
              platform: body.object === 'instagram' ? 'Instagram' : 'Facebook',
              username,
              commentText,
              isRealEvent: true
            });

            if (brand.isLiveMode && brand.metaAccessToken) {
              await executeMetaAction(commentId, log, brand.metaAccessToken, igUserId);
            }
          } catch (err) {
            console.error('Webhook AI Processing Error:', err);
          }
        }
      }
    }
  } else {
    res.sendStatus(404);
  }
});

// ================= PROTECTED LOGS ROUTES =================
app.get('/api/logs', authMiddleware, async (req, res) => {
  const logs = await CommentLog.find({ userId: req.userId }).sort({ createdAt: -1 });
  res.json(logs);
});

app.delete('/api/logs', authMiddleware, async (req, res) => {
  await CommentLog.deleteMany({ userId: req.userId });
  res.json({ message: 'Logs cleared' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Secure SaaS Engine running on port ${PORT}`));
