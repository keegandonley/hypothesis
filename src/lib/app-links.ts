import { isRecord, isStringList, parseLocalJson } from "./local-tool-input";

export type LinkPlatform = "apple" | "android";
export interface AppAssociation {
  index: number;
  ids: string[];
  details: string;
  fingerprints?: string[];
}
export interface AssociationReport {
  apps: AppAssociation[];
  issues: string[];
}

const HANDLE_URLS = "delegate_permission/common.handle_all_urls";
const FINGERPRINT = /^(?:[a-f\d]{2}:){31}[a-f\d]{2}$/i;
const PACKAGE = /^[a-z][\w]*(?:\.[a-z][\w]*)+$/i;
const APP_ID = /^[\w-]+\.[\w.-]+$/;

// Match only the two documented glob metacharacters. Avoid compiling
// user-controlled patterns to regexes on the UI thread.
function globMatches(
  pattern: string,
  value: string,
  budget: { remaining: number },
): boolean | null {
  let p = 0;
  let v = 0;
  let star = -1;
  let retry = 0;

  while (v < value.length) {
    if (budget.remaining-- <= 0) {
      return null;
    }

    if (pattern[p] === "*") {
      star = p++;
      retry = v;
    } else if (pattern[p] === "?" || pattern[p] === value[v]) {
      p++;
      v++;
    } else if (star !== -1) {
      p = star + 1;
      v = ++retry;
    } else {
      return false;
    }
  }

  while (pattern[p] === "*") {
    p++;
  }

  return p === pattern.length;
}

type Rule = { path: string; exclude: boolean } | null;

function appleRule(entry: unknown, modern: boolean): Rule {
  if (!modern) {
    if (typeof entry !== "string" || !entry) {
      return null;
    }

    return {
      path: entry.replace(/^NOT /, ""),
      exclude: entry.startsWith("NOT "),
    };
  }

  if (
    !isRecord(entry) ||
    Object.keys(entry).some(
      (key) => !["/", "exclude", "comment"].includes(key),
    ) ||
    (entry["/"] !== undefined && typeof entry["/"] !== "string") ||
    (entry.exclude !== undefined && typeof entry.exclude !== "boolean")
  ) {
    return null;
  }

  return {
    path: typeof entry["/"] === "string" ? entry["/"] : "*",
    exclude: entry.exclude === true,
  };
}

function readPath(value: string): string {
  if (value.length > 2048 || !/^https?:\/\//i.test(value.trim())) {
    throw new Error(
      "Enter an absolute HTTP or HTTPS URL up to 2,048 characters.",
    );
  }

  try {
    const url = new URL(value.trim());

    if (url.username || url.password) {
      throw new Error("User info is not supported.");
    }

    return url.pathname;
  } catch {
    throw new Error("Enter a valid HTTP or HTTPS URL without credentials.");
  }
}

