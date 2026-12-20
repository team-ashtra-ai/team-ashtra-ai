# Project 002 visual transformation · Decision log

## 2026-12-20

- The supplied Master Visual Transformation Mission is the authoritative implementation mission. Its requirements are reconciled with existing Project 002 requirements and factual source records; route labels may be used as concise briefs, as the founder directed earlier.
- All new milestone commits must be made on `main`. The checked-out Project 002 branch was based on an older `main` and the recent `main` already has a much larger, newer bilingual release. A wholesale merge of the old candidate creates extensive conflicts and risks replacing current pages. Migrate the approved requirements into the current `main` implementation, not the stale tree wholesale.
- Baseline screenshots are local evidence only and are not approved visual targets. They capture 6 representative routes at desktop and 390px.
- The current hero uses the approved shared slogan “Education. Culture. Discovery.”, but the parent homepage still combines English and Portuguese in one hero. The mission calls for distinct parent, Atlantic Heritage and Brazilian Vitality identities; page art direction must separate these brand narratives.
- The initial screenshot showed a dark graphic hero on desktop but a Brazilian landscape on mobile. The opaque fallback was hiding the existing desktop photo; the cover now reveals it under the school scrim.
- No new font or asset dependency will be introduced until license, language coverage, local availability and ongoing cost are established.
- The supplied brief says it names 83 elements, but its hero, section, component and icon lists name 85. The implementation register includes every named item and records intentional non-use decisions instead of adding placeholder components.
- The cover signature reuses the current local ASH-TRA mark. It is decorative and subordinate to page copy; no new cultural or national motif was introduced.
- Parent, English and Portuguese mastheads share their school’s ink and accent. The founder’s latest direction keeps the floating controls visible at all sizes. The compact header holds account and language links in one row and omits the Help, Verify and Search destinations. The menu retains WhatsApp and Contact.
- EdBot opens only from the centre button on compact screens or the middle button at the right on desktop. The local dialog uses the current school theme and native focus handling. Quick answers link to the corresponding reading language. Questions are processed locally.
- Newsletter routes explain that sign-up is unavailable and link to published reading.
- [Milestone 05](milestone-05/README.md) resolves the build drift documented at milestone 04. All 236 page pairs now have a recorded cover choice. The limited collection of credited photographs is used where the subject fits. Practical and policy pages lead directly into the task or record.
- The production builder verifies the final bilingual files before publishing to the checkout. Keep `assets/data/pricing.json` authoritative and preserve the independently maintained Campus and account screens.
