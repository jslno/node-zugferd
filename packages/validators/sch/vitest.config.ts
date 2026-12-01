import { join } from "node:path";
import { defineProject } from "vitest/config";
import { schemaSourcesPlugin } from "../../../scripts/validators/schema-sources";

export default defineProject({
	plugins: [
		schemaSourcesPlugin({
			id: "virtual:node-zugferd/sch-schemas",
			dir: join(import.meta.dirname, "schemas"),
			extensions: [".sef.json", "_codedb.xml"],
		}),
	],
	test: {
		clearMocks: true,
		restoreMocks: true,
	},
});
