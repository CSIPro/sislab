import type {
	LegacyRequestChanges,
	legacyExercises,
	legacyRequests,
} from "../db/schema.ts";
import {
	type LegacyExercise,
	type LegacyReagent,
	legacyReagentName,
	legacyExercises as legacySeedExercises,
	legacyText,
} from "./legacy-seed.ts";
import { sislabToday } from "./session-dates.ts";

/** What `scripts/export-legacy-requests.js` prints. */
export type LegacyExport = {
	requests: {
		id: string;
		professorId: string;
		groupId: string;
		exerciseId: string;
		/** Epoch milliseconds of the session day's midnight. */
		requestDate: number;
		customReagents: LegacyReagentLine[];
		customEquipment: string[];
		customWaste: { residue?: string; container?: string; treatment?: string }[];
		omittedReagents: LegacyReagentLine[];
		commentIds: string[];
		createdAt: string;
	}[];
	groups: {
		id: string;
		lab: string;
		career: string;
		subject: string;
		students: number;
		teams: number;
		startHour: number;
		period: string;
	}[];
	professors: { id: string; name: string }[];
	exercises: (LegacyExercise & { id: string })[];
	comments: { id: string; content: string }[];
};
/** The legacy form saved a custom reagent's quantity as text. */
type LegacyReagentLine = Omit<LegacyReagent, "quantity"> & {
	quantity?: number | string;
};

export type LegacyRequestValues = typeof legacyRequests.$inferInsert;
export type LegacyExerciseValues = typeof legacyExercises.$inferInsert;

/** Accounts the developers used to try out the previous SISLAB. Their requests are not history. */
const testProfessorIds = new Set([
	"user_2TGmmljeZjw1vo9FJBlGfaia5FY", // John Doe
	"user_2T91X3kAaQi3DVjvumCvSIKxdFK", // Juan Pérez
	"user_2cT5XMeCMdT4gtG37VaANaeM0eT", // Miami Profe
	"user_2cT5V8HeHS03PXVWjftxQa5kK5L", // Carlos Lopez
	"user_2US83GlF7TjmFmgyHxIZVz9Ok0b", // Kevin Ochoa
	"user_2TiGTzj0mDvr6VFh7HYs6mopXll", // jose luis ochoa
]);

/** Every legacy group met for two hours. */
const SESSION_HOURS = 2;
const HALF_DAY_MS = 12 * 60 * 60 * 1000;

/**
 * Joins each legacy request with its group, professor and lab exercise.
 * `skipped` lists the IDs of requests that point at a missing record, and
 * `tests` counts the requests left out because a test account made them.
 */
export function legacyRequestRows(legacy: LegacyExport): {
	rows: LegacyRequestValues[];
	exercises: LegacyExerciseValues[];
	skipped: string[];
	tests: number;
} {
	const groups = byId(legacy.groups);
	const professors = byId(legacy.professors);
	const exerciseIds = new Set(legacy.exercises.map(({ id }) => id));
	const comments = byId(legacy.comments);
	const rows: LegacyRequestValues[] = [];
	const skipped: string[] = [];
	let tests = 0;
	for (const request of legacy.requests) {
		if (testProfessorIds.has(request.professorId)) {
			tests += 1;
			continue;
		}
		const group = groups.get(request.groupId);
		const professor = professors.get(request.professorId);
		if (!group || !professor || !exerciseIds.has(request.exerciseId)) {
			skipped.push(request.id);
			continue;
		}
		const note = request.commentIds
			.map((id) => comments.get(id)?.content.trim())
			.filter(Boolean)
			.join("\n");
		rows.push({
			id: request.id,
			periodCode: group.period,
			sessionDate: legacySessionDate(request.requestDate),
			startTime: hourText(group.startHour),
			endTime: hourText(group.startHour + SESSION_HOURS),
			labName: legacyText(group.lab),
			professorName: professor.name.replace(/\s+/g, " ").trim(),
			careerName: legacyText(group.career),
			subjectName: legacyText(group.subject),
			students: group.students,
			teams: group.teams,
			exerciseId: request.exerciseId,
			note: note || null,
			changes: legacyChanges(request),
			submittedAt: new Date(request.createdAt),
		});
	}
	const exercises = legacy.exercises.flatMap((exercise) =>
		legacySeedExercises({ assignments: [exercise] }).map((values) => ({
			id: exercise.id,
			...values,
		})),
	);
	return { rows, exercises, skipped, tests };
}

/**
 * The legacy form saved midnight in the browser's time zone, so some requests
 * read as 23:00 of the day before in Hermosillo. Noon falls on the right day.
 */
function legacySessionDate(midnight: number): string {
	return sislabToday(new Date(midnight + HALF_DAY_MS));
}

function legacyChanges(
	request: LegacyExport["requests"][number],
): LegacyRequestChanges {
	return {
		// Named as in the exercise's materials, so the omitted ones can be told apart.
		omittedReagents: request.omittedReagents.map(legacyReagentName),
		addedReagents: request.customReagents.map(({ reagent, quantity, unit }) => {
			const amount = [quantity, unit].filter(Boolean).join(" ");
			return amount ? `${legacyText(reagent)}: ${amount}` : legacyText(reagent);
		}),
		addedEquipment: request.customEquipment.map(legacyText),
		addedWaste: request.customWaste.map(({ residue, container, treatment }) =>
			[residue, container, treatment]
				.map((part) => legacyText(part ?? ""))
				.filter(Boolean)
				.join(" · "),
		),
	};
}

function hourText(hour: number): string {
	return `${String(hour).padStart(2, "0")}:00:00`;
}

function byId<Item extends { id: string }>(items: Item[]): Map<string, Item> {
	return new Map(items.map((item) => [item.id, item]));
}
