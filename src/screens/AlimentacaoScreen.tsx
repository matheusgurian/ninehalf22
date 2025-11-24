import { Ionicons } from "@expo/vector-icons";
import { onValue, push, ref, remove, set } from "firebase/database";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
  View
} from "react-native";
// CORREÇÃO: Importando tipos de 'types/global' para quebrar o ciclo
import { DarkButton, DarkInput, DarkSelect } from "../components/common/DarkUI";
import { auth, database } from "../services/connectionFirebase";
import { AlimentacaoRegistro, Lote } from "../types/global";

const ADMIN_PASSWORD = 'admin123';

// --- TIPOS ---
type SneakerDrop = Lote & {
  marca?: string;
  modelo?: string;
  cor?: string;
};

type CareRecord = AlimentacaoRegistro & {
  servico?: string;
  nivelSujeira?: number;
};

const calcularInsumos = (qtdPares: number, nivelSujeira: number) => {
  let basePorPar = 10; 
  if (nivelSujeira >= 4) basePorPar = 25; 
  else if (nivelSujeira === 3) basePorPar = 18; 
  else if (nivelSujeira === 2) basePorPar = 12; 
  
  const totalSolucao = qtdPares * basePorPar;
  const tempoEstimadoMinutos = qtdPares * (nivelSujeira * 5);

  return {
    totalSolucao, 
    tempoEstimado: tempoEstimadoMinutos, 
    fator: basePorPar
  };
};

