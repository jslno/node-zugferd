import type { ZugferdProfileBuildContext } from "@node-zugferd/core";
import type { InferOutput } from "@node-zugferd/data-types";
import type { ProfileData } from "@node-zugferd/utils";
import { fragment } from "xmlbuilder2";
import type { XMLBuilder } from "xmlbuilder2/lib/interfaces";
import type { schema } from "./schema";

type Data = ProfileData<InferOutput<typeof schema>>;
type LineData = NonNullable<NonNullable<Data["transaction"]>["line"]>[number];
type LineInput = {
	index: number;
	data: LineData;
};

export function build(data: Data, ctx: ZugferdProfileBuildContext) {
	if (!data.transaction) return;
	const { root, findNode } = ctx;
	const cii = root.first();

	const supplyChainTradeTransaction = findNode(
		"BG-25-00",
		cii,
		(node) => node.node.nodeName === "rsm:SupplyChainTradeTransaction",
		() => cii.ele("rsm:SupplyChainTradeTransaction"),
	);

	buildIncludedSupplyChainTradeLineItems(
		supplyChainTradeTransaction,
		data,
		ctx,
	);
}

function buildIncludedSupplyChainTradeLineItems(
	supplyChainTradeTransaction: XMLBuilder,
	data: Data,
	ctx: ZugferdProfileBuildContext,
) {
	if (!data.transaction?.line.length) return;
	const { getCachedNode, setCachedNode } = ctx;
	const refNode =
		(
			getCachedNode("BT-10-00") ||
			getCachedNode("BT-13-00") ||
			getCachedNode("BG-19") ||
			setCachedNode(
				(node) =>
					node.node.nodeName === "ram:ApplicableHeaderTradeAgreement"
						? "BT-10-00"
						: node.node.nodeName === "ram:ApplicableHeaderTradeDelivery"
							? "BT-13-00"
							: "BG-19",
				supplyChainTradeTransaction.find((node) =>
					[
						"ram:ApplicableHeaderTradeAgreement",
						"ram:ApplicableHeaderTradeDelivery",
						"ram:ApplicableHeaderTradeSettlement",
					].includes(node.node.nodeName),
				),
			)
		)?.node ?? null;
	for (let index = 0; index < data.transaction.line.length; index++) {
		const line: LineInput = {
			data: data.transaction.line[index]!,
			index,
		};
		const includedSupplyChainTradeLineItem = fragment().ele(
			"ram:IncludedSupplyChainTradeLineItem",
		);
		supplyChainTradeTransaction.node.insertBefore(
			includedSupplyChainTradeLineItem.node,
			refNode,
		);

		buildAssociatedDocumentLineDocument(
			includedSupplyChainTradeLineItem,
			line,
			ctx,
		);
		buildSpecifiedTradeProduct(includedSupplyChainTradeLineItem, line, ctx);
		buildSpecifiedLineTradeAgreement(
			includedSupplyChainTradeLineItem,
			line,
			ctx,
		);
		buildSpecifiedLineTradeDelivery(
			includedSupplyChainTradeLineItem,
			line,
			ctx,
		);
		buildSpecifiedLineTradeSettlement(
			includedSupplyChainTradeLineItem,
			line,
			ctx,
		);
	}
}

function buildAssociatedDocumentLineDocument(
	includedSupplyChainTradeLineItem: XMLBuilder,
	{ data: line, index }: LineInput,
	{ setCachedNode }: ZugferdProfileBuildContext,
) {
	if (!line.position) return;
	const associatedDocumentLineDocument = setCachedNode(
		`BT-126-00[${index}]`,
		includedSupplyChainTradeLineItem.ele("ram:AssociatedDocumentLineDocument"),
	);
	associatedDocumentLineDocument
		.ele("ram:LineID")
		.txt(line.position.lineId.identifier);

	if (line.position.includedNote) {
		const notes = Array.isArray(line.position.includedNote)
			? line.position.includedNote
			: [line.position.includedNote];

		for (const note of notes) {
			const includedNote =
				associatedDocumentLineDocument.ele("ram:IncludedNote");
			if (note?.content) {
				includedNote.ele("ram:Content").txt(note.content);
			}
		}
	}
}

