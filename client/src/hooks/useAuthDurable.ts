import { useEffect, useState } from "react";
import { fetchAuthHealth } from "../api/auth";

/** null = still checking; true = SQLite/durable; false = ephemeral demo API */
export function useAuthDurable(): boolean | null {
  const [durable, setDurable] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchAuthHealth().then((health) => {
      if (!cancelled) {
        setDurable(health?.authDurable ?? true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return durable;
}
