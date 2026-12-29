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
import {
  inspectAppLinks,
  type AssociationReport,
  type LinkPlatform,
} from "@/lib/app-links";
import { errorText } from "@/lib/local-tool-input";
import styles from "@/styles/app-links.module.css";
import ui from "@/styles/local-inspectors.module.css";

const EXAMPLES = {
  apple: {
    applinks: {
      details: [
        {
          appIDs: ["ABCDE12345.com.example.app"],
          components: [
            { "/": "/products/preview/*", exclude: true },
            { "/": "/products/*" },
          ],
        },
      ],
    },
  },
  android: [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: "com.example.app",
        sha256_cert_fingerprints: [
          Array.from({ length: 32 }, (_, index) =>
            index.toString(16).padStart(2, "0").toUpperCase(),
          ).join(":"),
        ],
      },
    },
  ],
};

export default function AppLinksPage(): React.ReactNode {
  const [platform, setPlatform] = useState<LinkPlatform>("apple");
  const [inputs, setInputs] = useState({ apple: "", android: "" });
  const [url, setUrl] = useState("");
  const [result, setResult] = useState<AssociationReport | null>(null);
  const [error, setError] = useState("");
  const fileName =
    platform === "apple" ? "apple-app-site-association" : "assetlinks.json";

  function clearResult(): void {
    setResult(null);
    setError("");
  }

  function updateInput(value: string): void {
    clearResult();
    setInputs((old) => ({ ...old, [platform]: value }));
  }

  return (
    <div className={styles.page}>
      <PageLayout
        metaTitle="Mobile App Links Inspector"
        metaDescription="Inspect Apple Universal Links and Android Digital Asset Links association files locally. Preview supported AASA path rules without fetching your site."
        path="/app-links"
        tagline="Check the association files behind iOS Universal Links and Android App Links."
      >
        <RelatedTools
          items={[
            { href: "/push-test", label: "Push test" },
            { href: "/references/ios-url-schemes", label: "iOS URL schemes" },
          ]}
        />
        <div className={ui.stack}>
          <div className={ui.toolbar} role="group" aria-label="Platform">
            <Button
              type="button"
              variant="tab"
              active={platform === "apple"}
              aria-pressed={platform === "apple"}
              onClick={() => {
                clearResult();
                setPlatform("apple");
              }}
            >
              Apple universal links
            </Button>
            <Button
              type="button"
              variant="tab"
              active={platform === "android"}
              aria-pressed={platform === "android"}
              onClick={() => {
                clearResult();
                setPlatform("android");
              }}
            >
              Android app links
            </Button>
          </div>
          <p className={ui.note}>
            {platform === "apple"
              ? "Checks modern path-only components and legacy paths. Query, fragment, and encoding options are not evaluated."
              : "Checks Android statements that declare handle_all_urls. It does not evaluate app manifest or dynamic URL rules."}{" "}
            No hosting, certificate, or on-device verification is performed.
          </p>
          <LocalTextEditor
            label={fileName}
            accept={
              platform === "android" ? ".json,application/json" : undefined
            }
            value={inputs[platform]}
            onChange={updateInput}
            key={platform}
          />
          {platform === "apple" && (
            <label className={ui.label}>
              Sample URL (optional)
              <input
                className={ui.field}
                type="url"
                placeholder="https://example.com/products/42"
                value={url}
                onChange={(event) => {
                  clearResult();
                  setUrl(event.target.value);
                }}
              />
            </label>
          )}
          <div className={ui.toolbar}>
            <Button
              type="button"
              variant="primary"
              disabled={!inputs[platform].trim()}
              onClick={() => {
                clearResult();
                try {
                  setResult(inspectAppLinks(inputs[platform], platform, url));
                } catch (inspectError) {
                  setError(errorText(inspectError));
                }
              }}
            >
              Inspect file
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                updateInput(JSON.stringify(EXAMPLES[platform], null, 2));
                if (platform === "apple") {
                  setUrl("https://example.com/products/42");
                }
              }}
            >
              Load example
            </Button>
            <Button
              type="button"
              variant="reset"
              onClick={() => {
                updateInput("");
                if (platform === "apple") {
                  setUrl("");
                }
              }}
            >
              Clear
            </Button>
          </div>
          {error && (
            <p className={ui.warning} role="alert">
              {error}
            </p>
          )}
          <div aria-live="polite">
            {result && (
              <Panel>
                <PanelHeader label="Association report" />
                <PanelBody>
                  <p className={ui.heading}>
                    {result.apps.length}{" "}
                    {result.apps.length === 1
                      ? "association entry"
                      : "association entries"}
                    , {result.issues.length}{" "}
                    {result.issues.length === 1 ? "note" : "notes"}
                  </p>
                  {result.issues.length > 0 && (
                    <ul className={ui.list}>
                      {result.issues.slice(0, 50).map((issue) => (
                        <li key={issue}>{issue}</li>
                      ))}
                      {result.issues.length > 50 && (
                        <li>Showing the first 50 notes.</li>
                      )}
                    </ul>
                  )}
                  {result.apps
                    .slice(0, 100)
                    .map(({ index, ids, details, fingerprints }) => (
                      <div key={index} className={ui.details}>
                        <p className={ui.heading}>{ids.join(", ")}</p>
                        <p className={ui.note}>{details}</p>
                        {fingerprints && (
                          <details className={ui.details}>
                            <summary>
                              SHA-256 fingerprints ({fingerprints.length})
                            </summary>
                            <pre className={ui.pre}>
                              {fingerprints.join("\n")}
                            </pre>
                          </details>
                        )}
                      </div>
                    ))}
                  {result.apps.length > 100 && (
                    <p className={ui.note}>
                      Showing the first 100 association entries.
                    </p>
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
