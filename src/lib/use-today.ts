import { useEffect, useState } from "react";
import { format } from "date-fns";

function todayKey(): string {
  return format(new Date(), "yyyy-MM-dd");
}

/**
 * Today's local date as `yyyy-MM-dd`. It changes after midnight, including when
 * an installed app that was left open overnight comes back to the foreground,
 * so pass it as a `useLiveQuery` dependency for anything that depends on "today".
 */
export function useToday(): string {
  const [today, setToday] = useState(todayKey);

  useEffect(() => {
    const refresh = () => setToday(todayKey());
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  return today;
}
