import React, { useState, useEffect } from 'react';
import api from './api';
import { useToast } from './components/Toast';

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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setDate(todayInputValue());
    setImages([]);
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
      if (editingId) {
        await api.put(`/fits/${editingId}`, fitData);
        setMessage('✅ Fit updated successfully!');
        showToast('Fit updated');
      } else {
        await api.post('/fits', fitData);
        setMessage('✅ Fit added!');
        showToast('Fit added');
      }
      cancelEdit();
      fetchFits();
    } catch (err) {
      console.error('Error saving fit:', err);
      setMessage(editingId ? '❌ Could not update fit' : '❌ Could not add fit');
      showToast('Failed to save fit', 'error');
    }

    setTimeout(() => setMessage(''), 3000);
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
