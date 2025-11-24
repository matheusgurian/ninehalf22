import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { useNavigation } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { onValue, ref } from "firebase/database";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View
} from "react-native";
import { DarkButton } from "../components/common/DarkUI";
import { useCart } from "../context/CartContext";
import { auth, database } from "../services/connectionFirebase";
import { Pedido, RootStackParamList } from "../types/global";

type NavigationProps = StackNavigationProp<RootStackParamList, "Dashboard">;

const { width } = Dimensions.get('window');

// ==================== INTERFACES AUXILIARES ====================

interface ActionCardProps {
  title: string;
  icon: any;
  onPress: () => void;
  gradient: string[];
  value?: number | string;
  iconFamily?: string;
  subtitle?: string;
}

interface QuickStatProps {
  title: string;
  value: number | string;
  icon: any;
  color: string;
  iconFamily?: string;
  subValue?: string;
}

interface MenuItemProps {
  icon: any;
  title: string;
  onPress: () => void;
  badge?: number;
  iconFamily?: string;
}

// ==================== COMPONENTES INTERNOS ====================
const QuickStat = ({ title, value, icon, color, iconFamily = 'Ionicons', subValue }: QuickStatProps) => {
  return (
    <View style={styles.modernStatCard}>
      <View style={styles.statHeader}>
        <Text style={styles.statLabel}>{title}</Text>
        {iconFamily === 'FontAwesome5' ? (
          <FontAwesome5 name={icon} size={14} color={color} />
        ) : (
          <Ionicons name={icon} size={16} color={color} />
        )}
      </View>
      <Text style={[styles.statValue, { color: '#fff' }]} numberOfLines={1} adjustsFontSizeToFit>
          {value}
      </Text>
      {subValue && <Text style={[styles.statSubValue, { color }]}>{subValue}</Text>}
      <View style={[styles.statBar, { backgroundColor: color }]} />
    </View>
  );
};

const MenuItem = ({ icon, title, onPress, badge, iconFamily = 'Ionicons' }: MenuItemProps) => (
  <Pressable 
    style={({ pressed }) => [styles.modernMenuItem, pressed && styles.modernMenuItemPressed]}
    onPress={onPress}
  >
    <View style={styles.menuItemLeft}>
      <View style={styles.menuIconBox}>
        {iconFamily === 'FontAwesome5' ? (
          <FontAwesome5 name={icon} size={18} color="#94A3B8" />
        ) : (
          <Ionicons name={icon} size={20} color="#94A3B8" />
        )}
      </View>
      <Text style={styles.menuItemText}>{title}</Text>
    </View>
    {badge ? (
      <View style={styles.menuBadge}>
        <Text style={styles.menuBadgeText}>{badge}</Text>
      </View>
    ) : (
      <Ionicons name="chevron-forward" size={14} color="#475569" />
    )}
  </Pressable>
);

