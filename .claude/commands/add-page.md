---
description: Add a page that shows data from a backend endpoint
argument-hint: <page name and the endpoint it shows>
---
Add $ARGUMENTS:

1. `src/shared/api/endpoints.ts` entry and a response type in `src/shared/api/types.ts` (match the backend schema).
2. A demo response in `src/shared/demo/` and register it in `src/shared/demo/respond.ts`.
3. The page in `src/features/`, using `useApi`, `Async` and `DataTable`; route in `src/App.tsx`, nav item in `src/shared/navigation.ts`.
4. Strings in both `en.ts` and `az.ts`.
5. Run `/check`.
