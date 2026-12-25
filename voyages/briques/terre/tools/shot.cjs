// Captures hors ligne (file://) : node tools/shot.cjs scenario.json
const { chromium } = require("/tmp/pw/node_modules/playwright");
const fs = require("fs");
(async () => {
  const sc = JSON.parse(fs.readFileSync(process.argv[2]));
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const ctx = await b.newContext({ viewport: { width: sc.w || 1200, height: sc.h || 720 }, offline: true, timezoneId: "Europe/Paris" });
  const p = await ctx.newPage();
  const net = [];
  p.on("request", (r) => { if (/^https?:/.test(r.url())) net.push(r.url()); });
  p.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log("console:", m.text().slice(0, 1500)); });
  p.on("pageerror", (e) => console.log("pageerror:", e.message));
  const t0 = Date.now();
  await p.goto("file://" + process.cwd() + "/dist/index.html");
  await p.waitForFunction(() => window.terre, null, { timeout: 120000 });
  console.log("prêt en", ((Date.now() - t0) / 1000).toFixed(1), "s");
  for (const s of sc.steps) {
    if (s.js) console.log(JSON.stringify(await p.evaluate(s.js)));
    await p.waitForTimeout(s.wait ?? 4000);
    if (s.shot) await p.screenshot({ path: "shots/" + s.shot + ".jpg", type: "jpeg", quality: 90, timeout: 120000 });
  }
  console.log("requêtes réseau:", net.length);
  await b.close();
})();
