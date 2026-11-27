#!/usr/bin/env bash
# Gera carga na aplicação para demonstrar o HorizontalPodAutoscaler criando pods sob demanda.
# Uso: pnpm k8s:load [duração em segundos, padrão 180]
set -euo pipefail

NS="mentor-radar"
DURATION="${1:-180}"
WORKERS=6

if ! kubectl --context kind-mentor-radar -n "$NS" get deployment mentor-radar-web >/dev/null 2>&1; then
  echo "❌ O cluster local não está de pé. Rode antes: pnpm k8s:up"
  exit 1
fi
kubectl config use-context kind-mentor-radar >/dev/null

cleanup() { kubectl -n "$NS" delete deployment load-generator --ignore-not-found >/dev/null; }
trap cleanup EXIT

echo "▶ Disparando $WORKERS geradores de carga por ${DURATION}s contra o Service mentor-radar-web"
kubectl -n "$NS" create deployment load-generator --image=busybox:1.37 --replicas="$WORKERS" -- \
  /bin/sh -c 'while true; do wget -q -O /dev/null http://mentor-radar-web/ ; wget -q -O /dev/null http://mentor-radar-web/login ; done' >/dev/null

echo "▶ Acompanhando o HPA (Ctrl+C para sair antes). Réplicas devem subir quando a CPU passar de 70%."
end=$((SECONDS + DURATION))
while [ $SECONDS -lt $end ]; do
  kubectl -n "$NS" get hpa mentor-radar-web --no-headers \
    -o custom-columns='CPU:.status.currentMetrics[0].resource.current.averageUtilization,ALVO:.spec.metrics[0].resource.target.averageUtilization,REPLICAS:.status.currentReplicas,DESEJADAS:.status.desiredReplicas' \
    | awk -v t="$(date +%H:%M:%S)" '{printf "%s  CPU %s%% (alvo %s%%)  pods: %s → %s\n", t, $1, $2, $3, $4}'
  sleep 10
done
echo "▶ Carga encerrada. O HPA reduz os pods depois de ~5 minutos de calmaria (stabilizationWindow)."
