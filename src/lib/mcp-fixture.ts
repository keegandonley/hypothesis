import {
  checkInputLength,
  errorText,
  isRecord,
  parseLocalJson,
} from "./local-tool-input";

type MessageKind = "request" | "notification" | "result" | "error" | "invalid";

interface FixtureTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown> | null;
  outputSchema: Record<string, unknown> | null;
}

interface FixtureMessage {
  kind: MessageKind;
  label: string;
  body: unknown;
  tools: FixtureTool[];
  hasToolList: boolean;
  warnings: string[];
}

export interface FixtureReport {
  messages: FixtureMessage[];
  total: number;
}

function getTools(result: unknown, warnings: string[]): FixtureTool[] {
  if (!isRecord(result) || !Object.hasOwn(result, "tools")) {
    return [];
  }

  if (!Array.isArray(result.tools)) {
    warnings.push("The tools field is not an array.");

    return [];
  }

  if (result.tools.length > 100) {
    warnings.push("Showing the first 100 tools.");
  }

  if (typeof result.nextCursor === "string") {
    warnings.push(
      "This is one page of tools; the fixture contains a nextCursor.",
    );
  }

  const names = new Set<string>();

  return (result.tools.slice(0, 100) as unknown[]).flatMap((tool, index) => {
    if (!isRecord(tool) || typeof tool.name !== "string" || !tool.name.trim()) {
      warnings.push(`Tool ${index + 1} does not have a name.`);

      return [];
    }

    if (names.has(tool.name)) {
      warnings.push(`Duplicate tool name: ${tool.name}.`);
    }

    names.add(tool.name);

    const input = isRecord(tool.inputSchema) ? tool.inputSchema : null;
    const output = isRecord(tool.outputSchema) ? tool.outputSchema : null;

    if (input?.type !== "object") {
      warnings.push(
        `${tool.name}: inputSchema should be an object schema with type "object".`,
      );
    }

    if (tool.outputSchema !== undefined && output?.type !== "object") {
      warnings.push(
        `${tool.name}: outputSchema should be an object schema with type "object".`,
      );
    }

    return [
      {
        name: tool.name,
        description:
          typeof tool.description === "string" ? tool.description : "",
        inputSchema: input,
        outputSchema: output,
      },
    ];
  });
}

function inspectMessage(body: unknown): FixtureMessage {
  const warnings: string[] = [];
  const base = { body, tools: [], hasToolList: false, warnings };
  const invalid: FixtureMessage = {
    ...base,
    kind: "invalid",
    label: "Invalid JSON-RPC envelope",
  };

  if (!isRecord(body)) {
    return invalid;
  }

  if (body.jsonrpc !== "2.0") {
    if (!Object.hasOwn(body, "jsonrpc") && Object.hasOwn(body, "tools")) {
      return {
        ...base,
        kind: "result",
        label: "Standalone tools/list result",
        hasToolList: true,
        tools: getTools(body, warnings),
      };
    }

    return invalid;
  }

  const hasId = Object.hasOwn(body, "id");
  const id = body.id;
  const hasResult = Object.hasOwn(body, "result");
  const hasError = Object.hasOwn(body, "error");

  if (
    hasId &&
    typeof id !== "string" &&
    typeof id !== "number" &&
    id !== null
  ) {
    warnings.push("id must be a string, number, or null.");

    return invalid;
  }

  if (
    typeof body.method === "string" &&
    body.method &&
    !hasResult &&
    !hasError
  ) {
    if (
      body.params !== undefined &&
      !isRecord(body.params) &&
      !Array.isArray(body.params)
    ) {
      warnings.push("params must be an object or array.");

      return invalid;
    }

    return {
      ...base,
      kind: hasId ? "request" : "notification",
      label: body.method,
    };
  }

  if (Object.hasOwn(body, "method") || !hasId || hasResult === hasError) {
    warnings.push(
      "Expected a method, or an id and exactly one of result/error.",
    );

    return invalid;
  }

  if (hasError) {
    if (
      !isRecord(body.error) ||
      !Number.isInteger(body.error.code) ||
      typeof body.error.message !== "string"
    ) {
      warnings.push("error needs an integer code and a string message.");

      return invalid;
    }

    return { ...base, kind: "error", label: body.error.message };
  }

  const hasToolList =
    isRecord(body.result) && Object.hasOwn(body.result, "tools");

  return {
    ...base,
    kind: "result",
    label: hasToolList ? "tools/list result" : "JSON-RPC result",
    hasToolList,
    tools: getTools(body.result, warnings),
  };
}

export function inspectFixture(input: string): FixtureReport {
  let items: unknown[];

  checkInputLength(input);
  try {
    const data = parseLocalJson(input);

    items = Array.isArray(data) ? data : [data];
  } catch (error) {
    const lines = input.split(/\r?\n/);
    const nonempty = lines
      .map((line, index) => ({ line, index }))
      .filter(({ line }) => line.trim());

    if (nonempty.length <= 1) {
      throw error;
    }

    items = nonempty.map(({ line, index }) => {
      try {
        return parseLocalJson(line);
      } catch (lineError) {
        throw new Error(
          `Not a JSON document or JSON Lines. Line ${index + 1}: ${errorText(lineError)}`,
        );
      }
    });
  }

  if (!items.length) {
    throw new Error("The fixture contains no messages.");
  }

  return {
    messages: items.slice(0, 100).map(inspectMessage),
    total: items.length,
  };
}
