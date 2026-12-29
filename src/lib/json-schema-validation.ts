import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import { errorText, parseLocalJson } from "./local-tool-input";

export type ValidationResult =
  | { status: "valid" }
  | {
      status: "invalid";
      total: number;
      issues: { pointer: string; message: string }[];
    }
  | { status: "error"; message: string };

export interface ValidationInput {
  schema: string;
  payload: string;
}

function parse(text: string, label: string): unknown {
  try {
    return parseLocalJson(text);
  } catch (error) {
    throw new Error(`${label}: ${errorText(error)}`);
  }
}

export function validateJsonSchema({
  schema,
  payload,
}: ValidationInput): ValidationResult {
  try {
    const definition = parse(schema, "Schema JSON");
    const data = parse(payload, "Payload JSON");

    if (
      typeof definition !== "boolean" &&
      (typeof definition !== "object" ||
        definition === null ||
        Array.isArray(definition))
    ) {
      throw new Error("A schema must be a JSON object or boolean.");
    }

    // Synchronous compile only: Ajv has no loader and never fetches a reference.
    const ajv = new Ajv2020({
      allErrors: true,
      ownProperties: true,
      strict: false,
    });

    addFormats(ajv);
    const validate = ajv.compile(definition);

    if ("$async" in validate && validate.$async === true) {
      throw new Error("Asynchronous schemas are not supported.");
    }

    if (validate(data)) {
      return { status: "valid" };
    }

    const errors = validate.errors ?? [];

    return {
      status: "invalid",
      total: errors.length,
      issues: errors.slice(0, 100).map((issue) => ({
        pointer: issue.instancePath,
        message: issue.message ?? issue.keyword,
      })),
    };
  } catch (error) {
    return { status: "error", message: errorText(error) };
  }
}
