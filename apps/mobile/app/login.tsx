import { Redirect } from "expo-router";
import { GraduationCap } from "lucide-react-native";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Text, TextInput, View } from "react-native";
import { Banner, Button, Card, Screen } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import { DEMO_ACCOUNT } from "@/lib/config";

export default function LoginScreen() {
  const { data: session, isPending } = authClient.useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState<"demo" | "form" | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isPending && session) return <Redirect href="/" />;

  const signIn = async (mode: "demo" | "form") => {
    setError(null);
    setLoading(mode);
    const credentials = mode === "demo" ? DEMO_ACCOUNT : { email: email.trim(), password };
    const { error: authError } = await authClient.signIn.email(credentials);
    setLoading(null);
    if (authError) {
      setError(
        authError.status === 401
          ? "E-mail ou senha incorretos."
          : "Não foi possível conectar ao servidor. Confira se a API está rodando e a URL em EXPO_PUBLIC_API_URL.",
      );
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="gap-6 pt-10"
      >
        <View className="items-center gap-3">
          <View className="h-16 w-16 items-center justify-center rounded-2xl bg-primary">
            <Text className="text-3xl">📡</Text>
          </View>
          <Text className="text-3xl font-bold text-foreground">Mentor Radar</Text>
          <Text className="text-center text-base text-muted-foreground">
            Seu check-in diário, seu plano da semana e sua evolução até a aprovação.
          </Text>
        </View>

        <Card>
          <Text className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Demonstração · dados fictícios
          </Text>
          <Button
            title="Entrar como Aluno (demo)"
            icon={<GraduationCap size={18} color="white" />}
            onPress={() => signIn("demo")}
            loading={loading === "demo"}
            disabled={loading !== null}
          />
        </Card>

        <Card>
          <Text className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Com sua conta
          </Text>
          <TextInput
            accessibilityLabel="E-mail"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="E-mail"
            value={email}
            onChangeText={setEmail}
            className="h-12 rounded-xl border border-border bg-background px-3 text-base text-foreground"
          />
          <TextInput
            accessibilityLabel="Senha"
            secureTextEntry
            autoComplete="password"
            placeholder="Senha"
            value={password}
            onChangeText={setPassword}
            className="h-12 rounded-xl border border-border bg-background px-3 text-base text-foreground"
          />
          <Button
            title="Entrar"
            variant="outline"
            onPress={() => signIn("form")}
            loading={loading === "form"}
            disabled={loading !== null || !email || password.length < 8}
          />
        </Card>

        {error ? <Banner tone="danger">{error}</Banner> : null}
      </KeyboardAvoidingView>
    </Screen>
  );
}
