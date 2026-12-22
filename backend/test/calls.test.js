// End-to-end tests: the real server, ffmpeg and MongoDB, with a fake OpenAI API.
// Needs ffmpeg on the PATH and MongoDB at TEST_MONGODB_URI (default: localhost).
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync, spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const mongoose = require('mongoose');

const MONGO = process.env.TEST_MONGODB_URI ?? 'mongodb://localhost:27017';
const DB = `${MONGO}/calls-test-${process.pid}`;

const SUMMARY = {
  title: '납품 일정 조율',
  summary: '납품 일정을 조율했다.',
  keyPoints: ['수량 300개'],
  decisions: ['29일에 만나기로 함'],
  actionItems: [
    { task: '견적서 발송', owner: 'me', dueDate: '2026-12-24' },
    { task: '도면 확인', owner: 'other', dueDate: '2026-02-30' },
  ],
  appointments: [{ what: '미팅', date: '2026-12-29', time: '15:00', quote: '다음 주 화요일 세 시' }],
};

let dir, tmp, openai, server, base, token, otherToken;
let requests, transcripts, summaryStatus;

function startServer() {
  const child = spawn(process.execPath, [path.join(__dirname, '../dist/index.js')], {
    env: {
      ...process.env,
      PORT: new URL(base).port,
      MONGODB_URI: DB,
      JWT_SECRET: 'test',
      OPENAI_API_KEY: 'test',
      OPENAI_BASE_URL: `http://127.0.0.1:${openai.address().port}/v1`,
      NO_PROXY: '127.0.0.1',
      TMPDIR: tmp,
      MAX_UPLOAD_MB: '5',
    },
    stdio: ['ignore', 'pipe', process.env.DEBUG ? 'inherit' : 'ignore'],
  });
  return new Promise((resolve, reject) => {
    child.once('exit', (code) => reject(new Error(`server exited with ${code}; is MongoDB running?`)));
    child.stdout.on('data', (d) => String(d).includes('Server running') && resolve(child));
  });
}

async function api(method, url, { body, as = token } = {}) {
  const form = body instanceof FormData;
  const res = await fetch(base + url, {
    method,
    headers: { Authorization: `Bearer ${as}`, ...(body && !form && { 'Content-Type': 'application/json' }) },
    body: form ? body : body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

function upload(file, fields = { callDate: '2026-12-22' }, as) {
  const body = new FormData();
  for (const [k, v] of Object.entries(fields)) body.set(k, v);
  if (file) body.set('audio', new Blob([fs.readFileSync(path.join(dir, file))]), file);
  return api('POST', '/calls', { body, as });
}

async function finished(id) {
  for (let i = 0; i < 200; i++) {
    const { body } = await api('GET', `/calls/${id}`);
    if (['done', 'failed'].includes(body.status)) return body;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('call was never processed');
}

function tone(name, seconds, ...codec) {
  execFileSync('ffmpeg', [
    '-v', 'error', '-f', 'lavfi', '-i', `sine=frequency=440:duration=${seconds}`, '-ar', '8000', ...codec,
    path.join(dir, name),
  ]);
}

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'calls-test-'));
  tmp = path.join(dir, 'tmp');
  fs.mkdirSync(tmp);
  tone('short.m4a', 2);
  tone('phone.wav', 2, '-c:a', 'pcm_mulaw');
  tone('long.mp3', 1210, '-b:a', '8k');
  fs.writeFileSync(path.join(dir, 'notes.m4a'), 'not audio');
  fs.writeFileSync(path.join(dir, 'huge.m4a'), Buffer.alloc(6 * 1024 * 1024));

  openai = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks);
    res.setHeader('Content-Type', 'application/json');
    if (req.url.endsWith('/audio/transcriptions')) {
      requests.push({ kind: 'transcribe', raw: raw.toString('latin1'), size: raw.length });
      res.end(JSON.stringify({ text: transcripts.shift() ?? '' }));
    } else {
      requests.push({ kind: 'summarize', json: JSON.parse(raw) });
      res.statusCode = summaryStatus;
      res.end(
        JSON.stringify(
          summaryStatus === 200
            ? { choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: JSON.stringify(SUMMARY) } }] }
            : { error: { message: 'bad request' } }
        )
      );
    }
  }).listen(0, '127.0.0.1');
  await once(openai, 'listening');

  const probe = http.createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  base = `http://127.0.0.1:${probe.address().port}/api`;
  probe.close();
  server = await startServer();

  const register = async (email) =>
    (await api('POST', '/auth/register', { body: { email, password: 'pw', name: 'n' } })).body.token;
  token = await register('a@example.com');
  otherToken = await register('b@example.com');
});

beforeEach(() => {
  requests = [];
  transcripts = ['다음 주 화요일 세 시에 뵙죠.'];
  summaryStatus = 200;
});

