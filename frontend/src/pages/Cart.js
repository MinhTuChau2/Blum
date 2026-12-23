import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import './Cart.css';

const formatPrice = (value) => `$${Number(value || 0).toFixed(2)}`;
const getItemId = (item) => item?._id || item?.id;
const getItemImage = (item) =>
  item?.imageUrl || (Array.isArray(item?.images) ? item.images[0] : '') || '';

const Cart = () => {
  const {
    cart,
    itemCount,
    subtotal,
    increment,
    decrement,
    removeItem,
  } = useCart();
  const [isOpen, setIsOpen] = useState(false);
  const drawerRef = useRef(null);
  const closeButtonRef = useRef(null);
  const navigate = useNavigate();

  const openCart = () => setIsOpen(true);
  const closeCart = useCallback(() => setIsOpen(false), []);

  // Lock page scroll, focus the drawer, handle Escape / Tab, and restore focus on close
  useEffect(() => {
    if (!isOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement;

    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeCart();
        return;
      }

      if (event.key !== 'Tab' || !drawerRef.current) return;

      const focusable = drawerRef.current.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );

      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus();
      }
    };
  }, [isOpen, closeCart]);

  const handleCheckout = () => {
    closeCart();
    navigate('/checkout');
  };

  const handleBrowse = () => {
    closeCart();
    navigate('/');
  };

  return (
    <>
      <button
        type="button"
        className="cart-fab"
        onClick={openCart}
        aria-label={`Open cart (${itemCount} ${itemCount === 1 ? 'item' : 'items'})`}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <svg
          viewBox="0 0 24 24"
          width="26"
          height="26"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
          <path d="M3 6h18" />
          <path d="M16 10a4 4 0 0 1-8 0" />
        </svg>
        {itemCount > 0 && (
          <span className="cart-badge" key={itemCount}>
            {itemCount > 99 ? '99+' : itemCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          className="cart-overlay"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeCart();
          }}
        >
          <aside
            ref={drawerRef}
            className="cart-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-drawer-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="cart-drawer-header">
              <h2 id="cart-drawer-title">
                Your Cart <span className="cart-drawer-count">({itemCount})</span>
              </h2>
              <button
                type="button"
                ref={closeButtonRef}
                className="cart-close-btn"
                onClick={closeCart}
                aria-label="Close cart"
              >
                ×
              </button>
            </div>

            {cart.length === 0 ? (
              <div className="cart-empty">
                <p>Your cart is empty.</p>
                <button type="button" className="cart-browse-btn" onClick={handleBrowse}>
                  Browse products
                </button>
              </div>
            ) : (
              <>
                <ul className="cart-items">
                  {cart.map((item) => {
                    const id = getItemId(item);
                    const image = getItemImage(item);
                    const lineTotal = Number(item.price) * item.quantity;

                    return (
                      <li key={id} className="cart-item">
                        {image ? (
                          <img
                            src={image}
                            alt={item.name || 'Product'}
                            className="cart-item-image"
                          />
                        ) : (
                          <div className="cart-item-image cart-item-placeholder" aria-hidden="true">
                            {(item.name || '?').charAt(0).toUpperCase()}
                          </div>
                        )}

                        <div className="cart-item-details">
                          <div className="cart-item-top">
                            <p className="cart-item-name">{item.name}</p>
                            <button
                              type="button"
                              className="cart-remove-btn"
                              onClick={() => removeItem(id)}
                              aria-label={`Remove ${item.name} from cart`}
                            >
                              Remove
                            </button>
                          </div>

                          <p className="cart-item-unit">{formatPrice(item.price)} each</p>

                          <div className="cart-item-bottom">
                            <div
                              className="cart-qty"
                              role="group"
                              aria-label={`Quantity for ${item.name}`}
                            >
                              <button
                                type="button"
                                className="cart-qty-btn"
                                onClick={() => decrement(id)}
                                disabled={item.quantity <= 1}
                                aria-label={`Decrease quantity of ${item.name}`}
                              >
                                −
                              </button>
                              <span className="cart-qty-value">{item.quantity}</span>
                              <button
                                type="button"
                                className="cart-qty-btn"
                                onClick={() => increment(id)}
                                aria-label={`Increase quantity of ${item.name}`}
                              >
                                +
                              </button>
                            </div>

                            <span className="cart-item-total">{formatPrice(lineTotal)}</span>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <div className="cart-drawer-footer">
                  <div className="cart-subtotal">
                    <span>Subtotal</span>
                    <strong>{formatPrice(subtotal)}</strong>
                  </div>
                  <p className="cart-note">
                    Payment and shipping will be arranged after you place your order.
                  </p>
                  <button
                    type="button"
                    className="cart-checkout-btn"
                    onClick={handleCheckout}
                  >
                    Proceed to Checkout
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </>
  );
};

export default Cart;
