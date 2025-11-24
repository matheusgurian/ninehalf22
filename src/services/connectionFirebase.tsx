import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, initializeAuth, inMemoryPersistence } from "firebase/auth";
import { getDatabase } from "firebase/database";
import { Platform } from "react-native";

// Configurações do Firebase
const firebaseConfig = {
  apiKey: "AIzaSyDiXvKbEZrUkjOV7ZRdAqtQMk3yE2E56DE",
  authDomain: "nine-half-6cb01.firebaseapp.com",
  databaseURL: "https://nine-half-6cb01-default-rtdb.firebaseio.com",
  projectId: "nine-half-6cb01",
  storageBucket: "nine-half-6cb01.firebasestorage.app",
  messagingSenderId: "558765463972",
  appId: "1:558765463972:web:e926425b0c1825b282c931"

};

let app;
let auth: any;

if (!getApps().length) {
  app = initializeApp(firebaseConfig);
  
  // Configuração de Auth simplificada para evitar dependências externas (AsyncStorage)
  // que podem não estar instaladas no ambiente.
  if (Platform.OS === 'web') {
    auth = getAuth(app);
  } else {
    // Para mobile sem AsyncStorage instalado, usamos inMemoryPersistence ou padrão
    // Isso garante que o app rode sem erro de "module not found"
    try {
      auth = initializeAuth(app, {
        persistence: inMemoryPersistence
      });
    } catch (e) {
      auth = getAuth(app);
    }
  }
} else {
  app = getApp();
  auth = getAuth(app);
}

const database = getDatabase(app);

export { auth, database };

