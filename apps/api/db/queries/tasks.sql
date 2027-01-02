-- name: LockListTasksOrdering :exec
SELECT pg_advisory_xact_lock(hashtextextended('tasks:' || sqlc.arg(list_id)::text, 0));

-- name: CountAndMaxPositionByList :one
SELECT
    COUNT(*)::int AS task_count,
    COALESCE(MAX(position), -1)::int AS max_position
FROM tasks
WHERE list_id = $1;

-- name: TaskIDsByList :many
SELECT id
FROM tasks
WHERE list_id = $1
ORDER BY position ASC, created_at ASC;

-- name: InsertTask :one
INSERT INTO tasks (
    id,
    list_id,
    title,
    description,
    status,
    priority,
    due_date,
    completed_at,
    position,
    created_at,
    updated_at
)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
RETURNING id, list_id, title, description, status, priority, due_date, completed_at, position, created_at, updated_at;

-- name: FindTaskByID :one
SELECT id, list_id, title, description, status, priority, due_date, completed_at, position, created_at, updated_at
FROM tasks
WHERE id = $1;

-- name: FindTasksByList :many
SELECT id, list_id, title, description, status, priority, due_date, completed_at, position, created_at, updated_at
FROM tasks
WHERE list_id = sqlc.arg(list_id)
  AND (sqlc.narg(status)::varchar IS NULL OR status = sqlc.narg(status))
  AND (sqlc.narg(priority)::varchar IS NULL OR priority = sqlc.narg(priority))
ORDER BY position ASC, created_at ASC;

-- name: UpdateTask :one
UPDATE tasks
SET title = $2,
    description = $3,
    status = $4,
    priority = $5,
    due_date = $6,
    completed_at = $7,
    updated_at = $8
WHERE id = $1
RETURNING id, list_id, title, description, status, priority, due_date, completed_at, position, created_at, updated_at;

-- name: UpdateTasksOrder :exec
UPDATE tasks
SET position = ord.new_position,
    updated_at = sqlc.arg(updated_at)
FROM (
    SELECT
        unnest(sqlc.arg(task_ids)::uuid[]) AS id,
        unnest(sqlc.arg(positions)::int4[]) AS new_position
) AS ord
WHERE tasks.id = ord.id
  AND tasks.list_id = sqlc.arg(list_id);

-- name: DeleteTaskByID :execrows
DELETE FROM tasks
WHERE id = $1;

-- name: CountTasksByListIDs :many
SELECT
    list_id,
    COUNT(*)::int AS total_tasks,
    COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_tasks
FROM tasks
WHERE list_id = ANY(sqlc.arg(list_ids)::uuid[])
GROUP BY list_id;
