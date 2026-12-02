import { describe, expect, it, vi } from "vitest";
import { isLoginRefused, serverOfCall, watchLoginRefusals } from "./loginRefusal";

const imap = { host: "imap.example.com", username: "me@example.com", password: "x" };
const server = { host: "imap.example.com", username: "me@example.com" };

describe("isLoginRefused", () => {
  it("knows the host's text for a refused login", () => {
    expect(isLoginRefused({ code: 2005, message: "the server refused the login (Web)" })).toBe(true);
  });

  it("does not take a lost connection, a missing entry or a plain value for one", () => {
    expect(isLoginRefused({ code: 2005, message: "could not connect to the server: x" })).toBe(false);
    expect(isLoginRefused({ code: 1001, message: "not found" })).toBe(false);
    expect(isLoginRefused("the server refused the login")).toBe(false);
    expect(isLoginRefused(null)).toBe(false);
  });
});

describe("serverOfCall", () => {
  it("reads the imap config, else the smtp one", () => {
    expect(serverOfCall({ imap })).toEqual(server);
    expect(serverOfCall({ smtp: { host: "smtp.example.com", username: "me@example.com" } })).toEqual({
      host: "smtp.example.com",
      username: "me@example.com",
    });
  });

  it("has none for a call without a config", () => {
    expect(serverOfCall({ accountId: "a", mailboxName: "INBOX" })).toBeNull();
    expect(serverOfCall(undefined)).toBeNull();
  });
});

describe("watchLoginRefusals", () => {
  const setup = (request: (method: string) => Promise<unknown>) => {
    const client = { request: vi.fn(request) };
    const handlers = { onRefused: vi.fn(), onAccepted: vi.fn() };
    watchLoginRefusals(client, handlers);
    return { client, handlers };
  };

  it("reports a refused login by the call's server and rethrows the error", async () => {
    const error = { code: 2005, message: "the server refused the login" };
    const { client, handlers } = setup(() => Promise.reject(error));
    await expect(client.request("extension_mail_list_mailboxes", { imap })).rejects.toBe(error);
    expect(handlers.onRefused).toHaveBeenCalledWith(server);
    expect(handlers.onAccepted).not.toHaveBeenCalled();
  });

  it("reports a call that went through", async () => {
    const { client, handlers } = setup(() => Promise.resolve("ok"));
    await expect(client.request("extension_mail_list_mailboxes", { imap })).resolves.toBe("ok");
    expect(handlers.onAccepted).toHaveBeenCalledWith(server);
  });

  it("leaves other errors and other commands alone", async () => {
    const other = { code: 2005, message: "could not connect to the server: x" };
    const { client, handlers } = setup(() => Promise.reject(other));
    await expect(client.request("extension_mail_list_mailboxes", { imap })).rejects.toBe(other);
    await expect(client.request("extension_kv_get", { imap })).rejects.toBe(other);
    expect(handlers.onRefused).not.toHaveBeenCalled();
    expect(handlers.onAccepted).not.toHaveBeenCalled();
  });
});
