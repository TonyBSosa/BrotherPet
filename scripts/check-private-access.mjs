import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';

const url = 'https://afhhy69bbh.execute-api.us-east-2.amazonaws.com/events';
const secret = () => randomBytes(32).toString('hex');
const camera = 'cam_' + secret();
async function request(action, token, status = 200, extra = {}) {
  const res = await fetch(url, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action, token, ...extra }),
    signal: AbortSignal.timeout(10000)
  });
  assert.equal(res.status, status, action + ' expected ' + status + ', got ' + res.status);
  return res.json();
}
const sample = { eventType: 'dog_exit', crossingId: secret(), roomId: secret().slice(0,32) };
assert.equal((await fetch(url + '?roomId=' + sample.roomId)).status, 403);
await request(undefined, undefined, 403, sample);
const { code } = await request('beat', camera);
assert.ok(/^\d{8}$/.test(code));
try {
  const claims = await Promise.all([1,2].map(() => fetch(url, {
    method: 'POST', headers: {'content-type':'application/json'},
    body: JSON.stringify({action:'pair',token:code})
  })));
  assert.deepEqual(claims.map(r=>r.status).sort(), [200,403]);
  const { access } = await claims.find(r=>r.ok).json();
  await request('publish', access, 403, sample);
  await request('publish', camera, 201, sample);
  const {events} = await request('read', access);
  assert.ok(events.length===1 && events[0].crossingId===sample.crossingId);
  const replacement = await request('renew', camera);
  await request('read', access, 403);
  const second = await request('pair', replacement.code);
  await request('end',camera);
  await request('read',second.access,403);
  await request('beat',camera,403);
  console.log('PASS simultaneous claims, roles, delivery, rotation, termination');
} finally { await request('end',camera); }
