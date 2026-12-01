/// <reference path="./virtual-schemas.d.ts" />

import schemaSources from "virtual:node-zugferd/en-16931-sch-schemas";
import type { SchemaMapEntry } from "@node-zugferd/validator-sch";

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

export const en16931Sch = getBundledSchema("EN16931-CII-validation.sef.json");
