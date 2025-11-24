import { Ionicons } from '@expo/vector-icons';
import { onValue, push, ref, remove, set, update } from "firebase/database";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  ImageBackground,
  KeyboardAvoidingView,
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
import { Lote, Pedido } from "../../app/(tabs)";
import { DarkButton, DarkInput, DarkSelect } from "../components/common/DarkUI";
import { auth, database } from "../services/connectionFirebase";

const ADMIN_PASSWORD = 'admin123';
const STATUS_CHANGE_PASSWORD = 'mudar123';

// --- TIPOS ---
type SneakerDrop = Lote & {
  marca?: string;
  modelo?: string;
  cor?: string;
  precoVenda?: number; 
};

type OrderItem = {
  id: string;
  modelo: string;
  marca: string;
  tamanho: string;
  preco: number;
  quantidade: number;
};

type ExtendedPedido = Pedido & {
  items?: OrderItem[]; 
  loteId?: string;
};

type StatusType = 'pendente' | 'processando' | 'concluido' | 'cancelado';
type FilterType = 'todos' | StatusType;
type PriorityType = 'baixa' | 'media' | 'alta';

type FormState = {
  cliente: string;
  produto: string;
  quantidade: string;
  precoKg: string;
  valorTotal: string;
  dataEntrega: string;
  telefoneCliente: string;
  enderecoEntrega: string;
  observacoes: string;
};

// --- COMPONENTES MEMOIZADOS ---

// 1. Card de Pedido
const OrderCard = memo(({ item, onViewDetails, onChangeStatus, onDelete }: { 
  item: ExtendedPedido, 
  onViewDetails: (order: ExtendedPedido) => void,
  onChangeStatus: (order: ExtendedPedido) => void,
  onDelete: (order: ExtendedPedido) => void 
}) => {
  
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pendente': return { color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.15)', label: 'PENDENTE' };
      case 'processando': return { color: '#0EA5E9', bg: 'rgba(14, 165, 233, 0.15)', label: 'ENVIADO' };
      case 'concluido': return { color: '#10B981', bg: 'rgba(16, 185, 129, 0.15)', label: 'ENTREGUE' };
      case 'cancelado': return { color: '#EF4444', bg: 'rgba(239, 68, 68, 0.15)', label: 'CANCELADO' };
      default: return { color: '#64748B', bg: 'rgba(100, 116, 139, 0.15)', label: status };
    }
  };

  const getPriorityConfig = (p?: string) => {
    switch(p) {
        case 'baixa': return { color: '#94A3B8', bg: 'rgba(148,163,184,0.1)', label: 'STD' };
        case 'alta': return { color: '#F59E0B', bg: 'rgba(245,158,11,0.1)', label: 'VIP' };
        default: return { color: '#0EA5E9', bg: 'rgba(14,165,233,0.1)', label: 'REG' };
    }
  };

  const statusInfo = getStatusColor(item.status);
  const priorityInfo = getPriorityConfig(item.prioridade);
  const formattedDate = new Date(item.timestamp).toLocaleDateString('pt-BR');
  const formattedValue = item.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const productDisplay = item.items && item.items.length > 0
    ? `${item.items.length} modelo(s) • ${item.quantidade} par(es)`
    : item.produto;

  return (
    <Pressable style={styles.card} onPress={() => onViewDetails(item)}>
      <View style={styles.cardTop}>
        <View style={[styles.badge, { backgroundColor: statusInfo.bg }]}>
          <Text style={[styles.badgeText, { color: statusInfo.color }]}>{statusInfo.label}</Text>
        </View>
        <View style={[styles.priorityBadge, { backgroundColor: priorityInfo.bg }]}>
            <Text style={[styles.priorityText, { color: priorityInfo.color }]}>{priorityInfo.label}</Text>
        </View>
      </View>

      <View style={styles.cardMain}>
        <View style={styles.iconBox}>
          <Ionicons name="receipt-outline" size={24} color="#0EA5E9" />
        </View>
        <View style={{flex: 1}}>
          <Text style={styles.clientName}>{item.cliente}</Text>
          <Text style={styles.productText} numberOfLines={1}>{productDisplay}</Text>
          <Text style={styles.dateText}>{formattedDate}</Text>
        </View>
      </View>

      <View style={styles.cardFooter}>
        <Text style={styles.totalValue}>{formattedValue}</Text>
        <View style={styles.actionButtons}>
          <Pressable style={styles.iconBtn} onPress={(e) => { e.stopPropagation(); onChangeStatus(item); }}>
            <Ionicons name="swap-horizontal" size={18} color="#F59E0B" />
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={(e) => { e.stopPropagation(); onDelete(item); }}>
            <Ionicons name="trash-outline" size={18} color="#EF4444" />
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
});

