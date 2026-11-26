import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
  type PressableProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-background">
      {scroll ? (
        <ScrollView
          contentContainerClassName="gap-4 px-4 pb-10 pt-2"
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View className="flex-1 gap-4 px-4 pt-2">{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Title({ children, subtitle }: { children: ReactNode; subtitle?: string }) {
  return (
    <View className="gap-1 pt-2">
      <Text accessibilityRole="header" className="text-2xl font-bold text-foreground">
        {children}
      </Text>
      {subtitle ? <Text className="text-sm text-muted-foreground">{subtitle}</Text> : null}
    </View>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <View className={`gap-3 rounded-xl border border-border bg-card p-4 ${className}`}>
      {children}
    </View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text className="text-base font-semibold text-foreground">{children}</Text>;
}

interface ButtonProps extends Omit<PressableProps, "children"> {
  title: string;
  variant?: "primary" | "outline" | "ghost";
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({
  title,
  variant = "primary",
  loading,
  disabled,
  icon,
  ...props
}: ButtonProps) {
  const base = "h-12 flex-row items-center justify-center gap-2 rounded-xl px-5";
  const styles = {
    primary: "bg-primary",
    outline: "border border-border bg-card",
    ghost: "",
  }[variant];
  const text = variant === "primary" ? "text-primary-foreground" : "text-foreground";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled || loading), busy: Boolean(loading) }}
      disabled={disabled || loading}
      className={`${base} ${styles} ${disabled || loading ? "opacity-50" : "active:opacity-80"}`}
      {...props}
    >
      {loading ? <ActivityIndicator color={variant === "primary" ? "#fff" : undefined} /> : icon}
      <Text className={`text-base font-semibold ${text}`}>{title}</Text>
    </Pressable>
  );
}

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <View className="min-w-[46%] flex-1 gap-1 rounded-xl border border-border bg-card p-4">
      <Text className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </Text>
      <Text className="text-2xl font-bold text-foreground">{value}</Text>
      {hint ? <Text className="text-xs text-muted-foreground">{hint}</Text> : null}
    </View>
  );
}

export function Banner({
  tone,
  children,
}: {
  tone: "info" | "success" | "warning" | "danger";
  children: ReactNode;
}) {
  const styles = {
    info: "bg-accent",
    success: "bg-success/15",
    warning: "bg-warning/15",
    danger: "bg-danger/15",
  }[tone];
  const text = {
    info: "text-accent-foreground",
    success: "text-success",
    warning: "text-warning",
    danger: "text-danger",
  }[tone];
  return (
    <View accessibilityRole="alert" className={`rounded-xl px-4 py-3 ${styles}`}>
      <Text className={`text-sm font-medium ${text}`}>{children}</Text>
    </View>
  );
}

export function Loading() {
  return (
    <View className="flex-1 items-center justify-center py-20">
      <ActivityIndicator />
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Card className="items-center">
      <Text className="text-center text-sm text-muted-foreground">{message}</Text>
      <Button title="Tentar de novo" variant="outline" onPress={onRetry} />
    </Card>
  );
}
