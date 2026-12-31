require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { GoogleGenAI } = require('@google/genai');
const { Brand, CommentLog } = require('./models');

const app = express();
app.use(cors());
app.use(express.json());

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB Connected!'))
  .catch(err => console.error('MongoDB Error:', err));

// Reusable AI Engine with Automatic Fallback
async function processCommentWithAI({ platform, username, commentText, isRealEvent = false }) {
  let brand = await Brand.findOne();
  if (!brand) brand = await Brand.create({});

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
    2. "DM_AND_REPLY": If the user shows purchase intent (asking price, link, how to buy, discounts, availability). Match the relevant product from the Product Catalog if mentioned (or recommend the best fit). Write a short engaging public reply (e.g., "Sent you the details & discount code in DM! ✨") AND a personalized private DM with the exact product price, link, and promo code.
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
    console.log('Primary model busy, switching to fallback model...');
    response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config
    });
  }

  const aiResult = JSON.parse(response.text);

  const log = await CommentLog.create({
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

// Instagram Graph API Real Action Executor (https://instagram.com)
// Instagram Graph API Real Action Executor
async function executeMetaAction(commentId, aiLog, accessToken) {
  if (!accessToken || !commentId) return;
  
  // Auto-detect domain based on token prefix (IGAA = https://instagram.com, EAA = https://facebook.com)
  const isIgLoginToken = accessToken.startsWith('IG');
  const baseUrl = isIgLoginToken 
    ? 'https://instagram.com' 
    : 'https://facebook.com';

  console.log(`Executing ${aiLog.action} via ${baseUrl} for comment ${commentId}`);

  try {
    if (aiLog.action === 'HIDE') {
      const param = isIgLoginToken ? 'hide=true' : 'is_hidden=true';
      const res = await fetch(`${baseUrl}/${commentId}?${param}&access_token=${accessToken}`, {
        method: 'POST'
      });
      console.log('IG Hide Status:', res.status, await res.text());

    } else if (aiLog.action === 'REPLY') {
      const res = await fetch(`${baseUrl}/${commentId}/replies?message=${encodeURIComponent(aiLog.publicReply)}&access_token=${accessToken}`, {
        method: 'POST'
      });
      console.log('IG Reply Status:', res.status, await res.text());

    } else if (aiLog.action === 'DM_AND_REPLY') {
      // 1. Public Reply
      const replyRes = await fetch(`${baseUrl}/${commentId}/replies?message=${encodeURIComponent(aiLog.publicReply)}&access_token=${accessToken}`, {
        method: 'POST'
      });
      console.log('IG Public Reply Status:', replyRes.status, await replyRes.text());

      // 2. Private Reply (DM via comment_id)
      const dmRes = await fetch(`${baseUrl}/me/messages?access_token=${accessToken}`, {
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
    console.error('Instagram Graph API Error:', err);
  }
}

// 1. Brand & Meta Settings Get/Update
app.get('/api/brand', async (req, res) => {
  let brand = await Brand.findOne();
  if (!brand) brand = await Brand.create({});
  res.json(brand);
});

app.post('/api/brand', async (req, res) => {
  const { brandName, brandVoice, knowledgeBase, products, metaVerifyToken, metaAccessToken, isLiveMode } = req.body;
  let brand = await Brand.findOne();
  if (!brand) {
    brand = await Brand.create({ brandName, brandVoice, knowledgeBase, products, metaVerifyToken, metaAccessToken, isLiveMode });
  } else {
    brand.brandName = brandName;
    brand.brandVoice = brandVoice;
    brand.knowledgeBase = knowledgeBase;
    if (products) brand.products = products;
    if (metaVerifyToken !== undefined) brand.metaVerifyToken = metaVerifyToken;
    if (metaAccessToken !== undefined) brand.metaAccessToken = metaAccessToken;
    if (isLiveMode !== undefined) brand.isLiveMode = isLiveMode;
    await brand.save();
  }
  res.json(brand);
});

// 2. Simulator Endpoint
app.post('/api/analyze-comment', async (req, res) => {
  try {
    const { platform, username, commentText } = req.body;
    const { log } = await processCommentWithAI({
      platform: platform || 'Instagram',
      username: username || 'user_123',
      commentText,
      isRealEvent: false
    });
    res.json(log);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'AI processing failed' });
  }
});

// 3. REAL META WEBHOOK VERIFICATION (GET)
app.get('/api/webhook', async (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  const brand = await Brand.findOne();
  const verifyToken = brand?.metaVerifyToken || 'comment2cart_secret_2026';

  if (mode === 'subscribe' && token === verifyToken) {
    console.log('Meta Webhook Verified!');
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

// 4. REAL META WEBHOOK EVENT LISTENER (POST)
app.post('/api/webhook', async (req, res) => {
  const body = req.body;

  if (body.object === 'instagram' || body.object === 'page') {
    res.status(200).send('EVENT_RECEIVED');

    for (const entry of body.entry || []) {
      for (const change of entry.changes || []) {
        if (change.field === 'comments' && change.value?.text) {
          const commentId = change.value.id;
          const commentText = change.value.text;
          const username = change.value.from?.username || 'ig_user';

          // Ignore replies posted by the brand itself to avoid infinite loops!
          const brandCheck = await Brand.findOne();
          if (username === 't202.62026') continue;

          try {
            const { log, brand } = await processCommentWithAI({
              platform: body.object === 'instagram' ? 'Instagram' : 'Facebook',
              username,
              commentText,
              isRealEvent: true
            });

            if (brand.isLiveMode && brand.metaAccessToken) {
              await executeMetaAction(commentId, log, brand.metaAccessToken);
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

// 5. Get & Clear Logs
app.get('/api/logs', async (req, res) => {
  const logs = await CommentLog.find().sort({ createdAt: -1 });
  res.json(logs);
});

app.delete('/api/logs', async (req, res) => {
  await CommentLog.deleteMany({});
  res.json({ message: 'Logs cleared' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
