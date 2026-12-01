import { expectTypeOf, test } from "vitest";
import { defineErrorCodes } from "./define";
import type { ZugferdError } from "./error";

test("defineErrorCodes infers required data", () => {
	const errors = defineErrorCodes((ctx) => ({
		VALIDATION_ERROR: ctx.errorCode({
			reason: (data: { validator: string; profile: string }) =>
				`${data.validator}:${data.profile}`,
			$InferData: {} as {
				validator: string;
				profile: string;
			},
		}),
	}));

	const error = errors.VALIDATION_ERROR({
		data: {
			validator: "xsd",
			profile: "en16931",
		},
	});

	expectTypeOf(error).toEqualTypeOf<
		ZugferdError<"VALIDATION_ERROR", { validator: string; profile: string }>
	>();
	expectTypeOf(error.data).toEqualTypeOf<{
		validator: string;
		profile: string;
	}>();

	// @ts-expect-error data is required
	errors.VALIDATION_ERROR();

	// @ts-expect-error wrong data shape
	errors.VALIDATION_ERROR({ data: { validator: "xsd" } });
});

test("defineErrorCodes supports no-data codes", () => {
	const errors = defineErrorCodes({
		PLAIN: {
			reason: "plain",
		},
	});

	const error = errors.PLAIN();
	expectTypeOf(error).toEqualTypeOf<ZugferdError<"PLAIN", undefined>>();

	// @ts-expect-error data is not allowed
	errors.PLAIN({ data: { nope: true } });
});

test("defineErrorCodes permits optional data", () => {
	const errors = defineErrorCodes((ctx) => ({
		OPTIONAL: ctx.errorCode({
			reason: (data: { detail?: string }) => data.detail ?? "Failed",
			$InferData: {} as { detail?: string },
		}),
	}));

	const error = errors.OPTIONAL();
	expectTypeOf(error).toEqualTypeOf<
		ZugferdError<"OPTIONAL", { detail?: string }>
	>();
});

test("catalog is() narrows by code", () => {
	const errors = defineErrorCodes({
		A: { reason: "a" },
		B: { reason: "b" },
	});

	const value: unknown = null;

	if (errors.is(value)) {
		expectTypeOf(value.code).toEqualTypeOf<"A" | "B">();
	}

	if (errors.A.is(value)) {
		expectTypeOf(value.code).toEqualTypeOf<"A">();
		expectTypeOf(value).toEqualTypeOf<ZugferdError<"A", undefined>>();
	}
});
