import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Shield,
  AlertTriangle,
  Megaphone,
  Bell,
  Wifi,
  Gift,
  X,
  Trash2,
  Sparkles,
  CreditCard,
  Mail,
  Tv,
  GitBranch,
  ExternalLink,
  Download,
  CheckCircle2,
  RefreshCw,
  LogOut,
} from 'lucide-react';
import { API_BASE, apiFetch, getAuthToken } from '../lib/api';
import type {
  AdminSettings,
  AnnouncementItem,
  ChannelItem,
  GroupItem,
  PageItem,
  PostItem,
  Profile,
  ReportItem,
  SiteConfig,
  VideoAd,
  WithdrawalRequest,
} from '../types/hash3';

interface AdminOverview {
  users: Profile[];
  posts: PostItem[];
  ads: VideoAd[];
  pages: PageItem[];
  groups: GroupItem[];
  channels: ChannelItem[];
  reports: ReportItem[];
  withdrawals: WithdrawalRequest[];
  announcements: AnnouncementItem[];
  site_config: SiteConfig;
  bandwidth: {
    total_shared_mb: number;
    total_shared_gb: number;
    total_users: number;
    proxy_threshold: number;
    threshold_reached: boolean;
  };
  settings: AdminSettings;
}

type AdminSection =
  | 'monetization'
  | 'bandwidth'
  | 'users'
  | 'ads'
  | 'pages'
  | 'groups'
  | 'channels'
  | 'reports'
  | 'withdrawals'
  | 'broadcast'
  | 'web_editor';

interface AdminPanelViewProps {
  onSiteConfigUpdated?: (cfg: SiteConfig) => void;
  onNotify: (msg: string) => void;
}

