import { readFile } from 'node:fs/promises'
import { config as loadEnv } from 'dotenv'

loadEnv({ path: ['.env.local', '.env'] })

const file = process.argv[2]
if (!file) {
	console.error('Usage: pnpm db:import-legacy <export.json>')
	process.exit(1)
}

const [{ db }, { legacyRequestRows }, { importLegacyRequests }] = await Promise.all([
	import('../src/db/index.ts'),
	import('../src/lib/legacy-requests.ts'),
	import('../src/server/legacy-requests.ts'),
])

try {
	const { rows, exercises, skipped, tests } = legacyRequestRows(JSON.parse(await readFile(file, 'utf8')))
	await importLegacyRequests(db, { rows, exercises })
	console.log(`Imported ${rows.length} legacy requests and ${exercises.length} lab exercises. Left out ${tests} test requests.`)
	if (skipped.length > 0)
		console.warn(
			`Skipped ${skipped.length} requests whose group, professor or lab exercise is missing: ${skipped.join(', ')}`,
		)
} catch (error) {
	console.error(error instanceof Error ? error.message : 'The import failed.')
	process.exitCode = 1
} finally {
	await db.$client.end()
}
