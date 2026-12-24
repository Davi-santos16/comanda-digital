import { createServer, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { sign } from 'jsonwebtoken';
import { io as createSocketClient, type Socket } from 'socket.io-client';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { authConfig } from '@/config/auth';
import type { OrdersUpdatedPayload } from '@/shared/realtime/socket.events';
import {
  closeRealtimeServer,
  emitToCompany,
  initRealtimeServer,
} from '@/shared/realtime/socket.server';

const verifyActiveSessionSubjectMock = vi.hoisted(() => vi.fn());

vi.mock('@/shared/auth/session-status-cache', () => ({
  verifyActiveSessionSubject: verifyActiveSessionSubjectMock,
}));

import { app } from './app';

describe('API HTTP (Fastify inject) & Realtime (Socket.IO)', () => {
  beforeEach(() => {
    verifyActiveSessionSubjectMock.mockReset();
  });

  afterAll(async () => {
    await closeRealtimeServer();
    await app.close();
  });

  it('responde 200 no endpoint /health', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/health',
    });

    expect(response.statusCode).toBe(200);
    const body = response.json<{ status: string; service: string }>();
    expect(body.status).toBe('ok');
    expect(body.service).toBe('comanda-digital-api');
  });

  it('retorna 401 para rota protegida sem token e 403 para papel sem permissão', async () => {
    const unauthorized = await app.inject({
      method: 'GET',
      url: '/orders/queue',
    });
    expect(unauthorized.statusCode).toBe(401);

    verifyActiveSessionSubjectMock.mockResolvedValue({
      id: 'kitchen-user-1',
      role: 'KITCHEN',
      companyId: 'comp-1',
    });

    const kitchenToken = sign(
      { role: 'KITCHEN', companyId: 'comp-1' },
      authConfig.jwt.secret,
      { subject: 'kitchen-user-1' },
    );

    const forbidden = await app.inject({
      method: 'POST',
      url: '/tabs/11111111-1111-4111-8111-111111111111/items',
      headers: { authorization: `Bearer ${kitchenToken}` },
      payload: {
        items: [
          {
            productId: '22222222-2222-4222-8222-222222222222',
            quantity: 1,
          },
        ],
      },
    });
    expect(forbidden.statusCode).toBe(403);
  });

  it('retorna 400 via validação Zod quando payload de pedido é inválido', async () => {
    verifyActiveSessionSubjectMock.mockResolvedValue({
      id: 'waiter-1',
      role: 'WAITER',
      companyId: 'comp-1',
    });

    const waiterToken = sign(
      { role: 'WAITER', companyId: 'comp-1' },
      authConfig.jwt.secret,
      { subject: 'waiter-1' },
    );

    const response = await app.inject({
      method: 'POST',
      url: '/tabs/not-a-uuid/items',
      headers: { authorization: `Bearer ${waiterToken}` },
      payload: { items: [] },
    });

    expect(response.statusCode).toBe(400);
    const body = response.json<{ message: string; issues?: unknown[] }>();
    expect(body.message).toBeTruthy();
  });

  it('isola eventos orders:updated por sala da empresa no Socket.IO', async () => {
    const httpServer: HttpServer = createServer();
    initRealtimeServer(httpServer);

    await new Promise<void>((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => resolve());
    });

    const { port } = httpServer.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;

    verifyActiveSessionSubjectMock.mockImplementation(async (userId: string) => {
      if (userId === 'user-comp-a') {
        return { id: 'user-comp-a', role: 'KITCHEN', companyId: 'comp-a' };
      }
      return { id: 'user-comp-b', role: 'KITCHEN', companyId: 'comp-b' };
    });

    const tokenA = sign(
      { role: 'KITCHEN', companyId: 'comp-a' },
      authConfig.jwt.secret,
      { subject: 'user-comp-a' },
    );
    const tokenB = sign(
      { role: 'KITCHEN', companyId: 'comp-b' },
      authConfig.jwt.secret,
      { subject: 'user-comp-b' },
    );

    const clientA: Socket = createSocketClient(baseUrl, {
      auth: { token: tokenA },
      transports: ['websocket'],
    });
    const clientB: Socket = createSocketClient(baseUrl, {
      auth: { token: tokenB },
      transports: ['websocket'],
    });

    try {
      await Promise.all([
        new Promise<void>((resolve, reject) => {
          clientA.once('connect', () => resolve());
          clientA.once('connect_error', reject);
        }),
        new Promise<void>((resolve, reject) => {
          clientB.once('connect', () => resolve());
          clientB.once('connect_error', reject);
        }),
      ]);

      const receivedByB: OrdersUpdatedPayload[] = [];
      clientB.on('orders:updated', (payload: OrdersUpdatedPayload) => {
        receivedByB.push(payload);
      });

      const receivedByA = new Promise<OrdersUpdatedPayload>((resolve) => {
        clientA.once('orders:updated', resolve);
      });

      emitToCompany('comp-a', 'orders:updated', {
        action: 'ADDED',
        tabId: 'tab-99',
        itemIds: ['item-print-1', 'item-print-2'],
        timestamp: new Date().toISOString(),
      });

      const payloadA = await receivedByA;
      expect(payloadA.action).toBe('ADDED');
      expect(payloadA.itemIds).toEqual(['item-print-1', 'item-print-2']);

      // Aguarda um ciclo curto para confirmar que comp-b não recebeu o evento
      await new Promise((resolve) => setTimeout(resolve, 60));
      expect(receivedByB).toHaveLength(0);
    } finally {
      clientA.disconnect();
      clientB.disconnect();
      await closeRealtimeServer();
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    }
  });
});
