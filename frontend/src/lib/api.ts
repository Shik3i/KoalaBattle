import {
  PUBLIC_API_URL,
  PUBLIC_RENDER_API_URL,
  PUBLIC_WS_URL
} from '$app/env/public';
import { authHeaders, withWebsocketToken } from './auth-token';
import { errorMessage } from './errors';
import type { BrandAsset, BrandAssetKind, BrandAssetLibrary, ExportBackend, ExportPreflight, FormatCatalog, FormatDescriptor, FormatGroup, MatchArchive, NarratorProfile, NarratorSettings, ProductionProfile, ProductionStyle, ProductionTimeline, ProviderKind, RenderEngine, RendererCapabilities, StylePreset, VideoExportJob, VideoExportPreset, VoicePersona, VoicePool, VoicePreset } from './types';
import type { RendererConfig } from './presentation/types';

export const apiBase = () => {
  const fallback = PUBLIC_API_URL || 'http://localhost:8001';
  if (typeof location === 'undefined' || !location.pathname.startsWith('/render/')) return fallback;
  const hostBrowser = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  return hostBrowser ? fallback : PUBLIC_RENDER_API_URL || fallback;
};
export const wsBase = () => PUBLIC_WS_URL || apiBase().replace(/^http/, 'ws');

export { apiToken, setApiToken } from './auth-token';

/** WebSocket URL for `path`, carrying the operator token when one is stored. */
export function wsUrl(path: string): string {
  return withWebsocketToken(`${wsBase()}${path}`);
}

export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBase()}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...authHeaders(), ...options?.headers }
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({ detail: response.statusText }));
    throw new Error(errorMessage(body?.detail, response.status));
  }
  // 204 and other empty responses are success, not a parse error.
  if (response.status === 204 || response.headers.get('content-length') === '0') {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

/**
 * Copy text, falling back when the async Clipboard API is unavailable.
 *
 * `navigator.clipboard` needs a permission the browser can refuse — an unfocused document, a
 * denied prompt, an embedded view. Losing a generated prompt to that is not acceptable, so fall
 * back to the legacy selection copy. Returns false only when both paths fail, and the caller is
 * then responsible for showing the text so it can be copied by hand.
 */
export async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    if (typeof document === 'undefined') return false;
    const scratch = document.createElement('textarea');
    scratch.value = value;
    scratch.setAttribute('readonly', '');
    scratch.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(scratch);
    try {
      scratch.select();
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      scratch.remove();
    }
  }
}

export const getMatch = (id: string) => api<MatchArchive>(`/api/matches/${id}`);
export const configureProvider = (
  provider: ProviderKind,
  apiKey: string | null,
  baseUrl: string | null = null,
  clear = false
) =>
  api<{ provider: ProviderKind; configured: boolean; source: string }>('/api/providers/configure', {
    method: 'POST',
    body: JSON.stringify({ provider, api_key: apiKey || null, base_url: baseUrl || null, clear })
  });
/** The Showdown format registry, served by the pinned local Showdown build. */
export const getFormatCatalog = (signal?: AbortSignal) =>
  api<FormatCatalog>('/api/formats', { signal });
export const getFormatGroups = (supportedOnly = false, signal?: AbortSignal) =>
  api<FormatGroup[]>(`/api/formats/groups?supported_only=${supportedOnly}`, { signal });
export const getFormat = (id: string) => api<FormatDescriptor>(`/api/formats/${id}`);
export const getPresentationMatch = (id: string) =>
  api<MatchArchive>(`/api/matches/${id}/presentation`);
/** New match, same config as an interrupted/failed/cancelled one - there is no mid-battle
 * resume path (no seed replay, no room reconnect), so this is the one-click alternative. */
export const rematch = (matchId: string) =>
  api<MatchArchive>(`/api/matches/${matchId}/rematch`, { method: 'POST' });
export const resumeMatch = (matchId: string) =>
  api<MatchArchive>(`/api/matches/${matchId}/resume`, { method: 'POST' });
/** Pushes the tuned renderer config to every connected viewer (OBS source, battle-view tab). */
export const broadcastRendererConfig = (matchId: string, config: RendererConfig) =>
  api<{ status: string }>(`/api/matches/${matchId}/renderer-config`, {
    method: 'POST',
    body: JSON.stringify(config)
  });
export const getProductions = (matchId: string) =>
  api<ProductionTimeline[]>(`/api/matches/${matchId}/productions`);
export const getProduction = (id: string) => api<ProductionTimeline>(`/api/productions/${id}`);
export const createProduction = (
  matchId: string,
  profileId: string,
  voiceAssignments: Record<string, string>,
  options: { styleId?: string; title?: string | null; narrator?: NarratorSettings | null; voicePoolId?: string | null; voiceSelectionMode?: 'explicit' | 'random' | 'balanced-random'; voiceSelectionSeed?: number | null } = {}
) =>
  api<ProductionTimeline>(`/api/matches/${matchId}/productions`, {
    method: 'POST',
    body: JSON.stringify({
      profile_id: profileId,
      voice_assignments: voiceAssignments,
      narrator: options.narrator || null,
      voice_pool_id: options.voicePoolId || null,
      voice_selection_mode: options.voiceSelectionMode || 'explicit',
      voice_selection_seed: options.voiceSelectionSeed ?? null,
      style_id: options.styleId || null,
      title: options.title || null
    })
  });