function buildSpecifiedTradeProduct(
	includedSupplyChainTradeLineItem: XMLBuilder,
	{ data: line, index }: LineInput,
	{ setCachedNode }: ZugferdProfileBuildContext,
) {
	if (!line.item) return;
	const specifiedTradeProduct = setCachedNode(
		`BG-31[${index}]`,
		includedSupplyChainTradeLineItem.ele("ram:SpecifiedTradeProduct"),
	);
	if (line.item.globalId) {
		setCachedNode(`BT-157[${index}]`, specifiedTradeProduct.ele("ram:GlobalID"))
			.txt(line.item.globalId.identifier)
			.att("schemeID", line.item.globalId.schemeId);
	}
	setCachedNode(`BT-153[${index}]`, specifiedTradeProduct.ele("ram:Name")).txt(
		line.item.name,
	);
}

function buildSpecifiedLineTradeAgreement(
	includedSupplyChainTradeLineItem: XMLBuilder,
	line: LineInput,
	ctx: ZugferdProfileBuildContext,
) {
	if (!line.data.priceDetails) return;
	const { setCachedNode } = ctx;
	const specifiedLineTradeAgreement = setCachedNode(
		`BG-29[${line.index}]`,
		includedSupplyChainTradeLineItem.ele("ram:SpecifiedLineTradeAgreement"),
	);
	buildGrossPriceProductTradePrice(specifiedLineTradeAgreement, line, ctx);
	buildNetPriceProductTradePrice(specifiedLineTradeAgreement, line, ctx);
}

function buildGrossPriceProductTradePrice(
	specifiedLineTradeAgreement: XMLBuilder,
	{ data: line, index }: LineInput,
	{ setCachedNode }: ZugferdProfileBuildContext,
) {
	if (!line.priceDetails.grossPrice) return;
	const grossPriceProductTradePrice = setCachedNode(
		`BT-148-00[${index}]`,
		specifiedLineTradeAgreement.ele("ram:GrossPriceProductTradePrice"),
	);
	if (typeof line.priceDetails.grossPrice.chargeAmount === "number") {
		grossPriceProductTradePrice
			.ele("ram:ChargeAmount")
			.txt(line.priceDetails.grossPrice.chargeAmount.toString());
	}

	if (
		line.priceDetails.grossPrice.basisQuantity !== null &&
		line.priceDetails.grossPrice.basisQuantity !== undefined
	) {
		const { value, unitCode } =
			typeof line.priceDetails.grossPrice.basisQuantity === "number"
				? {
						value: line.priceDetails.grossPrice.basisQuantity,
					}
				: line.priceDetails.grossPrice.basisQuantity;
		const basisQuantity = grossPriceProductTradePrice
			.ele("ram:BasisQuantity")
			.txt(value.toString());
		if (unitCode) {
			basisQuantity.att("unitCode", unitCode);
		}
	}

	if (line.priceDetails.grossPrice.discount) {
		const discounts = Array.isArray(line.priceDetails.grossPrice.discount)
			? (line.priceDetails.grossPrice
					.discount as (typeof line.priceDetails.grossPrice.discount)[])
			: [line.priceDetails.grossPrice.discount];
		for (const discount of discounts) {
			const appliedTradeAllowanceCharge = grossPriceProductTradePrice.ele(
				"ram:AppliedTradeAllowanceCharge",
			);
			appliedTradeAllowanceCharge
				.ele("ram:ChargeIndicator")
				.ele("udt:Indicator")
				.txt("false");
			if (discount.actualAmount) {
				appliedTradeAllowanceCharge
					.ele("ram:ActualAmount")
					.txt(discount.actualAmount.toString());
			}
		}
	}
}

