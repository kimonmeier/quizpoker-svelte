import type { Server, Socket } from 'socket.io';
import type { ClientToServerEvents } from '@poker-lib/message/ClientToServerEvents.ts';
import type { ServerToClientEvents } from '@poker-lib/message/ServerToClientEvents.ts';

export type AppServer = Server<ClientToServerEvents, ServerToClientEvents, object, object>;
export type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents, object, object>;
