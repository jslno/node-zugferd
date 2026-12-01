/// <reference path="./virtual-schemas.d.ts" />

import schemaSources from "virtual:node-zugferd/order-x-sch-schemas";
import type { SchemaMap, SchemaMapEntry } from "@node-zugferd/validator-sch";

const getBundledSchema = (schemaName: string): SchemaMapEntry => {
	const content = schemaSources[schemaName];
	if (content === undefined) {
		throw new Error(
			`The bundled Schematron schema "${schemaName}" is missing from this build.`,
		);
	}

	return {
		content,
		imports: Object.fromEntries(
			Object.entries(schemaSources).filter(([fileName]) =>
				fileName.endsWith(".xml"),
			),
		),
	};
};

export const orderXSchDefinitions = {
	"order-x-basic": getBundledSchema(
		"SCRDMCCBDACIOMessageStructure_100pD20B_BASIC.sef.json",
	),
	"order-x": getBundledSchema(
		"SCRDMCCBDACIOMessageStructure_100pD20B_COMFORT.sef.json",
	),
	"order-x-extended": getBundledSchema(
		"SCRDMCCBDACIOMessageStructure_100pD20B_EXTENDED.sef.json",
	),
} as const satisfies SchemaMap;

export default orderXSchDefinitions;
