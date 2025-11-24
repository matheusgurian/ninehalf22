import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from "@react-navigation/native";
import { get, onValue, push, ref, remove, set, update } from "firebase/database";
import { memo, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  ImageBackground,
  KeyboardAvoidingView,
  ListRenderItem,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  Vibration,
  View
} from "react-native";
import { DarkButton, DarkInput } from "../components/common/DarkUI";
import { useCart } from '../context/CartContext';
import { auth, database } from "../services/connectionFirebase";
import { Lote, Peixe } from "../types/global";

const ADMIN_PASSWORD = 'admin123';

// --- TIPOS ---
export type SneakerProduct = Peixe & {
  modelo?: string;
  marca?: string;
  cor?: string;
  tamanho?: string;
  preco?: string;
};

type FormState = {
  modelo: string;
  marca: string;
  cor: string;
  tamanho: string;
  preco: string;
  observacoes: string;
};

type SneakerFormProps = {
  formState: FormState;
  onFormChange: (field: keyof FormState, value: string) => void;
};

// --- COMPONENTES AUXILIARES ---
const SneakerForm = memo(({ formState, onFormChange }: SneakerFormProps) => {
  return (
    <View style={styles.formContainer}>
      <DarkInput
        label="Marca (Brand) *"
        value={formState.marca}
        onChangeText={v => onFormChange('marca', v)}
        placeholder="Ex: Nike, Adidas, Jordan"
        icon="pricetag-outline"
      />

      <DarkInput
        label="Modelo (Model) *"
        value={formState.modelo}
        onChangeText={v => onFormChange('modelo', v)}
        placeholder="Ex: Air Jordan 1 High"
        icon="footsteps-outline"
      />
      
      <DarkInput
        label="Cor (Colorway)"
        value={formState.cor}
        onChangeText={v => onFormChange('cor', v)}
        placeholder="Ex: Chicago / Lost & Found"
        icon="color-palette-outline"
      />

      <View style={styles.rowInputs}>
        <View style={{ flex: 1, marginRight: 8 }}>
          <DarkInput
            label="Grade (Sizes)"
            value={formState.tamanho}
            onChangeText={v => onFormChange('tamanho', v)}
            placeholder="Ex: 38-44"
            icon="resize-outline"
          />
        </View>
        
        <View style={{ flex: 1, marginLeft: 8 }}>
          <DarkInput
            label="Preço (R$)"
            value={formState.preco}
            onChangeText={v => onFormChange('preco', v)}
            placeholder="0.00"
            keyboardType="numeric"
            icon="cash-outline"
          />
        </View>
      </View>

      <DarkInput
        label="Detalhes Técnicos"
        value={formState.observacoes}
        onChangeText={v => onFormChange('observacoes', v)}
        placeholder="Materiais, SKU, ano de lançamento..."
        multiline
        numberOfLines={3}
        icon="document-text-outline"
      />
    </View>
  );
});

