import type { LegacyRequestChanges } from "../db/schema.ts";
import type { WorkbookSheet } from "./report-workbook.ts";
import { timeRange } from "./session-dates.ts";

/** The fields of a legacy request that the workbook prints. */
export type LegacyWorkbookRow = {
	periodCode: string;
	sessionDate: string;
	startTime: string;
	endTime: string;
	labName: string;
	professorName: string;
	careerName: string;
	subjectName: string;
	students: number;
	teams: number;
	exerciseName: string;
	note: string | null;
	changes: LegacyRequestChanges;
};

const header = [
	"Fecha",
	"Hora",
	"Laboratorio",
	"Profesor",
	"Materia",
	"Carrera",
	"Estudiantes",
	"Equipos",
	"Práctica",
	"Nota",
	"Cambios",
];

/** The headings for what a legacy request changed, in the order they are shown. */
export const legacyChangeLabels: Array<[keyof LegacyRequestChanges, string]> = [
	["omittedReagents", "Reactivos omitidos"],
	["addedReagents", "Reactivos añadidos"],
	["addedEquipment", "Equipo añadido"],
	["addedWaste", "Residuos añadidos"],
];

/** One sheet per period, in the order given. Rows keep the order they come in. */
export function buildLegacyWorkbook(
	periodCodes: string[],
	rows: LegacyWorkbookRow[],
): WorkbookSheet[] {
	return periodCodes.map((code) => ({
		name: code,
		header,
		rows: rows.filter(({ periodCode }) => periodCode === code).map(toCells),
	}));
}

/** "sislab-anterior-2024-1_2024-2.xlsx" for the periods 2024-1 and 2024-2. */
export function legacyWorkbookFileName(periodCodes: string[]): string {
	return `sislab-anterior-${periodCodes.join("_")}.xlsx`;
}

function toCells(row: LegacyWorkbookRow): string[] {
	return [
		row.sessionDate,
		timeRange(row.startTime, row.endTime),
		row.labName,
		row.professorName,
		row.subjectName,
		row.careerName,
		String(row.students),
		String(row.teams),
		row.exerciseName,
		row.note ?? "",
		legacyChangeLabels
			.filter(([key]) => row.changes[key].length > 0)
			.map(([key, label]) => `${label}: ${row.changes[key].join(", ")}`)
			.join("; "),
	];
}
