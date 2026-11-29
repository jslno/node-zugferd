import { DurableObject } from "cloudflare:workers";

const CLAIM_KEY = "claim";

// Shorter than the queue retry delay (3 hours) so a crashed worker's claim
// expires before the message is retried. Long enough to cover a normal create.
const STALE_CLAIM_MS = 60 * 60 * 1000;

type Claim = {
	status: "pending" | "created";
	token: string;
	claimedAt: number;
};

/**
 * One instance per Message-ID. Durable Objects are single-threaded and their
 * storage operations are transactional, so only one concurrent caller can win
 * the claim.
 */
export class IssueClaim extends DurableObject {
	async claim(): Promise<string | null> {
		const now = Date.now();
		const current = this.ctx.storage.kv.get<Claim>(CLAIM_KEY);

		if (
			current?.status === "created" ||
			(current?.status === "pending" &&
				now - current.claimedAt < STALE_CLAIM_MS)
		) {
			return null;
		}

		const token = crypto.randomUUID();
		this.ctx.storage.kv.put<Claim>(CLAIM_KEY, {
			status: "pending",
			token,
			claimedAt: now,
		});
		return token;
	}

	async complete(token: string): Promise<void> {
		const current = this.ctx.storage.kv.get<Claim>(CLAIM_KEY);
		if (!current || current.status !== "pending" || current.token !== token) {
			return;
		}

		this.ctx.storage.kv.put<Claim>(CLAIM_KEY, {
			...current,
			status: "created",
		});
	}

	async release(token: string): Promise<void> {
		const current = this.ctx.storage.kv.get<Claim>(CLAIM_KEY);
		if (!current || current.token !== token) return;

		this.ctx.storage.kv.delete(CLAIM_KEY);
	}
}

async function getStub(env: Env, idempotencyKey: string) {
	const digest = await crypto.subtle.digest(
		"SHA-256",
		new TextEncoder().encode(idempotencyKey),
	);
	const name = [...new Uint8Array(digest)]
		.map((byte) => byte.toString(16).padStart(2, "0"))
		.join("");

	return env.ISSUE_CLAIMS.get(env.ISSUE_CLAIMS.idFromName(name));
}

export async function claimIssue(
	env: Env,
	idempotencyKey: string,
): Promise<string | null> {
	const stub = await getStub(env, idempotencyKey);
	return stub.claim();
}

export async function completeIssue(
	env: Env,
	idempotencyKey: string,
	token: string,
): Promise<void> {
	const stub = await getStub(env, idempotencyKey);
	await stub.complete(token);
}

export async function releaseIssue(
	env: Env,
	idempotencyKey: string,
	token: string,
): Promise<void> {
	const stub = await getStub(env, idempotencyKey);
	await stub.release(token);
}
