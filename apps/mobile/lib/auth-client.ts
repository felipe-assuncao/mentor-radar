import { expoClient } from "@better-auth/expo/client";
import { createAuthClient } from "better-auth/react";
import * as SecureStore from "expo-secure-store";
import { API_URL } from "./config";

/**
 * Mesmo Better Auth do servidor web. O plugin Expo guarda o cookie de sessão no
 * SecureStore (Keychain/Keystore) e o envia nas chamadas — nenhuma chave fica no app.
 */
export const authClient = createAuthClient({
  baseURL: API_URL,
  plugins: [
    expoClient({
      scheme: "mentorradar",
      storagePrefix: "mentorradar",
      storage: SecureStore,
    }),
  ],
});
