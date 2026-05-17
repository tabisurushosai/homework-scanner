/**
 * Premium Gate (T031)
 * Manages trial start timestamp and premium / trial state.
 * Pure helpers (isPremiumState, isTrialActive, trialDaysRemaining) are chrome-free and testable.
 */

import { getStorage, setStorage } from './storage.ts';

export const TRIAL_DAYS = 7;
export const TRIAL_MS = TRIAL_DAYS * 24 * 60 * 60 * 1000;

export interface PremiumState {
  trial_start_ts?: number;
  premium_unlocked?: boolean;
}

export interface PremiumStatus {
  isPremium: boolean;
  isTrial: boolean;
  trialDaysRemaining: number;
  trialStartTs?: number;
}

/**
 * Pure: returns true if user has fully unlocked premium.
 */
export function isPremiumState(state: PremiumState): boolean {
  return state.premium_unlocked === true;
}

/**
 * Pure: returns true if the trial window is currently open.
 */
export function isTrialActive(state: PremiumState, now: number = Date.now()): boolean {
  if (state.premium_unlocked === true) return false;
  if (typeof state.trial_start_ts !== 'number') return false;
  return now - state.trial_start_ts < TRIAL_MS;
}

/**
 * Pure: whole days remaining in the trial (0 if expired / not started).
 */
export function trialDaysRemaining(state: PremiumState, now: number = Date.now()): number {
  if (typeof state.trial_start_ts !== 'number') return 0;
  const elapsed = now - state.trial_start_ts;
  if (elapsed < 0) return TRIAL_DAYS;
  const remainingMs = TRIAL_MS - elapsed;
  if (remainingMs <= 0) return 0;
  return Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
}

/**
 * Pure: combined status snapshot.
 */
export function evaluatePremium(state: PremiumState, now: number = Date.now()): PremiumStatus {
  const isPremium = isPremiumState(state);
  const isTrial = !isPremium && isTrialActive(state, now);
  return {
    isPremium,
    isTrial,
    trialDaysRemaining: trialDaysRemaining(state, now),
    trialStartTs: state.trial_start_ts,
  };
}

/**
 * Pure: a feature is unlocked if the user is premium or in active trial.
 */
export function isFeatureUnlocked(state: PremiumState, now: number = Date.now()): boolean {
  return isPremiumState(state) || isTrialActive(state, now);
}

/**
 * Read premium-related fields from chrome.storage.local.
 */
export async function loadPremiumState(): Promise<PremiumState> {
  const [trial_start_ts, premium_unlocked] = await Promise.all([
    getStorage('trial_start_ts'),
    getStorage('premium_unlocked'),
  ]);
  return { trial_start_ts, premium_unlocked };
}

/**
 * Start the trial if it has never been started. Idempotent.
 */
export async function ensureTrialStarted(now: number = Date.now()): Promise<number> {
  const existing = await getStorage('trial_start_ts');
  if (typeof existing === 'number') return existing;
  await setStorage({ trial_start_ts: now });
  return now;
}

/**
 * Mark premium as unlocked (called after successful purchase).
 */
export async function unlockPremium(): Promise<void> {
  await setStorage({ premium_unlocked: true });
}

/**
 * Convenience: load state and evaluate in one call.
 */
export async function getPremiumStatus(now: number = Date.now()): Promise<PremiumStatus> {
  const state = await loadPremiumState();
  return evaluatePremium(state, now);
}
