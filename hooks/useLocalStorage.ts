"use client";

import { useEffect, useRef, useState } from "react";
import { getLocalStorageItem, setLocalStorageItem } from "@/lib/localStorage";

export function useLocalStorage<T>(key: string, initialValue: T) {
  const initialRef = useRef(initialValue);
  const [value, setValue] = useState<T>(initialValue);
  const [hasLoaded, setHasLoaded] = useState(false);

  useEffect(() => {
    setValue(getLocalStorageItem<T>(key, initialRef.current));
    setHasLoaded(true);
  }, [key]);

  // Another tab of the same browser changed this key. Without this, a tab with
  // an old copy writes it back on its next change and undoes, for example, a
  // deletion made elsewhere. Writing back the same value fires no new event.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) {
        setValue(getLocalStorageItem<T>(key, initialRef.current));
      }
    };

    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [key]);

  useEffect(() => {
    if (!hasLoaded) {
      return;
    }

    setLocalStorageItem(key, value);
  }, [hasLoaded, key, value]);

  return [value, setValue, hasLoaded] as const;
}
