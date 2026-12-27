import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Activity,
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  PlugZap,
  ShieldCheck,
  Truck,
  Unplug,
  Webhook,
} from 'lucide-react';
import {
  type CourierCarrierId,
  type CourierEnvironment,
  type CourierPublicSettings,
  DEFAULT_LOGISTICS_SETTINGS,
  type LogisticsSettingsConfig,
} from '../data/orderStatusCore';
import { SELVO_EASE } from './CmsMotionPrimitives';

export interface CarrierCredentialsStatus {
  carrier: CourierCarrierId;
  active: boolean;
  disconnected: boolean;
  connected: boolean;
  webhookConfigured: boolean;
  source: 'env' | 'runtime' | 'mixed' | 'unconfigured';
  environment: CourierEnvironment;
  baseUrl: string;
  storeId: string;
  pickupPhone: string;
  pickupHubAddress: string;
  webhookUrl: string;
  hasAccessToken: boolean;
  accessTokenPreview: string;
  hasClientId: boolean;
  clientIdPreview: string;
  hasClientSecret: boolean;
  hasUsername: boolean;
  usernamePreview: string;
  hasPassword: boolean;
  hasWebhookSecret: boolean;
  webhookSecretPreview: string;
  lastTestedAt?: string;
  lastTestOk?: boolean;
  lastTestMessage?: string;
}

interface WebhookEventLogItem {
  id: string;
  carrier: CourierCarrierId;
  timestamp: string;
  event: string;
  trackingId?: string;
  orderId?: string;
  outcome: 'matched' | 'unmatched' | 'handshake' | 'rejected';
  note: string;
}

interface PickupStoreOption {
  id: number;
  name: string;
  phone: string;
  address: string;
  areaName?: string;
}

interface CourierIntegrationDefinition {
  id: CourierCarrierId;
  name: string;
  tagline: string;
  monogram: string;
}

// Modular integration registry (ready to add Daraz or additional carriers cleanly)
const COURIER_INTEGRATIONS: readonly CourierIntegrationDefinition[] = [
  {
    id: 'pathao',
    name: 'Pathao Courier',
    tagline: 'Pathao Merchant API & Two-Way Webhook Sync',
    monogram: 'PT',
  },
  {
    id: 'redx',
    name: 'RedX Courier',
    tagline: 'RedX OpenAPI v1.0 Parcel Booking & Tracking',
    monogram: 'RX',
  },
] as const;

function resolveCourierState(status: CarrierCredentialsStatus | undefined): {
  known: boolean;
  isActive: boolean;
  hasWebhook: boolean;
  badgeLabel: string;
} {
  if (!status) {
    return {
      known: false,
      isActive: false,
      hasWebhook: false,
      badgeLabel: 'Checking...',
    };
  }
  const isActive = Boolean(status.active);
  return {
    known: true,
    isActive,
    hasWebhook: isActive && Boolean(status.webhookConfigured),
    badgeLabel: isActive ? 'Active' : 'Not Active',
  };
}

interface CmsCourierIntegrationSectionProps {
  adminToken?: string;
  logisticsSettings?: LogisticsSettingsConfig;
  onSaveCarrierPublicSettings: (
    carrier: CourierCarrierId,
    next: CourierPublicSettings
  ) => void;
  embedded?: boolean;
}

