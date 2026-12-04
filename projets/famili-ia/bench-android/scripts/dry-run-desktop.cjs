// Essai à blanc sur poste (Chromium) du banc : valide la logique des scénarios, pas les performances de l'appareil.
const { chromium } = require("@playwright/test");

(async () => {
  const browser = await chromium.launch();
  const out = {};
  for (const query of (process.argv[2] ? [process.argv[2]] : ["scenario=S0&idleSeconds=2", "scenario=S1&runs=1", "scenario=S2&runs=1"])) {
    const page = await browser.newPage();
    const external = [];
    const consoleErrors = [];
    page.on("request", request => {
      const url = new URL(request.url());
      if (!["127.0.0.1", "localhost"].includes(url.hostname)) external.push(url.origin);
    });
    page.on("pageerror", error => consoleErrors.push(error.message));
    await page.goto(`http://127.0.0.1:5199/bench-android/web/bench.html?${query}`);
    await page.waitForFunction(() => document.title === "BENCH_DONE", null, { timeout: 180000 });
    const report = await page.evaluate(() => Object.values(window.__benchResults)[0]);
    out[query] = { external, consoleErrors, report };
    await page.close();
  }
  await browser.close();
  require("node:fs").writeFileSync(process.env.TEMP + "\\bench-dryrun.json", JSON.stringify(out, null, 2));
  for (const [query, value] of Object.entries(out)) {
    const r = value.report;
    console.log(query, "| error:", JSON.stringify(r.error), "| external:", value.external.length, "| pageerrors:", value.consoleErrors.length);
    if (r.runs) console.log("  run0:", JSON.stringify({ fetch: r.runs[0].modelFetchAndVerifyMs, init: r.runs[0].workerInitializationMs, batch: r.runs[0].batchMs, per: r.runs[0].averageMsPerImage, results: r.runs[0].resultCount, detections: r.runs[0].detectionCount }));
    if (r.cancellation) console.log("  cancel:", JSON.stringify(r.cancellation));
    if (r.sizes) for (const size of r.sizes) console.log("  size:", JSON.stringify({ label: size.label, decoded: size.decodedWidth ? `${size.decodedWidth}x${size.decodedHeight}` : null, decodeMs: size.decodeMs, analysisMs: size.analysisMs, error: size.decodeError || size.analysisError || null }));
  }
})();
