import "server-only";
import pino from "pino";

/** Logs estruturados em JSON (stdout) — o formato que coletores do Kubernetes esperam. */
export const logger = pino({
  level: process.env.LOG_LEVEL ?? (process.env.NODE_ENV === "production" ? "info" : "debug"),
  base: { service: "mentor-radar-web" },
  redact: ["req.headers.cookie", "req.headers.authorization", "password", "*.password"],
});
