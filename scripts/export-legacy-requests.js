// Runs in mongosh against the previous SISLAB's database and prints the
// collections that scripts/import-legacy-requests.ts reads. It only reads.
const id = (value) => String(value)

print(
	JSON.stringify({
		requests: db.solicitudes.find().toArray().map((request) => ({
			id: id(request._id),
			professorId: request.profId,
			groupId: id(request.groupId),
			exerciseId: id(request.assignmentId),
			requestDate: Number(request.requestDate),
			customReagents: request.customReagents ?? [],
			customEquipment: request.customEquipment ?? [],
			customWaste: request.customWaste ?? [],
			omittedReagents: request.omittedReagents ?? [],
			// The previous SISLAB saved [null] when the professor left no comment.
			commentIds: (request.comments ?? []).filter(Boolean).map(id),
			createdAt: request.createdAt.toISOString(),
		})),
		groups: db.groups.find().toArray().map((group) => ({
			id: id(group._id),
			lab: group.lab,
			career: group.career,
			subject: group.signature,
			students: Number(group.students),
			teams: Number(group.teams),
			startHour: Number(group.time),
			period: group.period,
		})),
		professors: db.users.find().toArray().map((user) => ({
			id: user._id,
			name: `${user.name} ${user.surname}`,
		})),
		exercises: db.practicas.find().toArray().map((exercise) => ({
			id: id(exercise._id),
			number: String(exercise.number),
			name: exercise.name,
			reagents: exercise.reagents,
			equipment: exercise.equipment,
			waste: exercise.waste,
		})),
		comments: db.comments.find().toArray().map((comment) => ({
			id: id(comment._id),
			content: comment.content,
		})),
	}),
)
