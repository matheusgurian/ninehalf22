import React, { useState, useEffect } from "react";
import {
  View, Text, TextInput, StyleSheet, Pressable, Alert, FlatList,
  ListRenderItem, ScrollView, Modal, ActivityIndicator, StatusBar, ImageBackground, Dimensions
} from "react-native";
import { ref, onValue, push, set } from "firebase/database";
import { database, auth } from "../services/connectionFirebase";
import { Lote, AlimentacaoRegistro } from "../../app/(tabs)";
import { Ionicons } from "@expo/vector-icons";

const { width } = Dimensions.get('window');

// --- LÓGICA DA TABELA DE "INSUMOS" (Adaptada visualmente) ---
// Lógica original mantida, apenas reinterpretada visualmente
const getTaxaPorPeso = (pesoGramas: number): number => {
  if (pesoGramas <= 5) return 0.10;   
  if (pesoGramas <= 20) return 0.08;  
  if (pesoGramas <= 50) return 0.06;  
  if (pesoGramas <= 100) return 0.05; 
  if (pesoGramas <= 200) return 0.04; 
  if (pesoGramas <= 400) return 0.03; 
  return 0.02; 
};

const getFatorTemperatura = (tempCelsius: number): number => {
  if (tempCelsius < 18) return 0.5;
  if (tempCelsius < 22) return 0.8;
  if (tempCelsius > 30) return 0.9;
  return 1.0; 
};

const getFrequenciaPorPeso = (pesoGramas: number): string => {
  if (pesoGramas < 20) return "High Intensity (4-6x)";
  if (pesoGramas < 100) return "Medium Care (3-4x)";
  return "Standard Clean (2-3x)";
};

