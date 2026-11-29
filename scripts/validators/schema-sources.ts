import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

export type SchemaSourcesPluginOptions = {
	/** Module specifier the package imports, e.g. `virtual:node-zugferd/xsd-schemas`. */
	id: string;
	/** Absolute path to the directory that contains the schema files. */
	dir: string;
	/** File extensions (or suffix patterns) to embed. Defaults to XSD files. */
	extensions?: readonly string[] | undefined;
};

export type SchemaSourcesPlugin = {
	name: string;
	resolveId(source: string): string | undefined;
	load(id: string): string | undefined;
};

const collectSchemas = (
	dir: string,
	extensions: readonly string[],
	root = dir,
): Record<string, string> => {
	const sources: Record<string, string> = {};
	const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
		a.name.localeCompare(b.name),
	);

	for (const entry of entries) {
		const path = join(dir, entry.name);

		if (entry.isDirectory()) {
			Object.assign(sources, collectSchemas(path, extensions, root));
		} else if (
			entry.isFile() &&
			extensions.some((extension) => entry.name.endsWith(extension))
		) {
			const key = relative(root, path).split(sep).join("/");
			sources[key] = readFileSync(path, "utf-8");
		}
	}

	return sources;
};

/**
 * Embeds matching files in a directory as a virtual ES module whose default
 * export is a `Record<relativePath, content>`.
 *
 * The validators need their schema resources at validation time. Runtimes such
 * as Cloudflare Workers have no access to package files, so the schemas have
 * to be part of the JavaScript bundle instead. Generating the module during
 * the build keeps the XML out of the source tree while making it available at
 * runtime.
 */
export const schemaSourcesPlugin = (
	options: SchemaSourcesPluginOptions,
): SchemaSourcesPlugin => {
	const resolvedId = `\0${options.id}`;
	const extensions = options.extensions ?? [".xsd"];

	return {
		name: "node-zugferd:schema-sources",
		resolveId(source) {
			if (source === options.id) {
				return resolvedId;
			}
		},
		load(id) {
			if (id !== resolvedId) {
				return;
			}

			return `export default ${JSON.stringify(collectSchemas(options.dir, extensions))};`;
		},
	};
};