// 2. Componente do Formulário
const PedidoForm = memo(({ 
  formState, 
  onFormChange, 
  onCalculateTotal,
  onSelectDrop,
  selectedDrop,
  isMultiItem 
}: { 
  formState: FormState; 
  onFormChange: (field: keyof FormState, value: string) => void;
  onCalculateTotal: () => void;
  onSelectDrop: () => void;
  selectedDrop: SneakerDrop | null;
  isMultiItem: boolean;
}) => {
  return (
    <ScrollView style={styles.formContainer} showsVerticalScrollIndicator={false}>
      
      {!isMultiItem && (
        <DarkSelect 
          label="Origem do Produto (Estoque)"
          value={selectedDrop ? (selectedDrop.modelo || selectedDrop.nomeLote) : ""}
          subValue={selectedDrop ? `Disp: ${selectedDrop.quantidade} pares • ${selectedDrop.cor}` : "Selecionar do Estoque (Opcional)"}
          placeholder="Selecionar Drop"
          icon="cube-outline"
          onPress={onSelectDrop}
        />
      )}

      {isMultiItem && (
        <View style={styles.infoBox}>
          <Ionicons name="information-circle-outline" size={20} color="#0EA5E9" />
          <Text style={styles.infoBoxText}>
            Pedido complexo (Carrinho). Edição de produtos restrita.
          </Text>
        </View>
      )}

      <DarkInput 
        label="Cliente *"
        value={formState.cliente}
        onChangeText={v => onFormChange('cliente', v)}
        placeholder="Nome do comprador"
        icon="person-outline"
      />

      <DarkInput 
        label="Contato / WhatsApp"
        value={formState.telefoneCliente}
        onChangeText={v => onFormChange('telefoneCliente', v)}
        placeholder="(00) 00000-0000"
        keyboardType="phone-pad"
        icon="logo-whatsapp"
      />

      <DarkInput 
        label="Descrição do Item *"
        value={formState.produto}
        onChangeText={v => onFormChange('produto', v)}
        placeholder="Ex: Nike Dunk Low Panda"
        icon="pricetag-outline"
        editable={!selectedDrop && !isMultiItem}
      />

      <View style={styles.rowInputs}>
        <View style={{flex: 1, marginRight: 8}}>
          <DarkInput 
            label="Qtd. Pares *"
            value={formState.quantidade}
            onChangeText={v => { onFormChange('quantidade', v); onCalculateTotal(); }}
            placeholder="1"
            keyboardType="numeric"
            editable={!isMultiItem}
            icon="layers-outline"
          />
        </View>
        <View style={{flex: 1, marginLeft: 8}}>
          <DarkInput 
            label="Valor Unit. (R$) *"
            value={formState.precoKg}
            onChangeText={v => { onFormChange('precoKg', v); onCalculateTotal(); }}
            placeholder="0.00"
            keyboardType="numeric"
            editable={!isMultiItem}
            icon="cash-outline"
          />
        </View>
      </View>

      <View style={styles.totalContainer}>
        <Text style={styles.totalLabel}>Total do Pedido</Text>
        <Text style={styles.totalValue}>R$ {formState.valorTotal}</Text>
      </View>

      <DarkInput 
        label="Data Entrega / Envio *"
        value={formState.dataEntrega}
        onChangeText={v => onFormChange('dataEntrega', v)}
        placeholder="DD/MM/AAAA"
        icon="calendar-outline"
      />

      <DarkInput 
        label="Endereço de Entrega"
        value={formState.enderecoEntrega}
        onChangeText={v => onFormChange('enderecoEntrega', v)}
        placeholder="Rua, Número, Bairro, Cidade"
        icon="map-outline"
      />

      <DarkInput 
        label="Observações"
        value={formState.observacoes}
        onChangeText={v => onFormChange('observacoes', v)}
        placeholder="Instruções especiais..."
        multiline
        numberOfLines={3}
        icon="document-text-outline"
      />
    </ScrollView>
  );
});

