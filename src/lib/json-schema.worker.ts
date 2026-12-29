import {
  validateJsonSchema,
  type ValidationInput,
} from "./json-schema-validation";

self.onmessage = (event: MessageEvent<ValidationInput>): void => {
  self.postMessage(validateJsonSchema(event.data));
};
