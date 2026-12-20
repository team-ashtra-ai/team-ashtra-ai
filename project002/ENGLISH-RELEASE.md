# English edition · 20 December 2026

Production release [28e070b](https://github.com/team-ashtra-ai/team-ashtra-ai/commit/28e070bdeed7116705858ad4d522da859e24d63b) · ashtra-english-20261220-1 · [delivery plan](ENGLISH-PLAN.md)

## Published English content

198 public and recovery pages now have a distinct opening, 669 editorial sections and 198 closing actions. A further 30 protected addresses have individual titles and sign-in or recovery guidance. These counts concern the English publication. Existing translated editions, public articles and additional enrolment paths remain available.

228 of 228 English destinations verified on ash-tra.com. 107 of 228 (46.9%) passed the scoped release checks with no remaining recorded blocker. This is a conservative operational count. It excludes pages which depend on external evidence, staff processes or unverified provider features. It does not certify legal or accessibility compliance.

The [section register](english-register.json) maps all 1,200 original requirements to the rendered copy, a linked action or a protected workflow. A section reference identifies where a decision is addressed. A reference alone does not establish fulfilment of every original feature. Review the limits column alongside it. The latest commercial scope replaces new lesson prompts. Existing practice and articles remain available.

The 193 public destinations appear in search, the Atlas, the sitemap and each public footer. There are 30 protected or transactional entry routes and five system destinations. Twelve older English addresses retain a noindex copy and a canonical link. The teacher template resolves to Ashlyn Merrigan. The 12 existing Portuguese counterparts changed only their references to English addresses.

English copy is in [english.json](english.json). The [slot list](asset-slots.json) records dimensions, future subjects and all black placeholders. Existing photos on archive pages and existing social metadata were retained. No further translation or photography is included.

Local checks cover deterministic generation, internal links, assets, headings, identifiers, metadata, intercepted Campus and request flows, menus, calendar, review filters, and eight Chromium widths. Provider contracts use intercepted calls. A signed-in live transaction, a sent email, a certificate, and a real booking are outside this evidence.

## What remains

- Configure the public Turnstile key and validate an authorised submission before enabling intake. Requests currently use clearly labelled drafts. The protected Resend contract was tested without sending messages.
- Confirm any new claim about staffing, awards, partnerships, events, accreditation, programme availability or outcomes. The cases in brief 022 are illustrative. The registered provider and approved reviews use existing school material.
- Check the signed-in Campus flows with authorised accounts. Keep scheduling, verification and issuance with school staff. Leave charging, refunds and official document issue under the existing approvals.
- Verify the institutional policies, assistive technology experience, and incident and subscription services separately. Approved photography and any further language editions are deferred by request.

## Verification evidence

The [release check summary](english-checks.json) records the command groups and coverage. The [register generator](english_release.py) reads browser and production check outputs. Run from the repository root with Chromium, Playwright and axe-core available.

```sh
npm run public:check
npm run check
npm run test:forms
python3 project002/test_registry.py
python3 project002/test_interactions.py
python3 project002/test_atlas.py --axe "$AXE_PATH" --output /tmp/ashtra-browser.json
python3 project002/verify_live.py /tmp/ashtra-production.json
python3 project002/english_release.py /tmp/ashtra-browser.json /tmp/ashtra-production.json
```

## Page decisions

| Brief | Destination | Layout | Live | Remaining limits |
|---|---|---|---|---|
| 001 | [Language for the life you’re building](https://ash-tra.com/) | coverstory | Verified live | — |
| 002 | [About ASH-TRA](https://ash-tra.com/about/) | profile | Verified live | — |
| 003 | [From Dublin to Londrina](https://ash-tra.com/about/story/) | chronology | Verified live | — |
| 004 | [Our mission](https://ash-tra.com/about/mission/) | feature | Verified live | Individual experience only. No cohort claims. |
| 005 | [What we want to build](https://ash-tra.com/about/vision/) | profile | Verified live | — |
| 006 | [Our values](https://ash-tra.com/about/values/) | feature | Verified live | — |
| 007 | [Our teaching philosophy](https://ash-tra.com/about/philosophy/) | profile | Verified live | — |
| 008 | [How we work with you](https://ash-tra.com/about/approach/) | chronology | Verified live | — |
| 009 | [Who you’ll work with](https://ash-tra.com/about/team/) | feature | Verified live | — |
| 010 | [School leadership](https://ash-tra.com/about/leadership/) | profile | Verified live | — |
| 011 | [Language services](https://ash-tra.com/services/) | feature | Verified live | — |
| 012 | [Tuition fees](https://ash-tra.com/pricing/) | appointment | Verified live | — |
| 013 | [Why study privately?](https://ash-tra.com/about/benefits/) | feature | Verified live | — |
| 014 | [Teaching qualifications](https://ash-tra.com/about/qualifications/) | feature | Verified live | Issuer guidance linked. Individual credentials need independent confirmation. |
| 015 | [Accreditation and recognition](https://ash-tra.com/about/accreditation/) | feature | Verified live | No institutional accreditation claimed. |
| 016 | [Recognition for our work](https://ash-tra.com/about/awards/) | feature | Verified live | No authorised awards supplied. |
| 017 | [Working with organisations](https://ash-tra.com/about/partners/) | feature | Verified live | No public partners authorised. |
| 018 | [Teaching at ASH-TRA](https://ash-tra.com/careers/) | feature | Verified live | No confirmed vacancy or application portal. |
| 019 | [In our students’ words](https://ash-tra.com/testimonials/) | profile | Verified live | Permissioned comments and programme filter. Other platforms are outside the collection. |
| 020 | [Reviews of English with Ashlyn](https://ash-tra.com/reviews/) | catalogue | Verified live | Independent review platform links unavailable. |
| 021 | [What changed for students](https://ash-tra.com/success-stories/) | profile | Verified live | Personal accounts only. No verified aggregate outcome. |
| 022 | [How a study plan takes shape](https://ash-tra.com/case-studies/) | profile | Verified live | Illustrative cases explicitly labelled. |
| 023 | [Examples of our work](https://ash-tra.com/portfolio/) | feature | Verified live | Examples of scope only. No private student work reproduced. |
| 024 | [Frequently asked questions](https://ash-tra.com/faq/) | catalogue | Verified live | — |
| 025 | [Contact ASH-TRA](https://ash-tra.com/contact/) | appointment | Verified live | Live intake disabled. Use the explicit email draft or authenticated support. |
| 026 | [Our responsibilities](https://ash-tra.com/about/responsibility/) | chronology | Verified live | Impact reporting needs school evidence. |
| 027 | [A lighter footprint](https://ash-tra.com/about/sustainability/) | feature | Verified live | No measured environmental data supplied. |
| 028 | [Studying at ASH-TRA](https://ash-tra.com/school/) | coverstory | Verified live | — |
| 029 | [How teaching decisions are made](https://ash-tra.com/school/methodology/) | chronology | Verified live | — |
| 030 | [The curriculum](https://ash-tra.com/school/curriculum/) | feature | Verified live | — |
| 031 | [Academic standards](https://ash-tra.com/school/standards/) | chronology | Verified live | Formal teacher standards need institutional sign-off. |
| 032 | [Find a teacher](https://ash-tra.com/school/teachers/) | feature | Verified live | No public teacher availability feed. |
| 033 | [Ashlyn Merrigan](https://ash-tra.com/school/teachers/ashlyn-merrigan/) | profile | Verified live | Live scheduling and independent verification remain open. |
| 034 | [Where we meet](https://ash-tra.com/school/environment/) | feature | Verified live | — |
| 035 | [Studying from abroad](https://ash-tra.com/school/international/) | feature | Verified live | — |
| 036 | [Find a course](https://ash-tra.com/courses/) | catalogue | Verified live | — |
| 037 | [General language study](https://ash-tra.com/courses/general/) | course | Verified live | — |
| 038 | [Intensive language study](https://ash-tra.com/courses/intensive/) | course | Verified live | — |
| 039 | [Private tuition](https://ash-tra.com/courses/private/) | course | Verified live | — |
| 040 | [Studying in a group](https://ash-tra.com/courses/groups/) | course | Verified live | Group dates, fees and capacity by enquiry. |
| 041 | [Online tuition](https://ash-tra.com/courses/online/) | course | Verified live | — |
| 042 | [Classroom enquiries](https://ash-tra.com/courses/classroom/) | course | Verified live | No confirmed classroom venue. |
| 043 | [Conversation practice](https://ash-tra.com/courses/conversation/) | course | Verified live | — |
| 044 | [Academic language study](https://ash-tra.com/courses/academic/) | course | Verified live | — |
| 045 | [Business communication](https://ash-tra.com/courses/business/) | course | Verified live | — |
| 046 | [Language for your profession](https://ash-tra.com/courses/professional/) | course | Verified live | — |
| 047 | [Specialist tuition](https://ash-tra.com/courses/specialist/) | course | Verified live | — |
| 048 | [Language for travel](https://ash-tra.com/courses/travel/) | course | Verified live | — |
| 049 | [Language for a move abroad](https://ash-tra.com/courses/immigration/) | course | Verified live | — |
| 050 | [Preparing for university](https://ash-tra.com/courses/university/) | course | Verified live | — |
| 051 | [Language for a job search](https://ash-tra.com/courses/employment/) | course | Verified live | — |
| 052 | [Interview preparation](https://ash-tra.com/courses/interviews/) | course | Verified live | — |
| 053 | [Pronunciation coaching](https://ash-tra.com/courses/pronunciation/) | course | Verified live | — |
| 054 | [Grammar in your own work](https://ash-tra.com/courses/grammar/) | course | Verified live | — |
| 055 | [Building a working vocabulary](https://ash-tra.com/courses/vocabulary/) | course | Verified live | — |
| 056 | [Reading with a purpose](https://ash-tra.com/courses/reading/) | course | Verified live | — |
| 057 | [Writing with a reader in mind](https://ash-tra.com/courses/writing/) | course | Verified live | — |
| 058 | [Speaking under pressure](https://ash-tra.com/courses/speaking/) | course | Verified live | — |
| 059 | [Listening in real time](https://ash-tra.com/courses/listening/) | course | Verified live | — |
| 060 | [A course built around your brief](https://ash-tra.com/courses/customised/) | course | Verified live | — |
| 061 | [Language training for teams](https://ash-tra.com/courses/corporate/) | course | Verified live | Team offering subject to agreement. |
| 062 | [English with Ashlyn](https://ash-tra.com/english/) | coverstory | Verified live | — |
| 063 | [Inside the English School](https://ash-tra.com/english/about/) | profile | Verified live | — |
| 064 | [IELTS preparation](https://ash-tra.com/english/ielts/) | course | Verified live | — |
| 065 | [IELTS Academic](https://ash-tra.com/english/ielts/academic/) | course | Verified live | — |
| 066 | [IELTS General Training](https://ash-tra.com/english/ielts/general/) | course | Verified live | — |
| 067 | [IELTS Writing tuition](https://ash-tra.com/english/ielts/writing/) | course | Verified live | — |
| 068 | [IELTS Speaking tuition](https://ash-tra.com/english/ielts/speaking/) | course | Verified live | Teacher-led assessment. No automated band estimate. |
| 069 | [IELTS Reading preparation](https://ash-tra.com/english/ielts/reading/) | course | Verified live | Course enquiry and linked public practice replace lesson prompts. |
| 070 | [IELTS Listening preparation](https://ash-tra.com/english/ielts/listening/) | course | Verified live | Exam overview and linked practice. No new lessons. |
| 071 | [IELTS mock assessment](https://ash-tra.com/english/ielts/mocks/) | course | Verified live | Mock formats by agreement. |
| 072 | [IELTS Writing assessment](https://ash-tra.com/english/ielts/writing-assessment/) | course | Verified live | No secure script upload available. |
| 073 | [IELTS Speaking assessment](https://ash-tra.com/english/ielts/speaking-assessment/) | course | Verified live | Teacher availability by enquiry. |
| 074 | [Cambridge English exam enquiries](https://ash-tra.com/english/cambridge/) | course | Verified live | Qualification-specific teaching subject to confirmation. |
| 075 | [TOEFL iBT enquiries](https://ash-tra.com/english/toefl/) | course | Verified live | Support subject to review of current test materials. |
| 076 | [Academic English](https://ash-tra.com/english/academic/) | course | Verified live | — |
| 077 | [Academic writing in English](https://ash-tra.com/english/academic-writing/) | course | Verified live | — |
| 078 | [Business English](https://ash-tra.com/english/business/) | course | Verified live | — |
| 079 | [University applications in English](https://ash-tra.com/english/university-applications/) | course | Verified live | — |
| 080 | [Personal statement feedback](https://ash-tra.com/english/personal-statements/) | course | Verified live | — |
| 081 | [University interview preparation](https://ash-tra.com/english/university-interviews/) | course | Verified live | — |
| 082 | [Job interviews in English](https://ash-tra.com/english/professional-interviews/) | course | Verified live | — |
| 083 | [English conversation with Ashlyn](https://ash-tra.com/english/conversation/) | course | Verified live | — |
| 084 | [Portuguese for life in Brazil](https://ash-tra.com/portuguese/) | coverstory | Verified live | No approved Portuguese School student endorsements or teacher profile supplied. |
| 085 | [The Portuguese School](https://ash-tra.com/portuguese/about/) | profile | Verified live | Portuguese teaching credentials require confirmation. |
| 086 | [Portuguese for foreigners](https://ash-tra.com/portuguese/foreigners/) | course | Verified live | — |
| 087 | [Brazilian Portuguese](https://ash-tra.com/portuguese/brazilian/) | course | Verified live | — |
| 088 | [Portuguese for immigration appointments](https://ash-tra.com/portuguese/immigration/) | course | Verified live | — |
| 089 | [Portuguese for residents in Brazil](https://ash-tra.com/portuguese/residency/) | course | Verified live | — |
| 090 | [Portuguese for naturalisation](https://ash-tra.com/portuguese/naturalisation/) | course | Verified live | — |
| 091 | [Everyday Portuguese](https://ash-tra.com/portuguese/everyday/) | course | Verified live | — |
| 092 | [Conversation in Portuguese](https://ash-tra.com/portuguese/conversation/) | course | Verified live | — |
| 093 | [Business Portuguese](https://ash-tra.com/portuguese/business/) | course | Verified live | — |
| 094 | [Portuguese for professionals](https://ash-tra.com/portuguese/professional/) | course | Verified live | — |
| 095 | [Portuguese for international students](https://ash-tra.com/portuguese/international-students/) | course | Verified live | — |
| 096 | [Celpe-Bras preparation](https://ash-tra.com/portuguese/celpe-bras/) | course | Verified live | Official links retained. No licensed sample exam embedded. |
| 097 | [Brazilian culture and conversation](https://ash-tra.com/portuguese/culture/) | course | Verified live | — |
| 098 | [Portuguese course certificates](https://ash-tra.com/portuguese/certificates/) | feature | Verified live | — |
| 099 | [Portuguese study records](https://ash-tra.com/portuguese/documentation/) | feature | Verified live | — |
| 100 | [Letters from Brazil](https://ash-tra.com/blog/) | catalogue | Verified live | No inferred dates or authors for the legacy collection. |
| 101 | [School news](https://ash-tra.com/news/) | profile | Verified live | Announcements summarised. No standalone news archive. |
| 102 | [Articles about Brazil](https://ash-tra.com/articles/) | catalogue | Verified live | Full attribution review pending for legacy articles. |
| 103 | [The resource library](https://ash-tra.com/resources/) | catalogue | Verified live | — |
| 104 | [Questions about studying](https://ash-tra.com/knowledge/) | catalogue | Verified live | — |
| 105 | [Guides for planning your study](https://ash-tra.com/guides/) | feature | Verified live | — |
| 106 | [Downloads](https://ash-tra.com/downloads/) | appointment | Verified live | — |
| 107 | [Press enquiries](https://ash-tra.com/media/) | feature | Verified live | No new press photographs or downloadable brand kit. |
| 108 | [Public events](https://ash-tra.com/events/) | feature | Verified live | No confirmed events or registration feed. |
| 109 | [Reading by email](https://ash-tra.com/newsletter/) | feature | Verified live | Newsletter sign-up disabled. |
| 110 | [Workshops for groups](https://ash-tra.com/workshops/) | feature | Verified live | No confirmed workshop dates or capacity. |
| 111 | [Online seminars](https://ash-tra.com/webinars/) | feature | Verified live | No confirmed webinar or authorised replay. |
| 112 | [Choosing an examination](https://ash-tra.com/examinations/) | feature | Verified live | — |
| 113 | [What proficiency means](https://ash-tra.com/proficiency/) | feature | Verified live | — |
| 114 | [Understanding CEFR levels](https://ash-tra.com/cefr/) | feature | Verified live | — |
| 115 | [A first English level check](https://ash-tra.com/placement/) | appointment | Verified live | Informal local check only. |
| 116 | [Assessment with a teacher](https://ash-tra.com/assessment/) | feature | Verified live | — |
| 117 | [Mock exams](https://ash-tra.com/mock-exams/) | feature | Verified live | Rehearsals by arrangement. |
| 118 | [Exam preparation by skill](https://ash-tra.com/exam-resources/) | catalogue | Verified live | — |
| 119 | [Registering for an exam](https://ash-tra.com/exam-registration/) | feature | Verified live | — |
| 120 | [Reading your exam results](https://ash-tra.com/exam-results/) | feature | Verified live | No school-wide results claimed. |
| 121 | [Certificates of study](https://ash-tra.com/certificates/) | feature | Verified live | — |
| 122 | [Verify a school document](https://ash-tra.com/verify/) | feature | Verified live | Staff verification only. No public lookup of school records. |
| 123 | [Admissions](https://ash-tra.com/admissions/) | reference | Verified live | — |
| 124 | [Entry requirements](https://ash-tra.com/admissions/requirements/) | reference | Verified live | — |
| 125 | [Apply for tuition](https://ash-tra.com/apply/) | appointment | Verified live | Live intake disabled. Use the explicit email draft or authenticated support. |
| 126 | [Confirming your enrolment](https://ash-tra.com/enrolment/) | chronology | Verified live | Staff approval and payment reconciliation required. |
| 127 | [Your enrolment checklist](https://ash-tra.com/enrolment/requirements/) | appointment | Verified live | — |
| 128 | [Academic calendar](https://ash-tra.com/calendar/) | appointment | Verified live | Calendar shows possible weekdays only. No private event or holiday feed. |
| 129 | [Planning a timetable](https://ash-tra.com/schedules/) | appointment | Verified live | Requests require staff confirmation. |
| 130 | [Lesson availability](https://ash-tra.com/availability/) | appointment | Verified live | Private availability is not published. |
| 131 | [Planning a block of lessons](https://ash-tra.com/packages/) | appointment | Verified live | — |
| 132 | [Paying in instalments](https://ash-tra.com/payment-plans/) | reference | Verified live | No standard instalment offer. |
| 133 | [Scholarships and external funding](https://ash-tra.com/scholarships/) | reference | Verified live | No open scholarship. |
| 134 | [Request a lesson](https://ash-tra.com/book/) | appointment | Verified live | Appointment requests require staff confirmation. |
| 135 | [A first consultation](https://ash-tra.com/consultation/) | appointment | Verified live | Duration and fee by agreement. Live intake disabled. Use the explicit email draft or authenticated support. |
| 136 | [A first lesson](https://ash-tra.com/trial/) | appointment | Verified live | No verified trial dates. |
| 137 | [Before your first class](https://ash-tra.com/orientation/) | chronology | Verified live | — |
| 138 | [Letters of admission](https://ash-tra.com/letters-of-admission/) | reference | Verified live | Authorised issuance and status enquiries remain manual. |
| 139 | [Applying from another country](https://ash-tra.com/admissions/international/) | reference | Verified live | — |
| 140 | [How to apply](https://ash-tra.com/admissions/how-to-apply/) | chronology | Verified live | — |
| 141 | [Student services](https://ash-tra.com/students/support/) | reference | Verified live | Live intake disabled. Use the explicit email draft or authenticated support. |
| 142 | [Academic support](https://ash-tra.com/students/academic-support/) | reference | Verified live | — |
| 143 | [Student handbook](https://ash-tra.com/students/handbook/) | catalogue | Verified live | — |
| 144 | [Classroom conduct](https://ash-tra.com/students/conduct/) | reference | Verified live | — |
| 145 | [Attendance and absence](https://ash-tra.com/students/attendance-policy/) | reference | Verified live | — |
| 146 | [Assessment and review](https://ash-tra.com/students/assessment-policy/) | reference | Verified live | — |
| 147 | [Understanding your progress](https://ash-tra.com/students/progress/) | reference | Verified live | — |
| 148 | [Student reading room](https://ash-tra.com/students/library/) | catalogue | Verified live | — |
| 149 | [Homework and submissions](https://ash-tra.com/students/homework/) | reference | Verified live | Actual learner submission unverified. |
| 150 | [Teacher feedback](https://ash-tra.com/students/academic-feedback/) | reference | Verified live | Actual private feedback unverified. |
| 151 | [When studying becomes difficult](https://ash-tra.com/students/wellbeing/) | reference | Verified live | — |
| 152 | [Technical support](https://ash-tra.com/students/technical-support/) | reference | Verified live | Account support tested with intercepted services only. |
| 153 | [Request a school document](https://ash-tra.com/students/request-documents/) | appointment | Verified live | Live intake disabled. Use the explicit email draft or authenticated support. Records and issue require staff review. |
| 154 | [Request a course certificate](https://ash-tra.com/students/request-certificate/) | reference | Verified live | Live intake disabled. Use the explicit email draft or authenticated support. Records and issue require staff review. |
| 155 | [Proof of enrolment](https://ash-tra.com/students/proof-of-enrolment/) | reference | Verified live | Live intake disabled. Use the explicit email draft or authenticated support. Records and issue require staff review. |
| 156 | [Proof of payment](https://ash-tra.com/students/proof-of-payment/) | reference | Verified live | Live intake disabled. Use the explicit email draft or authenticated support. Records and issue require staff review. |
| 157 | [Reschedule a lesson](https://ash-tra.com/students/reschedule/) | appointment | Verified live | Live intake disabled. Use the explicit email draft or authenticated support. |
| 158 | [Cancel a lesson](https://ash-tra.com/students/cancel/) | appointment | Verified live | Live intake disabled. Use the explicit email draft or authenticated support. |
| 159 | [Independent study guides](https://ash-tra.com/resources/learning-guides/) | reference | Verified live | — |
| 160 | [Grammar resources](https://ash-tra.com/resources/grammar/) | reference | Verified live | — |
| 161 | [Vocabulary resources](https://ash-tra.com/resources/vocabulary/) | reference | Verified live | — |
| 162 | [Pronunciation resources](https://ash-tra.com/resources/pronunciation/) | reference | Verified live | Voice playback depends on browser support. |
| 163 | [Writing resources](https://ash-tra.com/resources/writing/) | reference | Verified live | — |
| 164 | [Speaking resources](https://ash-tra.com/resources/speaking/) | reference | Verified live | — |
| 165 | [Listening resources](https://ash-tra.com/resources/listening/) | reference | Verified live | Voice playback depends on browser support. |
| 166 | [Reading resources](https://ash-tra.com/resources/reading/) | reference | Verified live | — |
| 167 | [Free study materials](https://ash-tra.com/resources/free/) | reference | Verified live | Available without subscription. No mailing-list backend. |
| 168 | [Practice by skill](https://ash-tra.com/resources/exercises/) | appointment | Verified live | — |
| 169 | [Sample English test](https://ash-tra.com/resources/sample-exams/) | appointment | Verified live | Short diagnostic only. |
| 170 | [Video and accessible media](https://ash-tra.com/resources/videos/) | reference | Verified live | No authorised public video collection. |
| 171 | [Help centre](https://ash-tra.com/help/) | catalogue | Verified live | — |
| 172 | [Contact student support](https://ash-tra.com/support/) | reference | Verified live | Live intake disabled. Use the explicit email draft or authenticated support. |
| 173 | [Feedback for the school](https://ash-tra.com/feedback/) | reference | Verified live | Live intake disabled. Use the explicit email draft or authenticated support. |
| 174 | [Raise a concern](https://ash-tra.com/complaints/) | reference | Verified live | Live intake disabled. Use the explicit email draft or authenticated support. |
| 175 | [Ask about a programme](https://ash-tra.com/request-information/) | reference | Verified live | Live intake disabled. Use the explicit email draft or authenticated support. |
| 176 | [Request a written quote](https://ash-tra.com/request-quote/) | reference | Verified live | Live intake disabled. Use the explicit email draft or authenticated support. |
| 177 | [Payment information](https://ash-tra.com/payment-information/) | reference | Verified live | No live charges. |
| 178 | [Cancellation terms](https://ash-tra.com/policies/cancellation/) | reference | Verified live | — |
| 179 | [Refund requests](https://ash-tra.com/policies/refunds/) | reference | Verified live | Refunds require approval. No financial action. |
| 180 | [Student sign-in](https://ash-tra.com/portal/login/) | Campus | Verified live | Live signed-in workflow unverified Provider enforcement not tested live Operator recovery, no MFA control |
| 181 | [Request Campus access](https://ash-tra.com/portal/register/) | Campus | Verified live | Live signed-in workflow unverified Operator-managed identity, no self-service Provisioned privately No self-service password setup No automated verification No self-registration |
| 182 | [Recover your account](https://ash-tra.com/portal/reset-password/) | Campus | Verified live | Live signed-in workflow unverified Operator-managed identity, no self-service Manual identity check No reset tokens No password change control Operator recovery |
| 183 | [Your student dashboard](https://ash-tra.com/portal/) | Campus | Verified live | Live signed-in workflow unverified No consolidated payment or notification dashboard |
| 184 | [Your profile](https://ash-tra.com/portal/profile/) | Campus | Verified live | Live signed-in workflow unverified Operator-managed identity, no self-service Corrections by staff No profile update form No self-service save |
| 185 | [Your courses](https://ash-tra.com/portal/courses/) | Campus | Verified live | Live signed-in workflow unverified Status shown without grouping No mapped curriculum progress |
| 186 | [Your lessons](https://ash-tra.com/portal/lessons/) | Campus | Verified live | Live signed-in workflow unverified No teacher or material assignment list No join links |
| 187 | [Your schedule](https://ash-tra.com/portal/schedule/) | Campus | Verified live | Live signed-in workflow unverified Only next session converted to local time Support handoff only |
| 188 | [Contact your teacher](https://ash-tra.com/portal/teachers/) | Campus | Verified live | Live signed-in workflow unverified Support route only No assignment profile No direct teacher messaging |
| 189 | [Your attendance](https://ash-tra.com/portal/attendance/) | Campus | Verified live | Live signed-in workflow unverified |
| 190 | [Your progress](https://ash-tra.com/portal/progress/) | Campus | Verified live | Live signed-in workflow unverified Assignment counts, no competency report No personal learning plan |
| 191 | [Your assessments](https://ash-tra.com/portal/assessments/) | Campus | Verified live | Live signed-in workflow unverified No dedicated assessment ledger No authorised reports |
| 192 | [Your assignments](https://ash-tra.com/portal/assignments/) | Campus | Verified live | Live signed-in workflow unverified Feedback, no grade ledger |
| 193 | [Course materials](https://ash-tra.com/portal/materials/) | Campus | Verified live | Live signed-in workflow unverified Coursework route No module filters No file library No hosted materials |
| 194 | [Your certificates](https://ash-tra.com/portal/certificates/) | Campus | Verified live | Staff review and controlled issuance Live signed-in workflow unverified Staff status only No public identifier or verification URL No downloads No certificate delivery |
| 195 | [Your documents](https://ash-tra.com/portal/documents/) | Campus | Verified live | Staff review and controlled issuance Live signed-in workflow unverified No downloads |
| 196 | [Your invoices](https://ash-tra.com/portal/invoices/) | Campus | Verified live | Stripe testing disabled, no financial action Live signed-in workflow unverified Test billing only No production invoice status No issued invoices No invoice viewer |
| 197 | [Your payment record](https://ash-tra.com/portal/payments/) | Campus | Verified live | Stripe testing disabled, no financial action Live signed-in workflow unverified Test charges only No live balances No production checkout Payments disabled |
| 198 | [Messages and support](https://ash-tra.com/portal/messages/) | Campus | Verified live | Live signed-in workflow unverified No notification settings |
| 199 | [Account settings](https://ash-tra.com/portal/settings/) | Campus | Verified live | Live signed-in workflow unverified Operator-managed identity, no self-service Support route No self-service MFA or password change Account preferences incomplete Staff validation No settings save |
| 200 | [Review a charge](https://ash-tra.com/checkout/) | Campus | Verified live | Stripe testing disabled, no financial action Live signed-in workflow unverified No active order No approved cart No billing intake No agreement step Stripe test integration disabled No charge |
| 201 | [Check a payment](https://ash-tra.com/payment/success/) | Campus | Verified live | Stripe testing disabled, no financial action Live signed-in workflow unverified No payment confirmation No verified amount No receipt |
| 202 | [Payment help](https://ash-tra.com/payment/failed/) | Campus | Verified live | Stripe testing disabled, no financial action Live signed-in workflow unverified No live payment event No provider error state Retry restricted to test No payment retry |
| 203 | [Check a booking](https://ash-tra.com/booking/confirmation/) | Campus | Verified live | Private calendar, staff scheduling only Live signed-in workflow unverified No automatic booking claim Private schedule, no teacher field No calendar export |
| 204 | [Application status](https://ash-tra.com/application/confirmation/) | Campus | Verified live | Live signed-in workflow unverified No receipt claim No application tracking reference |
| 205 | [Enrolment status](https://ash-tra.com/enrolment/confirmation/) | Campus | Verified live | Staff review and controlled issuance Live signed-in workflow unverified No enrolment claim Onboarding separate |
| 206 | [Check a request](https://ash-tra.com/submission/confirmation/) | Campus | Verified live | Live intake disabled pending Turnstile setup Live signed-in workflow unverified No receipt claim No server status on redirect |
| 207 | [Email verification help](https://ash-tra.com/email/verify/) | Campus | Verified live | Live signed-in workflow unverified Operator-managed identity, no self-service No email token flow No verification state No resend |
| 208 | [Newsletter status](https://ash-tra.com/newsletter/confirmation/) | Campus | Verified live | Live signed-in workflow unverified Newsletter subscription and consent backend unavailable No subscription claim No subscription preference No subscriber area |
| 209 | [Stop newsletter email](https://ash-tra.com/newsletter/unsubscribe/) | Campus | Verified live | Live signed-in workflow unverified Newsletter subscription and consent backend unavailable No signed request No preference update No confirmation Manual review |
| 210 | [Privacy at ASH-TRA](https://ash-tra.com/legal/privacy/) | reference | Verified live | Institutional policy review pending. |
| 211 | [Terms of study](https://ash-tra.com/legal/terms/) | reference | Verified live | Institutional policy review pending. |
| 212 | [Cookies and browser storage](https://ash-tra.com/legal/cookies/) | reference | Verified live | Institutional policy review pending. |
| 213 | [Browser preferences](https://ash-tra.com/legal/cookie-preferences/) | appointment | Verified live | Institutional policy review pending. |
| 214 | [Institutional details](https://ash-tra.com/legal/notice/) | reference | Verified live | Institutional policy review pending. |
| 215 | [Scope of our services](https://ash-tra.com/legal/disclaimer/) | reference | Verified live | Institutional policy review pending. |
| 216 | [Accessibility and participation](https://ash-tra.com/legal/accessibility/) | reference | Verified live | Screen-reader and assistive technology review pending. |
| 217 | [Your personal information](https://ash-tra.com/legal/data-protection/) | reference | Verified live | Institutional policy review pending. |
| 218 | [Copyright and reuse](https://ash-tra.com/legal/copyright/) | reference | Verified live | Institutional policy review pending. |
| 219 | [Professional conduct](https://ash-tra.com/legal/conduct/) | reference | Verified live | Institutional policy review pending. |
| 220 | [Academic integrity](https://ash-tra.com/legal/academic-integrity/) | reference | Verified live | Institutional policy review pending. |
| 221 | [Site Atlas](https://ash-tra.com/sitemap/) | catalogue | Verified live | — |
| 222 | [Search ASH-TRA](https://ash-tra.com/search/) | catalogue | Verified live | — |
| 223 | [Language preferences](https://ash-tra.com/language/) | appointment | Verified live | — |
| 224 | [We couldn’t find that address](https://ash-tra.com/404/) | recovery | Verified live | — |
| 225 | [Access is restricted](https://ash-tra.com/403/) | recovery | Verified live | Static recovery destination. Live access controls separately enforced. |
| 226 | [We couldn’t complete that request](https://ash-tra.com/500/) | recovery | Verified live | Static recovery destination. No incident log integration. |
| 227 | [During a service interruption](https://ash-tra.com/maintenance/) | recovery | Verified live | No maintenance feed. |
| 228 | [Service information](https://ash-tra.com/status/) | recovery | Verified live | No live monitoring or incident archive. |
