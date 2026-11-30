/** Tesseract worker lifecycle: reuse, serialization and crash recovery.
 *
 * The engine itself is mocked — these tests pin the lifecycle contract:
 * one shared worker per session, serial jobs, and a clean rebuild after a
 * crash. OCR accuracy is covered by the local browser benchmark
 * (web/scripts/bench-scan.mjs), which runs the real engine.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("tesseract.js", () => ({ createWorker: vi.fn() }));

function fakeWorker() {
  return {
    recognize: vi.fn(async () => ({ data: { text: "", blocks: [] } })),
    terminate: vi.fn(async () => {}),
  };
}

async function setup() {
  vi.resetModules();
  const tesseract = await import("tesseract.js");
  const createWorker = vi.mocked(tesseract.createWorker);
  createWorker.mockReset();
  const mod = await import("./image-pii");
  return { mod, createWorker };
}

function png(): File {
  return new File([new Uint8Array([137, 80, 78, 71])], "scan.png", { type: "image/png" });
}

async function flush(times = 5): Promise<void> {
  for (let i = 0; i < times; i += 1) await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
}

beforeEach(() => {
  vi.resetModules();
});

describe("shared worker lifecycle", () => {
  it("creates one worker for warmup plus a scan", async () => {
    const { mod, createWorker } = await setup();
    const worker = fakeWorker();
    createWorker.mockResolvedValue(worker as never);
    mod.warmOcrEngine();
    mod.warmOcrEngine();
    await flush();
    expect(createWorker).toHaveBeenCalledTimes(1);
    // Empty OCR keeps the healthy worker for the next scan.
    await expect(mod.redactImagePii(png())).rejects.toThrow("No text could be read");
    expect(worker.recognize).toHaveBeenCalledTimes(1);
    expect(worker.terminate).not.toHaveBeenCalled();
    expect(createWorker).toHaveBeenCalledTimes(1);
  });

  it("serializes concurrent scans instead of racing the engine", async () => {
    const { mod, createWorker } = await setup();
    const worker = fakeWorker();
    let releaseFirst!: () => void;
    const order: string[] = [];
    worker.recognize
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            order.push("first-start");
            releaseFirst = () => resolve({ data: { text: "", blocks: [] } });
          }),
      )
      .mockImplementationOnce(async () => {
        order.push("second-start");
        return { data: { text: "", blocks: [] } };
      });
    createWorker.mockResolvedValue(worker as never);
    const first = mod.redactImagePii(png());
    const second = mod.redactImagePii(png());
    await flush(10);
    // The second job waits: only one recognize is in flight.
    expect(worker.recognize).toHaveBeenCalledTimes(1);
    releaseFirst();
    await expect(first).rejects.toThrow("No text could be read");
    await expect(second).rejects.toThrow("No text could be read");
    expect(order).toEqual(["first-start", "second-start"]);
    expect(createWorker).toHaveBeenCalledTimes(1);
  });

  it("drops a crashed worker so the next scan rebuilds it", async () => {
    const { mod, createWorker } = await setup();
    const broken = fakeWorker();
    broken.recognize.mockRejectedValueOnce(new Error("engine boom"));
    const fresh = fakeWorker();
    createWorker.mockResolvedValueOnce(broken as never).mockResolvedValueOnce(fresh as never);
    mod.warmOcrEngine();
    await flush();
    expect(createWorker).toHaveBeenCalledTimes(1);
    await expect(mod.redactImagePii(png())).rejects.toThrow("engine boom");
    expect(broken.terminate).toHaveBeenCalledTimes(1);
    // A failed warmup never poisons later scans: the next warmup rebuilds.
    mod.warmOcrEngine();
    await flush();
    expect(createWorker).toHaveBeenCalledTimes(2);
  });

  it("a failed warmup stays silent and does not poison later scans", async () => {
    const { mod, createWorker } = await setup();
    createWorker.mockRejectedValueOnce(new Error("no engine"));
    expect(() => mod.warmOcrEngine()).not.toThrow();
    await flush();
    const worker = fakeWorker();
    createWorker.mockResolvedValueOnce(worker as never);
    await expect(mod.redactImagePii(png())).rejects.toThrow("No text could be read");
    expect(worker.recognize).toHaveBeenCalledTimes(1);
  });
});
