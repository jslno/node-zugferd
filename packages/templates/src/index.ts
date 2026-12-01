import type { Awaitable, ZugferdPlugin } from "@node-zugferd/core";
import { NODE_ZUGFERD_VERSION } from "@node-zugferd/core";
import { ZugferdError } from "@node-zugferd/core/error";
import type { PDFDocument } from "pdf-lib";
import { TEMPLATES_ERROR_CODES } from "./error-codes";
import type { Template, TemplateContext, TemplatesOptions } from "./types";

declare module "@node-zugferd/core" {
	interface ZugferdPluginRegistry<ZugferdOpts, Options> {
		templates: {
			creator: typeof templates;
		};
	}
}

type HasRequiredKeys<T> = keyof {
	[K in keyof T as {} extends Pick<T, K> ? never : K]: T[K];
} extends never
	? false
	: true;

type PropsArgs<T> = [T] extends [never | undefined]
	? []
	: HasRequiredKeys<NonNullable<T>> extends true
		? [props: T]
		: [props?: T];

export const templates = <
	const Opts extends TemplatesOptions,
	const DefaultTemplate extends keyof Opts["templates"] | undefined = undefined,
>(
	options: Opts & { defaultTemplate?: DefaultTemplate },
) => {
	type T = keyof Opts["templates"] & string;
	return {
		id: "templates",
		version: NODE_ZUGFERD_VERSION,
		actions: (ctx) => {
			type TemplateFnResult = (
				ctx: TemplateContext,
			) => Promise<PDFDocument | string | ArrayBuffer | Uint8Array>;

			type TemplateFnBase = {
				<K extends T>(
					name: K | ((ctx: TemplateContext) => Awaitable<K>),
					...props: PropsArgs<
						Opts["templates"][K] extends Template<infer P, any> ? P : never
					>
				): TemplateFnResult;
			};

			type TemplateFn = DefaultTemplate extends T
				? {
						(
							...args: PropsArgs<
								Opts["templates"][DefaultTemplate] extends Template<
									infer P,
									any
								>
									? P
									: never
							>
						): TemplateFnResult;
					} & TemplateFnBase
				: TemplateFnBase;

			return {
				template: ((
					nameOrProps?:
						| string
						| ((ctx: TemplateContext) => Awaitable<T>)
						| Record<string, any>
						| undefined,
					props?: Record<string, any> | undefined,
				) => {
					let name: T | ((ctx: TemplateContext) => Awaitable<T>);
					if (
						!nameOrProps ||
						(typeof nameOrProps === "object" && nameOrProps !== null)
					) {
						if (!options.defaultTemplate) {
							throw ZugferdError.from(
								ctx,
								TEMPLATES_ERROR_CODES.INVALID_TEMPLATES_CONFIG({
									data: {
										message:
											"No template name provided and no default template configured.",
									},
								}),
							);
						}
						name = options.defaultTemplate;
						if (typeof nameOrProps === "object") {
							props = nameOrProps;
						}
					} else if (typeof nameOrProps === "string") {
						name = nameOrProps as T;
					}
					return async (ctx: TemplateContext) => {
						const templateName =
							typeof name === "function" ? await name(ctx) : name;
						const template = options.templates[templateName];
						if (!template) {
							throw ZugferdError.from(
								ctx.context,
								TEMPLATES_ERROR_CODES.TEMPLATE_NOT_FOUND({
									data: { name: templateName },
								}),
							);
						}
						const {
							template: render,
							props: propsSchema,
							transformProps,
						} = template;
						if (propsSchema) {
							const result = await propsSchema["~standard"].validate(props);
							if (result.issues) {
								throw ZugferdError.from(
									ctx.context,
									TEMPLATES_ERROR_CODES.INVALID_TEMPLATE_PROPS({
										data: {
											issues: result.issues,
										},
									}),
								);
							}
							props = result.value;
						}
						if (props && transformProps) {
							props = await transformProps(props, ctx);
						}

						return await render(props ?? {}, ctx);
					};
				}) as unknown as TemplateFn,
			};
		},
		$ERROR_CODES: TEMPLATES_ERROR_CODES,
		$Infer: {} as {
			DefaultTemplate: DefaultTemplate;
			Templates: T;
		},
	} satisfies ZugferdPlugin;
};

export type { StandardSchemaV1 } from "@node-zugferd/core";
export type * from "./types";
