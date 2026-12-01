import type { StandardSchemaV1 } from "@node-zugferd/core";
import { defineErrorCodes, formatIssuePath } from "@node-zugferd/core/error";

export const TEMPLATES_ERROR_CODES = defineErrorCodes(
	(c) => ({
		INVALID_TEMPLATES_CONFIG: c.errorCode({
			reason: ({ message }) => message,
			$InferData: {} as {
				message: string;
			},
		}),
		TEMPLATE_NOT_FOUND: c.errorCode({
			reason: ({ name }) => `Template "${name}" not found.`,
			$InferData: {} as {
				name: string;
			},
		}),
		INVALID_TEMPLATE_PROPS: c.errorCode({
			reason: ({ issues }) => {
				const formattedIssues = issues
					.map(
						(issue) =>
							` - ${issue.path?.length ? `[${formatIssuePath(issue.path)}] ` : ""}${issue.message}`,
					)
					.join("\n");
				return `Validation failed with the following issues:\n${formattedIssues}`;
			},
			$InferData: {} as {
				issues: readonly StandardSchemaV1.Issue[];
			},
		}),
	}),
	{
		docsBaseUrl: "https://node-zugferd.com",
	},
);
