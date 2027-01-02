import { useState, useEffect, useCallback } from 'react';
import api from './api';
import { useToast } from './components/Toast';
import { downscaleImage } from './downscaleImage';
import './AddWardrobe.css';

const SLOT_OPTIONS = [
  { value: 'hat', label: 'Hat / Headwear' },
  { value: 'top', label: 'Top' },
  { value: 'outerwear', label: 'Outerwear' },
  { value: 'bottom', label: 'Bottom' },
  { value: 'dress', label: 'Dress / One-piece' },
  { value: 'belt', label: 'Belt' },
  { value: 'shoes', label: 'Shoes' },
];

const SLOT_LABELS = Object.fromEntries(SLOT_OPTIONS.map((option) => [option.value, option.label]));

const CATEGORY_LABELS = {
  top: 'AI: Top',
  bottom: 'AI: Bottom',
  one_piece: 'AI: One-piece',
  shoes: 'AI: Shoes',
};

const API_TIMEOUT = 130000;

const WardrobeItemCard = ({ item, onUpdated, onDeleted }) => {
  const [slot, setSlot] = useState(item.slot);
  const [scale, setScale] = useState(item.scale ?? 1);
  const [offsetX, setOffsetX] = useState(item.offsetX ?? 0);
  const [offsetY, setOffsetY] = useState(item.offsetY ?? 0);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { showToast } = useToast();

  const dirty =
    slot !== item.slot ||
    Number(scale) !== (item.scale ?? 1) ||
    Number(offsetX) !== (item.offsetX ?? 0) ||
    Number(offsetY) !== (item.offsetY ?? 0);

  const handleSave = async () => {
    try {
      setSaving(true);
      const res = await api.patch(`/outfit-items/${item._id}`, {
        slot,
        scale: Number(scale),
        offsetX: Number(offsetX),
        offsetY: Number(offsetY),
      });
      onUpdated(res.data);
      showToast('Placement saved');
    } catch (err) {
      console.error('Save wardrobe item error:', err);
      showToast(err.response?.data?.error || 'Could not save placement', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this wardrobe item? This also removes its Cloudinary image.')) return;
    try {
      setDeleting(true);
      await api.delete(`/outfit-items/${item._id}`);
      onDeleted(item._id);
      showToast('Wardrobe item deleted');
    } catch (err) {
      console.error('Delete wardrobe item error:', err);
      showToast(err.response?.data?.error || 'Could not delete item', 'error');
      setDeleting(false);
    }
  };

  return (
    <article className="wardrobe-card">
      <div className="wardrobe-preview">
        <img src={item.imageUrl} alt={`${SLOT_LABELS[item.slot] || item.slot} cutout`} loading="lazy" />
      </div>

      <div className="wardrobe-card-body">
        <div className="wardrobe-card-head">
          <span className="wardrobe-category-badge">{CATEGORY_LABELS[item.category] || item.category}</span>
          <span className="wardrobe-date">
            {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : ''}
          </span>
        </div>

        <label className="wardrobe-field">
          <span>Stack slot</span>
          <select value={slot} onChange={(e) => setSlot(e.target.value)} disabled={saving || deleting}>
            {SLOT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <div className="wardrobe-adjust-grid">
          <label className="wardrobe-field">
            <span>Scale</span>
            <input
              type="number"
              min="0.4"
              max="2.5"
              step="0.05"
              value={scale}
              onChange={(e) => setScale(e.target.value)}
              disabled={saving || deleting}
            />
          </label>
          <label className="wardrobe-field">
            <span>X %</span>
            <input
              type="number"
              min="-50"
              max="50"
              step="1"
              value={offsetX}
              onChange={(e) => setOffsetX(e.target.value)}
              disabled={saving || deleting}
            />
          </label>
          <label className="wardrobe-field">
            <span>Y %</span>
            <input
              type="number"
              min="-50"
              max="50"
              step="1"
              value={offsetY}
              onChange={(e) => setOffsetY(e.target.value)}
              disabled={saving || deleting}
            />
          </label>
        </div>

        <div className="wardrobe-card-actions">
          <button
            type="button"
            className="wardrobe-save-btn"
            onClick={handleSave}
            disabled={!dirty || saving || deleting}
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
          <button
            type="button"
            className="wardrobe-delete-btn"
            onClick={handleDelete}
            disabled={saving || deleting}
          >
            {deleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </article>
  );
};

const AddWardrobe = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [loadError, setLoadError] = useState('');
  const { showToast } = useToast();

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError('');
      const res = await api.get('/outfit-items');
      const loaded = Array.isArray(res.data) ? res.data : [];
      setItems(loaded.filter((item) => SLOT_OPTIONS.some((option) => option.value === item.slot)));
    } catch (err) {
      console.error('Fetch wardrobe error:', err);
      setLoadError('Failed to load wardrobe items.');
      showToast('Failed to load wardrobe', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const handleFilesUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setUploading(true);
    let totalAdded = 0;
    let failed = 0;

    for (let i = 0; i < files.length; i += 1) {
      setUploadStatus(`Segmenting photo ${i + 1} of ${files.length}...`);
      try {
        const prepared = await downscaleImage(files[i], 1024);
        const formData = new FormData();
        formData.append('image', prepared);

        const res = await api.post('/outfit-items/segment-and-save', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
          timeout: API_TIMEOUT,
        });

        const created = res.data?.items || [];
        totalAdded += created.length;
        if (created.length) {
          setItems((prev) => [...prev, ...created]);
        }
      } catch (err) {
        failed += 1;
        console.error('Segment upload error:', err);
        const message =
          err.response?.data?.error ||
          (err.code === 'ECONNABORTED'
            ? 'The AI service took too long to respond. It may still be waking up; try again.'
            : `Could not segment ${files[i].name}`);
        showToast(message, 'error');
      }
    }

    setUploading(false);
    setUploadStatus('');
    if (totalAdded > 0) {
      showToast(`Added ${totalAdded} wardrobe item${totalAdded === 1 ? '' : 's'}`);
    } else if (failed > 0 && files.length === 1) {
      // Individual error toast already shown
    }
  };

  const handleUpdated = (updated) => {
    setItems((prev) => prev.map((item) => (item._id === updated._id ? updated : item)));
  };

  const handleDeleted = (id) => {
    setItems((prev) => prev.filter((item) => item._id !== id));
  };

  const groups = SLOT_OPTIONS.map((option) => ({
    ...option,
    items: items.filter((item) => item.slot === option.value),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="wardrobe-container">
      <header className="wardrobe-header">
        <h2>Wardrobe</h2>
        <p>
          Upload garment photos. Each photo is downscaled in your browser, segmented by AI into transparent
          cutouts, and added to the outfit suggestor. Set the stack slot and tweak placement for clean layering.
        </p>
      </header>

      <section className="wardrobe-upload-card">
        <label htmlFor="wardrobe-file-input" className="wardrobe-upload-title">
          Upload garment photo(s)
        </label>
        <input
          id="wardrobe-file-input"
          type="file"
          accept="image/*"
          multiple
          onChange={handleFilesUpload}
          disabled={uploading}
          className="wardrobe-file-input"
        />
        <p className="wardrobe-upload-hint">
          Tip: use a clear photo of one outfit on a simple background. High-resolution photos are compressed
          to 1024px wide before upload.
        </p>

        {uploading && (
          <div className="wardrobe-upload-status" role="status" aria-live="polite">
            <span className="wardrobe-spinner" aria-hidden="true" />
            <div>
              <strong>{uploadStatus || 'Segmenting...'}</strong>
              <small>
                The free AI Space may need up to 30 seconds to wake up. Please keep this tab open.
              </small>
            </div>
          </div>
        )}
      </section>

      <section className="wardrobe-list-section">
        <div className="wardrobe-list-head">
          <h3>Wardrobe items</h3>
          <span className="wardrobe-count">
            {items.length} item{items.length === 1 ? '' : 's'}
          </span>
        </div>

        {loading ? (
          <p className="wardrobe-state">Loading wardrobe...</p>
        ) : loadError ? (
          <div className="wardrobe-state">
            <p>{loadError}</p>
            <button type="button" className="wardrobe-retry-btn" onClick={fetchItems}>
              Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <p className="wardrobe-state">No wardrobe items yet. Upload a garment photo above to get started.</p>
        ) : (
          groups.map((group) => (
            <div key={group.value} className="wardrobe-group">
              <h4 className="wardrobe-group-title">
                {group.label} <span>{group.items.length}</span>
              </h4>
              <div className="wardrobe-grid">
                {group.items.map((item) => (
                  <WardrobeItemCard
                    key={item._id}
                    item={item}
                    onUpdated={handleUpdated}
                    onDeleted={handleDeleted}
                  />
                ))}
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
};

export default AddWardrobe;
