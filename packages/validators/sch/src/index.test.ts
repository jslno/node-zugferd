import fs from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import schemaSources from "virtual:node-zugferd/sch-schemas";
import type { ZugferdContext } from "@node-zugferd/core";
import { NODE_ZUGFERD_VERSION } from "@node-zugferd/core";
import { BASE_ERROR_CODES, ZugferdError } from "@node-zugferd/core/error";
import SaxonJS from "saxonjs-he";
import { describe, expect, it, vi } from "vitest";
import { sch } from ".";
import { SCH_ERROR_CODES } from "./error-codes";

const bundledSchemas = {
	minimum: "FACTUR-X_MINIMUM.sef.json",
	"basic-wl": "FACTUR-X_BASIC-WL.sef.json",
	basic: "FACTUR-X_BASIC.sef.json",
	"en-16931": "FACTUR-X_EN16931.sef.json",
	extended: "FACTUR-X_EXTENDED.sef.json",
} as const;

const bundledResources = Object.fromEntries(
	Object.entries(schemaSources).filter(([fileName]) =>
		fileName.endsWith(".xml"),
	),
);

const context = () => {
	const afterXMLBuild = vi.fn();
	return {
		afterXMLBuild,
		ctx: {
			logger: { warn: vi.fn() },
			options: { hooks: { afterXMLBuild } },
		} as unknown as ZugferdContext,
	};
};

const validate = (
	plugin: ReturnType<typeof sch>,
	ctx: ZugferdContext,
	profile: string,
	input: string | Uint8Array | ArrayBuffer,
) => plugin.actions(ctx).sch.validate(profile as never, input);

