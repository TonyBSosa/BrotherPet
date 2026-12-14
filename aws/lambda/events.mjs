import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';

const TABLE_NAME = process.env.TABLE_NAME || 'brotherpet-events';
const TTL_SECONDS = 7 * 24 * 60 * 60;

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

const CORS_HEADERS = {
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

function sanitizeRoomId(raw) {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40);
  return cleaned.length >= 2 ? cleaned : null;
}

export const handler = async (event) => {
  const method = event?.requestContext?.http?.method || event?.httpMethod || 'GET';
  if (method === 'OPTIONS') {
    return response(204, {});
  }

  try {
    if (method === 'POST') {
      const payload = typeof event.body === 'string' ? JSON.parse(event.body || '{}') : (event.body || {});
      const roomId = sanitizeRoomId(payload.roomId);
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

    if (method === 'GET') {
      const params = event?.queryStringParameters || {};
      const roomId = sanitizeRoomId(params.roomId);
      if (!roomId) {
        return response(400, { error: 'Valid roomId query parameter is required' });
      }
      const limitRaw = Number(params.limit ?? 30);
      const limit = Number.isFinite(limitRaw) ? Math.min(50, Math.max(1, Math.floor(limitRaw))) : 30;

      const result = await docClient.send(new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: 'roomId = :r',
        ExpressionAttributeValues: { ':r': roomId },
        ScanIndexForward: false,
        Limit: limit
      }));

      return response(200, {
        roomId,
        events: result.Items ?? []
      });
    }

    return response(405, { error: 'Method not allowed' });
  } catch (err) {
    console.error('brotherpet-events-api error:', err);
    return response(500, { error: 'Internal server error' });
  }
};
