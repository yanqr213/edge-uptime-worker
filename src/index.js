const DEFAULT_TIMEOUT_MS = 3000;
const DEFAULT_EXPECTED_STATUS = 200;

export default {
  async fetch(request, env = {}) {
    return handleRequest(request, env);
  }
};

export async function handleRequest(request, env = {}) {
  const url = new URL(request.url);

  if (url.pathname === "/health") {
    return json({
      ok: true,
      service: getServiceName(env),
      timestamp: new Date().toISOString()
    });
  }

  if (url.pathname === "/status") {
    const status = await buildStatus(env);
    return json(status, status.ok ? 200 : 503);
  }

  if (url.pathname === "/badge.svg") {
    const status = await buildStatus(env);
    return new Response(renderBadge(status), {
      status: 200,
      headers: {
        "content-type": "image/svg+xml; charset=utf-8",
        "cache-control": "no-store"
      }
    });
  }

  if (url.pathname === "/" || url.pathname === "/index.html") {
    const status = await buildStatus(env);
    return new Response(renderStatusPage(status), {
      status: status.ok ? 200 : 503,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store"
      }
    });
  }

  return json({ ok: false, error: "Not Found" }, 404);
}

export async function buildStatus(env = {}) {
  const endpoints = parseEndpoints(env.ENDPOINTS);
  const checks = await Promise.all(endpoints.map((endpoint) => checkEndpoint(endpoint, env)));
  const ok = checks.every((check) => check.ok);

  return {
    ok,
    service: getServiceName(env),
    checkedAt: new Date().toISOString(),
    endpoints: checks
  };
}

export async function checkEndpoint(endpoint, env = {}) {
  const started = Date.now();
  const method = endpoint.method || "GET";
  const expectedStatus = normalizeExpectedStatus(endpoint.expectedStatus);
  const timeoutMs = getTimeoutMs(env);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const response = await fetch(endpoint.url, {
      method,
      signal: controller.signal,
      headers: endpoint.headers || {}
    });
    clearTimeout(timeout);

    const latencyMs = Date.now() - started;
    const ok = matchesExpectedStatus(response.status, expectedStatus);

    return {
      name: endpoint.name || endpoint.url,
      url: endpoint.url,
      ok,
      status: response.status,
      expectedStatus: formatExpectedStatus(expectedStatus),
      latencyMs
    };
  } catch (error) {
    return {
      name: endpoint.name || endpoint.url,
      url: endpoint.url,
      ok: false,
      error: error.name === "AbortError" ? "timeout" : error.message,
      expectedStatus: formatExpectedStatus(expectedStatus),
      latencyMs: Date.now() - started
    };
  }
}

export function parseEndpoints(value) {
  if (!value) {
    return [];
  }

  const parsed = typeof value === "string" ? JSON.parse(value) : value;
  if (!Array.isArray(parsed)) {
    throw new TypeError("ENDPOINTS must be a JSON array.");
  }

  return parsed.map((endpoint) => {
    if (!endpoint.url) {
      throw new TypeError("Each endpoint needs a url.");
    }

    return {
      name: endpoint.name,
      url: endpoint.url,
      method: endpoint.method || "GET",
      expectedStatus: endpoint.expectedStatus ?? DEFAULT_EXPECTED_STATUS,
      headers: endpoint.headers || {}
    };
  });
}

export function normalizeExpectedStatus(value = DEFAULT_EXPECTED_STATUS) {
  if (Array.isArray(value)) {
    const statuses = value.map(toStatusCode);
    if (statuses.length === 0) {
      throw new TypeError("expectedStatus arrays must contain at least one status code.");
    }

    return { type: "set", statuses };
  }

  if (typeof value === "string" && value.includes("-")) {
    const [start, end] = value.split("-", 2).map((part) => toStatusCode(part.trim()));
    if (start > end) {
      throw new TypeError("expectedStatus ranges must be ascending.");
    }

    return { type: "range", start, end };
  }

  return { type: "set", statuses: [toStatusCode(value)] };
}

export function matchesExpectedStatus(status, expectedStatus) {
  if (expectedStatus.type === "range") {
    return status >= expectedStatus.start && status <= expectedStatus.end;
  }

  return expectedStatus.statuses.includes(status);
}

function toStatusCode(value) {
  const status = Number(value);
  if (!Number.isInteger(status) || status < 100 || status > 599) {
    throw new TypeError("expectedStatus must contain valid HTTP status codes.");
  }

  return status;
}

function formatExpectedStatus(expectedStatus) {
  if (expectedStatus.type === "range") {
    return `${expectedStatus.start}-${expectedStatus.end}`;
  }

  return expectedStatus.statuses.length === 1 ? expectedStatus.statuses[0] : expectedStatus.statuses;
}

function getServiceName(env) {
  return env.SERVICE_NAME || "Edge Uptime Worker";
}

function getTimeoutMs(env) {
  const timeoutMs = Number(env.CHECK_TIMEOUT_MS || DEFAULT_TIMEOUT_MS);
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return DEFAULT_TIMEOUT_MS;
  }

  return timeoutMs;
}

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload, null, 2), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

