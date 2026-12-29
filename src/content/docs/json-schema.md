# JSON Schema validator

Use [JSON Schema](/json-schema) to check that a JSON document conforms to a contract, not just that its syntax is valid.

1. Paste or open a JSON schema and a JSON payload in the two editors.
2. Choose **Validate**. Start with **Load example** to see a type error, or **Load dataset example** to try a schema against a small [periodic table sample](/docs/datasets).
3. Read each issue's [JSON Pointer](https://www.rfc-editor.org/rfc/rfc6901), such as `/items/0/name`. `(root)` means the entire payload. Required-property errors point to the enclosing object and name the missing key.

The validator uses Draft 2020-12. Schemas without a `$schema` declaration are treated as that draft. Boolean schemas, in-document references, and common built-in formats such as `date-time` are supported. Unknown format names are ignored. Unresolved references produce a schema error; no URL is fetched. The tool doesn't convert strings to numbers, fill in defaults, or modify the payload.

Validation runs in a browser worker and stops after five seconds. Each editor accepts up to 1 MiB of text and displays the first 100 validation issues. Neither editor writes content to the URL, uploads files, or saves content in Work Mode.

Use the [JSON formatter](/pretty-print) to fix malformed JSON or [JSON diff](/json-diff) to compare two payloads.
