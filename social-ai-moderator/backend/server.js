require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { GoogleGenAI, Type } = require('@google/genai');
const { Brand, CommentLog } = require('./models');

const app = express();
app.use(cors());
app.use(express.json());

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB Connected!'))
  .catch(err => console.error('MongoDB Error:', err));

// 1. Brand & Products Get/Update
app.get('/api/brand', async (req, res) => {
  let brand = await Brand.findOne();
  if (!brand) brand = await Brand.create({});
  res.json(brand);
});

app.post('/api/brand', async (req, res) => {
  const { brandName, brandVoice, knowledgeBase, products } = req.body;
  let brand = await Brand.findOne();
  if (!brand) {
    brand = await Brand.create({ brandName, brandVoice, knowledgeBase, products });
  } else {
    brand.brandName = brandName;
    brand.brandVoice = brandVoice;
    brand.knowledgeBase = knowledgeBase;
    if (products) brand.products = products;
    await brand.save();
  }
  res.json(brand);
});

// 2. Analyze Comment with Multi-Product Matching
app.post('/api/analyze-comment', async (req, res) => {
  try {
    const { platform, username, commentText } = req.body;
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

        const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            action: { type: "STRING", enum: ["HIDE", "REPLY", "DM_AND_REPLY"] },
            matchedProduct: { type: "STRING", description: "Name of matched product from catalog, or empty string if none" },
            publicReply: { type: "STRING", description: "Empty string if action is HIDE" },
            privateDM: { type: "STRING", description: "Only filled if action is DM_AND_REPLY, otherwise empty" },
            reason: { type: "STRING", description: "Short reason why this action was chosen" }
          },
          required: ["action", "matchedProduct", "publicReply", "privateDM", "reason"]
        }
      }
    });


    const aiResult = JSON.parse(response.text);

    const log = await CommentLog.create({
      platform: platform || 'Instagram',
      username: username || 'user_123',
      commentText,
      action: aiResult.action,
      matchedProduct: aiResult.matchedProduct,
      publicReply: aiResult.publicReply,
      privateDM: aiResult.privateDM,
      reason: aiResult.reason
    });

    res.json(log);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'AI processing failed' });
  }
});

// 3. Get & Clear Logs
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