function inspectApple(value: unknown, path: string | null): AssociationReport {
  if (
    !isRecord(value) ||
    !isRecord(value.applinks) ||
    !Array.isArray(value.applinks.details)
  ) {
    throw new Error("Expected an AASA object with an applinks.details array.");
  }

  const issues: string[] = [];
  const apps: AppAssociation[] = [];
  const entries: unknown[] = value.applinks.details;
  const budget = { remaining: 500_000 };

  entries.forEach((entry, index) => {
    const location = `applinks.details[${index}]`;

    if (!isRecord(entry)) {
      issues.push(`${location} must be an object.`);

      return;
    }

    const modern = entry.appIDs !== undefined || entry.components !== undefined;
    const ids = modern ? entry.appIDs : [entry.appID];
    const rawRules = modern ? entry.components : entry.paths;

    if (
      !isStringList(ids) ||
      ids.length === 0 ||
      !ids.every((id) => APP_ID.test(id)) ||
      !Array.isArray(rawRules) ||
      rawRules.length === 0 ||
      (modern && (entry.appID !== undefined || entry.paths !== undefined))
    ) {
      issues.push(
        `${location} needs appIDs + components, or legacy appID + paths. Do not mix formats.`,
      );

      return;
    }

    const rules = (rawRules as unknown[]).map((rule) => {
      const parsed = appleRule(rule, modern);

      return parsed && parsed.path.length <= 2048 ? parsed : null;
    });

    if (rules.includes(null)) {
      issues.push(
        `${location} has unsupported or malformed rules. Preview supports path-only rules up to 2,048 characters.`,
      );
    }

    let details = `${rules.length} ordered ${modern ? "component" : "path"} rule(s).`;

    if (path !== null) {
      details = "No path rule matched.";
      // Bound preview work even when a document has many long patterns.
      const previewLimit = 128;

      for (const [i, rule] of rules.slice(0, previewLimit).entries()) {
        if (!rule || /[^\x20-\x7e]/.test(rule.path) || path.includes("%")) {
          details = `Indeterminate at rule ${i + 1}: unsupported rule or encoded/non-ASCII path.`;
          break;
        }

        const match = globMatches(rule.path, path, budget);

        if (match === null) {
          details = "Indeterminate: path preview exceeded its work limit.";
          break;
        }

        if (match) {
          details = `Rule ${i + 1} ${rule.exclude ? "excludes" : "matches"} the path: ${rule.path}`;
          break;
        }
      }

      if (rules.length > previewLimit && details === "No path rule matched.") {
        details = `Indeterminate: preview stopped after ${previewLimit} rules.`;
      }
    }

    apps.push({ index, ids, details });
  });

  if (!entries.length) {
    issues.push("No app links are declared.");
  }

  return { apps, issues };
}

function inspectAndroid(value: unknown): AssociationReport {
  if (!Array.isArray(value)) {
    throw new Error("Expected an assetlinks.json array of statements.");
  }

  const apps: AppAssociation[] = [];
  const issues: string[] = [];
  const entries: unknown[] = value;

  entries.forEach((entry, index) => {
    const location = `Statement ${index + 1}`;

    if (isRecord(entry) && typeof entry.include === "string") {
      issues.push(`${location} is an include; no external files were fetched.`);

      return;
    }

    if (
      !isRecord(entry) ||
      !isStringList(entry.relation) ||
      !entry.relation.length ||
      !isRecord(entry.target)
    ) {
      issues.push(`${location} needs a relation array and target object.`);

      return;
    }

    if (
      !entry.relation.includes(HANDLE_URLS) ||
      entry.target.namespace !== "android_app"
    ) {
      return;
    }

    const name = entry.target.package_name;
    const fingerprints = entry.target.sha256_cert_fingerprints;

    if (
      typeof name !== "string" ||
      !PACKAGE.test(name) ||
      !isStringList(fingerprints) ||
      !fingerprints.length ||
      !fingerprints.every((fingerprint) => FINGERPRINT.test(fingerprint))
    ) {
      issues.push(
        `${location} needs an Android package name and colon-separated SHA-256 fingerprints.`,
      );

      return;
    }

    const extension = entry.relation_extensions;
    const dynamic =
      isRecord(extension) &&
      isRecord(extension[HANDLE_URLS]) &&
      Object.hasOwn(extension[HANDLE_URLS], "dynamic_app_link_components");

    apps.push({
      index,
      ids: [name],
      fingerprints,
      details: dynamic
        ? "Declares handle_all_urls. Dynamic App Links rules are present but not evaluated."
        : "Declares handle_all_urls. URL scope comes from the app manifest.",
    });
  });

  if (!apps.length) {
    issues.push("No complete Android handle_all_urls statements found.");
  }

  return { apps, issues };
}

export function inspectAppLinks(
  input: string,
  platform: LinkPlatform,
  sampleUrl = "",
): AssociationReport {
  const value = parseLocalJson(input);

  return platform === "apple"
    ? inspectApple(value, sampleUrl.trim() ? readPath(sampleUrl) : null)
    : inspectAndroid(value);
}
