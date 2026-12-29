import { describe, expect, it } from "vitest";
import { inspectFixture } from "@/lib/mcp-fixture";

describe("MCP fixture inspection", () => {
  it("classifies JSON Lines requests, notifications, results and errors", () => {
    const fixture = [
      { jsonrpc: "2.0", method: "tools/list", id: 0 },
      { jsonrpc: "2.0", method: "notifications/initialized" },
      { jsonrpc: "2.0", id: 0, result: { tools: [] } },
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error" },
      },
    ]
      .map((message) => JSON.stringify(message))
      .join("\r\n");

    expect(
      inspectFixture(fixture).messages.map((message) => message.kind),
    ).toEqual(["request", "notification", "result", "error"]);
  });

  it("reads input and output schemas and notes pagination and malformed tools", () => {
    const schema = { type: "object", properties: { name: { type: "string" } } };
    const message = inspectFixture(
      JSON.stringify({
        tools: [
          { name: "one", inputSchema: schema, outputSchema: schema },
          { name: "one" },
          {},
        ],
        nextCursor: "c2",
      }),
    ).messages[0];

    expect(message.tools[0]).toMatchObject({
      name: "one",
      inputSchema: schema,
      outputSchema: schema,
    });
    expect(message.warnings).toEqual([
      expect.stringContaining("nextCursor"),
      expect.stringContaining("Duplicate"),
      expect.stringContaining("inputSchema"),
      expect.stringContaining("does not have a name"),
    ]);
  });

  it("identifies invalid envelopes and broken JSON Lines", () => {
    expect(
      inspectFixture('[{"jsonrpc":"2.0","id":1,"result":{},"error":{}}]')
        .messages[0].kind,
    ).toBe("invalid");
    expect(() => inspectFixture('{"tools":[]}\nnot json')).toThrow(/Line 2/);
    expect(() => inspectFixture("[]")).toThrow(/no messages/);
  });
});
