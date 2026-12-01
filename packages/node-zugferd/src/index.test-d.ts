import type { ZugferdError } from "@node-zugferd/core/error";
import { defineErrorCodes } from "@node-zugferd/core/error";
import { expectTypeOf, test } from "vitest";
import { zugferd } from "./index";

test("zugferd exposes typed base error codes", () => {
	const z = zugferd({ profiles: [] });

	const error = z.$ERROR_CODES.VALIDATION_ERROR({
		data: { message: "invalid invoice" },
	});

	expectTypeOf(error).toEqualTypeOf<
		ZugferdError<
			"VALIDATION_ERROR",
			{
				id?: string | undefined;
				message: string;
				issues?: unknown[] | undefined;
			}
		>
	>();

	// @ts-expect-error message is required
	z.$ERROR_CODES.VALIDATION_ERROR({ data: {} });
});

test("zugferd merges typed plugin error codes", () => {
	const pluginCodes = defineErrorCodes((ctx) => ({
		PLUGIN_E001: ctx.errorCode({
			reason: (data: { id: string }) => `Plugin error: ${data.id}`,
			$InferData: {} as { id: string },
		}),
	}));

	const z = zugferd({
		profiles: [],
		plugins: [{ id: "test-plugin", $ERROR_CODES: pluginCodes }],
	});

	const error = z.$ERROR_CODES.PLUGIN_E001({ data: { id: "invoice-1" } });

	expectTypeOf(error).toEqualTypeOf<
		ZugferdError<"PLUGIN_E001", { id: string }>
	>();

	// @ts-expect-error data is required
	z.$ERROR_CODES.PLUGIN_E001();

	const value: unknown = error;

	if (z.$ERROR_CODES.is(value)) {
		expectTypeOf(value.code).toEqualTypeOf<
			| "VALIDATION_ERROR"
			| "PROFILE_NOT_FOUND"
			| "PLUGIN_NOT_FOUND"
			| "INVALID_DATA_TYPE"
			| "PLUGIN_E001"
		>();
	}
});

test("zugferd infers plugin error codes from a predeclared array", () => {
	const pluginCodes = defineErrorCodes((ctx) => ({
		ARRAY_E001: ctx.errorCode({
			reason: (data: { id: string }) => `Array plugin error: ${data.id}`,
			$InferData: {} as { id: string },
		}),
	}));
	const plugins = [{ id: "array-plugin", $ERROR_CODES: pluginCodes }];

	const z = zugferd({
		profiles: [],
		plugins,
	});

	const error = z.$ERROR_CODES.ARRAY_E001({ data: { id: "invoice-1" } });

	expectTypeOf(error).toEqualTypeOf<
		ZugferdError<"ARRAY_E001", { id: string }>
	>();
});
