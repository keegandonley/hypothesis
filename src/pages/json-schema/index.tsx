import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { track } from "@vercel/analytics";
import {
  Button,
  PageLayout,
  Panel,
  PanelBody,
  PanelHeader,
} from "@/components/ui";
import { LocalTextEditor } from "@/components/ui/LocalTextEditor";
import { RelatedTools } from "@/components/RelatedTools";
import type {
  ValidationInput,
  ValidationResult,
} from "@/lib/json-schema-validation";
import { checkInputLength, errorText } from "@/lib/local-tool-input";
import { useDatasetExample } from "@/lib/useDatasetExample";
import styles from "@/styles/json-schema.module.css";
import ui from "@/styles/local-inspectors.module.css";

const example = {
  schema: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    required: ["name", "count"],
    properties: {
      name: { type: "string" },
      count: { type: "integer", minimum: 1 },
    },
  },
  payload: { name: "Sample", count: "2" },
};

const datasetSchema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  type: "array",
  items: {
    type: "object",
    required: ["atomic_number", "symbol", "name"],
    properties: {
      atomic_number: { type: "integer", minimum: 1 },
      symbol: { type: "string", pattern: "^[A-Z][a-z]?$" },
      name: { type: "string", minLength: 1 },
    },
  },
};

export default function JsonSchemaPage(): React.ReactNode {
  const [schema, setSchema] = useState("");
  const [payload, setPayload] = useState("");
  const [result, setResult] = useState<ValidationResult | null>(null);
  const [pending, setPending] = useState(false);
  const [attribution, setAttribution] = useState("");
  const stop = useRef<(() => void) | null>(null);
  const dataset = useDatasetExample();

  useEffect(() => () => stop.current?.(), []);

  function clearResult(): void {
    stop.current?.();
    setPending(false);
    setResult(null);
  }

  function setExample(
    inputSchema: unknown,
    inputPayload: unknown,
    credit = "",
  ): void {
    clearResult();
    setSchema(JSON.stringify(inputSchema, null, 2));
    setPayload(JSON.stringify(inputPayload, null, 2));
    setAttribution(credit);
  }

  function validate(): void {
    clearResult();
    dataset.cancel();
    try {
      checkInputLength(schema);
      checkInputLength(payload);
      const worker = new Worker(
        new URL("../../lib/json-schema.worker.ts", import.meta.url),
      );
      const timer = window.setTimeout(() => {
        finish({
          status: "error",
          message:
            "Validation timed out. Try a smaller document or a simpler schema.",
        });
      }, 5000);

      function cancel(): void {
        worker.terminate();
        window.clearTimeout(timer);
        stop.current = null;
      }

      stop.current = cancel;
      function finish(value: ValidationResult): void {
        if (stop.current !== cancel) {
          return;
        }

        cancel();
        setPending(false);
        setResult(value);
        if (
          value.status !== "error" &&
          !window.location.search &&
          !window.location.hash
        ) {
          track("JSON Schema Validation Completed");
        }
      }

      worker.onmessage = (event: MessageEvent<ValidationResult>) => {
        finish(event.data);
      };

      worker.onerror = () => {
        finish({
          status: "error",
          message: "The validation worker could not run in this browser.",
        });
      };

      const input: ValidationInput = { schema, payload };

      setPending(true);
      worker.postMessage(input);
    } catch (error) {
      stop.current?.();
      setPending(false);
      setResult({ status: "error", message: errorText(error) });
    }
  }

  return (
    <div className={styles.page}>
      <PageLayout
        metaTitle="JSON Schema Validator"
        metaDescription="Validate a JSON payload against a Draft 2020-12 schema in your browser. See errors by JSON Pointer without uploading either document."
        path="/json-schema"
        tagline="Check whether a JSON payload matches a Draft 2020-12 schema."
      >
        <RelatedTools
          items={[
            { href: "/pretty-print", label: "JSON formatter" },
            { href: "/json-diff", label: "JSON diff" },
            { href: "/json-yaml", label: "JSON ↔ YAML" },
            { href: "/csv-json", label: "CSV ↔ JSON" },
          ]}
        />
        <div className={ui.stack}>
          <div className={ui.toolbar}>
            <Button
              type="button"
              variant="primary"
              disabled={!schema.trim() || !payload.trim() || pending}
              onClick={validate}
            >
              {pending ? "Validating…" : "Validate"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                dataset.cancel();
                setExample(example.schema, example.payload);
              }}
            >
              Load example
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={dataset.pending}
              onClick={() =>
                dataset.load(({ attribution: credit, records }) => {
                  setExample(datasetSchema, records, credit);
                })
              }
            >
              {dataset.pending ? "Loading dataset…" : "Load dataset example"}
            </Button>
            <Button
              type="button"
              variant="reset"
              onClick={() => {
                dataset.cancel();
                clearResult();
                setSchema("");
                setPayload("");
                setAttribution("");
              }}
            >
              Clear
            </Button>
          </div>
          <p className={ui.note}>
            Paste or drop a file into either editor. Inputs stay in this tab;
            external schema references are not fetched.
          </p>
          {dataset.error && (
            <p role="alert" className={ui.warning}>
              {dataset.error}
            </p>
          )}
          {attribution && (
            <p className={ui.note}>
              {attribution}{" "}
              <Link className={ui.link} href="/docs/datasets">
                Dataset docs
              </Link>
            </p>
          )}
          <div className={ui.columns}>
            <LocalTextEditor
              label="JSON schema"
              value={schema}
              accept=".json,application/json"
              placeholder={'{ "type": "object" }'}
              onChange={(value) => {
                dataset.cancel();
                clearResult();
                setSchema(value);
              }}
            />
            <LocalTextEditor
              label="JSON payload"
              value={payload}
              accept=".json,application/json"
              placeholder={'{ "name": "Sample" }'}
              onChange={(value) => {
                dataset.cancel();
                clearResult();
                setPayload(value);
              }}
            />
          </div>
          <div aria-live="polite" aria-busy={pending}>
            {result && (
              <Panel>
                <PanelHeader label="Validation result" />
                <PanelBody>
                  {result.status === "valid" && (
                    <p className={ui.heading}>
                      Valid — the payload matches the schema.
                    </p>
                  )}
                  {result.status === "error" && (
                    <p className={ui.warning}>{result.message}</p>
                  )}
                  {result.status === "invalid" && (
                    <>
                      <p className={ui.heading}>
                        Invalid — {result.total} validation{" "}
                        {result.total === 1 ? "issue" : "issues"}.
                      </p>
                      <ul className={ui.list}>
                        {result.issues.map(({ pointer, message }, index) => (
                          <li key={index}>
                            <code>{pointer || "(root)"}</code> — {message}
                          </li>
                        ))}
                      </ul>
                      {result.total > result.issues.length && (
                        <p className={ui.note}>
                          Showing the first {result.issues.length} issues.
                        </p>
                      )}
                    </>
                  )}
                </PanelBody>
              </Panel>
            )}
          </div>
        </div>
      </PageLayout>
    </div>
  );
}
