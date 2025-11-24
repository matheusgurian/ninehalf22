import { createStackNavigator } from "@react-navigation/stack";
import { onAuthStateChanged, User } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StatusBar, View } from 'react-native';

// Contexto Global
import { CartProvider } from "../../src/context/CartContext";

// Importação de Tipos Globais (Quebra a dependência circular)
import { RootStackParamList } from "../../src/types/global";

// Telas do Sistema
import AlimentacaoScreen from "../../src/screens/AlimentacaoScreen";
import LoginScreen from "../../src/screens/Auth/LoginScreen";
import RegisterScreen from "../../src/screens/Auth/RegisterScreen";
import BiometriaScreen from "../../src/screens/BiometriaScreen";
import DashboardScreen from "../../src/screens/DashboardScreen";
import HomeScreen from "../../src/screens/HomeScreen";
import ListaUsuarios from "../../src/screens/ListaUsuarios";
import LotesScreen from "../../src/screens/LotesScreen";
import PedidosScreen from "../../src/screens/PedidosScreen";
import PeixesScreen from "../../src/screens/PeixesScreen";
import PerfilScreen from "../../src/screens/PerfilScreen";
import TanquesScreen from "../../src/screens/TanquesScreen";
import MarketAnalyticsScreen from "../../src/screens/TelaPlaceholder";

// Serviços
import { auth } from "../../src/services/connectionFirebase";

const Stack = createStackNavigator<RootStackParamList>();

// --- STACKS DE NAVEGAÇÃO ---

function AuthStack() {
  return (
    <Stack.Navigator 
      screenOptions={{ 
        headerShown: false,
        gestureEnabled: true,
        cardStyle: { backgroundColor: '#0A0F1E' } 
      }}
    >
      <Stack.Screen name="Home" component={HomeScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
    </Stack.Navigator>
  );
}

function AppStack() {
  return (
    <Stack.Navigator 
      screenOptions={{ 
        headerShown: false,
        gestureEnabled: true,
        cardStyle: { backgroundColor: '#0A0F1E' },
        animation: 'slide_from_right'
      }}
    >
      <Stack.Screen name="Dashboard" component={DashboardScreen} />
      <Stack.Screen name="Perfil" component={PerfilScreen} />
      <Stack.Screen name="Tanques" component={TanquesScreen} />
      <Stack.Screen name="Lotes" component={LotesScreen} />
      <Stack.Screen name="Peixes" component={PeixesScreen} />
      <Stack.Screen name="Alimentacao" component={AlimentacaoScreen} />
      <Stack.Screen name="Biometria" component={BiometriaScreen} />
      <Stack.Screen name="Relatorios" component={MarketAnalyticsScreen} />
      <Stack.Screen name="ListaUsuarios" component={ListaUsuarios} />
      <Stack.Screen name="Pedidos" component={PedidosScreen} />
    </Stack.Navigator>
  );
}

export default function RootStack() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (loading) setLoading(false);
    });
    return unsubscribe;
  }, [loading]);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0A0F1E' }}>
        <StatusBar barStyle="light-content" backgroundColor="#0A0F1E" />
        <ActivityIndicator size="large" color="#F59E0B" />
      </View>
    );
  }

  return (
    <CartProvider>
      {user ? <AppStack /> : <AuthStack />}
    </CartProvider>
  );
}