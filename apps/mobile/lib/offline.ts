import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { api, isNetworkError } from "./api";
import { createOutbox } from "./outbox";

export const outbox = createOutbox(AsyncStorage, api.saveCheckin, isNetworkError);

/**
 * Sincroniza a fila offline quando a conexão volta ou o app volta para o primeiro plano,
 * e devolve quantos check-ins ainda estão esperando.
 */
export function useOutboxSync() {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(0);

  const refresh = useCallback(async () => setPending((await outbox.list()).length), []);

  const sync = useCallback(async () => {
    const result = await outbox.flush();
    setPending(result.remaining);
    if (result.sent > 0) await queryClient.invalidateQueries();
    return result;
  }, [queryClient]);

  useEffect(() => {
    void refresh().then(sync);
    const unsubscribeNet = NetInfo.addEventListener((state) => {
      if (state.isConnected && state.isInternetReachable !== false) void sync();
    });
    const appState = AppState.addEventListener("change", (status) => {
      if (status === "active") void sync();
    });
    return () => {
      unsubscribeNet();
      appState.remove();
    };
  }, [refresh, sync]);

  return { pending, refresh, sync };
}