function buildNetPriceProductTradePrice(
	specifiedLineTradeAgreement: XMLBuilder,
	{ data: line, index }: LineInput,
	{ setCachedNode }: ZugferdProfileBuildContext,
) {
	if (!line.priceDetails.netPrice) return;
	const netPriceProductTradePrice = setCachedNode(
		`BT-146-00[${index}]`,
		specifiedLineTradeAgreement.ele("ram:NetPriceProductTradePrice"),
	);

	netPriceProductTradePrice
		.ele("ram:ChargeAmount")
		.txt(line.priceDetails.netPrice.chargeAmount.toString());

	if (
		line.priceDetails.netPrice.basisQuantity !== null &&
		line.priceDetails.netPrice.basisQuantity !== undefined
	) {
		const { value, unitCode } =
			typeof line.priceDetails.netPrice.basisQuantity === "number"
				? {
						value: line.priceDetails.netPrice.basisQuantity,
					}
				: line.priceDetails.netPrice.basisQuantity;
		const basisQuantity = netPriceProductTradePrice
			.ele("ram:BasisQuantity")
			.txt(value.toString());
		if (unitCode) {
			basisQuantity.att("unitCode", unitCode);
		}
	}
}

function buildSpecifiedLineTradeDelivery(
	includedSupplyChainTradeLineItem: XMLBuilder,
	{ data: line, index }: LineInput,
	{ setCachedNode }: ZugferdProfileBuildContext,
) {
	if (!line.delivery) return;
	const specifiedLineTradeDelivery = setCachedNode(
		`BT-129-00[${index}]`,
		includedSupplyChainTradeLineItem.ele("ram:SpecifiedLineTradeDelivery"),
	);

	if (line.delivery.billedQuantity) {
		const billedQuantity = specifiedLineTradeDelivery
			.ele("ram:BilledQuantity")
			.txt(line.delivery.billedQuantity.value.toString());
		billedQuantity.att("unitCode", line.delivery.billedQuantity.unitCode);
	}
}

function buildSpecifiedLineTradeSettlement(
	includedSupplyChainTradeLineItem: XMLBuilder,
	line: LineInput,
	ctx: ZugferdProfileBuildContext,
) {
	if (!line.data.billing) return;
	const { setCachedNode } = ctx;
	const specifiedLineTradeSettlement = setCachedNode(
		`BG-30-00[${line.index}]`,
		includedSupplyChainTradeLineItem.ele("ram:SpecifiedLineTradeSettlement"),
	);

	buildApplicableTradeTax(specifiedLineTradeSettlement, line, ctx);

	if (line.data.billing.invoicePeriod) {
		const billingSpecifiedPeriod = specifiedLineTradeSettlement.ele(
			"ram:BillingSpecifiedPeriod",
		);
		if (line.data.billing.invoicePeriod.startDate) {
			billingSpecifiedPeriod
				.ele("ram:StartDateTime")
				.ele("udt:DateTimeString")
				.txt(line.data.billing.invoicePeriod.startDate.value)
				.att("format", line.data.billing.invoicePeriod.startDate.format);
		}

		if (line.data.billing.invoicePeriod.endDate) {
			billingSpecifiedPeriod
				.ele("ram:EndDateTime")
				.ele("udt:DateTimeString")
				.txt(line.data.billing.invoicePeriod.endDate.value)
				.att("format", line.data.billing.invoicePeriod.endDate.format);
		}
	}

	buildAllowances(specifiedLineTradeSettlement, line, ctx);
	buildCharges(specifiedLineTradeSettlement, line, ctx);

	if (line.data.billing.itemTotals) {
		const specifiedTradeSettlementLineMonetarySummation = setCachedNode(
			`BT-131-00[${line.index}]`,
			specifiedLineTradeSettlement.ele(
				"ram:SpecifiedTradeSettlementLineMonetarySummation",
			),
		);
		if (line.data.billing.itemTotals.lineTotalAmount) {
			specifiedTradeSettlementLineMonetarySummation
				.ele("ram:LineTotalAmount")
				.txt(line.data.billing.itemTotals.lineTotalAmount.value.toString());
		}
	}
}

