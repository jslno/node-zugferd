import { expectTypeOf, test } from "vitest";
import { defineErrorCodes } from "./define";
import type { ZugferdError } from "./error";
import { mergeErrorCodes } from "./merge";

test("mergeErrorCodes merges catalog types", () => {
	const core = defineErrorCodes((ctx) => ({
		CORE_E001: ctx.errorCode({
			reason: "core",
			$InferData: {} as { id: string },
		}),
	}));
	const parser = defineErrorCodes({
		PARSE_E001: {
			reason: "parse",
		},
	});

	const errors = mergeErrorCodes(core, parser);

	const coreError = errors.CORE_E001({ data: { id: "1" } });
	const parseError = errors.PARSE_E001();

	expectTypeOf(coreError).toEqualTypeOf<
		ZugferdError<"CORE_E001", { id: string }>
	>();
	expectTypeOf(parseError).toEqualTypeOf<
		ZugferdError<"PARSE_E001", undefined>
	>();
});

test("mergeErrorCodes preserves catalog types for arrays and array spreads", () => {
	const core = defineErrorCodes({
		CORE_E001: { reason: "core" },
	});
	const parser = defineErrorCodes({
		PARSE_E001: { reason: "parse" },
	});
	const catalogs = [parser];

	const arrayErrors = mergeErrorCodes(...catalogs);
	const spreadErrors = mergeErrorCodes(core, ...catalogs);

	expectTypeOf(arrayErrors.PARSE_E001()).toEqualTypeOf<
		ZugferdError<"PARSE_E001", undefined>
	>();
	expectTypeOf(spreadErrors.CORE_E001()).toEqualTypeOf<
		ZugferdError<"CORE_E001", undefined>
	>();
	expectTypeOf(spreadErrors.PARSE_E001()).toEqualTypeOf<
		ZugferdError<"PARSE_E001", undefined>
	>();
});

test("mergeErrorCodes is() narrows merged codes", () => {
	const core = defineErrorCodes({
		CORE_E001: { reason: "core" },
	});
	const parser = defineErrorCodes({
		PARSE_E001: { reason: "parse" },
	});

	const errors = mergeErrorCodes(core, parser);
	const value: unknown = null;

	if (errors.is(value)) {
		expectTypeOf(value.code).toEqualTypeOf<"CORE_E001" | "PARSE_E001">();
	}
});

test("mergeErrorCodes uses the last catalog handle for duplicate codes", () => {
	const first = defineErrorCodes((ctx) => ({
		DUPLICATE: ctx.errorCode({
			reason: "first",
			$InferData: {} as { id: string },
		}),
	}));
	const second = defineErrorCodes((ctx) => ({
		DUPLICATE: ctx.errorCode({
			reason: "second",
			$InferData: {} as { name: string },
		}),
	}));

	const errors = mergeErrorCodes(first, second);
	const error = errors.DUPLICATE({ data: { name: "later" } });

	expectTypeOf(error).toEqualTypeOf<
		ZugferdError<"DUPLICATE", { name: string }>
	>();
	// @ts-expect-error The first catalog handle must not remain callable.
	errors.DUPLICATE({ data: { id: "earlier" } });
});
