// =========================================================================
// The experiment API.
//   GET /api/data?latency=medium&size=large   -> one factorial condition
//   GET /api/conditions                        -> every cell of the design
//   GET /health                                -> readiness check
// =========================================================================

const express = require('express');
const config = require('./config');
const { buildPayload } = require('./dataGenerator');

const app = express();

// --- Remove sources of measurement noise / confounds ---------------------
app.disable('etag'); // no conditional-request caching
app.disable('x-powered-by');
// NOTE: we deliberately do NOT gzip. Compression would change the bytes
// actually sent over the wire and confound your payload-size manipulation.

// Pre-build one payload per size level at startup. This means a request's
// server time is the injected latency ONLY -- data generation cost is paid
// once, not per request, so it can't leak into your measurements.
const payloadCache = {};
for (const [name, bytes] of Object.entries(config.sizeLevels)) {
  payloadCache[name] = buildPayload(bytes, config.seed);
  const p = payloadCache[name];
  console.log(`Cached size "${name}": ${p.bytes} bytes, ${p.count} records`);
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// --- The experiment endpoint ---------------------------------------------
app.get('/api/data', async (req, res) => {
  const latencyName = String(req.query.latency ?? '');
  const sizeName = String(req.query.size ?? '');

  const latencyMs = config.latencyLevels[latencyName];
  const payload = payloadCache[sizeName];

  // Reject anything outside the defined design so stray values can't pollute
  // your data set.
  if (latencyMs === undefined || !payload) {
    return res.status(400).json({
      error: 'Invalid condition',
      validLatency: Object.keys(config.latencyLevels),
      validSize: Object.keys(config.sizeLevels),
    });
  }

  // Inject the controlled latency (independent variable 1).
  await delay(latencyMs);

  // Echo the exact manipulation back so the client can VERIFY each condition.
  res.set('Content-Type', 'application/json; charset=utf-8');
  res.set('Cache-Control', 'no-store');
  res.set('X-Condition', `${latencyName}_${sizeName}`);
  res.set('X-Injected-Latency-Ms', String(latencyMs));
  res.set('X-Payload-Bytes', String(payload.bytes));

  res.status(200).send(payload.json);
});

// Full factorial matrix -- point your test runner here to enumerate every cell.
app.get('/api/conditions', (req, res) => {
  const conditions = [];
  for (const latency of Object.keys(config.latencyLevels)) {
    for (const size of Object.keys(config.sizeLevels)) {
      conditions.push({
        condition: `${latency}_${size}`,
        url: `/api/data?latency=${latency}&size=${size}`,
        latencyMs: config.latencyLevels[latency],
        sizeBytes: config.sizeLevels[size],
      });
    }
  }
  res.json({ total: conditions.length, conditions });
});

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.listen(config.port, () => {
  const nLat = Object.keys(config.latencyLevels).length;
  const nSize = Object.keys(config.sizeLevels).length;
  console.log(`Thesis API on http://localhost:${config.port}`);
  console.log(`Factorial design: ${nLat} latency x ${nSize} size = ${nLat * nSize} cells`);
});
