import type { ZugferdPlugin } from "@node-zugferd/core";
import { NODE_ZUGFERD_VERSION } from "@node-zugferd/core";
import { ZugferdError } from "@node-zugferd/core/error";
import { MAGIC_BYTES_ERROR_CODES } from "./error-codes";
import { defaultMimeTypes, verifyMagicBytes } from "./mime-types";
import type { MagicBytesOptions } from "./types";

declare module "@node-zugferd/core" {
	interface ZugferdPluginRegistry<ZugferdOpts, Options> {
		"magic-bytes": {
			creator: typeof magicBytes;
		};
	}
}

export const magicBytes = (options?: MagicBytesOptions | undefined) => {
	const opts = {
		overrideDefaults: false,
		...(options ?? {}),
	} satisfies MagicBytesOptions;
	const mimeTypes =
		opts.overrideDefaults &&
		opts.customMimeTypes?.length &&
		opts.customMimeTypes.length > 0
			? opts.customMimeTypes
			: [...defaultMimeTypes, ...(opts?.customMimeTypes ?? [])];

	return {
		id: "magic-bytes",
		version: NODE_ZUGFERD_VERSION,
		init: (ctx) => {
			return {
				options: {
					advanced: {
						handleBinaryObject: async (ctx) => {
							if (!verifyMagicBytes(ctx.data, mimeTypes)) {
								throw ZugferdError.from(
									ctx.context,
									MAGIC_BYTES_ERROR_CODES.UNSUPPORTED_FILE_TYPE(),
								);
							}

							await ctx.context.options.advanced?.handleBinaryObject?.(ctx);
						},
					},
				},
			};
		},
		options: opts,
		$ERROR_CODES: MAGIC_BYTES_ERROR_CODES,
	} satisfies ZugferdPlugin;
};

export type * from "./types";
