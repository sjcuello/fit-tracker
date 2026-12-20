import type { IncomingMessage, ServerResponse } from 'node:http';

import type { User } from '../users/user.entity.ts';

/** What the API uses of the Express request and response. */
export interface ApiRequest extends IncomingMessage {
  requestId: string;
  /** Set by the auth guard. */
  user?: User;
}
export interface ApiResponse extends ServerResponse {
  status(code: number): this;
  json(body: unknown): this;
}
