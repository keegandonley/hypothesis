import { useState } from "react";
import Link from "next/link";
import {
  Button,
  CopyButton,
  PageLayout,
  Panel,
  PanelBody,
  PanelHeader,
} from "@/components/ui";
import { LocalTextEditor } from "@/components/ui/LocalTextEditor";
import { RelatedTools } from "@/components/RelatedTools";
import {
  csvToJson,
  jsonToCsv,
  type Conversion,
  type Delimiter,
} from "@/lib/csv-json";
import { errorText } from "@/lib/local-tool-input";
import { useDatasetExample } from "@/lib/useDatasetExample";
import styles from "@/styles/csv-json.module.css";
import ui from "@/styles/local-inspectors.module.css";

const delimiters: Record<Delimiter, string> = {
  ",": "Comma",
  ";": "Semicolon",
  "\t": "Tab",
  "|": "Pipe",
};
const csvExample = 'id,name,active\n00123,"Chen, Sam",true\n00456,Lee,false';
const jsonExample = JSON.stringify(
  [{ id: "00123", name: "Chen, Sam", active: true }],
  null,
  2,
);

function download(text: string, json: boolean): void {
  const blob = new Blob([text], {
    type: json ? "application/json" : "text/csv;charset=utf-8",
  });
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = href;
  link.download = json ? "converted.json" : "converted.csv";
  link.click();
  window.setTimeout(() => {
    URL.revokeObjectURL(href);
  }, 1000);
}

