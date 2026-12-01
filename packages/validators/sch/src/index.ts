/// <reference path="./virtual-schemas.d.ts" />
/// <reference path="./saxonjs-he.d.ts" />
import { readFileSync } from "node:fs";
import { dirname, isAbsolute, join, sep } from "node:path";
import schemaSources from "virtual:node-zugferd/sch-schemas";
import type {
	InferProfileIds,
	ZugferdOptions as ZFOptions,
	ZugferdContext,
	ZugferdPlugin,
} from "@node-zugferd/core";
import { NODE_ZUGFERD_VERSION } from "@node-zugferd/core";
import {
	BASE_ERROR_CODES,
	isZugferdError,
	ZugferdError,
} from "@node-zugferd/core/error";
import SaxonJS from "saxonjs-he";
import { SCH_ERROR_CODES } from "./error-codes";
import type { ResolvedSCHOptions, SCHOptions, SchemaMapEntry } from "./types";

declare module "@node-zugferd/core" {
	interface ZugferdPluginRegistry<ZugferdOpts, Options> {
		sch: {
			creator: typeof sch<
				ZugferdOpts extends infer R extends ZFOptions ? R : ZFOptions,
				Options extends SCHOptions ? Options : SCHOptions
			>;
		};
	}
}

const SVRL_NAMESPACE = "http://purl.oclc.org/dsdl/svrl";
const NAMESPACE_CONTEXT = { svrl: SVRL_NAMESPACE };

type LoadedSchema = {
	resources: Record<string, string>;
	dir?: string | undefined;
	stylesheetText?: string | undefined;
	stylesheetFileName?: string | undefined;
};

