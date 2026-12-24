import { replaceSource } from "fumadocs-core/mdx-plugins/stringifier";
import type { Root } from "mdast";
import type { MdxJsxFlowElement } from "mdast-util-mdx";
import type { Transformer } from "unified";
import { visit } from "unist-util-visit";
import { profiles } from "./content-data";
import type { AnySchema } from "./profile-field-utils";
import {
	getProfileKeyFromMdxNode,
	stringifyProfileSchemaForLlm,
} from "./serialize-profile-schema";

/**
 * Replace the Markdown output of `ProfileTree` nodes with a serialized profile
 * schema for LLMs.
 */
export function remarkProfileTree(): Transformer<Root, Root> {
	return (tree, file) => {
		visit(tree, "mdxJsxFlowElement", (node: MdxJsxFlowElement) => {
			if (node.name !== "ProfileTree") return;

			const profileKey = getProfileKeyFromMdxNode(node);
			if (!profileKey || !(profileKey in profiles)) return;

			const profile = profiles[profileKey as keyof typeof profiles];
			replaceSource(
				file,
				node,
				stringifyProfileSchemaForLlm(profile.schema as AnySchema, profileKey),
				"markdown",
			);
		});
	};
}
