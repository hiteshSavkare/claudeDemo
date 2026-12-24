# Document MCP Server (TypeScript)

A small MCP server that exposes two tools for an in-memory Orders


---

## 1. Requirements

- Node.js 22.19 or later (`node -v` to check)
- npm
- Claude Code (for the terminal setup) or Claude Desktop (for the app setup)

---

## 2. Project setup

```bash
npm i @modelcontextprotocol/sdk@latest zod
npm i -D typescript tsx @types/node
```

Open `package.json` and add this line at the top level so Node treats the files as ES modules:

```json
"type": "module"
```

## 3. The server code

Create `index.ts`:
- refer the src folder for this

Rules for this file:

- Don't use `console.log`. With stdio, stdout carries the protocol messages.
- Use `z` schemas for inputs (plain objects of Zod fields, not JSON Schema).

---

## 4. Run the server

Run it directly to check it starts:

```bash
npx tsx mcp_server.ts
```

The process will wait silently for input. That's correct, because it's waiting for a client. Press `Ctrl+C` to stop it. If it crashes, read the error here before going further.

---

## 5. Test with the MCP Inspector

The Inspector is a browser UI for calling your tools without Claude.

```bash
npx @modelcontextprotocol/inspector npx tsx mcp_server.ts
```

1. Open the URL it prints (usually `http://127.0.0.1:6274`).
2. Turn on the switch on the server card. The status should change to "Connected".
3. Open the **Tools** tab and select `read_doc_contents`.
4. Enter `plan.md` as `doc_id`, then run the tool.
5. Test `edit_document`: replace `"implementation"` with `"rollout"` in `plan.md`, then read `plan.md` again to confirm the change.
6. Try `missing.txt` to confirm the error path works.

Restart the Inspector after each code change, since it starts the server as a new process.

---

## 6. Connect to Claude Code

From the project folder, register the server:

```bash
claude mcp add document -- npx tsx mcp_server.ts
```

To store the configuration in the project (so teammates get it too), use:

```bash
claude mcp add --scope project document -- npx tsx mcp_server.ts
```

Check that it registered:

```bash
claude mcp list
```

Start Claude Code in the project folder:

```bash
claude
```

## 7. Connect to Claude Desktop

Claude Desktop reads servers from a config file. Open it from **Settings → Developer → Edit Config**, or edit it directly:

- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`

Add the server under `mcpServers`. Use the full path to your project, because Desktop doesn't start in your project folder:

```json
{
  "mcpServers": {
    "document": {
      "command": "npx",
      "args": ["tsx", "/full/path/to/document-mcp/index.ts"]
    }
  }
}
```

Save the file, then fully quit and reopen Claude Desktop. Check the tools icon in the chat input to confirm the server is connected, and run the same test prompts as above.

Don't add the server to your preferences. Preferences are for personal instructions, such as tone and formatting, and can't start a server.

---

## 8. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Server fails to start | Missing package or `"type": "module"` | Run `npm i`, check `package.json`, run `npx tsx index.ts` alone to see the error |
| Inspector shows "Disconnected" | Server crashed on startup | Same as above |
| Inspector shows no tools | Registration error | Check the terminal output for errors |
| TypeScript error on `registerTool` | SDK version mismatch | Run `npm i @modelcontextprotocol/sdk@latest`, check its README |
| Type error on `content` | Misspelled key | Use `content`, not `cotent` |
| Claude Code doesn't list the server | Not registered or wrong folder | Run `claude mcp list`, re-run `claude mcp add` from the project folder |
| Claude Desktop shows no tools | Config path or JSON syntax | Check the JSON for missing commas, use the full path, fully restart Desktop |
| `npx` not found (Desktop) | `npx` not on PATH | Run `which npx` (macOS/Linux) or `where npx` (Windows) and use that full path in `command` |
| Claude doesn't call the tool | Vague prompt or description | Name the tool or document ID in the prompt |
| Old behavior after code changes | Server still running old code | Restart the Claude session or Desktop app |
| Garbled or broken protocol | `console.log` in the server | Replace with `console.error` |

---
