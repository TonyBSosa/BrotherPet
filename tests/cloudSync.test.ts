import { describe, expect, it, vi } from 'vitest';
import { CaregiverPoller, CloudEventPublisher, cameraToken, type CloudEvent } from '../src/cloudSync';

function makeEvent(overrides: Partial<CloudEvent> = {}): CloudEvent {
  return {
    roomId: 'casa-1',
    eventType: 'dog_exit',
    trackId: 'dog-1',
    crossingId: 'c-1',
    timestamp: new Date().toISOString(),
    confidence: 0.9,
    ...overrides
  };
}

describe('CloudEventPublisher', () => {
  it('queues events when offline and flushes them in order when connection returns', async () => {
    let online = false;
    const sent: string[] = [];
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if (!online) throw new Error('Network down');
      sent.push(String(init?.body));
      return new Response(JSON.stringify({ ok: true }), { status: 201 });
    }) as unknown as typeof fetch;

    const statuses: string[] = [];
    const pub = new CloudEventPublisher({
      apiUrl: 'https://example.test',
      fetchFn: fetchMock,
      onStatusChange: (s) => statuses.push(s.state)
    });

    expect(await pub.sendEvent(makeEvent({ crossingId: 'c-1' }))).toBe(false);
    expect(pub.getPendingCount()).toBe(1);
    expect(statuses.at(-1)).toBe('offline_queued');

    online = true;
    expect(await pub.flush()).toBe(true);
    expect(pub.getPendingCount()).toBe(0);
    expect(sent).toHaveLength(1);
    expect(statuses.at(-1)).toBe('synced');
  });

  it('publishes using a stable camera key and keeps credentials out of URLs', async () => {
    const token = cameraToken();
    expect(token).toMatch(/^cam_[a-f0-9]{64}$/);
    const fetchFn = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => new Response('{}'));
    const publisher = new CloudEventPublisher({ apiUrl: 'https://example.test', fetchFn });
    await publisher.sendEvent(makeEvent());
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('https://example.test/events');
    expect(JSON.parse(String(init?.body))).toMatchObject({ action: 'publish', token });
  });
});

describe('CaregiverPoller', () => {
  it('seeds initial history without alarming, then fires onNewExit and onNewReturn for new events', async () => {
    const now = Date.now();
    const responses: CloudEvent[][] = [
      [makeEvent({ crossingId: 'old-1', timestamp: new Date(now - 60000).toISOString() })],
      [
        makeEvent({ crossingId: 'new-exit', eventType: 'dog_exit', timestamp: new Date(now + 500).toISOString() }),
        makeEvent({ crossingId: 'old-1', timestamp: new Date(now - 60000).toISOString() })
      ],
      [
        makeEvent({ crossingId: 'new-ret', eventType: 'dog_return', timestamp: new Date(now + 1000).toISOString() }),
        makeEvent({ crossingId: 'new-exit', eventType: 'dog_exit', timestamp: new Date(now + 500).toISOString() })
      ]
    ];
    let idx = 0;
    const fetchMock = vi.fn(async () => {
      const events = responses[Math.min(idx++, responses.length - 1)];
      return new Response(JSON.stringify({ roomId: 'casa-1', events }), { status: 200 });
    }) as unknown as typeof fetch;

    const exits: string[] = [];
    const returns: string[] = [];
    const poller = new CaregiverPoller(
      {
        onEvents: () => {},
        onNewExit: (ev) => exits.push(ev.crossingId),
        onNewReturn: (ev) => returns.push(ev.crossingId),
        onStatus: () => {}
      },
      { apiUrl: 'https://example.test', fetchFn: fetchMock }
    );

    await poller.pollOnce();
    expect(exits).toEqual([]);
    await poller.pollOnce();
    expect(exits).toEqual(['new-exit']);
    await poller.pollOnce();
    expect(returns).toEqual(['new-ret']);
  });
});
