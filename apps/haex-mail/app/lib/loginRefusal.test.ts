import { describe, expect, it, vi } from "vitest";
import { serverOfCall, watchLoginRefusals } from "./loginRefusal";

const imap = { host: "imap.example.com", username: "me@example.com", password: "x" };
const server = { host: "imap.example.com", username: "me@example.com" };
/** What the host answers for a login the server refused. */
const refused = {
  code: 2005,
  message: "the server refused the login",
  details: { kind: "authRefused" },
};

describe("serverOfCall", () => {
  it("reads the imap config, else the smtp one", () => {
    expect(serverOfCall({ imap })).toEqual({ ...server, config: imap });
    const smtp = { host: "smtp.example.com", username: "me@example.com" };
    expect(serverOfCall({ smtp })).toEqual({ ...smtp, config: smtp });
  });

  it("has none for a call without a config", () => {
    expect(serverOfCall({ accountId: "a", mailboxName: "INBOX" })).toBeNull();
    expect(serverOfCall(undefined)).toBeNull();
  });
});

describe("watchLoginRefusals", () => {
  const setup = (request: (method: string, params?: unknown) => Promise<unknown>) => {
    const client = { request: vi.fn(request) };
    const handlers = { onRefused: vi.fn(), onAccepted: vi.fn() };
    watchLoginRefusals(client, handlers);
    return { client, handlers };
  };

  it("reports a refused login by the call's server and rethrows the error", async () => {
    const { client, handlers } = setup(() => Promise.reject(refused));
    await expect(client.request("extension_mail_list_mailboxes", { imap })).rejects.toBe(refused);
    expect(handlers.onRefused).toHaveBeenCalledWith({ ...server, config: imap });
    expect(handlers.onAccepted).not.toHaveBeenCalled();
  });

  it("reports a call that went through", async () => {
    const { client, handlers } = setup(() => Promise.resolve("ok"));
    await expect(client.request("extension_mail_list_mailboxes", { imap })).resolves.toBe("ok");
    expect(handlers.onAccepted).toHaveBeenCalledWith({ ...server, config: imap });
  });

  it("leaves other errors alone, also one with the text of a refused login", async () => {
    const other = { code: 2005, message: "the server refused the login" };
    const { client, handlers } = setup(() => Promise.reject(other));
    await expect(client.request("extension_mail_list_mailboxes", { imap })).rejects.toBe(other);
    expect(handlers.onRefused).not.toHaveBeenCalled();
    expect(handlers.onAccepted).not.toHaveBeenCalled();
  });

  it("leaves other commands alone", async () => {
    const { client, handlers } = setup(() => Promise.reject(refused));
    await expect(client.request("extension_kv_get", { imap })).rejects.toBe(refused);
    expect(handlers.onRefused).not.toHaveBeenCalled();
    expect(handlers.onAccepted).not.toHaveBeenCalled();
  });
});
