import { rehypeCodeDefaultOptions } from "fumadocs-core/mdx-plugins";
import type { RemarkBlockIdOptions } from "fumadocs-core/mdx-plugins/remark-block-id";
import { remarkBlockId } from "fumadocs-core/mdx-plugins/remark-block-id";
import { remarkSteps } from "fumadocs-core/mdx-plugins/remark-steps";
import { defineConfig } from "fumadocs-mdx/config";
import { transformerTwoslash } from "fumadocs-twoslash";
import { createFileSystemTypesCache } from "fumadocs-twoslash/cache-fs";
import { codelists } from "@/lib/content-data";
import { remarkCodelistTable } from "@/lib/remark-codelist-table";
import { remarkProfileTree } from "@/lib/remark-profile-tree";

const blockidOptions: RemarkBlockIdOptions = {
	addDataAttribute: "feedback",
};

export default defineConfig({
	mdxOptions: {
		remarkPlugins: [
			remarkSteps,
			[remarkCodelistTable, codelists],
			remarkProfileTree,
			[remarkBlockId, blockidOptions],
		],
		remarkNpmOptions: {
			persist: {
				id: "pm",
			},
		},
		rehypeCodeOptions: {
			themes: {
				dark: "vitesse-dark",
				light: "vitesse-light",
			},
			defaultColor: false,
			transformers: [
				...(rehypeCodeDefaultOptions.transformers ?? []),
				transformerTwoslash({
					typesCache: createFileSystemTypesCache(),
				}),
			],
		},
	},
});
