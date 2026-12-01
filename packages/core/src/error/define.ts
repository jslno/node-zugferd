import type { ZugferdErrorCallParams } from "./error";
import { isZugferdError, ZugferdError } from "./error";

export type ErrorCodeDefinition<Data = any> = {
	reason: string | ((data: Data) => string);
	fix?: string | ((data: Data) => string);
	docs?: string | undefined;
	$InferData?: Data;
};

type InferData<Def> = Def extends { $InferData?: infer Data }
	? [unknown] extends [Data]
		? undefined
		: Exclude<Data, undefined>
	: undefined;

type HasRequiredFields<T> = Partial<T> extends T ? false : true;

type HandleArgs<Data> = keyof Data extends never
	? [props?: { data?: never } & ZugferdErrorCallParams]
	: HasRequiredFields<Data> extends false
		? [props?: { data: Data } & ZugferdErrorCallParams]
		: [props: { data: Data } & ZugferdErrorCallParams];

export type ErrorCodeHandle<
	Code extends string,
	Def extends ErrorCodeDefinition,
> = {
	(...args: HandleArgs<InferData<Def>>): ZugferdError<Code, InferData<Def>>;
	readonly code: Code;
	readonly definition: Def;

	is(error: unknown): error is ZugferdError<Code, InferData<Def>>;
};

export type ErrorCatalog<Codes extends Record<string, ErrorCodeDefinition>> = {
	is(error: unknown): error is ZugferdError<Extract<keyof Codes, string>, any>;
} & {
	[Code in Extract<keyof Codes, string>]: ErrorCodeHandle<Code, Codes[Code]>;
};

export type AnyErrorCatalog = {
	is(error: unknown): error is ZugferdError<string, any>;
};

function resolveValue<Value, Data>(
	value: Value | ((data: Data) => Value),
	data: Data,
): Value {
	return typeof value === "function"
		? (value as (data: Data) => Value)(data)
		: value;
}

function resolveDocsUrl(
	definition: ErrorCodeDefinition,
	docsBaseUrl: DefineErrorCodesOptions["docsBaseUrl"],
) {
	if (definition.docs === undefined) return undefined;

	const baseUrl =
		typeof docsBaseUrl === "function" ? docsBaseUrl() : docsBaseUrl;

	if (baseUrl === undefined) return definition.docs;
	return `${baseUrl.replace(/\/$/, "")}/${definition.docs.replace(/^\//, "")}`;
}

export const defineErrorCode = <Data>(config: ErrorCodeDefinition<Data>) =>
	config;

export type DefineErrorCodesOptions = {
	docsBaseUrl?: string | (() => string) | undefined;
};

export function defineErrorCodes<
	const T extends Record<string, ErrorCodeDefinition>,
>(
	input: T | ((ctx: { errorCode: typeof defineErrorCode }) => T),
	options?: DefineErrorCodesOptions | undefined,
) {
	const definitions =
		typeof input === "function" ? input({ errorCode: defineErrorCode }) : input;
	const catalog: Record<string, unknown> = {};

	for (const [code, definition] of Object.entries(definitions)) {
		const handle = (
			props: { data?: unknown } & ZugferdErrorCallParams = {},
		) => {
			const data = props.data ?? ("$InferData" in definition ? {} : undefined);
			return new ZugferdError({
				code,
				reason: resolveValue(definition.reason, data),
				fix:
					definition.fix !== undefined
						? resolveValue(definition.fix, data)
						: undefined,
				docs: resolveDocsUrl(definition, options?.docsBaseUrl),
				...props,
			});
		};

		Object.defineProperties(handle, {
			code: {
				value: code,
				enumerable: true,
			},
			definition: {
				value: definition,
				enumerable: false,
			},
			is: {
				value: (error: unknown) => isZugferdError(error) && error.code === code,
				enumerable: false,
			},
		});

		Object.defineProperty(catalog, code, {
			value: handle,
			enumerable: true,
		});
	}

	Object.defineProperty(catalog, "is", {
		value: (error: unknown) =>
			isZugferdError(error) && error.code in definitions,
		enumerable: false,
	});

	return catalog as ErrorCatalog<T>;
}
