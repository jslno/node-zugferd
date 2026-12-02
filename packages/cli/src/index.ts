#!/usr/bin/env node

import { NODE_ZUGFERD_VERSION } from "@node-zugferd/core";
import { Command } from "commander";
import { info } from "./commands/info";
import { init } from "./commands/init";
import { mcp } from "./commands/mcp";
import { parse } from "./commands/parse";
import { upgrade } from "./commands/upgrade";
import { validate } from "./commands/validate";

// handle exit
// Only register signal handlers in CLI context (not when imported as library)
if (
	require.main === module ||
	import.meta.url === `file://${process.argv[1]}`
) {
	const sigintHandler = () => process.exit(0);
	const sigtermHandler = () => process.exit(0);
	process.on("SIGINT", sigintHandler);
	process.on("SIGTERM", sigtermHandler);
}

async function main() {
	const program = new Command("node-zugferd");

	program
		.addCommand(info)
		.addCommand(init)
		.addCommand(parse)
		.addCommand(validate)
		.addCommand(mcp)
		.addCommand(upgrade)
		.version(NODE_ZUGFERD_VERSION)
		.description("node-zugferd CLI")
		.action(() => program.help());

	program.parse();
}

void main().catch((error) => {
	console.error("Error running node-zugferd CLI:", error);
	process.exit(1);
});
