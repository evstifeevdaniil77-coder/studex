const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PORT = 3911;
const ROOT = path.resolve(__dirname, '..');

function reqRaw(method, urlPath, { body = null, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: PORT,
        method,
        path: urlPath,
        headers,
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      },
    );
    req.on('error', reject);
    if (body !== null) req.write(body);
    req.end();
  });
}

async function waitForServer(timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await reqRaw('GET', '/');
      if (r.status === 200) return true;
    } catch { /* wait */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Server did not start within timeout');
}

async function main() {
  const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const results = [];
  const record = (num, name, statusText, passed, detail = '') => {
    results.push({ num, name, statusText, passed, detail });
    console.log(`[${passed ? 'PASS' : 'FAIL'}] #${num} ${name} -> ${statusText}${detail ? ' | ' + detail : ''}`);
  };

  try {
    await waitForServer();

    // 1. Попытка утечки базы и исходников
    const leakPaths = ['/data/navigator.db', '/../ml_engine.py', '/.env', '/.git/config'];
    const leakStatuses = [];
    for (const p of leakPaths) {
      const r = await reqRaw('GET', p);
      leakStatuses.push(`${p}:${r.status}`);
    }
    const leakOk = leakStatuses.every((s) => s.endsWith(':403') || s.endsWith(':404'));
    record(1, 'Утечка базы и исходников', leakStatuses.join(', '), leakOk);

    // 2. Проверка XSS-инъекции (фронтенд + API)
    const appJs = fs.readFileSync(path.join(ROOT, 'public', 'app.js'), 'utf8');
    const unsafeSinks = appJs.match(/\b(innerHTML|outerHTML|insertAdjacentHTML|document\.write)\b/g) || [];
    const xssPayload = "<script>alert('xss')</script><img src=x onerror=alert(1)>";
    const xssRes = await reqRaw('GET', '/api/specialties?cluster=1&q=' + encodeURIComponent(xssPayload), {
      headers: { 'X-Forwarded-For': '10.0.0.2' },
    });
    const ct = String(xssRes.headers['content-type'] || '');
    const xssOk = unsafeSinks.length === 0 && ct.includes('application/json') && xssRes.status === 200;
    record(
      2,
      'Защита от XSS-инъекции',
      `DOM sinks=${unsafeSinks.length}, API=${xssRes.status} (${ct.split(';')[0]})`,
      xssOk,
    );

    // 3. Проверка SQL-инъекций
    const sqli1 = await reqRaw('GET', '/api/specialties?cluster=1&q=' + encodeURIComponent("' OR '1'='1"), {
      headers: { 'X-Forwarded-For': '10.0.0.3' },
    });
    const sqli2 = await reqRaw('GET', '/api/specialties?cluster=1&q=' + encodeURIComponent("'; DROP TABLE specialties; --"), {
      headers: { 'X-Forwarded-For': '10.0.0.3' },
    });
    const statsAfter = await reqRaw('GET', '/api/stats', {
      headers: { 'X-Forwarded-For': '10.0.0.3' },
    });
    const statsJson = JSON.parse(statsAfter.body || '{}');
    const sqliOk = sqli1.status === 200 && sqli2.status === 200 && statsJson.specialties === 808;
    record(
      3,
      'Защита от SQL-инъекций',
      `sqli1=${sqli1.status}, sqli2=${sqli2.status}, DB specialties=${statsJson.specialties}`,
      sqliOk,
    );

    // 4. Проверка HTTP Security Headers
    const hdrRes = await reqRaw('GET', '/');
    const h = hdrRes.headers;
    const hasXfo = String(h['x-frame-options'] || '').toUpperCase() === 'DENY';
    const hasXcto = String(h['x-content-type-options'] || '').toLowerCase() === 'nosniff';
    const hasRef = Boolean(h['referrer-policy']);
    const hasCsp = Boolean(h['content-security-policy']);
    const noPowered = !('x-powered-by' in h);
    const hdrOk = hasXfo && hasXcto && hasRef && hasCsp && noPowered;
    record(
      4,
      'HTTP Security Headers',
      `XFO=${h['x-frame-options']}, XCTO=${h['x-content-type-options']}, CSP=${hasCsp ? 'OK' : 'MISSING'}, X-Powered-By=${noPowered ? 'removed' : h['x-powered-by']}`,
      hdrOk,
    );

    // 5. Проверка защиты от огромного payload (1 МБ JSON -> 413)
    const bigPayload = JSON.stringify({ data: 'A'.repeat(1024 * 1024) });
    const bigRes = await reqRaw('POST', '/api/saved', {
      body: bigPayload,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(bigPayload),
        'X-Forwarded-For': '10.0.0.5',
      },
    });
    const bigOk = bigRes.status === 413;
    record(5, 'Защита от огромного payload (1 МБ)', `HTTP ${bigRes.status}`, bigOk);

    // 6. Проверка Rate Limiter (120 быстрых запросов подряд -> 429)
    let okCount = 0;
    let rateLimitedCount = 0;
    let first429At = -1;
    for (let i = 1; i <= 120; i += 1) {
      const r = await reqRaw('GET', '/api/stats', {
        headers: { 'X-Forwarded-For': '10.0.0.6' },
      });
      if (r.status === 200) okCount += 1;
      if (r.status === 429) {
        rateLimitedCount += 1;
        if (first429At < 0) first429At = i;
      }
    }
    const rlOk = okCount === 80 && rateLimitedCount === 40 && first429At === 81;
    record(
      6,
      'Rate Limiter (120 запросов/мин)',
      `200 OK: ${okCount}, 429 Too Many Requests: ${rateLimitedCount} (с ${first429At}-го запроса)`,
      rlOk,
    );

    const passedAll = results.every((r) => r.passed);
    console.log(`\nИТОГ АУДИТА: ${results.filter((r) => r.passed).length}/${results.length} пройдено.`);
    process.exitCode = passedAll ? 0 : 1;
  } finally {
    child.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
