/** Répartit les décodages entre quelques travailleurs ; si l'un d'eux échoue, la tâche est faite ici. */
import DecodeWorker from "./decode.worker?worker&inline";
import { runJob, type Arrays, type Job } from "./decode";

export async function decodeAll(jobs: (Job | (() => Job))[], done: (i: number, a: Arrays) => void | Promise<void>, pas: (i: number, part: number) => void = () => {}) {
  let next = 0;
  const lane = async (w: Worker | null) => {
    while (next < jobs.length) {
      const i = next++;
      const j = jobs[i];
      const job = typeof j === "function" ? j() : j;
      let out: Arrays | null = null;
      if (w)
        out = await new Promise<Arrays | null>((ok) => {
          w!.onmessage = (e) => (e.data.part !== undefined ? pas(i, e.data.part) : ok(e.data.erreur ? null : e.data));
          w!.onerror = () => ok(null);
          w!.postMessage(job);
        });
      if (!out) {
        w?.terminate();
        w = null;
        out = await runJob(job);
      }
      await done(i, out);
    }
    w?.terminate();
  };
  const n = Math.max(1, Math.min(4, jobs.length, (navigator.hardwareConcurrency || 4) - 1));
  await Promise.all(
    Array.from({ length: n }, () => {
      try {
        return lane(new DecodeWorker());
      } catch {
        return lane(null);
      }
    }),
  );
}
