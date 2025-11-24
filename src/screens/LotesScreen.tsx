import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from "@react-navigation/native";
import { onValue, push, ref, remove, set, update } from "firebase/database";
import { memo, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  ListRenderItem,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from "react-native";
import { DarkButton, DarkInput, DarkSelect } from "../components/common/DarkUI";
import { auth, database } from "../services/connectionFirebase";
import { Lote, Peixe, Tanque } from "../types/global";

const ADMIN_PASSWORD = 'admin123';

// --- EXTENSÃO DE TIPOS ---
type SneakerDrop = Lote & {
  marca?: string;
  modelo?: string;
  cor?: string;
  tamanho?: string;
  productId?: string; 
  custoUnitario?: number;
  precoVenda?: number;
};

type SneakerProduct = Peixe & {
  marca?: string;
  modelo?: string;
  cor?: string;
  tamanho?: string;
  preco?: string;
};

type FormState = {
  nomeLote: string; 
  quantidade: string;
  quantidadeInicial: string;
  fornecedor: string;
  custoUnitario: string;
  precoVenda: string;
  comprimentoInicialMedio: string;
  dataInicio: string;
  dataEstimadaColheita: string;
  observacoes: string;
};

type LoteFormProps = {
  formState: FormState;
  onFormChange: (field: keyof FormState, value: string) => void;
  onSelectEspecie: () => void;
  onSelectTanque: () => void;
  selectedPeixe: SneakerProduct | null;
  selectedTanque: Tanque | null;
  isEditing: boolean;
};

// --- FORMULÁRIO DE DROP ---
const LoteForm = memo(({ 
  formState, 
  onFormChange, 
  onSelectEspecie, 
  onSelectTanque, 
  selectedPeixe, 
  selectedTanque,
}: LoteFormProps) => {
  const today = new Date().toISOString().split('T')[0];

  return (
    <ScrollView style={styles.formContainer} showsVerticalScrollIndicator={false}>
      
      <DarkInput
        label="Identificação do Drop *"
        value={formState.nomeLote}
        onChangeText={v => onFormChange('nomeLote', v)}
        placeholder="Ex: DROP-NIKE-001"
        icon="pricetag-outline"
      />

      <DarkSelect 
        label="Modelo (Catálogo) *"
        value={selectedPeixe ? (selectedPeixe.modelo || selectedPeixe.nomePopular) : ""}
        subValue={selectedPeixe ? `${selectedPeixe.marca} • ${selectedPeixe.cor}` : "Selecionar Modelo"}
        placeholder="Selecione um modelo"
        icon="footsteps-outline"
        onPress={onSelectEspecie}
      />

      <View style={styles.rowInputs}>
        <View style={{flex: 1, marginRight: 8}}>
          <DarkInput
            label="Estoque (Pares) *"
            value={formState.quantidade}
            onChangeText={v => onFormChange('quantidade', v)}
            placeholder="0"
            keyboardType="numeric"
            icon="layers-outline"
          />
        </View>
        <View style={{flex: 1, marginLeft: 8}}>
          <DarkInput
            label="Grade (Tam)"
            value={formState.comprimentoInicialMedio}
            onChangeText={v => onFormChange('comprimentoInicialMedio', v)}
            placeholder="Ex: 39-44"
            icon="resize-outline"
          />
        </View>
      </View>

      <View style={styles.rowInputs}>
        <View style={{flex: 1, marginRight: 8}}>
          <DarkInput
            label="Custo Unit. (R$)"
            value={formState.custoUnitario}
            onChangeText={v => onFormChange('custoUnitario', v)}
            placeholder="0.00"
            keyboardType="numeric"
            icon="wallet-outline"
          />
        </View>
        <View style={{flex: 1, marginLeft: 8}}>
          <DarkInput
            label="Venda Unit. (R$)"
            value={formState.precoVenda}
            onChangeText={v => onFormChange('precoVenda', v)}
            placeholder="0.00"
            keyboardType="numeric"
            icon="cash-outline"
          />
        </View>
      </View>

      <DarkSelect 
        label="Vitrine (Localização) *"
        value={selectedTanque ? selectedTanque.name : ""}
        placeholder="Selecionar Vitrine"
        icon="grid-outline"
        onPress={onSelectTanque}
      />

      <View style={styles.rowInputs}>
        <View style={{flex: 1.5, marginRight: 8}}>
          <DarkInput
            label="Fornecedor"
            value={formState.fornecedor}
            onChangeText={v => onFormChange('fornecedor', v)}
            placeholder="Ex: Nike SNKRS"
          />
        </View>
        <View style={{flex: 1, marginLeft: 8}}>
          <DarkInput
            label="Data Entrada"
            value={formState.dataInicio || today}
            onChangeText={v => onFormChange('dataInicio', v)}
            placeholder="YYYY-MM-DD"
          />
        </View>
      </View>

      <DarkInput
        label="Notas Internas"
        value={formState.observacoes}
        onChangeText={v => onFormChange('observacoes', v)}
        placeholder="Detalhes sobre o lote..."
        multiline
        numberOfLines={3}
        icon="document-text-outline"
      />
    </ScrollView>
  );
});

const DropCard = memo(({ item, onEdit, onDelete }: { 
  item: SneakerDrop; 
  onEdit: (lote: SneakerDrop) => void; 
  onDelete: (lote: SneakerDrop) => void; 
}) => {
  const qty = Number(item.quantidade) || 0;
  const price = Number(item.precoVenda || item.pesoInicialMedio) || 0;
  const valorTotal = (price * qty).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return (
    <View style={styles.loteCard}>
      <View style={styles.cardHeader}>
        <View style={styles.cardIconBox}>
            <Ionicons name="layers" size={24} color="#F59E0B" />
        </View>
        <View style={styles.cardTitleContainer}>
          <Text style={styles.cardBrand}>{item.marca || item.familia || 'BRAND'}</Text>
          <Text style={styles.loteTitle}>{item.modelo || item.nomeLote}</Text>
          <Text style={styles.cardColor}>{item.cor || item.especie}</Text>
        </View>
        <View style={styles.stockBadge}>
          <Text style={styles.stockText}>{qty} un</Text>
        </View>
      </View>

      <View style={styles.cardContent}>
        <View style={styles.infoRow}>
          <View style={styles.infoItem}>
            <Ionicons name="pricetag-outline" size={14} color="#64748B" />
            <Text style={styles.infoLabel}>Drop ID:</Text>
            <Text style={styles.infoValue}>{item.nomeLote}</Text>
          </View>
          <View style={styles.infoItem}>
            <Ionicons name="resize-outline" size={14} color="#64748B" />
            <Text style={styles.infoLabel}>Grade:</Text>
            <Text style={styles.infoValue}>{item.tamanho || item.comprimentoInicialMedio || 'N/A'}</Text>
          </View>
        </View>

        <View style={styles.financeRow}>
          <View>
            <Text style={styles.financeLabel}>Preço Unitário</Text>
            <Text style={styles.financeValue}>
              R$ {price.toFixed(2)}
            </Text>
          </View>
          <View style={{alignItems: 'flex-end'}}>
            <Text style={styles.financeLabel}>Valor Total em Estoque</Text>
            <Text style={[styles.financeValue, {color: '#10B981'}]}>{valorTotal}</Text>
          </View>
        </View>

        <View style={styles.locationTag}>
          <Ionicons name="location-sharp" size={12} color="#0EA5E9" />
          <Text style={styles.locationText}>{item.tanqueNome}</Text>
        </View>
      </View>

      <View style={styles.cardActions}>
        <Pressable style={[styles.actionButton, styles.editButton]} onPress={() => onEdit(item)}>
          <Ionicons name="create-outline" size={18} color="#F59E0B" />
          <Text style={styles.editButtonText}>Gerenciar</Text>
        </Pressable>
        <View style={styles.actionDivider} />
        <Pressable style={[styles.actionButton]} onPress={() => onDelete(item)}>
          <Ionicons name="trash-outline" size={18} color="#EF4444" />
        </Pressable>
      </View>
    </View>
  );
});

// --- TELA PRINCIPAL ---
export default function LotesScreen() {
  const navigation = useNavigation<any>();
  const [lotes, setLotes] = useState<SneakerDrop[]>([]);
  const [tanques, setTanques] = useState<Tanque[]>([]);
  const [produtos, setProdutos] = useState<SneakerProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const user = auth.currentUser;

  // Modais
  const [isAddModalVisible, setIsAddModalVisible] = useState(false);
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);
  const [tanqueModalVisible, setTanqueModalVisible] = useState(false);
  const [produtoModalVisible, setProdutoModalVisible] = useState(false);

  // Estados
  const [currentLote, setCurrentLote] = useState<SneakerDrop | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [selectedTanque, setSelectedTanque] = useState<Tanque | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<SneakerProduct | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [formState, setFormState] = useState<FormState>({
    nomeLote: '', 
    quantidade: '', 
    quantidadeInicial: '',
    fornecedor: '', 
    custoUnitario: '',
    precoVenda: '',
    comprimentoInicialMedio: '',
    dataInicio: '',
    dataEstimadaColheita: '',
    observacoes: '',
  });

  useEffect(() => {
    // CORREÇÃO: Se não tiver usuário, para o carregamento e mostra tela de erro
    if (!user) {
      setLoading(false);
      return;
    }
    
    setLoading(true);
    const lotesRef = ref(database, `users/${user.uid}/lots`);
    const tanquesRef = ref(database, `users/${user.uid}/tanks`);
    const peixesRef = ref(database, `users/${user.uid}/peixes`);

    const unsubDrops = onValue(lotesRef, (s) => {
      const data = s.val();
      const loadedLots = data ? Object.keys(data).map(k => ({ id: k, ...data[k] })) as SneakerDrop[] : [];
      setLotes(loadedLots);
      setLoading(false);
    }, (error) => {
      console.error("Erro lotes:", error);
      setLoading(false);
    });
    
    const unsubProducts = onValue(peixesRef, (s) => {
      const data = s.val();
      const loadedProducts = data ? Object.keys(data).map(k => ({ id: k, ...data[k] })) as SneakerProduct[] : [];
      setProdutos(loadedProducts);
    });

    const unsubVitrines = onValue(tanquesRef, (s) => {
      const data = s.val();
      setTanques(data ? Object.keys(data).map(k => ({ id: k, ...data[k] })) : []);
    });

    return () => { unsubDrops(); unsubProducts(); unsubVitrines(); };
  }, [user]);

  const openAddModal = () => {
    const today = new Date().toISOString().split('T')[0];
    setCurrentLote(null);
    setFormState({ 
      nomeLote: '', quantidade: '', quantidadeInicial: '', fornecedor: '', 
      custoUnitario: '', precoVenda: '', comprimentoInicialMedio: '', 
      dataInicio: today, dataEstimadaColheita: '', observacoes: ''
    });
    setSelectedTanque(null);
    setSelectedProduct(null);
    setIsAddModalVisible(true);
  };
  
  const openEditModal = (lote: SneakerDrop) => {
    setCurrentLote(lote);
    setFormState({
      nomeLote: lote.nomeLote,
      quantidade: String(lote.quantidade),
      quantidadeInicial: String(lote.quantidadeInicial),
      fornecedor: lote.fornecedor || '',
      custoUnitario: String(lote.custoUnitario || ''),
      precoVenda: String(lote.precoVenda || lote.pesoInicialMedio || ''),
      comprimentoInicialMedio: String(lote.comprimentoInicialMedio || ''),
      dataInicio: lote.dataInicio,
      dataEstimadaColheita: lote.dataEstimadaColheita || '',
      observacoes: lote.observacoes || '',
    });
    setSelectedTanque(tanques.find(t => t.id === lote.tanqueId) || null);
    
    const produto = produtos.find(p => p.id === lote.productId) || 
                    produtos.find(p => p.nomePopular === lote.especie);
    setSelectedProduct(produto || null);
    setIsEditModalVisible(true);
  };
  
  const openDeleteModal = (lote: SneakerDrop) => {
    setCurrentLote(lote);
    setPasswordInput('');
    setIsDeleteModalVisible(true);
  };

  const handleSelectTanque = (tanque: Tanque) => {
    setSelectedTanque(tanque);
    setTanqueModalVisible(false);
  };

  const handleSelectProduct = (prod: SneakerProduct) => {
    setSelectedProduct(prod);
    if (!currentLote) {
        const brandCode = (prod.marca || prod.familia || 'GEN').substring(0,3).toUpperCase();
        const modelCode = (prod.modelo || prod.nomePopular || 'MOD').substring(0,3).toUpperCase();
        const randomId = Math.floor(Math.random() * 1000);
        const preco = String(prod.preco || prod.phIdeal || '');
        
        setFormState(prev => ({
            ...prev,
            nomeLote: `${brandCode}-${modelCode}-${randomId}`,
            precoVenda: preco,
            pesoInicialMedio: preco,
            comprimentoInicialMedio: prod.tamanho || prod.temperaturaIdeal || prev.comprimentoInicialMedio
        }));
    }
    setProdutoModalVisible(false);
  };

  const handleFormChange = (field: keyof FormState, value: string) => {
    setFormState(prev => ({ ...prev, [field]: value }));
  };
  
  const handleAddOrUpdateLote = async () => {
    const { 
      nomeLote, quantidade, fornecedor, custoUnitario,
      precoVenda, comprimentoInicialMedio, dataInicio, observacoes 
    } = formState;
    
    if (!nomeLote || !quantidade || !selectedTanque || !selectedProduct) {
      return Alert.alert("Atenção", "Preencha os campos obrigatórios (*) incluindo Modelo e Vitrine.");
    }
    
    // CORREÇÃO: Verifica login explicitamente
    if (!user) {
      Alert.alert("Sessão Expirada", "Faça login novamente para salvar.");
      return;
    }
    
    setIsSaving(true);
    const quantidadeNum = Number(quantidade);
    const custoNum = Number(custoUnitario.replace(',', '.')) || 0;
    const vendaNum = Number(precoVenda.replace(',', '.')) || 0;

    if (isNaN(quantidadeNum) || quantidadeNum <= 0) {
      setIsSaving(false);
      return Alert.alert("Erro", "Quantidade inválida.");
    }

    const loteData: any = { 
      nomeLote, 
      productId: selectedProduct.id,
      marca: selectedProduct.marca || selectedProduct.familia,
      modelo: selectedProduct.modelo || selectedProduct.nomePopular,
      cor: selectedProduct.cor || selectedProduct.nomeCientifico,
      especie: selectedProduct.nomePopular, // Legado
      
      tanqueId: selectedTanque.id, 
      tanqueNome: selectedTanque.name,
      
      quantidade: quantidadeNum,
      quantidadeInicial: quantidadeNum,
      fornecedor: fornecedor || 'Próprio',
      
      custoUnitario: custoNum,
      precoVenda: vendaNum,
      pesoInicialMedio: vendaNum,
      comprimentoInicialMedio: comprimentoInicialMedio,
      
      dataInicio,
      observacoes: observacoes || '',
      status: quantidadeNum > 0 ? 'ativo' : 'colhido',
      updatedAt: new Date().toISOString(),
    };

    try {
      if (currentLote) {
        await update(ref(database, `users/${user.uid}/lots/${currentLote.id}`), loteData);
        Alert.alert("Sucesso", "Drop atualizado!");
        setIsEditModalVisible(false);
      } else {
        loteData.createdAt = new Date().toISOString();
        await set(push(ref(database, `users/${user.uid}/lots`)), loteData);
        Alert.alert("Sucesso", "Novo Drop lançado!");
        setIsAddModalVisible(false);
      }
    } catch (error: any) { 
      console.error("Erro ao salvar:", error);
      Alert.alert("Erro ao Salvar", error.message || "Verifique sua conexão."); 
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteLote = async () => {
    if (passwordInput !== ADMIN_PASSWORD) {
      return Alert.alert("Acesso Negado", "Senha incorreta.");
    }
    if (!user || !currentLote) return;
    
    try {
      await remove(ref(database, `users/${user.uid}/lots/${currentLote.id}`));
      Alert.alert("Sucesso", "Drop removido.");
      setIsDeleteModalVisible(false);
      setPasswordInput('');
    } catch (error) { 
      Alert.alert("Erro", "Não foi possível excluir."); 
    }
  };

  const renderItem: ListRenderItem<SneakerDrop> = ({ item }) => (
    <DropCard 
      item={item} 
      onEdit={openEditModal} 
      onDelete={openDeleteModal} 
    />
  );

  // CORREÇÃO: Tela de erro se sessão cair
  if (!user) {
    return (
      <View style={styles.loadingContainer}>
        <Ionicons name="alert-circle-outline" size={48} color="#F59E0B" />
        <Text style={{color: '#94A3B8', marginTop: 10, fontSize: 16}}>Sessão expirada.</Text>
        <DarkButton 
          title="Entrar Novamente" 
          onPress={() => navigation.navigate('Login')} 
          icon="log-in-outline"
          style={{marginTop: 20}}
        />
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0EA5E9" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Drops & Estoque</Text>
          <Text style={styles.subtitle}>Gerenciamento de Inventário</Text>
        </View>
        <Pressable style={styles.addButton} onPress={openAddModal}>
          <Ionicons name="add" size={24} color="#fff" />
          <Text style={styles.addButtonText}>Novo Drop</Text>
        </Pressable>
      </View>

      {lotes.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyIconBg}>
            <Ionicons name="cube-outline" size={48} color="rgba(255,255,255,0.3)" />
          </View>
          <Text style={styles.emptyTitle}>Estoque Vazio</Text>
          <Text style={styles.emptyText}>Lance um novo drop para começar a vender.</Text>
          <Pressable style={styles.emptyButton} onPress={openAddModal}>
            <Text style={styles.emptyButtonText}>Criar Primeiro Drop</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList 
          data={lotes}
          renderItem={renderItem}
          keyExtractor={item => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
        />
      )}

      {/* MODAL ADD/EDIT */}
      <Modal visible={isAddModalVisible || isEditModalVisible} animationType="slide" onRequestClose={() => { setIsAddModalVisible(false); setIsEditModalVisible(false); }}>
        <View style={styles.modalBackground}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {currentLote ? 'Editar Drop' : 'Novo Drop'}
              </Text>
              <Pressable onPress={() => { setIsAddModalVisible(false); setIsEditModalVisible(false); }} style={styles.closeButton}>
                <Ionicons name="close" size={24} color="#fff" />
              </Pressable>
            </View>
            
            <LoteForm
              formState={formState}
              onFormChange={handleFormChange}
              onSelectEspecie={() => setProdutoModalVisible(true)}
              onSelectTanque={() => setTanqueModalVisible(true)}
              selectedPeixe={selectedProduct}
              selectedTanque={selectedTanque}
              isEditing={!!currentLote}
            />

            <View style={styles.modalFooter}>
              <DarkButton 
                title="Cancelar"
                onPress={() => { setIsAddModalVisible(false); setIsEditModalVisible(false); }}
                variant="secondary"
                style={{flex: 1}}
              />
              <DarkButton 
                title={currentLote ? 'Salvar' : 'Lançar'}
                onPress={handleAddOrUpdateLote}
                loading={isSaving}
                icon="save-outline"
                style={{flex: 2}}
              />
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* MODAL EXCLUIR */}
      <Modal visible={isDeleteModalVisible} transparent animationType="fade" onRequestClose={() => setIsDeleteModalVisible(false)}>
        <View style={styles.deleteModalOverlay}>
          <View style={styles.deleteModalContent}>
            <View style={styles.deleteHeader}>
              <Ionicons name="trash-outline" size={32} color="#EF4444" />
              <Text style={styles.deleteTitle}>Remover Drop</Text>
            </View>
            
            <Text style={styles.deleteText}>
              Deseja remover o drop <Text style={{fontWeight: 'bold', color: '#fff'}}>"{currentLote?.nomeLote}"</Text>?
              Esta ação não pode ser desfeita.
            </Text>

            <DarkInput 
              label="Senha Admin"
              value={passwordInput}
              onChangeText={setPasswordInput}
              secureTextEntry
              placeholder="Senha"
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
                onPress={handleDeleteLote}
                variant="danger"
                style={{flex: 1}}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL SELEÇÃO PRODUTO */}
      <Modal visible={produtoModalVisible} animationType="slide" transparent onRequestClose={() => setProdutoModalVisible(false)}>
        <View style={styles.centeredModalOverlay}>
          <View style={styles.selectionModalContent}>
            <View style={styles.selectionHeader}>
              <Text style={styles.selectionTitle}>Selecionar Modelo</Text>
              <Pressable onPress={() => setProdutoModalVisible(false)} style={styles.closeSelectionButton}>
                <Ionicons name="close" size={20} color="#fff" />
              </Pressable>
            </View>
            <FlatList 
              data={produtos}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <Pressable 
                  style={[
                    styles.selectionItem,
                    selectedProduct?.id === item.id && styles.selectedItem
                  ]} 
                  onPress={() => handleSelectProduct(item)}
                >
                  <View style={styles.selectionItemContent}>
                    <Text style={styles.selectionBrand}>{item.marca || item.familia}</Text>
                    <Text style={styles.selectionItemText}>{item.modelo || item.nomePopular}</Text>
                    <Text style={styles.selectionItemSubtext}>{item.cor || item.nomeCientifico}</Text>
                  </View>
                  {selectedProduct?.id === item.id && (
                    <Ionicons name="checkmark-circle" size={20} color="#0EA5E9" />
                  )}
                </Pressable>
              )} 
              ListEmptyComponent={<Text style={styles.emptySelectionText}>Nenhum modelo cadastrado.</Text>}
            />
          </View>
        </View>
      </Modal>

      {/* MODAL SELEÇÃO VITRINE */}
      <Modal visible={tanqueModalVisible} animationType="slide" transparent onRequestClose={() => setTanqueModalVisible(false)}>
        <View style={styles.centeredModalOverlay}>
          <View style={styles.selectionModalContent}>
            <View style={styles.selectionHeader}>
              <Text style={styles.selectionTitle}>Selecionar Vitrine</Text>
              <Pressable onPress={() => setTanqueModalVisible(false)} style={styles.closeSelectionButton}>
                <Ionicons name="close" size={20} color="#fff" />
              </Pressable>
            </View>
            <FlatList 
              data={tanques}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <Pressable 
                  style={[
                    styles.selectionItem,
                    selectedTanque?.id === item.id && styles.selectedItem
                  ]} 
                  onPress={() => handleSelectTanque(item)}
                >
                  <View style={styles.selectionItemContent}>
                    <Text style={styles.selectionItemText}>{item.name}</Text>
                    <Text style={styles.selectionItemSubtext}>{item.location}</Text>
                  </View>
                  {selectedTanque?.id === item.id && (
                    <Ionicons name="checkmark-circle" size={20} color="#0EA5E9" />
                  )}
                </Pressable>
              )} 
              ListEmptyComponent={<Text style={styles.emptySelectionText}>Nenhuma vitrine cadastrada.</Text>}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0A0F1E" },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: "#0A0F1E" },
  
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingTop: (Platform.OS === 'android' ? 40 : 40) + 10,
    paddingBottom: 20, backgroundColor: '#0A0F1E', borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  title: { fontSize: 24, fontWeight: '900', color: '#fff', letterSpacing: 0.5 },
  subtitle: { fontSize: 14, color: '#64748B', marginTop: 2, fontWeight: '500' },
  addButton: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#0EA5E9',
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, gap: 6,
  },
  addButtonText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 40, marginTop: 60 },
  emptyIconBg: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#fff', marginBottom: 8 },
  emptyText: { fontSize: 14, color: '#64748B', textAlign: 'center', marginBottom: 24, lineHeight: 20 },
  emptyButton: { backgroundColor: 'rgba(14, 165, 233, 0.15)', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(14, 165, 233, 0.3)' },
  emptyButtonText: { color: '#0EA5E9', fontWeight: '700', fontSize: 14 },
  listContent: { padding: 20, paddingBottom: 40 },

  loteCard: { backgroundColor: '#1E293B', borderRadius: 16, marginBottom: 16, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.05)', overflow: 'hidden' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  cardIconBox: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(14, 165, 233, 0.1)', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  cardTitleContainer: { flex: 1 },
  cardBrand: { fontSize: 10, color: '#94A3B8', fontWeight: '700', textTransform: 'uppercase' },
  loteTitle: { fontSize: 16, fontWeight: '700', color: '#fff' },
  cardColor: { fontSize: 12, color: '#CBD5E1', marginTop: 2 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  stockBadge: { backgroundColor: 'rgba(255,255,255,0.1)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  stockText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },
  cardContent: { padding: 16 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  infoItem: { flex: 1 },
  infoLabel: { fontSize: 11, color: '#64748B', marginBottom: 4, textTransform: 'uppercase', fontWeight: '600' },
  infoValue: { fontSize: 14, color: '#E2E8F0', fontWeight: '700' },
  financeRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  financeLabel: { fontSize: 11, color: '#64748B', marginBottom: 4 },
  financeValue: { fontSize: 14, color: '#fff', fontWeight: '700' },
  locationTag: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  locationText: { fontSize: 12, color: '#0EA5E9' },
  
  cardActions: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)' },
  actionButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, gap: 6 },
  actionDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.05)' },
  editButton: {},
  deleteButton: {},
  editButtonText: { color: '#F59E0B', fontWeight: '600', fontSize: 13 },
  deleteButtonText: { color: '#EF4444', fontWeight: '600', fontSize: 13 },

  modalBackground: { flex: 1, backgroundColor: '#0F172A' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingTop: 50, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#fff' },
  closeButton: { padding: 4 },
  formContainer: { flex: 1, padding: 20 },
  inputGroup: { marginBottom: 20 },
  rowInputs: { flexDirection: 'row', gap: 12 },
  modalFooter: { flexDirection: 'row', padding: 20, gap: 12, paddingBottom: 40 },

  centeredModalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.8)', padding: 20 },
  selectionModalContent: { backgroundColor: '#1E293B', borderRadius: 20, width: '100%', maxWidth: 400, maxHeight: '70%', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  selectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  selectionTitle: { fontSize: 18, fontWeight: '700', color: '#fff' },
  closeSelectionButton: { padding: 4 },
  selectionItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  selectedItem: { backgroundColor: 'rgba(14, 165, 233, 0.1)' },
  selectionItemContent: { flex: 1 },
  selectionBrand: { fontSize: 10, color: '#94A3B8', fontWeight: '700', textTransform: 'uppercase', marginBottom: 2 },
  selectionItemText: { fontSize: 15, fontWeight: '600', color: '#fff', marginBottom: 2 },
  selectionItemSubtext: { fontSize: 13, color: '#94A3B8' },
  emptySelectionText: { textAlign: 'center', color: '#64748B', fontSize: 14, padding: 40 },

  deleteModalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.8)', padding: 20 },
  deleteModalContent: { width: '100%', maxWidth: 400, backgroundColor: '#1E293B', borderRadius: 20, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  deleteHeader: { alignItems: 'center', marginBottom: 16 },
  deleteTitle: { fontSize: 18, fontWeight: 'bold', color: '#fff', marginTop: 8 },
  deleteText: { color: '#94A3B8', textAlign: 'center', marginBottom: 20 },
  deleteActions: { flexDirection: 'row', gap: 12, width: '100%' },
});