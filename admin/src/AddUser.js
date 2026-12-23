import React, { useState } from 'react';
import api from './api';
import { useToast } from './components/Toast';

const AddUser = () => {
  const [user, setUser] = useState({ username: '', password: '' });
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  const handleChange = (e) => {
    setUser({ ...user, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    try {
      await api.post('/users', user);
      setMessage('✅ User created successfully!');
      showToast('User created successfully!');
      setUser({ username: '', password: '' });
    } catch (err) {
      if (err.response && err.response.status === 409) {
        setMessage('❌ Username already exists.');
        showToast('Username already exists.', 'error');
      } else {
        setMessage('❌ Failed to create user.');
        showToast('Failed to create user.', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 400, margin: 'auto' }}>
      <h2>Create User</h2>
      <form onSubmit={handleSubmit}>
        <input
          name="username"
          placeholder="Username"
          value={user.username}
          onChange={handleChange}
          required
          style={{ display: 'block', marginBottom: 10, width: '100%' }}
        />
        <input
          name="password"
          type="password"
          placeholder="Password"
          value={user.password}
          onChange={handleChange}
          required
          style={{ display: 'block', marginBottom: 10, width: '100%' }}
        />
        <button type="submit" disabled={loading}>
          {loading ? 'Creating...' : 'Create User'}
        </button>
      </form>
      {message && <p>{message}</p>}
    </div>
  );
};

export default AddUser;
