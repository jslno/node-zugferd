/// <reference path="./virtual-schemas.d.ts" />

import schemaSources from "virtual:node-zugferd/kosit-sch-schemas";
import type { SchemaMap, SchemaMapEntry } from "@node-zugferd/validator-sch";

const getBundledSchema = (schemaName: string): SchemaMapEntry => {
	const content = schemaSources[schemaName];
	if (content === undefined) {
		throw new Error(
			`The bundled Schematron schema "${schemaName}" is missing from this build.`,
		);
	}

	return { content, imports: schemaSources };
};

export const kositSchDefinitions = {
	xrechnung: getBundledSchema("XRechnung-CII-validation.sef.json"),
} as const satisfies SchemaMap;

export default kositSchDefinitions;
