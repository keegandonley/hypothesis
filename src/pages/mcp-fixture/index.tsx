import { useState } from "react";
import {
  Button,
  PageLayout,
  Panel,
  PanelBody,
  PanelHeader,
} from "@/components/ui";
import { LocalTextEditor } from "@/components/ui/LocalTextEditor";
import { RelatedTools } from "@/components/RelatedTools";
import { inspectFixture, type FixtureReport } from "@/lib/mcp-fixture";
import { errorText } from "@/lib/local-tool-input";
import styles from "@/styles/mcp-fixture.module.css";
import ui from "@/styles/local-inspectors.module.css";

const EXAMPLE = [
  { jsonrpc: "2.0", id: 1, method: "tools/list" },
  {
    jsonrpc: "2.0",
    id: 1,
    result: {
      tools: [
        {
          name: "lookup_element",
          description: "Look up an element by its chemical symbol.",
          inputSchema: {
            type: "object",
            properties: { symbol: { type: "string" } },
            required: ["symbol"],
          },
          outputSchema: {
            type: "object",
            properties: { atomic_number: { type: "integer" } },
          },
        },
      ],
    },
  },
];

function JsonPreview({ value }: { value: unknown }): React.ReactNode {
  const depth = new WeakMap<object, number>();
  const text =
    JSON.stringify(
      value,
      function (this: object, _key: string, node: unknown): unknown {
        if (typeof node === "object" && node !== null) {
          const level = (depth.get(this) ?? -1) + 1;

          if (level >= 18) {
            return "[nested preview omitted]";
          }

          depth.set(node, level);
        }

        return node;
      },
      2,
    ) ?? "";

  return (
    <pre className={ui.pre}>
      {text.length > 16_000
        ? `${text.slice(0, 16_000)}\n… preview truncated`
        : text}
    </pre>
  );
}

export default function McpFixturePage(): React.ReactNode {
  const [input, setInput] = useState("");
  const [result, setResult] = useState<FixtureReport | null>(null);
  const [error, setError] = useState("");

  function changeInput(value: string): void {
    setInput(value);
    setResult(null);
    setError("");
  }

  return (
    <div className={styles.page}>
      <PageLayout
        metaTitle="MCP Fixture Inspector"
        metaDescription="Inspect recorded MCP JSON-RPC messages, tools/list fixtures, and input/output schemas locally. No live server connection."
        path="/mcp-fixture"
        tagline="Read MCP tool definitions and recorded JSON-RPC messages without connecting to a server."
      >
        <RelatedTools
          items={[
            { href: "/docs/mcp", label: "Hypothesis MCP docs" },
            { href: "/json-schema", label: "JSON Schema validator" },
            { href: "/docs/datasets", label: "Sample datasets" },
          ]}
        />
        <div className={ui.stack}>
          <p className={ui.note}>
            Paste a single message, JSON array, JSON Lines recording, or
            standalone tools/list result. This inspector does not call tools,
            run schemas, or save pasted fixtures.
          </p>
          <LocalTextEditor
            label="Recorded fixture"
            accept=".json,.jsonl,.ndjson,application/json,text/plain"
            value={input}
            onChange={changeInput}
          />
          <div className={ui.toolbar}>
            <Button
              variant="primary"
              type="button"
              disabled={!input.trim()}
              onClick={() => {
                setResult(null);
                setError("");
                try {
                  setResult(inspectFixture(input));
                } catch (inspectError) {
                  setError(errorText(inspectError));
                }
              }}
            >
              Inspect fixture
            </Button>
            <Button
              variant="ghost"
              type="button"
              onClick={() => {
                changeInput(JSON.stringify(EXAMPLE, null, 2));
              }}
            >
              Load example
            </Button>
            <Button
              variant="reset"
              type="button"
              onClick={() => {
                changeInput("");
              }}
            >
              Clear
            </Button>
          </div>
          {error && (
            <p role="alert" className={ui.warning}>
              {error}
            </p>
          )}
          {result && (
            <>
              <p role="status" className={ui.heading}>
                {result.messages.length === result.total
                  ? result.total
                  : `Showing ${result.messages.length} of ${result.total}`}{" "}
                {result.total === 1 ? "message" : "messages"}
              </p>
              {result.messages.map((message, index) => (
                <Panel key={index}>
                  <PanelHeader
                    label={`Message ${index + 1} · ${message.kind}`}
                  />
                  <PanelBody>
                    <p className={ui.heading}>{message.label}</p>
                    {message.warnings.length > 0 && (
                      <ul className={ui.list}>
                        {message.warnings.map((warning, i) => (
                          <li key={i}>{warning}</li>
                        ))}
                      </ul>
                    )}
                    {message.hasToolList && message.tools.length === 0 && (
                      <p className={ui.note}>No tool definitions to display.</p>
                    )}
                    {message.tools.map(
                      ({ name, description, inputSchema, outputSchema }, i) => (
                        <details key={i} className={ui.details}>
                          <summary>{name}</summary>
                          {description && (
                            <p className={ui.note}>{description}</p>
                          )}
                          <p className={ui.heading}>Input schema</p>
                          {inputSchema ? (
                            <JsonPreview value={inputSchema} />
                          ) : (
                            <p className={ui.note}>Not available.</p>
                          )}
                          {outputSchema && (
                            <>
                              <p className={ui.heading}>Output schema</p>
                              <JsonPreview value={outputSchema} />
                            </>
                          )}
                        </details>
                      ),
                    )}
                    <details className={ui.details}>
                      <summary>Raw message</summary>
                      <JsonPreview value={message.body} />
                    </details>
                  </PanelBody>
                </Panel>
              ))}
            </>
          )}
        </div>
      </PageLayout>
    </div>
  );
}
