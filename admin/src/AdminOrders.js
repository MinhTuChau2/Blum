import React, { useEffect, useState } from 'react';
import api from './api';
import { useToast } from './components/Toast';
import './AdminOrders.css';

const STATUS_OPTIONS = [
  'pending',
  'received',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'sent',
];
const PAYMENT_OPTIONS = ['unpaid', 'paid', 'refunded'];

const AdminOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const { showToast } = useToast();

  const fetchOrders = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/orders');
      setOrders(res.data || []);
    } catch (err) {
      setError('Failed to load orders.');
      console.error('Error fetching orders:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const filteredOrders = orders.filter((order) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      !term ||
      (order.customerName || '').toLowerCase().includes(term) ||
      (order.customerEmail || '').toLowerCase().includes(term) ||
      (order.customerPhone || '').toLowerCase().includes(term);
    const matchesStatus =
      statusFilter === 'All' || order.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const formatAddress = (addr) => {
    if (!addr) return 'N/A';
    return [addr.street, addr.city, addr.state, addr.zipCode, addr.country]
      .filter(Boolean)
      .join(', ');
  };

  const handleStatusChange = async (orderId, newStatus) => {
    try {
      await api.put(`/orders/${orderId}/status`, { status: newStatus });
      setOrders((prev) =>
        prev.map((o) =>
          o._id === orderId ? { ...o, status: newStatus } : o
        )
      );
      showToast(`Order status updated to ${newStatus}`);
    } catch (err) {
      showToast('Failed to update order status', 'error');
      fetchOrders();
    }
  };

  const handlePaymentChange = async (orderId, newPayment) => {
    try {
      await api.put(`/orders/${orderId}/status`, { paymentStatus: newPayment });
      setOrders((prev) =>
        prev.map((o) =>
          o._id === orderId ? { ...o, paymentStatus: newPayment } : o
        )
      );
      showToast(`Payment status updated to ${newPayment}`);
    } catch (err) {
      showToast('Failed to update payment status', 'error');
      fetchOrders();
    }
  };

  const handleTrackingChange = async (orderId, e) => {
    const trackingNumber = e.target.value;
    try {
      await api.put(`/orders/${orderId}/status`, { trackingNumber });
      setOrders((prev) =>
        prev.map((o) =>
          o._id === orderId ? { ...o, trackingNumber } : o
        )
      );
      showToast('Tracking number updated');
    } catch (err) {
      showToast('Failed to update tracking number', 'error');
      fetchOrders();
    }
  };

  const handleDelete = async (orderId) => {
    if (!window.confirm('Are you sure you want to delete this order?')) return;
    try {
      await api.delete(`/orders/${orderId}`);
      setOrders((prev) => prev.filter((o) => o._id !== orderId));
      showToast('Order deleted');
    } catch (err) {
      showToast('Failed to delete order', 'error');
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '20px', textAlign: 'center' }}>
        Loading orders…
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: '20px', textAlign: 'center', color: '#b3261e' }}>
        {error}
        <br />
        <button
          type="button"
          onClick={fetchOrders}
          style={{ marginTop: 10, padding: '6px 12px', cursor: 'pointer' }}
        >
          Retry
        </button>
      </div>
    );
  }

  const optionElements = (options) =>
    options.map((s) => (
      <option key={s} value={s}>
        {s.charAt(0).toUpperCase() + s.slice(1)}
      </option>
    ));

  return (
    <div style={{ padding: '20px', fontFamily: 'Arial, sans-serif', maxWidth: '1100px', margin: '0 auto' }}>
      <div className="admin-orders-container">
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 16, flexWrap: 'wrap' }}>
          <h2>All Orders</h2>
          <input
            type="text"
            placeholder="Search name, email, or phone"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ padding: '6px 10px', border: '1px solid #ccc', borderRadius: 4, flex: 1, minWidth: 200 }}
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ padding: '6px 10px', border: '1px solid #ccc', borderRadius: 4 }}
          >
            <option value="All">All statuses</option>
            {optionElements(STATUS_OPTIONS)}
          </select>
        </div>

        {filteredOrders.length === 0 ? (
          <p>No orders found.</p>
        ) : (
          <ul className="admin-orders-list">
            {filteredOrders.map((order) => (
              <li key={order._id} className="admin-order-card">
                <div className="order-header">
                  <div>
                    <strong>Order ID:</strong> {order._id}
                  </div>
                  <div className="order-meta">
                    <span>Placed: {new Date(order.createdAt).toLocaleString()}</span>
                    <span>Total: ${Number(order.total || 0).toFixed(2)}</span>
                  </div>
                </div>

                <div className="order-customer">
                  <strong>Customer:</strong> {order.customerName || 'N/A'}
                  <span> · </span>
                  <strong>Email:</strong> {order.customerEmail || 'N/A'}
                  <span> · </span>
                  <strong>Phone:</strong> {order.customerPhone || 'N/A'}
                </div>

                {order.shippingAddress && (
                  <div className="order-address">
                    <strong>Shipping:</strong> {formatAddress(order.shippingAddress)}
                  </div>
                )}

                <div className="order-items">
                  <strong>Items:</strong>
                  <ul>
                    {order.items.map((item, index) => (
                      <li key={item._id || index}>
                        {item.name} x {item.quantity} - ${(Number(item.price || 0) * item.quantity).toFixed(2)}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="order-controls">
                  <div className="control-row">
                    <label>Status:</label>
                    <select
                      value={order.status}
                      onChange={(e) => handleStatusChange(order._id, e.target.value)}
                    >
                      {optionElements(STATUS_OPTIONS)}
                    </select>
                  </div>

                  <div className="control-row">
                    <label>Payment:</label>
                    <select
                      value={order.paymentStatus || 'unpaid'}
                      onChange={(e) => handlePaymentChange(order._id, e.target.value)}
                    >
                      {optionElements(PAYMENT_OPTIONS)}
                    </select>
                  </div>

                  <div className="control-row">
                    <label>Tracking:</label>
                    <input
                      type="text"
                      value={order.trackingNumber || ''}
                      onChange={(e) => handleTrackingChange(order._id, e)}
                      placeholder="Tracking number"
                    />
                  </div>

                  <button
                    type="button"
                    className="admin-orders-delete-btn"
                    onClick={() => handleDelete(order._id)}
                  >
                    Delete Order
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default AdminOrders;
