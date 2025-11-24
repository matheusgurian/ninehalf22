import { Ionicons } from '@expo/vector-icons';
import { onValue, push, ref, remove, set, update } from "firebase/database";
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
  TextInput,
  View,
} from "react-native";
import { DarkButton, DarkInput } from "../components/common/DarkUI";
import { auth, database } from "../services/connectionFirebase";
import { Lote, Tanque } from "../types/global";

const ADMIN_PASSWORD = 'admin123'; 

// --- TIPOS LOCAIS ---
type Vitrine = Tanque & {
  currentLoad?: number;   // Pares ocupados
  occupancyRate?: number; // % de Ocupação
};

type FormState = {
  name: string;
  location: string;
  capacidade: string;
};

type VitrineFormProps = {
  formState: FormState;
  onFormChange: (field: keyof FormState, value: string) => void;
  onFormSubmit?: () => void;
};

type FilterType = 'todos' | 'livre' | 'cheio';

// --- COMPONENTES ---
const VitrineForm = memo(({ formState, onFormChange, onFormSubmit }: VitrineFormProps) => {
  return (
    <View style={styles.formContainer}>
      <DarkInput
        label="Nome do Espaço *"
        value={formState.name}
        onChangeText={(v) => onFormChange('name', v)}
        placeholder="Ex: Vitrine Principal, Estoque A"
        icon="grid-outline"
      />

      <DarkInput
        label="Localização na Loja *"
        value={formState.location}
        onChangeText={(v) => onFormChange('location', v)}
        placeholder="Ex: Parede Norte, Depósito 1"
        icon="location-outline"
      />

      <View>
        <DarkInput
          label="Capacidade Máxima (Pares) *"
          value={formState.capacidade}
          onChangeText={(v) => onFormChange('capacidade', v)}
          placeholder="Ex: 50"
          keyboardType="numeric"
          icon="layers-outline"
          style={{marginBottom: 4}}
        />
        <Text style={styles.helperText}>
          Define o limite para a barra de ocupação.
        </Text>
      </View>
    </View>
  );
});

const VitrineCard = memo(({ item, onEdit, onDelete }: { item: Vitrine, onEdit: (v: Vitrine) => void, onDelete: (v: Vitrine) => void }) => {
  const occupancy = item.occupancyRate || 0;
  const isFull = occupancy >= 100;
  const isNearFull = occupancy >= 80 && occupancy < 100;
  
  let statusColor = '#10B981'; // Verde
  let statusLabel = 'DISPONÍVEL';
  
  if (isFull) {
    statusColor = '#EF4444'; // Vermelho
    statusLabel = 'LOTADO';
  } else if (isNearFull) {
    statusColor = '#F59E0B'; // Laranja
    statusLabel = 'OCUPADO';
  }

  return (
    <Pressable style={styles.vitrineCard} onPress={() => onEdit(item)}>
      <View style={[styles.cardGradient, { backgroundColor: statusColor }]} />
      
      <View style={styles.cardHeader}>
        <View style={styles.iconContainer}>
          <View style={[styles.iconBg, { backgroundColor: statusColor + '20' }]}>
            <Ionicons name="grid" size={24} color={statusColor} />
          </View>
        </View>
        
        <View style={styles.titleSection}>
          <Text style={styles.cardTitle} numberOfLines={1}>{item.name}</Text>
          <View style={styles.locationRow}>
            <Ionicons name="location-sharp" size={12} color="#64748B" />
            <Text style={styles.cardLocation} numberOfLines={1}>{item.location}</Text>
          </View>
        </View>
        
        <View style={[styles.statusBadge, { backgroundColor: statusColor + '15' }]}>
          <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
        </View>
      </View>

      <View style={styles.capacitySection}>
        <View style={styles.capacityLabels}>
          <Text style={styles.capacityLabel}>Ocupação</Text>
          <Text style={styles.capacityValue}>
            <Text style={{color: '#fff', fontWeight: 'bold'}}>{item.currentLoad || 0}</Text>
            <Text style={{color: '#64748B'}}> / {item.volume} pares</Text>
          </Text>
        </View>
        
        <View style={styles.progressBarBg}>
          <View 
            style={[
              styles.progressBarFill, 
              { 
                width: `${Math.min(occupancy, 100)}%`,
                backgroundColor: statusColor 
              }
            ]} 
          />
        </View>
      </View>

      <View style={styles.cardActions}>
        <Pressable style={styles.actionButton} onPress={() => onEdit(item)}>
          <Text style={styles.editActionText}>Gerenciar</Text>
          <Ionicons name="settings-outline" size={16} color="#F59E0B" />
        </Pressable>

        <View style={styles.dividerVertical} />

        <Pressable style={styles.actionButton} onPress={() => onDelete(item)}>
          <Text style={styles.deleteActionText}>Remover</Text>
          <Ionicons name="trash-outline" size={16} color="#EF4444" />
        </Pressable>
      </View>
    </Pressable>
  );
});

