import { defineErrorCodes } from "@node-zugferd/core/error";

export const DEFAULT_TEMPLATE_ERROR_CODES = defineErrorCodes(
	(c) => ({
		UNSUPPORTED_PROFILE: c.errorCode({
			reason: ({ id }) => `Unsupported profile "${id}".`,
			fix: ({ supportedProfiles }) =>
				`Supported profiles are: ${supportedProfiles.join(", ")}`,
			docs: "/docs/plugins/templates#options",
			$InferData: {} as {
				id: string;
				supportedProfiles: readonly string[];
			},
		}),
		UNSUPPORTED_LOCALE: c.errorCode({
			reason: ({ locale }) => `Unsupported locale "${locale}".`,
			fix: ({ supportedLocales }) =>
				`Supported locales are: ${supportedLocales.join(", ")}`,
			docs: "/docs/plugins/templates#options",
			$InferData: {} as {
				locale: string;
				supportedLocales: string[];
			},
		}),
	}),
	{
		docsBaseUrl: "https://node-zugferd.com",
	},
);
