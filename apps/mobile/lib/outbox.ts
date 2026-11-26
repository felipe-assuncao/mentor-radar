import type { CheckinInput } from "@mentor-radar/shared";

/**
 * Fila offline de check-ins.
 *
 * Se o aluno estiver sem internet, o check-in fica salvo no aparelho e é reenviado
 * quando a conexão voltar. O servidor faz upsert por (aluno, data), então reenviar
 * nunca duplica — e, se houver dois check-ins do mesmo dia na fila, vale o mais recente.
 */

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export interface PendingCheckin {
  input: CheckinInput;
  queuedAt: string;
  attempts: number;
}

export interface FlushResult {
  sent: number;
  /** Check-ins recusados pelo servidor (dado inválido) — descartados para não travar a fila. */
  rejected: { input: CheckinInput; reason: string }[];
  remaining: number;
}

const KEY = "mentorradar:outbox:checkins";

export function createOutbox(
  storage: KeyValueStorage,
  send: (input: CheckinInput) => Promise<unknown>,
  isRetryable: (error: unknown) => boolean,
  now: () => Date = () => new Date(),
) {
  const read = async (): Promise<PendingCheckin[]> => {
    try {
      const raw = await storage.getItem(KEY);
      return raw ? (JSON.parse(raw) as PendingCheckin[]) : [];
    } catch {
      return [];
    }
  };
  const write = (items: PendingCheckin[]) => storage.setItem(KEY, JSON.stringify(items));

  let flushing: Promise<FlushResult> | null = null;

  return {
    list: read,

    async enqueue(input: CheckinInput): Promise<void> {
      const items = (await read()).filter((item) => item.input.date !== input.date);
      items.push({ input, queuedAt: now().toISOString(), attempts: 0 });
      items.sort((a, b) => a.input.date.localeCompare(b.input.date));
      await write(items);
    },

    /** Envia direto; se não houver conexão, guarda na fila. */
    async submit(input: CheckinInput): Promise<"sent" | "queued"> {
      try {
        await send(input);
        return "sent";
      } catch (error) {
        if (!isRetryable(error)) throw error;
        await this.enqueue(input);
        return "queued";
      }
    },

    /** Reenvia a fila em ordem. Para no primeiro erro de rede (sem internet de novo). */
    flush(): Promise<FlushResult> {
      flushing ??= (async () => {
        const items = await read();
        const result: FlushResult = { sent: 0, rejected: [], remaining: 0 };
        const keep: PendingCheckin[] = [];
        let offline = false;
        for (const item of items) {
          if (offline) {
            keep.push(item);
            continue;
          }
          try {
            await send(item.input);
            result.sent += 1;
          } catch (error) {
            if (isRetryable(error)) {
              offline = true;
              keep.push({ ...item, attempts: item.attempts + 1 });
            } else {
              result.rejected.push({
                input: item.input,
                reason: error instanceof Error ? error.message : String(error),
              });
            }
          }
        }
        await write(keep);
        result.remaining = keep.length;
        return result;
      })().finally(() => {
        flushing = null;
      });
      return flushing;
    },
  };
}

export type Outbox = ReturnType<typeof createOutbox>;
