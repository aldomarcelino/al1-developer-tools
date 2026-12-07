# Graduation & Thesis Planner

Ramupod serves the planner at `/tools/graduation-thesis-planner` and lists it in the Student Toolkit and global tool catalog. Overview, Roadmap, and Timeline read the same versioned plan from local browser storage. The Overview compares two credit projections. Roadmap explains relationships, and Timeline orders the same dated milestones chronologically.

## Design decisions

The workspace uses the shared page width and related tools section, along with Ramupod's Manrope typography, `--surface`, `--surface-inset`, `--ink`, outline, focus, and radius tokens. It reuses the app shell, segmented tabs, action buttons, accordion, number input, select, date picker, and confirmation dialog. The lime progress tile, orange active state and fast scenario, green completion state, and lilac suggested parallel work and light scenario all use the shared palette with ink text. The planner defines a local connector alias for the theme's muted foreground. It introduces no color values or fonts. The decorative first-visit preview uses geometric CSS and a small SVG. After configuration the actual roadmap is generated from the plan.

## Academic model

S1 is the initial academic level and the fallback for older saved plans. S2, S3, and Profesi have editable sample credit totals and workloads. S2 uses master's thesis terminology, S3 uses dissertation terminology, and Profesi starts with a custom pathway that suggests professional practice and a competency portfolio. Program requirements can be configured independently of the academic level. The delete action clears the saved plan and returns to S1 setup after confirmation.

- The current semester is the first semester available for planned credits. Each next term advances six months from the supplied semester start date and alternates academic terms. The academic year increments after the second term. These dates are projections, and the student's institution determines the real academic calendar.
- The faster path fills the applicable semester credit limit. The lighter path also respects the configured workload. A term override can reduce the cap to zero. A credit target compares the chosen workload's capacity through the target semester with the credits still needed.
- Confirmed credit prerequisites use credits already earned. Academic clearance requires the credit total, and any additional required edges depend on the selected workflow or explicit rules. Standard thesis sequencing is advisory unless a workflow step or entered rule makes it required. A journal pathway hides defense-only requirements and retains them for a return to a defense pathway.
- Scheduling uses the supplied semester start, milestone durations, and prerequisite estimates. Estimates can be overridden from either view. The planner records status, notes, locked dates, and completion dates by stable milestone ID. Finishing a dependent milestone never satisfies its prerequisites. If a required dependency remains unresolved, the recorded completion and its inconsistency are shown together.
- The plan distinguishes credit completion, defense, revisions, article acceptance where required, academic clearance, and the ceremony. The dates and degree outcome depend on the student's university.

## Roadmap rendering

The model builds typed nodes and typed edges, rejects missing dependencies and cycles, and topologically orders each semester. Each visual row holds up to three nodes. Required, suggested, and parallel edges share this layout with distinct line treatments.

The visual layer renders native HTML buttons and measures their actual bounds with ResizeObserver. An SVG draws orthogonal connectors within row gaps and in side gutters for longer edges. Connector routes adapt to wrapped labels and stacked mobile nodes. Layout is deterministic without a graph library. Very dense custom graphs can still contain crossing or shared connector segments. The list mode spells out dependencies per semester and supports the same detail controls.

On wider screens a native modal opens as a drawer. On smaller screens it anchors to the bottom. Keyboard tab navigation, modal focus, status labels, and the structured list remain available in either theme. Fullscreen uses the browser's Fullscreen API where available. Zoom, exports, printing, and multiple saved plans are future work.

## Verification

Run `npm test` for the calculation, validation, persistence, and layout tests. With the development server running, execute `node scripts/graduation-planner-e2e.mjs` for Chromium automation. The script accepts `QA_PLAYWRIGHT_PATH`, `QA_CHROMIUM_EXECUTABLE`, `QA_AXE_PATH`, `QA_PLANNER_ORIGIN`, and `QA_PLANNER_ARTIFACTS` for the local installation, optional accessibility scans, origin, and screenshot directory.