// ==================== COMPONENTE PRINCIPAL ====================
export default function DashboardScreen() {
  const navigation = useNavigation<NavigationProps>();
  const user = auth.currentUser;
  const { cartCount } = useCart(); 
  
  const [metrics, setMetrics] = useState({
    totalRevenue: 0,
    stockValue: 0,
    totalItems: 0,
    totalModels: 0,
    pendingOrdersCount: 0,
    projectedProfit: 0,
    averageMargin: 0
  });

  const [orders, setOrders] = useState<Pedido[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(-width * 0.8)).current;
  const headerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!user) return;
    
    const lotsRef = ref(database, `users/${user.uid}/lots`);
    const modelsRef = ref(database, `users/${user.uid}/peixes`);
    const ordersRef = ref(database, `users/${user.uid}/orders`);

    // Adicionado tratamento de erro para garantir que não trave silenciosamente
    const unsubLots = onValue(lotsRef, (snapshot) => {
      let stockVal = 0;
      let profitVal = 0;
      let itemsCount = 0;
      let totalMargin = 0;
      let lotsCount = 0;
      
      if (snapshot.exists()) {
        const data = snapshot.val();
        Object.values(data).forEach((lote: any) => {
          if (lote.status === 'ativo') {
            const price = Number(lote.precoVenda || lote.pesoInicialMedio) || 0;
            const cost = Number(lote.custoUnitario) || 0;
            const qty = Number(lote.quantidade) || 0;
            
            stockVal += price * qty;
            profitVal += (price - cost) * qty;
            itemsCount += qty;

            if (price > 0) {
              totalMargin += ((price - cost) / price) * 100;
              lotsCount++;
            }
          }
        });
      }

      setMetrics(prev => ({ 
        ...prev, 
        stockValue: stockVal, 
        projectedProfit: profitVal,
        totalItems: itemsCount,
        averageMargin: lotsCount > 0 ? totalMargin / lotsCount : 0
      }));
    }, (error) => {
      console.error("Erro ao carregar lotes:", error);
    });

    const unsubModels = onValue(modelsRef, (snapshot) => {
      const count = snapshot.exists() ? Object.keys(snapshot.val()).length : 0;
      setMetrics(prev => ({ ...prev, totalModels: count }));
    }, (error) => {
      console.error("Erro ao carregar modelos:", error);
    });
    
    const unsubOrders = onValue(ordersRef, (snapshot) => {
      let revenue = 0;
      let pending = 0;
      const loadedOrders: Pedido[] = [];

      if (snapshot.exists()) {
        const data = snapshot.val();
        Object.keys(data).forEach(key => {
          const order = { id: key, ...data[key] } as Pedido;
          loadedOrders.push(order);
          
          if (order.status !== 'cancelado') {
            revenue += Number(order.valor) || 0;
          }
          
          if (order.status === 'pendente' || order.status === 'processando') {
            pending++;
          }
        });
      }
      
      setOrders(loadedOrders.sort((a, b) => b.timestamp - a.timestamp));
      setMetrics(prev => ({ ...prev, totalRevenue: revenue, pendingOrdersCount: pending }));
    }, (error) => {
      console.error("Erro ao carregar pedidos:", error);
    });

    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(headerAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
    ]).start();
    
    return () => {
      unsubLots();
      unsubModels();
      unsubOrders();
    };
  }, [user]);

  const toggleMenu = () => {
    const toValue = menuVisible ? -width * 0.8 : 0;
    setMenuVisible(!menuVisible);
    Animated.spring(slideAnim, { 
      toValue, 
      tension: 50, 
      friction: 8, 
      useNativeDriver: true 
    }).start();
  };

  const handleLogout = async () => {
    try {
      await auth.signOut();
      setMenuVisible(false);
    } catch (error) {
      console.error('Erro ao fazer logout:', error);
    }
  };

  const navigateTo = (screen: keyof RootStackParamList, params?: any) => {
    setMenuVisible(false);
    setTimeout(() => {
      navigation.navigate(screen as any, params);
    }, 300);
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => {
      setRefreshing(false);
    }, 1000);
  }, []);

  const formatCurrency = (value: number) => {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const ActionCard = ({ title, icon, onPress, gradient, value, iconFamily = 'Ionicons', subtitle }: ActionCardProps) => {
    return (
      <Pressable onPress={onPress}>
        <View style={[styles.modernActionCard, { borderLeftColor: gradient[0] }]}>
          <View style={styles.actionCardLayout}>
            <View style={styles.actionCardLeft}>
              <View style={[styles.modernIconContainer, { backgroundColor: gradient[0] + '20' }]}>
                {iconFamily === 'FontAwesome5' ? (
                  <FontAwesome5 name={icon} size={22} color={gradient[0]} />
                ) : (
                  <Ionicons name={icon} size={24} color={gradient[0]} />
                )}
              </View>
              <View style={styles.actionCardInfo}>
                <Text style={styles.modernCardTitle}>{title}</Text>
                <Text style={styles.modernCardSubtitle}>{subtitle || 'Gerenciar'}</Text>
              </View>
            </View>
            
            {value !== undefined && (
              <View style={[styles.valueBadge, { backgroundColor: gradient[0] + '15' }]}>
                <Text style={[styles.valueText, { color: gradient[0] }]}>{value}</Text>
              </View>
            )}
            
            <View style={styles.actionCardRight}>
              <Ionicons name="chevron-forward" size={18} color="#64748B" />
            </View>
          </View>
        </View>
      </Pressable>
    );
  };

  const OrderItem = ({ item }: { item: Pedido }) => {
    const getStatusColor = (status: string) => {
        if (status === 'concluido') return '#10B981';
        if (status === 'cancelado') return '#EF4444';
        if (status === 'processando') return '#3B82F6';
        return '#F59E0B';
    };
    
    const color = getStatusColor(item.status);

    return (
      <View style={styles.orderRow}>
        <View style={styles.orderIcon}>
            <Ionicons name="pricetag" size={18} color={color} />
        </View>
        <View style={styles.orderInfo}>
            <Text style={styles.orderClient}>{item.cliente}</Text>
            <Text style={styles.orderProduct} numberOfLines={1}>{item.produto}</Text>
        </View>
        <View style={styles.orderMeta}>
            <Text style={styles.orderValue}>R$ {Number(item.valor).toFixed(2)}</Text>
            <Text style={[styles.orderStatus, { color }]}>{item.status}</Text>
        </View>
      </View>
    );
  };

  // === CORREÇÃO CRÍTICA ===
  // Se não houver usuário, não trava no loading, oferece opção de relogar.
  if (!user) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={{color: '#94A3B8', marginBottom: 20, fontSize: 16}}>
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
    <>
      <StatusBar barStyle="light-content" backgroundColor="#0A0F1E" translucent />
      
      <View style={styles.mainContainer}>
        {/* HEADER */}
        <Animated.View style={[styles.header, { opacity: headerAnim }]}>
          <Pressable onPress={toggleMenu} style={styles.headerIconBtn}>
            <Ionicons name="grid-outline" size={24} color="#fff" />
          </Pressable>
          
          <View style={styles.brandContainer}>
            <Text style={styles.brandTitle}>HYPE<Text style={styles.brandAccent}>CENTER</Text></Text>
          </View>
          
          <Pressable onPress={() => navigateTo("Peixes")} style={styles.headerIconBtn}>
             <Ionicons name="cart-outline" size={24} color="#fff" />
             {cartCount > 0 && (
                <View style={styles.headerBadge}>
                    <Text style={styles.headerBadgeText}>{cartCount}</Text>
                </View>
             )}
          </Pressable>
        </Animated.View>

        {/* SCROLL CONTENT */}
        <Animated.ScrollView 
          style={[styles.scrollContainer, { opacity: fadeAnim }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#F59E0B" colors={['#F59E0B']} progressBackgroundColor="#1E293B"/>
          }
        >
          <View style={styles.welcomeSection}>
            <Text style={styles.welcomeLabel}>DASHBOARD FINANCEIRO</Text>
            <Text style={styles.welcomeTitle}>Visão Geral</Text>
          </View>

          <View style={styles.statsGrid}>
            <QuickStat 
                title="Faturamento" 
                value={formatCurrency(metrics.totalRevenue)} 
                icon="cash-outline" 
                color="#10B981" 
            />
            <QuickStat 
                title="Estoque (Valor)" 
                value={formatCurrency(metrics.stockValue)} 
                icon="wallet-outline" 
                color="#3B82F6" 
            />
            <QuickStat 
                title="Lucro Projetado" 
                value={formatCurrency(metrics.projectedProfit)}
                subValue={`Margem: ${metrics.averageMargin.toFixed(0)}%`}
                icon="trending-up" 
                color="#F59E0B" 
            />
            <QuickStat 
                title="Pares em Estoque" 
                value={metrics.totalItems} 
                icon="layers-outline" 
                color="#8B5CF6" 
            />
          </View>
          
          <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>ACESSO RÁPIDO</Text>
            <View style={styles.cardsColumn}>
              <ActionCard 
                title="Catálogo & Carrinho" 
                subtitle="Novos Produtos e Vendas"
                icon="footsteps-outline" 
                gradient={['#8B5CF6']} 
                value={metrics.totalModels} 
                onPress={() => navigateTo("Peixes")} 
              />
              <ActionCard 
                title="Drops & Estoque" 
                subtitle="Gestão de Inventário"
                icon="cube-outline" 
                gradient={['#F59E0B']} 
                value={metrics.totalItems} 
                onPress={() => navigateTo("Lotes")} 
              />
              <ActionCard 
                title="Vendas & Pedidos" 
                subtitle="Histórico e Status"
                icon="receipt-outline" 
                gradient={['#10B981']} 
                value={metrics.pendingOrdersCount} 
                onPress={() => navigateTo("Pedidos")} 
              />
              <ActionCard 
                title="Vitrines & Locais" 
                subtitle="Organização Física"
                icon="grid-outline" 
                gradient={['#0EA5E9']} 
                onPress={() => navigateTo("Tanques")} 
              />
              <ActionCard 
                title="Sneaker Care" 
                subtitle="Limpeza & Manutenção"
                icon="sparkles-outline" 
                gradient={['#EC4899']} 
                onPress={() => navigateTo("Alimentacao")} 
              />
              <ActionCard 
                title="Legit Check" 
                subtitle="Controle de Qualidade"
                icon="scan-outline" 
                gradient={['#14B8A6']} 
                onPress={() => navigateTo("Biometria")} 
              />
            </View>
          </View>
          
          {orders.length > 0 && (
            <View style={styles.sectionContainer}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>ÚLTIMAS VENDAS</Text>
                <Pressable onPress={() => navigateTo("Pedidos")}>
                    <Text style={styles.seeAllText}>Ver tudo</Text>
                </Pressable>
              </View>
              <View style={styles.ordersCard}>
                {orders.slice(0, 3).map((order) => (
                  <OrderItem key={order.id} item={order} />
                ))}
              </View>
            </View>
          )}

          <View style={{ height: 80 }} />
        </Animated.ScrollView>

        {/* MENU LATERAL */}
        <Modal
          visible={menuVisible}
          transparent
          animationType="none"
          onRequestClose={toggleMenu}
          statusBarTranslucent
        >
          <View style={styles.menuOverlay}>
            <Pressable style={StyleSheet.absoluteFill} onPress={toggleMenu} />
            <Animated.View style={[styles.menuContainer, { transform: [{ translateX: slideAnim }] }]}>
              
              <View style={styles.menuHeader}>
                <View style={styles.menuUser}>
                    <View style={styles.menuAvatar}>
                        <Text style={styles.menuAvatarText}>{user.email?.charAt(0).toUpperCase()}</Text>
                    </View>
                    <View>
                        <Text style={styles.menuHello}>Olá,</Text>
                        <Text style={styles.menuEmail} numberOfLines={1}>{user.email?.split('@')[0]}</Text>
                    </View>
                </View>
                <Pressable onPress={toggleMenu} style={styles.menuCloseBtn}>
                    <Ionicons name="close" size={24} color="#fff" />
                </Pressable>
              </View>

              <ScrollView style={styles.menuScroll} showsVerticalScrollIndicator={false}>
                <View style={styles.menuGroup}>
                    <Text style={styles.menuGroupTitle}>LOJA</Text>
                    <MenuItem icon="home-outline" title="Dashboard" onPress={() => navigateTo("Dashboard")} />
                    <MenuItem icon="pricetags-outline" title="Catálogo" onPress={() => navigateTo("Peixes")} />
                    <MenuItem icon="cube-outline" title="Estoque" badge={metrics.totalItems} onPress={() => navigateTo("Lotes")} />
                </View>
                
                <View style={styles.menuGroup}>
                    <Text style={styles.menuGroupTitle}>OPERAÇÕES</Text>
                    <MenuItem icon="receipt-outline" title="Vendas" badge={metrics.pendingOrdersCount} onPress={() => navigateTo("Pedidos")} />
                    <MenuItem icon="grid-outline" title="Vitrines" onPress={() => navigateTo("Tanques")} />
                    <MenuItem icon="sparkles-outline" title="Care" onPress={() => navigateTo("Alimentacao")} />
                    <MenuItem icon="scan-outline" title="Legit Check" onPress={() => navigateTo("Biometria")} />
                </View>

                <View style={styles.menuGroup}>
                    <Text style={styles.menuGroupTitle}>INTELIGÊNCIA</Text>
                    <MenuItem icon="bar-chart-outline" title="Analytics" onPress={() => navigateTo("Relatorios")} />
                </View>

                <View style={styles.menuGroup}>
                    <Text style={styles.menuGroupTitle}>CONTA</Text>
                    <MenuItem icon="card-outline" title="Member Pass" onPress={() => navigateTo("ListaUsuarios")} />
                    <MenuItem icon="person-outline" title="Meu Perfil" onPress={() => navigateTo("Perfil", { userId: user.uid })} />
                </View>
              </ScrollView>

              <View style={styles.logoutContainer}>
                 <DarkButton 
                    title="Sair da Conta" 
                    onPress={handleLogout} 
                    variant="danger" 
                    icon="log-out-outline"
                 />
              </View>
            </Animated.View>
          </View>
        </Modal>
      </View>
    </>
  );
}