after(async () => {
  server?.removeAllListeners('exit');
  server?.kill();
  openai?.close();
  if (server) {
    await mongoose.connect(DB);
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
  fs.rmSync(dir, { recursive: true, force: true });
});

test('summarizes a recording and deletes the audio', async () => {
  const created = await upload('short.m4a');
  assert.equal(created.status, 202);
  assert.equal(created.body.status, 'transcribing');

  const call = await finished(created.body._id);
  assert.equal(call.status, 'done', call.error);
  assert.equal(call.title, SUMMARY.title);
  assert.equal(call.durationSec, 2);
  assert.equal(call.transcript, '다음 주 화요일 세 시에 뵙죠.');
  assert.deepEqual(call.appointments, SUMMARY.appointments);
  assert.equal(call.actionItems[0].dueDate, '2026-12-24');
  assert.equal(call.actionItems[1].dueDate, null, 'an impossible date is dropped');

  const [transcribe, summarize] = requests;
  assert.match(transcribe.raw, /gpt-transcribe/);
  assert.match(transcribe.raw, /name="languages\[\]"\r\n\r\nko/);
  assert.match(summarize.json.messages[1].content, /2026-12-22 \(화요일\)/);
  assert.equal(summarize.json.response_format.json_schema.strict, true);
  await new Promise((r) => setTimeout(r, 100));
  assert.deepEqual(fs.readdirSync(tmp), []);
});

test('keeps the title the user typed and accepts phone codecs', async () => {
  const { body } = await upload('phone.wav', { callDate: '2026-12-22', title: '김 부장님' });
  assert.equal((await finished(body._id)).title, '김 부장님');
});

test('splits long calls and joins the text in order', async () => {
  transcripts = ['하나', '둘', '셋'];
  const { body } = await upload('long.mp3');
  const call = await finished(body._id);
  assert.equal(call.transcript, '하나\n둘\n셋');
  assert.ok(Math.abs(call.durationSec - 1210) <= 1, `duration ${call.durationSec}`);
  assert.ok(requests.every((r) => r.kind === 'summarize' || r.size < 5e6));
});

test('explains unreadable and silent recordings', async () => {
  const bad = await finished((await upload('notes.m4a')).body._id);
  assert.match(bad.error, /오디오를 읽을 수 없는/);
  transcripts = [];
  const silent = await finished((await upload('short.m4a')).body._id);
  assert.match(silent.error, /말소리를 찾지 못했어요/);
  assert.equal((await api('POST', `/calls/${silent._id}/retry`)).status, 409);
  assert.deepEqual(fs.readdirSync(tmp), []);
});

test('retries a failed summary without transcribing again', async () => {
  summaryStatus = 400;
  const { body } = await upload('short.m4a');
  const failed = await finished(body._id);
  assert.equal(failed.status, 'failed');
  assert.notEqual(failed.transcript, '');

  summaryStatus = 200;
  requests = [];
  assert.equal((await api('POST', `/calls/${body._id}/retry`)).status, 202);
  const call = await finished(body._id);
  assert.equal(call.status, 'done');
  assert.equal(call.error, undefined);
  assert.deepEqual(requests.map((r) => r.kind), ['summarize']);
});

test('rejects bad uploads without leaving files behind', async () => {
  assert.equal((await upload(null)).status, 400);
  assert.equal((await upload('short.m4a', { callDate: '22/12/2026' })).status, 400);
  assert.equal((await upload('huge.m4a')).status, 413);
  assert.deepEqual(fs.readdirSync(tmp), []);
});

test('checks off action items', async () => {
  const { body } = await upload('short.m4a');
  await finished(body._id);
  const url = `/calls/${body._id}/action-items`;
  const res = await api('PATCH', `${url}/0`, { body: { done: true } });
  assert.deepEqual(res.body.actionItems.map((a) => a.done), [true, false]);
  assert.equal((await api('PATCH', `${url}/9`, { body: { done: true } })).status, 404);
  assert.equal((await api('PATCH', `${url}/0`, { body: { done: 'x' } })).status, 400);
});

test("never exposes another user's calls", async () => {
  const { body } = await upload('short.m4a');
  await finished(body._id);
  const as = otherToken;
  assert.deepEqual((await api('GET', '/calls', { as })).body, []);
  assert.equal((await api('GET', `/calls/${body._id}`, { as })).status, 404);
  assert.equal((await api('PATCH', `/calls/${body._id}/action-items/0`, { as, body: { done: true } })).status, 404);
  assert.equal((await api('DELETE', `/calls/${body._id}`, { as })).status, 404);
  assert.equal((await api('GET', '/calls', { as: 'nope' })).status, 401);

  const mine = (await api('GET', '/calls')).body.find((c) => c._id === body._id);
  assert.equal(mine.transcript, undefined, 'the list leaves transcripts out');
  assert.equal((await api('DELETE', `/calls/${body._id}`)).status, 200);
  assert.equal((await api('GET', `/calls/${body._id}`)).status, 404);
  assert.equal((await api('GET', '/calls/not-an-id')).status, 404);
});

test('marks calls cut off by a restart as failed', async () => {
  await mongoose.connect(DB);
  const { body } = await upload('short.m4a');
  await finished(body._id);
  await mongoose.connection.collection('calls').updateOne(
    { _id: new mongoose.Types.ObjectId(body._id) },
    { $set: { status: 'summarizing' } }
  );
  await mongoose.disconnect();

  server.removeAllListeners('exit');
  server.kill();
  await once(server, 'exit');
  server = await startServer();
  assert.match((await finished(body._id)).error, /다시 시작/);
});
