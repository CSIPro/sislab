import { Download, LoaderCircle } from "lucide-react";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import {
	DescriptionItem,
	DescriptionList,
} from "#/components/description-list.tsx";
import { QuantityAmount, wasteSummary } from "#/components/materials.tsx";
import { ActionNotice } from "#/components/notice.tsx";
import { EmptyState, Footnote } from "#/components/page.tsx";
import { formatDateTime } from "#/components/request-parts.tsx";
import { Button } from "#/components/ui/button.tsx";
import { Card, CardHeader, CardTitle } from "#/components/ui/card.tsx";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "#/components/ui/dialog.tsx";
import { Label } from "#/components/ui/label.tsx";
import { MultiCombobox } from "#/components/ui/multi-combobox.tsx";
import {
	Pagination,
	PaginationNext,
	PaginationPrevious,
} from "#/components/ui/pagination.tsx";
import {
	Table,
	TableBody,
	TableCell,
	TableCellNote,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table.tsx";
import type { ExerciseMaterials, QuantityItem } from "#/db/schema.ts";
import { useActionFailure } from "#/hooks/use-action-failure.ts";
import { downloadLegacyWorkbook } from "../lib/download-report-workbook.ts";
import { legacyChangeLabels } from "../lib/legacy-workbook.ts";
import { formatSessionDate, timeRange } from "../lib/session-dates.ts";
import { userFacingError } from "../lib/user-facing-error.ts";
import type {
	LegacyReport,
	LegacyRequestRow,
} from "../server/legacy-requests.ts";

const PAGE_SIZE = 50;

/** The section of Reportes with the requests made in the previous SISLAB. */
export function LegacyReportSection({
	report,
	page: requestedPage,
	onPageChange,
	onPeriodsChange,
}: {
	report: LegacyReport;
	page: number;
	onPageChange: (page: number) => void;
	onPeriodsChange: (periods: string[]) => void;
}) {
	const { periods, selected, rows, materials, byLab } = report;
	const [detail, setDetail] = useState<LegacyRequestRow | null>(null);
	const [exporting, setExporting] = useState(false);
	const { failure, fail, clear } = useActionFailure();
	const manyPeriods = selected.length > 1;
	const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
	const page = Math.min(requestedPage, pageCount);
	const visible = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

	async function exportWorkbook() {
		setExporting(true);
		clear();
		const toastId = toast.loading("Generando Excel…");
		try {
			await downloadLegacyWorkbook(selected, rows);
			toast.success("Excel descargado.", { id: toastId });
		} catch (error) {
			fail(
				userFacingError(error, "No se pudo generar el archivo de Excel."),
				toastId,
			);
		} finally {
			setExporting(false);
		}
	}

	if (periods.length === 0)
		return (
			<EmptyState>
				Aún no se han importado las solicitudes del SISLAB anterior.
			</EmptyState>
		);

	return (
		<>
			<div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
				<div className="flex flex-wrap items-center gap-3">
					<Label htmlFor="legacy-periods">Períodos</Label>
					<MultiCombobox
						className="w-auto min-w-52"
						emptyText="Ningún período coincide."
						id="legacy-periods"
						onValuesChange={onPeriodsChange}
						options={periods.map(({ code, count }) => ({
							value: code,
							label: `${code} (${count})`,
						}))}
						placeholder="Elige períodos"
						searchPlaceholder="Buscar período"
						values={selected}
					/>
				</div>
				<Button
					aria-busy={exporting}
					disabled={exporting}
					onClick={exportWorkbook}
					size="lg"
					variant="outline"
				>
					{exporting ? (
						<LoaderCircle
							aria-hidden="true"
							className="animate-spin"
							size={18}
						/>
					) : (
						<Download aria-hidden="true" size={18} strokeWidth={2} />
					)}
					{exporting ? "Generando Excel…" : "Descargar Excel (XLSX)"}
				</Button>
			</div>

			<ActionNotice failure={failure} />

			<Card aria-labelledby="legacy-totals-title">
				<CardHeader className="items-baseline">
					<CardTitle id="legacy-totals-title">Totales</CardTitle>
				</CardHeader>
				<dl className="grid grid-cols-[repeat(auto-fit,minmax(min(170px,100%),1fr))] gap-3">
					{[{ labName: "Solicitudes", count: rows.length }, ...byLab].map(
						({ labName, count }) => (
							<div className="rounded-md bg-accent p-3" key={labName}>
								<dt className="text-sm text-muted-foreground">{labName}</dt>
								<dd className="text-[28px] leading-[1.1] font-bold">{count}</dd>
							</div>
						),
					)}
				</dl>
			</Card>

			<Table className={manyPeriods ? "min-w-[1080px]" : "min-w-[980px]"}>
				<TableHeader>
					<TableRow>
						<TableHead>Fecha y hora</TableHead>
						{manyPeriods && <TableHead>Período</TableHead>}
						<TableHead>Práctica</TableHead>
						<TableHead>Profesor</TableHead>
						<TableHead>Materia</TableHead>
						<TableHead>Lab.</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{visible.map((row) => (
						<TableRow key={row.id} onClick={() => setDetail(row)}>
							<TableCell>
								{/* The row opens the details. This button keeps them reachable from the keyboard. */}
								<Button
									className="min-h-0 w-full flex-col items-start gap-0 rounded-sm px-0 text-left font-bold text-inherit hover:bg-transparent hover:text-primary-text"
									variant="ghost"
								>
									{formatSessionDate(row.sessionDate, "short")}
									<TableCellNote>
										{timeRange(row.startTime, row.endTime)}
									</TableCellNote>
								</Button>
							</TableCell>
							{manyPeriods && (
								<TableCell className="whitespace-nowrap">
									{row.periodCode}
								</TableCell>
							)}
							<TableCell>{row.exerciseName}</TableCell>
							<TableCell>{row.professorName}</TableCell>
							<TableCell>
								{row.subjectName}
								<TableCellNote>{row.careerName}</TableCellNote>
							</TableCell>
							<TableCell className="whitespace-nowrap">{row.labName}</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>

			{rows.length > PAGE_SIZE && (
				<Pagination>
					<PaginationPrevious
						disabled={page <= 1}
						onClick={() => onPageChange(page - 1)}
					/>
					<span className="text-sm text-muted-foreground">
						Página {page} de {pageCount}
					</span>
					<PaginationNext
						disabled={page >= pageCount}
						onClick={() => onPageChange(page + 1)}
					/>
				</Pagination>
			)}

			<Footnote>
				Estas solicitudes se copiaron del SISLAB anterior y son solo de
				consulta. Ese sistema no guardaba el estado de cada solicitud ni una
				copia de sus materiales, así que se muestran los de la práctica en su
				catálogo.
			</Footnote>

			<Dialog
				onOpenChange={(open) => {
					if (!open) setDetail(null);
				}}
				open={detail !== null}
			>
				<DialogContent className="max-h-[90%] overflow-y-auto sm:max-w-[720px]">
					{detail && (
						<>
							<DialogHeader>
								<DialogTitle>{detail.exerciseName}</DialogTitle>
								<DialogDescription>
									{detail.professorName} · {detail.subjectName} ·{" "}
									{formatSessionDate(detail.sessionDate, "full")},{" "}
									{timeRange(detail.startTime, detail.endTime)}
								</DialogDescription>
							</DialogHeader>
							<LegacyRequestDetails
								materials={materials[detail.exerciseId]}
								row={detail}
							/>
						</>
					)}
				</DialogContent>
			</Dialog>
		</>
	);
}

function LegacyRequestDetails({
	row,
	materials,
}: {
	row: LegacyRequestRow;
	materials: ExerciseMaterials | undefined;
}) {
	const { changes } = row;
	const quantity = (item: QuantityItem) =>
		item.amount === null ? (
			item.name
		) : (
			<>
				{item.name}: <QuantityAmount item={item} teams={row.teams} />
			</>
		);
	const sections: Array<[string, ReactNode[]]> = [
		[
			"Reactivos",
			(materials?.reagents ?? [])
				.filter(({ name }) => !changes.omittedReagents.includes(name))
				.map(quantity),
		],
		["Equipo", (materials?.equipment ?? []).map(quantity)],
		["Residuos esperados", (materials?.waste ?? []).map(wasteSummary)],
		...legacyChangeLabels.map(([key, label]): [string, ReactNode[]] => [
			label,
			changes[key],
		]),
	];
	return (
		<DescriptionList columns={2}>
			<DescriptionItem term="Enviada">
				{formatDateTime(row.submittedAt)}
			</DescriptionItem>
			<DescriptionItem term="Nota para el personal">
				<span className="whitespace-pre-line">{row.note ?? "Sin nota"}</span>
			</DescriptionItem>
			<DescriptionItem term="Período">{row.periodCode}</DescriptionItem>
			<DescriptionItem term="Laboratorio">{row.labName}</DescriptionItem>
			<DescriptionItem term="Carrera">{row.careerName}</DescriptionItem>
			<DescriptionItem term="Grupo">
				{row.students} estudiantes en {row.teams} equipos
			</DescriptionItem>
			{sections.map(([heading, entries]) => (
				<DescriptionItem key={heading} term={heading}>
					{entries.length > 0 ? (
						<ul className="font-mono text-[13px] font-normal tabular-nums">
							{entries.map((entry) => (
								<li key={String(entries.indexOf(entry))}>{entry}</li>
							))}
						</ul>
					) : (
						"Ninguno"
					)}
				</DescriptionItem>
			))}
		</DescriptionList>
	);
}
