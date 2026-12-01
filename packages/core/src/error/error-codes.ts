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
	}),
	{
		docsBaseUrl: "https://node-zugferd.com",
	},
);