/** Saves presentation settings only; the recorded battle is never modified. */
export const updateProduction = (id: string, patch: { style?: ProductionStyle; title?: string | null; clearTitle?: boolean; narrator?: NarratorSettings | null }) =>
  api<ProductionTimeline>(`/api/productions/${id}/update`, {
    method: 'POST',
    body: JSON.stringify({ style: patch.style ?? null, title: patch.title ?? null, clear_title: patch.clearTitle ?? false, narrator: patch.narrator ?? null })
  });
export const duplicateProduction = (id: string, options: { title?: string | null; styleId?: string | null } = {}) =>
  api<ProductionTimeline>(`/api/productions/${id}/duplicate`, {
    method: 'POST',
    body: JSON.stringify({ title: options.title || null, style_id: options.styleId || null })
  });
export const deleteProduction = (id: string) =>
  api<{ deleted: boolean }>(`/api/productions/${id}/delete`, { method: 'POST' });
export const getStylePresets = () => api<StylePreset[]>('/api/production/styles');
export const saveStylePreset = (displayName: string, description: string, style: ProductionStyle) =>
  api<StylePreset>('/api/production/styles', {
    method: 'POST',
    body: JSON.stringify({ display_name: displayName, description, style })
  });
export const deleteStylePreset = (presetId: string) =>
  api<{ deleted: boolean }>(`/api/production/styles/${presetId}/delete`, { method: 'POST' });
export const getBrandAssets = () => api<BrandAssetLibrary>('/api/branding/assets');
export const uploadBrandAsset = (kind: BrandAssetKind, displayName: string, dataBase64: string) =>
  api<BrandAsset>('/api/branding/assets', {
    method: 'POST',
    body: JSON.stringify({ kind, display_name: displayName, data_base64: dataBase64 })
  });
export const deleteBrandAsset = (id: string, force = false) =>
  api<{ deleted: boolean }>(`/api/branding/assets/${id}/delete?force=${force}`, { method: 'POST' });
export const brandAssetUrl = (id: string) => `${apiBase()}/api/branding/assets/${id}/media`;
export const previewVoice = (presetId: string) =>
  api<{ media_url: string }>('/api/production/voices/preview', {
    method: 'POST',
    body: JSON.stringify({ preset_id: presetId, text: 'KoalaBattle voice preview.', allow_paid: false })
  });
export const uploadVoiceReference = (preset: VoicePreset, audioBase64: string) =>
  api<VoicePreset>('/api/production/voices/reference', {
    method: 'POST',
    body: JSON.stringify({ preset, audio_base64: audioBase64 })
  });
export const saveVoicePool = (pool: VoicePool) =>
  api<VoicePool>('/api/production/voice-pools', {
    method: 'POST',
    body: JSON.stringify(pool)
  });
export const prepareProduction = (id: string, allowPaid = false) =>
  api<ProductionTimeline>(`/api/productions/${id}/prepare`, {
    method: 'POST',
    body: JSON.stringify({ force: false, allow_paid: allowPaid })
  });
export const directProduction = (id: string, command: string, clientId?: string) =>
  api<ProductionTimeline>(`/api/productions/${id}/director`, {
    method: 'POST',
    body: JSON.stringify({ command, client_id: clientId || null })
  });
export const getProductionSetup = async () => {
  const [profiles, voices, narratorProfiles, voicePools, personas] = await Promise.all([
    api<{ profiles: ProductionProfile[] }>('/api/production/profiles'),
    api<VoicePreset[]>('/api/production/voices'),
    api<{ profiles: NarratorProfile[] }>('/api/production/narrator-profiles'),
    api<VoicePool[]>('/api/production/voice-pools'),
    api<{ personas: VoicePersona[] }>('/api/production/personas')
  ]);
  return { profiles: profiles.profiles, voices, narratorProfiles: narratorProfiles.profiles, voicePools, personas: personas.personas };
};
export const getVideoSetup = async (matchId: string) => {
  const [presets, capabilities, jobs] = await Promise.all([
    api<VideoExportPreset[]>('/api/video/presets'),
    api<RendererCapabilities>('/api/video/capabilities'),
    api<VideoExportJob[]>(`/api/video/jobs?match_id=${encodeURIComponent(matchId)}`)
  ]);
  return { presets, capabilities, jobs };
};
export const getVideoPreflight = (productionId: string, backend: ExportBackend, renderEngine: RenderEngine = 'native') =>
  api<ExportPreflight>(`/api/productions/${productionId}/video-preflight?backend=${backend}&render_engine=${renderEngine}`);
export const createVideoExport = (
  productionId: string,
  backend: ExportBackend,
  presetId: string,
  outputName: string,
  encoder: string,
  renderEngine: RenderEngine = 'native'
) => api<VideoExportJob>('/api/video/jobs', {
  method: 'POST',
  body: JSON.stringify({ production_id: productionId, backend, preset_id: presetId, output_name: outputName || null, encoder, render_engine: renderEngine })
});
export const cancelVideoExport = (id: string) =>
  api<VideoExportJob>(`/api/video/jobs/${id}/cancel`, { method: 'POST' });
export const retryVideoExport = (id: string) =>
  api<VideoExportJob>(`/api/video/jobs/${id}/retry`, { method: 'POST' });
