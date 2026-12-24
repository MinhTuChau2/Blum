// src/pages/Success.js
import React, { useState, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import soulfulSong from '../assets/1.wav';
import './Success.css'; // Import the CSS

const formatPrice = (value) => `$${Number(value || 0).toFixed(2)}`;

const Success = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef(null);
  const location = useLocation();
  const order = location.state?.order || null;

  const togglePlay = () => {
    if (!audioRef.current) return;

    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  const shortOrderId = order?._id ? order._id.slice(-6).toUpperCase() : null;
  const address = order?.shippingAddress;
  const addressLine = address
    ? [
        address.street,
        address.city,
        `${address.state || ''} ${address.zipCode || ''}`.trim(),
        address.country,
      ]
        .filter(Boolean)
        .join(', ')
    : '';

  return (
    <div className={`success-container ${isPlaying ? 'playing-bg' : ''}`}>
      <h1>Order Successful!</h1>
      <p>Your order just hit the high note and is rocking its way to us! Thanks for jamming with our shop!</p>

      {order ? (
        <div className="success-summary">
          {shortOrderId && (
            <p className="success-order-id">
              <strong>Order #:</strong> {shortOrderId}
            </p>
          )}

          {Array.isArray(order.items) && order.items.length > 0 && (
            <ul className="success-items">
              {order.items.map((item, index) => (
                <li key={item._id || index}>
                  <span>
                    {item.name} × {item.quantity}
                  </span>
                  <span>{formatPrice(Number(item.price) * item.quantity)}</span>
                </li>
              ))}
            </ul>
          )}

          <p className="success-total">
            <strong>Total:</strong> {formatPrice(order.total)}
          </p>

          {addressLine && (
            <p className="success-shipping">
              <strong>Shipping to:</strong> {addressLine}
            </p>
          )}

          <p className="success-note">
            {order.customerEmail
              ? `We'll email you at ${order.customerEmail} to arrange payment and shipping.`
              : "We'll email you shortly to arrange payment and shipping."}
          </p>
        </div>
      ) : (
        <p className="success-note">
          We&apos;ve received your order. We&apos;ll be in touch shortly to arrange payment and shipping.
        </p>
      )}

      <Link to="/" style={{ textDecoration: 'none', color: '#4CAF50', fontWeight: 'bold' }}>
        Back to Home
      </Link>

      <audio ref={audioRef} src={soulfulSong} />

      <button
        onClick={togglePlay}
        style={{
          marginTop: '20px',
          padding: '10px 20px',
          fontSize: '20px',
          backgroundColor: '#6A4C93',
          color: 'white',
          border: '2px solid black',
          borderRadius: '10px',
          cursor: 'pointer',
          zIndex: 1000,
          boxShadow: '0 4px 8px rgba(0,0,0,0.3)',
        }}
      >
        {isPlaying ? 'Pause 🔇' : 'Play 🔊'}
      </button>
    </div>
  );
};

export default Success;
