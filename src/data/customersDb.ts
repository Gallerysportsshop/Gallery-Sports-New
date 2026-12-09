import type { StoredCustomerAccount } from './customerPortalData';
export type { StoredCustomerAccount };

// Live customer accounts database (password hashes only — never plaintext passwords).
// Synced automatically from the server (when GITHUB_TOKEN is set) or via Admin Portal GitHub Sync.
export const CUSTOMERS_DB: StoredCustomerAccount[] = [
  {
    "id": "cust-c1fba812",
    "fullName": "Whaheduzzaman Shoikot",
    "email": "shoikotzaman@gmail.com",
    "phone": "",
    "address": "",
    "city": "",
    "membershipTier": "Customer",
    "memberSince": "Dec 2026",
    "passwordHash": {
      "salt": "8b6f5bc45f7b0cc373d5ca61bc3ba992",
      "hash": "6192e9bf099756f54cdd1dd9fe8657f236e5070498ec841a5b9ce0c3fcf2ef76c9123877f07b38c15b51650b7c9ad188e699db22529c2e54c47ee746ecb0c2c8"
    },
    "createdAt": "2026-12-09T04:18:33.308Z",
    "updatedAt": "2026-12-09T04:18:33.308Z"
  }
];
