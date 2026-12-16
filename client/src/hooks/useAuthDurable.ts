import { useEffect, useState } from "react";
import { fetchAuthHealth, type AuthHealth } from "../api/auth";

export function useAuthHealth(): AuthHealth | null {
  const [health, setHealth] = useState<AuthHealth | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchAuthHealth().then((result) => {
      if (!cancelled) {
        setHealth(result ?? { authDurable: true });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return health;
}

export function useAuthDurable(): boolean | null {
  const health = useAuthHealth();
  return health ? health.authDurable : null;
}