// --- TELA PRINCIPAL ---
export default function TanquesScreen() {
  const [vitrines, setVitrines] = useState<Vitrine[]>([]);
  const [filteredVitrines, setFilteredVitrines] = useState<Vitrine[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<FilterType>('todos');
  const [loading, setLoading] = useState(true);
  
  const user = auth.currentUser;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Modais
  const [isAddModalVisible, setIsAddModalVisible] = useState(false);
  const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);
  
  const [currentVitrine, setCurrentVitrine] = useState<Vitrine | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [formState, setFormState] = useState<FormState>({
    name: '', location: '', capacidade: ''
  });
  const [isSaving, setIsSaving] = useState(false);

  // Carregar Dados e Calcular Ocupação
  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    
    setLoading(true);
    
    const tanksRef = ref(database, `users/${user.uid}/tanks`);
    const lotsRef = ref(database, `users/${user.uid}/lots`);

    let activeLoads: Record<string, number> = {};
    
    const unsubLots = onValue(lotsRef, (snapshot) => {
      activeLoads = {};
      if (snapshot.exists()) {
        const data = snapshot.val();
        const drops = Object.values(data) as Lote[];
        
        drops.forEach((lote) => {
          if (lote.status === 'ativo' && lote.tanqueId) {
            const qtd = Number(lote.quantidade) || 0;
            activeLoads[lote.tanqueId] = (activeLoads[lote.tanqueId] || 0) + qtd;
          }
        });
      }
      
      if (vitrines.length > 0) {
        const updated = vitrines.map(v => ({
          ...v,
          currentLoad: activeLoads[v.id] || 0,
          occupancyRate: v.volume > 0 ? ((activeLoads[v.id] || 0) / v.volume) * 100 : 0
        }));
        setVitrines(updated);
      }
    }, (error) => {
        console.error("Erro lotes:", error);
        setLoading(false);
    });

    const unsubTanks = onValue(tanksRef, (snapshot) => {
      const data = snapshot.val();
      const rawVitrines = data ? Object.keys(data).map(k => ({ id: k, ...data[k] })) : [];
      
      const processedVitrines = rawVitrines.map((v: any) => {
        const load = activeLoads[v.id] || 0;
        const cap = Number(v.volume) || 1; 
        return {
          ...v,
          volume: cap,
          currentLoad: load,
          occupancyRate: (load / cap) * 100
        } as Vitrine;
      });

      setVitrines(processedVitrines);
      setLoading(false);
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }).start();
    }, (error) => {
        console.error("Erro tanks:", error);
        setLoading(false);
    });
    
    return () => { unsubTanks(); unsubLots(); };
  }, [user]);

  // Filtros
  useEffect(() => {
    let result = vitrines;

    if (filterType === 'cheio') {
      result = result.filter(v => (v.occupancyRate || 0) >= 80);
    } else if (filterType === 'livre') {
      result = result.filter(v => (v.occupancyRate || 0) < 80);
    }

    if (searchQuery.trim()) {
      const lower = searchQuery.toLowerCase();
      result = result.filter(v =>
        v.name.toLowerCase().includes(lower) ||
        v.location.toLowerCase().includes(lower)
      );
    }

    setFilteredVitrines(result);
  }, [vitrines, filterType, searchQuery]);

  const openAddModal = () => {
    setCurrentVitrine(null);
    setFormState({ name: '', location: '', capacidade: '' });
    setIsAddModalVisible(true);
  };

  const openEditModal = (vitrine: Vitrine) => {
    setCurrentVitrine(vitrine);
    setFormState({
      name: vitrine.name,
      location: vitrine.location,
      capacidade: vitrine.volume.toString(),
    });
    setIsAddModalVisible(true);
  };

  const handleSave = async () => {
    const { name, location, capacidade } = formState;
    if (!name.trim() || !location.trim() || !capacidade) {
      return Alert.alert("Atenção", "Preencha todos os campos.");
    }
    if (!user) return;

    setIsSaving(true);
    const cap = Number(capacidade);

    if (isNaN(cap) || cap <= 0) {
      setIsSaving(false);
      return Alert.alert("Erro", "Capacidade deve ser um número válido.");
    }

    const vitrineData = {
      name,
      location,
      volume: cap,
      updatedAt: new Date().toISOString(),
      comprimento: 0, largura: 0, profundidade: 0
    };

    try {
      if (currentVitrine) {
        await update(ref(database, `users/${user.uid}/tanks/${currentVitrine.id}`), vitrineData);
        Alert.alert("Sucesso", "Espaço atualizado!");
      } else {
        const newRef = push(ref(database, `users/${user.uid}/tanks`));
        await set(newRef, { ...vitrineData, createdAt: new Date().toISOString() });
        Alert.alert("Sucesso", "Novo espaço criado!");
      }
      setIsAddModalVisible(false);
    } catch (error) {
      Alert.alert("Erro", "Ocorreu um erro ao salvar.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (passwordInput !== ADMIN_PASSWORD) {
      return Alert.alert("Acesso Negado", "Senha incorreta.");
    }
    if (!user || !currentVitrine) return;
    
    if ((currentVitrine.currentLoad || 0) > 0) {
      return Alert.alert("Ação Bloqueada", "Esta vitrine possui produtos alocados. Remova ou mova os drops antes de excluir.");
    }

    try {
      await remove(ref(database, `users/${user.uid}/tanks/${currentVitrine.id}`));
      Alert.alert("Sucesso", "Espaço removido.");
      setIsDeleteModalVisible(false);
      setPasswordInput('');
    } catch (error) {
      Alert.alert("Erro", "Não foi possível excluir.");
    }
  };

  const renderItem: ListRenderItem<Vitrine> = ({ item }) => (
    <VitrineCard 
      item={item} 
      onEdit={openEditModal} 
      onDelete={(v) => { setCurrentVitrine(v); setIsDeleteModalVisible(true); }} 
    />
  );

  // SE NÃO TIVER USUÁRIO
  if (!user) {
    return (
      <View style={styles.loadingContainer}>
         <Ionicons name="alert-circle-outline" size={48} color="#F59E0B" />
         <Text style={{color: '#94A3B8', marginTop: 10, fontSize: 16}}>Sessão expirada.</Text>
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
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Vitrines & Locais</Text>
            <Text style={styles.subtitle}>Mapa de Armazenamento</Text>
          </View>
          <Pressable style={styles.addButton} onPress={openAddModal}>
            <Ionicons name="add" size={24} color="#fff" />
          </Pressable>
        </View>

        {/* Search & Filter */}
        <View style={styles.controlsContainer}>
          <View style={styles.searchBar}>
            <Ionicons name="search" size={20} color="#64748B" />
            <TextInput 
              style={styles.searchInput} 
              placeholder="Buscar local..." 
              placeholderTextColor="#64748B"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
          
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom: 10}}>
            {(['todos', 'livre', 'cheio'] as FilterType[]).map(type => (
              <Pressable 
                key={type} 
                style={[styles.filterChip, filterType === type && styles.activeChip]}
                onPress={() => setFilterType(type)}
              >
                <Text style={[styles.chipText, filterType === type && styles.activeChipText]}>
                  {type === 'todos' ? 'Todos' : type === 'livre' ? 'Disponíveis' : 'Lotados'}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Lista */}
        {loading ? (
          <ActivityIndicator size="large" color="#0EA5E9" style={{marginTop: 40}} />
        ) : (
          <FlatList
            data={filteredVitrines}
            renderItem={renderItem}
            keyExtractor={item => item.id}
            contentContainerStyle={styles.listContainer}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Ionicons name="grid-outline" size={56} color="rgba(255,255,255,0.2)" />
                <Text style={styles.emptyText}>Nenhum espaço cadastrado.</Text>
                
                {/* BOTÃO DE CRIAR PRIMEIRO ESPAÇO */}
                <Pressable style={styles.emptyButton} onPress={openAddModal}>
                  <Text style={styles.emptyButtonText}>Criar Novo Espaço</Text>
                </Pressable>
              </View>
            }
          />
        )}
      </Animated.View>

      {/* MODAL ADD/EDIT */}
      <Modal visible={isAddModalVisible} animationType="slide" onRequestClose={() => setIsAddModalVisible(false)}>
        <View style={styles.modalBackground}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{currentVitrine ? 'Editar Espaço' : 'Novo Espaço'}</Text>
              <Pressable onPress={() => setIsAddModalVisible(false)} style={styles.closeButton}>
                <Ionicons name="close" size={24} color="#fff" />
              </Pressable>
            </View>
            
            <ScrollView contentContainerStyle={{padding: 20}}>
              <VitrineForm 
                formState={formState} 
                onFormChange={(f, v) => setFormState(prev => ({...prev, [f]: v}))} 
                onFormSubmit={handleSave}
              />
              
              <DarkButton 
                title={currentVitrine ? 'Salvar Alterações' : 'Criar Espaço'} 
                onPress={handleSave}
                loading={isSaving}
                icon="save-outline"
                style={{marginTop: 20}}
              />
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* MODAL DELETE */}
      <Modal visible={isDeleteModalVisible} transparent animationType="fade" onRequestClose={() => setIsDeleteModalVisible(false)}>
        <View style={styles.deleteModalOverlay}>
          <View style={styles.deleteModalContent}>
            <View style={styles.deleteHeader}>
              <Ionicons name="warning-outline" size={32} color="#EF4444" />
              <Text style={styles.deleteTitle}>Remover Espaço</Text>
            </View>
            <Text style={styles.deleteText}>
              Confirme a senha administrativa para remover "{currentVitrine?.name}".
            </Text>
            
            <DarkInput
              label="Senha Admin"
              value={passwordInput}
              onChangeText={setPasswordInput}
              placeholder="Senha"
              secureTextEntry
              style={{marginBottom: 20}}
            />

            <View style={styles.deleteActions}>
              <DarkButton 
                title="Cancelar" 
                onPress={() => setIsDeleteModalVisible(false)} 
                variant="secondary" 
                style={{flex: 1}} 
              />
              <DarkButton 
                title="Confirmar" 
                onPress={handleDelete} 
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
  container: { flex: 1, paddingTop: StatusBar.currentHeight || 40 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0A0F1E' },
  
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20 },
  title: { fontSize: 24, fontWeight: '900', color: '#fff', letterSpacing: 0.5 },
  subtitle: { fontSize: 14, color: '#94A3B8', marginTop: 2, fontWeight: '500' },
  addButton: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#0EA5E9', justifyContent: 'center', alignItems: 'center' },

  controlsContainer: { paddingHorizontal: 20 },
  searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1E293B', borderRadius: 12, paddingHorizontal: 12, height: 46, marginBottom: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  searchInput: { flex: 1, marginLeft: 10, color: '#fff', fontSize: 14 },
  filterChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.05)', marginRight: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  activeChip: { backgroundColor: '#0EA5E9', borderColor: '#0EA5E9' },
  chipText: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  activeChipText: { color: '#fff' },

  listContainer: { padding: 20, paddingBottom: 80 },
  emptyState: { alignItems: 'center', marginTop: 60 },
  emptyText: { color: '#64748B', marginTop: 16, fontSize: 16, textAlign: 'center', marginBottom: 20 },
  emptyButton: { backgroundColor: 'rgba(14, 165, 233, 0.15)', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12 },
  emptyButtonText: { color: '#0EA5E9', fontWeight: '700' },

  // CARD
  vitrineCard: { backgroundColor: '#1E293B', borderRadius: 16, marginBottom: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)', overflow: 'hidden' },
  cardGradient: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  cardHeader: { flexDirection: 'row', padding: 16, alignItems: 'center' },
  iconContainer: { marginRight: 12 },
  iconBg: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  titleSection: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#fff' },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  cardLocation: { fontSize: 12, color: '#94A3B8' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  statusText: { fontSize: 10, fontWeight: '800' },
  
  capacitySection: { paddingHorizontal: 16, paddingBottom: 16 },
  capacityLabels: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  capacityLabel: { fontSize: 12, color: '#94A3B8', fontWeight: '600' },
  capacityValue: { fontSize: 12 },
  progressBarBg: { height: 6, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 3, overflow: 'hidden' },
  progressBarFill: { height: '100%', borderRadius: 3 },

  cardActions: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)' },
  actionButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 12, gap: 6 },
  dividerVertical: { width: 1, backgroundColor: 'rgba(255,255,255,0.05)' },
  editActionText: { color: '#F59E0B', fontWeight: '600', fontSize: 13 },
  deleteActionText: { color: '#EF4444', fontWeight: '600', fontSize: 13 },

  // FORM
  modalBackground: { flex: 1, backgroundColor: '#0F172A' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)', paddingTop: (Platform.OS === 'android' ? 40 : 40) + 10 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#fff' },
  closeButton: { padding: 4 },
  formContainer: { gap: 0 }, // Gap gerenciado pelo DarkInput
  helperText: { fontSize: 11, color: '#64748B', marginTop: 4, marginLeft: 4 },
  
  // DELETE MODAL
  deleteModalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.8)', padding: 20 },
  deleteModalContent: { width: '100%', maxWidth: 400, backgroundColor: '#1E293B', borderRadius: 20, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  deleteHeader: { alignItems: 'center', marginBottom: 16 },
  deleteTitle: { fontSize: 18, fontWeight: 'bold', color: '#fff', marginTop: 8 },
  deleteText: { color: '#94A3B8', textAlign: 'center', marginBottom: 20 },
  deleteActions: { flexDirection: 'row', gap: 12, width: '100%' },
});