export default function CsvJsonPage(): React.ReactNode {
  const [fromCsv, setFromCsv] = useState(true);
  const [drafts, setDrafts] = useState({
    csv: { input: "", attribution: "" },
    json: { input: "", attribution: "" },
  });
  const direction = fromCsv ? "csv" : "json";
  const { input, attribution } = drafts[direction];
  const [delimiter, setDelimiter] = useState<Delimiter | "">("");
  const [header, setHeader] = useState(true);
  const [protect, setProtect] = useState(true);
  const [result, setResult] = useState<Conversion | null>(null);
  const [error, setError] = useState("");
  const dataset = useDatasetExample();

  function clearResult(): void {
    setResult(null);
    setError("");
  }

  function updateDraft(
    key: "csv" | "json",
    value: string,
    credit: string,
  ): void {
    setDrafts((previous) => ({
      ...previous,
      [key]: { input: value, attribution: credit },
    }));
  }

  function changeDirection(csv: boolean): void {
    if (fromCsv === csv) {
      return;
    }

    dataset.cancel();
    clearResult();
    setFromCsv(csv);
  }

  function convert(): void {
    dataset.cancel();
    clearResult();
    try {
      setResult(
        fromCsv
          ? csvToJson(input, delimiter, header)
          : jsonToCsv(input, delimiter || ",", header, protect),
      );
    } catch (convertError) {
      setError(errorText(convertError));
    }
  }

  return (
    <div className={styles.page}>
      <PageLayout
        metaTitle="CSV ↔ JSON Converter"
        metaDescription="Convert CSV to JSON or JSON to CSV locally. Choose a delimiter, preserve leading zeros, preview rows, and download the result."
        path="/csv-json"
        tagline="Convert tabular data without uploading it."
      >
        <RelatedTools
          items={[
            { href: "/json-schema", label: "JSON Schema validator" },
            { href: "/pretty-print", label: "JSON formatter" },
          ]}
        />
        <div className={ui.stack}>
          <div
            className={ui.toolbar}
            role="group"
            aria-label="Conversion direction"
          >
            <Button
              type="button"
              variant="tab"
              active={fromCsv}
              aria-pressed={fromCsv}
              onClick={() => {
                changeDirection(true);
              }}
            >
              CSV → JSON
            </Button>
            <Button
              type="button"
              variant="tab"
              active={!fromCsv}
              aria-pressed={!fromCsv}
              onClick={() => {
                changeDirection(false);
              }}
            >
              JSON → CSV
            </Button>
          </div>
          <div className={ui.toolbar}>
            <label className={ui.labelInline}>
              Delimiter
              <select
                className={ui.field}
                value={fromCsv ? delimiter : delimiter || ","}
                onChange={(event) => {
                  clearResult();
                  setDelimiter(event.target.value as Delimiter | "");
                }}
              >
                {fromCsv && <option value="">Auto-detect</option>}
                {Object.entries(delimiters).map(([value, name]) => (
                  <option key={value} value={value}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label className={ui.labelInline}>
              <input
                type="checkbox"
                checked={header}
                onChange={(event) => {
                  clearResult();
                  setHeader(event.target.checked);
                }}
              />{" "}
              {fromCsv ? "First row is a header" : "Write a header row"}
            </label>
            {!fromCsv && (
              <label className={ui.labelInline}>
                <input
                  type="checkbox"
                  checked={protect}
                  onChange={(event) => {
                    clearResult();
                    setProtect(event.target.checked);
                  }}
                />{" "}
                Escape spreadsheet formulas
              </label>
            )}
          </div>
          <p className={ui.note}>
            {fromCsv
              ? "CSV values stay strings, including leading zeros and empty cells."
              : "Use a JSON array of objects or same-width row arrays. Missing fields and null become empty cells."}{" "}
            No type inference is applied.
          </p>
          <LocalTextEditor
            key={String(fromCsv)}
            label={fromCsv ? "CSV input" : "JSON input"}
            value={input}
            accept={
              fromCsv
                ? ".csv,.tsv,text/csv,text/tab-separated-values,text/plain"
                : ".json,application/json"
            }
            placeholder={fromCsv ? csvExample : jsonExample}
            onChange={(value) => {
              dataset.cancel();
              clearResult();
              updateDraft(direction, value, attribution);
            }}
          />
          <div className={ui.toolbar}>
            <Button
              type="button"
              variant="primary"
              disabled={!input.length}
              onClick={convert}
            >
              Convert
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                dataset.cancel();
                clearResult();
                setDelimiter(fromCsv ? "" : ",");
                setHeader(true);
                setProtect(true);
                updateDraft(direction, fromCsv ? csvExample : jsonExample, "");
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
                  clearResult();
                  updateDraft("json", JSON.stringify(records, null, 2), credit);
                  setFromCsv(false);
                  setDelimiter(",");
                  setHeader(true);
                  setProtect(true);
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
                updateDraft(direction, "", "");
              }}
            >
              Clear
            </Button>
          </div>
          {(error || dataset.error) && (
            <p role="alert" className={ui.warning}>
              {error || dataset.error}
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
          {result && (
            <Panel>
              <PanelHeader label={fromCsv ? "JSON output" : "CSV output"}>
                <CopyButton value={result.text} size="xs" />
                <Button
                  type="button"
                  size="xs"
                  onClick={() => {
                    download(result.text, fromCsv);
                  }}
                >
                  Download
                </Button>
              </PanelHeader>
              <PanelBody>
                <p className={ui.heading} role="status">
                  {result.rowCount} data{" "}
                  {result.rowCount === 1 ? "row" : "rows"} ·{" "}
                  {result.columns.length}{" "}
                  {result.columns.length === 1 ? "column" : "columns"} ·{" "}
                  {delimiters[result.delimiter]} delimiter
                </p>
                <div
                  className={styles.preview}
                  tabIndex={0}
                  role="region"
                  aria-label="Table preview"
                >
                  <table>
                    <thead>
                      <tr>
                        {result.columns.slice(0, 24).map((column, index) => (
                          <th scope="col" key={index}>
                            {column.slice(0, 250)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {result.preview.map((row, index) => (
                        <tr key={index}>
                          {row.slice(0, 24).map((cell, column) => (
                            <td key={column}>
                              {cell.slice(0, 250)}
                              {cell.length > 250 ? "…" : ""}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {(result.rowCount > 8 || result.columns.length > 24) && (
                  <p className={ui.note}>
                    Preview shows up to 8 rows and 24 columns.
                  </p>
                )}
                <details className={ui.details}>
                  <summary>
                    Raw output
                    {result.text.length > 16_000
                      ? " (first 16,000 characters)"
                      : ""}
                  </summary>
                  <pre className={ui.pre}>{result.text.slice(0, 16_000)}</pre>
                </details>
              </PanelBody>
            </Panel>
          )}
        </div>
      </PageLayout>
    </div>
  );
}
