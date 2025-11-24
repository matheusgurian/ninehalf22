import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from "@react-navigation/native";
import { get, ref, update } from "firebase/database";
import { memo, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  ImageBackground,
  KeyboardAvoidingView,
  KeyboardTypeOptions,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { auth, database } from "../services/connectionFirebase";

// ==================== INTERFACES ====================
interface InputFieldProps {
  label: string;
  value: string;
  onChangeText?: (text: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  editable?: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  maxLength?: number;
}

// ==================== COMPONENTE DE INPUT LOCAL ====================
const InputField = memo(({ 
  label, 
  value, 
  onChangeText, 
  placeholder, 
  keyboardType = "default", 
  editable = true, 
  icon, 
  maxLength 
}: InputFieldProps) => {
  const [isFocused, setIsFocused] = useState(false);
  
  return (
    <View style={styles.modernInputContainer}>
      <Text style={[
        styles.modernLabel,
        isFocused && styles.modernLabelFocused,
        !editable && styles.modernLabelDisabled
      ]}>
        {label}
      </Text>
      <View style={[
        styles.inputWrapper,
        isFocused && styles.inputWrapperFocused,
        !editable && styles.inputWrapperDisabled
      ]}>
        <Ionicons 
          name={icon} 
          size={20} 
          color={isFocused ? "#F59E0B" : editable ? "#64748B" : "#475569"} 
          style={styles.inputIcon}
        />
        <TextInput
          style={[
            styles.modernInput,
            !editable && styles.modernInputDisabled
          ]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          keyboardType={keyboardType}
          editable={editable}
          placeholderTextColor="#475569"
          maxLength={maxLength}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
        />
      </View>
    </View>
  );
});

// ==================== TELA PRINCIPAL ====================
export default function PerfilScreen() {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  // Animações
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  
  const [profile, setProfile] = useState({
    nome: "",
    productionType: "", // Mapeado: Tamanho do Tênis
    telefone: "",
    nomePropriedade: "", // Mapeado: Endereço
    cidade: "",
    estado: "",
  });
  
  const user = auth.currentUser;

  useEffect(() => {
    if (!user) {
      Alert.alert("Erro", "Usuário não autenticado.");
      navigation.goBack();
      return;
    }

    const userRef = ref(database, `users/${user.uid}/profile`);
    get(userRef).then((snapshot) => {
      if (snapshot.exists()) {
        setProfile(snapshot.val());
      }
    })
    .catch(() => {
      Alert.alert("Erro", "Não foi possível carregar os dados.");
    })
    .finally(() => {
      setLoading(false);
      
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.spring(slideAnim, {
          toValue: 0,
          tension: 50,
          friction: 8,
          useNativeDriver: true,
        }),
      ]).start();
    });
  }, [user, navigation]);

  const handleSave = async () => {
    if (!user) return;
    
    if (!profile.nome.trim()) {
      Alert.alert("Atenção", "Por favor, informe seu nome completo.");
      return;
    }

    setSaving(true);
    try {
      const userRef = ref(database, `users/${user.uid}/profile`);
      await update(userRef, {
        ...profile,
        updatedAt: new Date().toISOString()
      });
      Alert.alert("Sucesso", "Perfil atualizado!", [
        { text: "OK", onPress: () => navigation.goBack() }
      ]);
    } catch {
      Alert.alert("Erro", "Não foi possível salvar as alterações.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#F59E0B" />
        <Text style={styles.loadingText}>Carregando perfil...</Text>
      </View>
    );
  }

  return (
    <ImageBackground 
      source={require('../../assets/images/logo.jpg')}
      style={styles.backgroundImage}
      blurRadius={15}
    >
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <View style={styles.overlay} />
      
      <KeyboardAvoidingView 
        style={{ flex: 1 }} 
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView 
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {/* HEADER */}
          <View style={styles.headerRow}>
            <Pressable
              style={({ pressed }) => [
                styles.backButton,
                pressed && styles.buttonPressed
              ]}
              onPress={() => navigation.goBack()}
            >
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </Pressable>
            <Text style={styles.headerTitle}>Member Profile</Text>
            <View style={{width: 40}} /> 
          </View>

          {/* MEMBER CARD */}
          <Animated.View 
            style={[
              styles.memberCard,
              { 
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }]
              }
            ]}
          >
            <View style={styles.memberCardGlow} />
            <View style={styles.memberCardTop}>
              <Ionicons name="footsteps" size={32} color="#F59E0B" />
              <View style={styles.memberBadge}>
                <Text style={styles.memberBadgeText}>VERIFIED</Text>
              </View>
            </View>
            
            <View style={styles.memberCardContent}>
              <Text style={styles.memberLabel}>NOME DO MEMBRO</Text>
              <Text style={styles.memberName} numberOfLines={1}>
                {profile.nome.toUpperCase() || "NOVO USUÁRIO"}
              </Text>
              
              <View style={styles.memberDetailsRow}>
                <View>
                  <Text style={styles.memberLabel}>ID</Text>
                  <Text style={styles.memberValue}>
                    {user?.uid.substring(0, 8).toUpperCase()}
                  </Text>
                </View>
                <View>
                  <Text style={styles.memberLabel}>TAMANHO</Text>
                  <Text style={styles.memberValue}>{profile.productionType || "N/A"}</Text>
                </View>
              </View>
            </View>
          </Animated.View>

          {/* FORMULÁRIO */}
          <Animated.View 
            style={[
              styles.formContainer,
              { opacity: fadeAnim }
            ]}
          >
            <View style={styles.sectionHeader}>
              <Ionicons name="person-outline" size={20} color="#F59E0B" />
              <Text style={styles.sectionTitle}>Dados Pessoais</Text>
            </View>

            <InputField
              label="Nome Completo"
              icon="person-outline"
              value={profile.nome}
              onChangeText={(text: string) => setProfile(p => ({ ...p, nome: text }))}
              placeholder="Seu nome completo"
            />

            <InputField
              label="E-mail"
              icon="mail-outline"
              value={user?.email || ""}
              editable={false}
              placeholder="Seu e-mail"
            />

            <InputField
              label="Celular / WhatsApp"
              icon="logo-whatsapp"
              value={profile.telefone}
              onChangeText={(text: string) => setProfile(p => ({ ...p, telefone: text }))}
              placeholder="(00) 00000-0000"
              keyboardType="phone-pad"
            />

            <View style={styles.divider} />

            <View style={styles.sectionHeader}>
              <Ionicons name="location-outline" size={20} color="#F59E0B" />
              <Text style={styles.sectionTitle}>Envio & Preferências</Text>
            </View>

            <InputField
              label="Endereço de Entrega"
              icon="home-outline"
              value={profile.nomePropriedade}
              onChangeText={(text: string) => setProfile(p => ({ ...p, nomePropriedade: text }))}
              placeholder="Rua, Número, Bairro..."
            />

            <View style={styles.rowInputs}>
              <View style={{flex: 2, marginRight: 12}}>
                <InputField
                  label="Cidade"
                  icon="business-outline"
                  value={profile.cidade}
                  onChangeText={(text: string) => setProfile(p => ({ ...p, cidade: text }))}
                  placeholder="Sua cidade"
                />
              </View>
              <View style={{flex: 1}}>
                <InputField
                  label="UF"
                  icon="map-outline"
                  value={profile.estado}
                  onChangeText={(text: string) => setProfile(p => ({ ...p, estado: text.toUpperCase() }))}
                  placeholder="XX"
                  maxLength={2}
                />
              </View>
            </View>

            <InputField
              label="Meu Tamanho (Padrão)"
              icon="resize-outline"
              value={profile.productionType}
              onChangeText={(text: string) => setProfile(p => ({ ...p, productionType: text }))}
              placeholder="Ex: 41 BR / 9.5 US"
            />
          </Animated.View>

          {/* BOTÕES DE AÇÃO */}
          <View style={styles.actionsContainer}>
            <Pressable
              style={({ pressed }) => [
                styles.cancelButton,
                pressed && styles.buttonPressed
              ]}
              onPress={() => navigation.goBack()}
            >
              <Text style={styles.cancelText}>Cancelar</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.saveButton,
                pressed && styles.buttonPressed,
                saving && styles.saveButtonDisabled
              ]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Ionicons name="save-outline" size={20} color="#fff" />
              )}
              <Text style={styles.saveText}>{saving ? "Salvando..." : "Salvar Alterações"}</Text>
            </Pressable>
          </View>

          <View style={{height: 40}} />
        </ScrollView>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
}

