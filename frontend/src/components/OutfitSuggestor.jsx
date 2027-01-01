import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import faceUn from '../assets/face-un.png';
import faceDeux from '../assets/face-deux.png';
import faceTrois from '../assets/face-trois.png';
import hangerIllustration from '../assets/hanger.png';
import './OutfitSuggestor.css';

const FACES = [faceUn, faceDeux, faceTrois];

const pickRandomFace = (current) => {
  if (FACES.length < 2) return 0;
  let next = current;
  while (next === current) {
    next = Math.floor(Math.random() * FACES.length);
  }
  return next;
};

const API_BASE = import.meta.env.VITE_API_URL || 'https://blum-backend.onrender.com';

const SLOT_ORDER = ['hat', 'top', 'outerwear', 'dress', 'bottom', 'belt', 'shoes', 'accessory'];

const SLOT_LABELS = {
  hat: 'Hat',
  top: 'Top',
  outerwear: 'Outerwear',
  dress: 'Dress',
  bottom: 'Bottom',
  belt: 'Belt',
  shoes: 'Shoes',
  accessory: 'Accessory',
};

const OPTIONAL_SLOTS = new Set(['hat', 'outerwear', 'dress', 'belt', 'accessory']);

const EMPTY_OUTFIT = Object.fromEntries(SLOT_ORDER.map((slot) => [slot, null]));

const groupItemsBySlot = (items) => {
  const grouped = Object.fromEntries(SLOT_ORDER.map((slot) => [slot, []]));
  (items || []).forEach((item) => {
    if (grouped[item.slot]) {
      grouped[item.slot].push(item);
    }
  });
  return grouped;
};

const pickRandom = (items, current) => {
  if (!items.length) return null;
  let pool = items;
  if (current && items.length > 1) {
    pool = items.filter((item) => item._id !== current._id);
  }
  return pool[Math.floor(Math.random() * pool.length)];
};

const buildRandomOutfit = (bySlot, previous = EMPTY_OUTFIT) => {
  const next = { ...previous };

  SLOT_ORDER.forEach((slot) => {
    const items = bySlot[slot] || [];
    if (!items.length) {
      next[slot] = null;
      return;
    }
    next[slot] = pickRandom(items, previous[slot]);
  });

  const dresses = bySlot.dress || [];
  const hasSeparates = (bySlot.top || []).length > 0 || (bySlot.bottom || []).length > 0;

  if (dresses.length > 0 && (!hasSeparates || Math.random() < 0.35)) {
    next.dress = pickRandom(dresses, previous.dress);
  } else if (dresses.length > 0) {
    next.dress = null;
  }

  return next;
};

