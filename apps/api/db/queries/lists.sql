-- name: LockOwnerListsOrdering :exec
SELECT pg_advisory_xact_lock(hashtextextended('lists:' || sqlc.arg(user_id)::text, 0));

-- name: CountAndMaxPositionByOwner :one
SELECT
    COUNT(*)::int AS list_count,
    COALESCE(MAX(position), -1)::int AS max_position
FROM lists
WHERE user_id = $1;

-- name: ListIDsByOwner :many
SELECT id
FROM lists
WHERE user_id = $1
ORDER BY position ASC, created_at ASC;

-- name: InsertList :one
INSERT INTO lists (
    id,
    user_id,
    title,
    color,
    illustration,
    position,
    created_at,
    updated_at
)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
RETURNING id, user_id, title, color, illustration, position, created_at, updated_at;

-- name: FindListByIDAndOwner :one
SELECT id, user_id, title, color, illustration, position, created_at, updated_at
FROM lists
WHERE id = $1 AND user_id = $2;

-- name: FindAllListsByOwner :many
SELECT id, user_id, title, color, illustration, position, created_at, updated_at
FROM lists
WHERE user_id = $1
ORDER BY position ASC, created_at ASC;

-- name: UpdateListDetails :one
UPDATE lists
SET title = $3,
    color = $4,
    illustration = $5,
    updated_at = $6
WHERE id = $1 AND user_id = $2
RETURNING id, user_id, title, color, illustration, position, created_at, updated_at;

-- name: UpdateListsOrder :exec
UPDATE lists
SET position = ord.new_position,
    updated_at = sqlc.arg(updated_at)
FROM (
    SELECT
        unnest(sqlc.arg(list_ids)::uuid[]) AS id,
        unnest(sqlc.arg(positions)::int4[]) AS new_position
) AS ord
WHERE lists.id = ord.id
  AND lists.user_id = sqlc.arg(user_id);

-- name: DeleteListByIDAndOwner :execrows
DELETE FROM lists
WHERE id = $1 AND user_id = $2;

-- name: ExistsListForOwner :one
SELECT EXISTS (
    SELECT 1
    FROM lists
    WHERE id = $1 AND user_id = $2
)::bool;
