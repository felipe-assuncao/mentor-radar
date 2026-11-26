import type { CheckinInput } from "@mentor-radar/shared";
import { createOutbox, type KeyValueStorage } from "../lib/outbox";

class MemoryStorage implements KeyValueStorage {
  data = new Map<string, string>();
  async getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  async setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

class Rejected extends Error {}

const checkin = (date: string, mood = 4): CheckinInput => ({
  date,
  subjects: [{ subject: "biologia", minutes: 60 }],
  questionsDone: 20,
  questionsCorrect: 15,
  mood,
});

const networkDown = () => Promise.reject(new TypeError("Network request failed"));
const isRetryable = (e: unknown) => !(e instanceof Rejected);

describe("fila offline de check-ins", () => {
  it("envia direto quando há conexão", async () => {
    const send = jest.fn().mockResolvedValue({});
    const outbox = createOutbox(new MemoryStorage(), send, isRetryable);
    await expect(outbox.submit(checkin("2026-11-26"))).resolves.toBe("sent");
    expect(await outbox.list()).toHaveLength(0);
  });

  it("guarda na fila quando está sem internet", async () => {
    const outbox = createOutbox(new MemoryStorage(), networkDown, isRetryable);
    await expect(outbox.submit(checkin("2026-11-26"))).resolves.toBe("queued");
    expect(await outbox.list()).toHaveLength(1);
  });

  it("não engole erros de validação do servidor", async () => {
    const outbox = createOutbox(
      new MemoryStorage(),
      () => Promise.reject(new Rejected("inválido")),
      isRetryable,
    );
    await expect(outbox.submit(checkin("2026-11-26"))).rejects.toThrow("inválido");
    expect(await outbox.list()).toHaveLength(0);
  });

  it("dois check-ins do mesmo dia: vale o mais recente", async () => {
    const outbox = createOutbox(new MemoryStorage(), networkDown, isRetryable);
    await outbox.submit(checkin("2026-11-26", 2));
    await outbox.submit(checkin("2026-11-26", 5));
    const items = await outbox.list();
    expect(items).toHaveLength(1);
    expect(items[0]?.input.mood).toBe(5);
  });

  it("reenvia tudo, em ordem de data, quando a conexão volta", async () => {
    const storage = new MemoryStorage();
    await createOutbox(storage, networkDown, isRetryable).submit(checkin("2026-11-26"));
    await createOutbox(storage, networkDown, isRetryable).submit(checkin("2026-11-25"));

    const sent: string[] = [];
    const online = createOutbox(storage, async (input) => sent.push(input.date), isRetryable);
    const result = await online.flush();
    expect(result).toEqual({ sent: 2, rejected: [], remaining: 0 });
    expect(sent).toEqual(["2026-11-25", "2026-11-26"]);
  });

  it("para no primeiro erro de rede e mantém o restante", async () => {
    const storage = new MemoryStorage();
    const offline = createOutbox(storage, networkDown, isRetryable);
    await offline.submit(checkin("2026-11-24"));
    await offline.submit(checkin("2026-11-25"));
    let calls = 0;
    const flaky = createOutbox(
      storage,
      async () => {
        calls += 1;
        if (calls > 1) throw new TypeError("caiu de novo");
      },
      isRetryable,
    );
    const result = await flaky.flush();
    expect(result.sent).toBe(1);
    expect(result.remaining).toBe(1);
    expect((await flaky.list())[0]?.attempts).toBe(1);
  });

  it("descarta itens recusados pelo servidor para não travar a fila", async () => {
    const storage = new MemoryStorage();
    await createOutbox(storage, networkDown, isRetryable).submit(checkin("2026-10-01"));
    const result = await createOutbox(
      storage,
      () => Promise.reject(new Rejected("data muito antiga")),
      isRetryable,
    ).flush();
    expect(result.rejected).toHaveLength(1);
    expect(result.remaining).toBe(0);
  });

  it("chamadas simultâneas de flush não enviam em dobro", async () => {
    const storage = new MemoryStorage();
    await createOutbox(storage, networkDown, isRetryable).submit(checkin("2026-11-26"));
    const send = jest.fn().mockResolvedValue({});
    const outbox = createOutbox(storage, send, isRetryable);
    await Promise.all([outbox.flush(), outbox.flush()]);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
