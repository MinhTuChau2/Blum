import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import './Checkout.css';

const API_BASE = process.env.REACT_APP_API_URL || 'https://blum-backend.onrender.com';

const FIELD_IDS = {
  customerName: 'customer-name',
  email: 'customer-email',
  customerPhone: 'customer-phone',
  street: 'shipping-street',
  city: 'shipping-city',
  state: 'shipping-state',
  zipCode: 'shipping-zip',
  country: 'shipping-country',
};

const FieldError = ({ id, message }) =>
  message ? (
    <span id={id} className="field-error" role="alert">
      {message}
    </span>
  ) : null;

const Checkout = () => {
  const { cart, subtotal, clearCart } = useCart();
  const [customerName, setCustomerName] = useState('');
  const [email, setEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState({
    street: '',
    city: '',
    state: '',
    zipCode: '',
    country: '',
  });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const total = subtotal;

  const clearFieldError = (field) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleAddressChange = (field) => (e) => {
    setShippingAddress((prev) => ({
      ...prev,
      [field]: e.target.value,
    }));
    clearFieldError(field);
  };

  const validateForm = () => {
    const nextErrors = {};
    const trimmedName = customerName.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = customerPhone.trim();

    if (!trimmedName) nextErrors.customerName = 'Please enter your full name.';
    if (!trimmedEmail) {
      nextErrors.email = 'Please enter your email address.';
    } else if (!/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!trimmedPhone) nextErrors.customerPhone = 'Please enter your phone number.';

    if (!shippingAddress.street.trim()) nextErrors.street = 'Street address is required.';
    if (!shippingAddress.city.trim()) nextErrors.city = 'City is required.';
    if (!shippingAddress.state.trim()) nextErrors.state = 'Province / state is required.';
    if (!shippingAddress.zipCode.trim()) nextErrors.zipCode = 'Postal / ZIP code is required.';
    if (!shippingAddress.country.trim()) nextErrors.country = 'Country is required.';

    return nextErrors;
  };

  // Place order handler
  const handlePlaceOrder = async (e) => {
    e.preventDefault();

    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setSubmitError('');
      const firstInvalidField = Object.keys(FIELD_IDS).find(
        (field) => validationErrors[field]
      );
      if (firstInvalidField) {
        document.getElementById(FIELD_IDS[firstInvalidField])?.focus();
      }
      return;
    }

    setErrors({});
    setSubmitError('');

    const trimmedName = customerName.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = customerPhone.trim();
    const trimmedAddress = {
      street: shippingAddress.street.trim(),
      city: shippingAddress.city.trim(),
      state: shippingAddress.state.trim(),
      zipCode: shippingAddress.zipCode.trim(),
      country: shippingAddress.country.trim(),
    };

    setSubmitting(true);
    try {
      const response = await fetch(`${API_BASE}/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          customerName: trimmedName,
          customerEmail: trimmedEmail,
          customerPhone: trimmedPhone,
          shippingAddress: trimmedAddress,
          items: cart.map((item) => ({
            _id: String(item._id || item.id),
            name: item.name,
            price: Number(item.price),
            quantity: item.quantity,
          })),
          total,
        }),
      });

      if (response.ok) {
        const order = await response.json().catch(() => null);
        clearCart();
        navigate('/success', { state: order ? { order } : undefined });
      } else {
        const errData = await response.json().catch(() => null);
        setSubmitError(
          errData?.error || 'Something went wrong while placing your order. Please try again.'
        );
      }
    } catch (error) {
      console.error('Error placing order:', error);
      setSubmitError('Server error. Please try again later.');
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="checkout-container">
        <h2>Order Summary</h2>
        <div className="checkout-empty">
          <p>Your cart is empty.</p>
          <button type="button" onClick={() => navigate('/')}>
            Browse products
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="checkout-container">
      <h2>Order Summary</h2>

      <ul>
        {cart.map((item) => (
          <li key={item._id || item.id}>
            {item.name} x{item.quantity} = ${(Number(item.price) * item.quantity).toFixed(2)}
          </li>
        ))}
      </ul>

      <p className="checkout-total">
        <strong>Total:</strong> ${total.toFixed(2)}
      </p>

      <form className="checkout-form" onSubmit={handlePlaceOrder} noValidate>
        <h3>Contact Information</h3>

        <label>
          Full Name
          <input
            id="customer-name"
            type="text"
            value={customerName}
            onChange={(e) => {
              setCustomerName(e.target.value);
              clearFieldError('customerName');
            }}
            required
            placeholder="Jane Doe"
            autoComplete="name"
            aria-invalid={!!errors.customerName}
            aria-describedby={errors.customerName ? 'customer-name-error' : undefined}
          />
          <FieldError id="customer-name-error" message={errors.customerName} />
        </label>

        <label>
          Email
          <input
            id="customer-email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              clearFieldError('email');
            }}
            required
            placeholder="you@example.com"
            autoComplete="email"
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? 'customer-email-error' : undefined}
          />
          <FieldError id="customer-email-error" message={errors.email} />
        </label>

        <label>
          Phone Number
          <input
            id="customer-phone"
            type="tel"
            value={customerPhone}
            onChange={(e) => {
              setCustomerPhone(e.target.value);
              clearFieldError('customerPhone');
            }}
            required
            placeholder="(514) 555-0123"
            autoComplete="tel"
            aria-invalid={!!errors.customerPhone}
            aria-describedby={errors.customerPhone ? 'customer-phone-error' : undefined}
          />
          <FieldError id="customer-phone-error" message={errors.customerPhone} />
        </label>

        <h3>Shipping Address</h3>

        <label>
          Street Address
          <input
            id="shipping-street"
            type="text"
            value={shippingAddress.street}
            onChange={handleAddressChange('street')}
            required
            placeholder="123 Rue Saint-Denis"
            autoComplete="address-line1"
            aria-invalid={!!errors.street}
            aria-describedby={errors.street ? 'shipping-street-error' : undefined}
          />
          <FieldError id="shipping-street-error" message={errors.street} />
        </label>

        <div className="checkout-row">
          <label>
            City
            <input
              id="shipping-city"
              type="text"
              value={shippingAddress.city}
              onChange={handleAddressChange('city')}
              required
              placeholder="Montreal"
              autoComplete="address-level2"
              aria-invalid={!!errors.city}
              aria-describedby={errors.city ? 'shipping-city-error' : undefined}
            />
            <FieldError id="shipping-city-error" message={errors.city} />
          </label>

          <label>
            Province / State
            <input
              id="shipping-state"
              type="text"
              value={shippingAddress.state}
              onChange={handleAddressChange('state')}
              required
              placeholder="QC"
              autoComplete="address-level1"
              aria-invalid={!!errors.state}
              aria-describedby={errors.state ? 'shipping-state-error' : undefined}
            />
            <FieldError id="shipping-state-error" message={errors.state} />
          </label>
        </div>

        <div className="checkout-row">
          <label>
            Postal / ZIP Code
            <input
              id="shipping-zip"
              type="text"
              value={shippingAddress.zipCode}
              onChange={handleAddressChange('zipCode')}
              required
              placeholder="H2X 3K8"
              autoComplete="postal-code"
              aria-invalid={!!errors.zipCode}
              aria-describedby={errors.zipCode ? 'shipping-zip-error' : undefined}
            />
            <FieldError id="shipping-zip-error" message={errors.zipCode} />
          </label>

          <label>
            Country
            <input
              id="shipping-country"
              type="text"
              value={shippingAddress.country}
              onChange={handleAddressChange('country')}
              required
              placeholder="Canada"
              autoComplete="country-name"
              aria-invalid={!!errors.country}
              aria-describedby={errors.country ? 'shipping-country-error' : undefined}
            />
            <FieldError id="shipping-country-error" message={errors.country} />
          </label>
        </div>

        {submitError && (
          <p className="checkout-submit-error" role="alert">
            {submitError}
          </p>
        )}

        <button type="submit" disabled={submitting}>
          {submitting ? 'Placing Order...' : 'Place Order'}
        </button>
      </form>
    </div>
  );
};

export default Checkout;
