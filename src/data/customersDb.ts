import type { StoredCustomerAccount } from './customerPortalData';
export type { StoredCustomerAccount };

// Live customer accounts database (password hashes only — never plaintext passwords).
// Synced automatically from the server (when GITHUB_TOKEN is set) or via Admin Portal GitHub Sync.
export const CUSTOMERS_DB: StoredCustomerAccount[] = [
  {
    "id": "cust-05b16e3b",
    "fullName": "Md Iftekhar Alam",
    "email": "iftekharalamifti2213@gmail.com",
    "phone": "01742320186",
    "address": "",
    "city": "Dhaka",
    "membershipTier": "Customer",
    "memberSince": "Dec 2026",
    "passwordHash": {
      "salt": "ce7c838d17f2a81cdb3dbbfe4c239490",
      "hash": "5a1d3c306e640df82e106691d7ceae67ad9d6aad8a4f4dffa313bdc4c574b4bc2af2105d145fd95e34d617a55f319b4d48706a6485ff21c0f3a9823aedb02ccb"
    },
    "createdAt": "2026-12-30T11:24:37.673Z",
    "updatedAt": "2026-12-30T11:25:07.075Z"
  },
  {
    "id": "cust-a0c7a67c",
    "fullName": "aman",
    "email": "aman.cl.softvence@gmail.com",
    "phone": "",
    "address": "",
    "city": "",
    "membershipTier": "Customer",
    "memberSince": "Dec 2026",
    "passwordHash": {
      "salt": "2c35d0a0c81a8323511bfafa0e87dc9a",
      "hash": "de6ecabf2b44dcc6a7a543c4e5f3f08f7f055bc060e707a1a687b0cbaa2d33d9ae13025b94c7d9c8c476d54d40590803d15e7caad1f7639d6081c7de43f70fca"
    },
    "createdAt": "2026-12-19T03:35:30.413Z",
    "updatedAt": "2026-12-19T03:35:30.413Z"
  }
];
