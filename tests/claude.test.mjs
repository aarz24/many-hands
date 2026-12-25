// Checks the optional Claude translator against a stand-in for the API, so it runs
// without a key and costs nothing. `npm run check:ai` tries the real one.
import Anthropic from '@anthropic-ai/sdk';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import { createClaudeTranslator } from '../server/translator/claude.mjs';
import { device, startServer, until } from './helpers/server.mjs';

let api, url, asked, answer;
const message = (content, stop_reason = 'end_turn') => ({
  id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-6', stop_reason, stop_sequence: null,
  content: content ? [{ type: 'text', text: content }] : [], usage: { input_tokens: 1, output_tokens: 1 },
});
/** Translates by putting the language code in front. */
const pretend = ({ messages }) => {
  const { translate_into, message: text } = JSON.parse(messages[0].content);
  return [200, message(JSON.stringify(Object.fromEntries(translate_into.map((name) => { const code = name.match(/\((\w+)\)$/)[1]; return [code, `[${code}] ${text}`]; }))))];
};

before(async () => {
  api = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    asked.push({ path: request.url, headers: request.headers, body: JSON.parse(body) });
    const [status, reply] = answer(JSON.parse(body));
    response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(reply));
  });
  await new Promise((resolve) => api.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${api.address().port}`;
});
after(() => { api.closeAllConnections(); api.close(); });
const claude = (model) => createClaudeTranslator({ client: new Anthropic({ apiKey: 'test', baseURL: url, maxRetries: 0 }), ...(model && { model }) });

test('asks once for every language, and always for English', async () => {
  asked = []; answer = pretend;
  const result = await claude().translate({ text: 'Mi hervidor está roto', from: 'es', to: ['ar', 'tl'], kind: 'reply', context: 'Hola' });
  assert.deepEqual(result, { en: '[en] Mi hervidor está roto', ar: '[ar] Mi hervidor está roto', tl: '[tl] Mi hervidor está roto' });
  assert.equal(asked.length, 1);
  const { path, headers, body } = asked[0];
  assert.match(path, /^\/v1\/messages/);
  assert.match(headers['anthropic-beta'], /server-side-fallback/);
  assert.equal(body.model, 'claude-opus-5-6');
  assert.equal(body.output_config.effort, 'low');
  assert.deepEqual(body.output_config.format.schema.required.sort(), ['ar', 'en', 'tl']);
  assert.equal(body.fallbacks, 'default');
  assert.equal(JSON.parse(body.messages[0].content).this_is_a_reply_to, 'Hola');
  assert.equal(JSON.parse(body.messages[0].content).post_type, 'reply');
});

test('leaves out what the cheaper model does not support', async () => {
  asked = []; answer = pretend;
  await claude('claude-haiku-5-5').translate({ text: 'Hi', from: 'en', to: ['es'] });
  assert.equal(asked[0].body.fallbacks, undefined);
  assert.deepEqual(await claude().translate({ text: 'Hi', from: 'en', to: ['en'] }), {}, 'nothing to do means no call');
  assert.equal(asked.length, 1);
});

test('treats a refused, cut off or broken answer as no translation', async () => {
  asked = [];
  for (const reply of [message('', 'refusal'), message('{"en":"half', 'max_tokens'), message('{"en":"half', 'schema_enforcement_failed'), message('{"wrong":"shape"}'), message('{"en":"  "}')]) {
    answer = () => [200, reply];
    await assert.rejects(claude().translate({ text: 'Hola', from: 'es', to: [] }), undefined, reply.stop_reason);
  }
});

test('the app uses Claude when there is a key, and the free models when Claude fails', async () => {
  asked = []; answer = pretend;
  const server = await startServer({ ANTHROPIC_API_KEY: 'test', ANTHROPIC_BASE_URL: url });
  try {
    const ana = await device(server.url, '/api/mh/groups', { group: 'Olmo 14', name: 'Ana', lang: 'es' });
    const sam = await device(server.url, '/api/mh/join', { code: ana.group.code, name: 'Sam', lang: 'en' });
    const english = async (id) => until(async () => (await sam.pb.collection('posts').getOne(id)).translations?.en, 'English');
    const first = await ana.post('need', 'Mi hervidor está roto.');
    assert.equal(await english(first.id), '[en] Mi hervidor está roto.');
    answer = () => [400, { type: 'error', error: { type: 'invalid_request_error', message: 'Out of credit' } }];
    const second = await ana.post('need', 'Mi hervidor está roto.');
    assert.equal(await english(second.id), 'My kettle is broken.');
    assert.match(server.log(), /Out of credit.*Using the local models/);
  } finally {
    await server.stop();
  }
});
