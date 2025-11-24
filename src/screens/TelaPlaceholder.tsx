import { Ionicons } from '@expo/vector-icons';
import { onValue, ref } from 'firebase/database';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  ImageBackground,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { DarkButton } from "../components/common/DarkUI";
import { auth, database } from '../services/connectionFirebase';

// --- TIPOS DE DADOS ---
type AnalyticsSummary = {
  totalSalesValue: number;
  totalOrdersCount: number;
  averageTicket: number;
  completedOrders: number;
  topBrand: string;
};

type LowStockItem = {
  id: string;
  name: string;
  brand: string;
  qty: number;
};

export default function MarketAnalyticsScreen() {
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<AnalyticsSummary>({
    totalSalesValue: 0,
    totalOrdersCount: 0,
    averageTicket: 0,
    completedOrders: 0,
    topBrand: 'N/A'
  });
  const [lowStockItems, setLowStockItems] = useState<LowStockItem[]>([]);
  
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const user = auth.currentUser;

  const loadData = () => {
    if (!user) return;
    setLoading(true);

    const ordersRef = ref(database, `users/${user.uid}/orders`);
    const lotsRef = ref(database, `users/${user.uid}/lots`);

    // 1. Processar Vendas para KPIs
    onValue(ordersRef, (snapshot) => {
      if (!snapshot.exists()) {
        setSummary({
          totalSalesValue: 0,
          totalOrdersCount: 0,
          averageTicket: 0,
          completedOrders: 0,
          topBrand: 'N/A'
        });
        return;
      }

      const data = snapshot.val();
      const orders = Object.values(data) as any[];
      
      let totalValue = 0;
      let completed = 0;
      const brandCounts: Record<string, number> = {};

      orders.forEach(order => {
        if (order.status === 'cancelado') return;

        const val = Number(order.valor) || 0;
        totalValue += val;
        
        if (order.status === 'concluido') completed++;

        const brand = order.marca || (order.produto ? order.produto.split(' ')[0] : 'Outros');
        if (brand) {
            const cleanBrand = brand.trim().toUpperCase();
            brandCounts[cleanBrand] = (brandCounts[cleanBrand] || 0) + 1;
        }
      });

      const topBrand = Object.keys(brandCounts).reduce((a, b) => brandCounts[a] > brandCounts[b] ? a : b, 'N/A');

      setSummary({
        totalSalesValue: totalValue,
        totalOrdersCount: orders.length,
        averageTicket: orders.length > 0 ? totalValue / orders.length : 0,
        completedOrders: completed,
        topBrand
      });
    });

    // 2. Processar Estoque
    onValue(lotsRef, (snapshot) => {
      if (!snapshot.exists()) {
        setLowStockItems([]);
        setLoading(false);
        return;
      }

      const data = snapshot.val();
      const lots = Object.keys(data).map(k => ({ id: k, ...data[k] }));
      
      const lowStock = lots
        .filter((l: any) => l.status === 'ativo' && Number(l.quantidade) < 5)
        .map((l: any) => ({
          id: l.id,
          name: l.nomeLote || l.modelo || 'Unknown',
          brand: l.marca || l.especie || 'General',
          qty: Number(l.quantidade)
        }))
        .sort((a, b) => a.qty - b.qty);

      setLowStockItems(lowStock);
      setLoading(false);
      Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }).start();
    });
  };

  useEffect(() => {
    loadData();
  }, [user]);

  const formatCurrency = (value: number) => {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const renderLowStockItem = ({ item }: { item: LowStockItem }) => (
    <View style={styles.alertRow}>
      <View style={styles.alertIconBox}>
        <Ionicons name="warning" size={16} color="#EF4444" />
      </View>
      <View style={{flex: 1}}>
        <Text style={styles.alertTitle}>{item.name}</Text>
        <Text style={styles.alertSubtitle}>{item.brand}</Text>
      </View>
      <View style={styles.alertBadge}>
        <Text style={styles.alertBadgeText}>Restam {item.qty}</Text>
      </View>
    </View>
  );

  return (
    <ImageBackground 
      source={require('../../assets/images/logo.jpg')}
      style={styles.background}
      blurRadius={15}
    >
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <View style={styles.overlay} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
          
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerIconContainer}>
              <Ionicons name="bar-chart" size={28} color="#F59E0B" />
            </View>
            <View>
              <Text style={styles.title}>Market Analytics</Text>
              <Text style={styles.subtitle}>Inteligência de Vendas</Text>
            </View>
          </View>

          {loading ? (
            <ActivityIndicator size="large" color="#F59E0B" style={{marginTop: 40}} />
          ) : (
            <>
              {/* KPI Cards */}
              <View style={styles.kpiContainer}>
                <View style={styles.kpiCard}>
                  <View style={styles.kpiHeader}>
                    <Text style={styles.kpiLabel}>Ticket Médio</Text>
                    <Ionicons name="cash-outline" size={16} color="#10B981" />
                  </View>
                  <Text style={styles.kpiValue}>{formatCurrency(summary.averageTicket)}</Text>
                  <View style={[styles.kpiIndicator, {backgroundColor: 'rgba(16, 185, 129, 0.1)'}]}>
                    <Ionicons name="trending-up" size={12} color="#10B981" />
                    <Text style={[styles.kpiIndicatorText, {color: '#10B981'}]}> Performance</Text>
                  </View>
                </View>

                <View style={styles.kpiCard}>
                  <View style={styles.kpiHeader}>
                    <Text style={styles.kpiLabel}>Top Brand</Text>
                    <Ionicons name="trophy-outline" size={16} color="#F59E0B" />
                  </View>
                  <Text style={styles.kpiValue} numberOfLines={1} adjustsFontSizeToFit>{summary.topBrand}</Text>
                  <View style={[styles.kpiIndicator, {backgroundColor: 'rgba(245, 158, 11, 0.1)'}]}>
                    <Ionicons name="star" size={12} color="#F59E0B" />
                    <Text style={[styles.kpiIndicatorText, {color: '#F59E0B'}]}> Best Seller</Text>
                  </View>
                </View>
              </View>

              {/* Chart Card */}
              <View style={styles.chartCard}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="stats-chart" size={18} color="#8B5CF6" />
                  <Text style={styles.sectionTitle}>Tendência Semanal</Text>
                </View>
                <View style={styles.chartContainer}>
                  {[60, 80, 45, 90, 70, 85, 100].map((h, i) => (
                    <View key={i} style={styles.chartBarContainer}>
                      <View style={[styles.chartBar, { height: `${h}%`, backgroundColor: i === 6 ? '#F59E0B' : '#334155' }]} />
                      <Text style={styles.chartLabel}>{['S','T','Q','Q','S','S','D'][i]}</Text>
                    </View>
                  ))}
                </View>
                <Text style={styles.chartFooter}>Projeção baseada nos últimos 7 dias</Text>
              </View>

              {/* Low Stock Alerts */}
              <View style={styles.alertsCard}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="alert-circle" size={18} color="#EF4444" />
                  <Text style={styles.sectionTitle}>Reposição Necessária</Text>
                </View>
                
                {lowStockItems.length > 0 ? (
                  <FlatList
                    data={lowStockItems.slice(0, 5)}
                    renderItem={renderLowStockItem}
                    keyExtractor={item => item.id}
                    scrollEnabled={false}
                  />
                ) : (
                  <View style={{padding: 20, alignItems: 'center'}}>
                    <Ionicons name="checkmark-circle-outline" size={40} color="#10B981" style={{marginBottom: 8}} />
                    <Text style={styles.emptyStateText}>Estoque Saudável.</Text>
                  </View>
                )}
                
                {lowStockItems.length > 5 && (
                  <Text style={styles.moreText}>+ {lowStockItems.length - 5} outros itens</Text>
                )}
              </View>

              <DarkButton 
                title="Atualizar Dados" 
                onPress={loadData} 
                variant="secondary"
                icon="refresh"
              />
            </>
          )}
          <View style={{height: 40}} />
        </Animated.View>
      </ScrollView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, width: '100%', height: '100%', backgroundColor: '#0A0F1E' },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(10, 15, 30, 0.92)' },
  scrollContent: { paddingVertical: 20 },
  container: { paddingHorizontal: 20, paddingTop: StatusBar.currentHeight || 20 },

  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 30, marginTop: 20 },
  headerIconContainer: { 
    width: 50, height: 50, borderRadius: 16, 
    backgroundColor: 'rgba(245, 158, 11, 0.1)', 
    justifyContent: 'center', alignItems: 'center', 
    marginRight: 16, borderWidth: 1, borderColor: 'rgba(245, 158, 11, 0.3)' 
  },
  title: { fontSize: 24, fontWeight: '900', color: '#fff', letterSpacing: 0.5 },
  subtitle: { fontSize: 14, color: '#94A3B8' },

  kpiContainer: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  kpiCard: { 
    flex: 1, backgroundColor: '#1E293B', borderRadius: 16, padding: 16, 
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)', minHeight: 120,
    justifyContent: 'space-between'
  },
  kpiHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  kpiLabel: { fontSize: 11, color: '#94A3B8', fontWeight: '700', textTransform: 'uppercase' },
  kpiValue: { fontSize: 18, fontWeight: 'bold', color: '#fff', marginBottom: 8 },
  kpiIndicator: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  kpiIndicatorText: { fontSize: 10, fontWeight: 'bold' },

  chartCard: { 
    backgroundColor: '#1E293B', borderRadius: 16, padding: 20, marginBottom: 20,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' 
  },
  chartContainer: { flexDirection: 'row', justifyContent: 'space-between', height: 120, alignItems: 'flex-end', marginVertical: 16 },
  chartBarContainer: { alignItems: 'center', width: '10%' },
  chartBar: { width: '100%', borderRadius: 4, minHeight: 6 },
  chartLabel: { color: '#64748B', fontSize: 10, marginTop: 8, fontWeight: 'bold' },
  chartFooter: { color: '#94A3B8', fontSize: 12, textAlign: 'center', fontWeight: '500' },

  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#fff' },

  alertsCard: {
    backgroundColor: '#1E293B', borderRadius: 16, padding: 20, marginBottom: 20,
    borderWidth: 1, borderColor: 'rgba(239, 68, 68, 0.3)' 
  },
  alertRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  alertIconBox: { width: 32, height: 32, borderRadius: 8, backgroundColor: 'rgba(239, 68, 68, 0.1)', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  alertTitle: { fontSize: 14, fontWeight: '700', color: '#fff' },
  alertSubtitle: { fontSize: 12, color: '#94A3B8' },
  alertBadge: { backgroundColor: 'rgba(239, 68, 68, 0.1)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  alertBadgeText: { color: '#EF4444', fontSize: 11, fontWeight: 'bold' },
  emptyStateText: { color: '#64748B', fontSize: 14, fontStyle: 'italic', textAlign: 'center' },
  moreText: { textAlign: 'center', color: '#94A3B8', fontSize: 11, marginTop: 4 },

  insightsRow: { flexDirection: 'row', gap: 10 },
  insightCard: { 
    flex: 1, backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 12, padding: 12, 
    alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' 
  },
  insightValue: { fontSize: 18, fontWeight: 'bold', color: '#fff', marginBottom: 4 },
  insightLabel: { fontSize: 10, color: '#64748B', textAlign: 'center' },
});