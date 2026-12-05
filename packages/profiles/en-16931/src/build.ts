import type { ZugferdProfileBuildContext } from "@node-zugferd/core";
import type { InferOutput } from "@node-zugferd/data-types";
import type { ProfileData } from "@node-zugferd/utils";
import { base64 } from "@node-zugferd/utils";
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
	buildApplicableHeaderTradeAgreement(supplyChainTradeTransaction, data, ctx);
	buildApplicableHeaderTradeDelivery(supplyChainTradeTransaction, data, ctx);
	buildApplicableHeaderTradeSettlement(supplyChainTradeTransaction, data, ctx);
}

function buildIncludedSupplyChainTradeLineItems(
	supplyChainTradeTransaction: XMLBuilder,
	data: Data,
	ctx: ZugferdProfileBuildContext,
) {
	if (!data.transaction?.line.length) return;
	const { findAllNodes } = ctx;
	const lineNodes = findAllNodes(
		supplyChainTradeTransaction,
		(node) => node.node.nodeName === "ram:IncludedSupplyChainTradeLineItem",
	);
	for (let index = 0; index < data.transaction.line.length; index++) {
		const includedSupplyChainTradeLineItem = lineNodes[index];
		const line: LineInput = {
			data: data.transaction.line[index]!,
			index,
		};
		if (!includedSupplyChainTradeLineItem || !line.data) continue;

		buildSpecifiedTradeProduct(includedSupplyChainTradeLineItem, line, ctx);
		buildSpecifiedLineTradeAgreement(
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

function buildSpecifiedTradeProduct(
	includedSupplyChainTradeLineItem: XMLBuilder,
	{ data: line, index }: LineInput,
	{ findNode, setCachedNode }: ZugferdProfileBuildContext,
) {
	const specifiedTradeProduct = findNode(
		`BG-31[${index}]`,
		includedSupplyChainTradeLineItem,
		(node) => node.node.nodeName === "ram:SpecifiedTradeProduct",
		(fragment) => {
			const specifiedTradeProduct = fragment.ele("ram:SpecifiedTradeProduct");
			const refNode =
				findNode(
					`BG-29[${index}]`,
					includedSupplyChainTradeLineItem,
					(node) => node.node.nodeName === "ram:SpecifiedLineTradeAgreement",
				)?.node ?? null;
			includedSupplyChainTradeLineItem.node.insertBefore(
				specifiedTradeProduct.node,
				refNode,
			);
			return specifiedTradeProduct;
		},
	);

	if (line.item.sellerAssignedId) {
		const refNode =
			findNode(
				`BT-153[${index}]`,
				specifiedTradeProduct,
				(node) => node.node.nodeName === "ram:Name",
			)?.node ?? null;
		const sellerAssignedId = setCachedNode(
			`BT-155[${index}]`,
			fragment().ele("ram:SellerAssignedID"),
		);
		sellerAssignedId.txt(line.item.sellerAssignedId.identifier);
		specifiedTradeProduct.node.insertBefore(sellerAssignedId.node, refNode);
	}

	if (line.item.buyerAssignedId) {
		const refNode =
			findNode(
				`BT-153[${index}]`,
				specifiedTradeProduct,
				(node) => node.node.nodeName === "ram:Name",
			)?.node ?? null;
		const buyerAssignedId = setCachedNode(
			`BT-156[${index}]`,
			fragment().ele("ram:BuyerAssignedID"),
		);
		buyerAssignedId.txt(line.item.buyerAssignedId.identifier);
		specifiedTradeProduct.node.insertBefore(buyerAssignedId.node, refNode);
	}

	if (line.item.description) {
		specifiedTradeProduct.ele("ram:Description").txt(line.item.description);
	}

	if (line.item.attributes?.length && line.item.attributes.length > 0) {
		for (let j = 0; j < line.item.attributes.length; j++) {
			const attr = line.item.attributes[j]!;
			const applicableProductCharacteristic = setCachedNode(
				`BG-32[${index}][${j}]`,
				specifiedTradeProduct.ele("ram:ApplicableProductCharacteristic"),
			);
			if (attr.description) {
				applicableProductCharacteristic
					.ele("ram:Description")
					.txt(attr.description);
			}
			if (attr.value) {
				applicableProductCharacteristic.ele("ram:Value").txt(attr.value);
			}
		}
	}

	if (line.item.classification?.length) {
		for (let j = 0; j < line.item.classification.length; j++) {
			const classification = line.item.classification[j];
			if (!classification) continue;

			const designatedProductClassification = specifiedTradeProduct.ele(
				"ram:DesignatedProductClassification",
			);
			setCachedNode(
				`BT-158-00[${index}][${j}]`,
				designatedProductClassification,
			);

			if (classification.classCode) {
				const productClassificationCode =
					designatedProductClassification.ele("ram:ClassCode");
				productClassificationCode
					.txt(classification.classCode.identifier)
					.att("listID", classification.classCode.schemeId);
				if (classification.classCode.schemeVersion) {
					productClassificationCode.att(
						"listVersionID",
						classification.classCode.schemeVersion,
					);
				}
			}
		}
	}

	if (line.item.originTradeCountry) {
		setCachedNode(
			`BT-159-00[${index}]`,
			specifiedTradeProduct.ele("ram:OriginTradeCountry"),
		)
			.ele("ram:ID")
			.txt(line.item.originTradeCountry.value);
	}
}

function buildSpecifiedLineTradeAgreement(
	includedSupplyChainTradeLineItem: XMLBuilder,
	{ data: line, index }: LineInput,
	{ findNode, getCachedNode, setCachedNode }: ZugferdProfileBuildContext,
) {
	const specifiedLineTradeAgreement = findNode(
		`BG-29[${index}]`,
		includedSupplyChainTradeLineItem,
		(node) => node.node.nodeName === "ram:SpecifiedLineTradeAgreement",
		() =>
			includedSupplyChainTradeLineItem.ele("ram:SpecifiedLineTradeAgreement"),
	);

	if (line.priceDetails.associatedOrder) {
		const refNode =
			(
				getCachedNode(`BT-148-00[${index}]`) ||
				getCachedNode(`BT-146-00[${index}]`) ||
				setCachedNode(
					(node) =>
						node.node.nodeName === "ram:GrossPriceProductTradePrice"
							? `BT-148-00[${index}]`
							: `BT-146-00[${index}]`,
					specifiedLineTradeAgreement.find((node) =>
						[
							"ram:GrossPriceProductTradePrice",
							"ram:NetPriceProductTradePrice",
						].includes(node.node.nodeName),
					),
				)
			)?.node ?? null;
		const associatedOrder = setCachedNode(
			`BT-132-00[${index}]`,
			fragment().ele("ram:BuyerOrderReferencedDocument"),
		);
		specifiedLineTradeAgreement.node.insertBefore(
			associatedOrder.node,
			refNode,
		);

		if (line.priceDetails.associatedOrder.lineId) {
			setCachedNode(`BT-132[${index}]`, associatedOrder.ele("ram:LineID")).txt(
				line.priceDetails.associatedOrder.lineId,
			);
		}
	}
}

function buildSpecifiedLineTradeSettlement(
	includedSupplyChainTradeLineItem: XMLBuilder,
	{ data: line, index }: LineInput,
	{ findNode, findAllNodes, setCachedNode }: ZugferdProfileBuildContext,
) {
	if (!line.billing) return;
	const specifiedLineTradeSettlement = findNode(
		`BG-30-00[${index}]`,
		includedSupplyChainTradeLineItem,
		(node) => node.node.nodeName === "ram:SpecifiedLineTradeSettlement",
		() =>
			includedSupplyChainTradeLineItem.ele("ram:SpecifiedLineTradeSettlement"),
	);

	if (line.billing.allowances?.length && line.billing.allowances.length > 0) {
		const allowanceNodes = findAllNodes(
			specifiedLineTradeSettlement,
			(node) =>
				node.node.nodeName === "ram:SpecifiedTradeAllowanceCharge" &&
				[...node.node.childNodes].some(
					(child) =>
						child.nodeName === "ram:ChargeIndicator" &&
						[...child.childNodes].some(
							(c) =>
								c.nodeName === "udt:Indicator" &&
								c.textContent?.trim() === "false",
						),
				),
		);
		for (let j = 0; j < line.billing.allowances.length; j++) {
			const allowance = line.billing.allowances[j];
			const allowanceNode = allowanceNodes[j];
			if (!allowanceNode || !allowance) continue;

			if (typeof allowance.calculationPercent === "number") {
				const calculationPercent = fragment().ele("ram:CalculationPercent");
				calculationPercent.txt(allowance.calculationPercent.toString());
				const refNode =
					findNode(
						`BT-136[${index}][${j}]`,
						allowanceNode,
						(node) => node.node.nodeName === "ram:ActualAmount",
					)?.node ?? null;
				allowanceNode.node.insertBefore(calculationPercent.node, refNode);
			}

			if (allowance.basisAmount) {
				const basisAmount = fragment().ele("ram:BasisAmount");
				basisAmount.txt(allowance.basisAmount.value.toString());
				const refNode =
					findNode(
						`BT-136[${index}][${j}]`,
						allowanceNode,
						(node) => node.node.nodeName === "ram:ActualAmount",
					)?.node ?? null;
				allowanceNode.node.insertBefore(basisAmount.node, refNode);
			}
		}
	}

	if (line.billing.charges?.length && line.billing.charges.length > 0) {
		const allowanceNodes = findAllNodes(
			specifiedLineTradeSettlement,
			(node) =>
				node.node.nodeName === "ram:SpecifiedLineTradeAllowanceCharge" &&
				[...node.node.childNodes].some(
					(child) =>
						child.nodeName === "ram:ChargeIndicator" &&
						[...child.childNodes].some(
							(c) =>
								c.nodeName === "udt:Indicator" &&
								c.textContent?.trim() === "true",
						),
				),
		);
		for (let j = 0; j < line.billing.charges.length; j++) {
			const charge = line.billing.charges[j];
			const chargeNode = allowanceNodes[j];
			if (!chargeNode || !charge) continue;

			if (typeof charge.calculationPercent === "number") {
				const refNode =
					findNode(
						`BT-136[${index}][${j}]`,
						chargeNode,
						(node) => node.node.nodeName === "ram:ActualAmount",
					)?.node ?? null;
				const calculationPercent = fragment().ele("ram:CalculationPercent");
				calculationPercent.txt(charge.calculationPercent.toString());
				chargeNode.node.insertBefore(calculationPercent.node, refNode);
			}

			if (charge.basisAmount) {
				const refNode =
					findNode(
						`BT-136[${index}][${j}]`,
						chargeNode,
						(node) => node.node.nodeName === "ram:ActualAmount",
					)?.node ?? null;
				const basisAmount = fragment().ele("ram:BasisAmount");
				basisAmount.txt(charge.basisAmount.value.toString());
				chargeNode.node.insertBefore(basisAmount.node, refNode);
			}
		}
	}

	if (line.billing.additionalReferencedDocument) {
		const additionalReferencedDocument = setCachedNode(
			`BT-128-00[${index}]`,
			specifiedLineTradeSettlement.ele("ram:AdditionalReferencedDocument"),
		);

		if (line.billing.additionalReferencedDocument.issuerAssignedId) {
			additionalReferencedDocument
				.ele("ram:IssuerAssignedID")
				.txt(
					line.billing.additionalReferencedDocument.issuerAssignedId.identifier,
				);
		}

		additionalReferencedDocument
			.ele("ram:TypeCode")
			.txt(line.billing.additionalReferencedDocument.typeCode);

		if (line.billing.additionalReferencedDocument.referenceTypeCode) {
			additionalReferencedDocument
				.ele("ram:ReferenceTypeCode")
				.txt(line.billing.additionalReferencedDocument.referenceTypeCode);
		}
	}

	if (line.billing.accountingReference) {
		for (const accountingReference of Array.isArray(
			line.billing.accountingReference,
		)
			? (line.billing
					.accountingReference as (typeof line.billing.accountingReference)[])
			: [line.billing.accountingReference]) {
			const receivableSpecifiedTradeAccountingAccount =
				specifiedLineTradeSettlement.ele(
					"ram:ReceivableSpecifiedTradeAccountingAccount",
				);
			if (accountingReference.id) {
				receivableSpecifiedTradeAccountingAccount
					.ele("ram:ID")
					.txt(accountingReference.id);
			}
		}
	}
}

function buildApplicableHeaderTradeAgreement(
	supplyChainTradeTransaction: XMLBuilder,
	data: Data,
	ctx: ZugferdProfileBuildContext,
) {
	if (!data.transaction?.contract) return;
	const { findNode, getCachedNode, setCachedNode } = ctx;
	const applicableHeaderTradeAgreement = findNode(
		"BT-10-00",
		supplyChainTradeTransaction,
		(node) => node.node.nodeName === "ram:ApplicableHeaderTradeAgreement",
		(fragment) => {
			const applicableHeaderTradeAgreement = fragment.ele(
				"ram:ApplicableHeaderTradeAgreement",
			);
			const refNode =
				(
					getCachedNode("BG-13-00") ||
					getCachedNode("BG-19") ||
					setCachedNode(
						(node) =>
							node.node.nodeName === "ram:ApplicableHeaderTradeDelivery"
								? "BG-13-00"
								: "BG-19",
						supplyChainTradeTransaction.find((node) =>
							[
								"ram:ApplicableHeaderTradeDelivery",
								"ram:ApplicableHeaderTradeSettlement",
							].includes(node.node.nodeName),
						),
					)
				)?.node ?? null;
			supplyChainTradeTransaction.node.insertBefore(
				applicableHeaderTradeAgreement.node,
				refNode,
			);
			return applicableHeaderTradeAgreement;
		},
	);

	buildSellerTradeParty(applicableHeaderTradeAgreement, data, ctx);
	buildBuyerTradeParty(applicableHeaderTradeAgreement, data, ctx);

	if (data.transaction.contract.sellerOrderReferencedDocument) {
		const sellerOrderReferencedDocument = setCachedNode(
			"BT-14-00",
			fragment().ele("ram:SellerOrderReferencedDocument"),
		);
		const refNode =
			(
				getCachedNode("BT-13-00") ||
				getCachedNode("BT-12-00") ||
				setCachedNode(
					(node) =>
						node.node.nodeName === "ram:BuyerOrderReferencedDocument"
							? "BT-13-00"
							: "BT-12-00",
					applicableHeaderTradeAgreement.find((node) =>
						[
							"ram:BuyerOrderReferencedDocument",
							"ram:ContractReferencedDocument",
						].includes(node.node.nodeName),
					),
				)
			)?.node ?? null;
		applicableHeaderTradeAgreement.node.insertBefore(
			sellerOrderReferencedDocument.node,
			refNode,
		);

		if (
			data.transaction.contract.sellerOrderReferencedDocument.issuerAssignedId
		) {
			sellerOrderReferencedDocument
				.ele("ram:IssuerAssignedID")
				.txt(
					data.transaction.contract.sellerOrderReferencedDocument
						.issuerAssignedId,
				);
		}
	}

	if (
		data.transaction.contract.additionalSupportingDocuments?.length &&
		data.transaction.contract.additionalSupportingDocuments.length > 0
	) {
		for (const doc of data.transaction.contract.additionalSupportingDocuments) {
			const additionalReferencedDocument = applicableHeaderTradeAgreement.ele(
				"ram:AdditionalReferencedDocument",
			);
			additionalReferencedDocument
				.ele("ram:IssuerAssignedID")
				.txt(doc.issuerAssignedId);
			if (doc.uri) {
				additionalReferencedDocument.ele("ram:URIID").txt(doc.uri);
			}
			additionalReferencedDocument.ele("ram:TypeCode").txt("916");
			if (doc.name) {
				additionalReferencedDocument.ele("ram:Name").txt(doc.name);
			}
			if (doc.attachedDocument) {
				const attachmentBinaryObject = additionalReferencedDocument.ele(
					"ram:AttachmentBinaryObject",
				);
				attachmentBinaryObject
					.txt(base64.encode(doc.attachedDocument.content))
					.att("mimeCode", doc.attachedDocument.mimeType)
					.att("filename", doc.attachedDocument.filename);
			}
		}
	}

	if (data.transaction.contract.tenderOrLotReferences) {
		const tenderOrLotReferences = Array.isArray(
			data.transaction.contract.tenderOrLotReferences,
		)
			? data.transaction.contract.tenderOrLotReferences
			: [data.transaction.contract.tenderOrLotReferences];
		for (const tenderOrLotReference of tenderOrLotReferences) {
			const additionalReferencedDocument = applicableHeaderTradeAgreement.ele(
				"ram:AdditionalReferencedDocument",
			);
			if (tenderOrLotReference.issuerAssignedId) {
				additionalReferencedDocument
					.ele("ram:IssuerAssignedID")
					.txt(tenderOrLotReference.issuerAssignedId);
			}
			additionalReferencedDocument.ele("ram:TypeCode").txt("50");
		}
	}

	if (data.transaction.contract.invoicedObjectIdentifier) {
		const invoicedObjectIdentifiers = Array.isArray(
			data.transaction.contract.invoicedObjectIdentifier,
		)
			? (data.transaction.contract
					.invoicedObjectIdentifier as (typeof data.transaction.contract.invoicedObjectIdentifier)[])
			: [data.transaction.contract.invoicedObjectIdentifier];
		for (const invoicedObjectIdentifier of invoicedObjectIdentifiers) {
			const additionalReferencedDocument = applicableHeaderTradeAgreement.ele(
				"ram:AdditionalReferencedDocument",
			);
			if (invoicedObjectIdentifier.issuerAssignedId) {
				additionalReferencedDocument
					.ele("ram:IssuerAssignedID")
					.txt(invoicedObjectIdentifier.issuerAssignedId.identifier);
			}
			additionalReferencedDocument.ele("ram:TypeCode").txt("130");
			if (invoicedObjectIdentifier.referenceTypeCode) {
				additionalReferencedDocument
					.ele("ram:ReferenceTypeCode")
					.txt(invoicedObjectIdentifier.referenceTypeCode);
			}
		}
	}

	if (data.transaction.contract.projectReference) {
		const specifiedProcuringProject = setCachedNode(
			"BT-11-00",
			applicableHeaderTradeAgreement.ele("ram:SpecifiedProcuringProject"),
		);
		if (data.transaction.contract.projectReference.id) {
			specifiedProcuringProject
				.ele("ram:ID")
				.txt(data.transaction.contract.projectReference.id);
		}
		specifiedProcuringProject
			.ele("ram:Name")
			.txt(data.transaction.contract.projectReference.name);
	}
}

function buildSellerTradeParty(
	applicableHeaderTradeAgreement: XMLBuilder,
	data: Data,
	{ findNode, setCachedNode }: ZugferdProfileBuildContext,
) {
	if (!data.transaction?.contract) return;
	const sellerTradeParty = findNode(
		"BG-4",
		applicableHeaderTradeAgreement,
		(node) => node.node.nodeName === "ram:SellerTradeParty",
		(fragment) => {
			const sellerTradeParty = fragment.ele("ram:SellerTradeParty");
			const refNode =
				findNode(
					"BG-7",
					applicableHeaderTradeAgreement,
					(node) => node.node.nodeName === "ram:BuyerTradeParty",
				)?.node ?? null;
			applicableHeaderTradeAgreement.node.insertBefore(
				sellerTradeParty.node,
				refNode,
			);
			return sellerTradeParty;
		},
	);

	if (data.transaction.contract.seller.description) {
		const refNode =
			findNode(
				"BG-5",
				sellerTradeParty,
				(node) => node.node.nodeName === "ram:PostalTradeAddress",
			)?.node ?? null;
		const description = setCachedNode(
			"BT-33",
			fragment().ele("ram:Description"),
		);
		description.txt(data.transaction.contract.seller.description);
		sellerTradeParty.node.insertBefore(description.node, refNode);
	}

	if (data.transaction.contract.seller.contact) {
		const refNode =
			findNode(
				"BG-5",
				sellerTradeParty,
				(node) => node.node.nodeName === "ram:PostalTradeAddress",
			)?.node ?? null;
		for (const contact of Array.isArray(
			data.transaction.contract.seller.contact,
		)
			? (data.transaction.contract.seller
					.contact as (typeof data.transaction.contract.seller.contact)[])
			: [data.transaction.contract.seller.contact]) {
			const definedTradeContact = fragment().ele("ram:DefinedTradeContact");
			sellerTradeParty.node.insertBefore(definedTradeContact.node, refNode);

			if (contact.personName) {
				definedTradeContact.ele("ram:PersonName").txt(contact.personName);
			}
			if (contact.departmentName) {
				definedTradeContact
					.ele("ram:DepartmentName")
					.txt(contact.departmentName);
			}
			if (contact.phoneNumber) {
				definedTradeContact
					.ele("ram:TelephoneUniversalCommunication")
					.ele("ram:CompleteNumber")
					.txt(contact.phoneNumber);
			}
			if (contact.emailAddress) {
				definedTradeContact
					.ele("ram:EmailURIUniversalCommunication")
					.ele("ram:URIID")
					.txt(contact.emailAddress);
			}
		}
	}
}

function buildBuyerTradeParty(
	applicableHeaderTradeAgreement: XMLBuilder,
	data: Data,
	{ findNode, getCachedNode, setCachedNode }: ZugferdProfileBuildContext,
) {
	if (!data.transaction?.contract) return;
	const buyerTradeParty = findNode(
		"BG-7",
		applicableHeaderTradeAgreement,
		(node) => node.node.nodeName === "ram:BuyerTradeParty",
		(fragment) => {
			const buyerTradeParty = fragment.ele("ram:BuyerTradeParty");
			const refNode =
				(
					getCachedNode("BG-11") ||
					getCachedNode("BT-13-00") ||
					getCachedNode("BT-12-00") ||
					setCachedNode(
						(node) =>
							node.node.nodeName === "ram:SellerTaxRepresentativeParty"
								? "BG-11"
								: node.node.nodeName === "ram:BuyerOrderReferencedDocument"
									? "BT-13-00"
									: "BT-12-00",
						applicableHeaderTradeAgreement.find((node) =>
							[
								"ram:SellerTaxRepresentativeParty",
								"ram:BuyerOrderReferencedDocument",
								"ram:ContractReferencedDocument",
							].includes(node.node.nodeName),
						),
					)
				)?.node ?? null;
			applicableHeaderTradeAgreement.node.insertBefore(
				buyerTradeParty.node,
				refNode,
			);
			return buyerTradeParty;
		},
	);

	if (data.transaction.contract.buyer.organization) {
		const specifiedLegalOrganization = findNode(
			"BT-47-00",
			buyerTradeParty,
			(node) => node.node.nodeName === "ram:SpecifiedLegalOrganization",
			(fragment) => {
				const specifiedLegalOrganization = fragment.ele(
					"ram:SpecifiedLegalOrganization",
				);
				const refNode =
					findNode(
						"BG-8",
						buyerTradeParty,
						(node) => node.node.nodeName === "ram:PostalTradeAddress",
					)?.node ?? null;
				buyerTradeParty.node.insertBefore(
					specifiedLegalOrganization.node,
					refNode,
				);
				return specifiedLegalOrganization;
			},
		);

		if (data.transaction.contract.buyer.organization.tradingName) {
			specifiedLegalOrganization
				.ele("ram:TradingBusinessName")
				.txt(data.transaction.contract.buyer.organization.tradingName);
		}
	}

	if (data.transaction.contract.buyer.contact) {
		const refNode =
			findNode(
				"BG-8",
				buyerTradeParty,
				(node) => node.node.nodeName === "ram:PostalTradeAddress",
			)?.node ?? null;
		for (const contact of Array.isArray(data.transaction.contract.buyer.contact)
			? (data.transaction.contract.buyer
					.contact as (typeof data.transaction.contract.buyer.contact)[])
			: [data.transaction.contract.buyer.contact]) {
			const definedTradeContact = fragment().ele("ram:DefinedTradeContact");
			buyerTradeParty.node.insertBefore(definedTradeContact.node, refNode);

			if (contact.personName) {
				definedTradeContact.ele("ram:PersonName").txt(contact.personName);
			}
			if (contact.departmentName) {
				definedTradeContact
					.ele("ram:DepartmentName")
					.txt(contact.departmentName);
			}
			if (contact.phoneNumber) {
				definedTradeContact
					.ele("ram:TelephoneUniversalCommunication")
					.ele("ram:CompleteNumber")
					.txt(contact.phoneNumber);
			}
			if (contact.emailAddress) {
				definedTradeContact
					.ele("ram:EmailURIUniversalCommunication")
					.ele("ram:URIID")
					.txt(contact.emailAddress);
			}
		}
	}
}

function buildApplicableHeaderTradeDelivery(
	supplyChainTradeTransaction: XMLBuilder,
	data: Data,
	{ findNode, setCachedNode }: ZugferdProfileBuildContext,
) {
	if (!data.transaction?.delivery) return;
	const applicableHeaderTradeDelivery = findNode(
		"BG-13-00",
		supplyChainTradeTransaction,
		(node) => node.node.nodeName === "ram:ApplicableHeaderTradeDelivery",
		(fragment) => {
			const applicableHeaderTradeDelivery = fragment.ele(
				"ram:ApplicableHeaderTradeDelivery",
			);
			const refNode =
				findNode(
					"BG-19",
					supplyChainTradeTransaction,
					(node) =>
						node.node.nodeName === "ram:ApplicableHeaderTradeSettlement",
				)?.node ?? null;
			supplyChainTradeTransaction.node.insertBefore(
				applicableHeaderTradeDelivery.node,
				refNode,
			);
			return applicableHeaderTradeDelivery;
		},
	);

	if (data.transaction.delivery.associatedGoodsReceipt) {
		const receivingAdviceReferencedDocument = setCachedNode(
			"BT-15-00",
			applicableHeaderTradeDelivery.ele(
				"ram:ReceivingAdviceReferencedDocument",
			),
		);
		if (data.transaction.delivery.associatedGoodsReceipt.issuerAssignedId) {
			receivingAdviceReferencedDocument
				.ele("ram:IssuerAssignedID")
				.txt(data.transaction.delivery.associatedGoodsReceipt.issuerAssignedId);
		}
	}
}

function buildApplicableHeaderTradeSettlement(
	supplyChainTradeTransaction: XMLBuilder,
	data: Data,
	ctx: ZugferdProfileBuildContext,
) {
	if (!data.transaction?.debit) return;
	const { findNode, getCachedNode, setCachedNode } = ctx;
	const applicableHeaderTradeSettlement = findNode(
		"BG-19",
		supplyChainTradeTransaction,
		(node) => node.node.nodeName === "ram:ApplicableHeaderTradeSettlement",
		() =>
			supplyChainTradeTransaction.ele("ram:ApplicableHeaderTradeSettlement"),
	);

	buildSpecifiedTradeSettlementPaymentMeans(
		applicableHeaderTradeSettlement,
		data,
		ctx,
	);
	buildApplicableTradeTax(applicableHeaderTradeSettlement, data, ctx);

	if (data.transaction.debit.documentTotals.roundingAmount) {
		const specifiedTradeSettlementHeaderMonetarySummation = findNode(
			"BG-22",
			applicableHeaderTradeSettlement,
			(node) =>
				node.node.nodeName ===
				"ram:SpecifiedTradeSettlementHeaderMonetarySummation",
			(fragment) => {
				const specifiedTradeSettlementHeaderMonetarySummation = fragment.ele(
					"ram:SpecifiedTradeSettlementHeaderMonetarySummation",
				);
				const refNode =
					(
						getCachedNode("BG-3[0]") ||
						getCachedNode("BT-19-00") ||
						setCachedNode(
							(node) =>
								node.node.nodeName === "ram:InvoiceReferencedDocument"
									? "BG-3[0]"
									: "BT-19",
							applicableHeaderTradeSettlement.find((node) =>
								[
									"ram:InvoiceReferencedDocument",
									"ram:ReceivableSpecifiedTradeAccountingAccount",
								].includes(node.node.nodeName),
							),
						)
					)?.node ?? null;
				applicableHeaderTradeSettlement.node.insertBefore(
					specifiedTradeSettlementHeaderMonetarySummation.node,
					refNode,
				);
				return specifiedTradeSettlementHeaderMonetarySummation;
			},
		);
		const roundingAmount = fragment().ele("ram:RoundingAmount");
		roundingAmount.txt(
			data.transaction.debit.documentTotals.roundingAmount.value.toString(),
		);
		const refNode =
			findNode(
				"BT-112",
				specifiedTradeSettlementHeaderMonetarySummation,
				(node) => node.node.nodeName === "ram:GrandTotalAmount",
			)?.node ?? null;
		specifiedTradeSettlementHeaderMonetarySummation.node.insertBefore(
			roundingAmount.node,
			refNode,
		);
	}
}

function buildSpecifiedTradeSettlementPaymentMeans(
	applicableHeaderTradeSettlement: XMLBuilder,
	data: Data,
	{
		findNode,
		findAllNodes,
		getCachedNode,
		setCachedNode,
	}: ZugferdProfileBuildContext,
) {
	if (!data.transaction?.debit?.paymentMeans) return;
	const specifiedTradeSettlementPaymentMeans = findNode(
		"BG-16",
		applicableHeaderTradeSettlement,
		(node) => node.node.nodeName === "ram:SpecifiedTradeSettlementPaymentMeans",
		(fragment) => {
			const specifiedTradeSettlementPaymentMeans = fragment.ele(
				"ram:SpecifiedTradeSettlementPaymentMeans",
			);
			const refNode =
				applicableHeaderTradeSettlement.find(
					(node) => node.node.nodeName === "ram:ApplicableTradeTax",
				)?.node ?? null;
			applicableHeaderTradeSettlement.node.insertBefore(
				specifiedTradeSettlementPaymentMeans.node,
				refNode,
			);
			return specifiedTradeSettlementPaymentMeans;
		},
	);

	if (data.transaction.debit.paymentMeans.information) {
		const information = fragment()
			.ele("ram:Information")
			.txt(data.transaction.debit.paymentMeans.information);
		const refNode =
			(
				getCachedNode("BT-91-00") ||
				getCachedNode("BG-17[0]") ||
				setCachedNode(
					(node) =>
						node.node.nodeName === "ram:PayerPartyDebtorFinancialAccount"
							? "BT-91-00"
							: "BG-17[0]",
					specifiedTradeSettlementPaymentMeans.find((node) =>
						[
							"ram:PayerPartyDebtorFinancialAccount",
							"ram:PayeePartyCreditorFinancialAccount",
						].includes(node.node.nodeName),
					),
				)
			)?.node ?? null;
		specifiedTradeSettlementPaymentMeans.node.insertBefore(
			information.node,
			refNode,
		);
	}

	if (data.transaction.debit.paymentMeans.cardInfo) {
		const applicableTradeSettlementFinancialCard = fragment().ele(
			"ram:ApplicableTradeSettlementFinancialCard",
		);
		const refNode =
			(
				getCachedNode("BT-91-00") ||
				getCachedNode("BG-17[0]") ||
				setCachedNode(
					(node) =>
						node.node.nodeName === "ram:PayerPartyDebtorFinancialAccount"
							? "BT-91-00"
							: "BG-17[0]",
					specifiedTradeSettlementPaymentMeans.find((node) =>
						[
							"ram:PayerPartyDebtorFinancialAccount",
							"ram:PayeePartyCreditorFinancialAccount",
						].includes(node.node.nodeName),
					),
				)
			)?.node ?? null;
		specifiedTradeSettlementPaymentMeans.node.insertBefore(
			applicableTradeSettlementFinancialCard.node,
			refNode,
		);

		applicableTradeSettlementFinancialCard
			.ele("ram:ID")
			.txt(data.transaction.debit.paymentMeans.cardInfo.accountNumber);
		if (data.transaction.debit.paymentMeans.cardInfo.cardholderName) {
			applicableTradeSettlementFinancialCard
				.ele("ram:CardholderName")
				.txt(data.transaction.debit.paymentMeans.cardInfo.cardholderName);
		}
	}

	if (
		data.transaction.debit.paymentMeans.creditTransfers?.length &&
		data.transaction.debit.paymentMeans.creditTransfers.length > 0
	) {
		const creditTransferNodes = findAllNodes(
			specifiedTradeSettlementPaymentMeans,
			(node) => node.node.nodeName === "ram:PayeePartyCreditorFinancialAccount",
		);
		for (
			let i = 0;
			i < data.transaction.debit.paymentMeans.creditTransfers.length;
			i++
		) {
			const creditTransfer =
				data.transaction.debit.paymentMeans.creditTransfers[i];
			const creditTransferNode = creditTransferNodes[i];
			if (!creditTransferNode || !creditTransfer) continue;

			if (creditTransfer.accountName) {
				const accountName = fragment().ele("ram:AccountName");
				accountName.txt(creditTransfer.accountName);
				const refNode =
					findNode(
						`BT-84-0[${i}]`,
						creditTransferNode,
						(node) => node.node.nodeName === "ram:ProprietaryID",
					)?.node ?? null;
				creditTransferNode.node.insertBefore(accountName.node, refNode);
			}
		}
	}

	if (data.transaction.debit.paymentMeans.sellerBankDetails) {
		const payeeSpecifiedCreditorFinancialInstitution = setCachedNode(
			"BT-86-00",
			specifiedTradeSettlementPaymentMeans.ele(
				"ram:PayeeSpecifiedCreditorFinancialInstitution",
			),
		);
		if (data.transaction.debit.paymentMeans.sellerBankDetails.bic) {
			payeeSpecifiedCreditorFinancialInstitution
				.ele("ram:BICID")
				.txt(
					data.transaction.debit.paymentMeans.sellerBankDetails.bic.identifier,
				);
		}
	}
}

function buildApplicableTradeTax(
	applicableHeaderTradeSettlement: XMLBuilder,
	data: Data,
	{ findAllNodes, getCachedNode, setCachedNode }: ZugferdProfileBuildContext,
) {
	if (!data.transaction?.debit) return;
	const vatBreakdownNodes = findAllNodes(
		applicableHeaderTradeSettlement,
		(node) => node.node.nodeName === "ram:ApplicableTradeTax",
	);
	for (let i = 0; i < data.transaction.debit.vatBreakdown.length; i++) {
		const vatBreakdown = data.transaction.debit.vatBreakdown[i];
		const vatBreakdownNode = vatBreakdownNodes[i];
		if (!vatBreakdownNode || !vatBreakdown) continue;

		if (vatBreakdown.taxDueDate) {
			const taxPointDate = fragment().ele("ram:TaxPointDate");
			taxPointDate
				.ele("udt:DateString")
				.txt(vatBreakdown.taxDueDate.value)
				.att("format", vatBreakdown.taxDueDate.format);
			const refNode =
				(
					getCachedNode(`BT-8[${i}]`) ||
					getCachedNode(`BT-119[${i}]`) ||
					setCachedNode(
						(node) =>
							node.node.nodeName === "ram:DueDateTypeCode"
								? `BT-8[${i}]`
								: `BT-119[${i}]`,
						vatBreakdownNode.find((node) =>
							["ram:DueDateTypeCode", "ram:RateApplicablePercent"].includes(
								node.node.nodeName,
							),
						),
					)
				)?.node ?? null;
			vatBreakdownNode.node.insertBefore(taxPointDate.node, refNode);
		}
	}
}