export default function AlimentacaoScreen() {
  const [lotes, setLotes] = useState<SneakerDrop[]>([]);
  const [registros, setRegistros] = useState<CareRecord[]>([]);
  const [selectedLote, setSelectedLote] = useState<SneakerDrop | null>(null);
  const [loading, setLoading] = useState(false);
  
  // Modais
  const [isLoteModalVisible, setIsLoteModalVisible] = useState(false);
  const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);
  
  // Estados de Exclusão
  const [selectedRecord, setSelectedRecord] = useState<CareRecord | null>(null);
  const [passwordInput, setPasswordInput] = useState('');

  const user = auth.currentUser;

  // Estados do Formulário
  const [nivelSujeira, setNivelSujeira] = useState('');
  const [calculo, setCalculo] = useState<any>(null);
  const [tipoServico, setTipoServico] = useState('Limpeza Padrão');
  const [qtdProdutoUsado, setQtdProdutoUsado] = useState('');
  const [custoServico, setCustoServico] = useState('');

  // Carregar Dados
  useEffect(() => {
    if (!user) return;
    setLoading(true);
    const lotesRef = ref(database, `users/${user.uid}/lots`);
    
    const unsubLotes = onValue(lotesRef, s => {
      const data = s.val();
      const loadedLotes = data ? Object.keys(data).map(k => ({ id: k, ...data[k] })) as SneakerDrop[] : [];
      // Filtra apenas lotes ativos
      setLotes(loadedLotes.filter((l) => l.status === 'ativo' && Number(l.quantidade) > 0));
      setLoading(false);
    });

    return () => unsubLotes();
  }, [user]);

  // Carregar Histórico
  useEffect(() => {
    if (!user || !selectedLote) {
      setRegistros([]);
      return;
    }

    const registrosRef = ref(database, `users/${user.uid}/alimentacao/${selectedLote.id}`);
    const unsubRegistros = onValue(registrosRef, s => {
      const data = s.val();
      const loadedData = data ? Object.keys(data).map(k => ({ id: k, ...data[k] })) as CareRecord[] : [];
      setRegistros(loadedData.sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime()));
    });

    return () => unsubRegistros();
  }, [user, selectedLote]);

  const handleSelectLote = (lote: SneakerDrop) => {
    setSelectedLote(lote);
    setNivelSujeira('');
    setCalculo(null);
    setQtdProdutoUsado('');
    setCustoServico('');
    setIsLoteModalVisible(false);
  };
  
  const handleCalcular = () => {
    if (!selectedLote) return Alert.alert("Atenção", "Selecione um drop primeiro.");
    const nivel = Number(nivelSujeira);
    if (isNaN(nivel) || nivel < 1 || nivel > 5) {
      return Alert.alert("Erro", "Nível de sujeira deve ser entre 1 e 5.");
    }
    const resultado = calcularInsumos(Number(selectedLote.quantidade), nivel);
    setCalculo(resultado);
    setQtdProdutoUsado(resultado.totalSolucao.toString());
  };

  const handleRegistrar = async () => {
    if (!user || !selectedLote || !qtdProdutoUsado) {
      return Alert.alert("Atenção", "Preencha a quantidade de produto.");
    }
    
    const newRegistroRef = push(ref(database, `users/${user.uid}/alimentacao/${selectedLote.id}`));
    try {
      await set(newRegistroRef, {
        data: new Date().toISOString(),
        loteId: selectedLote.id,
        loteNome: selectedLote.nomeLote,
        servico: tipoServico,
        quantidadeFornecida: Number(qtdProdutoUsado.replace(',', '.')) || 0,
        custoRacao: Number(custoServico.replace(',', '.')) || 0,
        nivelSujeira: Number(nivelSujeira) || 1,
        sobrasEstimadas: 0, 
        biomassaCalculada: Number(selectedLote.quantidade), 
        taxaAlimentarAplicada: calculo?.fator || 0,
      });
      
      Alert.alert("Sucesso", "Manutenção registrada!");
      setQtdProdutoUsado('');
      setCustoServico('');
      setCalculo(null);
    } catch (e) {
      Alert.alert("Erro", "Não foi possível salvar.");
    }
  };

  const openDeleteModal = (record: CareRecord) => {
    setSelectedRecord(record);
    setPasswordInput('');
    setIsDeleteModalVisible(true);
  };

  const handleDeleteRecord = async () => {
    if (passwordInput !== ADMIN_PASSWORD) {
      return Alert.alert("Acesso Negado", "Senha incorreta.");
    }
    if (!user || !selectedLote || !selectedRecord) return;

    try {
      await remove(ref(database, `users/${user.uid}/alimentacao/${selectedLote.id}/${selectedRecord.id}`));
      Alert.alert("Sucesso", "Registro removido.");
      setIsDeleteModalVisible(false);
    } catch (error) {
      Alert.alert("Erro", "Falha ao excluir o registro.");
    }
  };
  
  const renderRegistroItem: ListRenderItem<CareRecord> = ({ item }) => (
    <View style={styles.listItem}>
      <View style={styles.listItemHeader}>
        <View style={styles.dateContainer}>
          <Ionicons name="calendar-outline" size={14} color="#EC4899" />
          <Text style={styles.listItemDate}>
            {new Date(item.data).toLocaleDateString('pt-BR')}
          </Text>
        </View>
        <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
            <Text style={styles.listItemTime}>
            {new Date(item.data).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </Text>
            <Pressable onPress={() => openDeleteModal(item)} style={styles.deleteIconBtn}>
                <Ionicons name="trash-outline" size={16} color="#EF4444" />
            </Pressable>
        </View>
      </View>
      
      <View style={styles.listMainInfo}>
        <Text style={styles.serviceTitle}>{item.servico || 'Manutenção'}</Text>
        {item.nivelSujeira && (
            <View style={styles.levelBadge}>
                <Text style={styles.levelText}>Nível {item.nivelSujeira}</Text>
            </View>
        )}
      </View>
      
      <View style={styles.listDetailsRow}>
        <View style={styles.detailBadge}>
          <Ionicons name="water-outline" size={12} color="#94A3B8" />
          <Text style={styles.detailValue}>{item.quantidadeFornecida}ml</Text>
        </View>
        
        {item.custoRacao ? (
          <View style={[styles.detailBadge, {backgroundColor: 'rgba(16, 185, 129, 0.1)'}]}>
            <Text style={[styles.detailValue, {color: '#10B981'}]}>R$ {item.custoRacao}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );

  if (loading && !selectedLote) {
     return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#EC4899" />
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

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{flex: 1}}>
        <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Sneaker Care</Text>
            <Text style={styles.subtitle}>Manutenção & Restauração</Text>
          </View>

          {/* Seletor de Lote */}
          <DarkSelect 
            label="Drop Selecionado"
            value={selectedLote ? selectedLote.nomeLote : ""}
            subValue={selectedLote ? `${selectedLote.marca} ${selectedLote.modelo} • ${selectedLote.quantidade} pares` : "Toque para selecionar"}
            placeholder="Selecione um Drop"
            icon="sparkles"
            onPress={() => setIsLoteModalVisible(true)}
          />

          {selectedLote && (
            <>
              {/* Calculadora */}
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <Ionicons name="calculator-outline" size={20} color="#EC4899" />
                  <Text style={styles.cardTitle}>Calculadora de Insumos</Text>
                </View>
                
                <Text style={styles.cardDescription}>
                  Estime a solução necessária baseada na condição dos pares.
                </Text>

                <View style={styles.inputRow}>
                    <View style={{flex: 1}}>
                        <DarkInput
                            label="Nível Sujeira (1-5)"
                            value={nivelSujeira}
                            onChangeText={setNivelSujeira}
                            placeholder="1=Leve, 5=Crit"
                            keyboardType="numeric"
                            maxLength={1}
                            style={{marginBottom: 0}}
                        />
                    </View>
                    <View style={{flex: 1, paddingTop: 20}}>
                        <DarkButton 
                            title="Calcular" 
                            onPress={handleCalcular} 
                            variant="secondary"
                            style={{paddingVertical: 14}}
                        />
                    </View>
                </View>

                {calculo && (
                    <View style={styles.resultContainer}>
                        <View style={styles.resultRow}>
                            <Text style={styles.resultLabel}>Solução Total:</Text>
                            <Text style={styles.resultValue}>{calculo.totalSolucao} ml</Text>
                        </View>
                        <View style={styles.resultRow}>
                            <Text style={styles.resultLabel}>Tempo Est.:</Text>
                            <Text style={styles.resultValue}>~{(calculo.tempoEstimado / 60).toFixed(1)} horas</Text>
                        </View>
                    </View>
                )}
              </View>
              
              {/* Registro Manual */}
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <Ionicons name="create-outline" size={20} color="#EC4899" />
                  <Text style={styles.cardTitle}>Registrar Serviço</Text>
                </View>

                <Text style={styles.inputLabel}>Tipo de Serviço</Text>
                <View style={styles.serviceOptions}>
                    {['Limpeza', 'Proteção', 'Restauração'].map(opt => (
                        <Pressable 
                            key={opt} 
                            style={[styles.serviceOption, tipoServico === opt && styles.serviceOptionActive]}
                            onPress={() => setTipoServico(opt)}
                        >
                            <Text style={[styles.serviceOptionText, tipoServico === opt && styles.serviceOptionTextActive]}>{opt}</Text>
                        </Pressable>
                    ))}
                </View>

                <View style={styles.inputRow}>
                    <View style={{flex: 1}}>
                        <DarkInput 
                            label="Produto Usado (ml)"
                            value={qtdProdutoUsado}
                            onChangeText={setQtdProdutoUsado}
                            placeholder="0 ml"
                            keyboardType="numeric"
                        />
                    </View>
                    <View style={{flex: 1}}>
                        <DarkInput 
                            label="Custo Extra (R$)"
                            value={custoServico}
                            onChangeText={setCustoServico}
                            placeholder="0.00"
                            keyboardType="numeric"
                        />
                    </View>
                </View>

                <DarkButton 
                    title="Salvar no Histórico" 
                    onPress={handleRegistrar} 
                    icon="save-outline"
                    style={{marginTop: 10}}
                />
              </View>

              {/* Histórico */}
              <View style={styles.historyContainer}>
                <Text style={styles.historyTitle}>Histórico do Drop</Text>
                <FlatList 
                  data={registros} 
                  renderItem={renderRegistroItem} 
                  keyExtractor={item => item.id}
                  ListEmptyComponent={
                    <Text style={styles.emptyText}>Nenhuma manutenção registrada.</Text>
                  }
                  scrollEnabled={false}
                />
              </View>
            </>
          )}
          
          <View style={{height: 40}} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal de Seleção */}
      <Modal visible={isLoteModalVisible} onRequestClose={() => setIsLoteModalVisible(false)} transparent={true} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Selecione um Drop</Text>
              <Pressable onPress={() => setIsLoteModalVisible(false)} style={styles.closeButton}>
                <Ionicons name="close" size={24} color="#fff" />
              </Pressable>
            </View>
            <FlatList 
              data={lotes} 
              keyExtractor={item => item.id} 
              renderItem={({item}) => (
                <Pressable style={styles.modalItem} onPress={() => handleSelectLote(item)}>
                  <View style={styles.modalIcon}>
                    <Ionicons name="cube-outline" size={20} color="#EC4899" />
                  </View>
                  <View style={{flex: 1}}>
                    <Text style={styles.modalItemText}>{item.nomeLote}</Text>
                    <Text style={styles.modalItemSubtext}>
                        {item.marca || 'Marca'} {item.modelo || item.especie}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color="#64748B" />
                </Pressable>
              )} 
              ListEmptyComponent={<Text style={styles.emptyText}>Nenhum drop ativo.</Text>}
            />
          </View>
        </View>
      </Modal>

      {/* Modal de Exclusão */}
      <Modal visible={isDeleteModalVisible} transparent animationType="fade" onRequestClose={() => setIsDeleteModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.deleteModalContent}>
            <View style={styles.deleteHeader}>
              <Ionicons name="trash-outline" size={32} color="#EF4444" />
              <Text style={styles.deleteTitle}>Excluir Registro</Text>
            </View>
            <Text style={styles.deleteText}>
              Confirme a senha administrativa para excluir este registro de manutenção.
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
                title="Excluir" 
                onPress={handleDeleteRecord} 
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
  container: { flex: 1, paddingHorizontal: 20, paddingTop: StatusBar.currentHeight || 40 },
  
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0A0F1E' },
  
  header: { marginBottom: 24, marginTop: 20 },
  title: { fontSize: 28, fontWeight: "900", color: "#fff", letterSpacing: 0.5 },
  subtitle: { fontSize: 14, color: "#EC4899", fontWeight: "600", letterSpacing: 1, textTransform: 'uppercase' },

  // Cards
  card: { 
    backgroundColor: '#1E293B', 
    padding: 20, 
    borderRadius: 16, 
    marginBottom: 16, 
    borderWidth: 1, 
    borderColor: 'rgba(255,255,255,0.05)' 
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 10 },
  cardTitle: { fontSize: 16, fontWeight: "700", color: '#fff' },
  cardDescription: { fontSize: 12, color: '#94A3B8', marginBottom: 16, lineHeight: 18 },

  inputRow: { flexDirection: 'row', gap: 12, marginBottom: 16, alignItems: 'flex-end' },
  inputGroup: { flex: 1, marginBottom: 16 },
  inputLabel: { fontSize: 12, color: '#94A3B8', marginBottom: 8, fontWeight: '600', marginLeft: 4 },

  // Service Options
  serviceOptions: { flexDirection: 'row', gap: 8, marginBottom: 16, flexWrap: 'wrap' },
  serviceOption: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: '#0F172A', borderWidth: 1, borderColor: '#334155' },
  serviceOptionActive: { backgroundColor: '#EC4899', borderColor: '#EC4899' },
  serviceOptionText: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  serviceOptionTextActive: { color: '#fff' },

  // Results
  resultContainer: { backgroundColor: 'rgba(236, 72, 153, 0.1)', padding: 12, borderRadius: 12, gap: 8 },
  resultRow: { flexDirection: 'row', justifyContent: 'space-between' },
  resultLabel: { color: '#EC4899', fontSize: 12, fontWeight: '600' },
  resultValue: { color: '#fff', fontSize: 12, fontWeight: '700' },

  // List
  historyContainer: { marginTop: 10 },
  historyTitle: { fontSize: 18, fontWeight: '700', color: '#fff', marginBottom: 12 },
  listItem: { 
    backgroundColor: '#1E293B', 
    padding: 16, 
    borderRadius: 12, 
    marginBottom: 10, 
    borderLeftWidth: 4, 
    borderLeftColor: '#EC4899' 
  },
  listItemHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  dateContainer: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  listItemDate: { fontSize: 12, fontWeight: '600', color: '#94A3B8' },
  listItemTime: { fontSize: 12, color: '#64748B' },
  deleteIconBtn: { padding: 4 },
  listMainInfo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  serviceTitle: { fontSize: 16, fontWeight: '700', color: '#fff' },
  levelBadge: { backgroundColor: 'rgba(255,255,255,0.1)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  levelText: { fontSize: 10, color: '#E2E8F0' },
  listDetailsRow: { flexDirection: 'row', gap: 12 },
  detailBadge: { 
    backgroundColor: '#0F172A', 
    paddingHorizontal: 10, 
    paddingVertical: 6, 
    borderRadius: 8, 
    flexDirection: 'row', 
    gap: 6, 
    alignItems: 'center' 
  },
  detailValue: { fontSize: 12, color: '#fff', fontWeight: '700' },
  emptyText: { textAlign: 'center', marginTop: 20, color: '#64748B' },

  // Modal Styles
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.8)', padding: 20 },
  modalContent: { backgroundColor: '#1E293B', width: '90%', maxHeight: '80%', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#fff' },
  closeButton: { padding: 4 },
  modalItem: { 
    paddingVertical: 16, 
    borderBottomWidth: 1, 
    borderBottomColor: 'rgba(255,255,255,0.05)', 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 12 
  },
  modalIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(236, 72, 153, 0.15)', justifyContent: 'center', alignItems: 'center' },
  modalItemText: { fontSize: 15, color: '#fff', fontWeight: '600' },
  modalItemSubtext: { fontSize: 12, color: '#94A3B8' },
  
  // Delete Modal Styles
  deleteModalContent: { width: '100%', maxWidth: 400, backgroundColor: '#1E293B', borderRadius: 20, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  deleteHeader: { alignItems: 'center', marginBottom: 16 },
  deleteTitle: { fontSize: 18, fontWeight: 'bold', color: '#fff', marginTop: 8 },
  deleteText: { color: '#94A3B8', textAlign: 'center', marginBottom: 20 },
  deleteActions: { flexDirection: 'row', gap: 12, width: '100%' },

  pressed: { opacity: 0.8, transform: [{scale: 0.98}] },
});