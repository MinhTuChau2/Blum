import React, { useEffect, useState } from 'react';
import axios from 'axios';
import './Fits.css';
import Orange from '../assets/ORNGE.png';
import OutfitSuggestor from '../components/OutfitSuggestor';
import { getImageUrl } from '../utils/imageUrl';

const API_BASE = import.meta.env.VITE_API_URL || 'https://blum-backend.onrender.com';

const formatDate = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
};

const FitCarousel = ({ images, title }) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [touchStartX, setTouchStartX] = useState(null);

  if (!images || images.length === 0) return null;

  const handleNext = (e) => {
    e.stopPropagation();
    setActiveIdx((prev) => (prev + 1) % images.length);
  };

  const handlePrev = (e) => {
    e.stopPropagation();
    setActiveIdx((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleTouchStart = (e) => {
    setTouchStartX(e.touches[0].clientX);
  };

  const handleTouchEnd = (e) => {
    if (touchStartX === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diff = touchStartX - touchEndX;

    if (diff > 30) {
      setActiveIdx((prev) => (prev + 1) % images.length);
    } else if (diff < -30) {
      setActiveIdx((prev) => (prev - 1 + images.length) % images.length);
    }
    setTouchStartX(null);
  };

  return (
    <div
      className="carousel-container"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      style={{ marginBottom: '1rem' }}
    >
      <div className="carousel-main-image-wrapper">
        <img
          src={getImageUrl(images[activeIdx], 900)}
          alt={`${title} - view ${activeIdx + 1}`}
          style={{
            width: '100%',
            height: 'auto',
            maxHeight: '560px',
            objectFit: 'contain',
            backgroundColor: '#fafafa',
            borderRadius: '8px',
            display: 'block',
          }}
        />

        {images.length > 1 && (
          <>
            <button
              type="button"
              className="carousel-arrow left-arrow"
              onClick={handlePrev}
              title="Previous image"
            >
              ‹
            </button>
            <button
              type="button"
              className="carousel-arrow right-arrow"
              onClick={handleNext}
              title="Next image"
            >
              ›
            </button>

            <div className="carousel-dots">
              {images.map((_, idx) => (
                <span
                  key={idx}
                  className={`carousel-dot ${idx === activeIdx ? 'active' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveIdx(idx);
                  }}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

const Fits = () => {
  const [fits, setFits] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchFits = async () => {
      try {
        setLoading(true);
        const res = await axios.get(`${API_BASE}/fits`);
        const processed = res.data.map((fit) => ({
          ...fit,
          images: (fit.images || []).map((img) =>
            img && !img.startsWith('http') ? `${API_BASE}/${img}` : img
          ),
        }));
        setFits(processed);
      } catch (err) {
        console.error('Error loading fits:', err);
        setError('Failed to load daily fits');
      } finally {
        setLoading(false);
      }
    };

    fetchFits();
  }, []);

  return (
    <div style={{ maxWidth: '800px', margin: 'auto', padding: '1rem' }}>
      <h2 style={{ textAlign: 'left', fontSize: '2rem', marginBottom: '0.25rem' }}>Daily Fits</h2>
      <p style={{ color: '#666', marginBottom: '2rem' }}>What I wore, one day at a time.</p>

      <OutfitSuggestor />

      {loading ? (
        <div style={{ textAlign: 'center', padding: '2rem' }}>
          <img src={Orange} alt="Loading..." className="flower-spinner" />
          <p>Waking up Render server... please wait 🌼</p>
        </div>
      ) : error ? (
        <p style={{ color: 'red' }}>{error}</p>
      ) : fits.length === 0 ? (
        <p style={styles.empty}>No fits posted yet. Check back soon!</p>
      ) : (
        fits.map((fit, index) => {
          const heading = fit.title || formatDate(fit.date) || 'Daily Fit';
          return (
            <article key={fit._id} style={styles.fit}>
              <div style={styles.header}>
                <span style={styles.number}>#{fits.length - index}</span>
                <div>
                  <h3 style={styles.title}>{heading}</h3>
                  {fit.title && fit.date && <p style={styles.date}>{formatDate(fit.date)}</p>}
                </div>
              </div>

              <FitCarousel images={fit.images} title={heading} />

              {fit.description && (
                <div style={styles.description}>
                  {fit.description.split('\n').filter(Boolean).map((para, i) => (
                    <p key={i} style={{ marginBottom: '0.75em' }}>{para}</p>
                  ))}
                </div>
              )}
            </article>
          );
        })
      )}
    </div>
  );
};

const styles = {
  fit: {
    border: '2px solid #333',
    borderRadius: '8px',
    backgroundColor: 'white',
    padding: '1.5rem',
    marginBottom: '2rem',
  },
  header: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '0.75rem',
    marginBottom: '1rem',
  },
  number: {
    backgroundColor: '#ff7b00',
    color: 'white',
    fontWeight: 'bold',
    fontSize: '0.85rem',
    padding: '2px 8px',
    borderRadius: '4px',
    flexShrink: 0,
    marginTop: '6px',
  },
  title: {
    fontSize: '1.5rem',
    margin: 0,
    color: '#333',
  },
  date: {
    fontSize: '0.9rem',
    color: '#666',
    margin: '0.25rem 0 0',
  },
  description: {
    fontSize: '1rem',
    lineHeight: '1.6',
    color: '#444',
  },
  empty: {
    color: '#666',
  },
};

export default Fits;
