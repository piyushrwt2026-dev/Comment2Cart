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
  const [showToken, setShowToken] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);

  const [prodName, setProdName] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodLink, setProdLink] = useState('');
  const [prodCode, setProdCode] = useState('');

  const tonePresets = [
    'Friendly, helpful, Hinglish-friendly brand advisor',
    'Professional, concise, and polite customer support',
    'Gen-Z playful, energetic, emoji-friendly tone',
    'Luxury minimal, refined, and warm concierge'
  ];

  const handleAddProduct = () => {
    if (!prodName || !prodPrice || !prodLink) {
      return showToast('Please enter product name, price, and link');
    }
    setProducts([
      ...products,
      { name: prodName, price: prodPrice, link: prodLink, promoCode: prodCode }
    ]);
    setProdName('');
    setProdPrice('');
    setProdLink('');
    setProdCode('');
    setShowAddForm(false);
    showToast('Product added — click Save & Sync Brain to persist');
  };

  const handleRemoveProduct = (index) => {
    setProducts(products.filter((_, i) => i !== index));
  };

  const handleDiscard = async () => {
    await fetchBrand();
    showToast('Reverted to last saved settings');
  };

  const handleSaveBrand = async (e) => {
    if (e) e.preventDefault();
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
      showToast('Brand Brain & Meta API Synced');
    } catch {
      showToast('Failed to save settings');
    }
    setSavingBrand(false);
  };

  return (
    <form onSubmit={handleSaveBrand}>
      {/* Page Header with Top-Right Discard & Save & Sync Brain */}
      <div className="page-header">
        <div>
          <h1>Brand Brain & Meta API</h1>
          <p>Configure social channels, AI persona, brand knowledge base & product catalog</p>
        </div>

        <div className="header-actions">
          <button type="button" className="btn btn-secondary" onClick={handleDiscard}>
            Discard
          </button>
          <button type="submit" className="btn btn-emerald" disabled={savingBrand}>
            {savingBrand ? 'Syncing...' : '☁ Save & Sync Brain'}
          </button>
        </div>
      </div>

      <div className="two-col-grid">
        {/* LEFT COLUMN: Connected Social Channels + Product Catalog Below It */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Card 1: Connected Social Channels */}
          <div className="panel form-stack">
            <div className="panel-header" style={{ marginBottom: '4px' }}>
              <div>
                <h2>Connected Social Channels</h2>
                <p>Connect Meta Graph API & Instagram business profile</p>
              </div>
            </div>

            <div className="ig-connect-box">
              <div className="ig-connect-top">
                <div className="ig-brand-badge">
                  <div className="ig-logo-square">IG</div>
                  <div>
                    <strong style={{ fontSize: '0.9rem', display: 'block' }}>
                      Instagram Graph API
                    </strong>
                    <span style={{ fontSize: '0.76rem', color: '#4B5563' }}>
                      {brandName ? `@${brandName.toLowerCase().replace(/\s+/g, '.')}` : '@brand.account'}
                    </span>
                  </div>
                </div>
                <span className={`status-chip ${hasAccessToken ? 'success' : 'filtered'}`}>
                  {hasAccessToken ? '● Connected' : '● Token Needed'}
                </span>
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
                <label>Meta Access Token</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type={showToken ? 'text' : 'password'}
                    placeholder="Paste EAA... token to update"
                    value={metaAccessToken}
                    onChange={(e) => setMetaAccessToken(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowToken(!showToken)}
                  >
                    {showToken ? 'Hide' : 'Show'}
                  </button>
                </div>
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
          </div>

          {/* Card 2: Product Catalog & Intent Triggers (Placed Directly Below Instagram API) */}
          <div className="panel form-stack">
            <div className="panel-header" style={{ marginBottom: '4px' }}>
              <div>
                <h2>Product Catalog & Intent Triggers</h2>
                <p>Products matched automatically when users ask for prices or links</p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowAddForm(!showAddForm)}
              >
                {showAddForm ? 'Close' : '+ Add Product'}
              </button>
            </div>

            {showAddForm && (
              <div className="product-add-grid">
                <input
                  placeholder="Product Name"
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                />
                <input
                  placeholder="Price (e.g., Rs. 599)"
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                />
                <input
                  placeholder="Checkout Link"
                  value={prodLink}
                  onChange={(e) => setProdLink(e.target.value)}
                />
                <input
                  placeholder="Promo Code (Optional)"
                  value={prodCode}
                  onChange={(e) => setProdCode(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ gridColumn: 'span 2' }}
                  onClick={handleAddProduct}
                >
                  Add to Catalog List
                </button>
              </div>
            )}

            {products.length === 0 ? (
              <p style={{ color: '#6B7280', fontSize: '0.84rem', textAlign: 'center', padding: '18px 0' }}>
                No products added yet. Click <strong>+ Add Product</strong> above.
              </p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Price</th>
                      <th>Promo</th>
                      <th>Link</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p, idx) => (
                      <tr key={idx}>
                        <td style={{ fontWeight: 600 }}>{p.name}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{p.price}</td>
                        <td>
                          {p.promoCode ? (
                            <span className="tag-pill REPLY">{p.promoCode}</span>
                          ) : (
                            <span style={{ color: '#9CA3AF' }}>—</span>
                          )}
                        </td>
                        <td
                          style={{
                            maxWidth: '150px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            color: '#4B5563',
                            fontSize: '0.78rem'
                          }}
                        >
                          {p.link}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className="btn btn-danger-ghost btn-sm"
                            onClick={() => handleRemoveProduct(idx)}
                            title="Remove product"
                          >
                            🗑
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Brand Identity & AI Persona + Knowledge Base */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="panel form-stack">
            <div className="panel-header" style={{ marginBottom: '4px' }}>
              <div>
                <h2>Brand Identity & AI Persona</h2>
                <p>Define brand voice and instruction prompt</p>
              </div>
            </div>

            <div className="field-group">
              <label>Brand Name</label>
              <input
                placeholder="e.g., GlowSkin India"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label>Quick Tone Presets</label>
              <div className="preset-chips">
                {['Friendly Hinglish', 'Professional', 'Gen-Z Playful', 'Luxury Minimal'].map(
                  (label, idx) => (
                    <button
                      key={label}
                      type="button"
                      className={`preset-chip ${brandVoice === tonePresets[idx] ? 'active' : ''}`}
                      onClick={() => setBrandVoice(tonePresets[idx])}
                    >
                      {label}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="field-group">
              <label>System Persona Prompt (Brand Voice)</label>
              <textarea
                rows="4"
                placeholder="Describe how the AI should reply to customers..."
                value={brandVoice}
                onChange={(e) => setBrandVoice(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="panel form-stack">
            <div className="panel-header" style={{ marginBottom: '4px' }}>
              <div>
                <h2>Knowledge Base & Store Policies</h2>
                <p>Base facts used by AI to answer shipping, COD, and return questions</p>
              </div>
            </div>

            <div className="field-group">
              <label>Policies, Shipping & FAQ Context</label>
              <textarea
                rows="6"
                placeholder="e.g., Free delivery above Rs. 499, 2-4 days pan-India. COD available across India. 7-day hassle-free returns..."
                value={knowledgeBase}
                onChange={(e) => setKnowledgeBase(e.target.value)}
                required
              />
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
