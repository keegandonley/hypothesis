import { useEffect, useRef, useState } from "react";
import { loadDatasetExample } from "./dataset-tool-example";
import { errorText } from "./local-tool-input";

type Example = Awaited<ReturnType<typeof loadDatasetExample>>;

export function useDatasetExample(): {
  load: (apply: (example: Example) => void) => Promise<void>;
  cancel: () => void;
  pending: boolean;
  error: string;
} {
  const controller = useRef<AbortController | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => controller.current?.abort(), []);

  function cancel(): void {
    controller.current?.abort();
    controller.current = null;
    setPending(false);
    setError("");
  }

  async function load(apply: (example: Example) => void): Promise<void> {
    cancel();
    const request = new AbortController();

    controller.current = request;
    setPending(true);
    try {
      const example = await loadDatasetExample(request.signal);

      if (!request.signal.aborted) {
        apply(example);
      }
    } catch (loadError) {
      if (!request.signal.aborted) {
        setError(errorText(loadError));
      }
    } finally {
      if (!request.signal.aborted) {
        controller.current = null;
        setPending(false);
      }
    }
  }

  return { load, cancel, pending, error };
}