const getBundledSchema = (fileName: string): SchemaMapEntry => {
	const content = schemaSources[fileName];
	if (content === undefined) {
		throw new Error(
			`The bundled Schematron schema "${fileName}" is missing from this build.`,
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

const bundledSchemas = {
	minimum: getBundledSchema("FACTUR-X_MINIMUM.sef.json"),
	"basic-wl": getBundledSchema("FACTUR-X_BASIC-WL.sef.json"),
	basic: getBundledSchema("FACTUR-X_BASIC.sef.json"),
	"en-16931": getBundledSchema("FACTUR-X_EN16931.sef.json"),
	extended: getBundledSchema("FACTUR-X_EXTENDED.sef.json"),
} as const;

type BundledSchemas = typeof bundledSchemas;

const resolveOptions = <Opts extends SCHOptions>(
	options?: Opts,
): ResolvedSCHOptions<Opts, BundledSchemas> => {
	return {
		autoRun: true,
		...(options ?? {}),
		schemaMap: {
			...bundledSchemas,
			...(options?.schemaMap ?? {}),
		},
	} as ResolvedSCHOptions<Opts, BundledSchemas>;
};

const decodeInput = (input: string | Uint8Array | ArrayBuffer): string => {
	if (typeof input === "string") {
		return input;
	}

	return new TextDecoder().decode(input);
};

const loadSchema = (schema: SchemaMapEntry): LoadedSchema => {
	if ("content" in schema) {
		return {
			stylesheetText: schema.content,
			resources: schema.imports ?? {},
		};
	}

	return {
		stylesheetFileName: schema.path,
		resources: {},
		dir: schema.dir ?? dirname(schema.path),
	};
};

const decodeUri = (value: string): string => {
	try {
		return decodeURIComponent(value);
	} catch {
		return value;
	}
};

const decodedReference = (reference: string): string => {
	const withoutQuery = reference.split(/[?#]/, 1)[0] ?? reference;
	return decodeUri(withoutQuery);
};

const resourceFileName = (reference: string): string => {
	const decoded = decodedReference(reference);
	return decoded.split(/[\\/]/).pop() ?? decoded;
};

const findDocumentReferences = (stylesheetText: string): string[] => {
	const references = new Set<string>();
	const add = (value: string) => {
		const reference = value.trim();
		if (reference !== "" && /\.xml(?:$|[?#])/.test(reference)) {
			references.add(reference);
		}
	};

	for (const match of stylesheetText.matchAll(
		/document\(\s*(['"])(.*?)\1\s*\)/g,
	)) {
		add(match[2] ?? "");
	}

	for (const match of stylesheetText.matchAll(
		/\b(?:file|https?):\/\/[^\s"'<>]+/g,
	)) {
		add(match[0] ?? "");
	}

	return [...references];
};

/**
 * Compiled SEF stylesheets can embed the absolute base URI of the machine that
 * compiled them. `document()` references are resolved against that URI at
 * runtime, so the document pool needs aliases for the resolved URIs as well as
 * the plain file names.
 */
const findBaseUris = (stylesheetText: string): string[] => {
	const baseUris = new Set<string>();

	try {
		const sef: unknown = JSON.parse(stylesheetText);
		const visit = (value: unknown): void => {
			if (Array.isArray(value)) {
				for (const item of value) {
					visit(item);
				}
				return;
			}

			if (value === null || typeof value !== "object") {
				return;
			}

			for (const [key, child] of Object.entries(value)) {
				if (key === "baseUri" && typeof child === "string") {
					baseUris.add(child);
				} else {
					visit(child);
				}
			}
		};
		visit(sef);
	} catch {
		// Plain XSLT is not SEF JSON and has no embedded base URIs.
	}

	return [...baseUris];
};

const findResourceContent = (
	reference: string,
	resources: Record<string, string>,
	dir: string | undefined,
): string | undefined => {
	const decoded = decodedReference(reference);
	const fileName = resourceFileName(reference);
	const inline =
		resources[reference] ?? resources[decoded] ?? resources[fileName];
	if (inline !== undefined) {
		return inline;
	}

	if (dir === undefined || fileName === "") {
		return;
	}

	// Resolve the full relative path first. Only URI-like references fall back
	// to a filename-only lookup because their path is not local to `dir`.
	const candidates: string[] = [];
	const hasScheme = /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(decoded);
	if (!hasScheme && !isAbsolute(decoded)) {
		candidates.push(join(dir, decoded.split(/[\\/]/).join(sep)));
	}
	candidates.push(join(dir, fileName));

	for (const candidate of new Set(candidates)) {
		try {
			return readFileSync(candidate, "utf-8");
		} catch {
			// Try the next candidate.
		}
	}
};

const createDocumentPool = async (schema: LoadedSchema) => {
	const stylesheetText =
		schema.stylesheetText ??
		(schema.stylesheetFileName === undefined
			? ""
			: readFileSync(schema.stylesheetFileName, "utf-8"));
	const documentPool: Record<string, unknown> = {};
	const baseUris = findBaseUris(stylesheetText);

	const references = new Set([
		...findDocumentReferences(stylesheetText),
		...Object.keys(schema.resources),
	]);

	for (const reference of references) {
		const content = findResourceContent(
			reference,
			schema.resources,
			schema.dir,
		);
		if (content === undefined) {
			throw SCH_ERROR_CODES.MISSING_SCH_RESOURCE({
				data: { resource: resourceFileName(reference) },
			});
		}

		const document = await SaxonJS.getResource({ text: content, type: "xml" });
		documentPool[reference] = document;

		const fileName = resourceFileName(reference);
		if (fileName !== reference) {
			documentPool[fileName] = document;
		}

		const decoded = decodeUri(reference);
		if (decoded !== reference) {
			documentPool[decoded] = document;
		}

		for (const value of new Set([reference, decoded])) {
			for (const baseUri of baseUris) {
				try {
					documentPool[new URL(value, baseUri).href] = document;
				} catch {
					// Ignore base URIs that cannot resolve the reference.
				}
			}
		}
	}

	return documentPool;
};

const evaluateNodes = (expression: string, contextItem: unknown): unknown[] => {
	const result = SaxonJS.XPath.evaluate(expression, contextItem, {
		namespaceContext: NAMESPACE_CONTEXT,
	});
	if (Array.isArray(result)) {
		return result;
	}

	return result === null || result === undefined ? [] : [result];
};

const evaluateString = (expression: string, contextItem: unknown): string => {
	const result = SaxonJS.XPath.evaluate(`string(${expression})`, contextItem, {
		namespaceContext: NAMESPACE_CONTEXT,
	});

	return result === null || result === undefined ? "" : String(result);
};

const collectFindings = async (svrl: string): Promise<string[]> => {
	const svrlDocument = await SaxonJS.getResource({ text: svrl, type: "xml" });
	const findings = evaluateNodes(
		"//svrl:failed-assert | //svrl:successful-report",
		svrlDocument,
	);

	return findings.map((finding, index) => {
		const kind =
			evaluateString("local-name()", finding) === "successful-report"
				? "report triggered"
				: "assertion failed";
		const id = evaluateString("@id", finding);
		const message = evaluateString("normalize-space(svrl:text)", finding);
		const diagnostic = evaluateString(
			"normalize-space(svrl:diagnostic-reference)",
			finding,
		);
		const location = evaluateString("@location", finding);
		const detail = message === "" ? diagnostic : message;
		const label =
			id === "" ? `Schematron ${kind}` : `Schematron ${kind} (${id})`;

		return [
			`${label}: ${detail === "" ? "no message provided" : detail}`,
			location === "" ? undefined : `at ${location}`,
		]
			.filter((part): part is string => part !== undefined)
			.join(" ");
	});
};

const toZugferdError = (error: unknown): ZugferdError<any, any> => {
	if (isZugferdError(error)) {
		return error;
	}

	if (
		error !== null &&
		typeof error === "object" &&
		"getMessage" in error &&
		typeof error.getMessage === "function"
	) {
		return BASE_ERROR_CODES.VALIDATION_ERROR({
			data: { message: String(error.getMessage()) },
			cause: error,
		});
	}

	if (error instanceof Error) {
		return BASE_ERROR_CODES.VALIDATION_ERROR({
			data: { message: error.message },
			cause: error,
		});
	}

	return BASE_ERROR_CODES.VALIDATION_ERROR({
		data: { message: String(error) },
		cause: error,
	});
};

export const sch = <ZugferdOptions extends ZFOptions, Opts extends SCHOptions>(
	options?: Opts | undefined,
) => {
	const opts = resolveOptions(options);

	type SupportedProfileId =
		InferProfileIds<ZugferdOptions> extends infer R
			? R extends keyof ResolvedSCHOptions<Opts, BundledSchemas>["schemaMap"]
				? R extends string
					? R
					: never
				: never
			: never;

	const getSchema = (
		profileId: string,
	): SchemaMapEntry | SchemaMapEntry[] | undefined => {
		return opts.schemaMap[profileId as SupportedProfileId];
	};

	const validate = async (
		profileId: string,
		input: string | Uint8Array | ArrayBuffer,
		ctx: ZugferdContext,
	) => {
		const schema = getSchema(profileId);
		if (!schema) {
			throw ZugferdError.from(
				ctx,
				SCH_ERROR_CODES.MISSING_SCH_SCHEMA({
					data: { profileId },
				}),
			);
		}

		const xml = decodeInput(input);

		for (const entry of Array.isArray(schema) ? schema : [schema]) {
			const loaded = loadSchema(entry);

			try {
				const documentPool = await createDocumentPool(loaded);
				const result = await SaxonJS.transform(
					{
						...(loaded.stylesheetFileName === undefined
							? { stylesheetText: loaded.stylesheetText ?? "" }
							: { stylesheetFileName: loaded.stylesheetFileName }),
						sourceText: xml,
						sourceType: "xml",
						destination: "serialized",
						documentPool,
					},
					"async",
				);

				const svrl =
					typeof result.principalResult === "string"
						? result.principalResult
						: String(result.principalResult ?? "");
				const findings = await collectFindings(svrl);
				if (findings.length > 0) {
					throw BASE_ERROR_CODES.VALIDATION_ERROR({
						data: { message: findings.join("\n\n") },
					});
				}
			} catch (error) {
				throw ZugferdError.from(ctx, toZugferdError(error));
			}
		}
	};

	return {
		id: "sch",
		version: NODE_ZUGFERD_VERSION,
		init(ctx) {
			if (opts.autoRun) {
				return {
					options: {
						hooks: {
							async afterXMLBuild({ profile, xml, context }) {
								if (getSchema(profile.id)) {
									await validate(profile.id, xml, context);
								}
								await ctx.options.hooks?.afterXMLBuild?.({
									profile,
									xml,
									context,
								});
							},
						},
					},
				};
			}
		},
		actions(ctx) {
			return {
				sch: {
					async validate<
						const ProfileID extends
							| SupportedProfileId
							| { id: SupportedProfileId },
					>(profileId: ProfileID, input: string | Uint8Array | ArrayBuffer) {
						const id = typeof profileId === "string" ? profileId : profileId.id;
						return await validate(id, input, ctx);
					},
				},
			};
		},
		options: opts,
		$ERROR_CODES: SCH_ERROR_CODES,
	} satisfies ZugferdPlugin;
};

export type * from "./types";
