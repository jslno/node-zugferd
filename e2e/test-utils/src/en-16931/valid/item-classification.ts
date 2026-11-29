/* cSpell:disable */

import type { en16931 } from "@node-zugferd/en-16931";
import { simpleData } from "./simple.js";

export const itemClassificationData: typeof en16931.$Infer.Input = {
	...simpleData,
	transaction: {
		...simpleData.transaction,
		line: (simpleData.transaction?.line ?? []).map((line, index) =>
			index === 0
				? {
						...line,
						item: {
							...line.item,
							classification: [
								{
									classCode: {
										value: "23456789123",
										schemeId: "HS",
										schemeVersion: "2022",
									},
								},
								{
									classCode: {
										value: "44103103",
										schemeId: "TST",
									},
								},
							],
						},
					}
				: line,
		),
	},
};
