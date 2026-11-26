import Constants from "expo-constants";
import { Platform } from "react-native";

/**
 * URL da API (o mesmo back-end Next.js do app web).
 * Em desenvolvimento, usa o IP da máquina que roda o Metro — assim funciona no celular com Expo Go.
 */
function defaultApiUrl(): string {
  const host = Constants.expoConfig?.hostUri?.split(":")[0];
  if (host) return `http://${host}:3000`;
  return Platform.OS === "android" ? "http://10.0.2.2:3000" : "http://localhost:3000";
}

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? defaultApiUrl();

/** Conta demo de aluno (dados fictícios, a mesma dos botões do app web). */
export const DEMO_ACCOUNT = {
  email: "aluno@mentorradar.example",
  password: process.env.EXPO_PUBLIC_DEMO_PASSWORD ?? "mentor-radar-demo",
};
