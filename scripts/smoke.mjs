import assert from "node:assert/strict";
import worker from "../src/index.js";

const originalFetch = globalThis.fetch;
globalThis.fetch = async () => new Response("ok", { status: 200 });

try {
  const env = {
    SERVICE_NAME: "Smoke Status",
    ENDPOINTS: JSON.stringify([
      { name: "Mock endpoint", url: "https://mock.example.test/health", expectedStatus: 200 }
    ])
  };

  const health = await worker.fetch(new Request("https://worker.test/health"), env);
  assert.equal(health.status, 200);

  const status = await worker.fetch(new Request("https://worker.test/status"), env);
  const statusBody = await status.json();
  assert.equal(status.status, 200);
  assert.equal(statusBody.ok, true);

  const page = await worker.fetch(new Request("https://worker.test/"), env);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Smoke Status/);

  const badge = await worker.fetch(new Request("https://worker.test/badge.svg"), env);
  assert.equal(badge.status, 200);
  assert.match(await badge.text(), /Smoke Status: up/);

  console.log("Smoke OK: /health, /status, / and /badge.svg all responded as expected.");
} finally {
  globalThis.fetch = originalFetch;
}
