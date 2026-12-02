import { isMailAuthRefused } from "@haex-space/vault-sdk";

/** The server a mail call talks to, as its config names it. */
export interface MailServer {
  host: string;
  username: string;
  /** The exact config object passed to the SDK call, which identifies its account. */
  config: object;
}

const serverIn = (config: unknown): MailServer | null => {
  if (typeof config !== "object" || config === null) return null;
  const { host, username } = config as Record<string, unknown>;
  return typeof host === "string" && typeof username === "string"
    ? { host, username, config }
    : null;
};

/** The server of a mail call: its `imap` or `smtp` config; calls without one (stop watch) have none. */
export const serverOfCall = (params: unknown): MailServer | null => {
  if (typeof params !== "object" || params === null) return null;
  const { imap, smtp } = params as Record<string, unknown>;
  return serverIn(imap) ?? serverIn(smtp);
};

/** `never` for the options: the hook only passes them on, and the SDK's own type then fits in here. */
type Request = (method: string, params?: unknown, options?: never) => Promise<unknown>;

/**
 * Reports each mail call that the server refused the login for (`onRefused`) and each one that went
 * through (`onAccepted`), by the config object the call used. The error goes on unchanged.
 */
export const watchLoginRefusals = (
  client: { request: Request },
  handlers: {
    onRefused: (server: MailServer) => void;
    onAccepted: (server: MailServer) => void;
  },
) => {
  const request = client.request.bind(client);
  client.request = async (method, params, options) => {
    const server = method.startsWith("extension_mail_") ? serverOfCall(params) : null;
    try {
      const result = await request(method, params, options);
      if (server) {
        try {
          handlers.onAccepted(server);
        } catch (handlerError) {
          console.warn("[haex-mail] failed to clear a mail login alert", handlerError);
        }
      }
      return result;
    } catch (err) {
      if (server && isMailAuthRefused(err)) {
        try {
          handlers.onRefused(server);
        } catch (handlerError) {
          console.warn("[haex-mail] failed to report a refused mail login", handlerError);
        }
      }
      throw err;
    }
  };
};
