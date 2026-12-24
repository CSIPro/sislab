import assert from "node:assert/strict";
import { test } from "node:test";
import { type LegacyExport, legacyRequestRows } from "./legacy-requests.ts";
import { buildLegacyWorkbook } from "./legacy-workbook.ts";

function legacyExport(
	request: Partial<LegacyExport["requests"][number]> = {},
): LegacyExport {
	return {
		requests: [
			{
				id: "r1",
				professorId: "p1",
				groupId: "g1",
				exerciseId: "e1",
				requestDate: Date.parse("2023-08-03T07:00:00Z"),
				customReagents: [],
				customEquipment: [],
				customWaste: [],
				omittedReagents: [],
				commentIds: [],
				createdAt: "2023-07-30T00:51:37.609Z",
				...request,
			},
		],
		groups: [
			{
				id: "g1",
				lab: "5N - 202",
				career: "Ing. Minero",
				subject: "9400 | Química I",
				students: 40,
				teams: 10,
				startHour: 8,
				period: "2023-2",
			},
		],
		professors: [{ id: "p1", name: "Ana  López " }],
		exercises: [
			{
				id: "e1",
				number: "2",
				name: "Método científico",
				reagents: {
					groups: [
						{
							reagents: [
								{ reagent: "I&#8322;/KI", quantity: 50, unit: "mL" },
								{ reagent: "NaCl", alternatives: [{ reagent: "KCl" }] },
							],
						},
					],
				},
				equipment: ["Vaso"],
				waste: [{ treatment: "Neutralizar" }],
			},
		],
		comments: [{ id: "c1", content: " Gracias " }],
	};
}

const onlyRow = (request?: Partial<LegacyExport["requests"][number]>) => {
	const [row] = legacyRequestRows(legacyExport(request)).rows;
	assert.ok(row);
	return row;
};

test("joins a request with its group, professor and lab exercise", () => {
	assert.deepEqual(onlyRow({ commentIds: ["c1"] }), {
		id: "r1",
		periodCode: "2023-2",
		sessionDate: "2023-08-03",
		startTime: "08:00:00",
		endTime: "10:00:00",
		labName: "5N - 202",
		professorName: "Ana López",
		careerName: "Ing. Minero",
		subjectName: "9400 | Química I",
		students: 40,
		teams: 10,
		exerciseId: "e1",
		note: "Gracias",
		changes: {
			omittedReagents: [],
			addedReagents: [],
			addedEquipment: [],
			addedWaste: [],
		},
		submittedAt: new Date("2023-07-30T00:51:37.609Z"),
	});
});

test("keeps the session day when the browser was an hour ahead of Hermosillo", () => {
	const requestDate = Date.parse("2023-08-03T06:00:00Z");
	assert.equal(onlyRow({ requestDate }).sessionDate, "2023-08-03");
});

test("writes the changed materials as readable lines", () => {
	const { changes } = onlyRow({
		omittedReagents: [{ reagent: "I&#8322;/KI", quantity: 50, unit: "mL" }],
		customReagents: [
			{ reagent: "NaOH", quantity: "10", unit: "g" },
			{ reagent: "Agua" },
		],
		customEquipment: ["Bomba"],
		customWaste: [{ residue: "HCl", container: "", treatment: "Neutralizar" }],
	});
	assert.deepEqual(changes, {
		omittedReagents: ["I₂/KI"],
		addedReagents: ["NaOH: 10 g", "Agua"],
		addedEquipment: ["Bomba"],
		addedWaste: ["HCl · Neutralizar"],
	});
});

test("names an omitted reagent as the exercise's materials do", () => {
	const { rows, exercises } = legacyRequestRows(
		legacyExport({
			omittedReagents: [
				{ reagent: "NaCl", alternatives: [{ reagent: "KCl" }] },
			],
		}),
	);
	assert.equal(exercises[0]?.id, "e1");
	assert.equal(exercises[0]?.materials.reagents[0]?.name, "I₂/KI");
	assert.deepEqual(rows[0]?.changes.omittedReagents, [
		exercises[0]?.materials.reagents[1]?.name,
	]);
});

test("leaves out the requests of a test account", () => {
	const { rows, skipped, tests } = legacyRequestRows(
		legacyExport({ professorId: "user_2TGmmljeZjw1vo9FJBlGfaia5FY" }),
	);
	assert.deepEqual(
		{ rows, skipped, tests },
		{ rows: [], skipped: [], tests: 1 },
	);
});

test("skips and reports a request that points at a missing record", () => {
	const { rows, skipped } = legacyRequestRows(
		legacyExport({ groupId: "gone" }),
	);
	assert.deepEqual({ rows, skipped }, { rows: [], skipped: ["r1"] });
});

test("the workbook has one sheet per period and lists the changes", () => {
	const row = {
		...onlyRow({ customEquipment: ["Bomba", "Vaso"] }),
		exerciseName: "Método científico",
		note: null,
	};
	const [empty, sheet] = buildLegacyWorkbook(["2023-1", "2023-2"], [row]);
	assert.deepEqual(empty?.rows, []);
	assert.equal(sheet?.name, "2023-2");
	assert.equal(sheet?.rows[0]?.at(0), "2023-08-03");
	assert.equal(sheet?.rows[0]?.at(-1), "Equipo añadido: Bomba, Vaso");
	assert.equal(sheet?.rows[0]?.length, sheet?.header.length);
});
