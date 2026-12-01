import { defineErrorCodes } from "@node-zugferd/core/error";

export const SCH_ERROR_CODES = defineErrorCodes(
	(c) => ({
		MISSING_SCH_SCHEMA: c.errorCode({
			reason: ({ profileId }) =>
				`No Schematron schema found for profile "${profileId}".`,
			fix: "Provide a custom schema in the plugin options.",
			$InferData: {} as {
				profileId: string;
			},
		}),
		MISSING_SCH_RESOURCE: c.errorCode({
			reason: ({ resource }) =>
				`The Schematron resource "${resource}" is missing.`,
			fix: "Add the resource to the schema imports map or place it in the configured directory.",
			$InferData: {} as {
				resource: string;
			},
		}),
	}),
	{
		docsBaseUrl: "https://node-zugferd.com",
	},
);
