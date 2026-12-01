import { defineErrorCodes } from "@node-zugferd/core/error";

export const XSD_ERROR_CODES = defineErrorCodes(
	(c) => ({
		MISSING_XSD_SCHEMA: c.errorCode({
			reason: ({ profileId }) =>
				`No XSD schema found for profile "${profileId}".`,
			fix: "Provide a custom schema in the plugin options.",
			$InferData: {} as {
				profileId: string;
			},
		}),
	}),
	{
		docsBaseUrl: "https://node-zugferd.com",
	},
);
