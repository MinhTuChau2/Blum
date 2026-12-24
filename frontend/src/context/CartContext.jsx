import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

const CART_STORAGE_KEY = 'cart';
const CartContext = createContext(null);

const getItemId = (item) => item?._id || item?.id;

const sanitizeStoredCart = (raw) => {
  if (!Array.isArray(raw)) return [];

  return raw
    .filter((item) => {
      if (!item || !getItemId(item)) return false;
      const price = Number(item.price);
      return Number.isFinite(price);
    })
    .map((item) => ({
      ...item,
      price: Number(item.price),
      quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
    }));
};

const loadCartFromStorage = () => {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeStoredCart(JSON.parse(raw));
  } catch (err) {
    console.warn('Could not read cart from localStorage:', err);
    return [];
  }
};

export const CartProvider = ({ children }) => {
  const [cart, setCart] = useState(loadCartFromStorage);

  // Persist cart for checkout / page reloads
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch (err) {
      console.warn('Could not save cart to localStorage:', err);
    }
  }, [cart]);

  // Keep multiple open tabs in sync
  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key !== CART_STORAGE_KEY) return;
      setCart(loadCartFromStorage());
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const addItem = useCallback((product, quantity = 1) => {
    const id = getItemId(product);
    if (!id || !product || product.isSoldOut) return false;

    const price = Number(product.price);
    const safePrice = Number.isFinite(price) ? price : 0;
    const safeQuantity = Math.max(1, Math.floor(Number(quantity) || 1));

    setCart((prev) => {
      const existing = prev.find((item) => getItemId(item) === id);
      if (existing) {
        return prev.map((item) =>
          getItemId(item) === id
            ? { ...item, quantity: item.quantity + safeQuantity }
            : item
        );
      }

      return [...prev, { ...product, _id: id, price: safePrice, quantity: safeQuantity }];
    });

    return true;
  }, []);

  const increment = useCallback((id) => {
    setCart((prev) =>
      prev.map((item) =>
        getItemId(item) === id ? { ...item, quantity: item.quantity + 1 } : item
      )
    );
  }, []);

  const decrement = useCallback((id) => {
    setCart((prev) =>
      prev.map((item) =>
        getItemId(item) === id
          ? { ...item, quantity: Math.max(1, item.quantity - 1) }
          : item
      )
    );
  }, []);

  const removeItem = useCallback((id) => {
    setCart((prev) => prev.filter((item) => getItemId(item) !== id));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const itemCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0),
    [cart]
  );

  const value = useMemo(
    () => ({
      cart,
      itemCount,
      subtotal,
      addItem,
      increment,
      decrement,
      removeItem,
      clearCart,
    }),
    [cart, itemCount, subtotal, addItem, increment, decrement, removeItem, clearCart]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};

export default CartContext;
