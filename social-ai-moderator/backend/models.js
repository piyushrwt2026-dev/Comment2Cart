const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: String,
  price: String,
  link: String,
  promoCode: String
});

const brandSchema = new mongoose.Schema({
  brandName: { type: String, default: "GlowSkin India" },
  brandVoice: { type: String, default: "Friendly, helpful, Hinglish-friendly, and polite." },
  knowledgeBase: { 
    type: String, 
    default: "Free delivery above Rs. 499. 7-day easy return policy. Cash on Delivery available across India." 
  },
  metaVerifyToken: { type: String, default: "comment2cart_secret_2026" },
  metaAccessToken: { type: String, default: "" },
  isLiveMode: { type: Boolean, default: false },
  products: {
    type: [productSchema],
    default: [
      {
        name: "Vitamin C Glow Serum",
        price: "Rs. 599",
        link: "https://glowskin.in",
        promoCode: "GLOW20"
      },
      {
        name: "Hydrating Hyaluronic Moisturizer",
        price: "Rs. 449",
        link: "https://glowskin.in",
        promoCode: "HYDRA15"
      }
    ]
  }
});

const commentLogSchema = new mongoose.Schema({
  platform: { type: String, default: "Instagram" },
  username: String,
  commentText: String,
  action: { type: String, enum: ['HIDE', 'REPLY', 'DM_AND_REPLY'] },
  matchedProduct: { type: String, default: "" },
  publicReply: String,
  privateDM: String,
  reason: String,
  isRealEvent: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

const Brand = mongoose.model('Brand', brandSchema);
const CommentLog = mongoose.model('CommentLog', commentLogSchema);

module.exports = { Brand, CommentLog };
