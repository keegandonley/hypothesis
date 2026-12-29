import { describe, expect, it } from "vitest";
import { inspectAppLinks } from "@/lib/app-links";

function apple(entry: Record<string, unknown>): string {
  return JSON.stringify({ applinks: { details: [entry] } });
}

describe("mobile app links inspector", () => {
  it("applies the first legacy path rule, ignoring query and fragment", () => {
    const file = apple({
      appID: "A1B2C3.com.example",
      paths: ["NOT /x/?", "/x/*"],
    });

    expect(
      inspectAppLinks(file, "apple", "https://example.com/x/y?q=a#z").apps[0]
        .details,
    ).toContain("Rule 1 excludes");
    expect(
      inspectAppLinks(file, "apple", "https://example.com/x/yz").apps[0]
        .details,
    ).toContain("Rule 2 matches");
    expect(
      inspectAppLinks(file, "apple", "https://example.com/X/yz").apps[0]
        .details,
    ).toContain("No path rule");
  });

  it("supports modern path-only rules without silently ignoring unsupported earlier rules", () => {
    const file = apple({
      appIDs: ["A1.com.example"],
      components: [
        { "/": "/private/*", exclude: true },
        { "/": "/product/*", "?": { id: "*" } },
        { "/": "/*" },
      ],
    });

    expect(
      inspectAppLinks(file, "apple", "https://example.com/private/a").apps[0]
        .details,
    ).toContain("excludes");
    expect(
      inspectAppLinks(file, "apple", "https://example.com/product/a").apps[0]
        .details,
    ).toContain("Indeterminate at rule 2");
    expect(
      inspectAppLinks(file, "apple", "https://example.com/%41").apps[0].details,
    ).toContain("Indeterminate at rule 1");
    expect(() => inspectAppLinks(file, "apple", "javascript:alert(1)")).toThrow(
      /HTTP/,
    );
  });

  it("reports Android static membership and unsupported dynamic rules independently", () => {
    const relation = "delegate_permission/common.handle_all_urls";
    const target = {
      namespace: "android_app",
      package_name: "com.acme.app",
      sha256_cert_fingerprints: [Array<string>(32).fill("ab").join(":")],
    };
    const file = JSON.stringify([
      {
        relation: [relation],
        target,
        relation_extensions: {
          [relation]: { dynamic_app_link_components: [{ "/": "/" }] },
        },
      },
      {
        relation: [relation],
        target: { ...target, sha256_cert_fingerprints: ["too short"] },
      },
      { include: "https://example.com/another.json" },
    ]);
    const report = inspectAppLinks(file, "android");

    expect(report.apps).toHaveLength(1);
    expect(report.apps[0].details).toContain("not evaluated");
    expect(report.issues).toEqual([
      expect.stringContaining("fingerprints"),
      expect.stringContaining("no external files"),
    ]);
  });
});
