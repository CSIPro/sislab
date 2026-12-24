# Keep legacy requests in their own table

The previous SISLAB's MongoDB database still holds its preparation requests, and admins want to consult them from Reportes. We copy them into `legacy_requests`, a table that stores names as text and references only `legacy_exercises`, a copy of the previous exercise catalog. We did not turn them into `preparation_requests`. Legacy requests have no status and no group number, several can share a group and a date, and their professors may have no account here, so they would break that table's constraints or need invented values. We did not read MongoDB live either, because the app would then depend on the previous system staying up.

The previous system did not save materials with a request, so a legacy request shows the materials its exercise has in the copied catalog. If someone edited the exercise after the request, the list can differ from what staff prepared. We keep the copy apart from `lab_exercises` so that edits made here do not change the history.

An admin sees legacy requests in a separate section, so the same period can appear in both sections with different requests. The import can run again while the previous SISLAB is in use.