// ==================== STYLES ====================
const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
    backgroundColor: '#0A0F1E',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0A0F1E',
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: (Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 50) + 20,
    paddingBottom: 15,
    paddingHorizontal: 20,
    backgroundColor: '#0A0F1E',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
    zIndex: 10,
  },
  headerIconBtn: {
    padding: 8,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
  },
  headerBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#EF4444',
    width: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#0A0F1E'
  },
  headerBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: 'bold'
  },
  brandContainer: {
    flexDirection: 'row',
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#fff',
    letterSpacing: 1,
  },
  brandAccent: {
    color: '#F59E0B',
  },
  scrollContainer: {
    flex: 1,
    paddingHorizontal: 20,
  },
  welcomeSection: {
    marginTop: 24,
    marginBottom: 24,
  },
  welcomeLabel: {
    color: '#F59E0B',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 2,
    marginBottom: 4,
  },
  welcomeTitle: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '800',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 30,
  },
  modernStatCard: {
    flex: 1,
    minWidth: (width - 52) / 2,
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'space-between'
  },
  statHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  statLabel: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  statValue: {
    fontSize: 18, 
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statSubValue: {
    fontSize: 10,
    fontWeight: '700',
    marginBottom: 8,
  },
  statBar: {
    height: 3,
    borderRadius: 2,
    width: 24,
  },
  sectionContainer: {
    marginBottom: 24,
  },
  sectionTitle: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  seeAllText: {
    color: '#F59E0B',
    fontSize: 13,
    fontWeight: '600',
  },
  cardsColumn: {
    gap: 12,
  },
  modernActionCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    borderLeftWidth: 4,
    overflow: 'hidden',
  },
  actionCardLayout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  actionCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  modernIconContainer: {
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionCardInfo: {
    justifyContent: 'center',
  },
  modernCardTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  modernCardSubtitle: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '500',
  },
  valueBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginLeft: 'auto',
    marginRight: 10,
  },
  valueText: {
    fontSize: 12,
    fontWeight: '700',
  },
  actionCardRight: {
    justifyContent: 'center',
  },
  ordersCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  orderIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.03)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  orderInfo: {
    flex: 1,
  },
  orderClient: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
  },
  orderProduct: {
    color: '#64748B',
    fontSize: 12,
  },
  orderMeta: {
    alignItems: 'flex-end',
  },
  orderValue: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  orderStatus: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginTop: 2,
  },
  menuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    flexDirection: 'row',
  },
  menuContainer: {
    width: '80%',
    backgroundColor: '#0F172A',
    height: '100%',
    borderRightWidth: 1,
    borderRightColor: 'rgba(255,255,255,0.1)',
  },
  menuHeader: {
    paddingTop: (Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 50) + 20,
    paddingHorizontal: 20,
    paddingBottom: 30,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  menuUser: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F59E0B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuAvatarText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  menuHello: {
    color: '#94A3B8',
    fontSize: 12,
  },
  menuEmail: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
    maxWidth: 160,
  },
  menuCloseBtn: {
    padding: 8,
  },
  menuScroll: {
    flex: 1,
    paddingVertical: 20,
  },
  menuGroup: {
    marginBottom: 24,
  },
  menuGroupTitle: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    marginLeft: 20,
    marginBottom: 10,
  },
  modernMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  modernMenuItemPressed: {
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  menuIconBox: {
    width: 24,
    alignItems: 'center',
  },
  menuItemText: {
    color: '#E2E8F0',
    fontSize: 15,
    fontWeight: '500',
  },
  menuBadge: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  menuBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  logoutContainer: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.05)',
    marginBottom: 20,
  },
});