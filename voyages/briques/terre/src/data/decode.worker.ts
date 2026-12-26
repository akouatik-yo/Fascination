import { runJob, type Job } from "./decode";

const me = self as unknown as { onmessage: (e: MessageEvent<Job>) => void; postMessage(m: unknown, t?: Transferable[]): void };
me.onmessage = async (e) => {
  try {
    const out = await runJob(e.data, (part) => me.postMessage({ part }));
    me.postMessage(out, Object.values(out).map((a) => a.buffer as ArrayBuffer));
  } catch (err) {
    me.postMessage({ erreur: String(err) });
  }
};
