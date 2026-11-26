import type {
  ApiError,
  CheckinDTO,
  CheckinInput,
  EvolutionDTO,
  MeResponse,
  MockExamDTO,
  MockExamInput,
  WeeklyPlanDTO,
} from "@mentor-radar/shared";
import { authClient } from "./auth-client";
import { API_URL } from "./config";

/** Erro devolvido pela API (o servidor respondeu). Diferente de erro de rede (sem resposta). */
export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly issues: { path: string; message: string }[] = [],
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

/** Falha de conectividade: vale a pena tentar de novo mais tarde. */
export function isNetworkError(error: unknown): boolean {
  return !(error instanceof ApiRequestError);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const cookie = await authClient.getCookie();
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  if (cookie) headers.set("Cookie", cookie);
  const response = await fetch(`${API_URL}/api/v1${path}`, {
    ...init,
    credentials: "omit",
    headers,
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiError | null;
    throw new ApiRequestError(
      body?.error.message ?? `Erro ${response.status}`,
      response.status,
      body?.error.code ?? "unknown",
      body?.error.issues ?? [],
    );
  }
  return (await response.json()) as T;
}

/** Endpoints da API v1, tipados com os contratos de @mentor-radar/shared. */
export const api = {
  me: () => request<MeResponse>("/me"),
  evolution: () => request<EvolutionDTO>("/evolution"),
  checkins: (limit = 8) => request<CheckinDTO[]>(`/checkins?limit=${limit}`),
  saveCheckin: (input: CheckinInput) =>
    request<CheckinDTO>("/checkins", { method: "POST", body: JSON.stringify(input) }),
  exams: () => request<MockExamDTO[]>("/mock-exams"),
  saveExam: (input: MockExamInput) =>
    request<MockExamDTO>("/mock-exams", { method: "POST", body: JSON.stringify(input) }),
  currentPlan: () => request<{ plan: WeeklyPlanDTO | null }>("/plans/current"),
  togglePlanItem: (id: string, done: boolean) =>
    request<{ id: string; done: boolean }>(`/plan-items/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ done }),
    }),
};
