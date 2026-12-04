import { basicWL } from "@node-zugferd/basic-wl";
import { defineProfile } from "@node-zugferd/utils";
import { build } from "./build";
import { enforceBasicRules } from "./rules";
import { schema } from "./schema";

export const basic = defineProfile({
	id: "basic",
	dataRelationship: ["Alternative", "Source", "Data"],
	extensionSchema: {
		type: "INVOICE",
		conformanceLevel: "BASIC",
		fileName: "factur-x.xml",
		version: "1.0",
	},
	use: [basicWL],
	schema,
	build,
	rules: enforceBasicRules,
});
