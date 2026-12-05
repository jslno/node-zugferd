import { defineProfile } from "@node-zugferd/utils";
import { build } from "./build";
import { schema } from "./schema";

export const orderXBasic = defineProfile({
	id: "order-x-basic",
	version: "1.0",
	dataRelationship: ["Data", "Source", "Alternative"],
	extensionSchema: {
		type: ["ORDER", "ORDER_RESPONSE", "ORDER_CHANGE"],
		version: "1.0",
		conformanceLevel: "BASIC",
		fileName: "order-x.xml",
	},
	schema,
	build,
	rules(data, ctx) {},
});
