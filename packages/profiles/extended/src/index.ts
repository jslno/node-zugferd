import { en16931 } from "@node-zugferd/en-16931";
import { defineProfile } from "@node-zugferd/utils";
import { build } from "./build";
import { enforceExtendedRules } from "./rules";
import { schema } from "./schema";

export const extended = defineProfile({
	id: "extended",
	dataRelationship: ["Alternative", "Source", "Data"],
	extensionSchema: {
		type: "INVOICE",
		conformanceLevel: "EXTENDED",
		fileName: "factur-x.xml",
		version: "1.0",
	},
	use: [en16931],
	schema,
	build,
	rules: enforceExtendedRules,
});
