import { describe, expect, it } from "vitest";
import { validateJsonSchema } from "@/lib/json-schema-validation";

describe("validateJsonSchema", () => {
  it("supports Draft 2020-12 and local definitions", () => {
    const schema = JSON.stringify({
      $schema: "https://json-schema.org/draft/2020-12/schema",
      $defs: { count: { type: "integer" } },
      type: "array",
      prefixItems: [{ $ref: "#/$defs/count" }],
      items: false,
    });

    expect(validateJsonSchema({ schema, payload: "[3]" })).toEqual({
      status: "valid",
    });
    expect(validateJsonSchema({ schema, payload: "[3, 4]" }).status).toBe(
      "invalid",
    );
    expect(validateJsonSchema({ schema: "true", payload: "null" }).status).toBe(
      "valid",
    );
  });

  it("reports escaped JSON pointers and multiple errors without coercion", () => {
    const schema = JSON.stringify({
      properties: {
        "a/b~c": { type: "number" },
        date: { format: "date-time" },
      },
    });

    expect(
      validateJsonSchema({ schema, payload: '{"a/b~c":"123","date":"no"}' }),
    ).toMatchObject({
      status: "invalid",
      total: 2,
      issues: [{ pointer: "/a~1b~0c" }, { pointer: "/date" }],
    });
  });

  it("distinguishes unresolved refs, bad schemas and malformed payloads", () => {
    const reference = validateJsonSchema({
      schema: '{"$ref":"https://example.com/other.json"}',
      payload: "{}",
    });
    const payload = validateJsonSchema({ schema: "{}", payload: "{" });

    expect(reference.status).toBe("error");
    expect(reference.status === "error" && reference.message).toContain(
      "example.com",
    );
    expect(
      validateJsonSchema({ schema: '{"type":7}', payload: "{}" }),
    ).toMatchObject({ status: "error" });
    expect(payload.status).toBe("error");
    expect(payload.status === "error" && payload.message).toContain(
      "Payload JSON",
    );
  });
});
