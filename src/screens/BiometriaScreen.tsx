import { Ionicons } from '@expo/vector-icons';
import { onValue, push, ref, remove, set, update } from "firebase/database";
import { useEffect, useState } from "react";
import {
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
  TextInput,
  View
} from "react-native";
import { Lote } from "../../app/(tabs)";
import { DarkButton, DarkInput, DarkSelect } from "../components/common/DarkUI";
import { auth, database } from "../services/connectionFirebase";

const ADMIN_PASSWORD = 'admin123';

// --- TIPOS ---
type SneakerDrop = Lote & {
  marca?: string;
  modelo?: string;
  cor?: string;
  tamanho?: string;
};

interface LegitCheckRecord {
  id: string;
  data: string;
  loteId: string;
  loteNome: string;
  reprovados: number;      
  taxaAprovacao: number;   
  scoreCondicao: number;   
  itemsInspecionados: number;
  condicaoCaixa: string;
  observacoes: string;
  mortalidadeRegistrada?: number;
  sobrevivencia?: number;
  uniformidade?: number;
}

export default function BiometriaScreen() {
  const [lotes, setLotes] = useState<SneakerDrop[]>([]);
  const [registros, setRegistros] = useState<LegitCheckRecord[]>([]);
  const [selectedLote, setSelectedLote] = useState<SneakerDrop | null>(null);
  
  const [isLoteModalVisible, setIsLoteModalVisible] = useState(false);
  const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  
  // Form State
  const [qtdInspecionada, setQtdInspecionada] = useState('');
  const [qtdReprovada, setQtdReprovada] = useState('');
  const [condicaoCaixa, setCondicaoCaixa] = useState('');
  const [observacoes, setObservacoes] = useState('');
  
  // Delete State
  const [recordToDelete, setRecordToDelete] = useState<LegitCheckRecord | null>(null);
  const [passwordInput, setPasswordInput] = useState('');

  const [analise, setAnalise] = useState<{
    taxaAprovacao: number;
    scoreCondicao: number;
    estoqueFinal: number;
    status: 'APROVADO' | 'ATENÇÃO' | 'CRÍTICO';
  } | null>(null);

  const user = auth.currentUser;

  // 1. Carregar Lotes
  useEffect(() => {
    if (!user) return;
    const lotesRef = ref(database, `users/${user.uid}/lots`);
    const unsubLotes = onValue(lotesRef, s => {
      const data = s.val();
      const loadedLotes = data ? Object.keys(data).map(k => ({ id: k, ...data[k] })) as SneakerDrop[] : [];
      setLotes(loadedLotes.filter(l => l.status === 'ativo' && Number(l.quantidade) > 0));
    });
    return () => unsubLotes();
  }, [user]);

  // 2. Carregar Histórico
  useEffect(() => {
    if (!user || !selectedLote) {
      setRegistros([]);
      setAnalise(null);
      return;
    }

    setLoading(true);
    const registrosRef = ref(database, `users/${user.uid}/biometria/${selectedLote.id}`);
    const unsubRegistros = onValue(registrosRef, s => {
      const data = s.val();
      const loadedData = data ? Object.keys(data).map(k => {
        const item = data[k];
        return {
          id: k,
          ...item,
          reprovados: item.reprovados ?? item.mortalidadeRegistrada ?? 0,
          taxaAprovacao: item.taxaAprovacao ?? item.sobrevivencia ?? 0,
          scoreCondicao: item.scoreCondicao ?? item.uniformidade ?? 0,
        } as LegitCheckRecord;
      }) : [];
      
      setRegistros(loadedData.sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime()));
      setLoading(false);
    });
    return () => unsubRegistros();
  }, [user, selectedLote]);

  const handleSelectLote = (lote: SneakerDrop) => {
    setSelectedLote(lote);
    setQtdInspecionada('');
    setQtdReprovada('');
    setCondicaoCaixa('');
    setObservacoes('');
    setAnalise(null);
    setIsLoteModalVisible(false);
  };

  const executarAnalise = () => {
    if (!selectedLote || !qtdInspecionada) return Alert.alert("Dados Insuficientes", "Informe a quantidade inspecionada.");
    
    const total = Number(qtdInspecionada);
    const reprovados = Number(qtdReprovada) || 0;

    if (total <= 0) return Alert.alert("Erro", "Qtd inspecionada deve ser positiva.");
    if (reprovados < 0 || reprovados > total) return Alert.alert("Erro", "Qtd de reprovados inválida.");
    if (total > Number(selectedLote.quantidade)) return Alert.alert("Erro", `Qtd maior que estoque atual (${selectedLote.quantidade}).`);

    const aprovados = total - reprovados;
    const taxaAprovacao = (aprovados / total) * 100;
    
    let score = taxaAprovacao;
    if (condicaoCaixa.toLowerCase().includes('danifi')) score -= 10;
    if (condicaoCaixa.toLowerCase().includes('sem')) score -= 20;
    if (score > 100) score = 100;
    if (score < 0) score = 0;

    let status: 'APROVADO' | 'ATENÇÃO' | 'CRÍTICO' = 'APROVADO';
    if (taxaAprovacao < 95) status = 'ATENÇÃO';
    if (taxaAprovacao < 80) status = 'CRÍTICO';

    setAnalise({
      taxaAprovacao,
      scoreCondicao: score,
      estoqueFinal: Number(selectedLote.quantidade) - reprovados,
      status
    });
  };

  const salvarRelatorio = async () => {
    if (!selectedLote || !analise || !user) return;
    setLoading(true);
    const reprovados = Number(qtdReprovada) || 0;

    try {
      const newRegistroRef = push(ref(database, `users/${user.uid}/biometria/${selectedLote.id}`));
      await set(newRegistroRef, {
        data: new Date().toISOString(),
        loteId: selectedLote.id,
        loteNome: selectedLote.nomeLote,
        reprovados: reprovados,
        mortalidadeRegistrada: reprovados, 
        taxaAprovacao: analise.taxaAprovacao,
        sobrevivencia: analise.taxaAprovacao,
        scoreCondicao: analise.scoreCondicao,
        uniformidade: analise.scoreCondicao,
        itemsInspecionados: Number(qtdInspecionada),
        condicaoCaixa: condicaoCaixa || 'Standard',
        observacoes,
        marca: selectedLote.marca || null,
        modelo: selectedLote.modelo || null,
      });

      if (reprovados > 0) {
        const loteRef = ref(database, `users/${user.uid}/lots/${selectedLote.id}`);
        await update(loteRef, { 
          quantidade: analise.estoqueFinal,
          updatedAt: new Date().toISOString(),
          status: analise.estoqueFinal === 0 ? 'colhido' : selectedLote.status
        });
      }

      Alert.alert("Sucesso", reprovados > 0 ? `Salvo! ${reprovados} removidos do estoque.` : "Relatório salvo!");
      setQtdInspecionada(''); setQtdReprovada(''); setCondicaoCaixa(''); setObservacoes(''); setAnalise(null);

    } catch (e) {
      Alert.alert("Erro", "Falha ao registrar.");
    } finally {
      setLoading(false);
    }
  };

  const confirmDeleteRecord = (record: LegitCheckRecord) => {
    setRecordToDelete(record);
    setPasswordInput('');
    setIsDeleteModalVisible(true);
  };

  const handleDeleteRecord = async () => {
    if (passwordInput !== ADMIN_PASSWORD) return Alert.alert("Acesso Negado", "Senha incorreta.");
    if (!user || !selectedLote || !recordToDelete) return;

    try {
      await remove(ref(database, `users/${user.uid}/biometria/${selectedLote.id}/${recordToDelete.id}`));
      Alert.alert("Sucesso", "Registro excluído.");
      setIsDeleteModalVisible(false);
    } catch (error) {
      Alert.alert("Erro", "Falha ao excluir.");
    }
  };

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'APROVADO': return '#10B981';
      case 'ATENÇÃO': return '#F59E0B';
      case 'CRÍTICO': return '#EF4444';
      default: return '#64748B';
    }
  };

  const renderRegistroItem: ListRenderItem<LegitCheckRecord> = ({ item }) => (
    <View style={styles.listItem}>
      <View style={styles.listItemHeader}>
        <View style={styles.dateWrapper}>
          <Ionicons name="shield-checkmark-outline" size={14} color="#14B8A6" />
          <Text style={styles.listItemTitle}>Check #{item.id.slice(-4).toUpperCase()}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={styles.listItemSubtitle}>
            {new Date(item.data).toLocaleDateString('pt-BR')}
          </Text>
          <Pressable onPress={() => confirmDeleteRecord(item)} style={styles.deleteIconBtn}>
            <Ionicons name="trash-outline" size={16} color="#EF4444" />
          </Pressable>
        </View>
      </View>
      
      <View style={styles.metricsGrid}>
        <View style={styles.metricItem}>
          <Text style={styles.metricLabel}>Qtd. Check</Text>
          <Text style={styles.metricValue}>{item.itemsInspecionados || '-'}</Text>
        </View>
        <View style={styles.metricItem}>
          <Text style={styles.metricLabel}>Aprovação</Text>
          <Text style={[styles.metricValue, {color: item.taxaAprovacao >= 95 ? '#10B981' : '#F59E0B'}]}>
            {item.taxaAprovacao ? item.taxaAprovacao.toFixed(0) : '0'}%
          </Text>
        </View>
        <View style={styles.metricItem}>
          <Text style={styles.metricLabel}>Fakes/Def</Text>
          <Text style={[styles.metricValue, { color: item.reprovados > 0 ? '#EF4444' : '#64748B' }]}>
            {item.reprovados}
          </Text>
        </View>
      </View>

      {item.condicaoCaixa ? (
        <View style={styles.boxCondition}>
          <Text style={styles.boxText}>Box: {item.condicaoCaixa}</Text>
        </View>
      ) : null}
    </View>
  );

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
          <View style={styles.header}>
            <Text style={styles.title}>Legit Check</Text>
            <Text style={styles.subtitle}>Controle de Qualidade & Autenticidade</Text>
          </View>

          <DarkSelect 
            label="Drop Selecionado"
            value={selectedLote ? selectedLote.nomeLote : ""}
            subValue={selectedLote ? `${selectedLote.marca} ${selectedLote.modelo} • ${selectedLote.quantidade} un` : "Toque para selecionar"}
            placeholder="Selecionar Drop"
            icon="scan-circle"
            onPress={() => setIsLoteModalVisible(true)}
          />

          {selectedLote && (
            <>
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <Ionicons name="options-outline" size={20} color="#14B8A6" />
                  <Text style={styles.cardTitle}>Dados da Inspeção</Text>
                </View>

                <View style={styles.inputRow}>
                  <View style={{flex: 1}}>
                    <DarkInput
                      label="Qtd. Inspecionada"
                      value={qtdInspecionada}
                      onChangeText={setQtdInspecionada}
                      placeholder="Total"
                      keyboardType="numeric"
                      style={{marginBottom: 0}}
                    />
                  </View>
                  <View style={{flex: 1}}>
                    <DarkInput
                      label="Reprovados"
                      value={qtdReprovada}
                      onChangeText={setQtdReprovada}
                      placeholder="0"
                      keyboardType="numeric"
                      style={{marginBottom: 0}}
                      error={Number(qtdReprovada) > 0 ? "Defeitos" : undefined}
                    />
                  </View>
                </View>

                <DarkInput
                  label="Condição da Caixa"
                  value={condicaoCaixa}
                  onChangeText={setCondicaoCaixa}
                  placeholder="Ex: 10/10, Amassada, Sem tampa"
                />

                <DarkInput
                  label="Observações Técnicas"
                  value={observacoes}
                  onChangeText={setObservacoes}
                  placeholder="Detalhes sobre cola, costura..."
                  multiline
                  numberOfLines={3}
                />

                <DarkButton 
                  title="Calcular Resultado" 
                  onPress={executarAnalise} 
                  variant="secondary"
                  style={{marginTop: 10}}
                />
              </View>

              {analise && (
                <View style={styles.resultCard}>
                  <View style={styles.cardHeader}>
                    <Text style={styles.cardTitle}>Status: {analise.status}</Text>
                    <View style={[styles.resultBadge, { backgroundColor: getStatusColor(analise.status) }]}>
                      <Ionicons name={analise.status === 'APROVADO' ? 'checkmark' : 'alert'} size={14} color="#fff" />
                    </View>
                  </View>

                  <View style={styles.resultsGrid}>
                    <View style={styles.resultItem}>
                      <Text style={styles.resultLabel}>Aprovação</Text>
                      <Text style={[styles.resultValue, { color: getStatusColor(analise.status) }]}>
                        {analise.taxaAprovacao.toFixed(1)}%
                      </Text>
                    </View>
                    <View style={styles.resultItem}>
                      <Text style={styles.resultLabel}>Condição</Text>
                      <Text style={styles.resultValue}>{analise.scoreCondicao.toFixed(0)}/100</Text>
                    </View>
                    <View style={styles.resultItem}>
                      <Text style={styles.resultLabel}>Novo Estoque</Text>
                      <Text style={styles.resultValue}>{analise.estoqueFinal} pares</Text>
                    </View>
                  </View>

                  <DarkButton 
                    title="Confirmar & Atualizar" 
                    onPress={salvarRelatorio} 
                    loading={loading}
                    icon="save-outline"
                    style={{marginTop: 16, backgroundColor: '#14B8A6'}}
                  />
                </View>
              )}

              <View style={styles.historyContainer}>
                <Text style={styles.historyTitle}>Histórico de Inspeções</Text>
                <FlatList 
                  data={registros} 
                  renderItem={renderRegistroItem} 
                  keyExtractor={item => item.id}
                  scrollEnabled={false}
                  ListEmptyComponent={<Text style={styles.emptyText}>Nenhuma inspeção realizada.</Text>}
                />
              </View>
            </>
          )}
          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal Seleção */}
      <Modal visible={isLoteModalVisible} animationType="fade" onRequestClose={() => setIsLoteModalVisible(false)} transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Selecionar Drop</Text>
              <Pressable onPress={() => setIsLoteModalVisible(false)} style={styles.closeButton}>
                <Ionicons name="close" size={24} color="#fff" />
              </Pressable>
            </View>
            <FlatList 
              data={lotes} 
              keyExtractor={item => item.id} 
              renderItem={({item}) => (
                <Pressable style={styles.modalItem} onPress={() => handleSelectLote(item)}>
                  <View style={styles.modalItemIcon}>
                    <Ionicons name="cube-outline" size={20} color="#14B8A6" />
                  </View>
                  <View style={{flex: 1}}>
                    <Text style={styles.modalItemText}>{item.nomeLote}</Text>
                    <Text style={styles.modalItemSubtext}>{item.marca} {item.modelo} • {item.quantidade} un</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color="#64748B" />
                </Pressable>
              )} 
              ListEmptyComponent={<Text style={styles.emptyText}>Nenhum drop ativo.</Text>}
            />
          </View>
        </View>
      </Modal>

      {/* Modal Delete */}
      <Modal visible={isDeleteModalVisible} transparent animationType="fade" onRequestClose={() => setIsDeleteModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.deleteModalContent}>
            <View style={styles.deleteHeader}>
              <Ionicons name="trash-outline" size={32} color="#EF4444" />
              <Text style={styles.deleteTitle}>Excluir Inspeção</Text>
            </View>
            <Text style={styles.deleteText}>Confirme a senha administrativa para excluir.</Text>
            <TextInput 
              style={styles.passwordInput} 
              placeholder="Senha Admin" 
              secureTextEntry 
              value={passwordInput} 
              onChangeText={setPasswordInput} 
              placeholderTextColor="#64748B"
            />
            <View style={styles.deleteActions}>
              <Pressable style={styles.cancelDeleteButton} onPress={() => setIsDeleteModalVisible(false)}>
                <Text style={styles.cancelDeleteText}>Cancelar</Text>
              </Pressable>
              <Pressable style={styles.confirmDeleteButton} onPress={handleDeleteRecord}>
                <Text style={styles.confirmDeleteText}>Excluir</Text>
              </Pressable>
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
  
  header: { marginBottom: 24, marginTop: 20 },
  title: { fontSize: 28, fontWeight: "900", color: "#fff", letterSpacing: 0.5 },
  subtitle: { fontSize: 14, color: "#14B8A6", fontWeight: "600", textTransform: 'uppercase', letterSpacing: 1 },

  card: { backgroundColor: '#1E293B', padding: 20, borderRadius: 16, marginBottom: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  resultCard: { backgroundColor: '#1E293B', borderRadius: 16, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: 'rgba(20, 184, 166, 0.5)' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#fff', marginLeft: 8 },
  
  inputRow: { flexDirection: 'row', gap: 12, marginBottom: 0 },
  inputGroup: { flex: 1, marginBottom: 16 },
  buttonRow: { marginTop: 10 },
  
  resultsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  resultItem: { width: '30%', flexGrow: 1, backgroundColor: '#0F172A', padding: 12, borderRadius: 12, alignItems: 'center' },
  resultLabel: { fontSize: 10, color: '#94A3B8', marginBottom: 4, textTransform: 'uppercase' },
  resultValue: { fontSize: 16, fontWeight: '700', color: '#fff' },
  resultBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  resultBadgeText: { fontSize: 10, fontWeight: '800', color: '#fff' },

  historyContainer: { marginTop: 10 },
  historyTitle: { fontSize: 18, fontWeight: '700', color: '#fff', marginBottom: 12 },
  listItem: { backgroundColor: '#1E293B', padding: 16, borderRadius: 12, marginBottom: 10, borderLeftWidth: 3, borderLeftColor: '#14B8A6' },
  listItemHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  dateWrapper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  listItemTitle: { fontSize: 14, fontWeight: '600', color: '#fff' },
  listItemSubtitle: { fontSize: 12, color: '#64748B' },
  deleteIconBtn: { padding: 4 },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  metricItem: { },
  metricLabel: { fontSize: 10, color: '#94A3B8', marginBottom: 2 },
  metricValue: { fontSize: 13, fontWeight: '600', color: '#fff' },
  boxCondition: { marginTop: 12, backgroundColor: 'rgba(255,255,255,0.05)', padding: 8, borderRadius: 6, alignSelf: 'flex-start' },
  boxText: { color: '#E2E8F0', fontSize: 11 },

  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.8)' },
  modalContent: { backgroundColor: '#1E293B', width: '90%', maxHeight: '80%', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  closeButton: { padding: 4 },
  modalItem: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  modalItemIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(20, 184, 166, 0.15)', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  modalItemContent: { flex: 1 },
  modalItemText: { fontSize: 15, fontWeight: '600', color: '#fff' },
  modalItemSubtext: { fontSize: 13, color: '#94A3B8', marginTop: 2 },
  
  emptyText: { textAlign: 'center', color: '#64748B', marginTop: 20, fontSize: 14 },
  
  deleteModalContent: { width: '100%', maxWidth: 400, backgroundColor: '#1E293B', borderRadius: 20, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  deleteHeader: { alignItems: 'center', marginBottom: 16 },
  deleteTitle: { fontSize: 18, fontWeight: 'bold', color: '#fff', marginTop: 8 },
  deleteText: { color: '#94A3B8', textAlign: 'center', marginBottom: 20 },
  passwordInput: { width: '100%', backgroundColor: '#0F172A', padding: 14, borderRadius: 12, color: '#fff', marginBottom: 20, borderWidth: 1, borderColor: '#334155' },
  deleteActions: { flexDirection: 'row', gap: 12, width: '100%' },
  cancelDeleteButton: { flex: 1, backgroundColor: '#334155', padding: 14, borderRadius: 12, alignItems: 'center' },
  cancelDeleteText: { color: '#E2E8F0', fontWeight: '600' },
  confirmDeleteButton: { flex: 1, backgroundColor: '#EF4444', padding: 14, borderRadius: 12, alignItems: 'center' },
  confirmDeleteText: { color: '#fff', fontWeight: '700' },

  pressed: { opacity: 0.8, transform: [{scale: 0.98}] },
});