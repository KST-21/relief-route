"use client";

import { useSyncExternalStore } from "react";

/**
 * The viewer's time-zone preference, stored per browser.
 *
 * "auto" follows the browser's own time zone; any other value is an IANA
 * zone name such as "Asia/Yangon". The server cannot know the viewer's
 * zone, so server-rendered HTML uses UTC and the client switches to the
 * preferred zone right after hydration.
 */
export const AUTO_TIME_ZONE = "auto";
export const SERVER_TIME_ZONE = "UTC";

const STORAGE_KEY = "reliefroute:time-zone";
const CHANGE_EVENT = "reliefroute:time-zone-change";

export const getBrowserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || SERVER_TIME_ZONE;

export const isValidTimeZone = (zone: string) => {
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};

const readPreference = () => {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored && (stored === AUTO_TIME_ZONE || isValidTimeZone(stored)) ? stored : AUTO_TIME_ZONE;
  } catch {
    return AUTO_TIME_ZONE;
  }
};

export const setTimeZonePreference = (zone: string) => {
  try {
    if (zone === AUTO_TIME_ZONE) window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, zone);
  } catch {
    // Storage unavailable (private mode): the choice lasts for this page only.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
};

const subscribe = (onChange: () => void) => {
  const onStorage = (event: StorageEvent) => event.key === STORAGE_KEY && onChange();
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
};

/** The stored preference ("auto" or a zone name); null during server render. */
export const useTimeZonePreference = () => useSyncExternalStore(subscribe, readPreference, () => null);

/** The zone dates should be shown in right now. */
export const useTimeZone = () => {
  const preference = useTimeZonePreference();
  if (preference === null) return SERVER_TIME_ZONE;
  return preference === AUTO_TIME_ZONE ? getBrowserTimeZone() : preference;
};
