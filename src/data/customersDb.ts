import type { StoredCustomerAccount } from './customerPortalData';
export type { StoredCustomerAccount };

// Live customer accounts database (password hashes only — never plaintext passwords).
// Synced automatically from the server (when GITHUB_TOKEN is set) or via Admin Portal GitHub Sync.
export const CUSTOMERS_DB: StoredCustomerAccount[] = [];
