import { asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "../db/schema.ts";
import {
	type ExerciseMaterials,
	legacyExercises,
	legacyRequests,
} from "../db/schema.ts";
import { compareAcademicPeriodCodes } from "../lib/academic-period.ts";
import type {
	LegacyExerciseValues,
	LegacyRequestValues,
} from "../lib/legacy-requests.ts";

type Database = NodePgDatabase<typeof schema>;
type Actor = { roles: readonly string[] };

export type LegacyRequestRow = typeof legacyRequests.$inferSelect & {
	exerciseName: string;
};
export type LegacyReport = {
	/** Every period with legacy requests, newest first. */
	periods: { code: string; count: number }[];
	/** The periods the rows come from, oldest first. */
	selected: string[];
	/** The requests of the selected periods, newest first. */
	rows: LegacyRequestRow[];
	/** The materials of the rows' lab exercises, by exercise ID. */
	materials: Record<string, ExerciseMaterials>;
	byLab: { labName: string; count: number }[];
};

/** PostgreSQL limits the parameters of one statement, so the import writes in batches. */
const BATCH_SIZE = 500;

/**
 * The previous SISLAB's requests for an admin's report. Without a known period
 * code, it reports the newest period that has legacy requests.
 */
export async function getLegacyReport(
	database: Database,
	actor: Actor,
	periodCodes: readonly string[],
): Promise<LegacyReport> {
	if (!actor.roles.includes("admin"))
		throw new Error("Only admins can view reports.");
	const periods = (
		await database
			.select({ code: legacyRequests.periodCode, count: count() })
			.from(legacyRequests)
			.groupBy(legacyRequests.periodCode)
	).sort((a, b) => compareAcademicPeriodCodes(b.code, a.code));
	const known = periods.map(({ code }) => code);
	const chosen = known.filter((code) => periodCodes.includes(code));
	const selected = (chosen.length > 0 ? chosen : known.slice(0, 1)).reverse();
	if (selected.length === 0)
		return { periods, selected, rows: [], materials: {}, byLab: [] };
	const [found, exercises, byLab] = await Promise.all([
		database
			.select({ request: legacyRequests, exerciseName: legacyExercises.name })
			.from(legacyRequests)
			.innerJoin(
				legacyExercises,
				eq(legacyRequests.exerciseId, legacyExercises.id),
			)
			.where(inArray(legacyRequests.periodCode, selected))
			.orderBy(
				desc(legacyRequests.sessionDate),
				desc(legacyRequests.startTime),
				desc(legacyRequests.submittedAt),
				asc(legacyRequests.id),
			),
		database.select().from(legacyExercises),
		database
			.select({ labName: legacyRequests.labName, count: count() })
			.from(legacyRequests)
			.where(inArray(legacyRequests.periodCode, selected))
			.groupBy(legacyRequests.labName)
			.orderBy(asc(legacyRequests.labName)),
	]);
	const rows = found.map(({ request, exerciseName }) => ({
		...request,
		exerciseName,
	}));
	const used = new Set(rows.map(({ exerciseId }) => exerciseId));
	const materials = Object.fromEntries(
		exercises
			.filter(({ id }) => used.has(id))
			.map((exercise) => [exercise.id, exercise.materials]),
	);
	return { periods, selected, rows, materials, byLab };
}

/** Adds legacy requests and their lab exercises, and updates the ones imported before. It never deletes any. */
export async function importLegacyRequests(
	database: Database,
	{
		rows,
		exercises,
	}: { rows: LegacyRequestValues[]; exercises: LegacyExerciseValues[] },
): Promise<void> {
	await database.transaction(async (transaction) => {
		if (exercises.length > 0)
			await transaction
				.insert(legacyExercises)
				.values(exercises)
				.onConflictDoUpdate({
					target: legacyExercises.id,
					set: {
						number: sql`excluded.number`,
						name: sql`excluded.name`,
						materials: sql`excluded.materials`,
					},
				});
		for (let start = 0; start < rows.length; start += BATCH_SIZE)
			await transaction
				.insert(legacyRequests)
				.values(rows.slice(start, start + BATCH_SIZE))
				.onConflictDoUpdate({
					target: legacyRequests.id,
					set: {
						periodCode: sql`excluded.period_code`,
						sessionDate: sql`excluded.session_date`,
						startTime: sql`excluded.start_time`,
						endTime: sql`excluded.end_time`,
						labName: sql`excluded.lab_name`,
						professorName: sql`excluded.professor_name`,
						careerName: sql`excluded.career_name`,
						subjectName: sql`excluded.subject_name`,
						students: sql`excluded.students`,
						teams: sql`excluded.teams`,
						exerciseId: sql`excluded.exercise_id`,
						note: sql`excluded.note`,
						changes: sql`excluded.changes`,
						submittedAt: sql`excluded.submitted_at`,
					},
				});
	});
}