function formatLogTimestamp(raw: string): string {
  const ts = Date.parse(raw);
  if (!Number.isFinite(ts)) return raw || 'Just now';
  return new Date(ts).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function CmsCourierIntegrationSection({
  adminToken,
  logisticsSettings,
  onSaveCarrierPublicSettings,
  embedded = false,
}: CmsCourierIntegrationSectionProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [expandedCarriers, setExpandedCarriers] = useState<Set<CourierCarrierId>>(
    () => new Set()
  );
  const [carrierFilter, setCarrierFilter] = useState<'all' | 'active' | 'inactive' | 'webhooks'>(
    'all'
  );
  const [statuses, setStatuses] = useState<
    Partial<Record<CourierCarrierId, CarrierCredentialsStatus>>
  >({});
  const [webhookLogs, setWebhookLogs] = useState<
    Record<CourierCarrierId, WebhookEventLogItem[]>
  >({
    pathao: [],
    redx: [],
  });
  const [loadingStatus, setLoadingStatus] = useState(true);

  // Pathao form fields (pre-populated with saved Store ID 119205 + webhook)
  const [pathaoEnv, setPathaoEnv] = useState<CourierEnvironment>(
    logisticsSettings?.pathao?.environment ?? DEFAULT_LOGISTICS_SETTINGS.pathao.environment
  );
  const [pathaoStoreId, setPathaoStoreId] = useState(
    logisticsSettings?.pathao?.storeId || DEFAULT_LOGISTICS_SETTINGS.pathao.storeId
  );
  const [pathaoPickupPhone, setPathaoPickupPhone] = useState(
    logisticsSettings?.pathao?.pickupPhone || DEFAULT_LOGISTICS_SETTINGS.pathao.pickupPhone
  );
  const [pathaoPickupAddress, setPathaoPickupAddress] = useState(
    logisticsSettings?.pathao?.pickupHubAddress ||
      DEFAULT_LOGISTICS_SETTINGS.pathao.pickupHubAddress
  );
  const [pathaoClientId, setPathaoClientId] = useState('');
  const [pathaoClientSecret, setPathaoClientSecret] = useState('');
  const [pathaoUsername, setPathaoUsername] = useState('');
  const [pathaoPassword, setPathaoPassword] = useState('');
  const [pathaoWebhookSecret, setPathaoWebhookSecret] = useState('');

  // RedX form fields (strictly empty by default until user enters keys)
  const [redxEnv, setRedxEnv] = useState<CourierEnvironment>(
    logisticsSettings?.redx?.environment ?? DEFAULT_LOGISTICS_SETTINGS.redx.environment
  );
  const [redxAccessToken, setRedxAccessToken] = useState('');
  const [redxStoreId, setRedxStoreId] = useState('');
  const [redxPickupPhone, setRedxPickupPhone] = useState(
    logisticsSettings?.redx?.pickupPhone || DEFAULT_LOGISTICS_SETTINGS.redx.pickupPhone
  );
  const [redxPickupAddress, setRedxPickupAddress] = useState(
    logisticsSettings?.redx?.pickupHubAddress ||
      DEFAULT_LOGISTICS_SETTINGS.redx.pickupHubAddress
  );
  const [redxWebhookSecret, setRedxWebhookSecret] = useState('');
  const [redxDiscoveredStores, setRedxDiscoveredStores] = useState<PickupStoreOption[]>([]);

  const [showSecrets, setShowSecrets] = useState<Record<CourierCarrierId, boolean>>({
    pathao: false,
    redx: false,
  });
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [copiedWebhook, setCopiedWebhook] = useState<CourierCarrierId | null>(null);
  const [feedbackByCarrier, setFeedbackByCarrier] = useState<
    Partial<Record<CourierCarrierId, { tone: 'success' | 'error'; text: string }>>
  >({});

  const loadStatuses = useCallback(async () => {
    if (!adminToken) {
      setLoadingStatus(false);
      return;
    }
    setLoadingStatus(true);
    try {
      const res = await fetch('/api/admin/logistics/status', {
        headers: { Authorization: `Bearer ${adminToken}` },
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = (await res.json().catch(() => ({}))) as {
        pathao?: CarrierCredentialsStatus;
        redx?: CarrierCredentialsStatus;
        pathaoWebhookEvents?: WebhookEventLogItem[];
        redxWebhookEvents?: WebhookEventLogItem[];
      };

      setStatuses({
        pathao: data.pathao,
        redx: data.redx,
      });
      setWebhookLogs({
        pathao: data.pathaoWebhookEvents ?? [],
        redx: data.redxWebhookEvents ?? [],
      });

      if (data.pathao) {
        setPathaoEnv(data.pathao.environment);
        setPathaoStoreId(data.pathao.storeId || DEFAULT_LOGISTICS_SETTINGS.pathao.storeId);
        if (data.pathao.pickupPhone) setPathaoPickupPhone(data.pathao.pickupPhone);
        if (data.pathao.pickupHubAddress) {
          setPathaoPickupAddress(data.pathao.pickupHubAddress);
        }
      }
      if (data.redx) {
        setRedxEnv(data.redx.environment);
        setRedxStoreId(data.redx.active ? data.redx.storeId || '' : '');
        if (data.redx.pickupPhone) setRedxPickupPhone(data.redx.pickupPhone);
        if (data.redx.pickupHubAddress) {
          setRedxPickupAddress(data.redx.pickupHubAddress);
        }
      }
    } finally {
      setLoadingStatus(false);
    }
  }, [adminToken]);

  useEffect(() => {
    void loadStatuses();
  }, [loadStatuses]);

  const pathaoWebhookUrl = useMemo(
    () =>
      statuses.pathao?.webhookUrl ||
      logisticsSettings?.pathao?.webhookUrl ||
      DEFAULT_LOGISTICS_SETTINGS.pathao.webhookUrl,
    [logisticsSettings?.pathao?.webhookUrl, statuses.pathao?.webhookUrl]
  );

  const redxWebhookUrl = useMemo(() => {
    const raw =
      statuses.redx?.webhookUrl ||
      logisticsSettings?.redx?.webhookUrl ||
      DEFAULT_LOGISTICS_SETTINGS.redx.webhookUrl;
    if (raw.startsWith('http')) return raw;
    if (typeof window !== 'undefined') {
      return `${window.location.origin}${raw.startsWith('/') ? raw : `/${raw}`}`;
    }
    return raw;
  }, [logisticsSettings?.redx?.webhookUrl, statuses.redx?.webhookUrl]);

  const handleCopyUrl = async (carrier: CourierCarrierId, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedWebhook(carrier);
      setTimeout(() => setCopiedWebhook(null), 2200);
    } catch {
      // Ignore clipboard failure in restricted iframes
    }
  };

  const handleDisconnectCarrier = async (carrier: CourierCarrierId) => {
    if (!adminToken) return;
    setBusyAction(`${carrier}-disconnect`);
    setFeedbackByCarrier((prev) => ({ ...prev, [carrier]: undefined }));
    try {
      const res = await fetch(`/api/admin/logistics/${carrier}/disconnect`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        carrierStatus?: CarrierCredentialsStatus;
      };
      if (!res.ok) {
        setFeedbackByCarrier((prev) => ({
          ...prev,
          [carrier]: {
            tone: 'error',
            text: data.error || 'Could not disconnect courier integration.',
          },
        }));
        return;
      }
      if (data.carrierStatus) {
        setStatuses((prev) => ({ ...prev, [carrier]: data.carrierStatus }));
      }
      if (carrier === 'redx') {
        setRedxAccessToken('');
        setRedxStoreId('');
        setRedxWebhookSecret('');
        setRedxDiscoveredStores([]);
        onSaveCarrierPublicSettings('redx', {
          environment: redxEnv,
          storeId: '',
          pickupPhone: redxPickupPhone.trim(),
          pickupHubAddress: redxPickupAddress.trim(),
          webhookUrl: redxWebhookUrl,
        });
      }
      setFeedbackByCarrier((prev) => ({
        ...prev,
        [carrier]: {
          tone: 'success',
          text: `${carrier === 'pathao' ? 'Pathao' : 'RedX'} Courier has been disconnected.`,
        },
      }));
    } catch {
      setFeedbackByCarrier((prev) => ({
        ...prev,
        [carrier]: {
          tone: 'error',
          text: 'Network error while disconnecting courier.',
        },
      }));
    } finally {
      setBusyAction(null);
    }
  };

  const handleSavePathao = async () => {
    if (!adminToken) return;
    setBusyAction('pathao-save');
    setFeedbackByCarrier((prev) => ({ ...prev, pathao: undefined }));
    try {
      const payload: Record<string, unknown> = {
        environment: pathaoEnv,
        storeId: pathaoStoreId.trim() || DEFAULT_LOGISTICS_SETTINGS.pathao.storeId,
        pickupPhone: pathaoPickupPhone.trim(),
        pickupHubAddress: pathaoPickupAddress.trim(),
        webhookUrl: pathaoWebhookUrl,
      };
      if (pathaoClientId.trim()) payload.clientId = pathaoClientId.trim();
      if (pathaoClientSecret.trim()) payload.clientSecret = pathaoClientSecret.trim();
      if (pathaoUsername.trim()) payload.username = pathaoUsername.trim();
      if (pathaoPassword.trim()) payload.password = pathaoPassword.trim();
      if (pathaoWebhookSecret.trim()) payload.webhookSecret = pathaoWebhookSecret.trim();

      const res = await fetch('/api/admin/logistics/pathao/credentials', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        carrierStatus?: CarrierCredentialsStatus;
      };
      if (!res.ok) {
        setFeedbackByCarrier((prev) => ({
          ...prev,
          pathao: {
            tone: 'error',
            text: data.error || 'Could not save Pathao credentials.',
          },
        }));
        return;
      }
      if (data.carrierStatus) {
        setStatuses((prev) => ({ ...prev, pathao: data.carrierStatus }));
      }
      setPathaoClientId('');
      setPathaoClientSecret('');
      setPathaoUsername('');
      setPathaoPassword('');
      setPathaoWebhookSecret('');

      onSaveCarrierPublicSettings('pathao', {
        environment: pathaoEnv,
        storeId: pathaoStoreId.trim() || DEFAULT_LOGISTICS_SETTINGS.pathao.storeId,
        pickupPhone: pathaoPickupPhone.trim(),
        pickupHubAddress: pathaoPickupAddress.trim(),
        webhookUrl: pathaoWebhookUrl,
      });

      setFeedbackByCarrier((prev) => ({
        ...prev,
        pathao: {
          tone: 'success',
          text: 'Pathao Courier credentials and webhook configuration saved.',
        },
      }));
    } catch {
      setFeedbackByCarrier((prev) => ({
        ...prev,
        pathao: {
          tone: 'error',
          text: 'Network error while saving Pathao credentials.',
        },
      }));
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveRedx = async () => {
    if (!adminToken) return;
    const redxStatus = statuses.redx;
    const hasExistingToken = Boolean(redxStatus?.hasAccessToken && redxStatus?.active);
    if (!redxAccessToken.trim() && !hasExistingToken) {
      setFeedbackByCarrier((prev) => ({
        ...prev,
        redx: {
          tone: 'error',
          text: 'Enter your RedX API Access Token to connect.',
        },
      }));
      return;
    }
    if (!redxStoreId.trim() || !/^\d+$/.test(redxStoreId.trim())) {
      setFeedbackByCarrier((prev) => ({
        ...prev,
        redx: {
          tone: 'error',
          text: 'Enter a valid numeric RedX Pickup Store ID.',
        },
      }));
      return;
    }

    setBusyAction('redx-save');
    setFeedbackByCarrier((prev) => ({ ...prev, redx: undefined }));
    try {
      const payload: Record<string, unknown> = {
        environment: redxEnv,
        storeId: redxStoreId.trim(),
        pickupPhone: redxPickupPhone.trim(),
        pickupHubAddress: redxPickupAddress.trim(),
        webhookUrl: redxWebhookUrl,
      };
      if (redxAccessToken.trim()) payload.accessToken = redxAccessToken.trim();
      if (redxWebhookSecret.trim()) payload.webhookSecret = redxWebhookSecret.trim();

      const res = await fetch('/api/admin/logistics/redx/credentials', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        carrierStatus?: CarrierCredentialsStatus;
      };
      if (!res.ok) {
        setFeedbackByCarrier((prev) => ({
          ...prev,
          redx: {
            tone: 'error',
            text: data.error || 'Could not save RedX credentials.',
          },
        }));
        return;
      }
      if (data.carrierStatus) {
        setStatuses((prev) => ({ ...prev, redx: data.carrierStatus }));
      }
      setRedxAccessToken('');
      setRedxWebhookSecret('');
      onSaveCarrierPublicSettings('redx', {
        environment: redxEnv,
        storeId: redxStoreId.trim(),
        pickupPhone: redxPickupPhone.trim(),
        pickupHubAddress: redxPickupAddress.trim(),
        webhookUrl: redxWebhookUrl,
      });

      setFeedbackByCarrier((prev) => ({
        ...prev,
        redx: {
          tone: 'success',
          text: 'RedX Courier connected and ready for parcel booking.',
        },
      }));
    } catch {
      setFeedbackByCarrier((prev) => ({
        ...prev,
        redx: {
          tone: 'error',
          text: 'Network error while connecting RedX Courier.',
        },
      }));
    } finally {
      setBusyAction(null);
    }
  };

  const handleTestCarrier = async (carrier: CourierCarrierId) => {
    if (!adminToken) return;
    setBusyAction(`${carrier}-test`);
    setFeedbackByCarrier((prev) => ({ ...prev, [carrier]: undefined }));
    try {
      const res = await fetch(`/api/admin/logistics/${carrier}/test`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
        pickupStores?: PickupStoreOption[];
        carrierStatus?: CarrierCredentialsStatus;
      };
      if (data.carrierStatus) {
        setStatuses((prev) => ({ ...prev, [carrier]: data.carrierStatus }));
      }
      if (carrier === 'redx' && Array.isArray(data.pickupStores)) {
        setRedxDiscoveredStores(data.pickupStores);
        if (!redxStoreId.trim() && data.pickupStores[0]?.id) {
          setRedxStoreId(String(data.pickupStores[0].id));
        }
      }
      setFeedbackByCarrier((prev) => ({
        ...prev,
        [carrier]: {
          tone: res.ok && data.ok ? 'success' : 'error',
          text:
            data.message ||
            data.error ||
            (res.ok ? 'Connection verified.' : 'Connection check failed.'),
        },
      }));
    } catch {
      setFeedbackByCarrier((prev) => ({
        ...prev,
        [carrier]: {
          tone: 'error',
          text: 'Network error while testing courier API connection.',
        },
      }));
    } finally {
      setBusyAction(null);
    }
  };

  const activeCount = COURIER_INTEGRATIONS.filter(
    (def) => resolveCourierState(statuses[def.id]).isActive
  ).length;
  const inactiveCount = COURIER_INTEGRATIONS.filter((def) => {
    const state = resolveCourierState(statuses[def.id]);
    return state.known && !state.isActive;
  }).length;
  const webhookReadyCount = COURIER_INTEGRATIONS.filter(
    (def) => resolveCourierState(statuses[def.id]).hasWebhook
  ).length;

  const filteredIntegrations = COURIER_INTEGRATIONS.filter((def) => {
    const state = resolveCourierState(statuses[def.id]);
    if (carrierFilter === 'active') return state.known && state.isActive;
    if (carrierFilter === 'inactive') return state.known && !state.isActive;
    if (carrierFilter === 'webhooks') return state.known && state.hasWebhook;
    return true;
  });

  const allExpanded =
    filteredIntegrations.length > 0 &&
    filteredIntegrations.every((def) => expandedCarriers.has(def.id));

  const toggleCarrier = (id: CourierCarrierId) => {
    setExpandedCarriers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleExpandAllCarriers = () => {
    if (allExpanded) {
      setExpandedCarriers(new Set());
    } else {
      setExpandedCarriers(new Set(filteredIntegrations.map((d) => d.id)));
    }
  };

  return (
    <div
      data-testid="settings-courier-integration-panel"
      className="space-y-3.5"
    >
      {!embedded && (
        <div className="rounded-[12px] border border-gray-200 bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-[9px] bg-[#E3F5EE] border border-[#B7E1D2] text-[#008060] flex items-center justify-center shrink-0">
              <PlugZap className="w-4 h-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[14.5px] font-semibold text-[#1A1A1A]">
                  Courier Integration
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[#D1F7C4] border border-[#A7E6BE] text-[11px] font-semibold text-[#008060] tabular-nums">
                  {activeCount} active
                </span>
              </div>
              <p className="text-[12px] text-[#616161]">
                Manage API credentials, store IDs, and webhook endpoints grouped by status.
              </p>
            </div>
          </div>
          <span className="text-[11.5px] font-medium text-[#616161] tabular-nums">
            {loadingStatus ? 'Checking carrier status...' : `${COURIER_INTEGRATIONS.length} channels`}
          </span>
        </div>
      )}

      {/* Category Filter Tabs + Expand/Collapse All */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `All (${COURIER_INTEGRATIONS.length})` },
              { id: 'active', label: `Active (${activeCount})` },
              { id: 'inactive', label: `Inactive (${inactiveCount})` },
              { id: 'webhooks', label: `Webhooks (${webhookReadyCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`courier-filter-tab-${tab.id}`}
              onClick={() => setCarrierFilter(tab.id)}
              className={`px-3 py-1 rounded-full text-[11.5px] font-medium border transition-colors cursor-pointer ${
                carrierFilter === tab.id
                  ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                  : 'bg-white text-[#4A4A4A] border-gray-200 hover:bg-[#F5F5F5]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filteredIntegrations.length > 0 && (
          <button
            type="button"
            data-testid="courier-toggle-all-btn"
            onClick={toggleExpandAllCarriers}
            className="text-[12px] font-medium text-[#005BD3] hover:underline cursor-pointer"
          >
            {allExpanded ? 'Collapse all' : 'Expand all'}
          </button>
        )}
      </div>

      {/* Compact 2-Column Integration Grid (expands full-width when opened) */}
      {filteredIntegrations.length === 0 ? (
        <div className="rounded-[12px] border border-dashed border-gray-300 bg-[#FAFAFA] py-8 text-center">
          <p className="text-[13px] font-medium text-[#1A1A1A]">
            No courier integrations match this filter
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredIntegrations.map((def) => {
            const isPathao = def.id === 'pathao';
            const status = statuses[def.id];
            const courierState = resolveCourierState(status);
            const isActive = courierState.isActive;
            const isExpanded = expandedCarriers.has(def.id);
            const feedback = feedbackByCarrier[def.id];
            const logs = webhookLogs[def.id] ?? [];

            return (
              <section
                key={def.id}
                data-testid={`courier-integration-card-${def.id}`}
                className={`rounded-[12px] border border-gray-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden transition-colors hover:border-gray-300 ${
                  isExpanded ? 'md:col-span-2' : ''
                }`}
              >
                {/* Compact Header Row */}
                <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    data-testid={`courier-integration-toggle-${def.id}`}
                    aria-expanded={isExpanded}
                    onClick={() => toggleCarrier(def.id)}
                    className="flex-1 min-w-[200px] flex items-center gap-3 text-left cursor-pointer group"
                  >
                    <span
                      className={`w-9 h-9 rounded-[9px] border flex items-center justify-center text-[11.5px] font-bold shrink-0 ${
                        isActive
                          ? 'bg-[#E3F5EE] border-[#B7E1D2] text-[#008060]'
                          : 'bg-[#F5F5F5] border-gray-200 text-[#4A4A4A]'
                      }`}
                    >
                      {def.monogram}
                    </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14.5px] font-semibold text-[#1A1A1A] group-hover:underline">
                        {def.name}
                      </span>
                      <span
                        data-testid={`courier-integration-pill-${def.id}`}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          !courierState.known
                            ? 'bg-[#F3F4F6] text-[#6B7280] border-[#E5E7EB]'
                            : isActive
                            ? 'bg-[#D1F7C4] text-[#008060] border-[#A7E6BE]'
                            : 'bg-[#F3F4F6] text-[#4B5563] border-[#D1D5DB]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            !courierState.known
                              ? 'bg-[#9CA3AF]'
                              : isActive
                              ? 'bg-[#008060]'
                              : 'bg-[#6B7280]'
                          }`}
                        />
                        {courierState.badgeLabel}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#616161] truncate mt-0.5">
                      {!courierState.known
                        ? 'Checking connection status...'
                        : isPathao
                        ? isActive
                          ? `Connected · Store ID: ${pathaoStoreId || '119205'} · Webhook: ${pathaoWebhookUrl}`
                          : 'Not connected · Save credentials to reconnect Pathao Courier'
                        : isActive && redxStoreId
                        ? `Connected · Pickup Store ID: ${redxStoreId}`
                        : 'Not connected · Add RedX token and Pickup Store ID to activate'}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  {isActive && (
                    <button
                      type="button"
                      data-testid={`courier-integration-disconnect-${def.id}`}
                      disabled={busyAction === `${def.id}-disconnect`}
                      onClick={() => void handleDisconnectCarrier(def.id)}
                      className="h-8 px-3 rounded-[8px] border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {busyAction === `${def.id}-disconnect` ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Unplug className="w-3.5 h-3.5" />
                      )}
                      <span>Disconnect</span>
                    </button>
                  )}

                  <button
                    type="button"
                    aria-label={isExpanded ? `Collapse ${def.name}` : `Expand ${def.name}`}
                    onClick={() => toggleCarrier(def.id)}
                    className="h-8 px-2.5 rounded-[8px] border border-gray-200 bg-white hover:bg-[#FAFAFA] text-[#303030] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>{isExpanded ? 'Close' : 'Configure'}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Expandable Drawer */}
              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    data-testid={`courier-integration-drawer-${def.id}`}
                    initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                    transition={{ duration: 0.22, ease: SELVO_EASE }}
                    className="border-t border-[#EAEAEA] bg-[#FAFAFA]/60 px-5 py-5 space-y-4 overflow-hidden"
                  >
                    {feedback && (
                      <div
                        role="status"
                        data-testid={`courier-integration-feedback-${def.id}`}
                        className={`rounded-[10px] px-3.5 py-2.5 text-[12.5px] font-medium border flex items-center gap-2 ${
                          feedback.tone === 'success'
                            ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                            : 'bg-red-50 border-red-200 text-red-700'
                        }`}
                      >
                        {feedback.tone === 'success' ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                        ) : (
                          <AlertCircle className="w-4 h-4 shrink-0" />
                        )}
                        <span>{feedback.text}</span>
                      </div>
                    )}

                    {isPathao ? (
                      /* PATHAO CREDENTIALS & WEBHOOK DRAWER */
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[12px] text-[#616161]">
                            {isActive
                              ? 'Pathao Courier is active. Saved Merchant API credentials & webhook settings are ready; blank secret fields keep existing saved keys.'
                              : 'Pathao Courier is not connected. Save your Merchant API credentials below to reconnect.'}
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              setShowSecrets((prev) => ({
                                ...prev,
                                pathao: !prev.pathao,
                              }))
                            }
                            className="h-7 px-2.5 rounded-[6px] border border-[#E3E3E3] bg-white text-[11.5px] text-[#303030] inline-flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            {showSecrets.pathao ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                            <span>{showSecrets.pathao ? 'Hide' : 'Show'}</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          <label className="block space-y-1">
                            <span className="text-[12px] font-medium text-[#303030]">
                              Environment
                            </span>
                            <select
                              data-testid="settings-pathao-env-select"
                              value={pathaoEnv}
                              onChange={(e) =>
                                setPathaoEnv(e.target.value as CourierEnvironment)
                              }
                              className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] focus:outline-none focus:border-[#1A1A1A]"
                            >
                              <option value="production">Production (Live Dispatch)</option>
                              <option value="sandbox">Sandbox (Testing)</option>
                            </select>
                          </label>

                          <label className="block space-y-1">
                            <span className="text-[12px] font-medium text-[#303030]">
                              Pathao Store ID
                            </span>
                            <input
                              type="text"
                              data-testid="settings-pathao-store-id"
                              value={pathaoStoreId}
                              onChange={(e) => setPathaoStoreId(e.target.value)}
                              placeholder="119205"
                              className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] focus:outline-none focus:border-[#1A1A1A]"
                            />
                          </label>

                          <label className="block space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[12px] font-medium text-[#303030]">
                                Client ID
                              </span>
                              {status?.hasClientId && (
                                <span className="text-[11px] font-medium text-[#008060]">
                                  Saved ({status.clientIdPreview})
                                </span>
                              )}
                            </div>
                            <input
                              type={showSecrets.pathao ? 'text' : 'password'}
                              data-testid="settings-pathao-client-id"
                              value={pathaoClientId}
                              onChange={(e) => setPathaoClientId(e.target.value)}
                              placeholder={
                                status?.hasClientId
                                  ? 'Saved — leave blank to keep'
                                  : 'Configured in Vercel env or enter Client ID'
                              }
                              className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] focus:outline-none focus:border-[#1A1A1A]"
                            />
                          </label>

                          <label className="block space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[12px] font-medium text-[#303030]">
                                Client Secret
                              </span>
                              {status?.hasClientSecret && (
                                <span className="text-[11px] font-medium text-[#008060]">
                                  Saved
                                </span>
                              )}
                            </div>
                            <input
                              type={showSecrets.pathao ? 'text' : 'password'}
                              data-testid="settings-pathao-client-secret"
                              value={pathaoClientSecret}
                              onChange={(e) => setPathaoClientSecret(e.target.value)}
                              placeholder={
                                status?.hasClientSecret
                                  ? 'Saved — leave blank to keep'
                                  : 'Configured in Vercel env or enter Secret'
                              }
                              className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] focus:outline-none focus:border-[#1A1A1A]"
                            />
                          </label>

                          <label className="block space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[12px] font-medium text-[#303030]">
                                Username / Email
                              </span>
                              {status?.hasUsername && (
                                <span className="text-[11px] font-medium text-[#008060]">
                                  Saved ({status.usernamePreview})
                                </span>
                              )}
                            </div>
                            <input
                              type="text"
                              data-testid="settings-pathao-username"
                              value={pathaoUsername}
                              onChange={(e) => setPathaoUsername(e.target.value)}
                              placeholder={
                                status?.hasUsername
                                  ? 'Saved — leave blank to keep'
                                  : 'Merchant account email'
                              }
                              className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] focus:outline-none focus:border-[#1A1A1A]"
                            />
                          </label>

                          <label className="block space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[12px] font-medium text-[#303030]">
                                Password
                              </span>
                              {status?.hasPassword && (
                                <span className="text-[11px] font-medium text-[#008060]">
                                  Saved
                                </span>
                              )}
                            </div>
                            <input
                              type={showSecrets.pathao ? 'text' : 'password'}
                              data-testid="settings-pathao-password"
                              value={pathaoPassword}
                              onChange={(e) => setPathaoPassword(e.target.value)}
                              placeholder={
                                status?.hasPassword
                                  ? 'Saved — leave blank to keep'
                                  : 'Merchant password'
                              }
                              className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] focus:outline-none focus:border-[#1A1A1A]"
                            />
                          </label>

                          <label className="block space-y-1">
                            <span className="text-[12px] font-medium text-[#303030]">
                              Default Pickup Phone
                            </span>
                            <input
                              type="text"
                              value={pathaoPickupPhone}
                              onChange={(e) => setPathaoPickupPhone(e.target.value)}
                              className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] focus:outline-none focus:border-[#1A1A1A]"
                            />
                          </label>

                          <label className="block space-y-1 sm:col-span-2">
                            <span className="text-[12px] font-medium text-[#303030]">
                              Default Hub Address
                            </span>
                            <input
                              type="text"
                              value={pathaoPickupAddress}
                              onChange={(e) => setPathaoPickupAddress(e.target.value)}
                              className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] focus:outline-none focus:border-[#1A1A1A]"
                            />
                          </label>
                        </div>

                        {/* Pathao Webhook Block */}
                        <div className="rounded-[10px] border border-[#E3E3E3] bg-white p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Webhook className="w-4 h-4 text-[#008060]" />
                              <span className="text-[13px] font-semibold text-[#1A1A1A]">
                                Webhook Configuration
                              </span>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                                courierState.hasWebhook
                                  ? 'bg-[#D1F7C4] text-[#008060] border-[#A7E6BE]'
                                  : 'bg-[#F5F5F5] text-[#4A4A4A] border-[#E3E3E3]'
                              }`}
                            >
                              {courierState.hasWebhook ? 'Webhook Active' : 'Inactive'}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <span className="text-[12px] font-medium text-[#303030]">
                                Webhook URL
                              </span>
                              <div className="flex items-center gap-2">
                                <div className="flex-1 min-w-0 h-9 px-3 rounded-[8px] border border-[#E3E3E3] bg-[#F7F7F7] flex items-center">
                                  <code
                                    data-testid="settings-pathao-webhook-url"
                                    className="text-[11.5px] font-mono text-[#1A1A1A] truncate"
                                  >
                                    {pathaoWebhookUrl}
                                  </code>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => void handleCopyUrl('pathao', pathaoWebhookUrl)}
                                  className="h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[#1A1A1A] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                                >
                                  {copiedWebhook === 'pathao' ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 text-[#008060]" />
                                      <span>Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3.5 h-3.5" />
                                      <span>Copy URL</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>

                            <label className="block space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[12px] font-medium text-[#303030]">
                                  Webhook Signing Secret
                                </span>
                                {status?.hasWebhookSecret && (
                                  <span className="text-[11px] font-medium text-[#008060]">
                                    Saved ({status.webhookSecretPreview || '••••'})
                                  </span>
                                )}
                              </div>
                              <input
                                type={showSecrets.pathao ? 'text' : 'password'}
                                value={pathaoWebhookSecret}
                                onChange={(e) => setPathaoWebhookSecret(e.target.value)}
                                placeholder="Saved — leave blank to keep existing secret"
                                className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] focus:outline-none focus:border-[#1A1A1A]"
                              />
                            </label>
                          </div>

                          {logs.length > 0 && (
                            <div className="pt-2 border-t border-[#F0F0F0] space-y-1.5">
                              <span className="text-[11.5px] font-semibold text-[#1A1A1A] inline-flex items-center gap-1.5">
                                <Activity className="w-3.5 h-3.5 text-[#008060]" />
                                Recent Webhook Events ({logs.length})
                              </span>
                              <div className="max-h-[120px] overflow-y-auto divide-y divide-[#F0F0F0] rounded-[8px] border border-[#EAEAEA]">
                                {logs.slice(0, 5).map((evt) => (
                                  <div
                                    key={evt.id}
                                    className="px-3 py-1.5 text-[11.5px] flex items-center justify-between gap-2"
                                  >
                                    <span className="truncate text-[#303030]">
                                      <strong>{evt.event}</strong>
                                      {evt.orderId ? ` · #${evt.orderId}` : ''} — {evt.note}
                                    </span>
                                    <span className="text-[10.5px] text-[#616161] shrink-0">
                                      {formatLogTimestamp(evt.timestamp)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="text-[11.5px] text-[#616161]">
                            {status?.lastTestedAt
                              ? `Last test: ${formatLogTimestamp(status.lastTestedAt)} · ${status.lastTestMessage || ''}`
                              : `Endpoint: ${status?.baseUrl || 'https://api-hermes.pathao.com'}`}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              data-testid="settings-pathao-test-btn"
                              disabled={busyAction === 'pathao-test'}
                              onClick={() => void handleTestCarrier('pathao')}
                              className="h-9 px-3.5 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[#1A1A1A] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                            >
                              {busyAction === 'pathao-test' ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <ShieldCheck className="w-3.5 h-3.5 text-[#008060]" />
                              )}
                              <span>Test Connection</span>
                            </button>
                            <button
                              type="button"
                              data-testid="settings-pathao-save-btn"
                              disabled={busyAction === 'pathao-save'}
                              onClick={() => void handleSavePathao()}
                              className="h-9 px-4 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                            >
                              {busyAction === 'pathao-save' && (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              )}
                              <span>{isActive ? 'Save Credentials' : 'Save & Reconnect'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      /* REDX CREDENTIALS & CONNECT DRAWER */
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[12px] text-[#616161]">
                            {isActive
                              ? 'RedX Courier is active and ready for parcel booking. Leave the token field blank to keep your saved token.'
                              : 'RedX Courier is not connected. Enter your RedX API Access Token and Pickup Store ID to activate RedX parcel booking.'}
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              setShowSecrets((prev) => ({
                                ...prev,
                                redx: !prev.redx,
                              }))
                            }
                            className="h-7 px-2.5 rounded-[6px] border border-[#E3E3E3] bg-white text-[11.5px] text-[#303030] inline-flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            {showSecrets.redx ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                            <span>{showSecrets.redx ? 'Hide' : 'Show'}</span>
                          </button>
                        </div>

                        {/* 2 Required Primary Inputs */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="block space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[12px] font-medium text-[#303030]">
                                API Access Token
                              </span>
                              {status?.active && status?.hasAccessToken && (
                                <span className="text-[11px] font-medium text-[#008060]">
                                  Saved ({status.accessTokenPreview || '••••'})
                                </span>
                              )}
                            </div>
                            <input
                              type={showSecrets.redx ? 'text' : 'password'}
                              data-testid="settings-redx-access-token"
                              value={redxAccessToken}
                              onChange={(e) => setRedxAccessToken(e.target.value)}
                              placeholder={
                                status?.active && status?.hasAccessToken
                                  ? 'Saved — leave blank to keep existing token'
                                  : 'Paste RedX API Access Token'
                              }
                              className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] focus:outline-none focus:border-[#1A1A1A]"
                            />
                          </label>

                          <label className="block space-y-1">
                            <span className="text-[12px] font-medium text-[#303030]">
                              Pickup Store ID
                            </span>
                            <input
                              type="text"
                              data-testid="settings-redx-store-id"
                              value={redxStoreId}
                              onChange={(e) => setRedxStoreId(e.target.value)}
                              placeholder="Enter RedX Pickup Store ID"
                              className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] focus:outline-none focus:border-[#1A1A1A]"
                            />
                          </label>

                          <label className="block space-y-1">
                            <span className="text-[12px] font-medium text-[#303030]">
                              Environment
                            </span>
                            <select
                              data-testid="settings-redx-env-select"
                              value={redxEnv}
                              onChange={(e) =>
                                setRedxEnv(e.target.value as CourierEnvironment)
                              }
                              className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] focus:outline-none focus:border-[#1A1A1A]"
                            >
                              <option value="production">Production (Live Dispatch)</option>
                              <option value="sandbox">Sandbox (Testing)</option>
                            </select>
                          </label>

                          <label className="block space-y-1">
                            <span className="text-[12px] font-medium text-[#303030]">
                              Default Pickup Phone
                            </span>
                            <input
                              type="text"
                              value={redxPickupPhone}
                              onChange={(e) => setRedxPickupPhone(e.target.value)}
                              className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] focus:outline-none focus:border-[#1A1A1A]"
                            />
                          </label>
                        </div>

                        {redxDiscoveredStores.length > 0 && (
                          <div className="rounded-[8px] border border-[#B7E1D2] bg-[#F2FBF7] p-3 space-y-1.5">
                            <p className="text-[11.5px] font-semibold text-[#008060] flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5" />
                              <span>Discovered RedX Pickup Stores</span>
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {redxDiscoveredStores.map((st) => (
                                <button
                                  key={st.id}
                                  type="button"
                                  onClick={() => setRedxStoreId(String(st.id))}
                                  className={`px-2.5 py-1 rounded-[6px] text-[11.5px] font-medium border cursor-pointer ${
                                    redxStoreId === String(st.id)
                                      ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                                      : 'bg-white text-[#303030] border-[#D4D4D4]'
                                  }`}
                                >
                                  #{st.id} · {st.name}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* RedX Webhook */}
                        <div className="rounded-[10px] border border-[#E3E3E3] bg-white p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <span className="text-[12px] font-medium text-[#303030]">
                              Webhook URL
                            </span>
                            <div className="flex items-center gap-2">
                              <div className="flex-1 min-w-0 h-9 px-3 rounded-[8px] border border-[#E3E3E3] bg-[#F7F7F7] flex items-center">
                                <code
                                  data-testid="settings-redx-webhook-url"
                                  className="text-[11.5px] font-mono text-[#1A1A1A] truncate"
                                >
                                  {redxWebhookUrl}
                                </code>
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleCopyUrl('redx', redxWebhookUrl)}
                                className="h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[#1A1A1A] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                              >
                                {copiedWebhook === 'redx' ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-[#008060]" />
                                    <span>Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>Copy URL</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>

                          <label className="block space-y-1">
                            <span className="text-[12px] font-medium text-[#303030]">
                              Webhook Signing Secret (optional)
                            </span>
                            <input
                              type={showSecrets.redx ? 'text' : 'password'}
                              value={redxWebhookSecret}
                              onChange={(e) => setRedxWebhookSecret(e.target.value)}
                              placeholder="Optional RedX webhook verification secret"
                              className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] focus:outline-none focus:border-[#1A1A1A]"
                            />
                          </label>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="text-[11.5px] text-[#616161] inline-flex items-center gap-1.5">
                            <Truck className="w-3.5 h-3.5" />
                            <span>
                              Endpoint: {status?.baseUrl || 'https://openapi.redx.com.bd/v1.0.0-beta'}
                            </span>
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              data-testid="settings-redx-test-btn"
                              disabled={busyAction === 'redx-test'}
                              onClick={() => void handleTestCarrier('redx')}
                              className="h-9 px-3.5 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[#1A1A1A] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                            >
                              {busyAction === 'redx-test' ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <ShieldCheck className="w-3.5 h-3.5 text-[#008060]" />
                              )}
                              <span>Test Connection</span>
                            </button>
                            <button
                              type="button"
                              data-testid="settings-redx-save-btn"
                              disabled={busyAction === 'redx-save'}
                              onClick={() => void handleSaveRedx()}
                              className="h-9 px-4 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                            >
                              {busyAction === 'redx-save' && (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              )}
                              <span>Save &amp; Connect</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          );
        })}
        </div>
      )}
    </div>
  );
}
