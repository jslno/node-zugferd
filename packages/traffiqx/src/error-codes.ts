import { defineErrorCodes } from "@node-zugferd/core/error";

const formatDocumentSize = (bytes: number) => {
	return "";
};

export const TRAFFIQX_ERROR_CODES = defineErrorCodes((c) => ({
	UNKNOWN_TRAFFIQX_PROVIDER: c.errorCode({
		reason: ({ id }) => `Unknown TRAFFIQX provider "${id}"`,
		$InferData: {} as {
			id: string;
		},
	}),
	TRAFFIQX_DOCUMENT_TOO_LARGE: c.errorCode({
		reason: "The document is too large to upload.",
		fix: ({ maxSize }) =>
			`Keep the document size smaller than ${formatDocumentSize(maxSize)}.`,
		$InferData: {} as {
			maxSize: number;
		},
	}),
	MISSING_TRAFFIQX_ACCESS_TOKEN: c.errorCode({
		reason: "Missing TRAFFIQX access token",
		fix: "Add your access token to the input or plugin options.",
	}),
}));
