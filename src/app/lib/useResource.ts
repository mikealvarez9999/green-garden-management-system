// =============================================================================
// src/app/lib/useResource.ts
//
// Module-level cache + React hook for shared, server-backed data.
//
// Why this exists:
//   The app previously lifted every entity array into App.tsx as
//   `useState(seed*)` and passed `setX` down through props. That worked with
//   mock data but does not scale once each module mutates the database
//   independently — sibling modules would not see each other's writes.
//
// Design:
//   • One cache entry per "channel" name (e.g. "inquiries", "projects").
//   • The first component to mount a channel triggers `fetcher()`.
//   • Subsequent mounts reuse the cached data and just subscribe.
//   • Mutators either replace the whole array (`refresh()` after a write)
//     or splice one row in/out, then notify subscribers synchronously.
//   • Subscriptions are wired with `useSyncExternalStore`, so React 18
//     batching + concurrent rendering behave correctly.
// =============================================================================

import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { asError, type QueryResult } from "./queries/_shared";
import { supabase } from "./supabase";

// ─── Channel registry ───────────────────────────────────────────────────────

type Listener = () => void;

type ChannelState<T> = {
  data: T;
  loading: boolean;
  error: string | null;
  /** Set true after the first successful fetch so we know hydration ran. */
  hydrated: boolean;
  /** In-flight fetches tracked so concurrent calls don't double-fetch. */
  inflight: Promise<void> | null;
};

type Channel<T> = {
  state: ChannelState<T>;
  listeners: Set<Listener>;
  fetcher: () => Promise<QueryResult<T>>;
};

const channels = new Map<string, Channel<unknown>>();
let authListenerInitialized = false;

function ensureAuthListener() {
  if (authListenerInitialized) return;
  authListenerInitialized = true;
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_IN" && session) {
      for (const ch of channels.values()) {
        const isEmptyPojo =
          ch.state.hydrated &&
          Array.isArray(ch.state.data) &&
          (ch.state.data as unknown[]).length === 0 &&
          !ch.state.error;
        if (isEmptyPojo) ch.state.hydrated = false;
        if (!ch.state.hydrated && !ch.state.inflight) {
          void hydrate(ch as Channel<unknown>);
        }
      }
    }
    if (event === "SIGNED_OUT") {
      for (const ch of channels.values()) {
        ch.state.data = [] as unknown as typeof ch.state.data;
        ch.state.hydrated = false;
        ch.state.error = null;
        ch.state.inflight = null;
        notify(ch as Channel<unknown>);
      }
    }
  });
}

function getOrCreateChannel<T>(
  key: string,
  fetcher: () => Promise<QueryResult<T>>,
): Channel<T> {
  ensureAuthListener();
  const existing = channels.get(key) as Channel<T> | undefined;
  if (existing) return existing;

  const channel: Channel<T> = {
    state: {
      data: [] as unknown as T,
      loading: false,
      error: null,
      hydrated: false,
      inflight: null,
    },
    listeners: new Set(),
    fetcher,
  };
  channels.set(key, channel as Channel<unknown>);
  return channel;
}

function notify<T>(channel: Channel<T>) {
  channel.listeners.forEach((l) => l());
}

async function hydrate<T>(channel: Channel<T>): Promise<void> {
  if (channel.state.inflight) return channel.state.inflight;
  channel.state.loading = true;
  notify(channel);

  const promise = channel
    .fetcher()
    .then((res) => {
      if (res.error) {
        channel.state.error = res.error.message;
      } else {
        channel.state.data = res.data as T;
        channel.state.error = null;
      }
      channel.state.hydrated = true;
    })
    .catch((e: unknown) => {
      channel.state.error = asError(e).message;
      channel.state.hydrated = true;
    })
    .finally(() => {
      channel.state.loading = false;
      channel.state.inflight = null;
      notify(channel);
    });

  channel.state.inflight = promise;
  return promise;
}

