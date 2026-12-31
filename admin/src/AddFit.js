import React, { useState, useEffect } from 'react';
import api from './api';
import { useToast } from './components/Toast';
import { downscaleImage } from './downscaleImage';

const SEGMENT_TIMEOUT = 130000;

const todayInputValue = () => new Date().toISOString().slice(0, 10);

const formatDate = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
};

const AddFit = () => {
  const [fits, setFits] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(todayInputValue());
  const [images, setImages] = useState([]);
  const [uploadedFiles, setUploadedFiles] = useState({});
  const [segmentIntoWardrobe, setSegmentIntoWardrobe] = useState(false);
  const [segmentStatus, setSegmentStatus] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const { showToast } = useToast();

  useEffect(() => {
    fetchFits();
  }, []);

  const fetchFits = async () => {
    try {
      const res = await api.get('/fits');
      setFits(res.data);
    } catch (err) {
      console.error('Error fetching fits:', err);
      showToast('Failed to load fits', 'error');
    }
  };

  const handleMultipleImageUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    const formData = new FormData();
    files.forEach((file) => formData.append('images', file));

    setIsUploading(true);
    try {
      const res = await api.post('/upload-multiple', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const newUrls = res.data.imageUrls || [];
      setImages((prev) => [...prev, ...newUrls]);
      setUploadedFiles((prev) => {
        const next = { ...prev };
        newUrls.forEach((url, idx) => {
          if (files[idx]) next[url] = files[idx];
        });
        return next;
      });
      setMessage('✅ Image(s) uploaded successfully');
      showToast(`${newUrls.length} image(s) uploaded`);
    } catch (err) {
      console.error('Image upload failed:', err);
      setMessage('❌ Failed to upload image(s)');
      showToast('Failed to upload images', 'error');
    } finally {
      setIsUploading(false);
      e.target.value = '';
      setTimeout(() => setMessage(''), 3000);
    }
  };

  const removeImage = (indexToRemove) => {
    setImages((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleEdit = (fit) => {
    setEditingId(fit._id);
    setTitle(fit.title || '');
    setDescription(fit.description || '');
    setDate(fit.date ? new Date(fit.date).toISOString().slice(0, 10) : todayInputValue());
    setImages(fit.images || []);
    setUploadedFiles({});
    setSegmentIntoWardrobe(false);
    setSegmentStatus('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setDate(todayInputValue());
    setImages([]);
    setUploadedFiles({});
    setSegmentIntoWardrobe(false);
    setSegmentStatus('');
  };

  const segmentFitImages = async (fitId) => {
    const files = images.map((url) => uploadedFiles[url]).filter(Boolean);
    let added = 0;
    let failed = 0;

    for (let i = 0; i < files.length; i += 1) {
      setSegmentStatus(`Extracting garments from photo ${i + 1} of ${files.length}...`);
      try {
        const prepared = await downscaleImage(files[i], 1024);
        const formData = new FormData();
        formData.append('image', prepared);
        if (fitId) formData.append('sourceFitId', fitId);

        const res = await api.post('/outfit-items/segment-and-save', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
          timeout: SEGMENT_TIMEOUT,
        });
        added += (res.data?.items || []).length;
      } catch (err) {
        failed += 1;
        console.error('Fit segmentation error:', err);
      }
    }

    return { added, failed, attempted: files.length };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isUploading || saving) {
      setMessage('⏳ Please wait until images finish uploading...');
      return;
    }

    if (images.length === 0) {
      setMessage('❌ Please upload at least one fit image');
      showToast('At least one image is required', 'error');
      return;
    }

    const fitData = { title, description, date, images };

    try {
      setSaving(true);
      let savedFitId = editingId;
      if (editingId) {
        const res = await api.put(`/fits/${editingId}`, fitData);
        savedFitId = res.data?._id || editingId;
        setMessage('✅ Fit updated successfully!');
        showToast('Fit updated');
      } else {
        const res = await api.post('/fits', fitData);
        savedFitId = res.data?._id || null;
        setMessage('✅ Fit added!');
        showToast('Fit added');
      }

      if (segmentIntoWardrobe) {
        const { added, failed, attempted } = await segmentFitImages(savedFitId);
        if (attempted === 0) {
          showToast('No new photos to segment for the wardrobe', 'error');
        } else if (added > 0) {
          const summary = `Fit saved and ${added} wardrobe item${added === 1 ? '' : 's'} added`;
          setMessage(`✅ ${summary}`);
          showToast(summary, failed ? 'error' : 'success', 5000);
        } else if (failed > 0) {
          setMessage('⚠️ Fit saved, but garment extraction failed');
          showToast('Fit saved, but garment extraction failed', 'error', 5000);
        } else {
          setMessage('⚠️ Fit saved, but no garments were detected');
          showToast('Fit saved, but no garments were detected', 'error', 5000);
        }
      }

      cancelEdit();
      fetchFits();
    } catch (err) {
      console.error('Error saving fit:', err);
      setMessage(editingId ? '❌ Could not update fit' : '❌ Could not add fit');
      showToast('Failed to save fit', 'error');
    }

    setTimeout(() => setMessage(''), 4000);
    setSegmentStatus('');
    setSaving(false);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this fit?')) return;

    try {
      await api.delete(`/fits/${id}`);
      setMessage('🗑️ Fit deleted');
      showToast('Fit deleted');
      fetchFits();
    } catch (err) {
      console.error('Error deleting fit:', err);
      setMessage('❌ Could not delete fit');
      showToast('Failed to delete fit', 'error');
    }

    setTimeout(() => setMessage(''), 3000);
  };

  return (
    <div style={{ maxWidth: '600px', margin: 'auto', padding: '1rem' }}>
      <h2>{editingId ? 'Edit Daily Fit' : 'Add Daily Fit'}</h2>
      {message && (
        <p style={{ color: message.startsWith('✅') ? 'green' : message.startsWith('🗑️') ? 'orange' : 'red' }}>
          {message}
        </p>
      )}

      <form onSubmit={handleSubmit} style={{ marginBottom: '2rem' }}>
        <label style={styles.label}>Date</label>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          style={styles.input}
        />

        <label style={styles.label}>Title (optional)</label>
        <input
          type="text"
          placeholder="e.g. Sunday Brunch"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          style={styles.input}
        />

        <label style={styles.label}>Fit Images (Upload Multiple):</label>
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={handleMultipleImageUpload}
          style={styles.input}
          disabled={isUploading}
        />
        {isUploading && <p style={{ fontSize: '0.9rem', color: 'orange' }}>⏳ Uploading image(s)...</p>}

        {images.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '1rem' }}>
            {images.map((imgUrl, idx) => (
              <div key={idx} style={{ position: 'relative', width: '70px', height: '70px' }}>
                <img
                  src={imgUrl}
                  alt={`Preview ${idx + 1}`}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    borderRadius: '4px',
                    border: idx === 0 ? '2px solid #007bff' : '1px solid #ccc',
                  }}
                />
                <button
                  type="button"
                  onClick={() => removeImage(idx)}
                  style={{
                    position: 'absolute',
                    top: '-5px',
                    right: '-5px',
                    background: 'red',
                    color: 'white',
                    border: 'none',
                    borderRadius: '50%',
                    width: '18px',
                    height: '18px',
                    fontSize: '10px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  title="Remove image"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}

        <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', marginBottom: '1rem', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={segmentIntoWardrobe}
            onChange={(e) => setSegmentIntoWardrobe(e.target.checked)}
            disabled={isUploading || saving}
            style={{ marginTop: '3px' }}
          />
          <span>
            <strong>Also extract garments into Wardrobe (AI)</strong>
            <br />
            <small style={{ color: '#555' }}>
              Segments the photos uploaded in this session and adds each detected garment to the outfit wardrobe.
              Takes up to a minute per photo.
            </small>
          </span>
        </label>

        {segmentStatus && (
          <p style={{ fontSize: '0.9rem', color: 'orange', marginBottom: '1rem' }}>⏳ {segmentStatus}</p>
        )}

        <label style={styles.label}>Outfit Description (optional)</label>
        <textarea
          placeholder="Describe what you're wearing..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          style={styles.textarea}
        />

        <div style={{ display: 'flex', gap: '10px' }}>
          <button type="submit" style={styles.button} disabled={isUploading || saving}>
            {isUploading ? 'Uploading...' : saving ? 'Saving...' : editingId ? 'Update Fit' : 'Add Fit'}
          </button>
          {editingId && (
            <button type="button" onClick={cancelEdit} style={styles.cancelButton}>
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      <h3>Daily Fits</h3>
      {fits.length === 0 ? (
        <p>No fits available.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {fits.map((fit) => (
            <li key={fit._id} style={styles.fit}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <h4 style={{ margin: 0 }}>{fit.title || formatDate(fit.date) || 'Untitled Fit'}</h4>
                <span style={{ fontWeight: 'bold', background: '#eee', padding: '2px 8px', borderRadius: '4px', fontSize: '0.85rem' }}>
                  {formatDate(fit.date)}
                </span>
              </div>

              {fit.images && fit.images.length > 0 && (
                <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', margin: '0.75rem 0' }}>
                  {fit.images.map((img, idx) => (
                    <img
                      key={idx}
                      src={img}
                      alt={`${fit.title || 'Fit'} ${idx + 1}`}
                      style={{
                        width: '120px',
                        height: '150px',
                        objectFit: 'cover',
                        borderRadius: '4px',
                        border: '1px solid #eee',
                      }}
                    />
                  ))}
                </div>
              )}

              {fit.description && <p style={{ margin: '0.5rem 0' }}>{fit.description}</p>}

              <div style={{ display: 'flex', gap: '10px', marginTop: '1rem' }}>
                <button onClick={() => handleEdit(fit)} style={styles.editButton}>
                  Edit
                </button>
                <button onClick={() => handleDelete(fit._id)} style={styles.deleteButton}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const styles = {
  label: {
    fontWeight: 'bold',
    fontSize: '0.9rem',
    marginBottom: '4px',
    display: 'block',
  },
  input: {
    display: 'block',
    width: '100%',
    padding: '0.5rem',
    marginBottom: '1rem',
    borderRadius: '4px',
    border: '1px solid #ccc',
    boxSizing: 'border-box',
  },
  textarea: {
    display: 'block',
    width: '100%',
    padding: '0.5rem',
    height: '120px',
    marginBottom: '1rem',
    borderRadius: '4px',
    border: '1px solid #ccc',
    boxSizing: 'border-box',
  },
  button: {
    padding: '0.5rem 1rem',
    backgroundColor: 'black',
    color: '#fff',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
  },
  editButton: {
    backgroundColor: '#007bff',
    color: '#fff',
    border: 'none',
    padding: '0.5rem 1rem',
    borderRadius: '4px',
    cursor: 'pointer',
  },
  deleteButton: {
    backgroundColor: '#dc3545',
    color: '#fff',
    border: 'none',
    padding: '0.5rem 1rem',
    borderRadius: '4px',
    cursor: 'pointer',
  },
  cancelButton: {
    backgroundColor: '#6c757d',
    color: '#fff',
    border: 'none',
    padding: '0.5rem 1rem',
    borderRadius: '4px',
    cursor: 'pointer',
  },
  fit: {
    border: '1px solid #ddd',
    padding: '1rem',
    borderRadius: '6px',
    marginBottom: '1rem',
  },
};

export default AddFit;