const OutfitSuggestor = () => {
  const [items, setItems] = useState([]);
  const [outfit, setOutfit] = useState(EMPTY_OUTFIT);
  const [faceIndex, setFaceIndex] = useState(() => Math.floor(Math.random() * FACES.length));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadItems = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await axios.get(`${API_BASE}/outfit-items`);
      setItems(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Error loading wardrobe:', err);
      setError('Failed to load the wardrobe');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const bySlot = useMemo(() => groupItemsBySlot(items), [items]);

  useEffect(() => {
    if (items.length > 0) {
      setOutfit(buildRandomOutfit(groupItemsBySlot(items), EMPTY_OUTFIT));
    } else {
      setOutfit(EMPTY_OUTFIT);
    }
  }, [items]);

  const activeDress = outfit.dress;

  const handleSuggestMix = () => {
    if (items.length === 0) return;
    setOutfit((prev) => buildRandomOutfit(bySlot, prev));
    setFaceIndex((prev) => pickRandomFace(prev));
  };

  const handleCycleFace = () => {
    setFaceIndex((prev) => (prev + 1) % FACES.length);
  };

  const cycleSlot = (slot, direction) => {
    const slotItems = bySlot[slot] || [];
    if (slotItems.length === 0) return;
    if (activeDress && (slot === 'top' || slot === 'bottom')) return;

    setOutfit((prev) => {
      const options = OPTIONAL_SLOTS.has(slot) ? [null, ...slotItems] : [...slotItems];
      const currentId = prev[slot]?._id ?? null;
      const currentIndex = options.findIndex((option) => (option?._id ?? null) === currentId);
      const safeIndex = currentIndex === -1 ? 0 : currentIndex;
      const nextIndex = (safeIndex + direction + options.length) % options.length;
      const next = { ...prev, [slot]: options[nextIndex] };

      if ((slot === 'top' || slot === 'bottom') && next[slot]) {
        next.dress = null;
      }

      return next;
    });
  };

  const renderLayer = (slot) => {
    const item = outfit[slot];
    if (!item) return null;
    if (activeDress && (slot === 'top' || slot === 'bottom')) return null;

    return (
      <div
        key={item._id}
        className={`outfit-layer outfit-layer--${slot}`}
        style={{
          '--item-scale': item.scale ?? 1,
          '--item-ox': `${item.offsetX ?? 0}%`,
          '--item-oy': `${item.offsetY ?? 0}%`,
        }}
      >
        <img src={item.imageUrl} alt={`${SLOT_LABELS[slot]} garment`} draggable="false" />
      </div>
    );
  };

  const renderControlRow = (slot) => {
    const slotItems = bySlot[slot] || [];
    if (slotItems.length === 0) return null;

    const current = outfit[slot];
    const hiddenByDress = Boolean(activeDress) && (slot === 'top' || slot === 'bottom');
    const currentIndex = current
      ? slotItems.findIndex((item) => item._id === current._id) + 1
      : 0;

    return (
      <div
        key={slot}
        className={`outfit-control-row${hiddenByDress ? ' is-disabled' : ''}`}
      >
        <span className="outfit-control-label">{SLOT_LABELS[slot]}</span>
        <div className="outfit-control-switcher">
          <button
            type="button"
            className="outfit-arrow-btn"
            onClick={() => cycleSlot(slot, -1)}
            disabled={hiddenByDress}
            aria-label={`Previous ${SLOT_LABELS[slot].toLowerCase()}`}
          >
            ←
          </button>
          <span className="outfit-control-value" aria-live="polite">
            {hiddenByDress
              ? 'Hidden by dress'
              : current
                ? `${currentIndex} / ${slotItems.length}`
                : 'None'}
          </span>
          <button
            type="button"
            className="outfit-arrow-btn"
            onClick={() => cycleSlot(slot, 1)}
            disabled={hiddenByDress}
            aria-label={`Next ${SLOT_LABELS[slot].toLowerCase()}`}
          >
            →
          </button>
        </div>
      </div>
    );
  };

  const hasItems = items.length > 0;
  const hasVisibleOutfit = SLOT_ORDER.some((slot) => {
    if (activeDress && (slot === 'top' || slot === 'bottom')) return false;
    return Boolean(outfit[slot]);
  });

  return (
    <section className="outfit-suggestor" aria-labelledby="outfit-suggestor-title">
      <div className="outfit-suggestor-head">
        <div>
          <span className="outfit-suggestor-kicker">Mix &amp; match</span>
          <h3 id="outfit-suggestor-title">Outfit Suggestor</h3>
          <p>Stack pieces from the Blum wardrobe and let the shuffle build a full look.</p>
        </div>
        <button
          type="button"
          className="outfit-mix-btn"
          onClick={handleSuggestMix}
          disabled={loading || !hasItems}
        >
          Suggest Mix
        </button>
      </div>

      {loading ? (
        <div className="outfit-suggestor-loading">
          <div className="outfit-loading-stage" aria-hidden="true">
            <div className="outfit-skeleton outfit-skeleton-face" />
            <div className="outfit-skeleton outfit-skeleton-top" />
            <div className="outfit-skeleton outfit-skeleton-bottom" />
            <div className="outfit-skeleton outfit-skeleton-shoes" />
          </div>
          <p>Loading wardrobe...</p>
        </div>
      ) : error ? (
        <div className="outfit-suggestor-state">
          <p>{error}</p>
          <button type="button" className="outfit-retry-btn" onClick={loadItems}>
            Retry
          </button>
        </div>
      ) : !hasItems ? (
        <div className="outfit-suggestor-state">
          <p>The wardrobe is empty right now. Check back soon for new pieces to mix.</p>
        </div>
      ) : (
        <div className="outfit-suggestor-body">
          <div className="outfit-stage-wrap">
            <div className="outfit-stage" aria-label="Suggested outfit preview" role="group">
              <div className="outfit-layer outfit-layer--hanger" aria-hidden="true">
                <img src={hangerIllustration} alt="" draggable="false" />
              </div>
              <button
                type="button"
                className="outfit-face-btn"
                onClick={handleCycleFace}
                aria-label="Change face doodle"
                title="Tap to change the face"
              >
                <img src={FACES[faceIndex]} alt="Hand-drawn face doodle" draggable="false" />
              </button>
              {SLOT_ORDER.map(renderLayer)}
              {!hasVisibleOutfit && (
                <p className="outfit-stage-empty">Add garments to the wardrobe to see a full look.</p>
              )}
            </div>
          </div>

          <div className="outfit-controls">
            <div className="outfit-controls-title">
              <h4>Style your stack</h4>
              <span>Use the arrows to swap individual pieces.</span>
            </div>
            <div className="outfit-control-list">
              {SLOT_ORDER.map(renderControlRow)}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default OutfitSuggestor;
