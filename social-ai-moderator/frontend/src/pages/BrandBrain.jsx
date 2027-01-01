import { useState } from 'react';

export default function BrandBrain({
  API_URL,
  authHeaders,
  brandName,
  setBrandName,
  brandVoice,
  setBrandVoice,
  knowledgeBase,
  setKnowledgeBase,
  products,
  setProducts,
  igBusinessAccountId,
  setIgBusinessAccountId,
  metaAccessToken,
  setMetaAccessToken,
  hasAccessToken,
  isLiveMode,
  setIsLiveMode,
  fetchBrand,
  showToast
}) {
  const [savingBrand, setSavingBrand] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodLink, setProdLink] = useState('');
  const [prodCode, setProdCode] = useState('');

  const handleAddProduct = () => {
    if (!prodName || !prodPrice || !prodLink) return;
    setProducts([...products, { name: prodName, price: prodPrice, link: prodLink, promoCode: prodCode }]);
    setProdName('');
    setProdPrice('');
    setProdLink('');
    setProdCode('');
    showToast('Product added — click Save Settings to persist');
  };

  const handleRemoveProduct = (index) => {
    setProducts(products.filter((_, i) => i !== index));
  };

  const handleSaveBrand = async (e) => {
    e.preventDefault();
    setSavingBrand(true);
    try {
      const res = await fetch(`${API_URL}/brand`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          brandName,
          brandVoice,
          knowledgeBase,
          products,
          igBusinessAccountId,
          metaAccessToken,
          isLiveMode
        })
      });
      if (!res.ok) throw new Error('Save failed');
      await fetchBrand();
      showToast('Brand Brain & Meta API Settings Saved');
    } catch (err) {
      showToast('Failed to save settings');
    }
    setSavingBrand(false);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Brand Brain & Meta API</h1>
          <p>Configure Instagram Graph API credentials, brand voice, policies, and product catalog</p>
        </div>
        <div className="status-indicator">
          <span className={`status-dot ${isLiveMode && hasAccessToken ? 'live' : ''}`} />
          <span>{isLiveMode && hasAccessToken ? 'Instagram Live Active' : 'Sandbox Mode'}</span>
        </div>
      </div>

      <form onSubmit={handleSaveBrand} className="two-col-grid">
        <div className="panel form-stack">
          <div className="panel-header" style={{ marginBottom: '4px' }}>
            <h2>Instagram Graph API & Brand Identity</h2>
          </div>

          <div className="meta-connect-card">
            <div className="meta-connect-header">
              <span>🔗 Live Instagram Connection</span>
              {hasAccessToken && <span style={{ fontSize: '0.72rem', color: '#34d399' }}>● Token Encrypted</span>}
            </div>

            <div className="field-group">
              <label>Instagram Business Account ID</label>
              <input
                placeholder="e.g., 17841480420263463"
                value={igBusinessAccountId}
                onChange={(e) => setIgBusinessAccountId(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label>Meta Access Token (Masked for Security)</label>
              <input
                type="password"
                placeholder="Paste EAA... token to update"
                value={metaAccessToken}
                onChange={(e) => setMetaAccessToken(e.target.value)}
              />
            </div>

            <label className="switch-label">
              <input
                type="checkbox"
                checked={isLiveMode}
                onChange={(e) => setIsLiveMode(e.target.checked)}
              />
              <span>Enable Real Auto-Reply, Hide & DM on Instagram</span>
            </label>
          </div>

          <div className="field-group">
            <label>Brand Name</label>
            <input value={brandName} onChange={(e) => setBrandName(e.target.value)} required />
          </div>

          <div className="field-group">
            <label>Brand Voice & Persona</label>
            <input value={brandVoice} onChange={(e) => setBrandVoice(e.target.value)} required />
          </div>

          <div className="field-group">
            <label>Policies & Knowledge Base (Shipping, Returns, COD)</label>
            <textarea
              rows="3"
              value={knowledgeBase}
              onChange={(e) => setKnowledgeBase(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="panel form-stack">
          <div className="panel-header" style={{ marginBottom: '4px' }}>
            <h2>Product Catalog ({products.length} items)</h2>
          </div>

          <div className="product-list" style={{ maxHeight: '320px' }}>
            {products.map((p, idx) => (
              <div key={idx} className="product-row">
                <div>
                  <strong>{p.name}</strong> • {p.price}
                  <div className="product-meta">
                    {p.link} {p.promoCode && `• Code: ${p.promoCode}`}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-danger-ghost btn-sm"
                  onClick={() => handleRemoveProduct(idx)}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          <div className="product-add-box">
            <input placeholder="Product Name" value={prodName} onChange={(e) => setProdName(e.target.value)} />
            <input placeholder="Price (Rs. 599)" value={prodPrice} onChange={(e) => setProdPrice(e.target.value)} />
            <input placeholder="Checkout Link" value={prodLink} onChange={(e) => setProdLink(e.target.value)} />
            <input placeholder="Promo Code" value={prodCode} onChange={(e) => setProdCode(e.target.value)} />
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ gridColumn: 'span 2' }}
              onClick={handleAddProduct}
            >
              + Add Product to Catalog
            </button>
          </div>

          <button type="submit" className="btn btn-primary" disabled={savingBrand} style={{ marginTop: '8px' }}>
            {savingBrand ? 'Encrypting & Saving...' : 'Save All Brand & API Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
