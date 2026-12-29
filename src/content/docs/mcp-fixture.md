# MCP fixture inspector

The [MCP fixture inspector](/mcp-fixture) is a local viewer for recorded Model Context Protocol traffic. It is useful when you have a saved transcript or a tool list to review and don't need to connect to the live server.

1. Paste or open a single JSON-RPC 2.0 message, an array of messages, a JSON Lines recording, or a standalone object with a `tools` array.
2. Choose **Inspect fixture** to see requests, notifications, responses, errors, and unrecognized envelopes.
3. Expand a tool to read its description and input or output schema. Expand **Raw message** to see the original message content.

The viewer performs basic shape checks for tool definitions and flags duplicate names and paginated catalogs. It is not a complete MCP conformance checker. The report displays up to 100 messages and 100 tools per list, with long JSON previews truncated.

No server connection is opened, no tool is called, and no fixture is saved. Use the [JSON Schema validator](/json-schema) to test a tool argument fixture against its schema. For live testing use the [official MCP Inspector](https://modelcontextprotocol.io/docs/tools/inspector); for Hypothesis's MCP endpoints see the [integration docs](/docs/mcp).
