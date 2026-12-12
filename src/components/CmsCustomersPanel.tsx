import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AlertCircle, Loader2, RefreshCw, Search, Users } from 'lucide-react';
import { extractSafeErrorMessage } from '../data/githubSync';
import { SELVO_EASE } from './CmsMotionPrimitives';

interface AdminCustomerRow {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  createdAt: string;
}

interface CmsCustomersPanelProps {
  adminToken?: string;
  onOpenGitHubSync: () => void;
}

export function CmsCustomersPanel({
  adminToken,
  onOpenGitHubSync,
}: CmsCustomersPanelProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [customers, setCustomers] = useState<AdminCustomerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const fetchCustomers = useCallback(async () => {
    if (!adminToken) {
      setError('Admin session token is missing. Please re-authenticate.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/customers', {
        headers: { Authorization: `Bearer ${adminToken}` },
        cache: 'no-store',
      });
      const data = (await res.json().catch(() => ({}))) as {
        customers?: AdminCustomerRow[];
        error?: unknown;
      };
      if (!res.ok) {
        setError(extractSafeErrorMessage(data?.error, 'Unable to load customer directory.'));
        return;
      }
      setCustomers(Array.isArray(data.customers) ? data.customers : []);
    } catch {
      setError('Network error while loading customers.');
    } finally {
      setLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    void fetchCustomers();
  }, [fetchCustomers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) => {
      const hay = `${c.fullName} ${c.email} ${c.phone} ${c.city}`.toLowerCase();
      return hay.includes(q);
    });
  }, [customers, query]);

  return (
    <div className="space-y-4" data-testid="cms-customers-panel">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
            Customers
          </h1>
          <p className="text-[12.5px] text-[#616161]">
            Registered portal shoppers synced securely with your storefront database.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchCustomers()}
            disabled={loading}
            className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#303030] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={onOpenGitHubSync}
            className="h-8 px-3 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium cursor-pointer"
          >
            Sync Customer DB
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[12px] border border-red-200 bg-red-50 px-4 py-3 text-[12.5px] text-red-800 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#EAEAEA] flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-[380px]">
            <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              data-testid="cms-customers-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search customers by name, email, phone, or city..."
              className="w-full h-8 pl-8 pr-3 rounded-[8px] border border-[#D4D4D4] bg-[#FAFAFA] focus:bg-white text-[12.5px] text-[#303030] placeholder:text-[#8A8A8A] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
            />
          </div>
          <span className="text-[12px] text-[#616161] tabular-nums">
            {filtered.length} customer{filtered.length === 1 ? '' : 's'}
          </span>
        </div>

        {loading && customers.length === 0 ? (
          <div className="py-14 text-center">
            <Loader2 className="w-5 h-5 animate-spin text-[#616161] mx-auto" />
            <p className="mt-2 text-[13px] text-[#616161]">Loading registered customers...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-14 px-4 text-center">
            <Users className="w-8 h-8 text-[#8A8A8A] mx-auto mb-2" />
            <p className="text-[14px] font-medium text-[#303030]">No customers found</p>
            <p className="mt-1 text-[12.5px] text-[#616161]">
              Registered customer profiles from your portal appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-[#F7F7F7] border-b border-[#E3E3E3] text-[12px] font-medium text-[#616161]">
                  <th className="py-2.5 px-4">Customer name</th>
                  <th className="py-2.5 px-4">Email</th>
                  <th className="py-2.5 px-4">Phone</th>
                  <th className="py-2.5 px-4">Location</th>
                  <th className="py-2.5 px-4 text-right">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEAEA]">
                {filtered.map((cust, idx) => (
                  <motion.tr
                    key={cust.id || `cust-${idx}`}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { duration: 0.2, delay: Math.min(idx, 12) * 0.02, ease: SELVO_EASE }
                    }
                    className="hover:bg-[#F9F9F9] transition-colors"
                  >
                    <td className="py-3 px-4 font-medium text-[#303030]">
                      {cust.fullName || 'Registered Customer'}
                    </td>
                    <td className="py-3 px-4 text-[#4A4A4A]">{cust.email || '—'}</td>
                    <td className="py-3 px-4 text-[#4A4A4A] tabular-nums">
                      {cust.phone || '—'}
                    </td>
                    <td className="py-3 px-4 text-[#4A4A4A]">{cust.city || '—'}</td>
                    <td className="py-3 px-4 text-right text-[#616161] tabular-nums">
                      {cust.createdAt ? cust.createdAt.slice(0, 10) : '—'}
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
