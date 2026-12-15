import { createHash, randomBytes, randomInt } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';

const TABLE_NAME = process.env.TABLE_NAME || 'brotherpet-events';
const TTL_SECONDS = 7 * 24 * 60 * 60;

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

const CORS_HEADERS = {
  'cache-control': 'no-store',
  'content-type': 'application/json',
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET,POST,OPTIONS',
  'access-control-allow-headers': 'content-type'
};

function response(statusCode, body) {
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(body)
  };
}

const hash = value => createHash('sha256').update(value).digest('hex');
const denied = () => response(403, { error: 'Invalid or revoked access' });

const key = () => randomBytes(32).toString('hex');
const seconds = () => Math.floor(Date.now()/1000);
async function lookup(roomId) {
  const result = await docClient.send(new QueryCommand({
    TableName: TABLE_NAME, ConsistentRead: true, Limit: 1,
    KeyConditionExpression: 'roomId = :r', ExpressionAttributeValues: { ':r': roomId }
  }));
  return result.Items?.[0];
}

// Each state transition compares the version read. Two concurrent claims cannot both win.
async function save(roomId, data, previous) {
  const Item = { ...data, roomId, sk: 'state', version: key() };
  await docClient.send(new PutCommand({
    TableName: TABLE_NAME, Item,
    ConditionExpression: previous ? '#v = :v' : 'attribute_not_exists(roomId)',
    ...(previous && { ExpressionAttributeNames: { '#v': 'version' },
      ExpressionAttributeValues: { ':v': previous.version } })
  }));
}

async function limited(ip, category, max) {
  const bucket = 'rate:' + hash(ip + ':' + category + ':' + Math.floor(seconds()/60));
  const old = await lookup(bucket);
  if (old?.count >= max) return true;
  await save(bucket, { count: (old?.count || 0) + 1, ttl: seconds()+120 }, old);
  return false;
}

async function handle(event) {
    const method = event?.requestContext?.http?.method || event?.httpMethod;
    if (method === 'OPTIONS') return response(204, {});
    if (method !== 'POST') return denied();
    const payload = JSON.parse(event.body || '{}');
    const { token, action } = payload ?? {};
    if (typeof token !== 'string') return denied();
    const ip = event.requestContext?.http?.sourceIp || event.requestContext?.identity?.sourceIp || 'unknown';
    const now = seconds();
    if (action === 'pair') {
      if (!/^\d{8}$/.test(token)) return denied();
      if (await limited(ip, action, 6)) return response(429, {});
      const code = await lookup('pin:' + hash(token));
      if (!code || code.ttl <= now) return denied();
      const state = await lookup(code.session);
      if (!state || state.pin !== code.roomId || state.generation !== code.generation ||
          state.last < now-15 || state.reader || state.ended) return denied();
      const access = code.session.slice(2) + '.' + key();
      await save(code.session, { ...state, reader: hash(access), pin: null }, state);
      return response(200, { access });
    }
    if (action === 'read' || action === 'leave') {
      if (!/^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(token)) return denied();
      const [id] = token.split('.');
      const state = await lookup('s:' + id);
      if (!state || state.ended || state.reader !== hash(token) || state.last <= now-60) return denied();
      if (action === 'leave') {
        await save(state.roomId, { ...state, reader: null }, state);
        return response(200, {});
      }
      const result = await docClient.send(new QueryCommand({
        TableName: TABLE_NAME, ConsistentRead: true,
        KeyConditionExpression: 'roomId = :r',
        ExpressionAttributeValues: { ':r': 'events:' + id },
        ScanIndexForward: false, Limit: 30
      }));
      return response(200, { age: now-state.last, events: result.Items ?? [] });
    }
    if (!/^cam_[a-f0-9]{64}$/.test(token)) return denied();
    const id = hash(token);
    const session = 's:' + id;
    const state = await lookup(session);
    if (action === 'end') {
      await save(session, { ended: true, ttl: now+86400 }, state);
      return response(200, {});
    }
    if (state && (state.ended || state.last <= now-60)) return denied();
    if (action === 'beat' || action === 'renew') {
      let next = { ...state, last: now, ttl: now+86400 };
      let code;
      if (!state || action === 'renew') {
        if (await limited(ip, 'issue', 20)) return response(429, {});
        code = String(randomInt(100000000)).padStart(8,'0');
        const pin = 'pin:' + hash(code);
        const existing = await lookup(pin);
        if (existing && existing.ttl > now) return response(409, {});
        const generation = key();
        await save(pin, { session, generation, ttl: now+300 }, existing);
        next = { ...next, generation, pin, reader: null, expires: now+300 };
      }
      await save(session, next, state);
      return response(200, { code, paired: !!next.reader, remaining: next.pin ? Math.max(0,next.expires-now) : 0 });
    }
    if (!state) return denied();
    if (action === 'publish') {
      const roomId = 'events:' + id;
      const eventType = payload.eventType === 'dog_exit' || payload.eventType === 'dog_return'
        ? payload.eventType
        : null;
      const crossingId = typeof payload.crossingId === 'string' && payload.crossingId.trim()
        ? payload.crossingId.trim().slice(0, 80)
        : null;
      const trackId = typeof payload.trackId === 'string' && payload.trackId.trim()
        ? payload.trackId.trim().slice(0, 40)
        : 'dog-1';
      const timestamp = typeof payload.timestamp === 'string' && !Number.isNaN(Date.parse(payload.timestamp))
        ? new Date(payload.timestamp).toISOString()
        : new Date().toISOString();
      const confidence = typeof payload.confidence === 'number' && Number.isFinite(payload.confidence)
        ? Math.min(1, Math.max(0, Number(payload.confidence.toFixed(4))))
        : 0;

      if (!roomId || !eventType || !crossingId) {
        return response(400, { error: 'roomId, eventType (dog_exit|dog_return), and crossingId are required' });
      }

      const item = {
        roomId,
        sk: `${timestamp}#${crossingId}`,
        eventType,
        trackId,
        crossingId,
        timestamp,
        confidence,
        ttl: Math.floor(Date.now() / 1000) + TTL_SECONDS
      };

      await docClient.send(new PutCommand({
        TableName: TABLE_NAME,
        Item: item
      }));

      return response(201, { ok: true, event: item });
    }

    return denied();
}

export const handler = async event => {
  try {
    for (let i = 0; i < 4; i++) {
      try { return await handle(event); }
      catch (err) { if (err.name !== 'ConditionalCheckFailedException') throw err; }
    }
    return response(409, {});
  } catch (err) {
    if (err instanceof SyntaxError) return response(400, { error: 'Invalid JSON' });
    console.error('brotherpet-events-api error:', err);
    return response(500, { error: 'Internal server error' });
  }
};
