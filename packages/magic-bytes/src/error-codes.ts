import { defineErrorCodes } from "@node-zugferd/core/error";

export const MAGIC_BYTES_ERROR_CODES = defineErrorCodes(
	(c) => ({
		UNSUPPORTED_FILE_TYPE: c.errorCode({
			reason: "Unsupported file type",
		}),
	}),
	{
		docsBaseUrl: "https://node-zugferd.com",
	},
);
