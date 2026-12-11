import type { CustomerOrderRecord } from './orderStatusCore.ts';
import { DEMO_SEED_ORDERS } from './orderStatusCore.ts';

// Live customer orders database synced automatically from the server (when GITHUB_TOKEN & GITHUB_REPO are set).
export const ORDERS_DB: CustomerOrderRecord[] = [...DEMO_SEED_ORDERS];
