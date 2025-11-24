import { onValue, ref, set } from 'firebase/database';
import React, { ReactNode, createContext, useContext, useEffect, useState } from 'react';
import { auth, database } from '../services/connectionFirebase';

// Definição do Item do Carrinho
export interface CartItem {
  id: string;
  modelo: string;
  marca: string;
  cor: string;
  tamanho: string;
  preco: number;
  quantidade: number;
  imagem?: string;
}

interface CartContextData {
  cart: CartItem[];
  addToCart: (item: Omit<CartItem, 'quantidade'>) => void;
  removeFromCart: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  clearCart: () => void;
  cartTotal: number;
  cartCount: number;
}

const CartContext = createContext<CartContextData>({} as CartContextData);

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const [cart, setCart] = useState<CartItem[]>([]);
  const user = auth.currentUser;

  // 1. Sincronizar Carrinho do Firebase ao iniciar ou mudar de usuário
  useEffect(() => {
    if (!user) {
      setCart([]); // Limpa carrinho local se não houver usuário
      return;
    }

    const cartRef = ref(database, `users/${user.uid}/cart`);
    const unsubscribe = onValue(cartRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        // Garante que o dado seja um array, mesmo que o Firebase retorne objeto indexado
        const cartList = Array.isArray(data) ? data : Object.values(data);
        setCart(cartList.filter((item): item is CartItem => !!item));
      } else {
        setCart([]);
      }
    });

    return () => unsubscribe();
  }, [user]);

  // 2. Função auxiliar para salvar no Firebase
  const saveCartToFirebase = async (newCart: CartItem[]) => {
    if (!user) {
      // Se não estiver logado, atualiza apenas o estado local (sessão volátil)
      setCart(newCart);
      return;
    }
    try {
      await set(ref(database, `users/${user.uid}/cart`), newCart);
    } catch (error) {
      console.error("Erro ao sincronizar carrinho:", error);
    }
  };

  // 3. Ações do Carrinho
  const addToCart = (newItem: Omit<CartItem, 'quantidade'>) => {
    const currentCart = [...cart];
    const existingItemIndex = currentCart.findIndex(item => item.id === newItem.id);

    if (existingItemIndex >= 0) {
      // Se já existe, incrementa quantidade
      currentCart[existingItemIndex].quantidade += 1;
    } else {
      // Se não, adiciona novo com qtd 1
      currentCart.push({ ...newItem, quantidade: 1 });
    }
    
    saveCartToFirebase(currentCart);
  };

  const removeFromCart = (itemId: string) => {
    const newCart = cart.filter(item => item.id !== itemId);
    saveCartToFirebase(newCart);
  };

  const updateQuantity = (itemId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(itemId);
      return;
    }

    const newCart = cart.map(item => 
      // CORREÇÃO: Atribuindo o valor do argumento 'quantity' para a propriedade 'quantidade'
      item.id === itemId ? { ...item, quantidade: quantity } : item
    );
    saveCartToFirebase(newCart);
  };

  const clearCart = () => {
    saveCartToFirebase([]);
  };

  // 4. Cálculos Derivados
  const cartTotal = cart.reduce((total, item) => total + (Number(item.preco) * item.quantidade), 0);
  const cartCount = cart.reduce((count, item) => count + item.quantidade, 0);

  return (
    <CartContext.Provider value={{ 
      cart, 
      addToCart, 
      removeFromCart, 
      updateQuantity, 
      clearCart, 
      cartTotal,
      cartCount 
    }}>
      {children}
    </CartContext.Provider>
  );
};

// Hook personalizado para consumo fácil
export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart deve ser usado dentro de um CartProvider');
  }
  return context;
};