export function AdminPanelView({ onSiteConfigUpdated, onNotify }: AdminPanelViewProps) {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [section, setSection] = useState<AdminSection>('monetization');
  const [error, setError] = useState('');
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifRecipient, setNotifRecipient] = useState('all');

  // Proxy provider (Oxylabs / Bright Data)
  const [apkUrl, setApkUrl] = useState('');
  const [proxyProvider, setProxyProvider] = useState<'oxylabs' | 'bright_data'>('oxylabs');
  const [proxyEndpoint, setProxyEndpoint] = useState('pr.oxylabs.io:7777');
  const [proxyUsername, setProxyUsername] = useState('');
  const [proxyPassword, setProxyPassword] = useState('');
  const [proxyError, setProxyError] = useState('');

  // Monetization & Global Payment Controls (all disabled by default)
  const [monetizationEnabled, setMonetizationEnabled] = useState(false);
  const [engagementEnabled, setEngagementEnabled] = useState(false);
  const [paypalEnabled, setPaypalEnabled] = useState(false);
  const [paypalMode, setPaypalMode] = useState<'sandbox' | 'live'>('sandbox');
  const [paypalClientId, setPaypalClientId] = useState('');
  const [paypalSecret, setPaypalSecret] = useState('');
  const [paystackEnabled, setPaystackEnabled] = useState(false);
  const [paystackPublic, setPaystackPublic] = useState('');
  const [paystackSecret, setPaystackSecret] = useState('');
  const [flutterwaveEnabled, setFlutterwaveEnabled] = useState(false);
  const [flwPublic, setFlwPublic] = useState('');
  const [flwSecret, setFlwSecret] = useState('');
  const [cryptoEnabled, setCryptoEnabled] = useState(false);
  const [cryptoNetwork, setCryptoNetwork] = useState<'solana' | 'usdt_trc20' | 'ethereum'>('solana');
  const [cryptoWalletAddress, setCryptoWalletAddress] = useState('');
  const [toggleBusy, setToggleBusy] = useState(false);
  const [brevoTesting, setBrevoTesting] = useState(false);
  const [brevoStatusMsg, setBrevoStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Reward User modal
  const [rewardTarget, setRewardTarget] = useState<Profile | null>(null);
  const [rewardUsd, setRewardUsd] = useState('');
  const [rewardFollowers, setRewardFollowers] = useState('');
  const [rewardReason, setRewardReason] = useState('Creator milestone reward');
  const [rewardError, setRewardError] = useState('');
  const [rewardBusy, setRewardBusy] = useState(false);

  // Ads Manager
  const [adPostId, setAdPostId] = useState('');
  const [adTitle, setAdTitle] = useState('');
  const [adSponsor, setAdSponsor] = useState('');
  const [adClickUrl, setAdClickUrl] = useState('');
  const [adCpm, setAdCpm] = useState('2.00');

  // In-App AI Web Editor (Web Only)
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [cfgDraft, setCfgDraft] = useState<SiteConfig | null>(null);

  // GitLab OAuth & CI/CD APK Builder
  const [gitlabStatus, setGitlabStatus] = useState<{
    configured: boolean;
    connected: boolean;
    callback_url: string;
    user: { id: number; username: string; name: string; avatar_url: string; web_url: string } | null;
    projects: Array<{
      id: number;
      name: string;
      path: string;
      path_with_namespace: string;
      default_branch: string;
      web_url: string;
      empty_repo: boolean;
    }>;
  } | null>(null);
  const [gitlabConnecting, setGitlabConnecting] = useState(false);
  const [pendingAuthUrl, setPendingAuthUrl] = useState('');
  const [gitlabError, setGitlabError] = useState('');
  const [gitlabSelectedProjectId, setGitlabSelectedProjectId] = useState<string>('new');
  const [gitlabRepoName, setGitlabRepoName] = useState('hash3-media-apk');
  const [gitlabBuilding, setGitlabBuilding] = useState(false);
  const [gitlabDownloadBusy, setGitlabDownloadBusy] = useState(false);
  const [gitlabBuildResult, setGitlabBuildResult] = useState<{
    projectId: number;
    projectName: string;
    projectUrl: string;
    pipelineId: number | null;
    pipelineStatus: string;
    pipelineUrl: string;
    jobId: number | null;
    jobStatus: string | null;
    hasArtifacts: boolean;
  } | null>(null);
  const [deviceFlow, setDeviceFlow] = useState<{
    flowId: string;
    user_code: string;
    verification_uri: string;
    verification_uri_complete: string;
    interval: number;
  } | null>(null);
  const [deviceStarting, setDeviceStarting] = useState(false);
  const oauthPopupRef = useRef<Window | null>(null);
  const oauthPopupPollRef = useRef<number | null>(null);
  const devicePollTimerRef = useRef<number | null>(null);
  const pipelinePollRef = useRef<number | null>(null);

  async function loadOverview() {
    try {
      const res = await apiFetch<AdminOverview>('/api/admin/overview');
      setData(res);
      setCfgDraft(res.site_config);
      setApkUrl(res.settings.apk_download_url || '');
      const prov = res.settings.proxy_provider === 'bright_data' ? 'bright_data' : 'oxylabs';
      setProxyProvider(prov);
      setProxyEndpoint(
        res.settings.proxy_endpoint ||
          (prov === 'bright_data' ? 'brd.superproxy.io:22225' : 'pr.oxylabs.io:7777')
      );
      setMonetizationEnabled(Boolean(res.settings.monetization_enabled));
      setEngagementEnabled(Boolean(res.settings.engagement_verification_enabled));
      setPaypalEnabled(Boolean(res.settings.paypal_enabled));
      setPaypalMode(res.settings.paypal_mode === 'live' ? 'live' : 'sandbox');
      setPaystackEnabled(Boolean(res.settings.paystack_enabled));
      setFlutterwaveEnabled(Boolean(res.settings.flutterwave_enabled));
      setCryptoEnabled(Boolean(res.settings.crypto_enabled));
      setCryptoWalletAddress(res.settings.crypto_wallet_address || '');
      if (
        res.settings.crypto_network === 'solana' ||
        res.settings.crypto_network === 'usdt_trc20' ||
        res.settings.crypto_network === 'ethereum'
      ) {
        setCryptoNetwork(res.settings.crypto_network);
      }
      if (!adPostId && res.posts[0]) setAdPostId(res.posts[0].id);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin access denied.');
    }
  }

  async function loadGitLabStatus(): Promise<boolean> {
    try {
      const status = await apiFetch<NonNullable<typeof gitlabStatus>>('/api/gitlab/auth/status');
      setGitlabStatus(status);
      if (status.connected) {
        setGitlabConnecting(false);
        setPendingAuthUrl('');
        setDeviceFlow(null);
        if (oauthPopupPollRef.current) {
          window.clearInterval(oauthPopupPollRef.current);
          oauthPopupPollRef.current = null;
        }
        if (devicePollTimerRef.current) {
          window.clearTimeout(devicePollTimerRef.current);
          devicePollTimerRef.current = null;
        }
        if (status.projects.length > 0) {
          const existing = status.projects.find(
            (p) => p.path === 'hash3-media-apk' || p.name.toLowerCase() === 'hash3-media-apk'
          );
          if (existing) {
            setGitlabSelectedProjectId(String(existing.id));
          }
        }
      }
      return status.connected;
    } catch {
      return false;
    }
  }

  useEffect(() => {
    loadOverview();
    loadGitLabStatus();

    const handleOAuthOutcome = (msg: { type?: string; error?: string } | null) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'OAUTH_AUTH_SUCCESS') {
        if (oauthPopupPollRef.current) {
          window.clearInterval(oauthPopupPollRef.current);
          oauthPopupPollRef.current = null;
        }
        try {
          oauthPopupRef.current?.close();
        } catch {
          // Ignore close error
        }
        oauthPopupRef.current = null;
        setGitlabConnecting(false);
        setPendingAuthUrl('');
        setGitlabError('');
        loadGitLabStatus();
        onNotify('GitLab account connected.');
      } else if (msg.type === 'OAUTH_AUTH_ERROR') {
        if (oauthPopupPollRef.current) {
          window.clearInterval(oauthPopupPollRef.current);
          oauthPopupPollRef.current = null;
        }
        try {
          oauthPopupRef.current?.close();
        } catch {
          // Ignore close error
        }
        oauthPopupRef.current = null;
        setGitlabConnecting(false);
        setPendingAuthUrl('');
        setGitlabError(msg.error || 'GitLab OAuth authorization failed.');
      }
    };

    const onOAuthMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (oauthPopupRef.current && event.source && event.source !== oauthPopupRef.current) return;
      handleOAuthOutcome(event.data as { type?: string; error?: string } | null);
    };

    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel('hash3_gitlab_oauth');
        channel.onmessage = (ev: MessageEvent) => {
          handleOAuthOutcome(ev.data as { type?: string; error?: string } | null);
        };
      }
    } catch {
      channel = null;
    }

    const onReturnToTab = () => {
      if (document.visibilityState === 'visible') {
        loadGitLabStatus();
      }
    };

    window.addEventListener('message', onOAuthMessage);
    window.addEventListener('focus', onReturnToTab);
    document.addEventListener('visibilitychange', onReturnToTab);
    return () => {
      window.removeEventListener('message', onOAuthMessage);
      window.removeEventListener('focus', onReturnToTab);
      document.removeEventListener('visibilitychange', onReturnToTab);
      if (channel) {
        try {
          channel.close();
        } catch {
          // Ignore
        }
      }
      if (oauthPopupPollRef.current) window.clearInterval(oauthPopupPollRef.current);
      if (devicePollTimerRef.current) window.clearTimeout(devicePollTimerRef.current);
      if (pipelinePollRef.current) window.clearInterval(pipelinePollRef.current);
    };
  }, []);

  if (error) {
    return (
      <div className="bg-white rounded-xl border border-[#E4E6EB] p-8 text-center">
        <Shield className="w-8 h-8 text-[#E41E3F] mx-auto mb-2" />
        <h3 className="text-base font-bold text-[#050505]">Admin Panel Locked</h3>
        <p className="text-sm text-[#65676B] mt-1">{error}</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-white rounded-xl border border-[#E4E6EB] p-8 text-center text-sm text-[#65676B]">
        Loading admin dashboard...
      </div>
    );
  }

  const verifiedCount = data.users.filter((u) => u.is_verified).length;
  const openReports = data.reports.filter((r) => r.status === 'open').length;
  const pendingWithdrawals = data.withdrawals.filter((w) => w.status === 'pending').length;

  async function toggleUserBlock(u: Profile) {
    await apiFetch(`/api/admin/users/${u.id}/block`, {
      method: 'POST',
      body: JSON.stringify({ blocked: !u.is_blocked }),
    });
    onNotify(u.is_blocked ? 'User unblocked.' : 'User blocked.');
    loadOverview();
  }

  async function clearVpnRestriction(u: Profile) {
    await apiFetch(`/api/admin/users/${u.id}/clear-vpn`, { method: 'POST' });
    onNotify(`VPN restriction cleared for ${u.full_name}.`);
    loadOverview();
  }

  async function setVerification(u: Profile, approved: boolean) {
    await apiFetch(`/api/admin/users/${u.id}/verify`, {
      method: 'POST',
      body: JSON.stringify({ approved }),
    });
    onNotify(approved ? 'Verification approved.' : 'Verification rejected.');
    loadOverview();
  }

  async function submitReward(e: FormEvent) {
    e.preventDefault();
    if (!rewardTarget) return;
    setRewardError('');
    setRewardBusy(true);
    try {
      await apiFetch(`/api/admin/users/${rewardTarget.id}/reward`, {
        method: 'POST',
        body: JSON.stringify({
          amount_usd: Number(rewardUsd || 0),
          followers_bonus: Number(rewardFollowers || 0),
          reason: rewardReason.trim() || 'Admin creator reward',
        }),
      });
      onNotify(`Reward sent to ${rewardTarget.full_name}.`);
      setRewardTarget(null);
      setRewardUsd('');
      setRewardFollowers('');
      setRewardReason('Creator milestone reward');
      await loadOverview();
    } catch (err) {
      setRewardError(err instanceof Error ? err.message : 'Could not send reward.');
    } finally {
      setRewardBusy(false);
    }
  }

  async function createAd(e: FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/ads', {
        method: 'POST',
        body: JSON.stringify({
          post_id: adPostId,
          title: adTitle,
          sponsor_name: adSponsor,
          click_url: adClickUrl,
          cpm_usd: Number(adCpm || 2),
        }),
      });
      setAdTitle('');
      setAdSponsor('');
      setAdClickUrl('');
      onNotify('Sponsored video ad assigned.');
      loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not create ad.');
    }
  }

  async function removeAd(id: string) {
    await apiFetch(`/api/admin/ads/${id}`, { method: 'DELETE' });
    onNotify('Ad removed.');
    loadOverview();
  }

  async function togglePageBlock(p: PageItem) {
    await apiFetch(`/api/admin/pages/${p.id}/block`, {
      method: 'POST',
      body: JSON.stringify({ blocked: !p.is_blocked }),
    });
    loadOverview();
  }

  async function toggleGroupBlock(g: GroupItem) {
    await apiFetch(`/api/admin/groups/${g.id}/block`, {
      method: 'POST',
      body: JSON.stringify({ blocked: !g.is_blocked }),
    });
    loadOverview();
  }

  async function toggleChannelBlock(c: ChannelItem) {
    await apiFetch(`/api/admin/channels/${c.id}/block`, {
      method: 'POST',
      body: JSON.stringify({ blocked: !c.is_blocked }),
    });
    loadOverview();
  }

  async function processWithdrawal(w: WithdrawalRequest, status: 'approved' | 'rejected') {
    await apiFetch(`/api/admin/withdrawals/${w.id}/process`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
    onNotify(`Withdrawal ${status}.`);
    loadOverview();
  }

  async function postAnnouncement(e: FormEvent) {
    e.preventDefault();
    await apiFetch('/api/admin/announcements', {
      method: 'POST',
      body: JSON.stringify({ title: annTitle, body: annBody }),
    });
    setAnnTitle('');
    setAnnBody('');
    onNotify('Announcement published to everyone.');
    loadOverview();
  }

  async function sendNotification(e: FormEvent) {
    e.preventDefault();
    await apiFetch('/api/admin/notifications', {
      method: 'POST',
      body: JSON.stringify({
        is_broadcast: notifRecipient === 'all',
        recipient_id: notifRecipient === 'all' ? undefined : notifRecipient,
        title: notifTitle,
        body: notifBody,
      }),
    });
    setNotifTitle('');
    setNotifBody('');
    onNotify('Notification sent.');
  }

  async function connectProxyProvider(e: FormEvent) {
    e.preventDefault();
    setProxyError('');
    try {
      await apiFetch('/api/admin/proxy/connect', {
        method: 'POST',
        body: JSON.stringify({
          provider: proxyProvider,
          endpoint: proxyEndpoint,
          username: proxyUsername || undefined,
          password: proxyPassword || undefined,
          enabled: true,
        }),
      });
      setProxyUsername('');
      setProxyPassword('');
      onNotify(`${proxyProvider === 'bright_data' ? 'Bright Data' : 'Oxylabs'} connected & sharing enabled.`);
      await loadOverview();
    } catch (err) {
      setProxyError(err instanceof Error ? err.message : 'Could not connect proxy provider.');
    }
  }

  async function toggleProxySharing() {
    if (!data) return;
    setProxyError('');
    try {
      await apiFetch('/api/admin/proxy/connect', {
        method: 'POST',
        body: JSON.stringify({
          provider: proxyProvider,
          endpoint: proxyEndpoint,
          enabled: !data.settings.proxy_enabled,
        }),
      });
      onNotify(!data.settings.proxy_enabled ? 'WiFi bandwidth sharing started.' : 'WiFi bandwidth sharing paused.');
      await loadOverview();
    } catch (err) {
      setProxyError(err instanceof Error ? err.message : 'Could not update sharing status.');
    }
  }

  async function updateMonetizationToggles(patch: {
    monetization_enabled?: boolean;
    engagement_verification_enabled?: boolean;
  }) {
    setToggleBusy(true);
    try {
      const res = await apiFetch<{
        monetization_enabled: boolean;
        engagement_verification_enabled: boolean;
      }>('/api/admin/monetization/toggle', {
        method: 'POST',
        body: JSON.stringify(patch),
      });
      setMonetizationEnabled(res.monetization_enabled);
      setEngagementEnabled(res.engagement_verification_enabled);
      onNotify('Monetization & verification settings updated live.');
      await loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update toggle.');
    } finally {
      setToggleBusy(false);
    }
  }

  async function savePaymentKeys(e: FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/payments/config', {
        method: 'POST',
        body: JSON.stringify({
          paypal_enabled: paypalEnabled,
          paypal_mode: paypalMode,
          paypal_client_id: paypalClientId || undefined,
          paypal_secret: paypalSecret || undefined,
          paystack_enabled: paystackEnabled,
          paystack_public_key: paystackPublic || undefined,
          paystack_secret_key: paystackSecret || undefined,
          flutterwave_enabled: flutterwaveEnabled,
          flutterwave_public_key: flwPublic || undefined,
          flutterwave_secret_key: flwSecret || undefined,
          crypto_enabled: cryptoEnabled,
          crypto_network: cryptoNetwork,
          crypto_wallet_address: cryptoWalletAddress,
        }),
      });
      setPaypalClientId('');
      setPaypalSecret('');
      setPaystackPublic('');
      setPaystackSecret('');
      setFlwPublic('');
      setFlwSecret('');
      onNotify('Global payment settings saved securely on the server.');
      await loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save payment settings.');
    }
  }

  async function testBrevoConnection() {
    setBrevoTesting(true);
    setBrevoStatusMsg(null);
    try {
      const res = await apiFetch<{
        ok: boolean;
        account_email?: string;
        sender_email?: string;
        sender_verified?: boolean;
        active_senders?: string[];
        error?: string;
      }>('/api/admin/brevo/test', { method: 'POST' });
      if (res.sender_verified) {
        setBrevoStatusMsg({
          ok: true,
          text: `Brevo connected! Verified sender: ${res.sender_email}.`,
        });
      } else {
        const list = res.active_senders?.length ? res.active_senders.join(', ') : 'none yet';
        setBrevoStatusMsg({
          ok: false,
          text: `API key works, but ${res.sender_email} is not a verified sender in Brevo. Active senders: ${list}.`,
        });
      }
    } catch (err) {
      setBrevoStatusMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Brevo test failed.',
      });
    } finally {
      setBrevoTesting(false);
    }
  }

  async function saveApkUrl(e: FormEvent) {
    e.preventDefault();
    await apiFetch('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify({ apk_download_url: apkUrl }),
    });
    onNotify('APK download URL updated for Landing Page and Profile.');
    loadOverview();
  }

  async function connectGitLab() {
    setGitlabError('');
    setPendingAuthUrl('');
    setGitlabConnecting(true);
    const authWindow = window.open('about:blank', 'oauth_popup', 'width=600,height=700');
    oauthPopupRef.current = authWindow;

    try {
      const res = await apiFetch<{ url: string }>('/api/gitlab/auth/url');
      if (!res.url) throw new Error('Could not build GitLab OAuth URL.');
      setPendingAuthUrl(res.url);

      if (authWindow) {
        authWindow.location.href = res.url;
      } else {
        setGitlabError(
          'Your browser blocked the automatic popup. Tap "Open GitLab Authorization" below to connect.'
        );
      }

      if (oauthPopupPollRef.current) window.clearInterval(oauthPopupPollRef.current);
      let ticks = 0;
      oauthPopupPollRef.current = window.setInterval(() => {
        ticks += 1;
        if (authWindow && authWindow.closed) {
          if (oauthPopupPollRef.current) {
            window.clearInterval(oauthPopupPollRef.current);
            oauthPopupPollRef.current = null;
          }
          oauthPopupRef.current = null;
          setGitlabConnecting(false);
          loadGitLabStatus();
          return;
        }
        if (ticks % 4 === 0) {
          loadGitLabStatus();
        }
      }, 500);
    } catch (err) {
      if (authWindow) {
        try {
          authWindow.close();
        } catch {
          // Ignore
        }
      }
      oauthPopupRef.current = null;
      setGitlabConnecting(false);
      setPendingAuthUrl('');
      setGitlabError(err instanceof Error ? err.message : 'Failed to start GitLab OAuth.');
    }
  }

  function cancelGitLabConnect() {
    if (oauthPopupPollRef.current) {
      window.clearInterval(oauthPopupPollRef.current);
      oauthPopupPollRef.current = null;
    }
    try {
      oauthPopupRef.current?.close();
    } catch {
      // Ignore
    }
    oauthPopupRef.current = null;
    setGitlabConnecting(false);
    setPendingAuthUrl('');
    loadGitLabStatus();
  }

  function cancelDeviceFlow() {
    if (devicePollTimerRef.current) {
      window.clearTimeout(devicePollTimerRef.current);
      devicePollTimerRef.current = null;
    }
    setDeviceFlow(null);
    setDeviceStarting(false);
  }

  async function startDeviceFlow() {
    setGitlabError('');
    setPendingAuthUrl('');
    setGitlabConnecting(false);
    if (oauthPopupPollRef.current) {
      window.clearInterval(oauthPopupPollRef.current);
      oauthPopupPollRef.current = null;
    }
    if (devicePollTimerRef.current) {
      window.clearTimeout(devicePollTimerRef.current);
      devicePollTimerRef.current = null;
    }
    setDeviceStarting(true);

    try {
      const res = await apiFetch<{
        flowId: string;
        user_code: string;
        verification_uri: string;
        verification_uri_complete: string;
        expires_in: number;
        interval: number;
      }>('/api/gitlab/device/start', { method: 'POST' });

      setDeviceFlow({
        flowId: res.flowId,
        user_code: res.user_code,
        verification_uri: res.verification_uri,
        verification_uri_complete: res.verification_uri_complete,
        interval: res.interval || 5,
      });

      try {
        window.open(res.verification_uri_complete, '_blank', 'noopener,noreferrer');
      } catch {
        // User can tap the button in the card directly
      }

      let currentDelayMs = Math.max(5, Number(res.interval || 5)) * 1000;
      const pollOnce = async () => {
        try {
          const pollRes = await apiFetch<{
            status: 'pending' | 'connected' | 'error';
            slow_down?: boolean;
            error?: string;
          }>('/api/gitlab/device/poll', {
            method: 'POST',
            body: JSON.stringify({ flowId: res.flowId }),
          });

          if (pollRes.status === 'connected') {
            devicePollTimerRef.current = null;
            setDeviceFlow(null);
            await loadGitLabStatus();
            onNotify('GitLab account connected!');
            return;
          }
          if (pollRes.status === 'error') {
            devicePollTimerRef.current = null;
            setDeviceFlow(null);
            setGitlabError(pollRes.error || 'GitLab Device Sign-In failed.');
            return;
          }
          if (pollRes.slow_down) {
            currentDelayMs += 5000;
          }
          devicePollTimerRef.current = window.setTimeout(pollOnce, currentDelayMs);
        } catch (err) {
          devicePollTimerRef.current = null;
          setDeviceFlow(null);
          setGitlabError(err instanceof Error ? err.message : 'GitLab Device Sign-In failed.');
        }
      };

      devicePollTimerRef.current = window.setTimeout(pollOnce, currentDelayMs);
    } catch (err) {
      setDeviceFlow(null);
      setGitlabError(err instanceof Error ? err.message : 'Could not start GitLab Device Sign-In.');
    } finally {
      setDeviceStarting(false);
    }
  }

  async function disconnectGitLab() {
    setGitlabError('');
    try {
      await apiFetch('/api/gitlab/auth/logout', { method: 'POST' });
      if (pipelinePollRef.current) {
        window.clearInterval(pipelinePollRef.current);
        pipelinePollRef.current = null;
      }
      setGitlabBuildResult(null);
      await loadGitLabStatus();
      onNotify('Disconnected GitLab account.');
    } catch (err) {
      setGitlabError(err instanceof Error ? err.message : 'Could not disconnect GitLab.');
    }
  }

  async function refreshPipelineStatus(projectId: number, pipelineId: number) {
    try {
      const res = await apiFetch<{
        pipeline: { id: number; status: string; web_url: string };
        job: { id: number; status: string; web_url: string; has_artifacts: boolean } | null;
      }>(`/api/gitlab/pipeline/${projectId}/${pipelineId}`);
      setGitlabBuildResult((prev) =>
        prev
          ? {
              ...prev,
              pipelineStatus: res.pipeline.status,
              pipelineUrl: res.pipeline.web_url || prev.pipelineUrl,
              jobId: res.job?.id ?? prev.jobId,
              jobStatus: res.job?.status ?? prev.jobStatus,
              hasArtifacts: Boolean(res.job?.has_artifacts),
            }
          : prev
      );
      if (['success', 'failed', 'canceled', 'skipped'].includes(res.pipeline.status)) {
        if (pipelinePollRef.current) {
          window.clearInterval(pipelinePollRef.current);
          pipelinePollRef.current = null;
        }
        if (res.pipeline.status === 'success') {
          onNotify('GitLab Android APK build finished cleanly!');
        }
      }
    } catch {
      // Ignore transient poll errors
    }
  }

  async function startGitLabBuild(e: FormEvent) {
    e.preventDefault();
    setGitlabError('');
    setGitlabBuilding(true);
    try {
      const res = await apiFetch<{
        project: { id: number; name: string; path_with_namespace: string; web_url: string };
        pipeline: { id: number; status: string; web_url: string } | null;
      }>('/api/gitlab/build', {
        method: 'POST',
        body: JSON.stringify({
          projectId: gitlabSelectedProjectId !== 'new' ? Number(gitlabSelectedProjectId) : undefined,
          projectName: gitlabRepoName.trim() || 'hash3-media-apk',
          branch: 'main',
        }),
      });

      const pipeId = res.pipeline?.id ?? null;
      setGitlabBuildResult({
        projectId: res.project.id,
        projectName: res.project.path_with_namespace || res.project.name,
        projectUrl: res.project.web_url,
        pipelineId: pipeId,
        pipelineStatus: res.pipeline?.status || 'pending',
        pipelineUrl: res.pipeline?.web_url || `${res.project.web_url}/-/pipelines`,
        jobId: null,
        jobStatus: null,
        hasArtifacts: false,
      });

      onNotify('Source code pushed to GitLab and Android APK pipeline started!');
      await loadGitLabStatus();

      if (pipeId) {
        if (pipelinePollRef.current) window.clearInterval(pipelinePollRef.current);
        refreshPipelineStatus(res.project.id, pipeId);
        pipelinePollRef.current = window.setInterval(() => {
          refreshPipelineStatus(res.project.id, pipeId);
        }, 6000);
      }
    } catch (err) {
      setGitlabError(err instanceof Error ? err.message : 'Could not push and build on GitLab.');
    } finally {
      setGitlabBuilding(false);
    }
  }

  async function downloadGitLabApk() {
    if (!gitlabBuildResult?.jobId) return;
    setGitlabDownloadBusy(true);
    setGitlabError('');
    try {
      const token = getAuthToken();
      const res = await fetch(
        `${API_BASE}/api/gitlab/artifact/${gitlabBuildResult.projectId}/${gitlabBuildResult.jobId}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          credentials: 'include',
        }
      );
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || `Download failed (${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'hash3-media.apk';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify('Downloading hash3-media.apk...');
    } catch (err) {
      setGitlabError(err instanceof Error ? err.message : 'Failed to download APK from GitLab.');
    } finally {
      setGitlabDownloadBusy(false);
    }
  }

  async function applyAiWebEdit(e: FormEvent) {
    e.preventDefault();
    if (!aiPrompt.trim()) return;
    setAiError('');
    setAiBusy(true);
    try {
      const res = await apiFetch<{ site_config: SiteConfig }>('/api/admin/site-config/ai-edit', {
        method: 'POST',
        body: JSON.stringify({ prompt: aiPrompt.trim() }),
      });
      setCfgDraft(res.site_config);
      onSiteConfigUpdated?.(res.site_config);
      setAiPrompt('');
      onNotify('Web App updated live using AI Web Editor.');
      await loadOverview();
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI editor could not apply change.');
    } finally {
      setAiBusy(false);
    }
  }

  async function saveManualSiteConfig(e: FormEvent) {
    e.preventDefault();
    if (!cfgDraft) return;
    try {
      const res = await apiFetch<{ site_config: SiteConfig }>('/api/admin/site-config', {
        method: 'PATCH',
        body: JSON.stringify(cfgDraft),
      });
      setCfgDraft(res.site_config);
      onSiteConfigUpdated?.(res.site_config);
      onNotify('Web App theme and copy saved live.');
      await loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save site config.');
    }
  }

  const tabs: Array<{ id: AdminSection; label: string }> = [
    { id: 'monetization', label: 'Monetization & Payments' },
    { id: 'bandwidth', label: 'Bandwidth & APK' },
    { id: 'users', label: `Users (${data.users.length})` },
    { id: 'ads', label: `Ads Manager (${data.ads?.length || 0})` },
    { id: 'pages', label: `Pages (${data.pages.length})` },
    { id: 'groups', label: `Groups (${data.groups.length})` },
    { id: 'channels', label: `Channels (${data.channels?.length || 0})` },
    { id: 'reports', label: `Reports (${openReports})` },
    { id: 'withdrawals', label: `Withdrawals (${pendingWithdrawals})` },
    { id: 'broadcast', label: 'Broadcast' },
    { id: 'web_editor', label: 'AI Web Editor' },
  ];

  return (
    <div className="space-y-5">
      {/* KPI Overview */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-[#E4E6EB] p-4">
          <p className="text-xs text-[#65676B]">Total Users</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#050505] mt-1">
            {data.bandwidth.total_users}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-[#E4E6EB] p-4">
          <p className="text-xs text-[#65676B]">Verified Users</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#1877F2] mt-1">
            {verifiedCount}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-[#E4E6EB] p-4">
          <p className="text-xs text-[#65676B]">Brevo OTP Today</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#050505] mt-1">
            {data.settings.otp_sent_today_brevo ?? 0} / {data.settings.otp_daily_cap ?? 295}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-[#E4E6EB] p-4">
          <p className="text-xs text-[#65676B]">Total Data Shared</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#050505] mt-1">
            {data.bandwidth.total_shared_gb.toFixed(2)} GB
          </p>
        </div>
      </div>

      {/* 1,500-User Proxy Activation Alert */}
      {data.bandwidth.threshold_reached && (
        <div className="bg-[#FEF3C7] border border-[#F59E0B] rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
          <div className="text-sm text-[#78350F]">
            <p className="font-bold">1,500-User Threshold Reached — Connect Oxylabs or Bright Data</p>
            <p className="text-xs mt-0.5">
              Enter your Oxylabs or Bright Data credentials below to start sharing bandwidth with your proxy partner.
            </p>
          </div>
        </div>
      )}

      {/* Section Filter Bar */}
      <div className="bg-white rounded-xl border border-[#E4E6EB] p-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSection(t.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              section === t.id ? 'bg-[#1877F2] text-white' : 'text-[#65676B] hover:bg-[#F0F2F5]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Active Section */}
      <div className="bg-white rounded-xl border border-[#E4E6EB] p-5">
        {section === 'monetization' && (
          <div className="space-y-6">
            {/* Admin-Only 1,500 User Milestone Status */}
            <div
              className={`p-4 rounded-xl border ${
                data.bandwidth.threshold_reached
                  ? 'bg-[#ECFDF5] border-[#10B981]'
                  : 'bg-[#F8FAFC] border-[#E4E6EB]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-xs font-bold text-[#0B1B3F]">
                  {data.bandwidth.threshold_reached
                    ? 'Milestone Reached — You can now enable Monetization for all users'
                    : 'Admin-Only Milestone Monitor (Hidden from regular users)'}
                </p>
                <span className="text-xs font-mono font-bold text-[#1877F2] tabular-nums">
                  {data.bandwidth.total_users.toLocaleString()} /{' '}
                  {data.bandwidth.proxy_threshold.toLocaleString()} users
                </span>
              </div>
              <div className="mt-2 w-full h-2 rounded-full bg-[#E4E6EB] overflow-hidden">
                <div
                  className="h-full bg-[#1877F2]"
                  style={{
                    width: `${Math.min(
                      100,
                      (data.bandwidth.total_users / Math.max(1, data.bandwidth.proxy_threshold)) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>

            {/* Master Toggles */}
            <div className="space-y-3">
              <h3 className="text-base font-bold text-[#050505]">
                Monetization &amp; Engagement Switches
              </h3>
              <div className="divide-y divide-[#E4E6EB] border border-[#E4E6EB] rounded-xl overflow-hidden">
                <div className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#050505]">Enable Monetization Page</p>
                    <p className="text-xs text-[#65676B]">
                      When ON, users can see and open Monetization inside Settings.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={toggleBusy}
                    onClick={() =>
                      updateMonetizationToggles({ monetization_enabled: !monetizationEnabled })
                    }
                    className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center shrink-0 ${
                      monetizationEnabled
                        ? 'bg-[#1877F2] justify-end'
                        : 'bg-[#CBD5E1] justify-start'
                    }`}
                    aria-label="Toggle Monetization Page"
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
                  </button>
                </div>

                <div className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#050505]">
                      Enable Engagement &amp; Verification ($1 / ₦1,550)
                    </p>
                    <p className="text-xs text-[#65676B]">
                      Allows users to pay verification and start creator engagement using the enabled payment options below.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={toggleBusy}
                    onClick={() =>
                      updateMonetizationToggles({
                        engagement_verification_enabled: !engagementEnabled,
                      })
                    }
                    className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center shrink-0 ${
                      engagementEnabled
                        ? 'bg-[#1877F2] justify-end'
                        : 'bg-[#CBD5E1] justify-start'
                    }`}
                    aria-label="Toggle Engagement and Verification"
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
                  </button>
                </div>
              </div>
            </div>

            {/* Global Payment Methods Setup */}
            <form onSubmit={savePaymentKeys} className="space-y-4 pt-2 border-t border-[#E4E6EB]">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#1877F2]" />
                <h3 className="text-base font-bold text-[#050505]">
                  Global Payment Options (Disabled Until Turned ON)
                </h3>
              </div>
              <p className="text-xs text-[#65676B]">
                Card checkouts redirect users to the official Flutterwave, Paystack, or PayPal hosted page so card credentials are never stored in our database.
              </p>

              {/* PayPal */}
              <div className="p-4 rounded-xl border border-[#E4E6EB] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#050505]">PayPal ($1.00 USD)</p>
                    <p className="text-xs text-[#65676B]">
                      {data.settings.paypal_configured
                        ? 'API credentials saved'
                        : 'Not configured yet'}
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={paypalEnabled}
                      onChange={(e) => setPaypalEnabled(e.target.checked)}
                      className="w-4 h-4 accent-[#1877F2]"
                    />
                    {paypalEnabled ? 'ON' : 'OFF'}
                  </label>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <select
                    value={paypalMode}
                    onChange={(e) =>
                      setPaypalMode(e.target.value === 'live' ? 'live' : 'sandbox')
                    }
                    className="min-h-[40px] px-3 rounded-lg border border-[#CED0D4] bg-white text-xs"
                  >
                    <option value="sandbox">Sandbox (Testing)</option>
                    <option value="live">Live (Real Payments)</option>
                  </select>
                  <input
                    type="text"
                    value={paypalClientId}
                    onChange={(e) => setPaypalClientId(e.target.value)}
                    placeholder={
                      data.settings.paypal_configured
                        ? 'Leave blank to keep Client ID'
                        : 'PayPal Client ID'
                    }
                    className="min-h-[40px] px-3 rounded-lg border border-[#CED0D4] text-xs"
                  />
                  <input
                    type="password"
                    value={paypalSecret}
                    onChange={(e) => setPaypalSecret(e.target.value)}
                    placeholder={
                      data.settings.paypal_configured
                        ? 'Leave blank to keep Secret'
                        : 'PayPal Secret Key'
                    }
                    className="min-h-[40px] px-3 rounded-lg border border-[#CED0D4] text-xs"
                  />
                </div>
              </div>

              {/* Flutterwave */}
              <div className="p-4 rounded-xl border border-[#E4E6EB] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#050505]">
                      Flutterwave (International Cards, Transfer, Mobile Money)
                    </p>
                    <p className="text-xs text-[#65676B]">
                      {data.settings.flutterwave_configured
                        ? 'API credentials saved'
                        : 'Not configured yet'}
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={flutterwaveEnabled}
                      onChange={(e) => setFlutterwaveEnabled(e.target.checked)}
                      className="w-4 h-4 accent-[#1877F2]"
                    />
                    {flutterwaveEnabled ? 'ON' : 'OFF'}
                  </label>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={flwPublic}
                    onChange={(e) => setFlwPublic(e.target.value)}
                    placeholder={
                      data.settings.flutterwave_configured
                        ? 'Leave blank to keep Public Key'
                        : 'Flutterwave Public Key'
                    }
                    className="min-h-[40px] px-3 rounded-lg border border-[#CED0D4] text-xs"
                  />
                  <input
                    type="password"
                    value={flwSecret}
                    onChange={(e) => setFlwSecret(e.target.value)}
                    placeholder={
                      data.settings.flutterwave_configured
                        ? 'Leave blank to keep Secret Key'
                        : 'Flutterwave Secret Key'
                    }
                    className="min-h-[40px] px-3 rounded-lg border border-[#CED0D4] text-xs"
                  />
                </div>
              </div>

              {/* Paystack */}
              <div className="p-4 rounded-xl border border-[#E4E6EB] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#050505]">
                      Paystack (Cards &amp; Bank Transfer)
                    </p>
                    <p className="text-xs text-[#65676B]">
                      {data.settings.paystack_configured
                        ? 'API credentials saved'
                        : 'Not configured yet'}
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={paystackEnabled}
                      onChange={(e) => setPaystackEnabled(e.target.checked)}
                      className="w-4 h-4 accent-[#1877F2]"
                    />
                    {paystackEnabled ? 'ON' : 'OFF'}
                  </label>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={paystackPublic}
                    onChange={(e) => setPaystackPublic(e.target.value)}
                    placeholder={
                      data.settings.paystack_configured
                        ? 'Leave blank to keep Public Key'
                        : 'Paystack Public Key'
                    }
                    className="min-h-[40px] px-3 rounded-lg border border-[#CED0D4] text-xs"
                  />
                  <input
                    type="password"
                    value={paystackSecret}
                    onChange={(e) => setPaystackSecret(e.target.value)}
                    placeholder={
                      data.settings.paystack_configured
                        ? 'Leave blank to keep Secret Key'
                        : 'Paystack Secret Key'
                    }
                    className="min-h-[40px] px-3 rounded-lg border border-[#CED0D4] text-xs"
                  />
                </div>
              </div>

              {/* Crypto Wallet */}
              <div className="p-4 rounded-xl border border-[#E4E6EB] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#050505]">
                      Crypto Wallet ($1.00 USD)
                    </p>
                    <p className="text-xs text-[#65676B]">
                      Connects users to pay directly from their phone wallet.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={cryptoEnabled}
                      onChange={(e) => setCryptoEnabled(e.target.checked)}
                      className="w-4 h-4 accent-[#1877F2]"
                    />
                    {cryptoEnabled ? 'ON' : 'OFF'}
                  </label>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <select
                    value={cryptoNetwork}
                    onChange={(e) =>
                      setCryptoNetwork(
                        e.target.value === 'usdt_trc20'
                          ? 'usdt_trc20'
                          : e.target.value === 'ethereum'
                          ? 'ethereum'
                          : 'solana'
                      )
                    }
                    className="min-h-[40px] px-3 rounded-lg border border-[#CED0D4] bg-white text-xs"
                  >
                    <option value="solana">Solana (SOL / USDC)</option>
                    <option value="usdt_trc20">TRON (USDT TRC-20)</option>
                    <option value="ethereum">Ethereum (ETH / USDT)</option>
                  </select>
                  <input
                    type="text"
                    value={cryptoWalletAddress}
                    onChange={(e) => setCryptoWalletAddress(e.target.value)}
                    placeholder="Admin receiving wallet address"
                    className="md:col-span-2 min-h-[40px] px-3 rounded-lg border border-[#CED0D4] text-xs font-mono"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="min-h-[42px] px-5 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-semibold"
              >
                Save Global Payment Settings
              </button>
            </form>
          </div>
        )}

        {section === 'bandwidth' && (
          <div className="space-y-6">
            {/* Brevo Daily OTP Cap Status */}
            <div className="p-4 rounded-xl bg-[#F8F9FA] border border-[#E4E6EB] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-[#1877F2]" />
                  <div>
                    <p className="text-xs font-bold text-[#050505]">
                      Brevo OTP Email Quota ({data.settings.brevo_configured ? 'Connected' : 'Awaiting BREVO_API_KEY Secret'})
                    </p>
                    <p className="text-[11px] text-[#65676B]">
                      Sender: {data.settings.brevo_sender_email || 'hash3mediamail@gmail.com'} (Hash3 Media) · Firebase Firestore: {data.settings.firebase_configured ? `Connected (${data.settings.firebase_project_id})` : 'Not configured'}. Auto-switches after {data.settings.otp_daily_cap ?? 295} emails/day.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-[#1877F2] tabular-nums">
                    {data.settings.otp_sent_today_brevo ?? 0} / {data.settings.otp_daily_cap ?? 295} used today
                  </span>
                  <button
                    type="button"
                    disabled={brevoTesting}
                    onClick={testBrevoConnection}
                    className="px-3 py-1.5 rounded-lg bg-[#E7F3FF] text-[#1877F2] hover:bg-[#DBEAFE] disabled:opacity-60 text-xs font-semibold whitespace-nowrap"
                  >
                    {brevoTesting ? 'Testing...' : 'Test Brevo'}
                  </button>
                </div>
              </div>
              {brevoStatusMsg && (
                <p
                  className={`text-xs font-medium px-3 py-2 rounded-lg ${
                    brevoStatusMsg.ok
                      ? 'bg-[#DCFCE7] text-[#166534]'
                      : 'bg-[#FEE2E2] text-[#B91C1C]'
                  }`}
                >
                  {brevoStatusMsg.text}
                </p>
              )}
            </div>

            {/* Oxylabs / Bright Data */}
            <div>
              <div className="flex items-center justify-between gap-3 flex-wrap mb-1">
                <div className="flex items-center gap-2">
                  <Wifi className="w-4 h-4 text-[#1877F2]" />
                  <h3 className="text-base font-bold text-[#050505]">
                    Connect Oxylabs or Bright Data
                  </h3>
                </div>
                <span className="text-xs font-semibold text-[#050505]">
                  Sharing status: {data.settings.proxy_enabled ? 'Active' : 'Paused'}
                </span>
              </div>
              <p className="text-xs text-[#65676B] tabular-nums">
                {data.bandwidth.total_users} / {data.bandwidth.proxy_threshold} users registered ·{' '}
                {data.settings.proxy_credentials_configured
                  ? `Connected (${data.settings.proxy_provider === 'bright_data' ? 'Bright Data' : 'Oxylabs'}${
                      data.settings.proxy_username_masked ? ` · ${data.settings.proxy_username_masked}` : ''
                    })`
                  : 'Credentials not connected yet'}
              </p>
              <div className="mt-2.5 w-full h-2.5 rounded-full bg-[#E4E6EB] overflow-hidden">
                <div
                  className="h-full bg-[#1877F2]"
                  style={{
                    width: `${Math.min(100, (data.bandwidth.total_users / Math.max(1, data.bandwidth.proxy_threshold)) * 100)}%`,
                  }}
                />
              </div>
            </div>

            {proxyError && (
              <div className="px-3 py-2 rounded-lg bg-[#FEE2E2] text-[#B91C1C] text-xs font-medium">
                {proxyError}
              </div>
            )}

            <form onSubmit={connectProxyProvider} className="space-y-3 pt-3 border-t border-[#E4E6EB]">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#050505] mb-1">Proxy Partner</label>
                  <select
                    value={proxyProvider}
                    onChange={(e) => {
                      const next = e.target.value === 'bright_data' ? 'bright_data' : 'oxylabs';
                      setProxyProvider(next);
                      setProxyEndpoint(
                        next === 'bright_data' ? 'brd.superproxy.io:22225' : 'pr.oxylabs.io:7777'
                      );
                    }}
                    className="w-full min-h-[42px] px-3 rounded-lg border border-[#CED0D4] bg-white text-sm"
                  >
                    <option value="oxylabs">Oxylabs</option>
                    <option value="bright_data">Bright Data</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#050505] mb-1">Proxy Host &amp; Port</label>
                  <input
                    type="text"
                    required
                    value={proxyEndpoint}
                    onChange={(e) => setProxyEndpoint(e.target.value)}
                    placeholder="pr.oxylabs.io:7777"
                    className="w-full min-h-[42px] px-3 rounded-lg border border-[#CED0D4] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#050505] mb-1">
                    {proxyProvider === 'bright_data' ? 'Bright Data Username / Zone' : 'Oxylabs Username'}
                  </label>
                  <input
                    type="text"
                    value={proxyUsername}
                    onChange={(e) => setProxyUsername(e.target.value)}
                    placeholder={
                      data.settings.proxy_credentials_configured
                        ? 'Leave blank to keep saved username'
                        : 'Enter account username'
                    }
                    className="w-full min-h-[42px] px-3 rounded-lg border border-[#CED0D4] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#050505] mb-1">
                    API Password / Key
                  </label>
                  <input
                    type="password"
                    value={proxyPassword}
                    onChange={(e) => setProxyPassword(e.target.value)}
                    placeholder={
                      data.settings.proxy_credentials_configured
                        ? 'Leave blank to keep saved password'
                        : 'Enter provider password'
                    }
                    className="w-full min-h-[42px] px-3 rounded-lg border border-[#CED0D4] text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  className="min-h-[40px] px-4 rounded-lg bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-semibold"
                >
                  Save &amp; Start Sharing
                </button>
                <button
                  type="button"
                  onClick={toggleProxySharing}
                  className="min-h-[40px] px-4 rounded-lg bg-[#E4E6EB] hover:bg-[#D8DADF] text-[#050505] text-xs font-semibold"
                >
                  {data.settings.proxy_enabled ? 'Pause Sharing' : 'Resume Sharing'}
                </button>
              </div>
            </form>

            {/* Android APK Download URL Setting */}
            <form onSubmit={saveApkUrl} className="pt-4 border-t border-[#E4E6EB] space-y-2.5">
              <label className="block text-xs font-semibold text-[#050505]">
                Android APK Download Link (updates Landing Page &amp; Profile buttons)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={apkUrl}
                  onChange={(e) => setApkUrl(e.target.value)}
                  placeholder="https://gitlab.com/OWNER/hash3-media-apk/-/jobs/artifacts/main/raw/hash3-media.apk?job=build_android_apk"
                  className="flex-1 min-h-[40px] px-3 rounded-lg border border-[#CED0D4] text-sm"
                />
                <button type="submit" className="min-h-[40px] px-4 rounded-lg bg-[#1877F2] text-white text-xs font-semibold whitespace-nowrap">
                  Update APK Link
                </button>
              </div>
            </form>

            {/* GitLab OAuth & CI/CD APK Builder */}
            <div className="pt-5 border-t border-[#E4E6EB] space-y-4">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <div className="flex items-center gap-2">
                    <GitBranch className="w-4 h-4 text-[#FC6D26]" />
                    <h3 className="text-base font-bold text-[#050505]">
                      GitLab Auth &amp; Android APK Builder
                    </h3>
                  </div>
                  <p className="text-xs text-[#65676B] mt-1">
                    Connect your GitLab account via OAuth, push this project with <code className="font-mono">.gitlab-ci.yml</code>, and build a standalone <code className="font-mono">hash3-media.apk</code> automatically.
                  </p>
                </div>
                {gitlabStatus?.connected && gitlabStatus.user ? (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534] bg-[#DCFCE7] px-2.5 py-1 rounded-full">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      @{gitlabStatus.user.username}
                    </span>
                    <button
                      type="button"
                      onClick={disconnectGitLab}
                      className="min-h-[34px] px-3 rounded-lg bg-[#F0F2F5] hover:bg-[#E4E6EB] text-[#050505] text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Disconnect
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={startDeviceFlow}
                      disabled={deviceStarting || gitlabStatus?.configured === false}
                      className="min-h-[40px] px-4 rounded-lg bg-[#FC6D26] hover:bg-[#E24329] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2"
                    >
                      <GitBranch className="w-4 h-4" />
                      {deviceStarting
                        ? 'Starting...'
                        : deviceFlow
                        ? 'Waiting on GitLab...'
                        : 'Connect via Device Code'}
                    </button>
                    <button
                      type="button"
                      onClick={connectGitLab}
                      disabled={gitlabConnecting || gitlabStatus?.configured === false}
                      className="min-h-[40px] px-3.5 rounded-lg bg-[#F0F2F5] hover:bg-[#E4E6EB] disabled:opacity-50 text-[#050505] text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      {gitlabConnecting ? 'Connecting...' : 'Browser OAuth'}
                    </button>
                    {gitlabConnecting && (
                      <button
                        type="button"
                        onClick={cancelGitLabConnect}
                        className="min-h-[40px] px-3 rounded-lg bg-[#F0F2F5] hover:bg-[#E4E6EB] text-[#050505] text-xs font-semibold"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => loadGitLabStatus()}
                      className="min-h-[40px] px-3 rounded-lg bg-[#F0F2F5] hover:bg-[#E4E6EB] text-[#050505] text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Check Status
                    </button>
                  </div>
                )}
              </div>

              {deviceFlow && !gitlabStatus?.connected && (
                <div className="p-4 rounded-xl bg-[#FFF7ED] border border-[#FDBA74] space-y-3 text-xs text-[#9A3412]">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <p className="font-bold text-sm text-[#7C2D12]">
                        Confirm on GitLab (No Redirect Needed)
                      </p>
                      <p className="mt-0.5">
                        Tap <strong>Authorize on GitLab</strong> below, verify code{' '}
                        <code className="font-mono font-bold text-sm bg-white px-2 py-0.5 rounded border border-[#FED7AA] select-all text-[#050505]">
                          {deviceFlow.user_code}
                        </code>{' '}
                        and approve. This page updates automatically once approved.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={cancelDeviceFlow}
                      className="min-h-[34px] px-3 rounded-lg bg-white border border-[#FED7AA] text-[#7C2D12] font-semibold"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={deviceFlow.verification_uri_complete}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-4 rounded-lg bg-[#FC6D26] hover:bg-[#E24329] text-white font-semibold inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Authorize on GitLab
                    </a>
                    <span className="text-[11px] text-[#9A3412]">
                      Works directly on mobile without returning via callback URL.
                    </span>
                  </div>
                </div>
              )}

              {pendingAuthUrl && !gitlabStatus?.connected && (
                <div className="p-3 rounded-lg bg-[#FFF7ED] border border-[#FDBA74] text-xs text-[#9A3412] flex flex-wrap items-center justify-between gap-2">
                  <span>Tap the button if GitLab did not open automatically:</span>
                  <a
                    href={pendingAuthUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[34px] px-3.5 rounded-lg bg-[#FC6D26] text-white font-semibold inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open GitLab Authorization
                  </a>
                </div>
              )}

              <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E4E6EB] text-xs text-[#4B5563] space-y-1">
                <p>
                  <span className="font-semibold text-[#050505]">OAuth Redirect URI:</span>{' '}
                  <code className="font-mono break-all select-all">
                    {gitlabStatus?.callback_url ||
                      (typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : '/auth/callback')}
                  </code>
                </p>
                {gitlabStatus?.callback_url &&
                  typeof window !== 'undefined' &&
                  new URL(gitlabStatus.callback_url).origin !== window.location.origin && (
                    <p className="text-[#B45309] font-medium">
                      For OAuth and building on GitLab, open this admin panel directly at{' '}
                      <a
                        href={new URL(gitlabStatus.callback_url).origin}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline font-mono"
                      >
                        {new URL(gitlabStatus.callback_url).origin}
                      </a>
                      .
                    </p>
                  )}
                {gitlabStatus && !gitlabStatus.configured && (
                  <p className="text-[#B45309] font-medium">
                    Add <code className="font-mono">GITLAB_CLIENT_ID</code> and <code className="font-mono">GITLAB_CLIENT_SECRET</code> in Settings &gt; Secrets before connecting.
                  </p>
                )}
              </div>

              {gitlabError && (
                <div className="px-3 py-2 rounded-lg bg-[#FEE2E2] text-[#B91C1C] text-xs font-medium">
                  {gitlabError}
                </div>
              )}

              {gitlabStatus?.connected && (
                <form onSubmit={startGitLabBuild} className="space-y-3 bg-[#F8FAFC] p-4 rounded-xl border border-[#E4E6EB]">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#050505] mb-1">
                        Target GitLab Project
                      </label>
                      <select
                        value={gitlabSelectedProjectId}
                        onChange={(e) => setGitlabSelectedProjectId(e.target.value)}
                        className="w-full min-h-[40px] px-3 rounded-lg border border-[#CED0D4] bg-white text-sm"
                      >
                        <option value="new">Create / Reuse by Name Below</option>
                        {gitlabStatus.projects.map((p) => (
                          <option key={p.id} value={String(p.id)}>
                            {p.path_with_namespace}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#050505] mb-1">
                        New Project Slug (when creating)
                      </label>
                      <input
                        type="text"
                        value={gitlabRepoName}
                        disabled={gitlabSelectedProjectId !== 'new'}
                        onChange={(e) => setGitlabRepoName(e.target.value)}
                        placeholder="hash3-media-apk"
                        className="w-full min-h-[40px] px-3 rounded-lg border border-[#CED0D4] bg-white disabled:bg-[#F0F2F5] text-sm font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="submit"
                      disabled={gitlabBuilding}
                      className="min-h-[40px] px-4 rounded-lg bg-[#1877F2] hover:bg-[#166FE5] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2"
                    >
                      <GitBranch className="w-4 h-4" />
                      {gitlabBuilding ? 'Pushing Code & Triggering CI...' : 'Push & Build APK on GitLab'}
                    </button>
                  </div>

                  {gitlabBuildResult && (
                    <div className="mt-3 p-3.5 rounded-lg bg-white border border-[#E4E6EB] space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div>
                          <p className="font-bold text-[#050505]">{gitlabBuildResult.projectName}</p>
                          <p className="text-[#65676B] mt-0.5">
                            Pipeline Status:{' '}
                            <span className="font-semibold uppercase text-[#050505]">
                              {gitlabBuildResult.pipelineStatus}
                            </span>
                            {gitlabBuildResult.jobStatus ? ` · Job: ${gitlabBuildResult.jobStatus}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {gitlabBuildResult.pipelineId && (
                            <button
                              type="button"
                              onClick={() =>
                                refreshPipelineStatus(
                                  gitlabBuildResult.projectId,
                                  gitlabBuildResult.pipelineId!
                                )
                              }
                              className="min-h-[34px] px-3 rounded-lg bg-[#F0F2F5] hover:bg-[#E4E6EB] text-[#050505] font-semibold inline-flex items-center gap-1"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              Refresh
                            </button>
                          )}
                          <a
                            href={gitlabBuildResult.pipelineUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="min-h-[34px] px-3 rounded-lg bg-[#F0F2F5] hover:bg-[#E4E6EB] text-[#050505] font-semibold inline-flex items-center gap-1"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            View Pipeline
                          </a>
                          {gitlabBuildResult.hasArtifacts && gitlabBuildResult.jobId && (
                            <button
                              type="button"
                              onClick={downloadGitLabApk}
                              disabled={gitlabDownloadBusy}
                              className="min-h-[34px] px-3 rounded-lg bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-60 text-white font-semibold inline-flex items-center gap-1.5"
                            >
                              <Download className="w-3.5 h-3.5" />
                              {gitlabDownloadBusy ? 'Downloading...' : 'Download hash3-media.apk'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </form>
              )}
            </div>
          </div>
        )}

        {section === 'users' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E4E6EB] text-[#65676B]">
                  <th className="py-2 pr-4 font-semibold">Name</th>
                  <th className="py-2 pr-4 font-semibold">Contact</th>
                  <th className="py-2 pr-4 font-semibold">Balance / Followers</th>
                  <th className="py-2 pr-4 font-semibold">VPN / Status</th>
                  <th className="py-2 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E6EB]">
                {data.users.map((u) => {
                  const isVpnRestricted = Boolean(
                    u.restricted_until && new Date(u.restricted_until).getTime() > Date.now()
                  );
                  return (
                    <tr key={u.id}>
                      <td className="py-2.5 pr-4 font-medium text-[#050505]">
                        {u.full_name} (@{u.username})
                      </td>
                      <td className="py-2.5 pr-4 text-[#65676B]">{u.email || u.phone}</td>
                      <td className="py-2.5 pr-4 text-[#050505] font-mono tabular-nums">
                        ${u.monetization_balance_usd.toFixed(2)} · {u.followers_count}
                      </td>
                      <td className="py-2.5 pr-4 text-[#65676B] tabular-nums">
                        {u.is_blocked ? 'Blocked' : isVpnRestricted ? 'VPN 24h Lock' : 'Active'} ·{' '}
                        {u.vpn_minutes_used ?? 0}m VPN · {u.is_verified ? 'Verified' : u.verification_status}
                      </td>
                      <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setRewardTarget(u);
                            setRewardError('');
                          }}
                          className="px-2.5 py-1.5 rounded bg-[#DCFCE7] text-[#166534] font-semibold inline-flex items-center gap-1"
                        >
                          <Gift className="w-3 h-3" />
                          Reward
                        </button>
                        {(isVpnRestricted || (u.vpn_minutes_used ?? 0) > 0) && (
                          <button
                            type="button"
                            onClick={() => clearVpnRestriction(u)}
                            className="px-2.5 py-1.5 rounded bg-[#FEF3C7] text-[#92400E] font-semibold"
                          >
                            Lift VPN Lock
                          </button>
                        )}
                        {!u.is_verified && (
                          <button
                            type="button"
                            onClick={() => setVerification(u, true)}
                            className="px-2.5 py-1.5 rounded bg-[#E7F3FF] text-[#1877F2] font-semibold"
                          >
                            Approve ₦1,550
                          </button>
                        )}
                        {u.role !== 'admin' && (
                          <button
                            type="button"
                            onClick={() => toggleUserBlock(u)}
                            className="px-2.5 py-1.5 rounded bg-[#FEE2E2] text-[#B91C1C] font-semibold"
                          >
                            {u.is_blocked ? 'Unblock' : 'Block'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {section === 'ads' && (
          <div className="space-y-5">
            <div>
              <h3 className="text-base font-bold text-[#050505] flex items-center gap-2">
                <Tv className="w-4 h-4 text-[#1877F2]" />
                Ads Manager (For &ldquo;Earn by Ads&rdquo; Creators)
              </h3>
              <p className="text-xs text-[#65676B] mt-0.5">
                Assign sponsored ads directly onto creator video posts and Reels.
              </p>
            </div>

            <form onSubmit={createAd} className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-4 border-b border-[#E4E6EB]">
              <select
                required
                value={adPostId}
                onChange={(e) => setAdPostId(e.target.value)}
                className="min-h-[40px] px-3 rounded-lg border border-[#CED0D4] bg-white text-xs md:col-span-2"
              >
                <option value="">Select target video/post...</option>
                {data.posts.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.feed_type}] {p.author_name}: {p.caption.slice(0, 60) || p.id.slice(0, 8)}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={adTitle}
                onChange={(e) => setAdTitle(e.target.value)}
                placeholder="Ad headline (e.g., Shop Smarter Today)"
                className="min-h-[40px] px-3 rounded-lg border border-[#CED0D4] text-xs"
              />
              <input
                type="text"
                required
                value={adSponsor}
                onChange={(e) => setAdSponsor(e.target.value)}
                placeholder="Sponsor / Brand name"
                className="min-h-[40px] px-3 rounded-lg border border-[#CED0D4] text-xs"
              />
              <input
                type="url"
                value={adClickUrl}
                onChange={(e) => setAdClickUrl(e.target.value)}
                placeholder="Destination URL (https://...)"
                className="min-h-[40px] px-3 rounded-lg border border-[#CED0D4] text-xs"
              />
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={adCpm}
                onChange={(e) => setAdCpm(e.target.value)}
                placeholder="CPM ($ USD)"
                className="min-h-[40px] px-3 rounded-lg border border-[#CED0D4] text-xs font-mono"
              />
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-lg bg-[#1877F2] text-white text-xs font-semibold md:w-fit"
              >
                Assign Sponsored Ad
              </button>
            </form>

            <div className="divide-y divide-[#E4E6EB]">
              {!data.ads || data.ads.length === 0 ? (
                <p className="text-xs text-[#65676B] py-4">No active ads assigned yet.</p>
              ) : (
                data.ads.map((ad) => (
                  <div key={ad.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#050505]">
                        {ad.title} · {ad.sponsor_name}
                      </p>
                      <p className="text-[#65676B] font-mono tabular-nums">
                        CPM ${ad.cpm_usd.toFixed(2)} · Post {ad.post_id.slice(0, 8)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAd(ad.id)}
                      className="p-2 rounded-lg bg-[#FEE2E2] text-[#B91C1C]"
                      aria-label="Delete ad"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {section === 'pages' && (
          <div className="divide-y divide-[#E4E6EB]">
            {data.pages.length === 0 ? (
              <p className="text-sm text-[#65676B] py-4">No pages yet.</p>
            ) : (
              data.pages.map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-[#050505]">{p.name}</p>
                    <p className="text-[#65676B]">{p.category} · Owner: {p.owner_name} · {p.is_blocked ? 'Blocked' : 'Active'}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => togglePageBlock(p)}
                    className="px-3 py-1.5 rounded-lg bg-[#FEE2E2] text-[#B91C1C] font-semibold"
                  >
                    {p.is_blocked ? 'Unblock' : 'Block'}
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {section === 'groups' && (
          <div className="divide-y divide-[#E4E6EB]">
            {data.groups.length === 0 ? (
              <p className="text-sm text-[#65676B] py-4">No groups yet.</p>
            ) : (
              data.groups.map((g) => (
                <div key={g.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-[#050505]">{g.name}</p>
                    <p className="text-[#65676B]">{g.privacy} · {g.members_count} members · Owner: {g.owner_name} · {g.is_blocked ? 'Blocked' : 'Active'}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleGroupBlock(g)}
                    className="px-3 py-1.5 rounded-lg bg-[#FEE2E2] text-[#B91C1C] font-semibold"
                  >
                    {g.is_blocked ? 'Unblock' : 'Block'}
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {section === 'channels' && (
          <div className="divide-y divide-[#E4E6EB]">
            {!data.channels || data.channels.length === 0 ? (
              <p className="text-sm text-[#65676B] py-4">No channels yet.</p>
            ) : (
              data.channels.map((c) => (
                <div key={c.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-[#050505]">{c.name}</p>
                    <p className="text-[#65676B] tabular-nums">
                      {c.followers_count.toLocaleString()} followers · ${c.monthly_revenue_usd.toFixed(2)}/mo · {c.admin_ids.length}/3 admins ·{' '}
                      {c.is_blocked ? 'Blocked' : 'Active'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleChannelBlock(c)}
                    className="px-3 py-1.5 rounded-lg bg-[#FEE2E2] text-[#B91C1C] font-semibold"
                  >
                    {c.is_blocked ? 'Unblock' : 'Block'}
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {section === 'reports' && (
          <div className="divide-y divide-[#E4E6EB]">
            {data.reports.length === 0 ? (
              <p className="text-sm text-[#65676B] py-4">No reports submitted yet.</p>
            ) : (
              data.reports.map((r) => (
                <div key={r.id} className="py-3 text-xs">
                  <p className="font-semibold text-[#050505]">{r.subject} · {r.target_type}</p>
                  <p className="text-[#65676B] mt-0.5">From {r.reporter_name} · {r.status}</p>
                  <p className="text-[#050505] mt-1">{r.details}</p>
                </div>
              ))
            )}
          </div>
        )}

        {section === 'withdrawals' && (
          <div className="divide-y divide-[#E4E6EB]">
            {data.withdrawals.length === 0 ? (
              <p className="text-sm text-[#65676B] py-4">No withdrawal requests yet.</p>
            ) : (
              data.withdrawals.map((w) => (
                <div key={w.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-[#050505] tabular-nums">
                      ${w.amount_usd.toFixed(2)} — {w.user_name} (@{w.user_username})
                    </p>
                    <p className="text-[#65676B]">
                      {w.method_type.replace('_', ' ')} · {w.destination} · {w.status}
                    </p>
                  </div>
                  {w.status === 'pending' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => processWithdrawal(w, 'approved')}
                        className="px-3 py-1.5 rounded-lg bg-[#DCFCE7] text-[#166534] font-semibold"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => processWithdrawal(w, 'rejected')}
                        className="px-3 py-1.5 rounded-lg bg-[#FEE2E2] text-[#B91C1C] font-semibold"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {section === 'broadcast' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={postAnnouncement} className="space-y-3">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#1877F2]" />
                <h3 className="text-sm font-bold text-[#050505]">Post Public Announcement</h3>
              </div>
              <input
                type="text"
                required
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Announcement title"
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#CED0D4] text-sm"
              />
              <textarea
                rows={3}
                required
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="Message visible to everyone..."
                className="w-full px-3 py-2 rounded-lg border border-[#CED0D4] text-sm resize-none"
              />
              <button type="submit" className="min-h-[40px] px-4 rounded-lg bg-[#1877F2] text-white text-xs font-semibold">
                Publish Announcement
              </button>
            </form>

            <form onSubmit={sendNotification} className="space-y-3">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#1877F2]" />
                <h3 className="text-sm font-bold text-[#050505]">Send Notification</h3>
              </div>
              <select
                value={notifRecipient}
                onChange={(e) => setNotifRecipient(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#CED0D4] bg-white text-sm"
              >
                <option value="all">All Users (Broadcast)</option>
                {data.users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} (@{u.username})
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={notifTitle}
                onChange={(e) => setNotifTitle(e.target.value)}
                placeholder="Notification title"
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#CED0D4] text-sm"
              />
              <textarea
                rows={3}
                required
                value={notifBody}
                onChange={(e) => setNotifBody(e.target.value)}
                placeholder="Notification message..."
                className="w-full px-3 py-2 rounded-lg border border-[#CED0D4] text-sm resize-none"
              />
              <button type="submit" className="min-h-[40px] px-4 rounded-lg bg-[#1877F2] text-white text-xs font-semibold">
                Send Notification
              </button>
            </form>
          </div>
        )}

        {/* In-App AI Web Editor (Web-Only Dynamic Updates) */}
        {section === 'web_editor' && cfgDraft && (
          <div className="space-y-5">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#1877F2]" />
                <h3 className="text-base font-bold text-[#050505]">
                  In-App AI Web Editor (Web-Only Dynamic Updates)
                </h3>
              </div>
              <p className="text-xs text-[#65676B] mt-0.5 leading-relaxed">
                Describe any theme, color, banner, or landing copy tweak in plain English to update the live Hash3 Media Web App instantly without affecting the Android APK binary.
              </p>
            </div>

            {aiError && (
              <div className="px-3 py-2 rounded-lg bg-[#FEE2E2] text-[#B91C1C] text-xs font-medium">
                {aiError}
              </div>
            )}

            <form onSubmit={applyAiWebEdit} className="space-y-2.5 pb-4 border-b border-[#E4E6EB]">
              <textarea
                rows={2}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="e.g., Turn on a welcome banner that says 'Welcome to Hash3 Media!' and change the primary color to #1D4ED8"
                className="w-full px-3 py-2.5 rounded-lg border border-[#CED0D4] text-sm resize-none focus:border-[#1877F2] focus:outline-none"
              />
              <button
                type="submit"
                disabled={aiBusy || !aiPrompt.trim()}
                className="min-h-[40px] px-5 rounded-lg bg-[#1877F2] hover:bg-[#166FE5] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {aiBusy ? 'Applying AI Edit...' : 'Apply with AI'}
              </button>
            </form>

            <form onSubmit={saveManualSiteConfig} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#050505] mb-1">Primary Accent Color</label>
                  <input
                    type="text"
                    value={cfgDraft.primary_color}
                    onChange={(e) => setCfgDraft({ ...cfgDraft, primary_color: e.target.value })}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-[#CED0D4] text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#050505] mb-1">Canvas Background</label>
                  <input
                    type="text"
                    value={cfgDraft.canvas_color}
                    onChange={(e) => setCfgDraft({ ...cfgDraft, canvas_color: e.target.value })}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-[#CED0D4] text-xs font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#050505] mb-1">Landing Hero Title</label>
                  <input
                    type="text"
                    value={cfgDraft.hero_title}
                    onChange={(e) => setCfgDraft({ ...cfgDraft, hero_title: e.target.value })}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-[#CED0D4] text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#050505] mb-1">Top Banner Text</label>
                  <input
                    type="text"
                    value={cfgDraft.banner_text}
                    onChange={(e) => setCfgDraft({ ...cfgDraft, banner_text: e.target.value })}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-[#CED0D4] text-xs"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-4 text-xs text-[#050505]">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={cfgDraft.banner_enabled}
                    onChange={(e) => setCfgDraft({ ...cfgDraft, banner_enabled: e.target.checked })}
                  />
                  Show top banner
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={cfgDraft.show_stories_bar}
                    onChange={(e) => setCfgDraft({ ...cfgDraft, show_stories_bar: e.target.checked })}
                  />
                  Show stories bar
                </label>
              </div>
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-lg bg-[#E7F3FF] text-[#1877F2] hover:bg-[#DBEAFE] text-xs font-semibold"
              >
                Save Web Config Manually
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Reward User Modal */}
      {rewardTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Reward User"
        >
          <div className="w-full max-w-md bg-white rounded-xl border border-[#E4E6EB] shadow-xl p-5">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div>
                <h3 className="text-base font-bold text-[#050505]">Reward {rewardTarget.full_name}</h3>
                <p className="text-xs text-[#65676B]">
                  @{rewardTarget.username} · Verified users also mirror 30% commission to their referrer
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRewardTarget(null)}
                className="w-9 h-9 rounded-full hover:bg-[#F0F2F5] flex items-center justify-center"
                aria-label="Close reward dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {rewardError && (
              <div className="mb-3 px-3 py-2 rounded-lg bg-[#FEE2E2] text-[#B91C1C] text-xs font-medium">
                {rewardError}
              </div>
            )}

            <form onSubmit={submitReward} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#050505] mb-1">Cash Reward ($ USD)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={rewardUsd}
                    onChange={(e) => setRewardUsd(e.target.value)}
                    placeholder="25.00"
                    className="w-full min-h-[42px] px-3 rounded-lg border border-[#CED0D4] text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#050505] mb-1">Follower Bonus</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={rewardFollowers}
                    onChange={(e) => setRewardFollowers(e.target.value)}
                    placeholder="100"
                    className="w-full min-h-[42px] px-3 rounded-lg border border-[#CED0D4] text-sm font-mono tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#050505] mb-1">Reason / Note</label>
                <input
                  type="text"
                  value={rewardReason}
                  onChange={(e) => setRewardReason(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-lg border border-[#CED0D4] text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRewardTarget(null)}
                  className="min-h-[40px] px-4 rounded-lg bg-[#E4E6EB] text-[#050505] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={rewardBusy}
                  className="min-h-[40px] px-5 rounded-lg bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-semibold"
                >
                  {rewardBusy ? 'Sending...' : 'Send Reward'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
