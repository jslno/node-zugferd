import { env } from "cloudflare:workers";
import type { Source } from "mailparser";
import { parseAddressHeader, simpleParser } from "mailparser";
import picomatch from "picomatch";

export const matchesAllowedSenders = picomatch(
	env.ALLOWED_SENDERS.split(",").map((entry) => entry.trim()),
);

export const parseEmailsFromHeader = (header: string) => {
	return parseAddressHeader(header).value.reduce((acc, email) => {
		if (!email.address) return acc;
		acc.add(email.address);
		return acc;
	}, new Set<string>());
};

const AUTHENTICATION_SERVICE_IDENTIFIER = "mx.cloudflare.net";

type AuthenticationMethod = string[];

function parseAuthenticationResults(headers: Headers) {
	const value = headers.get("Authentication-Results");
	if (!value) return null;

	// Cloudflare prepends its result, while senders may append their own values.
	const firstValue = value.split(",")[0] ?? "";
	const [identifier, ...entries] = firstValue.split(";");
	if (identifier?.trim().toLowerCase() !== AUTHENTICATION_SERVICE_IDENTIFIER) {
		return null;
	}

	return entries.map(
		(entry): AuthenticationMethod => entry.trim().toLowerCase().split(/\s+/),
	);
}

export function hasAuthenticatedSender(headers: Headers, sender: string) {
	const methods = parseAuthenticationResults(headers);
	if (!methods) return false;

	const dmarcMethods = methods.filter(([method]) =>
		method?.startsWith("dmarc="),
	);
	if (dmarcMethods.length === 0) return false;

	const senderAddress = sender.toLowerCase();
	const senderDomain = senderAddress.split("@").pop() ?? "";

	return dmarcMethods.every(([method, ...properties]) => {
		if (method !== "dmarc=pass") return false;

		const fromProperty = properties.find((property) =>
			property.startsWith("header.from="),
		);
		if (!fromProperty) return true;

		const authenticatedFrom = fromProperty
			.slice("header.from=".length)
			.replace(/^<|>$/g, "");
		return (
			authenticatedFrom === senderAddress || authenticatedFrom === senderDomain
		);
	});
}

export const parseEmail = async (source: Source) => {
	return await simpleParser(source, {
		skipImageLinks: true,
		skipTextToHtml: true,
	});
};
