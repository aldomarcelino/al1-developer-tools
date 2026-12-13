import { useEffect, useState } from "react";

type Result<T> = { attempt: number; request: Request<T> } & (
  { data: T; error?: never } | { data?: never; error: unknown }
);
type Request<T> = (signal: AbortSignal) => Promise<T>;

export function useHolidayRequest<T>(request: Request<T> | null, delay = 0) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T>>();

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      request(controller.signal).then(
        (data) => {
          if (!controller.signal.aborted) setResult({ attempt, request, data });
        },
        (error: unknown) => {
          if (!controller.signal.aborted) setResult({ attempt, request, error });
        }
      );
    }, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [request, attempt, delay]);

  const current =
    result?.request === request && result.attempt === attempt ? result : undefined;
  return {
    data: current?.data,
    error: current?.error,
    loading: request !== null && !current,
    retry: () => setAttempt((value) => value + 1),
  };
}