function buildApplicableTradeTax(
	specifiedLineTradeSettlement: XMLBuilder,
	{ data: line }: LineInput,
	_ctx: ZugferdProfileBuildContext,
) {
	if (
		!line.billing?.vatBreakdown ||
		(typeof line.billing.vatBreakdown !== "object" &&
			!Array.isArray(line.billing?.vatBreakdown))
	)
		return;
	for (const vatBreakdown of Array.isArray(line.billing.vatBreakdown)
		? (line.billing.vatBreakdown as NonNullable<
				NonNullable<typeof line.billing>["vatBreakdown"]
			>[])
		: [line.billing.vatBreakdown]) {
		const applicableTradeTax = specifiedLineTradeSettlement.ele(
			"ram:ApplicableTradeTax",
		);

		applicableTradeTax.ele("ram:TypeCode").txt(vatBreakdown.typeCode);
		applicableTradeTax
			.ele("ram:CategoryCode")
			.txt(vatBreakdown.categoryCode.value);
		if (typeof vatBreakdown.rateApplicablePercent === "number") {
			applicableTradeTax
				.ele("ram:RateApplicablePercent")
				.txt(vatBreakdown.rateApplicablePercent.toString());
		}
	}
}

function buildAllowances(
	specifiedLineTradeSettlement: XMLBuilder,
	{ data: line }: LineInput,
	_ctx: ZugferdProfileBuildContext,
) {
	if (
		!line.billing?.allowances?.length ||
		line.billing?.allowances.length === 0
	)
		return;
	for (const allowance of line.billing.allowances) {
		const specifiedTradeAllowanceCharge = specifiedLineTradeSettlement.ele(
			"ram:SpecifiedTradeAllowanceCharge",
		);
		specifiedTradeAllowanceCharge
			.ele("ram:ChargeIndicator")
			.ele("udt:Indicator")
			.txt("false");

		specifiedTradeAllowanceCharge
			.ele("ram:ActualAmount")
			.txt(allowance.actualAmount.value.toString());
		if (allowance.reasonCode) {
			specifiedTradeAllowanceCharge
				.ele("ram:ReasonCode")
				.txt(allowance.reasonCode.value);
		}
		if (allowance.reason) {
			specifiedTradeAllowanceCharge.ele("ram:Reason").txt(allowance.reason);
		}
	}
}

function buildCharges(
	specifiedLineTradeSettlement: XMLBuilder,
	{ data: line }: LineInput,
	_ctx: ZugferdProfileBuildContext,
) {
	if (!line.billing?.charges?.length || line.billing?.charges.length === 0)
		return;
	for (const charge of line.billing.charges) {
		const specifiedTradeAllowanceCharge = specifiedLineTradeSettlement.ele(
			"ram:SpecifiedTradeAllowanceCharge",
		);
		specifiedTradeAllowanceCharge
			.ele("ram:ChargeIndicator")
			.ele("udt:Indicator")
			.txt("true");

		specifiedTradeAllowanceCharge
			.ele("ram:ActualAmount")
			.txt(charge.actualAmount.value.toString());
		if (charge.reasonCode) {
			const reasonCode = specifiedTradeAllowanceCharge
				.ele("ram:ReasonCode")
				.txt(charge.reasonCode.value);
			if ((charge.reasonCode.codelist as string) === "untdid5153") {
				reasonCode.att("listID", "5153");
			}
		}
		if (charge.reason) {
			specifiedTradeAllowanceCharge.ele("ram:Reason").txt(charge.reason);
		}
	}
}
