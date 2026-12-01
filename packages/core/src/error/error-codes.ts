import type { StandardSchemaV1 } from "@standard-schema/spec";
import type { BaseIssue } from "../data-types";
import { defineErrorCodes } from "./define";

export const BASE_ERROR_CODES = defineErrorCodes(
	(c) => ({
		VALIDATION_ERROR: c.errorCode({
			reason: ({ message }) => message,
			$InferData: {} as {
				id?: string | undefined;
				message: string;
				issues?: unknown[] | undefined;
			},
		}),
		PROFILE_NOT_FOUND: c.errorCode({
			reason: ({ id }) => `Profile with id "${id}" not found.`,
			$InferData: {} as {
				id: string;
			},
		}),
		PLUGIN_NOT_FOUND: c.errorCode({
			reason: ({ id }) => `Plugin with id "${id}" not found.`,
			$InferData: {} as {
				id: string;
			},
		}),
		INVALID_DATA_TYPE: c.errorCode({
			reason: ({ issues }) => {
				const formattedIssues = issues
					.map(
						(issue) =>
							` - ${issue.path?.length ? `[${issue.path.join(".")}] ` : ""}${issue.message}`,
					)
					.join("\n");
				return `Parsing failed with the following issues:\n${formattedIssues}`;
			},
			$InferData: {} as {
				issues:
					| [BaseIssue<unknown>, ...BaseIssue<unknown>[]]
					| readonly StandardSchemaV1.Issue[];
			},
		}),
	}),
	{
		docsBaseUrl: "https://node-zugferd.com",
	},
);
