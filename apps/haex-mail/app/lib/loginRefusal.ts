/** The server a mail call talks to, as its config names it. */
export interface MailServer {
  host: string;
  username: string;
}

/**
 * The host gives a refused login (IMAP or SMTP) no code of its own, only this text in the error of
 * the call (`MailError::Auth`); a lost connection or a closed port reads differently.
 */
const REFUSED = "the server refused the login";

export const isLoginRefused = (err: unknown): boolean =>
  typeof err === "object" &&
  err !== null &&
  "message" in err &&
  typeof err.message === "string" &&
  err.message.includes(REFUSED);

const serverIn = (config: unknown): MailServer | null => {
  if (typeof config !== "object" || config === null) return null;
  const { host, username } = config as Record<string, unknown>;
  return typeof host === "string" && typeof username === "string" ? { host, username } : null;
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
 * through (`onAccepted`), by the server the call names. The error goes on to the caller unchanged.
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
      if (server) handlers.onAccepted(server);
      return result;
    } catch (err) {
      if (server && isLoginRefused(err)) handlers.onRefused(server);
      throw err;
    }
  };
};
