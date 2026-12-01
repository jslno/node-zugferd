/// <reference path="./virtual-schemas.d.ts" />

import schemaSources from "virtual:node-zugferd/kosit-sch-schemas";
import { en16931Sch } from "@node-zugferd/en-16931-schematron-definition";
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

export const kositSchDefinitions = {
	xrechnung: [
		en16931Sch,
		getBundledSchema("XRechnung-CII-validation.sef.json"),
	],
} as const satisfies SchemaMap;

export default kositSchDefinitions;
