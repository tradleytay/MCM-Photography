# Admin dashboard customization – Saxonsea Primary School

This update revises the administrator interface around MCM Photography and one managed school: Saxonsea Primary School.

## Changes made

- Renamed the school navigation item to **Saxonsea School Management**.
- Updated the admin workspace notice and page descriptions to identify Saxonsea Primary School.
- Revised the overview metrics: fixed Saxonsea school identity, active projects, learners, new bookings, open orders and photos awaiting review.
- Added a booking status summary for new, contacted, confirmed, completed, and cancelled/declined requests.
- Clarified the booking workflow description and retained booking management, scheduling, calendar, service management, history and CSV export.
- Changed school setup to register the fixed name **Saxonsea Primary School**; school name is read-only in the setup form.
- Limited school/project selectors and the school listing to Saxonsea Primary School.
- Made the school record non-deactivatable from the school listing/edit form.
- Scoped the admin UI's school-linked projects, classes, learners, photos, guardians, orders, payments, download requests and related histories to the Saxonsea school record.
- Updated photo management wording and production/delivery panel descriptions.
- Expanded section descriptions for website management, orders/payments, production/deliveries and settings while retaining existing workflows.

## Important deployment note

The Saxonsea scoping in this update is implemented in the administrator front end. It is not a substitute for server-side authorization. Before production deployment, the Supabase Row Level Security policies and relevant Edge Functions must also enforce the same school boundary. Existing records belonging to other schools are not deleted or migrated by this update. If other school records exist, migrate or archive their linked data deliberately before enforcing a database-level single-school constraint.

No database migration was added and no existing school, learner, photo, booking, order or payment data was deleted.

## Validation performed

- `node --check` passed for all JavaScript files in the project.
- `admin/dashboard.html` passed a Python HTML parser check.