// --- TELA PRINCIPAL ---
export default function PedidosScreen() {
  const [orders, setOrders] = useState<ExtendedPedido[]>([]);
  const [lotes, setLotes] = useState<SneakerDrop[]>([]);
  const [filteredOrders, setFilteredOrders] = useState<ExtendedPedido[]>([]);
  const [filterType, setFilterType] = useState<FilterType>('todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const user = auth.currentUser;

  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Modais
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isDropModalVisible, setIsDropModalVisible] = useState(false);
  const [isDetailsVisible, setIsDetailsVisible] = useState(false);
  const [isStatusVisible, setIsStatusVisible] = useState(false);
  const [isDeleteVisible, setIsDeleteVisible] = useState(false);
  
  // Estados
  const [currentPedido, setCurrentPedido] = useState<ExtendedPedido | null>(null);
  const [selectedDrop, setSelectedDrop] = useState<SneakerDrop | null>(null);
  
  // Controle
  const [passwordInput, setPasswordInput] = useState('');
  const [statusPasswordInput, setStatusPasswordInput] = useState('');
  const [newStatus, setNewStatus] = useState<StatusType>('pendente');
  const [isSaving, setIsSaving] = useState(false);
  
  const [prioridade, setPrioridade] = useState<PriorityType>('media');

  const [formState, setFormState] = useState<FormState>({
    cliente: '', produto: '', quantidade: '', precoKg: '',
    valorTotal: '0.00', dataEntrega: '', telefoneCliente: '',
    enderecoEntrega: '', observacoes: ''
  });

  // Carregar Dados
  useEffect(() => {
    if (!user) return;
    setLoading(true);

    const ordersRef = ref(database, `users/${user.uid}/orders`);
    const lotsRef = ref(database, `users/${user.uid}/lots`);

    const unsubOrders = onValue(ordersRef, (snapshot) => {
      const data = snapshot.val();
      const loadedOrders = data ? Object.keys(data).map(k => ({ id: k, ...data[k] })) : [];
      setOrders(loadedOrders.sort((a, b) => b.timestamp - a.timestamp));
      setLoading(false);
      Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }).start();
    });

    const unsubLots = onValue(lotsRef, (snapshot) => {
      const data = snapshot.val();
      const loadedLots = data ? Object.keys(data).map(k => ({ id: k, ...data[k] })) : [];
      setLotes(loadedLots.filter((l: any) => l.status === 'ativo' && Number(l.quantidade) > 0));
    });

    return () => { unsubOrders(); unsubLots(); };
  }, [user]);

  useEffect(() => {
    let result = orders;
    if (filterType !== 'todos') result = result.filter(o => o.status === filterType);
    if (searchQuery) {
      const lower = searchQuery.toLowerCase();
      result = result.filter(o => 
        o.cliente.toLowerCase().includes(lower) || 
        (o.produto && o.produto.toLowerCase().includes(lower))
      );
    }
    setFilteredOrders(result);
  }, [orders, filterType, searchQuery]);

  const calculateTotal = useCallback(() => {
    const qtd = Number(formState.quantidade.replace(',', '.')) || 0;
    const valor = Number(formState.precoKg.replace(',', '.')) || 0;
    setFormState(prev => ({ ...prev, valorTotal: (qtd * valor).toFixed(2) }));
  }, [formState.quantidade, formState.precoKg]);

  const openModal = (pedido: ExtendedPedido | null) => {
    setCurrentPedido(pedido);
    setSelectedDrop(null); 
    
    if (pedido) {
      const precoUnit = pedido.quantidade > 0 ? (pedido.valor / pedido.quantidade).toFixed(2) : '0.00';
      setFormState({
        cliente: pedido.cliente, produto: pedido.produto,
        quantidade: pedido.quantidade.toString(), precoKg: precoUnit,
        valorTotal: pedido.valor.toFixed(2), dataEntrega: pedido.dataEntrega,
        telefoneCliente: pedido.telefoneCliente || '', enderecoEntrega: pedido.enderecoEntrega || '',
        observacoes: pedido.observacoes || ''
      });
      setPrioridade(pedido.prioridade || 'media');
    } else {
      const nextWeek = new Date();
      nextWeek.setDate(nextWeek.getDate() + 7);
      setFormState({ 
        cliente: '', produto: '', quantidade: '', precoKg: '', valorTotal: '0.00',
        dataEntrega: nextWeek.toLocaleDateString('pt-BR'), telefoneCliente: '',
        enderecoEntrega: '', observacoes: ''
      });
      setPrioridade('media');
    }
    setIsModalVisible(true);
  };

  const handleSelectDrop = (drop: SneakerDrop) => {
    setSelectedDrop(drop);
    
    const nomeProduto = `${drop.marca || ''} ${drop.modelo || drop.nomeLote}`.trim();
    const precoSugerido = (drop.precoVenda || drop.pesoInicialMedio || 0).toString();
    const currentQtd = Number(formState.quantidade.replace(',', '.')) || 0;
    const total = (currentQtd * Number(precoSugerido)).toFixed(2);

    setFormState(prev => ({
        ...prev,
        produto: nomeProduto,
        precoKg: precoSugerido,
        valorTotal: total
    }));
    setIsDropModalVisible(false);
  };
  
  const handleFormChange = useCallback((field: keyof FormState, value: string) => {
    setFormState(prev => ({ ...prev, [field]: value }));
  }, []);

  const handleSave = async () => {
    const { cliente, produto, quantidade, precoKg, dataEntrega } = formState;
    if (!cliente || !produto || !quantidade || !precoKg || !dataEntrega) {
      return Alert.alert("Atenção", "Preencha todos os campos obrigatórios (*).");
    }
    if (!user) return;
    setIsSaving(true);

    const qtdNum = Number(quantidade.replace(',', '.'));
    const precoNum = Number(precoKg.replace(',', '.'));

    if (isNaN(qtdNum) || qtdNum <= 0 || isNaN(precoNum) || precoNum < 0) {
      Alert.alert("Erro", "Valores inválidos.");
      setIsSaving(false);
      return;
    }

    if (selectedDrop && !currentPedido) {
      if (qtdNum > selectedDrop.quantidade) {
        Alert.alert("Estoque Insuficiente", `Apenas ${selectedDrop.quantidade} pares disponíveis.`);
        setIsSaving(false);
        return;
      }
    }

    const orderData = {
      cliente, 
      produto, 
      quantidade: qtdNum, 
      valor: qtdNum * precoNum,
      dataEntrega, 
      status: currentPedido?.status || 'pendente',
      prioridade,
      telefoneCliente: formState.telefoneCliente || '',
      enderecoEntrega: formState.enderecoEntrega || '',
      observacoes: formState.observacoes || '',
      timestamp: currentPedido?.timestamp || Date.now(),
      updatedAt: new Date().toISOString(),
      loteId: selectedDrop ? selectedDrop.id : (currentPedido?.loteId || null),
      items: currentPedido?.items || null 
    };

    try {
      if (currentPedido) {
        await update(ref(database, `users/${user.uid}/orders/${currentPedido.id}`), {
          ...orderData, createdAt: currentPedido.createdAt || new Date().toISOString()
        });
        Alert.alert("Sucesso", "Pedido atualizado!");
      } else {
        await set(push(ref(database, `users/${user.uid}/orders`)), {
          ...orderData, createdAt: new Date().toISOString()
        });

        if (selectedDrop) {
          const novaQtd = selectedDrop.quantidade - qtdNum;
          const novoStatus = novaQtd <= 0 ? 'colhido' : selectedDrop.status;
          await update(ref(database, `users/${user.uid}/lots/${selectedDrop.id}`), {
            quantidade: novaQtd, status: novoStatus, updatedAt: new Date().toISOString()
          });
          Alert.alert("Venda Confirmada", "Estoque atualizado automaticamente!");
        } else {
          Alert.alert("Venda Confirmada", "Registro salvo com sucesso!");
        }
      }
      setIsModalVisible(false);
    } catch (e) {
      Alert.alert("Erro", "Falha ao salvar.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateStatus = async (status: StatusType) => {
    if (!user || !currentPedido) return;
    if (statusPasswordInput !== STATUS_CHANGE_PASSWORD) return Alert.alert("Falha", "Senha incorreta.");
    try {
      await update(ref(database, `users/${user.uid}/orders/${currentPedido.id}`), {
        status, updatedAt: new Date().toISOString()
      });
      setIsStatusVisible(false);
      setStatusPasswordInput('');
      Alert.alert("Status Atualizado", `Pedido movido para: ${status.toUpperCase()}`);
    } catch {
      Alert.alert("Erro", "Falha ao atualizar status.");
    }
  };

  const handleDelete = async () => {
    if (passwordInput !== ADMIN_PASSWORD) return Alert.alert("Falha", "Senha incorreta.");
    if (!user || !currentPedido) return;
    try {
      await remove(ref(database, `users/${user.uid}/orders/${currentPedido.id}`));
      setIsDeleteVisible(false);
      setPasswordInput('');
      Alert.alert("Sucesso", "Pedido removido.");
    } catch {
      Alert.alert("Erro", "Falha ao remover.");
    }
  };

  // --- RENDERERS ---
  const renderOrderCard = ({ item }: { item: ExtendedPedido }) => (
    <OrderCard 
      item={item} 
      onViewDetails={(o) => { setCurrentPedido(o); setIsDetailsVisible(true); }}
      onChangeStatus={(o) => { setCurrentPedido(o); setIsStatusVisible(true); }}
      onDelete={(o) => { setCurrentPedido(o); setIsDeleteVisible(true); }}
    />
  );

  return (
    <ImageBackground source={require('../../assets/images/logo.jpg')} style={styles.background} blurRadius={10}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <View style={styles.overlay} />

      <View style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Sales & Orders</Text>
            <Text style={styles.subtitle}>{orders.length} pedidos registrados</Text>
          </View>
          <Pressable style={styles.addButton} onPress={() => openModal(null)}>
            <Ionicons name="add" size={24} color="#fff" />
          </Pressable>
        </View>

        <View style={styles.controls}>
            <View style={styles.searchBar}>
                <Ionicons name="search" size={20} color="#64748B" />
                <TextInput 
                    style={styles.searchInput} 
                    placeholder="Buscar cliente, pedido..." 
                    placeholderTextColor="#64748B"
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom: 10}}>
                {(['todos', 'pendente', 'processando', 'concluido', 'cancelado'] as FilterType[]).map(t => {
                    const label = t === 'todos' ? 'Todos' : t.toUpperCase();
                    return (
                    <Pressable 
                        key={t} 
                        style={[styles.filterChip, filterType === t && styles.activeChip]}
                        onPress={() => setFilterType(t)}
                    >
                        <Text style={[styles.chipText, filterType === t && styles.activeChipText]}>{label}</Text>
                    </Pressable>
                    );
                })}
            </ScrollView>
        </View>

        {loading ? (
            <ActivityIndicator size="large" color="#0EA5E9" style={{marginTop: 40}} />
        ) : (
            <Animated.FlatList
                data={filteredOrders}
                renderItem={renderOrderCard}
                keyExtractor={item => item.id}
                contentContainerStyle={styles.listContent}
                style={{opacity: fadeAnim}}
                ListEmptyComponent={
                    <View style={styles.emptyState}>
                        <Ionicons name="receipt-outline" size={64} color="rgba(255,255,255,0.2)" />
                        <Text style={styles.emptyText}>Nenhum pedido encontrado.</Text>
                    </View>
                }
            />
        )}
      </View>

      {/* MODAL DETALHES */}
      <Modal visible={isDetailsVisible} animationType="slide" transparent onRequestClose={() => setIsDetailsVisible(false)}>
        <View style={styles.modalOverlayBottom}>
            <View style={styles.modalContentBottom}>
                <View style={styles.modalHandle} />
                <Pressable style={styles.closeModalBtn} onPress={() => setIsDetailsVisible(false)}>
                    <Ionicons name="close" size={24} color="#fff" />
                </Pressable>
                
                {currentPedido && (
                    <ScrollView contentContainerStyle={{paddingBottom: 20}}>
                        <Text style={styles.detailTitle}>Pedido #{currentPedido.id.slice(-6).toUpperCase()}</Text>
                        <Text style={styles.detailDate}>{new Date(currentPedido.timestamp).toLocaleString('pt-BR')}</Text>
                        
                        <View style={styles.detailSection}>
                            <Text style={styles.detailLabel}>CLIENTE</Text>
                            <Text style={styles.detailValue}>{currentPedido.cliente}</Text>
                            {currentPedido.telefoneCliente && <Text style={styles.detailSub}>{currentPedido.telefoneCliente}</Text>}
                            {currentPedido.enderecoEntrega && <Text style={styles.detailSub}>{currentPedido.enderecoEntrega}</Text>}
                        </View>

                        <View style={styles.detailSection}>
                            <Text style={styles.detailLabel}>ITENS</Text>
                            {currentPedido.items && currentPedido.items.length > 0 ? (
                                currentPedido.items.map((i, idx) => (
                                    <View key={idx} style={styles.itemRow}>
                                        <View>
                                            <Text style={styles.itemName}>{i.modelo}</Text>
                                            <Text style={styles.itemSub}>{i.marca} • Tam: {i.tamanho}</Text>
                                        </View>
                                        <Text style={styles.itemPrice}>x{i.quantidade}</Text>
                                    </View>
                                ))
                            ) : (
                                <Text style={styles.detailValue}>{currentPedido.produto} ({currentPedido.quantidade} un)</Text>
                            )}
                        </View>

                        <View style={styles.totalRow}>
                            <Text style={styles.totalLabel}>TOTAL</Text>
                            <Text style={styles.totalBig}>
                                {currentPedido.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                            </Text>
                        </View>
                    </ScrollView>
                )}
            </View>
        </View>
      </Modal>

      {/* MODAL STATUS */}
      <Modal visible={isStatusVisible} transparent animationType="fade" onRequestClose={() => setIsStatusVisible(false)}>
        <View style={styles.modalOverlayCenter}>
            <View style={styles.modalContentCenter}>
                <Text style={styles.modalTitle}>Atualizar Status</Text>
                <DarkInput 
                    label="Senha de Autorização"
                    value={statusPasswordInput}
                    onChangeText={setStatusPasswordInput}
                    placeholder="Senha"
                    secureTextEntry
                    style={{marginTop: 10}}
                />
                <View style={styles.statusOptions}>
                    {['pendente', 'processando', 'concluido', 'cancelado'].map((st) => (
                        <Pressable 
                            key={st} 
                            style={[styles.statusBtn, { borderColor: st === 'cancelado' ? '#EF4444' : '#0EA5E9' }]}
                            onPress={() => handleUpdateStatus(st as StatusType)}
                        >
                            <Text style={{color: '#fff', fontWeight: 'bold', textTransform: 'uppercase'}}>{st}</Text>
                        </Pressable>
                    ))}
                </View>
                <DarkButton title="Cancelar" onPress={() => setIsStatusVisible(false)} variant="secondary" />
            </View>
        </View>
      </Modal>

      {/* MODAL NOVA VENDA */}
      <Modal visible={isModalVisible} animationType="slide" onRequestClose={() => setIsModalVisible(false)}>
        <View style={styles.modalBackground}>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{flex: 1}}>
                <View style={styles.modalHeader}>
                    <Text style={styles.modalTitle}>{currentPedido ? 'Editar Venda' : 'Nova Venda'}</Text>
                    <Pressable onPress={() => setIsModalVisible(false)}>
                        <Ionicons name="close" size={24} color="#fff" />
                    </Pressable>
                </View>
                <PedidoForm 
                    formState={formState} 
                    onFormChange={(f, v) => setFormState(prev => ({...prev, [f]: v}))}
                    onCalculateTotal={calculateTotal}
                    onSelectDrop={() => setIsDropModalVisible(true)}
                    selectedDrop={selectedDrop}
                    isMultiItem={!!(currentPedido && currentPedido.items && currentPedido.items.length > 0)}
                />
                <View style={styles.modalFooter}>
                    <DarkButton 
                        title="Salvar Pedido" 
                        onPress={handleSave} 
                        loading={isSaving}
                        icon="save-outline"
                    />
                </View>
            </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* MODAL DROP SELECTION */}
      <Modal visible={isDropModalVisible} transparent animationType="fade" onRequestClose={() => setIsDropModalVisible(false)}>
        <View style={styles.modalOverlayCenter}>
            <View style={styles.dropListContent}>
                <View style={styles.dropListHeader}>
                    <Text style={styles.modalTitle}>Selecionar Estoque</Text>
                    <Pressable onPress={() => setIsDropModalVisible(false)}><Ionicons name="close" size={24} color="#fff"/></Pressable>
                </View>
                <FlatList 
                    data={lotes}
                    keyExtractor={item => item.id}
                    renderItem={({item}) => (
                        <Pressable style={styles.dropItem} onPress={() => handleSelectDrop(item)}>
                            <Ionicons name="cube" size={20} color="#F59E0B" style={{marginRight: 12}} />
                            <View style={{flex: 1}}>
                                <Text style={styles.dropItemTitle}>{item.nomeLote}</Text>
                                <Text style={styles.dropItemSub}>{item.marca} {item.modelo} • Disp: {item.quantidade}</Text>
                            </View>
                            <Ionicons name="add-circle" size={24} color="#0EA5E9" />
                        </Pressable>
                    )}
                    ListEmptyComponent={<Text style={styles.emptyText}>Sem estoque disponível.</Text>}
                />
            </View>
        </View>
      </Modal>

      {/* MODAL DELETE */}
      <Modal visible={isDeleteVisible} transparent animationType="fade" onRequestClose={() => setIsDeleteVisible(false)}>
        <View style={styles.modalOverlayCenter}>
            <View style={styles.modalContentCenter}>
                <Text style={styles.deleteTitle}>Excluir Venda?</Text>
                <DarkInput 
                    label="Senha Admin"
                    value={passwordInput}
                    onChangeText={setPasswordInput}
                    secureTextEntry
                    placeholder="Senha"
                />
                <View style={styles.deleteActions}>
                    <DarkButton title="Cancelar" onPress={() => setIsDeleteVisible(false)} variant="secondary" style={{flex: 1}} />
                    <DarkButton title="Excluir" onPress={handleDelete} variant="danger" style={{flex: 1}} />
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
  
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20 },
  title: { fontSize: 24, fontWeight: '900', color: '#fff', letterSpacing: 0.5 },
  subtitle: { fontSize: 14, color: '#94A3B8' },
  addButton: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#0EA5E9', justifyContent: 'center', alignItems: 'center' },

  controls: { paddingHorizontal: 20 },
  searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1E293B', borderRadius: 12, paddingHorizontal: 12, height: 46, marginBottom: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  searchInput: { flex: 1, marginLeft: 10, color: '#fff' },
  
  filterChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.05)', marginRight: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  activeChip: { backgroundColor: '#0EA5E9', borderColor: '#0EA5E9' },
  chipText: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  activeChipText: { color: '#fff' },

  listContent: { padding: 20, paddingBottom: 80 },
  emptyState: { alignItems: 'center', marginTop: 60 },
  emptyText: { color: '#64748B', marginTop: 16 },

  // CARD
  card: { backgroundColor: '#1E293B', borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  badgeText: { fontSize: 10, fontWeight: 'bold' },
  priorityBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, marginLeft: 8 },
  priorityText: { fontSize: 10, fontWeight: 'bold' },
  dateText: { color: '#64748B', fontSize: 12, marginLeft: 'auto' },
  cardMain: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  iconBox: { width: 40, height: 40, borderRadius: 10, backgroundColor: 'rgba(14, 165, 233, 0.1)', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  clientName: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  productText: { color: '#94A3B8', fontSize: 13 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)', paddingTop: 12 },
  totalValue: { color: '#10B981', fontSize: 18, fontWeight: 'bold' },
  actionButtons: { flexDirection: 'row', gap: 10 },
  iconBtn: { padding: 6 },

  // MODALS & FORM
  modalBackground: { flex: 1, backgroundColor: '#0F172A' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingTop: 50, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  closeButton: { padding: 5 },
  formContainer: { gap: 0 },
  inputWrapper: { marginBottom: 16 },
  inputLabel: { color: '#94A3B8', fontSize: 12, marginBottom: 4 },
  inputWithIcon: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1E293B', borderRadius: 10, paddingHorizontal: 10 },
  inputIcon: { marginRight: 8 },
  conditionsRow: { flexDirection: 'row', gap: 12 },
  rowInputs: { flexDirection: 'row', gap: 12 },
  infoBox: { flexDirection: 'row', backgroundColor: 'rgba(14, 165, 233, 0.1)', padding: 12, borderRadius: 8, marginBottom: 20, gap: 10, alignItems: 'center' },
  infoBoxText: { color: '#0EA5E9', fontSize: 12, flex: 1 },
  totalContainer: { flexDirection: 'row', justifyContent: 'space-between', padding: 16, backgroundColor: 'rgba(16, 185, 129, 0.1)', borderRadius: 12, marginBottom: 16 },
  totalLabel: { color: '#fff', fontWeight: 'bold' },
  modalFooter: { padding: 20 },

  // DROP LIST
  modalOverlayCenter: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  dropListContent: { backgroundColor: '#1E293B', width: '100%', maxHeight: '80%', borderRadius: 16 },
  dropListHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  dropItem: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  dropItemIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(245, 158, 11, 0.15)', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  dropItemTitle: { color: '#fff', fontWeight: 'bold' },
  dropItemSub: { color: '#94A3B8', fontSize: 12 },

  // DETAILS
  modalOverlayBottom: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'flex-end' },
  modalContentBottom: { backgroundColor: '#1E293B', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '85%' },
  modalHandle: { width: 40, height: 4, backgroundColor: '#334155', borderRadius: 2, alignSelf: 'center', marginBottom: 20 },
  closeModalBtn: { position: 'absolute', top: 20, right: 20 },
  detailTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  detailDate: { color: '#64748B', fontSize: 14, marginBottom: 20 },
  detailSection: { marginBottom: 20, backgroundColor: 'rgba(255,255,255,0.03)', padding: 16, borderRadius: 12 },
  detailLabel: { color: '#64748B', fontSize: 12, fontWeight: 'bold', marginBottom: 8 },
  detailValue: { color: '#fff', fontSize: 16 },
  detailSub: { color: '#94A3B8', fontSize: 14 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  itemName: { color: '#fff', fontWeight: '600' },
  itemSub: { color: '#94A3B8', fontSize: 12 },
  itemPrice: { color: '#10B981', fontWeight: 'bold' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  totalBig: { fontSize: 24, color: '#10B981', fontWeight: '900' },

  // STATUS & DELETE
  modalContentCenter: { backgroundColor: '#1E293B', width: '100%', borderRadius: 16, padding: 24, alignItems: 'center' },
  statusOptions: { width: '100%', gap: 10, marginVertical: 20 },
  statusBtn: { padding: 14, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  deleteTitle: { color: '#fff', fontSize: 18, fontWeight: 'bold', marginBottom: 16 },
  deleteActions: { flexDirection: 'row', gap: 12, width: '100%', marginTop: 10 },

  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 60 },
  emptyText: { color: '#64748B', marginTop: 8 },
  pressed: { opacity: 0.7 },
});