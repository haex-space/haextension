import { eq, inArray } from "drizzle-orm";
import * as schema from "~/database/schemas";
import { parseConnectionSecurity, parsePort } from "~/lib/connection";
import { createAlertOnce } from "~/lib/alertOnce";
import type { MailServer } from "~/lib/loginRefusal";
import { useAccountConnectionTest } from "./accounts/connectionTest";
import type {
  ConnectionSecurity,
  ImapConfig,
  PasswordItemFull,
  PasswordItemSummary,
  SmtpConfig,
} from "@haex-space/vault-sdk";

/**
 * The tag every haex-mail password item gets — must match the
 * `passwords` permission target in the manifest.
 */
const HAEX_MAIL_TAG = "haex-mail";

/** keyValues managed by haex-mail on its password items. */
const MANAGED_KEYS = [
  "imapHost",
  "imapPort",
  "imapSecurity",
  "smtpHost",
  "smtpPort",
  "smtpSecurity",
];

/** The managed keyValues for a password item (create + update). */
const buildManagedKeyValues = (input: {
  imapHost: string;
  imapPort: number;
  imapSecurity: ConnectionSecurity;
  smtpHost?: string;
  smtpPort?: number;
  smtpSecurity?: ConnectionSecurity;
}) => [
  { key: "imapHost", value: input.imapHost },
  { key: "imapPort", value: String(input.imapPort) },
  { key: "imapSecurity", value: input.imapSecurity },
  ...(input.smtpHost
    ? [
        { key: "smtpHost", value: input.smtpHost },
        { key: "smtpPort", value: String(input.smtpPort ?? 465) },
        { key: "smtpSecurity", value: input.smtpSecurity ?? "tls" },
      ]
    : []),
];

/**
 * Account-with-credentials view — combines local cache (host/port) with
 * the password item fetched from the core passwords vault. Returned by
 * `loadAccountWithCredentialsAsync` for use in mail API calls.
 */
export interface AccountWithCredentials {
  account: schema.SelectAccount;
  imap: ImapConfig;
  smtp: SmtpConfig | null;
}

