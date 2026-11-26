import type { Server as HttpServer } from 'node:http';
import { verify } from 'jsonwebtoken';
import { Server, Socket } from 'socket.io';
import { authConfig } from '@/config/auth';
import { env } from '@/config/env';
import { verifyActiveSessionSubject } from '@/shared/auth/session-status-cache';
import { AppError } from '@/shared/errors/app-error';
import type { TokenPayload } from '@/shared/middlewares/ensure-authenticated';
import type {
  ClientToServerEvents,
  InterServerEvents,
  ServerEventName,
  ServerEventPayload,
  ServerToClientEvents,
  SocketData,
} from './socket.events';

type TypedSocketServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

type TypedSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

let realtimeServer: TypedSocketServer | null = null;

export function getCompanyRoom(companyId: string): string {
  return `company:${companyId}`;
}

export function getUserRoom(userId: string): string {
  return `user:${userId}`;
}

function extractTokenFromHandshake(socket: TypedSocket): string | null {
  const authRecord = socket.handshake.auth as Record<string, unknown> | undefined;
  const authToken = authRecord?.token;

  if (typeof authToken === 'string' && authToken.trim().length > 0) {
    return authToken.startsWith('Bearer ')
      ? authToken.slice('Bearer '.length).trim()
      : authToken.trim();
  }

  const headerAuth = socket.handshake.headers.authorization;
  if (typeof headerAuth === 'string' && headerAuth.startsWith('Bearer ')) {
    const token = headerAuth.slice('Bearer '.length).trim();
    return token.length > 0 ? token : null;
  }

  return null;
}

function isTokenPayload(value: unknown): value is TokenPayload {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.sub === 'string' &&
    typeof candidate.role === 'string' &&
    (candidate.companyId === undefined ||
      candidate.companyId === null ||
      typeof candidate.companyId === 'string')
  );
}

export function initRealtimeServer(httpServer: HttpServer): TypedSocketServer {
  if (realtimeServer) {
    return realtimeServer;
  }

  const io: TypedSocketServer = new Server(httpServer, {
    cors: {
      origin: env.NODE_ENV === 'development' ? true : env.CORS_ORIGIN,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  io.use(async (socket, next) => {
    try {
      const token = extractTokenFromHandshake(socket);

      if (!token) {
        next(new Error('Token de autenticação não encontrado.'));
        return;
      }

      const decoded = verify(token, authConfig.jwt.secret);

      if (!isTokenPayload(decoded)) {
        next(new Error('Token de autenticação inválido.'));
        return;
      }

      const activeSubject = await verifyActiveSessionSubject(decoded.sub);

      socket.data = {
        userId: activeSubject.id,
        role: activeSubject.role,
        companyId: activeSubject.companyId,
      };

      next();
    } catch (error) {
      next(
        new Error(
          error instanceof AppError
            ? error.message
            : 'Falha na autenticação da conexão em tempo real.',
        ),
      );
    }
  });

  io.on('connection', (socket) => {
    const { companyId, userId, role } = socket.data;

    void socket.join(getUserRoom(userId));

    if (companyId) {
      const room = getCompanyRoom(companyId);
      void socket.join(room);
    }

    if (env.NODE_ENV === 'development') {
      console.log(
        `⚡ Socket connected: ${socket.id} (user=${userId}, role=${role}, company=${companyId ?? 'MASTER'})`,
      );
    }

    socket.on('disconnect', (reason) => {
      if (env.NODE_ENV === 'development') {
        console.log(`🔌 Socket disconnected: ${socket.id} (${reason})`);
      }
    });
  });

  realtimeServer = io;
  return io;
}

export function getRealtimeServer(): TypedSocketServer | null {
  return realtimeServer;
}

export function disconnectUserSockets(userId: string): void {
  if (!realtimeServer) {
    return;
  }

  realtimeServer.in(getUserRoom(userId)).disconnectSockets(true);
}

export function disconnectCompanySockets(companyId: string): void {
  if (!realtimeServer) {
    return;
  }

  realtimeServer.in(getCompanyRoom(companyId)).disconnectSockets(true);
}

export function emitToCompany<E extends ServerEventName>(
  companyId: string | null | undefined,
  event: E,
  payload: ServerEventPayload<E>,
): void {
  if (!realtimeServer || !companyId) {
    return;
  }

  const roomEmitter = realtimeServer.to(getCompanyRoom(companyId));

  switch (event) {
    case 'orders:updated':
      roomEmitter.emit(
        'orders:updated',
        payload as ServerEventPayload<'orders:updated'>,
      );
      break;
    case 'tabs:updated':
      roomEmitter.emit(
        'tabs:updated',
        payload as ServerEventPayload<'tabs:updated'>,
      );
      break;
    case 'tables:updated':
      roomEmitter.emit(
        'tables:updated',
        payload as ServerEventPayload<'tables:updated'>,
      );
      break;
    case 'products:updated':
      roomEmitter.emit(
        'products:updated',
        payload as ServerEventPayload<'products:updated'>,
      );
      break;
  }
}

export async function closeRealtimeServer(): Promise<void> {
  if (!realtimeServer) {
    return;
  }

  const instance = realtimeServer;
  realtimeServer = null;

  await new Promise<void>((resolve) => {
    instance.close(() => {
      resolve();
    });
  });
}
