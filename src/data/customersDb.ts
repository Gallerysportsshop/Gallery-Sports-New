import type { StoredCustomerAccount } from './customerPortalData';
export type { StoredCustomerAccount };

// Live customer accounts database (password hashes only — never plaintext passwords).
// Synced automatically from the server (when GITHUB_TOKEN is set) or via Admin Portal GitHub Sync.
export const CUSTOMERS_DB: StoredCustomerAccount[] = [
  {
    "id": "cust-f6dfbb76",
    "fullName": "Md Farhan Mahtab Sohan",
    "email": "sohan.farhan1324@gmail.com",
    "phone": "",
    "address": "",
    "city": "",
    "membershipTier": "Customer",
    "memberSince": "Dec 2026",
    "passwordHash": {
      "salt": "3182bcd2136e9c8fae1aae0c6401bf03",
      "hash": "f594764dafaa99c3ed7238dad7fcf4e7279d08f83fd45b0eb58a8653437f3b53332124159e8c99772f0912248e93c52360416839ece576e418a1f7015539daed"
    },
    "createdAt": "2026-12-13T10:15:01.780Z",
    "updatedAt": "2026-12-13T10:15:01.780Z"
  },
  {
    "id": "cust-2876fb3b",
    "fullName": "Md Iftekhar Alam",
    "email": "iftekharalamifti2213@gmail.com",
    "phone": "",
    "address": "",
    "city": "",
    "membershipTier": "Customer",
    "memberSince": "Dec 2026",
    "passwordHash": {
      "salt": "9527b4cd14d5f544f2b72129ae3229b0",
      "hash": "dbb4ded321314d85a926a4e6c675121c019d4168056db20c7dd6f37518467b894b578c4a5ce80be8e81b389ff83e25ebaaea44f5f567b8b0481d5659b01fc205"
    },
    "createdAt": "2026-12-10T16:02:49.550Z",
    "updatedAt": "2026-12-10T16:02:49.550Z"
  },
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
