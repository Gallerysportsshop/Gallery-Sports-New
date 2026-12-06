export interface CustomerPasswordRecord {
  salt: string;
  hash: string;
}

export interface StoredCustomerAccount {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  membershipTier: string;
  memberSince: string;
  passwordHash: CustomerPasswordRecord;
  createdAt: string;
  updatedAt: string;
}

// Live customer accounts database (password hashes only — never plaintext passwords).
// Synced automatically from the server (when GITHUB_TOKEN is set) or via Admin Portal GitHub Sync.
export const CUSTOMERS_DB: StoredCustomerAccount[] = [];
