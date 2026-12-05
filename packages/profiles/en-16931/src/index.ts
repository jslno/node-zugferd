import { basic } from "@node-zugferd/basic";
import { defineProfile } from "@node-zugferd/utils";
import { build } from "./build";
import { enforceEn16931Rules } from "./rules";
import { schema } from "./schema";

export const en16931 = defineProfile({
	id: "en-16931",
	dataRelationship: ["Alternative", "Source", "Data"],
	extensionSchema: {
		type: "INVOICE",
		conformanceLevel: "EN 16931",
		fileName: "factur-x.xml",
		version: "1.0",
	},
	use: [basic],
	schema,
	build,
	rules: enforceEn16931Rules,
});
