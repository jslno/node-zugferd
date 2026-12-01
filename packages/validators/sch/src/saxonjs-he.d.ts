declare module "saxonjs-he" {
	export type TransformOptions = {
		stylesheetFileName?: string | undefined;
		stylesheetText?: string | undefined;
		stylesheetInternal?: unknown;
		stylesheetBaseURI?: string | undefined;
		sourceFileName?: string | undefined;
		sourceText?: string | undefined;
		sourceNode?: unknown;
		sourceType?: string | undefined;
		destination?: string | undefined;
		documentPool?: Record<string, unknown> | undefined;
		[K in string]?: unknown;
	};

	export type TransformResult = {
		principalResult?: unknown;
		[K in string]?: unknown;
	};

	export type ResourceOptions = {
		text: string;
		type: string;
		[K in string]?: unknown;
	};

	export type XPathOptions = {
		namespaceContext?: Record<string, string> | undefined;
		[K in string]?: unknown;
	};

	export type SaxonJS = {
		transform(
			options: TransformOptions,
			execution: "async",
		): Promise<TransformResult>;
		transform(options: TransformOptions, execution?: "sync"): TransformResult;
		getResource(options: ResourceOptions): Promise<unknown>;
		XPath: {
			evaluate(
				expression: string,
				contextItem: unknown,
				options?: XPathOptions | undefined,
			): unknown;
		};
	};

	const SaxonJS: SaxonJS;
	export default SaxonJS;
}