// --- TELA PRINCIPAL ---
export default function AlimentacaoScreen() {
  const [lotes, setLotes] = useState<Lote[]>([]);
  const [registros, setRegistros] = useState<AlimentacaoRegistro[]>([]);
  const [selectedLote, setSelectedLote] = useState<Lote | null>(null);
  const [isLoteModalVisible, setIsLoteModalVisible] = useState(false);
  const user = auth.currentUser;

  // Estados da Calculadora
  const [pesoMedio, setPesoMedio] = useState('');
  const [temperatura, setTemperatura] = useState('');
  const [calculo, setCalculo] = useState<any>(null);

  // Estados do Registro
  const [qtdFornecida, setQtdFornecida] = useState('');
  const [sobras, setSobras] = useState('');

  // Busca lotes e registros do lote selecionado
  useEffect(() => {
    if (!user) return;
    const lotesRef = ref(database, `users/${user.uid}/lots`);
    const unsubLotes = onValue(lotesRef, s => {
      setLotes(s.val() ? Object.keys(s.val()).map(k => ({ id: k, ...s.val()[k] })) : []);
    });

    let unsubRegistros = () => {};
    if (selectedLote) {
      const registrosRef = ref(database, `users/${user.uid}/alimentacao/${selectedLote.id}`);
      unsubRegistros = onValue(registrosRef, s => {
        const data = s.val();
        const loadedData = data ? Object.keys(data).map(k => ({ id: k, ...data[k] })) : [];
        setRegistros(loadedData.sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime()));
      });
    } else {
      setRegistros([]);
    }

    return () => {
      unsubLotes();
      unsubRegistros();
    };
  }, [user, selectedLote]);

  const handleSelectLote = (lote: Lote) => {
    setSelectedLote(lote);
    setPesoMedio('');
    setTemperatura('');
    setCalculo(null);
    setQtdFornecida('');
    setSobras('');
    setIsLoteModalVisible(false);
  };
  
  const handleCalcular = () => {
    if (!selectedLote || !pesoMedio || !temperatura) {
      return Alert.alert("Atenção", "Selecione um drop e preencha os parâmetros.");
    }
    const peso = parseFloat(pesoMedio.replace(',', '.'));
    const temp = parseFloat(temperatura.replace(',', '.'));
    const biomassa = (selectedLote.quantidade * peso) / 1000; // em Kg
    const taxaBase = getTaxaPorPeso(peso);
    const fatorTemp = getFatorTemperatura(temp);
    const taxaAjustada = taxaBase * fatorTemp;
    const racaoDiaria = biomassa * taxaAjustada * 1000; // em gramas
    const frequencia = getFrequenciaPorPeso(peso);

    setCalculo({
      biomassa,
      taxaRecomendada: taxaAjustada * 100,
      racaoDiaria,
      frequencia,
    });
  };

  const handleRegistrar = async () => {
    if (!user || !selectedLote || !qtdFornecida) {
      return Alert.alert("Atenção", "Selecione um drop e informe a quantidade utilizada.");
    }
    
    const newRegistroRef = push(ref(database, `users/${user.uid}/alimentacao/${selectedLote.id}`));
    try {
      await set(newRegistroRef, {
        data: new Date().toISOString(),
        loteId: selectedLote.id,
        loteNome: selectedLote.nomeLote,
        quantidadeFornecida: parseFloat(qtdFornecida.replace(',', '.')) || 0,
        sobrasEstimadas: parseFloat(sobras.replace(',', '.')) || 0,
        biomassaCalculada: calculo?.biomassa || 0,
        taxaAlimentarAplicada: calculo?.taxaRecomendada || 0,
      });
      Alert.alert("Sucesso", "Manutenção registrada!");
      setQtdFornecida('');
      setSobras('');
    } catch (e) {
      Alert.alert("Erro", "Não foi possível salvar o registro.");
    }
  };
  
  const renderRegistroItem: ListRenderItem<AlimentacaoRegistro> = ({ item }) => (
    <View style={styles.listItem}>
      <View style={styles.listItemHeader}>
        <View style={styles.dateContainer}>
          <Ionicons name="calendar-outline" size={14} color="#EC4899" />
          <Text style={styles.listItemDate}>
            {new Date(item.data).toLocaleDateString('pt-BR')}
          </Text>
        </View>
        <Text style={styles.listItemTime}>
          {new Date(item.data).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </View>
      
      <View style={styles.listDetailsRow}>
        <View style={styles.detailBadge}>
          <Text style={styles.detailLabel}>Aplicado</Text>
          <Text style={styles.detailValue}>{item.quantidadeFornecida}ml</Text>
        </View>
        
        {item.sobrasEstimadas > 0 && (
          <View style={[styles.detailBadge, styles.wasteBadge]}>
            <Text style={styles.detailLabel}>Perda</Text>
            <Text style={[styles.detailValue, {color: '#EF4444'}]}>{item.sobrasEstimadas}ml</Text>
          </View>
        )}
      </View>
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

      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Sneaker Care</Text>
          <Text style={styles.subtitle}>Gestão de Limpeza & Manutenção</Text>
        </View>

        {/* Seletor de Lote (Drop) */}
        <Pressable 
          style={({pressed}) => [styles.selectButton, pressed && styles.pressed]} 
          onPress={() => setIsLoteModalVisible(true)}
        >
          <View style={styles.selectButtonContent}>
            <View style={styles.selectIconBox}>
              <Ionicons name="layers" size={24} color="#EC4899" />
            </View>
            <View>
              <Text style={styles.selectLabel}>Coleção Selecionada</Text>
              <Text style={styles.selectButtonText}>
                {selectedLote ? selectedLote.nomeLote : "Selecione um Drop"}
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-down" size={20} color="#64748B" />
        </Pressable>

        {selectedLote && (
          <>
            {/* Calculadora */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Ionicons name="calculator-outline" size={24} color="#EC4899" />
                <Text style={styles.cardTitle}>Calculadora de Insumos</Text>
              </View>
              
              <Text style={styles.cardDescription}>
                Estime a quantidade de produtos de limpeza com base no peso e condições.
              </Text>

              <View style={styles.inputRow}>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Peso Médio/Par (g)</Text>
                  <TextInput 
                    style={styles.input} 
                    placeholder="Ex: 450" 
                    value={pesoMedio} 
                    onChangeText={setPesoMedio} 
                    keyboardType="numeric"
                    placeholderTextColor="#64748B"
                  />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Temp. Estufa (°C)</Text>
                  <TextInput 
                    style={styles.input} 
                    placeholder="Ex: 25" 
                    value={temperatura} 
                    onChangeText={setTemperatura} 
                    keyboardType="numeric"
                    placeholderTextColor="#64748B"
                  />
                </View>
              </View>

              <Pressable 
                style={({pressed}) => [styles.actionButton, pressed && styles.pressed]} 
                onPress={handleCalcular}
              >
                <Text style={styles.actionButtonText}>Calcular Dosagem</Text>
                <Ionicons name="flask-outline" size={20} color="#fff" />
              </Pressable>
            </View>
            
            {/* Resultados do Cálculo */}
            {calculo && (
              <View style={styles.resultCard}>
                <View style={styles.resultHeader}>
                  <Text style={styles.resultTitle}>Plano de Aplicação</Text>
                  <View style={styles.resultBadge}>
                    <Text style={styles.resultBadgeText}>Recomendado</Text>
                  </View>
                </View>

                <View style={styles.resultGrid}>
                  <View style={styles.resultItem}>
                    <Text style={styles.resultLabel}>Peso Total</Text>
                    <Text style={styles.resultValue}>{calculo.biomassa.toFixed(2)} kg</Text>
                  </View>
                  <View style={styles.resultItem}>
                    <Text style={styles.resultLabel}>Taxa Aplicação</Text>
                    <Text style={styles.resultValue}>{calculo.taxaRecomendada.toFixed(2)} %</Text>
                  </View>
                  <View style={styles.resultItem}>
                    <Text style={styles.resultLabel}>Solução (ml)</Text>
                    <Text style={[styles.resultValue, {color: '#EC4899'}]}>{calculo.racaoDiaria.toFixed(0)} ml</Text>
                  </View>
                  <View style={[styles.resultItem, { width: '100%' }]}>
                    <Text style={styles.resultLabel}>Ciclo Recomendado</Text>
                    <Text style={styles.resultValue}>{calculo.frequencia}</Text>
                  </View>
                </View>
              </View>
            )}

            {/* Registro Manual */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Ionicons name="create-outline" size={24} color="#EC4899" />
                <Text style={styles.cardTitle}>Registrar Manutenção</Text>
              </View>

              <View style={styles.inputRow}>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Produto Usado (ml)</Text>
                  <TextInput 
                    style={styles.input} 
                    placeholder="Qtd. Real" 
                    value={qtdFornecida} 
                    onChangeText={setQtdFornecida} 
                    keyboardType="numeric"
                    placeholderTextColor="#64748B"
                  />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Desperdício (ml)</Text>
                  <TextInput 
                    style={styles.input} 
                    placeholder="Sobra/Perda" 
                    value={sobras} 
                    onChangeText={setSobras} 
                    keyboardType="numeric"
                    placeholderTextColor="#64748B"
                  />
                </View>
              </View>

              <Pressable 
                style={({pressed}) => [styles.saveButton, pressed && styles.pressed]} 
                onPress={handleRegistrar}
              >
                <Text style={styles.saveButtonText}>Confirmar Registro</Text>
                <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
              </Pressable>
            </View>

            {/* Histórico */}
            <View style={styles.historyContainer}>
              <Text style={styles.historyTitle}>Histórico de Cuidados</Text>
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

      {/* Modal de Seleção */}
      <Modal visible={isLoteModalVisible} onRequestClose={() => setIsLoteModalVisible(false)} transparent={true} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Selecione um Drop</Text>
              <Pressable onPress={() => setIsLoteModalVisible(false)}>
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
                  <View>
                    <Text style={styles.modalItemText}>{item.nomeLote}</Text>
                    <Text style={styles.modalItemSubtext}>{item.especie}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="#64748B" style={{marginLeft: 'auto'}} />
                </Pressable>
              )} 
              ListEmptyComponent={<Text style={styles.emptyText}>Nenhum drop ativo.</Text>}
            />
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
  cardTitle: { fontSize: 18, fontWeight: "700", color: '#fff' },
  cardDescription: { fontSize: 13, color: '#94A3B8', marginBottom: 20, lineHeight: 20 },

  // Inputs
  inputRow: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  inputGroup: { flex: 1 },
  inputLabel: { fontSize: 12, color: '#94A3B8', marginBottom: 8, fontWeight: '600' },
  input: { 
    backgroundColor: '#0F172A', 
    borderRadius: 12, 
    padding: 14, 
    fontSize: 16, 
    color: '#fff', 
    borderWidth: 1, 
    borderColor: '#334155' 
  },

  // Buttons
  selectButton: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    backgroundColor: '#1E293B', 
    borderRadius: 16, 
    padding: 16, 
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#EC4899'
  },
  selectButtonContent: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  selectIconBox: { 
    width: 40, height: 40, borderRadius: 12, 
    backgroundColor: 'rgba(236, 72, 153, 0.15)', 
    justifyContent: 'center', alignItems: 'center' 
  },
  selectLabel: { fontSize: 11, color: '#94A3B8', fontWeight: '600', textTransform: 'uppercase' },
  selectButtonText: { fontSize: 16, color: '#fff', fontWeight: '700' },

  actionButton: { 
    backgroundColor: 'rgba(236, 72, 153, 0.15)', 
    padding: 16, 
    borderRadius: 12, 
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#EC4899'
  },
  actionButtonText: { color: '#EC4899', fontWeight: '700', fontSize: 15 },

  saveButton: { 
    backgroundColor: '#EC4899', 
    padding: 16, 
    borderRadius: 12, 
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8
  },
  saveButtonText: { color: '#fff', fontWeight: '700', fontSize: 15 },

  // Results
  resultCard: {
    backgroundColor: 'rgba(236, 72, 153, 0.1)',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(236, 72, 153, 0.3)',
  },
  resultHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  resultTitle: { fontSize: 16, fontWeight: '700', color: '#fff' },
  resultBadge: { backgroundColor: '#EC4899', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  resultBadgeText: { fontSize: 10, color: '#fff', fontWeight: 'bold' },
  resultGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  resultItem: { width: '48%', backgroundColor: '#0F172A', padding: 12, borderRadius: 12 },
  resultLabel: { fontSize: 11, color: '#94A3B8', marginBottom: 4 },
  resultValue: { fontSize: 16, fontWeight: '700', color: '#fff' },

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
  listItemHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  dateContainer: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  listItemDate: { fontSize: 14, fontWeight: '600', color: '#fff' },
  listItemTime: { fontSize: 12, color: '#64748B' },
  listDetailsRow: { flexDirection: 'row', gap: 12 },
  detailBadge: { 
    backgroundColor: '#0F172A', 
    paddingHorizontal: 10, 
    paddingVertical: 6, 
    borderRadius: 8,
    flexDirection: 'row',
    gap: 6
  },
  wasteBadge: { backgroundColor: 'rgba(239, 68, 68, 0.1)' },
  detailLabel: { fontSize: 12, color: '#94A3B8' },
  detailValue: { fontSize: 12, color: '#fff', fontWeight: '700' },
  emptyText: { textAlign: 'center', marginTop: 20, color: '#64748B' },

  // Modal
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.8)' },
  modalContent: { backgroundColor: '#1E293B', padding: 20, borderRadius: 16, width: '90%', maxHeight: '80%', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  modalItem: { 
    paddingVertical: 16, 
    borderBottomWidth: 1, 
    borderBottomColor: 'rgba(255,255,255,0.05)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  modalIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(236, 72, 153, 0.1)', justifyContent: 'center', alignItems: 'center' },
  modalItemText: { fontSize: 16, color: '#fff', fontWeight: '600' },
  modalItemSubtext: { fontSize: 13, color: '#94A3B8' },
  
  pressed: { opacity: 0.8, transform: [{scale: 0.98}] },
});