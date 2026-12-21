import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './Checkout.css';

const API_BASE = process.env.REACT_APP_API_URL || 'https://blum-backend.onrender.com';

const Checkout = () => {
  const [cart, setCart] = useState([]);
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
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  // Load cart from localStorage on mount
  useEffect(() => {
    const savedCart = JSON.parse(localStorage.getItem('cart')) || [];
    setCart(savedCart);
  }, []);

  // Calculate total price
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const handleAddressChange = (field) => (e) => {
    setShippingAddress((prev) => ({
      ...prev,
      [field]: e.target.value,
    }));
  };

  // Place order handler
  const handlePlaceOrder = async (e) => {
    e.preventDefault();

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

    if (
      !trimmedName ||
      !trimmedEmail ||
      !trimmedPhone ||
      !trimmedAddress.street ||
      !trimmedAddress.city ||
      !trimmedAddress.state ||
      !trimmedAddress.zipCode ||
      !trimmedAddress.country
    ) {
      alert('Please fill in your name, email, phone number, and full shipping address.');
      return;
    }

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
          items: cart,
          total,
        }),
      });

      if (response.ok) {
        // Clear cart from localStorage
        localStorage.removeItem('cart');
        // Redirect to success page
        navigate('/success');
      } else {
        const errData = await response.json().catch(() => null);
        console.error('Failed to place order', errData);
        alert(errData?.error || 'Something went wrong while placing your order.');
      }
    } catch (error) {
      console.error('Error placing order:', error);
      alert('Server error. Please try again later.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="checkout-container">
      <h2>Order Summary</h2>

      {cart.length === 0 ? (
        <p>Your cart is empty.</p>
      ) : (
        <>
          <ul>
            {cart.map(item => (
              <li key={item._id}>
                {item.name} x{item.quantity} = ${(item.price * item.quantity).toFixed(2)}
              </li>
            ))}
          </ul>

          <p className="checkout-total"><strong>Total:</strong> ${total.toFixed(2)}</p>

          <form className="checkout-form" onSubmit={handlePlaceOrder}>
            <h3>Contact Information</h3>

            <label>
              Full Name
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                required
                placeholder="Jane Doe"
              />
            </label>

            <label>
              Email
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
              />
            </label>

            <label>
              Phone Number
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                required
                placeholder="(514) 555-0123"
              />
            </label>

            <h3>Shipping Address</h3>

            <label>
              Street Address
              <input
                type="text"
                value={shippingAddress.street}
                onChange={handleAddressChange('street')}
                required
                placeholder="123 Rue Saint-Denis"
              />
            </label>

            <div className="checkout-row">
              <label>
                City
                <input
                  type="text"
                  value={shippingAddress.city}
                  onChange={handleAddressChange('city')}
                  required
                  placeholder="Montreal"
                />
              </label>

              <label>
                Province / State
                <input
                  type="text"
                  value={shippingAddress.state}
                  onChange={handleAddressChange('state')}
                  required
                  placeholder="QC"
                />
              </label>
            </div>

            <div className="checkout-row">
              <label>
                Postal / ZIP Code
                <input
                  type="text"
                  value={shippingAddress.zipCode}
                  onChange={handleAddressChange('zipCode')}
                  required
                  placeholder="H2X 3K8"
                />
              </label>

              <label>
                Country
                <input
                  type="text"
                  value={shippingAddress.country}
                  onChange={handleAddressChange('country')}
                  required
                  placeholder="Canada"
                />
              </label>
            </div>

            <button type="submit" disabled={submitting}>
              {submitting ? 'Placing Order...' : 'Place Order'}
            </button>
          </form>
        </>
      )}
    </div>
  );
};

export default Checkout;
