import { orderXBasic } from "@node-zugferd/order-x-basic";
import { defineProfile } from "@node-zugferd/utils";
import { build } from "./build";
import { schema } from "./schema";

export const orderX = defineProfile({
	id: "order-x",
	version: "1.0",
	dataRelationship: ["Data", "Source", "Alternative"],
	extensionSchema: {
		type: ["ORDER", "ORDER_RESPONSE", "ORDER_CHANGE"],
		version: "1.0",
		conformanceLevel: "COMFORT",
		fileName: "order-x.xml",
	},
	use: [orderXBasic],
	schema,
	build,
	rules(data, ctx) {},
});
