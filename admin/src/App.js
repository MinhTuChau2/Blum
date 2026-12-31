import { useState, useEffect } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Navigate,
} from 'react-router-dom';
import './App.css';
import AddProduct from './AddProduct';
import AddArticle from './AddArticle';
import AddUser from './AddUser';
import Login from './Login';
import ProtectedRoute from './ProtectedRoute';
import AddAbout from './AddAbout';
import AddFit from './AddFit';
import AddWardrobe from './AddWardrobe';
import AdminOrders from './AdminOrders';
import { ToastProvider } from './components/Toast';

function App() {
  const [auth, setAuth] = useState(false);

  // Check for token on app load
  useEffect(() => {
    const token = localStorage.getItem('token');
    setAuth(!!token);
  }, []);

  // Redirect to login when a 401/403 is emitted from the API layer
  useEffect(() => {
    const onAuthExpired = () => {
      localStorage.removeItem('token');
      setAuth(false);
    };
    window.addEventListener('auth-expired', onAuthExpired);
    return () => window.removeEventListener('auth-expired', onAuthExpired);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    setAuth(false);
  };

  const navLinkStyle = ({ isActive }) => ({
    marginRight: 10,
    color: isActive ? '#000000' : '#333333',
    fontWeight: isActive ? 'bold' : 'normal',
    textDecoration: 'none',
    padding: '6px 10px',
    borderRadius: 4,
    backgroundColor: isActive ? '#f0f0f0' : 'transparent',
  });

  return (
    <BrowserRouter>
      <ToastProvider>
        {/* Show nav and logout only if logged in */}
        {auth && (
          <nav style={{ marginBottom: 20, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <NavLink to="/add-product" style={navLinkStyle}>
              Add Product
            </NavLink>
            <NavLink to="/add-article" style={navLinkStyle}>
              Add Article
            </NavLink>
            <NavLink to="/add-fit" style={navLinkStyle}>
              Add Fit
            </NavLink>
            <NavLink to="/wardrobe" style={navLinkStyle}>
              Wardrobe
            </NavLink>
            <NavLink to="/add-user" style={navLinkStyle}>
              Add User
            </NavLink>
            <NavLink to="/add-about" style={navLinkStyle}>
              Add About
            </NavLink>
            <NavLink to="/admin-orders" style={navLinkStyle}>
              View Orders
            </NavLink>
            <button onClick={handleLogout} style={{ marginLeft: 20 }}>
              Logout
            </button>
          </nav>
        )}

        <Routes>
          {/* Login route - redirect to main page if already logged in */}
          <Route
            path="/login"
            element={
              auth ? <Navigate to="/add-product" replace /> : <Login setAuth={setAuth} />
            }
          />

          {/* Protected routes */}
          <Route
            path="/add-product"
            element={
              <ProtectedRoute auth={auth}>
                <AddProduct />
              </ProtectedRoute>
            }
          />
          <Route
            path="/add-article"
            element={
              <ProtectedRoute auth={auth}>
                <AddArticle />
              </ProtectedRoute>
            }
          />
          <Route
            path="/add-fit"
            element={
              <ProtectedRoute auth={auth}>
                <AddFit />
              </ProtectedRoute>
            }
          />
          <Route
            path="/wardrobe"
            element={
              <ProtectedRoute auth={auth}>
                <AddWardrobe />
              </ProtectedRoute>
            }
          />
          <Route
            path="/add-user"
            element={
              <ProtectedRoute auth={auth}>
                <AddUser />
              </ProtectedRoute>
            }
          />
          <Route
            path="/add-about"
            element={
              <ProtectedRoute auth={auth}>
                <AddAbout />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin-orders"
            element={
              <ProtectedRoute auth={auth}>
                <AdminOrders />
              </ProtectedRoute>
            }
          />

          {/* Fallback route */}
          <Route path="*" element={<Navigate to={auth ? '/add-product' : '/login'} replace />} />
        </Routes>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