describe("sch", () => {
	it("exposes the plugin id, version, and bundled schemas", () => {
		const plugin = sch();

		expect(plugin.id).toBe("sch");
		expect(plugin.version).toBe(NODE_ZUGFERD_VERSION);
		expect(plugin.options.autoRun).toBe(true);
		for (const [profile, fileName] of Object.entries(bundledSchemas)) {
			const schema =
				plugin.options.schemaMap[
					profile as keyof typeof plugin.options.schemaMap
				];
			expect(schema).toMatchObject({
				content: expect.stringContaining(
					fileName.replace(".sef.json", "_codedb.xml"),
				),
				imports: expect.objectContaining({
					[fileName.replace(".sef.json", "_codedb.xml")]:
						expect.stringContaining("<codedb>"),
				}),
			});
		}
		expect(sch({ autoRun: false }).options.autoRun).toBe(false);
	});

	it("embeds bundled SEF files unchanged", () => {
		for (const file of Object.values(bundledSchemas)) {
			const source = fs.readFileSync(
				join(import.meta.dirname, "..", "schemas", file),
				"utf-8",
			);
			expect(schemaSources[file]).toBe(source);
		}
	});

	it("accepts a profile object and validates decoded bytes", async () => {
		const { ctx } = context();
		const actions = sch().actions(ctx).sch;

		await expect(
			actions.validate(
				{ id: "minimum" } as never,
				new TextEncoder().encode(validMinimumInvoice),
			),
		).resolves.toBeUndefined();
	});

	it("rejects an invoice with Schematron findings", async () => {
		const { ctx } = context();

		await expect(
			validate(sch(), ctx, "minimum", invalidMinimumInvoice),
		).rejects.toMatchObject({
			name: "ZugferdError",
			code: BASE_ERROR_CODES.VALIDATION_ERROR.code,
			message: expect.stringContaining("BR-01"),
		});
	});

	it("validates a schema loaded from the filesystem", async () => {
		const { ctx } = context();
		const plugin = sch({
			schemaMap: {
				note: {
					path: join(
						import.meta.dirname,
						"..",
						"schemas",
						bundledSchemas.minimum,
					),
				},
			},
		});

		await expect(
			validate(plugin, ctx, "note", validMinimumInvoice),
		).resolves.toBeUndefined();
		await expect(
			validate(plugin, ctx, "note", invalidMinimumInvoice),
		).rejects.toThrow(ZugferdError);
	});

	it("resolves nested resources from the schema directory", async () => {
		const { ctx } = context();
		const tempDir = fs.mkdtempSync(join(tmpdir(), "zugferd-sch-"));
		const resourceFileName = bundledSchemas.minimum.replace(
			".sef.json",
			"_codedb.xml",
		);
		const nestedReference = `lists/${resourceFileName}`;

		try {
			fs.mkdirSync(join(tempDir, "lists"));
			fs.writeFileSync(
				join(tempDir, "rules.sef.json"),
				(schemaSources[bundledSchemas.minimum] ?? "").replaceAll(
					resourceFileName,
					nestedReference,
				),
				"utf-8",
			);
			fs.writeFileSync(join(tempDir, resourceFileName), "<codedb/>", "utf-8");
			fs.writeFileSync(
				join(tempDir, "lists", resourceFileName),
				schemaSources[resourceFileName] ?? "",
				"utf-8",
			);

			const plugin = sch({
				schemaMap: {
					nested: { path: join(tempDir, "rules.sef.json") },
				},
			});
			const transform = vi.spyOn(SaxonJS, "transform").mockResolvedValue({
				principalResult:
					'<svrl:schematron-output xmlns:svrl="http://purl.oclc.org/dsdl/svrl"/>',
			} as never);

			try {
				await expect(
					validate(plugin, ctx, "nested", validMinimumInvoice),
				).resolves.toBeUndefined();

				const documentPool = transform.mock.calls[0]?.[0].documentPool ?? {};
				const nestedDocument = documentPool[nestedReference];
				expect(nestedDocument).toBeDefined();
				expect(
					Number(SaxonJS.XPath.evaluate("count(/codedb/cl)", nestedDocument)),
				).toBeGreaterThan(0);
			} finally {
				transform.mockRestore();
			}
		} finally {
			fs.rmSync(tempDir, { recursive: true, force: true });
		}
	});

	it("validates an inline schema with bundled resources", async () => {
		const { ctx } = context();
		const plugin = sch({
			schemaMap: {
				minimum: {
					content: schemaSources[bundledSchemas.minimum] ?? "",
					imports: bundledResources,
				},
			},
		});

		await expect(
			validate(plugin, ctx, "minimum", validMinimumInvoice),
		).resolves.toBeUndefined();
	});

	it("adds supplied resources to the document pool without source references", async () => {
		const { ctx } = context();
		const transform = vi.spyOn(SaxonJS, "transform").mockResolvedValue({
			principalResult:
				'<svrl:schematron-output xmlns:svrl="http://purl.oclc.org/dsdl/svrl"/>',
		} as never);
		const plugin = sch({
			schemaMap: {
				custom: {
					content: "{}",
					imports: { "codes.xml": "<codes/>" },
				},
			},
		});

		try {
			await expect(
				validate(plugin, ctx, "custom", validMinimumInvoice),
			).resolves.toBeUndefined();

			expect(
				transform.mock.calls[0]?.[0].documentPool?.["codes.xml"],
			).toBeDefined();
		} finally {
			transform.mockRestore();
		}
	});

	it("validates every schema in a profile schema list", async () => {
		const { ctx } = context();
		const schema = {
			content: schemaSources[bundledSchemas.minimum] ?? "",
			imports: bundledResources,
		};
		const transform = vi
			.spyOn(SaxonJS, "transform")
			.mockResolvedValueOnce({
				principalResult:
					'<svrl:schematron-output xmlns:svrl="http://purl.oclc.org/dsdl/svrl"/>',
			} as never)
			.mockResolvedValueOnce({
				principalResult:
					'<svrl:schematron-output xmlns:svrl="http://purl.oclc.org/dsdl/svrl"><svrl:failed-assert><svrl:text>second schema failed</svrl:text></svrl:failed-assert></svrl:schematron-output>',
			} as never);

		try {
			await expect(
				validate(
					sch({ schemaMap: { multi: [schema, schema] } }),
					ctx,
					"multi",
					validMinimumInvoice,
				),
			).rejects.toMatchObject({
				code: BASE_ERROR_CODES.VALIDATION_ERROR.code,
				message: expect.stringContaining("second schema failed"),
			});
			expect(transform).toHaveBeenCalledTimes(2);
		} finally {
			transform.mockRestore();
		}
	});

	it("resolves the codedb dependency referenced by a bundled SEF", async () => {
		const { ctx } = context();
		const transform = vi.spyOn(SaxonJS, "transform");
		const getResource = vi.spyOn(SaxonJS, "getResource");
		const resourceFileName = bundledSchemas.minimum.replace(
			".sef.json",
			"_codedb.xml",
		);

		await expect(
			validate(sch(), ctx, "minimum", validMinimumInvoice),
		).resolves.toBeUndefined();

		const codedb = schemaSources[resourceFileName] ?? "";
		const codedbCall = getResource.mock.calls.findIndex(
			([options]) => options.text === codedb,
		);
		expect(codedbCall).toBeGreaterThanOrEqual(0);

		const codedbDocument = await getResource.mock.results[codedbCall]?.value;
		const documentPool = transform.mock.calls[0]?.[0].documentPool ?? {};
		expect(Object.keys(documentPool)).toEqual(
			expect.arrayContaining([
				expect.stringContaining(resourceFileName),
				resourceFileName,
			]),
		);
		expect(
			Object.values(documentPool).some(
				(document) => document === codedbDocument,
			),
		).toBe(true);
	});

	it("resolves resources from the pool instead of the SEF build path", async () => {
		const { ctx } = context();
		const readFileSync = vi.spyOn(fs, "readFileSync");

		await expect(
			validate(sch(), ctx, "minimum", validMinimumInvoice),
		).resolves.toBeUndefined();

		const buildPathReads = readFileSync.mock.calls.filter(([path]) =>
			String(path).includes("FACTUR-X_MINIMUM_codedb.xml"),
		);
		expect(buildPathReads).toEqual([]);
		readFileSync.mockRestore();
	});

	it("throws when an inline resource is missing", async () => {
		const { ctx } = context();
		const plugin = sch({
			schemaMap: {
				minimum: {
					content: schemaSources[bundledSchemas.minimum] ?? "",
				},
			},
		});

		await expect(
			validate(plugin, ctx, "minimum", validMinimumInvoice),
		).rejects.toMatchObject({
			name: "ZugferdError",
			code: SCH_ERROR_CODES.MISSING_SCH_RESOURCE.code,
			message: expect.stringContaining("is missing"),
		});
	});

	it("rejects unknown profiles", async () => {
		const { ctx } = context();

		await expect(
			validate(sch(), ctx, "xrechnung", "<Invoice/>"),
		).rejects.toMatchObject({
			name: "ZugferdError",
			code: SCH_ERROR_CODES.MISSING_SCH_SCHEMA.code,
			message: 'No Schematron schema found for profile "xrechnung".',
		});
	});

	it("validates built XML when autoRun is enabled and forwards the hook", async () => {
		const automatic = context();
		const hooks = sch().init(automatic.ctx)?.options.hooks;
		await hooks?.afterXMLBuild?.({
			profile: { id: "minimum" },
			xml: validMinimumInvoice,
			context: automatic.ctx,
		} as never);
		expect(automatic.afterXMLBuild).toHaveBeenCalledOnce();

		const failing = context();
		const failingHooks = sch().init(failing.ctx)?.options.hooks;
		await expect(
			failingHooks?.afterXMLBuild?.({
				profile: { id: "minimum" },
				xml: invalidMinimumInvoice,
				context: failing.ctx,
			} as never),
		).rejects.toThrow(ZugferdError);
		expect(failing.afterXMLBuild).not.toHaveBeenCalled();

		const skipped = context();
		expect(sch({ autoRun: false }).init(skipped.ctx)).toBeUndefined();
		const skippedHooks = sch().init(skipped.ctx)?.options.hooks;
		await skippedHooks?.afterXMLBuild?.({
			profile: { id: "xrechnung" },
			xml: "<Invoice/>",
			context: skipped.ctx,
		} as never);
		expect(skipped.afterXMLBuild).toHaveBeenCalledOnce();
	});
});

