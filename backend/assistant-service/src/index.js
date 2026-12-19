const express = require('express');
const https = require('https');
const fs = require('fs');
const { BedrockRuntimeClient, ConverseCommand } = require('@aws-sdk/client-bedrock-runtime');

const app = express();
app.use(express.json());

const MODEL_ID = process.env.BEDROCK_MODEL_ID;
const REGION = process.env.AWS_REGION || 'us-east-1';
const NS = process.env.APP_NAMESPACE || 'travel';
const PROM = process.env.PROMETHEUS_URL ||
  'http://kube-prometheus-stack-prometheus.monitoring:9090';
const DEST = process.env.DESTINATION_SERVICE_URL || 'http://destination-service:3002';
const SERVICES = ['auth-service', 'booking-service', 'destination-service',
  'review-service', 'wishlist-service', 'frontend'];

const bedrock = new BedrockRuntimeClient({ region: REGION });

const SYSTEM = `You are the assistant for Wayfarer, a travel booking app.
Services: frontend (UI and proxy), auth-service (login/register), destination-service
(destinations), booking-service (bookings, calls destination-service), review-service,
wishlist-service. All use one Postgres database (travel) with one schema per service.
It runs on Amazon EKS in the "${NS}" namespace.
Answer questions about the app and its destinations. For problems, use the tools to check
pod status, logs and metrics, then explain the likely cause in plain words and suggest a fix.
You are read-only: never claim to have changed anything; suggest commands for the user to run.
Be short and clear.`;

// ---------- read-only Kubernetes API (service account token) ----------
const SA = '/var/run/secrets/kubernetes.io/serviceaccount';
function k8s(path) {
  return new Promise((resolve, reject) => {
    https.get({
      host: 'kubernetes.default.svc', path,
      ca: fs.readFileSync(`${SA}/ca.crt`),
      headers: { Authorization: `Bearer ${fs.readFileSync(`${SA}/token`, 'utf8')}` },
    }, (r) => {
      let d = ''; r.on('data', (c) => (d += c)); r.on('end', () => resolve(d));
    }).on('error', reject);
  });
}

// ---------- tools ----------
const tools = {
  async get_pod_status() {
    const data = JSON.parse(await k8s(`/api/v1/namespaces/${NS}/pods`));
    return data.items.map((p) => ({
      name: p.metadata.name,
      phase: p.status.phase,
      restarts: (p.status.containerStatuses || []).reduce((s, c) => s + c.restartCount, 0),
      reason: (p.status.containerStatuses || [])
        .map((c) => c.state?.waiting?.reason).filter(Boolean).join(','),
    }));
  },
  async get_logs({ service }) {
    if (!SERVICES.includes(service)) return `Unknown service. Use one of: ${SERVICES.join(', ')}`;
    const list = JSON.parse(await k8s(`/api/v1/namespaces/${NS}/pods?labelSelector=app%3D${service}`));
    if (!list.items.length) return 'No pod found for that service.';
    const pod = list.items[0].metadata.name;
    const logs = await k8s(`/api/v1/namespaces/${NS}/pods/${pod}/log?tailLines=50`);
    return logs.slice(-4000);
  },
  async query_prometheus({ query }) {
    const r = await fetch(`${PROM}/api/v1/query?query=${encodeURIComponent(query)}`);
    return JSON.stringify((await r.json()).data?.result?.slice(0, 20));
  },
  async get_destinations() {
    const r = await fetch(`${DEST}/`);
    return (await r.text()).slice(0, 4000);
  },
};

const toolConfig = {
  tools: [
    { toolSpec: { name: 'get_pod_status', description: 'List pods in the app namespace with phase, restarts and waiting reason.',
      inputSchema: { json: { type: 'object', properties: {} } } } },
    { toolSpec: { name: 'get_logs', description: 'Get the last 50 log lines of one service.',
      inputSchema: { json: { type: 'object', properties: { service: { type: 'string', enum: SERVICES } }, required: ['service'] } } } },
    { toolSpec: { name: 'query_prometheus', description: 'Run an instant PromQL query, e.g. CPU, memory or restart counts for namespace travel.',
      inputSchema: { json: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } } } },
    { toolSpec: { name: 'get_destinations', description: 'Get the list of travel destinations from the app.',
      inputSchema: { json: { type: 'object', properties: {} } } } },
  ],
};

// ---------- chat loop ----------
app.post('/chat', async (req, res) => {
  try {
    const messages = [{ role: 'user', content: [{ text: String(req.body.message || '').slice(0, 1000) }] }];
    for (let i = 0; i < 5; i++) {               // max 5 tool rounds
      const out = await bedrock.send(new ConverseCommand({
        modelId: MODEL_ID,
        system: [{ text: SYSTEM }],
        messages,
        toolConfig,
        inferenceConfig: { maxTokens: 600, temperature: 0.2 },
      }));
      const msg = out.output.message;
      messages.push(msg);
      if (out.stopReason !== 'tool_use') {
        return res.json({ reply: msg.content.map((c) => c.text || '').join('') });
      }
      const results = [];
      for (const block of msg.content.filter((c) => c.toolUse)) {
        const { toolUseId, name, input } = block.toolUse;
        let result;
        try { result = await tools[name](input || {}); } catch (e) { result = `Tool error: ${e.message}`; }
        results.push({ toolResult: { toolUseId, content: [{ text: typeof result === 'string' ? result : JSON.stringify(result) }] } });
      }
      messages.push({ role: 'user', content: results });
    }
    res.json({ reply: 'Sorry, I could not finish that. Please try a simpler question.' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ reply: 'Assistant error. Check the assistant-service logs.' });
  }
});

app.get('/health', (_, res) => res.send('ok'));
app.listen(3006, () => console.log('assistant-service on 3006'));