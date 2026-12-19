---
name: 'OPSX: List'
description: 'List active changes or specs in the OpenSpec workflow'
allowed-tools: Bash(openspec:*)
category: 'Workflow'
tags: ['workflow', 'list', 'experimental']
---

List OpenSpec changes or specs.

**Store selection:** If the user names a store (a store is a standalone OpenSpec repo registered on this machine) or the work lives in one, run `openspec store list --json` to discover registered store ids, then pass `--store <id>` on the `list` command below. Without a store, `list` acts on the nearest local `openspec/` root.

**Input**: Optional arguments after `/opsx:list`, forwarded to the CLI:

- `--specs` — list specs instead of changes
- `--changes` — list changes explicitly (default)
- `--sort <recent|name>` — sort order (default: `recent`)
- `--json` — output as JSON

With no arguments, list active changes in the default (`recent`) order.

**Steps**

1. Build the command: `openspec list` plus any recognized flags from the input (append `--store "<id>"` if one was selected above).
2. Run it and show the output as-is — don't reformat or summarize a JSON result, print it verbatim so the user (or a following command) can consume it directly.
3. If the list is empty, say so plainly instead of treating it as an error.

**Guardrails**

- Read-only: never modify changes or specs.
- Unrecognized flags: pass them through as-is and let the CLI reject them — don't try to interpret them yourself.
