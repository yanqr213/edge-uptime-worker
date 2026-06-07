import assert from "node:assert/strict";
import test from "node:test";
import worker, {
  handleRequest,
  matchesExpectedStatus,
  normalizeExpectedStatus,
  parseEndpoints
} from "../src/index.js";

test("GET /health returns a healthy JSON response", async () => {
  const response = await worker.fetch(new Request("https://worker.test/health"), {
    SERVICE_NAME: "Production Status"
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.service, "Production Status");
});

test("GET /status checks multiple configured endpoints", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (url === "https://api.example.test/ready") {
      return new Response(null, { status: 204 });
    }

    return new Response("missing", { status: 404 });
  };

  try {
    const response = await handleRequest(new Request("https://worker.test/status"), {
      ENDPOINTS: JSON.stringify([
        { name: "API", url: "https://api.example.test/ready", expectedStatus: 204 },
        { name: "Web", url: "https://web.example.test/", expectedStatus: 200 }
      ])
    });
    const body = await response.json();

    assert.equal(response.status, 503);
    assert.equal(body.ok, false);
    assert.equal(body.endpoints.length, 2);
    assert.equal(body.endpoints[0].ok, true);
    assert.equal(body.endpoints[0].latencyMs >= 0, true);
    assert.equal(body.endpoints[1].ok, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("GET /status accepts expectedStatus ranges and arrays", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (url === "https://api.example.test/range") {
      return new Response("accepted", { status: 202 });
    }

    return new Response(null, { status: 304 });
  };

  try {
    const response = await handleRequest(new Request("https://worker.test/status"), {
      ENDPOINTS: JSON.stringify([
        { name: "Range", url: "https://api.example.test/range", expectedStatus: "200-299" },
        { name: "Array", url: "https://api.example.test/array", expectedStatus: [200, 304] }
      ])
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.endpoints[0].expectedStatus, "200-299");
    assert.deepEqual(body.endpoints[1].expectedStatus, [200, 304]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("GET /status marks aborted endpoint checks as timeout", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, init) => new Promise((_resolve, reject) => {
    init.signal.addEventListener("abort", () => {
      const error = new Error("The operation was aborted.");
      error.name = "AbortError";
      reject(error);
    });
  });

  try {
    const response = await handleRequest(new Request("https://worker.test/status"), {
      CHECK_TIMEOUT_MS: "1",
      ENDPOINTS: JSON.stringify([
        { name: "Slow API", url: "https://api.example.test/slow", expectedStatus: 200 }
      ])
    });
    const body = await response.json();

    assert.equal(response.status, 503);
    assert.equal(body.endpoints[0].ok, false);
    assert.equal(body.endpoints[0].error, "timeout");
    assert.equal(body.endpoints[0].expectedStatus, 200);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("GET / renders a status page", async () => {
  const response = await handleRequest(new Request("https://worker.test/"), {
    SERVICE_NAME: "HTML Status",
    ENDPOINTS: "[]"
  });
  const html = await response.text();

  assert.equal(response.status, 200);
  assert.match(html, /HTML Status/);
  assert.match(html, /No endpoints configured/);
});

test("GET /badge.svg returns an SVG badge", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("ok", { status: 200 });

  try {
    const response = await handleRequest(new Request("https://worker.test/badge.svg"), {
      SERVICE_NAME: "Public API",
      ENDPOINTS: JSON.stringify([
        { name: "API", url: "https://api.example.test/ready", expectedStatus: 200 }
      ])
    });
    const svg = await response.text();

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "image/svg+xml; charset=utf-8");
    assert.match(svg, /Public API: up/);
    assert.match(svg, /<svg/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("parseEndpoints accepts JSON endpoint arrays", () => {
  const endpoints = parseEndpoints('[{"name":"API","url":"https://example.com"}]');

  assert.deepEqual(endpoints, [
    {
      name: "API",
      url: "https://example.com",
      method: "GET",
      expectedStatus: 200,
      headers: {}
    }
  ]);
});

test("expected status helpers validate matching rules", () => {
  assert.equal(matchesExpectedStatus(204, normalizeExpectedStatus(204)), true);
  assert.equal(matchesExpectedStatus(204, normalizeExpectedStatus([200, 204])), true);
  assert.equal(matchesExpectedStatus(204, normalizeExpectedStatus("200-299")), true);
  assert.equal(matchesExpectedStatus(404, normalizeExpectedStatus("200-299")), false);
  assert.throws(() => normalizeExpectedStatus("299-200"), /ascending/);
  assert.throws(() => normalizeExpectedStatus(99), /valid HTTP status/);
});