// --- TELA PRINCIPAL ---
export default function PeixesScreen() {
  const navigation = useNavigation<any>();
  const [products, setProducts] = useState<SneakerProduct[]>([]);
  const user = auth.currentUser;
  
  // CORREÇÃO: Inicia visível (valor 1) para garantir que a tela apareça
  const fadeAnim = useRef(new Animated.Value(1)).current;
  
  const [loading, setLoading] = useState(true);

  // Hook do Carrinho
  const { addToCart, cart, removeFromCart, updateQuantity, cartTotal, cartCount, clearCart } = useCart();

  // Modais
  const [isAddOrEditModalVisible, setIsAddOrEditModalVisible] = useState(false);
  const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);
  const [isCartVisible, setIsCartVisible] = useState(false);

  // Estados de Dados
  const [currentProduct, setCurrentProduct] = useState<SneakerProduct | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  const [formState, setFormState] = useState<FormState>({
    modelo: '', marca: '', cor: '', tamanho: '', preco: '', observacoes: '',
  });

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    
    setLoading(true);
    const peixesRef = ref(database, `users/${user.uid}/peixes`);
    
    const unsubscribe = onValue(peixesRef, (snapshot) => {
      const data = snapshot.val();
      const loadedProducts: SneakerProduct[] = data ? Object.keys(data).map(k => ({ id: k, ...data[k] })) : [];
      setProducts(loadedProducts);
      setLoading(false);
    }, (error) => {
        console.error("Erro ao carregar:", error);
        setLoading(false); // Garante que o loading pare mesmo com erro
    });
    
    return unsubscribe;
  }, [user]);

  // --- HANDLERS ---

  const handleFormChange = (field: keyof FormState, value: string) => {
    setFormState(prev => ({ ...prev, [field]: value }));
  };

  const handleAddToCart = (item: SneakerProduct) => {
    const preco = Number((item.preco || item.phIdeal || '0').toString().replace(',', '.'));
    
    addToCart({
      id: item.id,
      modelo: item.modelo || item.nomePopular,
      marca: item.marca || item.familia,
      cor: item.cor || item.nomeCientifico,
      tamanho: item.tamanho || item.temperaturaIdeal,
      preco: isNaN(preco) ? 0 : preco,
      imagem: 'sneaker_placeholder' 
    });
    
    if (Platform.OS !== 'web') Vibration.vibrate(50);
    Alert.alert("Sucesso", "Item adicionado ao carrinho!");
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    if (!user) return;
    setIsCheckingOut(true);

    try {
      const lotsSnapshot = await get(ref(database, `users/${user.uid}/lots`));
      const lotsData = lotsSnapshot.val() || {};
      const lotsList = Object.keys(lotsData).map(k => ({ id: k, ...lotsData[k] })) as Lote[];

      const updates: Record<string, any> = {};
      let itemsUpdated = 0;

      cart.forEach(cartItem => {
        const matchingLot = lotsList.find(l => 
          (l.productId === cartItem.id || l.especie === cartItem.modelo) && 
          l.status === 'ativo' && 
          Number(l.quantidade) >= cartItem.quantidade
        );

        if (matchingLot) {
          const newQty = Number(matchingLot.quantidade) - cartItem.quantidade;
          const newStatus = newQty <= 0 ? 'colhido' : 'ativo';
          
          updates[`users/${user.uid}/lots/${matchingLot.id}/quantidade`] = newQty;
          updates[`users/${user.uid}/lots/${matchingLot.id}/status`] = newStatus;
          updates[`users/${user.uid}/lots/${matchingLot.id}/updatedAt`] = new Date().toISOString();
          itemsUpdated++;
        }
      });

      if (Object.keys(updates).length > 0) {
        await update(ref(database), updates);
      }

      const orderRef = push(ref(database, `users/${user.uid}/orders`));
      const resumoProdutos = cart.map(i => `${i.quantidade}x ${i.modelo}`).join(', ');
      
      await set(orderRef, {
        cliente: "Venda App (Carrinho)",
        produto: resumoProdutos,
        quantidade: cartCount,
        valor: cartTotal,
        dataEntrega: new Date().toLocaleDateString('pt-BR'),
        status: 'pendente',
        prioridade: 'media',
        timestamp: Date.now(),
        createdAt: new Date().toISOString(),
        items: cart,
        stockUpdated: itemsUpdated > 0
      });

      clearCart();
      setIsCartVisible(false);
      
      Alert.alert("Pedido Realizado", "Venda registrada com sucesso!");

    } catch (error) {
      console.error(error);
      Alert.alert("Erro", "Não foi possível finalizar a compra.");
    } finally {
      setIsCheckingOut(false);
    }
  };

  // --- CRUD HANDLERS ---
  const openAddModal = () => {
    setCurrentProduct(null);
    setFormState({ modelo: '', marca: '', cor: '', tamanho: '', preco: '', observacoes: '' });
    setIsAddOrEditModalVisible(true);
  };
  
  const openEditModal = (product: SneakerProduct) => {
    setCurrentProduct(product);
    setFormState({
      modelo: product.modelo || product.nomePopular || '',
      marca: product.marca || product.familia || '',
      cor: product.cor || product.nomeCientifico || '',
      tamanho: product.tamanho || product.temperaturaIdeal || '',
      preco: product.preco || product.phIdeal || '',
      observacoes: product.observacoes || '',
    });
    setIsAddOrEditModalVisible(true);
  };
  
  const handleAddOrUpdateProduct = async () => {
    if (!formState.modelo.trim() || !formState.marca.trim()) {
      return Alert.alert("Atenção", "Marca e Modelo são obrigatórios.");
    }
    
    if (!user) {
      Alert.alert("Sessão Expirada", "Faça login novamente para salvar.");
      return;
    }

    setIsSaving(true);
    const productData = {
      ...formState,
      nomePopular: formState.modelo, 
      familia: formState.marca,
      nomeCientifico: formState.cor,
      temperaturaIdeal: formState.tamanho,
      phIdeal: formState.preco,
      updatedAt: new Date().toISOString()
    };

    try {
      if (currentProduct) {
        await update(ref(database, `users/${user.uid}/peixes/${currentProduct.id}`), productData);
        Alert.alert("Sucesso", "Produto atualizado!");
      } else {
        const newRef = push(ref(database, `users/${user.uid}/peixes`));
        await set(newRef, { ...productData, createdAt: new Date().toISOString() });
        Alert.alert("Sucesso", "Produto cadastrado!");
      }
      setIsAddOrEditModalVisible(false);
    } catch (error) { 
      console.error(error);
      Alert.alert("Erro", "Falha ao salvar."); 
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteProduct = async () => {
    if (passwordInput !== ADMIN_PASSWORD) return Alert.alert("Falha", "Senha incorreta.");
    if (!user || !currentProduct) return;
    try {
      await remove(ref(database, `users/${user.uid}/peixes/${currentProduct.id}`));
      setIsDeleteModalVisible(false);
      setPasswordInput('');
    } catch { 
      Alert.alert("Erro", "Falha ao excluir."); 
    }
  };

  const ProductCard = ({ item }: { item: SneakerProduct }) => (
    <View style={styles.peixeCard}>
      <View style={styles.cardHeader}>
        <View style={styles.cardIcon}>
          <Ionicons name="footsteps" size={24} color="#fff" />
        </View>
        <View style={styles.cardTitleContainer}>
          <Text style={styles.cardBrand}>{item.marca || item.familia || 'BRAND'}</Text>
          <Text style={styles.cardTitle}>{item.modelo || item.nomePopular}</Text>
          {!!(item.cor || item.nomeCientifico) && (
            <Text style={styles.cardSubtitle}>{item.cor || item.nomeCientifico}</Text>
          )}
        </View>
        <Pressable 
          style={({ pressed }) => [styles.cartButton, pressed && styles.pressed]}
          onPress={() => handleAddToCart(item)}
        >
            <Ionicons name="add" size={24} color="#fff" />
        </Pressable>
      </View>
      
      <View style={styles.cardDivider} />
      
      <View style={styles.cardDetails}>
        <View style={styles.detailRow}>
          <View style={styles.detailItem}>
            <Ionicons name="resize-outline" size={14} color="#64748B" />
            <Text style={styles.detailLabel}>Size:</Text>
            <Text style={styles.detailValue}>{item.tamanho || item.temperaturaIdeal || 'N/A'}</Text>
          </View>
          <View style={styles.detailItem}>
            <Ionicons name="cash-outline" size={14} color="#10B981" />
            <Text style={styles.detailLabel}>Price:</Text>
            <Text style={[styles.detailValue, {color: '#10B981'}]}>
              R$ {item.preco || item.phIdeal || '0.00'}
            </Text>
          </View>
        </View>
      </View>
      
      <View style={styles.cardActions}>
        <Pressable style={[styles.editButton]} onPress={() => openEditModal(item)}>
          <Ionicons name="create-outline" size={16} color="#F59E0B" />
          <Text style={styles.editButtonText}>Editar</Text>
        </Pressable>
        <View style={styles.actionDivider} />
        <Pressable style={[styles.deleteButton]} onPress={() => { setCurrentProduct(item); setIsDeleteModalVisible(true); }}>
          <Ionicons name="trash-outline" size={16} color="#EF4444" />
          <Text style={styles.deleteButtonText}>Excluir</Text>
        </Pressable>
      </View>
    </View>
  );

  const renderItem: ListRenderItem<SneakerProduct> = ({ item }) => <ProductCard item={item} />;

  // Se não tiver usuário
  if (!user) {
    return (
      <View style={styles.loadingContainer}>
        <Ionicons name="alert-circle-outline" size={48} color="#F59E0B" />
        <Text style={{color: '#94A3B8', marginTop: 10, marginBottom: 20, fontSize: 16}}>
          Sessão expirada.
        </Text>
        <DarkButton 
          title="Entrar Novamente" 
          onPress={() => navigation.navigate('Login')} 
          icon="log-in-outline"
        />
      </View>
    );
  }

  return (
    <ImageBackground 
      source={require('../../assets/images/logo.jpg')}
      style={styles.background}
      blurRadius={10}
    >
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <View style={styles.overlay} />
      
      <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Catálogo</Text>
            <Text style={styles.subtitle}>{products.length} modelos disponíveis</Text>
          </View>
          
          <View style={styles.headerActions}>
            <Pressable style={styles.iconButton} onPress={openAddModal}>
              <Ionicons name="add" size={24} color="#fff" />
            </Pressable>
            <Pressable style={styles.cartHeaderButton} onPress={() => setIsCartVisible(true)}>
              <Ionicons name="cart" size={24} color="#fff" />
              {cartCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{cartCount}</Text>
                </View>
              )}
            </Pressable>
          </View>
        </View>

        {loading ? (
           <View style={{flex: 1, justifyContent: 'center', alignItems: 'center'}}>
              <ActivityIndicator size="large" color="#F59E0B" />
           </View>
        ) : (
          <FlatList 
            data={products} 
            renderItem={renderItem} 
            keyExtractor={item => item.id}
            contentContainerStyle={styles.listContainer}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Ionicons name="pricetags-outline" size={56} color="rgba(255,255,255,0.2)" />
                <Text style={styles.emptyText}>Nenhum produto cadastrado.</Text>
                
                {/* BOTÃO PARA CADASTRAR O PRIMEIRO MODELO */}
                <DarkButton 
                  title="Cadastrar Primeiro Modelo" 
                  onPress={openAddModal}
                  style={{marginTop: 20}}
                  icon="add-circle-outline"
                />
              </View>
            }
          />
        )}
      </Animated.View>

      {/* MODAL CARRINHO */}
      <Modal visible={isCartVisible} animationType="slide" transparent>
        <View style={styles.cartModalOverlay}>
          <View style={styles.cartModalContent}>
            <View style={styles.cartHeader}>
              <Text style={styles.cartTitle}>Seu Carrinho</Text>
              <Pressable onPress={() => setIsCartVisible(false)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </Pressable>
            </View>

            <FlatList
              data={cart}
              keyExtractor={item => item.id}
              contentContainerStyle={{padding: 20}}
              ListEmptyComponent={<Text style={styles.emptyCartText}>Seu carrinho está vazio.</Text>}
              renderItem={({ item }) => (
                <View style={styles.cartItem}>
                  <View style={styles.cartItemInfo}>
                    <Text style={styles.cartItemTitle}>{item.modelo}</Text>
                    <Text style={styles.cartItemSubtitle}>{item.marca} • Tam: {item.tamanho}</Text>
                    <Text style={styles.cartItemPrice}>R$ {item.preco.toFixed(2)}</Text>
                  </View>
                  <View style={styles.cartControls}>
                    <Pressable onPress={() => updateQuantity(item.id, item.quantidade - 1)} style={styles.qtyButton}>
                      <Ionicons name="remove" size={16} color="#fff" />
                    </Pressable>
                    <Text style={styles.qtyText}>{item.quantidade}</Text>
                    <Pressable onPress={() => updateQuantity(item.id, item.quantidade + 1)} style={styles.qtyButton}>
                      <Ionicons name="add" size={16} color="#fff" />
                    </Pressable>
                  </View>
                  <Pressable onPress={() => removeFromCart(item.id)} style={{marginLeft: 10}}>
                    <Ionicons name="trash-outline" size={20} color="#EF4444" />
                  </Pressable>
                </View>
              )}
            />

            <View style={styles.cartFooter}>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total:</Text>
                <Text style={styles.totalAmount}>R$ {cartTotal.toFixed(2)}</Text>
              </View>
              <DarkButton 
                title="Finalizar Pedido" 
                onPress={handleCheckout} 
                loading={isCheckingOut}
                disabled={cart.length === 0}
                variant="success"
                style={{marginTop: 10}}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL ADD/EDIT PRODUCT */}
      <Modal visible={isAddOrEditModalVisible} animationType="slide">
        <View style={styles.modalBackground}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{currentProduct ? 'Editar' : 'Novo'} Sneaker</Text>
              <Pressable onPress={() => setIsAddOrEditModalVisible(false)}>
                <Ionicons name="close" size={24} color="#fff" />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{padding: 20}}>
              <SneakerForm formState={formState} onFormChange={handleFormChange} />
              <DarkButton 
                title={currentProduct ? 'Salvar Alterações' : 'Cadastrar Produto'} 
                onPress={handleAddOrUpdateProduct} 
                loading={isSaving}
                icon="save-outline"
                style={{marginTop: 20}}
              />
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* MODAL DELETE */}
      <Modal visible={isDeleteModalVisible} transparent animationType="fade">
        <View style={styles.deleteModalOverlay}>
          <View style={styles.deleteModalContent}>
            <Text style={styles.deleteTitle}>Confirmar Exclusão</Text>
            <DarkInput 
              label="Senha Admin"
              value={passwordInput}
              onChangeText={setPasswordInput}
              secureTextEntry
              placeholder="Senha"
            />
            <View style={styles.deleteActions}>
              <DarkButton 
                title="Cancelar" 
                onPress={() => setIsDeleteModalVisible(false)} 
                variant="secondary"
                style={{flex: 1}}
              />
              <DarkButton 
                title="Excluir" 
                onPress={handleDeleteProduct} 
                variant="danger"
                style={{flex: 1}}
              />
            </View>
          </View>
        </View>
      </Modal>

    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, backgroundColor: '#0A0F1E' },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(10, 15, 30, 0.92)' },
  container: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0A0F1E', padding: 20 },
  listContainer: { padding: 20, paddingBottom: 80 },
  
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingTop: (Platform.OS === 'android' ? 40 : 40) + 10,
    paddingBottom: 20, backgroundColor: '#0A0F1E', borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  headerActions: { flexDirection: 'row', gap: 12 },
  title: { fontSize: 24, fontWeight: '900', color: '#fff', letterSpacing: 0.5 },
  subtitle: { fontSize: 14, color: '#94A3B8' },
  
  iconButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center' },
  cartHeaderButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#F59E0B', justifyContent: 'center', alignItems: 'center' },
  badge: { position: 'absolute', top: -5, right: -5, backgroundColor: '#EF4444', borderRadius: 10, width: 20, height: 20, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#0A0F1E' },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },

  // Cards
  peixeCard: { backgroundColor: '#1E293B', borderRadius: 16, marginBottom: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  cardHeader: { flexDirection: 'row', padding: 16, alignItems: 'center' },
  cardIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#0EA5E9', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  cardTitleContainer: { flex: 1 },
  cardBrand: { fontSize: 10, color: '#94A3B8', fontWeight: '700', textTransform: 'uppercase' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#fff' },
  cardSubtitle: { fontSize: 13, color: '#CBD5E1' },
  cartButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#F59E0B', justifyContent: 'center', alignItems: 'center' },
  
  cardDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.05)' },
  cardDetails: { padding: 16, paddingTop: 12 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between' },
  detailItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detailLabel: { fontSize: 12, color: '#94A3B8' },
  detailValue: { fontSize: 14, color: '#fff', fontWeight: '700' },
  observacoesContainer: { marginTop: 12, backgroundColor: 'rgba(0,0,0,0.2)', padding: 8, borderRadius: 8 },
  observacoesLabel: { fontSize: 10, color: '#64748B', fontWeight: 'bold' },
  observacoesText: { fontSize: 12, color: '#CBD5E1' },

  cardActions: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)' },
  editButton: { flex: 1, padding: 12, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 5 },
  deleteButton: { flex: 1, padding: 12, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 5 },
  editButtonText: { color: '#F59E0B', fontWeight: '600', fontSize: 13 },
  deleteButtonText: { color: '#EF4444', fontWeight: '600', fontSize: 13 },
  actionDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.05)' },

  // Modal Cart
  cartModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'flex-end' },
  cartModalContent: { backgroundColor: '#1E293B', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '80%' },
  cartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  cartTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  cartItem: { flexDirection: 'row', alignItems: 'center', marginBottom: 16, backgroundColor: 'rgba(255,255,255,0.03)', padding: 12, borderRadius: 12 },
  cartItemInfo: { flex: 1 },
  cartItemTitle: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  cartItemSubtitle: { color: '#94A3B8', fontSize: 12 },
  cartItemPrice: { color: '#10B981', fontWeight: 'bold', marginTop: 4 },
  cartControls: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: 8, padding: 4 },
  qtyButton: { width: 24, height: 24, justifyContent: 'center', alignItems: 'center', backgroundColor: '#334155', borderRadius: 4 },
  qtyText: { color: '#fff', fontWeight: 'bold' },
  cartFooter: { padding: 20, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', backgroundColor: '#0F172A' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  totalLabel: { color: '#94A3B8', fontSize: 16 },
  totalAmount: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  emptyCartText: { color: '#94A3B8', textAlign: 'center', marginTop: 40 },

  // Modal Forms & Delete
  modalBackground: { flex: 1, backgroundColor: '#0F172A' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', padding: 20, alignItems: 'center', paddingTop: 50 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  closeButton: { padding: 5 },
  formContainer: { gap: 0 },
  conditionsRow: { flexDirection: 'row', gap: 12 },
  rowInputs: { flexDirection: 'row', gap: 12 },
  
  deleteModalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.8)', padding: 20 },
  deleteModalContent: { width: '85%', backgroundColor: '#1E293B', padding: 20, borderRadius: 16, alignItems: 'center' },
  deleteTitle: { fontSize: 18, fontWeight: 'bold', color: '#fff', marginBottom: 16 },
  deleteActions: { flexDirection: 'row', gap: 12, width: '100%', marginTop: 10 },

  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 60 },
  emptyText: { color: '#64748B', marginTop: 8 },
  pressed: { opacity: 0.7 },
});