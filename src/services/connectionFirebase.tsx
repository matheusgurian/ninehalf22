import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, initializeAuth, inMemoryPersistence } from "firebase/auth";
import { getDatabase } from "firebase/database";
import { Platform } from "react-native";

// Configurações do Firebase
const firebaseConfig = {
  apiKey: "AIzaSyBq4irKttBfZTh0QL6FkHAyT1wVBohKTMc",
  authDomain: "ninehalf-febea.firebaseapp.com",
  databaseURL: "https://ninehalf-febea-default-rtdb.firebaseio.com",
  projectId: "ninehalf-febea",
  storageBucket: "ninehalf-febea.firebasestorage.app",
  messagingSenderId: "209021234569",
  appId: "1:209021234569:web:33f69ae2441bb9ea82c558"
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
