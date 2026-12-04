import { minimum } from "@node-zugferd/minimum";
import { defineProfile } from "@node-zugferd/utils";
import { build } from "./build";
import { enforceBasicWlRules } from "./rules";
import { schema } from "./schema";

export const basicWL = defineProfile({
	id: "basic-wl",
	dataRelationship: "Data",
	extensionSchema: {
		type: "INVOICE",
		conformanceLevel: "BASIC WL",
		fileName: "factur-x.xml",
		version: "1.0",
	},
	use: [minimum],
	schema,
	build,
	rules(data, ctx) {
		enforceBasicWlRules(data, ctx);
	},
});