function renderStatusPage(status) {
  const rows = status.endpoints.map((endpoint) => `
        <tr>
          <td>${escapeHtml(endpoint.name)}</td>
          <td><a href="${escapeHtml(endpoint.url)}">${escapeHtml(endpoint.url)}</a></td>
          <td><span class="pill ${endpoint.ok ? "ok" : "down"}">${endpoint.ok ? "UP" : "DOWN"}</span></td>
          <td>${escapeHtml(endpoint.status ?? endpoint.error ?? "-")}</td>
          <td>${escapeHtml(endpoint.expectedStatus)}</td>
          <td>${escapeHtml(endpoint.latencyMs)} ms</td>
        </tr>`).join("");

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(status.service)}</title>
    <style>
      :root { color-scheme: light dark; font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
      body { margin: 0; background: #f6f7f9; color: #172033; }
      main { width: min(1040px, calc(100% - 32px)); margin: 48px auto; }
      header { display: flex; align-items: end; justify-content: space-between; gap: 24px; margin-bottom: 24px; }
      h1 { margin: 0 0 8px; font-size: clamp(2rem, 4vw, 3.5rem); line-height: 1; letter-spacing: 0; }
      p { margin: 0; color: #5c667a; }
      table { width: 100%; border-collapse: separate; border-spacing: 0; overflow: hidden; background: #ffffff; border: 1px solid #dce1ea; border-radius: 8px; }
      th, td { padding: 14px 16px; text-align: left; border-bottom: 1px solid #e7ebf1; vertical-align: top; }
      th { font-size: 0.78rem; text-transform: uppercase; color: #69758a; background: #f9fafc; }
      tr:last-child td { border-bottom: 0; }
      a { color: #1463ff; word-break: break-all; }
      .summary { font-weight: 700; }
      .pill { display: inline-flex; align-items: center; min-width: 56px; justify-content: center; padding: 4px 8px; border-radius: 999px; font-size: 0.78rem; font-weight: 700; }
      .pill.ok { color: #075d38; background: #c9f5dd; }
      .pill.down { color: #8a1f17; background: #ffd8d3; }
      @media (max-width: 720px) {
        header { display: block; }
        table, thead, tbody, tr, th, td { display: block; }
        thead { display: none; }
        td { border-bottom: 0; padding: 8px 12px; }
        tr { border-bottom: 1px solid #e7ebf1; padding: 8px 0; }
      }
      @media (prefers-color-scheme: dark) {
        body { background: #10141d; color: #eef3fb; }
        p, th { color: #a8b3c7; }
        table { background: #171d29; border-color: #2b3445; }
        th { background: #1d2533; }
        th, td, tr { border-color: #2b3445; }
      }
    </style>
  </head>
  <body>
    <main>
      <header>
        <div>
          <h1>${escapeHtml(status.service)}</h1>
          <p>Last checked: ${escapeHtml(status.checkedAt)}</p>
        </div>
        <div class="summary"><span class="pill ${status.ok ? "ok" : "down"}">${status.ok ? "All systems operational" : "Incident detected"}</span></div>
      </header>
      <table>
        <thead>
          <tr><th>Name</th><th>URL</th><th>Status</th><th>Response</th><th>Expected</th><th>Latency</th></tr>
        </thead>
        <tbody>${rows || '<tr><td colspan="6">No endpoints configured.</td></tr>'}</tbody>
      </table>
    </main>
  </body>
</html>`;
}

function renderBadge(status) {
  const label = encodeSvgText(status.service);
  const value = status.ok ? "up" : "down";
  const color = status.ok ? "#2ea043" : "#d73a49";
  const labelWidth = Math.max(78, label.length * 7 + 18);
  const valueWidth = 54;
  const width = labelWidth + valueWidth;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20" role="img" aria-label="${label}: ${value}">
  <linearGradient id="s" x2="0" y2="100%">
    <stop offset="0" stop-color="#fff" stop-opacity=".7"/>
    <stop offset=".1" stop-color="#aaa" stop-opacity=".1"/>
    <stop offset=".9" stop-opacity=".3"/>
    <stop offset="1" stop-opacity=".5"/>
  </linearGradient>
  <clipPath id="r"><rect width="${width}" height="20" rx="3" fill="#fff"/></clipPath>
  <g clip-path="url(#r)">
    <rect width="${labelWidth}" height="20" fill="#555"/>
    <rect x="${labelWidth}" width="${valueWidth}" height="20" fill="${color}"/>
    <rect width="${width}" height="20" fill="url(#s)"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">
    <text x="${labelWidth / 2}" y="15" fill="#010101" fill-opacity=".3">${label}</text>
    <text x="${labelWidth / 2}" y="14">${label}</text>
    <text x="${labelWidth + valueWidth / 2}" y="15" fill="#010101" fill-opacity=".3">${value}</text>
    <text x="${labelWidth + valueWidth / 2}" y="14">${value}</text>
  </g>
</svg>`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function encodeSvgText(value) {
  return escapeHtml(value);
}
