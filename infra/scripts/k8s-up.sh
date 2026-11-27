#!/usr/bin/env bash
# Sobe o Mentor Radar inteiro num cluster Kubernetes local (kind):
# ingress-nginx, metrics-server (necessário para o HPA), Postgres, migrations, seed e a aplicação.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
CLUSTER="mentor-radar"
NS="mentor-radar"
INGRESS_NGINX_VERSION="controller-v1.12.1"
METRICS_SERVER_VERSION="v0.7.2"

need() { command -v "$1" >/dev/null 2>&1 || { echo "❌ Precisa de '$1' instalado ($2)"; exit 1; }; }
need docker "https://docs.docker.com/get-docker/"
need kind "brew install kind"
need kubectl "brew install kubectl"

step() { printf "\n\033[1;36m▶ %s\033[0m\n" "$1"; }

# As imagens são construídas ANTES de criar o cluster: o build do Next consome bastante memória
# e não deve disputar a VM do Docker com os 3 nós do kind.
step "Construindo as imagens Docker (web + migrator)"
docker build --target runner -t mentor-radar-web:dev "$ROOT"
docker build --target migrator -t mentor-radar-migrator:dev "$ROOT"

if ! kind get clusters | grep -qx "$CLUSTER"; then
  step "Criando cluster kind ($CLUSTER) com 1 control-plane + 2 workers"
  kind create cluster --config "$ROOT/infra/kind/cluster.yaml"
else
  step "Cluster $CLUSTER já existe — reutilizando"
  # Se o Docker Desktop reiniciou, os nós ficam parados: religa.
  docker start "$CLUSTER-control-plane" "$CLUSTER-worker" "$CLUSTER-worker2" >/dev/null 2>&1 || true
  kubectl --context "kind-$CLUSTER" wait --for=condition=Ready nodes --all --timeout=120s >/dev/null 2>&1 || true
fi
kubectl config use-context "kind-$CLUSTER" >/dev/null

step "Instalando ingress-nginx"
kubectl apply -f "https://raw.githubusercontent.com/kubernetes/ingress-nginx/$INGRESS_NGINX_VERSION/deploy/static/provider/kind/deploy.yaml" >/dev/null
step "Instalando metrics-server (é ele que mede a CPU para o HPA)"
kubectl apply -f "https://github.com/kubernetes-sigs/metrics-server/releases/download/$METRICS_SERVER_VERSION/components.yaml" >/dev/null
# No kind os kubelets usam certificado autoassinado.
kubectl -n kube-system patch deployment metrics-server --type=json \
  -p='[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]' >/dev/null 2>&1 || true

step "Carregando as imagens no cluster"
kind load docker-image mentor-radar-web:dev mentor-radar-migrator:dev --name "$CLUSTER"

step "Aguardando o ingress-nginx ficar pronto"
kubectl -n ingress-nginx wait --for=condition=ready pod -l app.kubernetes.io/component=controller --timeout=180s

step "Aplicando os manifestos (kustomize overlay dev)"
# Jobs são imutáveis: remove os anteriores para rodar de novo.
kubectl -n "$NS" delete job mentor-radar-migrate mentor-radar-seed --ignore-not-found >/dev/null 2>&1 || true
kubectl apply -k "$ROOT/infra/k8s/overlays/dev"

step "Aguardando Postgres, migrations e seed"
kubectl -n "$NS" rollout status statefulset/postgres --timeout=180s
kubectl -n "$NS" wait --for=condition=complete job/mentor-radar-migrate --timeout=300s
kubectl -n "$NS" wait --for=condition=complete job/mentor-radar-seed --timeout=300s

step "Aguardando a aplicação"
kubectl -n "$NS" rollout restart deployment/mentor-radar-web >/dev/null
kubectl -n "$NS" rollout status deployment/mentor-radar-web --timeout=300s

echo
kubectl -n "$NS" get pods,svc,ingress,hpa
echo
echo "✅ Mentor Radar rodando no Kubernetes: http://localhost"
echo "   Veja o autoscaling:   pnpm k8s:load   (em outro terminal: kubectl -n $NS get hpa -w)"
echo "   Derrubar tudo:        pnpm k8s:down"
