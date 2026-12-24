import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../db/schema.ts";
import { legacyExercises, legacyRequests } from "../db/schema.ts";
import type { LegacyRequestValues } from "../lib/legacy-requests.ts";
import { getLegacyReport, importLegacyRequests } from "./legacy-requests.ts";

const connectionString = process.env.DATABASE_URL_TEST;
if (!connectionString) {
	throw new Error(
		"Set DATABASE_URL_TEST to a dedicated, migrated PostgreSQL database.",
	);
}
const pool = new Pool({ connectionString });
const database = drizzle(pool, { schema });
const admin = { roles: ["admin"] };
const ids: string[] = [];
const exercise = {
	id: randomUUID(),
	number: "1",
	name: "Titulación",
	materials: {
		reagents: [{ name: "NaOH", amount: 10, unit: "g", basis: "team" as const }],
		equipment: [],
		waste: [],
	},
};

after(async () => {
	await database.delete(legacyRequests).where(inArray(legacyRequests.id, ids));
	await database
		.delete(legacyExercises)
		.where(eq(legacyExercises.id, exercise.id));
	await pool.end();
});

function legacyRequest(
	values: Partial<LegacyRequestValues>,
): LegacyRequestValues {
	const id = randomUUID();
	ids.push(id);
	return {
		id,
		periodCode: "2998-1",
		sessionDate: "2998-02-03",
		startTime: "08:00:00",
		endTime: "10:00:00",
		labName: "Lab A",
		professorName: "Ana López",
		careerName: "Ing. Minero",
		subjectName: "Química I",
		students: 20,
		teams: 5,
		exerciseId: exercise.id,
		note: null,
		changes: {
			omittedReagents: [],
			addedReagents: [],
			addedEquipment: [],
			addedWaste: [],
		},
		submittedAt: new Date("2998-01-20T12:00:00Z"),
		...values,
	};
}

test("imports legacy requests repeatedly and reports them by period", async () => {
	const older = legacyRequest({});
	const newer = legacyRequest({ sessionDate: "2998-02-10", labName: "Lab B" });
	const summer = legacyRequest({ periodCode: "2998-V" });
	const latest = legacyRequest({ periodCode: "2998-2" });
	await importLegacyRequests(database, {
		rows: [older, newer, summer, latest],
		exercises: [exercise],
	});
	await importLegacyRequests(database, {
		rows: [{ ...older, note: "Corregida" }],
		exercises: [exercise],
	});

	const report = await getLegacyReport(database, admin, ["2998-1"]);
	assert.deepEqual(
		report.rows.map(({ id, note }) => [id, note]),
		[
			[newer.id, null],
			[older.id, "Corregida"],
		],
	);
	assert.equal(report.rows[0]?.exerciseName, "Titulación");
	assert.deepEqual(report.materials, { [exercise.id]: exercise.materials });
	assert.deepEqual(report.byLab, [
		{ labName: "Lab A", count: 1 },
		{ labName: "Lab B", count: 1 },
	]);
	assert.deepEqual(report.periods.slice(0, 3), [
		{ code: "2998-2", count: 1 },
		{ code: "2998-V", count: 1 },
		{ code: "2998-1", count: 2 },
	]);

	const many = await getLegacyReport(database, admin, ["2998-2", "2998-1"]);
	assert.deepEqual(many.selected, ["2998-1", "2998-2"]);

	const fallback = await getLegacyReport(database, admin, ["1999-1"]);
	assert.deepEqual(fallback.selected, ["2998-2"]);
});

test("only admins can read the legacy report", async () => {
	for (const roles of [["professor"], ["staff"], []])
		await assert.rejects(
			getLegacyReport(database, { roles }, []),
			/only admins/i,
		);
});
