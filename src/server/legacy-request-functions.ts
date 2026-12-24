import { createServerFn } from "@tanstack/react-start";
import { db } from "../db/index.ts";
import { requireRole } from "./auth.server.ts";
import { getLegacyReport } from "./legacy-requests.ts";

export const getLegacyReportFn = createServerFn({ method: "GET" })
	.validator((input: unknown) => {
		const periods = (input as { periods?: unknown } | null)?.periods;
		if (
			!Array.isArray(periods) ||
			periods.length > 50 ||
			!periods.every((code) => typeof code === "string")
		)
			throw new Error("Choose valid academic periods.");
		return { periods };
	})
	.handler(async ({ data }) =>
		getLegacyReport(db, await requireRole("admin"), data.periods),
	);