// ─── Public store API ───────────────────────────────────────────────────────

/**
 * Imperatively trigger a refetch from anywhere (event handler, effect, etc.).
 * Useful after a mutation completes so the UI reflects server truth.
 */
export async function refreshResource<T>(key: string): Promise<void> {
  const channel = channels.get(key) as Channel<T> | undefined;
  if (!channel) return;
  await hydrate(channel);
}

/**
 * Imperatively swap the cached array without a network round-trip.
 * Used by optimistic mutations that have already updated local state.
 */
export function setResourceData<T>(key: string, data: T): void {
  const channel = channels.get(key) as Channel<T> | undefined;
  if (!channel) return;
  channel.state.data = data;
  channel.state.hydrated = true;
  notify(channel);
}

/**
 * Pure local edit — apply `updater` to the cached array in-place semantics
 * (we always create a new array reference so React notices).
 */
export function mutateResource<T>(key: string, updater: (current: T) => T): void {
  const channel = channels.get(key) as Channel<T> | undefined;
  if (!channel) return;
  channel.state.data = updater(channel.state.data);
  notify(channel);
}

/**
 * Test/cleanup helper — drops every cached channel. Not used in production.
 */
export function _resetResourceCache(): void {
  channels.clear();
}

// ─── React hook ─────────────────────────────────────────────────────────────

export type ResourceState<T> = {
  data: T;
  loading: boolean;
  error: string | null;
  hydrated: boolean;
};

export type ResourceHandle<T> = ResourceState<T> & {
  refresh: () => Promise<void>;
  /** Apply a synchronous local edit + fire-and-forget refresh in background. */
  mutate: (updater: (current: T) => T) => void;
};

/**
 * Subscribe to a named, server-backed resource.
 *
 * @param key      Channel name, e.g. "inquiries". One cache entry per key.
 * @param fetcher  Async function returning `{ data, error }`. Called once
 *                 on first mount; cached thereafter.
 *
 * The hook is referentially stable across renders — `refresh` and `mutate`
 * are wrapped in `useCallback` with no deps.
 */
export function useResource<T>(
  key: string,
  fetcher: () => Promise<QueryResult<T>>,
): ResourceHandle<T> {
  // fetcher is allowed to be an inline arrow; keep a stable ref so we don't
  // re-create the channel when the parent re-renders.
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const channel = useMemo(
    () => getOrCreateChannel<T>(key, () => fetcherRef.current()),
    [key],
  );

  // useSyncExternalStore wants three stable callbacks.
  const subscribe = useCallback((listener: Listener) => {
    channel.listeners.add(listener);
    return () => {
      channel.listeners.delete(listener);
    };
  }, [channel]);

  const getSnapshot = useCallback(() => channel.state, [channel]);

  // getServerSnapshot is required for SSR; we render an empty shell there.
  const getServerSnapshot = useCallback(
    (): ChannelState<T> => ({
      data: [] as unknown as T,
      loading: true,
      error: null,
      hydrated: false,
      inflight: null,
    }),
    [],
  );

  useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  // Trigger hydration on first mount if not already done.
  // Defer hydration until authenticated to avoid caching RLS-empty arrays.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) return;
      // If we previously hydrated as anon with empty data, invalidate
      if (
        channel.state.hydrated &&
        Array.isArray(channel.state.data) &&
        (channel.state.data as unknown[]).length === 0 &&
        !channel.state.error
      ) {
        channel.state.hydrated = false;
      }
      if (!channel.state.hydrated && !channel.state.inflight) {
        void hydrate(channel);
      }
    });
  }, [channel]);

  const refresh = useCallback(() => hydrate(channel), [channel]);

  const mutate = useCallback(
    (updater: (current: T) => T) => mutateResource(key, updater),
    [key],
  );

  return {
    data: channel.state.data,
    loading: channel.state.loading,
    error: channel.state.error,
    hydrated: channel.state.hydrated,
    refresh,
    mutate,
  };
}
