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
    <div className="fits-page">
      <header className="fits-header">
        <h2>Daily Fits</h2>
        <p>What I wore, one day at a time.</p>
      </header>

      <OutfitSuggestor />

      {loading ? (
        <div className="fits-loading">
          <img src={Orange} alt="Loading..." className="flower-spinner" />
          <p>Waking up Render server... please wait 🌼</p>
        </div>
      ) : error ? (
        <p className="fits-error">{error}</p>
      ) : fits.length === 0 ? (
        <p className="fits-empty">No fits posted yet. Check back soon!</p>
      ) : (
        <div className="fits-list">
          {fits.map((fit, index) => {
            const heading = fit.title || formatDate(fit.date) || 'Daily Fit';
            return (
              <article key={fit._id} className="fit-card">
                <div className="fit-card-head">
                  <span className="fit-number">#{fits.length - index}</span>
                  <div>
                    <h3 className="fit-title">{heading}</h3>
                    {fit.title && fit.date && <p className="fit-date">{formatDate(fit.date)}</p>}
                  </div>
                </div>

                <FitCarousel images={fit.images} title={heading} />

                {fit.description && (
                  <div className="fit-description">
                    {fit.description.split('\n').filter(Boolean).map((para, i) => (
                      <p key={i}>{para}</p>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Fits;
