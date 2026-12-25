const { chromium } = require("/tmp/pw/node_modules/playwright");
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--enable-precise-memory-info"] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, offline: true, timezoneId: "Europe/Paris" });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => console.log("pageerror:", e.message));
  p.on("console", (m) => { if (m.type() === "error") console.log("console:", m.text().slice(0, 300)); });
  await p.goto("file://" + process.cwd() + "/dist/index.html");
  await p.waitForFunction(() => window.terre, null, { timeout: 120000 });
  await p.waitForTimeout(3000);
  const c = await ctx.newCDPSession(p);
  const touch = (type, pts) => c.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const st = () => p.evaluate(() => { const r = window.terre.rig; return { lat: +r.lat.toFixed(2), lon: +r.lon.toFixed(2), dist: +r.dist.toFixed(3), bearing: +r.bearing.toFixed(1) }; });
  const W = (ms) => p.waitForTimeout(ms);
  await p.evaluate(() => { window.terre.settings.spin = false; });
  console.log("départ      ", JSON.stringify(await st()));
  await touch("touchStart", [[640, 400]]);
  for (let i = 1; i <= 8; i++) { await touch("touchMove", [[640 - i * 25, 400 + i * 8]]); await W(30); }
  await touch("touchEnd", []);
  console.log("glisser     ", JSON.stringify(await st())); await W(2500);
  console.log("  + inertie ", JSON.stringify(await st()));
  await touch("touchStart", [[600, 400], [680, 400]]);
  for (let i = 1; i <= 10; i++) { await touch("touchMove", [[600 - i * 28, 400], [680 + i * 28, 400]]); await W(40); }
  await touch("touchEnd", []); await W(1500);
  console.log("pincer (+)  ", JSON.stringify(await st()));
  await touch("touchStart", [[300, 400], [980, 400]]);
  for (let i = 1; i <= 10; i++) { await touch("touchMove", [[300 + i * 30, 400], [980 - i * 30, 400]]); await W(40); }
  await touch("touchEnd", []); await W(1500);
  console.log("pincer (-)  ", JSON.stringify(await st()));
  for (let k = 0; k < 2; k++) { await touch("touchStart", [[640, 420]]); await touch("touchEnd", []); await W(60); }
  await W(12000);
  console.log("double tap  ", JSON.stringify(await st()));
  await touch("touchStart", [[400, 400], [600, 400], [800, 400]]); await W(60);
  await touch("touchEnd", []); await W(16000);
  console.log("trois doigts", JSON.stringify(await st()));
  await p.mouse.move(640, 400); await p.mouse.wheel(0, -600); await W(2000);
  console.log("molette     ", JSON.stringify(await st()));
  // panneaux
  await p.mouse.move(600, 500); await p.mouse.move(620, 520);
  await p.getByRole("button", { name: "Lieux" }).click(); await W(1500);
  await p.screenshot({ path: "shots/ui-lieux.jpg", quality: 85, type: "jpeg", timeout: 90000 });
  await p.getByRole("button", { name: "Temps" }).click(); await W(1000);
  await p.getByRole("button", { name: "1 j/s" }).click(); await W(3000);
  console.log("temps accéléré", await p.evaluate(() => new Date(window.terre.clock.time).toISOString()));
  await p.getByRole("button", { name: "Réglages" }).click(); await W(1000);
  await p.screenshot({ path: "shots/ui-regl.jpg", quality: 85, type: "jpeg", timeout: 90000 });
  await p.getByRole("button", { name: "Contempler" }).click(); await W(2500);
  await p.screenshot({ path: "shots/ui-contemple.jpg", quality: 85, type: "jpeg", timeout: 90000 });
  console.log("mémoire JS (Mo)", await p.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6)));
  await p.setViewportSize({ width: 800, height: 1280 }); await W(4000);
  await p.screenshot({ path: "shots/portrait.jpg", quality: 85, type: "jpeg", timeout: 90000 });
  await b.close();
})();