// ==================== STYLES ====================
const styles = StyleSheet.create({
  backgroundImage: {
    flex: 1,
    backgroundColor: '#0A0F1E',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(10, 15, 30, 0.9)',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0A0F1E',
  },
  loadingText: {
    marginTop: 16,
    color: '#94A3B8',
    fontSize: 16,
  },
  
  scrollContent: {
    paddingTop: (Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 50) + 10,
    paddingHorizontal: 20,
    paddingBottom: 30,
  },
  
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 0.5,
  },
  
  memberCard: {
    height: 200,
    borderRadius: 24,
    backgroundColor: '#1E293B',
    padding: 24,
    marginBottom: 32,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
    position: 'relative',
  },
  memberCardGlow: {
    position: 'absolute',
    top: -50,
    right: -50,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: '#F59E0B',
    opacity: 0.15,
    shadowColor: "#F59E0B",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 40,
    elevation: 10,
  },
  memberCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  memberBadge: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  memberBadgeText: {
    color: '#F59E0B',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  memberCardContent: {
    marginTop: 'auto',
  },
  memberLabel: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 4,
  },
  memberName: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 16,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  memberDetailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  memberValue: {
    color: '#E2E8F0',
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 1,
  },

  formContainer: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    marginVertical: 24,
  },
  rowInputs: {
    flexDirection: 'row',
  },
  
  modernInputContainer: {
    marginBottom: 16,
  },
  modernLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
    marginBottom: 6,
    marginLeft: 4,
  },
  modernLabelFocused: {
    color: '#F59E0B',
  },
  modernLabelDisabled: {
    color: '#475569',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  inputWrapperFocused: {
    borderColor: '#F59E0B',
    backgroundColor: 'rgba(245, 158, 11, 0.05)',
  },
  inputWrapperDisabled: {
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderColor: 'transparent',
  },
  inputIcon: {
    paddingLeft: 12,
  },
  modernInput: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 10,
    fontSize: 15,
    color: '#fff',
    fontWeight: '500',
  },
  modernInputDisabled: {
    color: '#64748B',
  },

  actionsContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  cancelText: {
    color: '#94A3B8',
    fontWeight: '700',
    fontSize: 15,
  },
  saveButton: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 14,
    backgroundColor: '#F59E0B',
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  saveButtonDisabled: {
    backgroundColor: '#D97706',
    opacity: 0.7,
  },
  saveText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 15,
    letterSpacing: 0.5,
  },
  buttonPressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.9,
  },
});