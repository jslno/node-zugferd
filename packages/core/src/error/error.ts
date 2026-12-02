import type { ZugferdContext } from "../types";
import { reportZugferdError } from "./reporter";

export type ZugferdErrorCallParams = {
	cause?: unknown;
	sources?: string[];
};

function serializeCause(cause: unknown, seen = new Set<Error>()): unknown {
	if (cause instanceof Error) {
		// Detect circular references
		if (seen.has(cause)) {
			return { circular: true, name: cause.name, message: cause.message };
		}

		seen.add(cause);

		// For ZugferdError instances, use default serialization to avoid double-processing
		// the cause chain (ZugferdError.toJSON already calls serializeCause internally)
		const isZugferdError =
			typeof (cause as { code?: unknown }).code === "string" &&
			typeof (cause as { reason?: unknown }).reason === "string";

		if (isZugferdError) {
			return {
				...cause,
				name: cause.name,
				message: cause.message,
				stack: cause.stack,
				cause:
					cause.cause !== undefined
						? serializeCause(cause.cause, seen)
						: undefined,
			};
		}

		// Check if the error has a custom toJSON method that should be preserved
		const toJSON = (cause as { toJSON?: () => unknown }).toJSON;
		if (typeof toJSON === "function") {
			// Call the custom toJSON method to preserve custom JSON output
			const customJson = toJSON.call(cause);

			// If the custom toJSON returns an object, preserve it but ensure cause chain is serialized
			if (customJson && typeof customJson === "object" && customJson !== null) {
				const result = { ...customJson } as Record<string, unknown>;

				// Handle the cause if it exists and needs processing
				if (cause.cause !== undefined) {
					result.cause = serializeCause(cause.cause, seen);
				}

				return result;
			}
		}

		return {
			...cause,
			name: cause.name,
			message: cause.message,
			stack: cause.stack,
			cause:
				cause.cause !== undefined
					? serializeCause(cause.cause, seen)
					: undefined,
		};
	}

	return cause;
}

export class ZugferdError<
	Code extends string = string,
	Data = undefined,
> extends Error {
	declare name: "ZugferdError";

	readonly code: Code;
	readonly reason: string;
	readonly fix: string | undefined;
	readonly docs: string | undefined;
	readonly data: Data;
	readonly sources: string[] | undefined;

	get message() {
		return this.reason;
	}

	constructor(
		init: {
			code: Code;
			reason: string;
			fix?: string;
			docs?: string;
			data?: Data;
		} & ZugferdErrorCallParams,
		captureStackTrace: Function = ZugferdError,
	) {
		super(init.reason, { cause: init.cause });

		this.name = "ZugferdError";
		this.code = init.code;
		this.reason = init.reason;
		this.fix = init.fix;
		this.docs = init.docs;
		this.data = init.data as Data;
		this.sources = init.sources;

		Error.captureStackTrace?.(this, captureStackTrace);
	}

	static from<E extends ZugferdError<any, any>>(ctx: ZugferdContext, error: E) {
		reportZugferdError(error, ctx.options?.diagnostics?.reporters);
		return error;
	}

	toJSON() {
		return {
			name: this.name,
			code: this.code,
			reason: this.reason,
			fix: this.fix,
			docs: this.docs,
			data: this.data,
			sources: this.sources,
			cause: serializeCause(this.cause),
			stack: this.stack,
		};
	}
}

export function isZugferdError(error: unknown): error is ZugferdError {
	return (
		error instanceof Error &&
		typeof (error as { code?: unknown }).code === "string" &&
		typeof (error as { reason?: unknown }).reason === "string"
	);
}
