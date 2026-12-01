/**
 * A compiled Schematron stylesheet stored inline as SEF JSON.
 *
 * SaxonJS HE executes compiled SEF stylesheets, so `content` must be the JSON
 * representation of a compiled stylesheet. Resources referenced with `doc()`
 * can be supplied through `imports`.
 */
export type InlineSchema = {
	/** Contents of the compiled stylesheet. */
	content: string;
	/** XML resources referenced by the stylesheet, keyed by URI or file name. */
	imports?: Record<string, string> | undefined;
};

/**
 * A compiled Schematron stylesheet read from the filesystem at validation time.
 */
export type FileSchema = {
	/** Path to the compiled SEF JSON file. */
	path: string;
	/** Directory used to resolve XML resources referenced by the stylesheet. */
	dir?: string | undefined;
};

export type SchemaMapEntry = InlineSchema | FileSchema;
export type SchemaMap = Record<string, SchemaMapEntry | SchemaMapEntry[]>;

export type SCHOptions = {
	/**
	 * Whether to automatically run validation after processing the document.
	 *
	 * @default true
	 */
	autoRun?: boolean | undefined;
	schemaMap?: SchemaMap | undefined;
};

export type ResolvedSCHOptions<
	Opts extends SCHOptions = SCHOptions,
	BundledSchemas extends SchemaMap = SchemaMap,
> = Omit<Opts, "autoRun" | "schemaMap"> & {
	autoRun: boolean;
	schemaMap: BundledSchemas &
		(Opts["schemaMap"] extends SchemaMap ? Opts["schemaMap"] : {});
};