const validMinimumInvoice = `<?xml version="1.0" encoding="UTF-8"?><rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:qdt="urn:un:unece:uncefact:data:standard:QualifiedDataType:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100"><rsm:ExchangedDocumentContext><ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>urn:factur-x.eu:1p0:minimum</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter></rsm:ExchangedDocumentContext><rsm:ExchangedDocument><ram:ID>471102</ram:ID><ram:TypeCode>380</ram:TypeCode><ram:IssueDateTime><udt:DateTimeString format="102">20200305</udt:DateTimeString></ram:IssueDateTime></rsm:ExchangedDocument><rsm:SupplyChainTradeTransaction><ram:ApplicableHeaderTradeAgreement><ram:SellerTradeParty><ram:Name>Lieferant GmbH</ram:Name><ram:PostalTradeAddress><ram:CountryID>DE</ram:CountryID></ram:PostalTradeAddress><ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">DE123456789</ram:ID></ram:SpecifiedTaxRegistration><ram:SpecifiedTaxRegistration><ram:ID schemeID="FC">201/113/40209</ram:ID></ram:SpecifiedTaxRegistration></ram:SellerTradeParty><ram:BuyerTradeParty><ram:Name>Kunden AG Frankreich</ram:Name></ram:BuyerTradeParty></ram:ApplicableHeaderTradeAgreement><ram:ApplicableHeaderTradeDelivery></ram:ApplicableHeaderTradeDelivery><ram:ApplicableHeaderTradeSettlement><ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode><ram:SpecifiedTradeSettlementHeaderMonetarySummation><ram:TaxBasisTotalAmount>198</ram:TaxBasisTotalAmount><ram:TaxTotalAmount currencyID="EUR">37.62</ram:TaxTotalAmount><ram:GrandTotalAmount>235.62</ram:GrandTotalAmount><ram:DuePayableAmount>235.62</ram:DuePayableAmount></ram:SpecifiedTradeSettlementHeaderMonetarySummation></ram:ApplicableHeaderTradeSettlement></rsm:SupplyChainTradeTransaction></rsm:CrossIndustryInvoice>`;

const invalidMinimumInvoice = `<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"/>`;