export const useAccountsStore = defineStore("accounts", () => {
  const haexVault = useHaexVaultStore();
  const { $i18n } = useNuxtApp();
  const accounts = ref<schema.SelectAccount[]>([]);
  const isLoading = ref(false);

  const loadAccountsAsync = async () => {
    if (!haexVault.orm) return;
    isLoading.value = true;
    try {
      const rows = await haexVault.orm
        .select()
        .from(schema.accounts)
        .orderBy(schema.accounts.sortOrder);
      accounts.value = rows;
    } finally {
      isLoading.value = false;
    }
  };

  /**
   * Create a new account: store credentials in the core passwords
   * vault (with tag `haex-mail`), then save host/port locally with a
   * reference to the password item.
   */
  const createAccountAsync = async (input: {
    displayName: string;
    email: string;
    password: string;
    imapHost: string;
    imapPort: number;
    imapSecurity: ConnectionSecurity;
    smtpHost?: string;
    smtpPort?: number;
    smtpSecurity?: ConnectionSecurity;
  }) => {
    if (!haexVault.orm) throw new Error("ORM not initialized");

    // 1. Create password item in core vault — tag-scoped to haex-mail.
    const passwordItemId = await haexVault.client.passwords.createAsync({
      title: input.displayName,
      username: input.email,
      password: input.password,
      tags: [HAEX_MAIL_TAG],
      keyValues: buildManagedKeyValues(input),
    });

    // 2. Save the local cache row referencing the password item.
    const id = crypto.randomUUID();
    await haexVault.orm.insert(schema.accounts).values({
      id,
      displayName: input.displayName,
      email: input.email,
      imapHost: input.imapHost,
      imapPort: input.imapPort,
      imapSecurity: input.imapSecurity,
      smtpHost: input.smtpHost ?? null,
      smtpPort: input.smtpPort ?? null,
      smtpSecurity: input.smtpSecurity ?? null,
      passwordItemId,
      sortOrder: accounts.value.length,
    });

    await loadAccountsAsync();
    return id;
  };

  /**
   * Password items in the core vault (tag-scoped to `haex-mail`) that
   * aren't linked to a local account yet — e.g. left over from a
   * previous install. Offered to the user as an import option instead
   * of re-entering everything by hand.
   */
  const listImportableVaultAccountsAsync = async (): Promise<
    PasswordItemSummary[]
  > => {
    const linkedIds = new Set(accounts.value.map((a) => a.passwordItemId));
    const items = await haexVault.client.passwords.listAsync();
    return items.filter((item) => !linkedIds.has(item.id));
  };

  /**
   * Import an existing vault password item as a local account, reusing
   * its id (no new password item is created). Requires the item to
   * carry the managed IMAP keyValues written by `createAccountAsync`.
   */
  const importAccountAsync = async (passwordItemId: string) => {
    if (!haexVault.orm) throw new Error("ORM not initialized");

    // Two accounts on one password item would lose it when either is deleted.
    if (accounts.value.some((a) => a.passwordItemId === passwordItemId)) {
      throw new Error($i18n.t("accounts.errors.alreadyImported"));
    }

    const item = await haexVault.client.passwords.readAsync(passwordItemId);
    const kv = Object.fromEntries(
      item.keyValues
        .filter((entry) => !!entry.key)
        .map((entry) => [entry.key as string, entry.value]),
    );
    // IMAP login needs both the username (email) and the managed
    // connection settings — anything less yields a broken account.
    if (!item.username || !kv.imapHost) {
      throw new Error($i18n.t("accounts.errors.importIncomplete"));
    }
    // The item is editable outside haex-mail; unset values take the defaults,
    // malformed ones refuse the import.
    const imapPort = kv.imapPort ? parsePort(kv.imapPort) : 993;
    const imapSecurity = kv.imapSecurity ? parseConnectionSecurity(kv.imapSecurity) : "tls";
    const smtpPort = kv.smtpPort ? parsePort(kv.smtpPort) : null;
    const smtpSecurity = kv.smtpSecurity ? parseConnectionSecurity(kv.smtpSecurity) : null;
    if (
      imapPort === null ||
      imapSecurity === null ||
      (kv.smtpPort && smtpPort === null) ||
      (kv.smtpSecurity && smtpSecurity === null)
    ) {
      throw new Error($i18n.t("accounts.errors.importInvalid"));
    }

    const id = crypto.randomUUID();
    await haexVault.orm.insert(schema.accounts).values({
      id,
      displayName: item.title || item.username,
      email: item.username,
      imapHost: kv.imapHost,
      imapPort,
      imapSecurity,
      smtpHost: kv.smtpHost || null,
      smtpPort,
      smtpSecurity,
      passwordItemId: item.id,
      sortOrder: accounts.value.length,
    });

    await loadAccountsAsync();
    return id;
  };

  /**
   * Update an existing account: sync the password item in the core
   * vault (empty `password` keeps the stored one), then update the
   * local cache row.
   */
  const updateAccountAsync = async (
    accountId: string,
    input: {
      displayName: string;
      email: string;
      password?: string;
      imapHost: string;
      imapPort: number;
      imapSecurity: ConnectionSecurity;
      smtpHost?: string;
      smtpPort?: number;
      smtpSecurity?: ConnectionSecurity;
    },
  ) => {
    if (!haexVault.orm) throw new Error("ORM not initialized");
    const account = accounts.value.find((a) => a.id === accountId);
    if (!account) throw new Error("Account not found");

    // 1. Update the password item — preserve the stored password when
    // none is given, plus any tags/keyValues added outside haex-mail.
    const current = await haexVault.client.passwords.readAsync(
      account.passwordItemId,
    );
    const foreignKeyValues = current.keyValues.filter(
      (kv) => !kv.key || !MANAGED_KEYS.includes(kv.key),
    );
    await haexVault.client.passwords.updateAsync(account.passwordItemId, {
      title: input.displayName,
      username: input.email,
      password: input.password || current.password,
      tags: current.tags.includes(HAEX_MAIL_TAG)
        ? current.tags
        : [...current.tags, HAEX_MAIL_TAG],
      keyValues: [
        ...foreignKeyValues.map((kv) => ({ key: kv.key, value: kv.value })),
        ...buildManagedKeyValues(input),
      ],
    });

    // 2. Update the local cache row.
    await haexVault.orm
      .update(schema.accounts)
      .set({
        displayName: input.displayName,
        email: input.email,
        imapHost: input.imapHost,
        imapPort: input.imapPort,
        imapSecurity: input.imapSecurity,
        smtpHost: input.smtpHost ?? null,
        smtpPort: input.smtpPort ?? null,
        smtpSecurity: input.smtpSecurity ?? null,
      })
      .where(eq(schema.accounts.id, accountId));

    credentialsCache.delete(accountId);
    await loadAccountsAsync();
  };

  /**
   * Tells the user in haex-vault that no mail is fetched for this account: without a
   * notification the account would stop silently.
   */
  const alertAccount = (kind: "credentialsAlert" | "loginAlert") =>
    createAlertOnce((account: schema.SelectAccount) => {
      haexVault.client.notifications
        .show({
          title: $i18n.t(`accounts.${kind}.title`),
          body: $i18n.t(`accounts.${kind}.body`, { account: account.displayName }),
          primary: { path: "/settings" },
          tag: `${kind}:${account.id}`,
        })
        .catch((err: unknown) => {
          console.warn(`[haex-mail] failed to show the ${kind} notification`, err);
        });
    });

  /** A deleted or untagged password item. */
  const credentialsAlert = alertAccount("credentialsAlert");
  /** The server refused the login: wrong password, an app password needed, IMAP switched off. */
  const loginAlert = alertAccount("loginAlert");

  /**
   * Load credentials from the core vault and combine with the local
   * account row. Returns null if the password item is gone (e.g. user
   * deleted it manually in haex-vault) — the caller should treat that
   * as a broken account, and the user is told once per account.
   */
  const loadAccountWithCredentialsAsync = async (
    accountId: string,
  ): Promise<AccountWithCredentials | null> => {
    const account = accounts.value.find((a) => a.id === accountId);
    if (!account) return null;

    let item: PasswordItemFull;
    try {
      item = await haexVault.client.passwords.readAsync(account.passwordItemId);
    } catch (err) {
      console.error("[haex-mail] failed to load credentials for account", account.id, err);
      credentialsAlert.raise(account);
      return null;
    }

    if (!item.password || !item.username) {
      console.warn("[haex-mail] password item missing username/password", item.id);
      credentialsAlert.raise(account);
      return null;
    }
    credentialsAlert.clear(account.id);

    const imap: ImapConfig = {
      host: account.imapHost,
      port: account.imapPort,
      security: account.imapSecurity as ConnectionSecurity,
      username: item.username,
      password: item.password,
    };

    const smtp: SmtpConfig | null = account.smtpHost
      ? {
          host: account.smtpHost,
          port: account.smtpPort ?? 465,
          security: (account.smtpSecurity as ConnectionSecurity) ?? "tls",
          username: item.username,
          password: item.password,
        }
      : null;

    return { account, imap, smtp };
  };

  /**
   * Credentials cache — avoids a vault round-trip (and potential
   * permission prompt) per message when working across accounts.
   * Invalidated on account update/delete.
   */
  const credentialsCache = new Map<string, AccountWithCredentials>();

  const getCredentialsCachedAsync = async (
    accountId: string,
  ): Promise<AccountWithCredentials | null> => {
    const hit = credentialsCache.get(accountId);
    if (hit) return hit;
    const loaded = await loadAccountWithCredentialsAsync(accountId);
    if (loaded) credentialsCache.set(accountId, loaded);
    return loaded;
  };

  /** The cached account whose IMAP or SMTP login a mail call used (host and user name). */
  const cachedAccountOf = (server: MailServer) => {
    const uses = (config: MailServer | null) =>
      config !== null &&
      config.username === server.username &&
      config.host.toLowerCase() === server.host.toLowerCase();
    return [...credentialsCache.values()].find((c) => uses(c.imap) || uses(c.smtp));
  };

  /**
   * A mail call was refused the login: tell the user once. The cached credentials go, so the next
   * call reads the password item again, in case the password was changed in the password manager.
   */
  const loginRefused = (server: MailServer) => {
    const cached = cachedAccountOf(server);
    if (!cached) return;
    credentialsCache.delete(cached.account.id);
    loginAlert.raise(cached.account);
  };

  /** A mail call went through: the login works, so a later refusal is reported anew. */
  const loginAccepted = (server: MailServer) => {
    const cached = cachedAccountOf(server);
    if (cached) loginAlert.clear(cached.account.id);
  };

  const deleteAccountAsync = async (accountId: string) => {
    if (!haexVault.orm) return;
    const account = accounts.value.find((a) => a.id === accountId);
    if (!account) return;

    // Best-effort: delete the password item, then the local row.
    try {
      await haexVault.client.passwords.deleteAsync(account.passwordItemId);
    } catch (err) {
      console.warn("[haex-mail] failed to delete password item", err);
    }

    // Drop all cached mail data — bodies contain full message content
    // and must not outlive the account in the vault DB. Scoped via
    // subquery: an id list could exceed SQLite's bind-parameter limit.
    await haexVault.orm.delete(schema.messageBodies).where(
      inArray(
        schema.messageBodies.messageId,
        haexVault.orm
          .select({ id: schema.messages.id })
          .from(schema.messages)
          .where(eq(schema.messages.accountId, accountId)),
      ),
    );
    await haexVault.orm
      .delete(schema.messages)
      .where(eq(schema.messages.accountId, accountId));
    await haexVault.orm
      .delete(schema.pendingMoves)
      .where(eq(schema.pendingMoves.accountId, accountId));
    await haexVault.orm
      .delete(schema.mailboxes)
      .where(eq(schema.mailboxes.accountId, accountId));

    await useRulesStore().deleteRulesOfAccountAsync(accountId);
    await haexVault.orm
      .delete(schema.accounts)
      .where(eq(schema.accounts.id, accountId));
    credentialsCache.delete(accountId);
    await loadAccountsAsync();
  };

  const { testImapConnectionAsync, testSmtpRoundtripAsync } =
    useAccountConnectionTest(accounts);

  const hasAccounts = computed(() => accounts.value.length > 0);

  return {
    accounts,
    hasAccounts,
    isLoading,
    loadAccountsAsync,
    createAccountAsync,
    listImportableVaultAccountsAsync,
    importAccountAsync,
    updateAccountAsync,
    loadAccountWithCredentialsAsync,
    getCredentialsCachedAsync,
    loginRefused,
    loginAccepted,
    testImapConnectionAsync,
    testSmtpRoundtripAsync,
    deleteAccountAsync,
  };
});
