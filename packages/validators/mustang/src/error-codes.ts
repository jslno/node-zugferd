import { defineErrorCodes } from "@node-zugferd/core/error";

export const MUSTANG_ERROR_CODES = defineErrorCodes((c) => ({
	FAILED_PARSING_MUSTANG_OUTPUT: c.errorCode({
		reason: "Failed to parse Mustang validation output.",
	}),
}));
