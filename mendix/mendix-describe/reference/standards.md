# Building standards for Mendix

<!-- Made by tools/build-standards.js from standards.json — edit that file, then run the script. -->

What MxScout finds wrong in a Mendix model, turned into how to build it right. Every security check MxScout runs (public/secrisks.js, and the mendix-describe skill's check-security.js, which runs the same file) has one entry here, under the check's own id: the risks it reports carry that id in theirs ('mx-' + the check's id + '-' + what it is about). Each entry says what is wrong, the standard to build by, how to fix a model that already has it, Mendix's own code where Mendix has one, and where it comes from. A part of its own ('core') holds the leads only Mx Core gives (engines/risks/coreleads.js). Two more hold standards no check reaches: what an agent judges by the risk levels (risk-levels.md), and Mendix's naming conventions. An id that was merged into another entry or removed is in 'aliases': the id that holds it now, or null when it is no standard any more. Edit standards.json; standards.md is made from it by tools/build-standards.js, and the test suite fails when a check has no entry here.

**How to use it.** Refining a story that changes the model: name the standards it touches by id (for example 'anon', 'scope-write', 'conv-microflow-prefix'), and build to them. Fixing a risk MxScout reported: the part of its id after 'mx-' and before the subject is the entry to read.

Four parts: **Checked by MxScout** (66 standards, one per check, under the check’s id), **Checked by Mx Core** (17, leads only `mxcore risks` gives), **Judged by an agent** (8, no check) and **Conventions** (7, no check).

**Old ids.** A risk, a decision or a story may still carry them: `guard-same-entity` → `object-swap` · `access-rule` → no standard any more · `logic-note` → `shape-error-handler` · `judged-commit-in-loop` → `perf-commit-in-loop`.

## Checked by MxScout

| Id | Check | Level | OWASP | Mendix |
|---|---|---|---|---|
| `security-level` | Security level | P1, P2 | LCNC-SEC-05 | — |
| `role-no-module-role` | User role without module roles | P2 | LCNC-SEC-05 | — |
| `strict-mode-off` | Strict mode | P2 | LCNC-SEC-05 | — |
| `page-url-check` | Page URL check | P3 | LCNC-SEC-05 | — |
| `role-manages-all` | User role that manages every role | P3 | LCNC-SEC-02 | — |
| `service-open` | Published service with nothing in front of it | P1, P3 | LCNC-SEC-04 | — |
| `anon` | Anonymous role (Mendix MXS003–MXS010) | P1, P2, P3 | LCNC-SEC-02 | MXS003–MXS010 |
| `selfreg` | Self-registration | P1, P2, P3 | LCNC-SEC-01 | — |
| `accounts` | User accounts | P1, P2, P3 | LCNC-SEC-01 | — |
| `guard-page-hides` | Hidden on the page, not checked in the flow | — | LCNC-SEC-02 | — |
| `guard-bypass-xpath` | Microflow retrieves past the role’s XPath | P1, P2 | LCNC-SEC-02 | — |
| `scope-write` | Written wider than edited | — | LCNC-SEC-02 | — |
| `scope-delete` | Deleted wider than the Delete buttons | — | LCNC-SEC-02 | — |
| `scope-note` | Write scope | — | LCNC-SEC-02 | — |
| `access-wider` | Reads every row, sees fewer | — | LCNC-SEC-03 | — |
| `access-unused` | Granted, never used | — | LCNC-SEC-02 | — |
| `access-unwritten` | May write, nothing writes | — | LCNC-SEC-02 | — |
| `access-fails` | May run it, may not do what it does | — | LCNC-SEC-05 | — |
| `access-finds-nothing` | May run it, finds nothing | — | LCNC-SEC-05 | — |
| `access-past` | Does for a role what its rules do not allow | P3 | LCNC-SEC-02 | — |
| `guard-escalation` | Writes past the role’s own access rules | — | LCNC-SEC-02 | — |
| `guard-role-wider` | Callable by more roles than any page offers it to | — | LCNC-SEC-02 | — |
| `service-op-unscoped` | Service operation that trusts the key in the request | — | LCNC-SEC-02 | — |
| `access-not-inherited` | Read in full while its parent is narrowed | P2 | LCNC-SEC-03 | — |
| `secret-attribute` | An attribute whose name says it holds a secret | — | LCNC-SEC-08 | — |
| `secret-constant` | Constant the browser receives that looks like a secret | P1, P2 | LCNC-SEC-08 | — |
| `constant-note` | Constants | P3 | LCNC-SEC-08 | — |
| `advisory` | Known security advisory | P3 | LCNC-SEC-07 | — |
| `market-admin` | Administrative role of a Marketplace module on a user role | — | LCNC-SEC-02 | — |
| `market-unused` | Marketplace module the app does not use | — | LCNC-SEC-07 | — |
| `market-role-unused` | Marketplace module role that grants nothing | P3 | LCNC-SEC-02 | — |
| `perf-retrieve-in-loop` | Database retrieve inside a loop | P2 | none | — |
| `perf-commit-in-loop` | Commit inside a loop | P2 | none | — |
| `perf-delete-in-loop` | Delete inside a loop | P2 | none | — |
| `perf-call-in-loop` | Microflow that queries or commits, called per item | P3 | none | — |
| `perf-no-index` | Attribute filtered on with no index | P2, P3 | none | — |
| `perf-heavy-page` | Page with many data sources | P2, P3 | none | — |
| `perf-row-query` | Query started by every row of a list | P2, P3 | none | — |
| `perf-xpath` | XPath an index cannot serve | P3 | none | — |
| `perf-calculated` | Calculated attribute | P2, P3 | none | — |
| `perf-view-entity` | A view entity could answer it in one query | P3 | none | — |
| `perf-held-objects` | Temporary objects the browser keeps | P2 | none | — |
| `perf-retrieve-all` | Whole list retrieved for one object or a length | P3 | none | — |
| `shape-flow-size` | Microflow too large to read | P3 | none | — |
| `shape-error-handler` | Service or Java call with no error handler | P2, P3 | none | — |
| `naming-prefix` | Name that breaks the prefix convention | P3 | none | — |
| `admin-wide-access` | What the administrator roles reach | P2 | LCNC-SEC-02 | — |
| `access-self-grant` | A role may write the association its own access is scoped by | P2 | LCNC-SEC-02 | — |
| `guard-scope-set` | A client-callable flow sets a scope association without looking at the caller | — | LCNC-SEC-02 | — |
| `scope-delete-state` | A delete right that does not name the state | — | LCNC-SEC-02 | — |
| `guard-account-param` | An account from the client is changed, or gets objects made for it | — | LCNC-SEC-01 | — |
| `role-manages-no-pages` | A role that manages users and has no pages | P2 | LCNC-SEC-01 | — |
| `services-many-modules` | One user role opens the published services of several modules | P3 | LCNC-SEC-04 | — |
| `guard-auth-loose` | An authentication microflow that matches a secret loosely, or never reads whether the account is active | — | LCNC-SEC-01 | — |
| `guard-sub-callable` | A sub-microflow the client can call, that stores or sends | — | LCNC-SEC-02 | — |
| `guard-sub-role-excluded` | A sub-microflow run for a role its allowed roles leave out | — | LCNC-SEC-02 | — |
| `access-text-open` | A text or file store read in full | — | LCNC-SEC-03 | — |
| `flow-roles-unused` | Allowed roles on microflows nothing in the client calls | P3 | LCNC-SEC-02 | — |
| `service-role-pages` | A role that calls a service by password and opens pages | P2 | LCNC-SEC-04 | — |
| `wf-task-broad` | A workflow user task targeted to every user or the guest role | P1, P2 | LCNC-SEC-02 | — |
| `wf-task-page-open` | A task page that opens for roles the user task does not target | P2, P1, P3 | LCNC-SEC-02 | — |
| `wf-admin-broad` | A workflow administrator role held by a role that decides tasks, by everyone or by guests | P1, P2 | LCNC-SEC-02 | — |
| `wf-task-page-closed` | A targeted role that cannot open its task page or read the workflow context | — | LCNC-SEC-05 | — |
| `wf-targeting-empty` | A user task whose targeting names a role the app does not have | — | LCNC-SEC-05 | — |
| `wf-current-user` | A workflow that reads the current user | — | LCNC-SEC-05 | — |
| `wf-no-admin` | Workflows with no administrator role | — | LCNC-SEC-05 | — |

### `security-level` — Security level

*finding · P1 or P2 · access · LCNC-SEC-05 · no Mendix code · risk id `mx-security-level-<security level>`*

**What is wrong.** Security is Off or Prototype / demo: with Off the running app enforces no rule at all, with Prototype / demo it does not check entity access.

**Build it this way.** Build with the security level set to Production from the first sprint: every entity has access rules, every page, microflow and nanoflow names the module roles allowed to use it, and Studio Pro's consistency check shows no security errors.

**Fix an existing model.** In App Security set Security level to Production, then work through the consistency errors Studio Pro lists: access rules on each entity, allowed module roles on each page, microflow and nanoflow.

**Source.** [App Security](https://docs.mendix.com/refguide/app-security/) · MxScout `public/secrisks.js`

### `role-no-module-role` — User role without module roles

*finding · P2 · access · LCNC-SEC-05 · no Mendix code · risk id `mx-role-no-module-role-<user role>`*

**What is wrong.** A user role carries no module role: somebody given it can sign in and reach nothing.

**Build it this way.** A user role is a job; it combines at least one module role, and each module role says what that job may do in one module.

**Fix an existing model.** In App Security, User roles, add the module roles the job needs, or delete the user role if nobody is meant to hold it.

**Source.** [User Roles](https://docs.mendix.com/refguide/user-roles/) · MxScout `public/secrisks.js`

### `strict-mode-off` — Strict mode

*finding · P2 · access · LCNC-SEC-05 · no Mendix code · risk id `mx-strict-mode-off-project`*

**What is wrong.** Strict mode is off: the browser can do more than the app's own pages and flows do when an access rule is set up too wide.

**Build it this way.** Build with strict mode on in App Security (React client), as a second line behind the access rules, never instead of them; design pages so they fetch only what they define.

**Fix an existing model.** Switch strict mode on in App Security, after checking that the pages fetch only what they define.

**Source.** [Strict Mode](https://docs.mendix.com/refguide/strict-mode/) · [App Security](https://docs.mendix.com/refguide/app-security/) · MxScout `public/secrisks.js`

### `page-url-check` — Page URL check

*worth knowing · P3 · access · LCNC-SEC-05 · no Mendix code · risk id `mx-page-url-check-project`*

**What is wrong.** Strict page URL checking is off: the security of a page reachable only by its URL is not checked by Studio Pro.

**Build it this way.** Keep Strict page URL checking on in App Security, so Studio Pro's consistency check also checks the pages that are reachable only through their page URL.

**Fix an existing model.** Switch Strict page URL checking on in App Security and work through the consistency errors it adds.

**Source.** [App Security: Strict Page URL Checking](https://docs.mendix.com/refguide/app-security/) · MxScout `public/secrisks.js`

### `role-manages-all` — User role that manages every role

*worth knowing · P3 · access · LCNC-SEC-02 · no Mendix code · risk id `mx-role-manages-all-<user role>`*

**What is wrong.** A user role can assign every other user role, including roles above its own.

**Build it this way.** Give User management only to the user roles that administer accounts, and name the user roles each may manage instead of all of them; no role manages a role with more rights than its own.

**Fix an existing model.** In App Security, User roles, open the role's User management and select only the user roles it is meant to hand out.

**Source.** [User Roles](https://docs.mendix.com/refguide/user-roles/) · MxScout `public/secrisks.js`

### `service-open` — Published service with nothing in front of it

*finding or worth knowing or lead (not a risk: for the risk skill) · P1 or P3 · access · LCNC-SEC-04 · no Mendix code · risk id `mx-service-open-<service>`*

**What is wrong.** A published REST, OData or web service has no list of allowed module roles, no authentication and no authentication microflow. A finding, P1, when the service belongs to the application’s own modules and one of its REST operations runs a microflow that commits, deletes or calls out, itself or in what it calls: whoever knows the address changes data without signing in. Worth knowing, P3, when its operations only read, for an OData or web service, and for a Marketplace module’s own service (a sign-in callback). An operation that compares a text of the request with a constant before it stores is not counted. When every one that stores does so, a lead names the constant and says whether the model holds its value: that key is then all that stands in front. A lead as well for a web service (SOAP) with no authentication.

**Build it this way.** Every published REST, OData and web service has authentication and names the module roles allowed to call it. A REST service takes an OIDC access token first (the authentication microflow of the OIDC module); with no identity provider, an API key checked in one authentication microflow that returns a technical user, not in each operation. A service meant for anyone is published for the anonymous role on purpose, and gives it only what it publishes.

**Fix an existing model.** In the published service's Security settings choose the authentication it needs and select the allowed module roles.

**Source.** [Published REST Service](https://docs.mendix.com/refguide/published-rest-service/) · [Published OData Services](https://docs.mendix.com/refguide/published-odata-services/) · [Published Web Services](https://docs.mendix.com/refguide/published-web-services/) · MxScout `public/secrisks.js`

### `anon` — Anonymous role (Mendix MXS003–MXS010)

*finding or worth knowing · P1 or P2 or P3 · access · LCNC-SEC-02 · Mendix MXS003, MXS004, MXS005, MXS006, MXS007, MXS008, MXS009, MXS010 · risk id `mx-anon-<code>-<entity or role>`*

**What is wrong.** Anonymous visitors, who never sign in, get more than a visitor needs: sensitive entities, write access, user management, the administrator's role or Administration's module roles, or every row of an entity.

**Build it this way.** Allow anonymous users only when the app has content for people who do not sign in. Give them a user role of their own (Mendix names it Anonymous), with module roles made for anonymous use alone, read access constrained by XPath, no write on persistable entities and no user management; take a visitor's input in a non-persistable entity and check it in a microflow before anything is stored.

**Fix an existing model.** Work through the codes below in App Security and on the access rules of the entities named; if the app has no use for anonymous users, set Allow anonymous users to No.

- **MXS003** Disable anonymous users — Allow anonymous users = No, unless the app is meant to be used without signing in.
- **MXS004** Avoid granting anonymous users access to sensitive entities — No access rule for an anonymous module role on an entity that inherits from System (System.User, System.FileDocument and their specializations).
- **MXS005** Do not use the administrator user role for anonymous access — The anonymous user role is never the administrator's user role.
- **MXS006** Avoid granting anonymous users write access to persistable entities — No create, write or delete for an anonymous module role on a persistable entity.
- **MXS007** Do not let anonymous users manage user roles — The anonymous user role has nothing under User management.
- **MXS008** Do not share module roles between anonymous and other user roles — A module role the anonymous user role carries belongs to no other user role.
- **MXS009** Do not map Administration module roles to the anonymous user role — The anonymous user role carries no module role of the Administration module.
- **MXS010** Constrain the read access of anonymous users — Every read rule for an anonymous module role has an XPath that limits the rows to what a visitor may see.

**Source.** [Security Recommendations (Best Practice Recommender)](https://docs.mendix.com/refguide/security-best-practices/) · [Anonymous Users](https://docs.mendix.com/refguide/anonymous-users/) · MxScout `public/anonrole.js`

### `selfreg` — Self-registration

*finding or worth knowing · P1 or P2 or P3 · access · LCNC-SEC-01 · no Mendix code · risk id `mx-selfreg-<flow>-<role or constant>`*

**What is wrong.** A way to register without signing in (a microflow the anonymous role may run, or a REST operation with no authentication) creates an account with a user role that is administrative, manages other roles, or reads account or personal data without an XPath.

**Build it this way.** A self-registration flow gives a newcomer one fixed user role, named in the flow, with the least the newcomer needs; never a role taken from the request or decided by a constant, and the role reads personal and account data only through an XPath to [%CurrentUser%].

**Fix an existing model.** Give the role the registration flow hands out only what a newcomer needs, and keep personal and account data behind an XPath to [%CurrentUser%].

**Source.** [Anonymous Users](https://docs.mendix.com/refguide/anonymous-users/) · [Access Rules](https://docs.mendix.com/refguide/access-rules/) · MxScout `public/selfreg.js`

### `accounts` — User accounts

*finding or worth knowing or lead (not a risk: for the risk skill) · P1 or P2 or P3 · access · LCNC-SEC-01 · no Mendix code · risk id `mx-accounts-<kind>-<user role>-<entity>`*

**What is wrong.** A user role changes other people's accounts, hands out user roles without User management, changes other people's names or e-mail, or reads other people's personal fields. Write on Administration.Account that no flow or page uses stays a lead with the note that client commits to it were refused in a live test and need checking at runtime, at most P3.

**Build it this way.** Account data (System.User and its specializations, such as Administration.Account: name, e-mail, password, active, blocked, user roles) is changed only through User management in App Security, or by a role whose access rule keeps it to its own account with an XPath to [%CurrentUser%]; other people's personal fields are readable only by the roles that need them.

**Fix an existing model.** Take write access on the account's fields off the access rule for that role, or constrain the rule with an XPath to [%CurrentUser%]; give account administration to a role with User management of only the roles it may hand out.

**Source.** [User Roles](https://docs.mendix.com/refguide/user-roles/) · [Access Rules](https://docs.mendix.com/refguide/access-rules/) · MxScout `public/accounts.js`

### `guard-page-hides` — Hidden on the page, not checked in the flow

*lead (not a risk: for the risk skill) · access · LCNC-SEC-02 · no Mendix code · risk id `mx-guard-page-hides-<microflow>`*

**What is wrong.** A page hides or disables a button by a condition (the object's state, its owner), and the microflow behind the button does not check that condition: anyone allowed to run the microflow can call it directly. MxScout ranks it P1 only when the model proves the scenario: the condition is a state the role cannot set itself (an enumeration or a boolean, read-only for the role or changed only behind a check of its own value) or an owner it can read past, and a stored step is unchecked with nothing in front of it that MxScout cannot read — a rule, a Java action, a before-commit microflow that may refuse it. Every way in to the same operation is weighed together: when the same role is offered the microflow on another page, or the very change on a form, without the condition, it is to verify. Otherwise it is to verify (P2), with what to look at: a page's condition is a hint, not proof. No lead when, before it stores, a decision compares the object's owner with the current user and its failing branch ends without storing; a fill-in validation does not count, and a comparison with the caller's team stays a lead with that fact. The page calls the flow, so strict mode does not change it.

**Build it this way.** Every microflow a role may call checks, with a decision at its start, the same condition its page uses to hide, disable or make read-only the button that runs it; what a page shows is convenience, the microflow and the access rules are the security.

**Fix an existing model.** Add a decision at the start of the microflow that checks the same condition the page uses to hide the button, and end the flow when it does not hold.

**Source.** [Microflows](https://docs.mendix.com/refguide/microflow/) · [Implementing Best Practices for App Security](https://docs.mendix.com/howto/security/best-practices-security/) · MxScout `public/guards.js`

### `guard-bypass-xpath` — Microflow retrieves past the role’s XPath

*finding or lead (not a risk: for the risk skill) · P1 or P2 · access · LCNC-SEC-02 · no Mendix code · risk id `mx-guard-bypass-xpath-<microflow>`*

**What is wrong.** A microflow that does not apply entity access retrieves objects the role's own access rule keeps from it, and returns them to that role. P1 only when the model shows where the rows go — returned to the caller, shown on a page, changed and committed, or deleted; a retrieve whose rows go nowhere a person sees, or a return the model does not show, is to verify (P2): Apply entity access off alone is not a finding.

**Build it this way.** A microflow a role may call either applies entity access, or gives every Retrieve the XPath of the role's own access rule; it never hands the client objects its role could not retrieve itself.

**Fix an existing model.** Give the Retrieve in the microflow the XPath of the role's own access rule, or let the microflow apply entity access.

**Source.** [Retrieve](https://docs.mendix.com/refguide/retrieve/) · [XPath Constraints](https://docs.mendix.com/refguide/xpath-constraints/) · MxScout `public/guards.js`

### `scope-write` — Written wider than edited

*lead (not a risk: for the risk skill) · access · LCNC-SEC-02 · no Mendix code · risk id `mx-scope-write-<entity>`*

**What is wrong.** An access rule lets a role change an attribute in every state of the object, while every page and microflow that role uses edits it only in some states. P1 only when at least one state attribute is an enumeration or a boolean the role cannot set itself (read-only for it, or changed only behind a check of its own value) and no before-commit microflow may refuse the write; a setting the role may write, a String only its name calls a status, or a commit check MxScout cannot read makes it to verify (P2).

**Build it this way.** When an object may be edited only in some states (a Status enumeration, a Submitted boolean), the role gets two access rules: one that reads every state, and one with the write rights whose XPath names the editable states, such as [Status = 'Draft']. Or the write right is left off and a microflow makes the change after checking the state.

**Fix an existing model.** Move the write rights into an access rule whose XPath names the states the pages edit in, or take the write right off and let a microflow that checks the state make the change.

**Source.** [Access Rules](https://docs.mendix.com/refguide/access-rules/) · [XPath Constraints](https://docs.mendix.com/refguide/xpath-constraints/) · MxScout `public/editscope.js`

### `scope-delete` — Deleted wider than the Delete buttons

*lead (not a risk: for the risk skill) · access · LCNC-SEC-02 · no Mendix code · risk id `mx-scope-delete-<entity>`*

**What is wrong.** An access rule lets a role delete an object in every state, while every Delete button and microflow the role uses deletes it only in some. P1 only when at least one state attribute is an enumeration or a boolean the role cannot set itself and no before-delete microflow may refuse the delete; otherwise it is to verify (P2).

**Build it this way.** Allow delete only in an access rule whose XPath names the states a Delete button or microflow exists for, or leave delete off and let a microflow that checks the state delete the object.

**Fix an existing model.** Move Allow delete into an access rule whose XPath names the states the Delete buttons work in, or take it off and delete through a microflow that checks the state.

**Source.** [Access Rules](https://docs.mendix.com/refguide/access-rules/) · MxScout `public/editscope.js`

### `scope-note` — Write scope

*cleanup list (not a risk) · access · LCNC-SEC-02 · no Mendix code · risk id `mx-scope-note-<kind>-<microflow>`*

**What is wrong.** Worth knowing: one before-commit microflow guards several entities, or a role holds create rights nothing it reaches uses.

**Build it this way.** Grant create only to the module roles whose pages or microflows create the object; a before-commit event that refuses a change counts as a guard only when it checks the same state the pages do.

**Fix an existing model.** Take the create right off the rules where nothing the role reaches creates; check that the shared before-commit microflow refuses what the pages do not allow, or name the state in the access rule.

**Source.** [Access Rules](https://docs.mendix.com/refguide/access-rules/) · [Event Handlers](https://docs.mendix.com/refguide/event-handlers/) · MxScout `public/editscope.js`

### `access-wider` — Reads every row, sees fewer

*lead (not a risk: for the risk skill) · access · LCNC-SEC-03 · no Mendix code · risk id `mx-access-wider-model`*

**What is wrong.** A read access rule has no XPath, while nothing the role reaches lists every row: a page is not a security boundary, the rule is what the client may fetch.

**Build it this way.** Every read access rule carries the XPath its pages narrow by, such as [System.owner = '[%CurrentUser%]'] or a path to the current user's account; a rule with no XPath is a decision that every row may be read.

**Fix an existing model.** Give each read rule the XPath its pages narrow by, or confirm that every row may be read.

**Source.** [Access Rules](https://docs.mendix.com/refguide/access-rules/) · [XPath Constraints](https://docs.mendix.com/refguide/xpath-constraints/) · MxScout `public/accessuse.js`

### `access-unused` — Granted, never used

*cleanup list (not a risk) · access · LCNC-SEC-02 · no Mendix code · risk id `mx-access-unused-model`*

**What is wrong.** A module role holds an access rule on an entity that nothing the role reaches shows, reads, takes or returns.

**Build it this way.** Give a module role an access rule only on the entities its pages, microflows, nanoflows and published services use.

**Fix an existing model.** Take the rule off the module role, unless a Java action or a published service needs it.

**Source.** [Module Security](https://docs.mendix.com/refguide/module-security/) · MxScout `public/accessuse.js`

### `access-unwritten` — May write, nothing writes

*lead (not a risk: for the risk skill) or cleanup list (not a risk) · access · LCNC-SEC-02 · no Mendix code · risk id `mx-access-unwritten-model`*

**What is wrong.** A module role may write, create or delete an entity, and no input on its pages, no New or Delete button and no flow that runs with its rights does. Or they do, on every row, while the role keeps at least half of the entities it may change to its own rows.

**Build it this way.** Give write, create and delete only where a page, a button or a flow the role runs uses them; read-only is the default.

**Fix an existing model.** Take the unused write, create and delete rights off the rule, or give it the XPath of the rows the role works on.

**Source.** [Access Rules](https://docs.mendix.com/refguide/access-rules/) · MxScout `public/accessuse.js`

### `access-fails` — May run it, may not do what it does

*code quality list (not a risk) · logic · LCNC-SEC-05 · no Mendix code · risk id `mx-access-fails-<flow>`*

**What is wrong.** A microflow or nanoflow a role may run changes, creates or deletes an entity the role has no right on, so it fails for that role.

**Build it this way.** What a role may run, it can complete: a nanoflow, and a microflow that applies entity access, need the role's rights on everything they change; a microflow that must do more than the role may runs without entity access and checks the caller itself.

**Fix an existing model.** Give the roles that may run the flow the access it needs, or stop offering it to them.

**Source.** [Microflows](https://docs.mendix.com/refguide/microflow/) · [Module Security](https://docs.mendix.com/refguide/module-security/) · MxScout `public/accessuse.js`

### `access-finds-nothing` — May run it, finds nothing

*code quality list (not a risk) · access · LCNC-SEC-05 · no Mendix code · risk id `mx-access-finds-nothing-model`*

**What is wrong.** A flow a role may run reads an entity that role cannot read, so it finds nothing for that role.

**Build it this way.** The module roles allowed to run a flow can read what the flow retrieves, or the flow is not offered to them.

**Fix an existing model.** Give the role read access, or stop offering the flow to it.

**Source.** [Module Security](https://docs.mendix.com/refguide/module-security/) · MxScout `public/accessuse.js`

### `access-past` — Does for a role what its rules do not allow

*worth knowing · P3 · access · LCNC-SEC-02 · no Mendix code · risk id `mx-access-past-model`*

**What is wrong.** Worth knowing: a microflow does for a role what the role's own access rules do not allow.

**Build it this way.** A microflow that does for a role what its access rules do not allow is the one controlled way to do it: it checks who calls it and the object's state, and its documentation says why it runs past the rules.

**Fix an existing model.** Nothing, if each is the controlled way to let the role do it; otherwise give it the decisions that check the caller and the state.

**Source.** [Microflows](https://docs.mendix.com/refguide/microflow/) · MxScout `public/accessuse.js`

### `guard-escalation` — Writes past the role’s own access rules

*lead (not a risk: for the risk skill) · access · LCNC-SEC-02 · no Mendix code · risk id `mx-guard-escalation-<microflow>-<entity>-<step>-<why>`*

**What is wrong.** A microflow with Apply entity access off, which a role that does not administer the application may call, changes, creates or deletes a persistable entity either BEYOND that role’s own rules (it holds no such right at all: write none, no delete, a member outside Read, Write) or PAST the XPath that keeps its rules to its own rows — and no decision on the way to the step compares the object with the signed-in user. The flow then does for the caller what no rule of its own allows, on anybody’s object, whatever any page shows or hides. It is read only for a flow a page, snippet or nanoflow offers, so strict mode does not change it. P1 when the step deletes, or when what it writes is a credential or an account; P2 otherwise. To verify when something MxScout cannot read stands in front of the step — a rule, a Java action, a flow deeper than it follows — or when no page, snippet or nanoflow offers the flow at all. Apply entity access off is NOT a risk on its own: most Mendix developers switch it off on purpose, and a step every calling role may take anyway is reported as nothing. Past the XPath it is a lead only when the protected object is not itself handed in under a read XPath that excludes other people’s rows, that is when the flow takes readable handles and fetches the protected rows itself; beyond the rules it stays as it is. A third reason, wider-write: the role holds the right on some rows only (its own, its team’s) and reads more rows than those, so the flow makes the change on rows the role’s own rules leave out; when the flow has another guard lead already, this is a fact on it. A stored object the flow reaches from a non-persistable helper the page fills, over an association the role may write, counts as handed over by the client, and for it only a decision about that very object is a check.

**Build it this way.** A microflow with Apply entity access off carries the check the access rule would have made: before it changes, creates or deletes an object it was handed, a decision compares that object with $currentUser, or the object is fetched with the role’s own XPath instead of taken from the caller. Where the role should hold the right outright, give it the right and switch Apply entity access on, so the access rule is the one place that decides.

**Fix an existing model.** In the microflow, add a decision before the step that compares the object with the signed-in user — the comparison the role’s own access rule makes — and end the flow when it does not hold; or fetch the object with that XPath instead of taking it from the caller. Where the role is meant to hold the right, give it the right in the access rule and set Apply entity access to Yes.

**Source.** [Microflows](https://docs.mendix.com/refguide/microflow/) · [Access Rules](https://docs.mendix.com/refguide/access-rules/) · [Implementing Best Practices for App Security](https://docs.mendix.com/howto/security/best-practices-security/) · MxScout `public/guards.js`

### `guard-role-wider` — Callable by more roles than any page offers it to

*lead (not a risk: for the risk skill) · access · LCNC-SEC-02 · no Mendix code · risk id `mx-guard-role-wider-<microflow>`*

**What is wrong.** A microflow’s allowed roles include a user role that no page, snippet or nanoflow offers it to: every trigger of it sits on a page, or in a container, kept to other roles. Allowed roles are what the runtime enforces, so that role still reaches the flow from the browser’s console — a surface nobody meant to open, usually a role given "just in case".

**Build it this way.** A microflow’s allowed roles are exactly the roles the application offers it to: the module roles of the pages and containers that carry its buttons, and nothing more. A sub-microflow only other microflows call needs no allowed roles at all.

**Fix an existing model.** Take the module roles those user roles carry off Allowed roles of the microflow — or offer the flow to them on a page, if they are meant to run it.

**Source.** [Microflows](https://docs.mendix.com/refguide/microflow/) · [Module Security](https://docs.mendix.com/refguide/module-security/) · MxScout `public/guards.js`

### `service-op-unscoped` — Service operation that trusts the key in the request

*lead (not a risk: for the risk skill) · access · LCNC-SEC-02 · no Mendix code · risk id `mx-service-op-unscoped-<microflow>`*

**What is wrong.** A published REST or SOAP operation runs a microflow that does not apply entity access and fetches a persistable entity by a value the request itself carries (an id, a number, a key), while no decision in it compares that object with the user the service authenticated: whoever the service lets in reads or changes anybody’s object by guessing a key. A SOAP service names no roles, the operation’s microflow does: one that only another system may call is listed when it writes accounts, not for finding by a key. P1 when the operation deletes, or when the entity is an account. The sibling operations of the same service that DO compare are the evidence that it was meant to be checked; where none of them does, it is to verify — the service may be open on purpose.

**Build it this way.** Every published operation that takes a key from the request compares what it fetched with the authenticated user before it is read or changed — or fetches it with an XPath that names that user, so a key that is not theirs finds nothing. The operation’s own microflow carries that check; the service’s role list says who may call it, not whose data they may reach.

**Fix an existing model.** In the operation’s microflow, after the object is fetched, add a decision that compares it with the authenticated user and answer with an error when it does not belong to them; or give that Retrieve an XPath that also names the user. Where another system writes accounts, name the roles it may give and refuse any other, and an account that holds one.

**Source.** [Published REST Services](https://docs.mendix.com/refguide/published-rest-services/) · [XPath Constraints](https://docs.mendix.com/refguide/xpath-constraints/) · [Implementing Best Practices for App Security](https://docs.mendix.com/howto/security/best-practices-security/) · MxScout `public/guards.js`

### `access-not-inherited` — Read in full while its parent is narrowed

*finding or lead (not a risk: for the risk skill) · P2 · access · LCNC-SEC-03 · no Mendix code · risk id `mx-access-not-inherited-<entity>`*

**What is wrong.** A role reads every row of an entity — its rule has no XPath — while every rule it holds on the entity that one belongs to keeps the rows to its own. The row filter stops at the parent, so everything hanging off somebody else’s record is open: the copy of a comment, the mail that was sent, the attachment, the line in the audit log — the same data, one association away. P1 when the child carries a file or a member whose name says it holds a secret, P2 otherwise.

**Build it this way.** A child entity is as narrow as its parent: where the parent’s rule has an XPath, the child’s rule has one that follows the association up and repeats it, for example [Module.Child_Parent/Module.Parent/System.owner = '[%CurrentUser%]']. An XPath on a parent alone narrows nothing that hangs off it.

**Fix an existing model.** Give the rule on the child an XPath that follows the association to its parent and repeats the parent’s constraint there.

**Source.** [Access Rules](https://docs.mendix.com/refguide/access-rules/) · [XPath Constraints](https://docs.mendix.com/refguide/xpath-constraints/) · MxScout `public/accessuse.js`

### `secret-attribute` — An attribute whose name says it holds a secret

*lead (not a risk: for the risk skill) · secrets · LCNC-SEC-08 · no Mendix code · risk id `mx-secret-attribute-<entity>-<attribute>`*

**What is wrong.** A persistable entity has an attribute whose name says it holds a password, a token or an API key, and a user role that does not administer the application may read it: P1 when the rule that gives the read has no XPath, so the client may fetch every row of them, P2 when an XPath narrows it. A name is only a hint about what an attribute holds; what makes the finding is who may read it. Where no flow that writes it calls anything that encrypts or hashes, the risk also says the value is stored as it was typed.

**Build it this way.** A credential kept as an attribute is readable by nobody: no access rule gives read on it to a role that is not the application’s administrator, and the value is read in a microflow on the server. What is only ever compared is stored as an HMAC; what has to be read back is encrypted, with the key in the environment’s configuration and never as a default value in the model.

**Fix an existing model.** Set the member from Read (or Read, Write) to None in the rules that give it, and read the value in a microflow on the server; store a hash where it is only compared, and encrypt it where it has to be read back.

**Source.** [Access Rules](https://docs.mendix.com/refguide/access-rules/) · [Encryption](https://docs.mendix.com/appstore/modules/encryption/) · [Implementing Best Practices for App Security](https://docs.mendix.com/howto/security/best-practices-security/) · MxScout `public/secrisks.js`

### `secret-constant` — Constant the browser receives that looks like a secret

*finding or lead (not a risk: for the risk skill) · P1 or P2 · secrets · LCNC-SEC-08 · no Mendix code · risk id `mx-secret-constant-<module-constant>`, triage key `m:secrets:<Module.Constant>`*

**What is wrong.** A constant with Expose to client on has a name or a default value that looks like a key, a password or a token: every browser of the app receives its value. P1 when its default value looks like a secret (or its name is itself shaped like a key); one only its name calls a secret is a lead — what value an environment gives it is not in the model. The same check, with the subject “defaults” and P2, lists the constants not sent to the browser whose name says secret and whose default value is filled in: whoever reads the model or its repository has the value.

**Build it this way.** A secret (an API key, a password, a token, a client secret) is never in a constant with Expose to client, and never a default value in the model: it is in a constant that is not exposed, with no default, set per environment, and read only in microflows.

**Fix an existing model.** Switch Expose to client off and empty the default value; set the value in each environment. If the value ever was in the model or reached a browser, replace the secret at its issuer.

**Source.** [Constants](https://docs.mendix.com/refguide/constants/) · MxScout `public/constants.js`

### `constant-note` — Constants

*worth knowing · P3 · secrets · LCNC-SEC-08 · no Mendix code · risk id `mx-constant-note-<kind>-<constant>`*

**What is wrong.** Worth knowing: a constant the browser receives has a default value kept in the model, or a name that is itself a key.

**Build it this way.** A constant's default value is what a developer runs with locally, never a value of a real environment; each environment sets its own, and a constant's name says what it is, never holds a value.

**Fix an existing model.** Empty the default value and set it per environment; rename a constant whose name is a key, and replace that key at its issuer.

**Source.** [Constants](https://docs.mendix.com/refguide/constants/) · MxScout `public/constants.js`

### `advisory` — Known security advisory

*worth knowing · P3 · access · LCNC-SEC-07 · no Mendix code · risk id `mx-advisory-<cve>-<component>`*

**What is wrong.** Worth knowing: the Mendix version or a Marketplace module is in the range a published security advisory names.

**Build it this way.** Keep the Mendix version on a supported patch release and every Marketplace module at a version past each advisory that names it; read the security advisories when upgrading or adding a module.

**Fix an existing model.** Upgrade the Mendix version or the module to the version the advisory names as fixed.

**Source.** [Security Advisories](https://docs.mendix.com/releasenotes/security-advisories/) · [Siemens ProductCERT](https://cert-portal.siemens.com/productcert/) · MxScout `public/advisories.js`

### `market-admin` — Administrative role of a Marketplace module on a user role

*lead (not a risk: for the risk skill) · access · LCNC-SEC-02 · no Mendix code · risk id `mx-market-admin-<module role>-<user role>`*

**What is wrong.** A user role that is not the application’s administrator carries the administrative module role of a Marketplace module, so everybody given it may configure the module, run its imports or manage its data. A role only its name calls administrative (Admin, Manager), that holds no right, flow or page in the module, is to verify (P2): the catalogue or what the role may do decides, not its name.

**Build it this way.** Give a Marketplace module’s administrative module role only to the administrator’s user role, or to a user role made for the few people who run that module; an ordinary user role carries only the module roles it needs.

**Fix an existing model.** In App Security, User roles, take the module role off that user role, and give it to the administrator or to a dedicated user role.

**Source.** [User Roles](https://docs.mendix.com/refguide/user-roles/) · [Module Security](https://docs.mendix.com/refguide/module-security/) · MxScout `public/marketplace.js`

### `market-unused` — Marketplace module the app does not use

*cleanup list (not a risk) · access · LCNC-SEC-07 · no Mendix code · risk id `mx-market-unused-<module>`*

**What is wrong.** Worth knowing: a Marketplace module is installed and nothing of the app’s own calls its flows, shows its pages or uses its entities.

**Build it this way.** Install only the Marketplace modules the app uses, and remove a module once nothing uses it any more; a module that stays is kept at a supported version.

**Fix an existing model.** Delete the module in App Explorer after checking that nothing outside the model needs it; deleting a module deletes its data.

**Source.** [Implement Best Practices for App Security](https://docs.mendix.com/howto/security/best-practices-security/) · [Using Marketplace Content](https://docs.mendix.com/appstore/use-content/) · MxScout `public/marketplace.js`

### `market-role-unused` — Marketplace module role that grants nothing

*worth knowing · P3 · access · LCNC-SEC-02 · no Mendix code · risk id `mx-market-role-unused-<module role>`*

**What is wrong.** Worth knowing: user roles carry a module role of a Marketplace module that no access rule, flow, page or published service of the module names.

**Build it this way.** A user role carries only the module roles that give it something it needs.

**Fix an existing model.** In App Security, take the module role off those user roles, unless a newer version of the module needs it.

**Source.** [User Roles](https://docs.mendix.com/refguide/user-roles/) · MxScout `public/marketplace.js`

### `perf-retrieve-in-loop` — Database retrieve inside a loop

*finding · P2 · performance · none · no Mendix code · risk id `mx-perf-retrieve-in-loop-<flow>`*

**What is wrong.** A flow retrieves from the database inside a loop: one query for every item, and in a nanoflow one call from the browser for each.

**Build it this way.** What a loop needs is retrieved once before it, in one query for the whole list, and looked up in memory inside the loop (Find by attribute or by association).

**Fix an existing model.** Move the retrieve in front of the loop with an XPath that takes the whole list, and replace it inside the loop by a list operation on what it returned.

**Source.** [Retrieve](https://docs.mendix.com/refguide/retrieve/) · [Loop](https://docs.mendix.com/refguide/loop/) · MxScout `public/perfrisks.js`

### `perf-commit-in-loop` — Commit inside a loop

*finding · P2 · loops · none · no Mendix code · risk id `mx-perf-commit-in-loop-<flow>`*

**What is wrong.** A flow commits one object at a time inside a loop: a write and its event handlers for every item, and a failure half way through leaves part of the work stored when the error is caught.

**Build it this way.** Inside a loop, change objects without committing and add them to a list; commit the list once, after the loop. A run too long for one transaction is cut into batches on purpose, each batch committed as a list.

**Fix an existing model.** Set Commit to No inside the loop, add each object to a list, and commit that list once after the loop.

**Source.** [Committing Objects](https://docs.mendix.com/refguide/committing-objects/) · [Loop](https://docs.mendix.com/refguide/loop/) · MxScout `public/perfrisks.js`

### `perf-delete-in-loop` — Delete inside a loop

*finding · P2 · loops · none · no Mendix code · risk id `mx-perf-delete-in-loop-<flow>`*

**What is wrong.** A flow deletes one object at a time inside a loop: a delete, its event handlers and the delete behaviour of its associations for every item.

**Build it this way.** Objects to delete are collected in a list (or retrieved in one query) and the list is deleted once, after the loop.

**Fix an existing model.** Add each object to a list inside the loop and delete the list after it, or replace the loop by one retrieve and one delete of the list.

**Source.** [Loop](https://docs.mendix.com/refguide/loop/) · MxScout `public/perfrisks.js`

### `perf-call-in-loop` — Microflow that queries or commits, called per item

*finding · P3 · performance · none · no Mendix code · risk id `mx-perf-call-in-loop-<flow>`*

**What is wrong.** A loop calls a microflow that itself reads from the database or commits, so that happens once for every item. Whether it matters depends on how long the list gets, which the model does not show.

**Build it this way.** A sub-microflow used from a loop takes the whole list, or gets what it needs handed over; it neither queries nor commits per item.

**Fix an existing model.** Give the called microflow the list instead of one item, or retrieve once before the loop and pass the result in.

**Source.** [Loop](https://docs.mendix.com/refguide/loop/) · MxScout `public/perfrisks.js`

### `perf-no-index` — Attribute filtered on with no index

*finding · P2 or P3 · performance · none · no Mendix code · risk id `mx-perf-no-index-<entity>-<attribute>`*

**What is wrong.** XPath constraints compare an attribute and no index of its entity starts with it, so the database reads the whole table. P2 when three places or more filter on it, P3 for one or two; it matters once the table holds thousands of rows.

**Build it this way.** An attribute that lists, retrieves or access rules filter or sort on has an index that starts with it; attributes always filtered together share one index, the most selective first. A small table and one written far more than it is read need none.

**Fix an existing model.** Add the index in the domain model: the entity, Indexes, the attribute first.

**Source.** [Indexes](https://docs.mendix.com/refguide/indexes/) · MxScout `public/perfrisks.js`

### `perf-heavy-page` — Page with many data sources

*finding · P2 or P3 · performance · none · no Mendix code · risk id `mx-perf-heavy-page-<page>`*

**What is wrong.** A page, with its snippets, asks the server for data many times when it opens: 12 widgets with a data source of their own or more is P2, 8 to 11 is P3.

**Build it this way.** A page opens with fewer than eight data sources: what is not needed at once is in a tab that loads when opened or on a page of its own, and widgets that show the same data share one source.

**Fix an existing model.** Move secondary parts into tabs or pages of their own, and feed several widgets from one data view.

**Source.** [Data Sources](https://docs.mendix.com/refguide/data-sources/) · MxScout `public/perfrisks.js`

### `perf-row-query` — Query started by every row of a list

*finding · P2 or P3 · performance · none · no Mendix code · risk id `mx-perf-row-query-<page>`*

**What is wrong.** A widget inside a list’s row has a data source of its own, so every row shown runs it once: P2 for a database, microflow or nanoflow source, P3 over an association.

**Build it this way.** A list shows what its own data source returns: attributes over an association in a column, or a view entity that joins the two. A row never calls a microflow for its data.

**Fix an existing model.** Replace the inner data view by columns over the association, or point the list at a view entity that joins both.

**Source.** [Data Sources](https://docs.mendix.com/refguide/data-sources/) · [View Entities](https://docs.mendix.com/refguide/view-entities/) · MxScout `public/perfrisks.js`

### `perf-xpath` — XPath an index cannot serve

*finding · P3 · performance · none · no Mendix code · risk id `mx-perf-xpath-<place>-<entity>`*

**What is wrong.** A constraint the database cannot answer from an index: contains() on a text, not(), or a long path over associations. On a small table nobody notices; on a large one this query is the slow part.

**Build it this way.** A constraint compares a stored, indexed attribute with a value: starts-with() instead of contains() where the search allows it, a positive condition instead of not(), and at most a short path over associations.

**Fix an existing model.** Rewrite the constraint to a comparison on an indexed attribute, or copy the attribute it reaches onto the entity.

**Source.** [XPath Constraints](https://docs.mendix.com/refguide/xpath-constraints/) · [Indexes](https://docs.mendix.com/refguide/indexes/) · MxScout `public/perfrisks.js`

### `perf-calculated` — Calculated attribute

*finding · P2 or P3 · performance · none · no Mendix code · risk id `mx-perf-calculated-<entity>-<attribute>`*

**What is wrong.** An attribute calculated by a microflow runs it for every object retrieved, in every list, whether the value is shown or not: P2 when a list shows it or the microflow reads the database, P3 otherwise.

**Build it this way.** A value many places show is stored and kept up to date by the flow that changes what it depends on, or worked out in a view entity; a calculated attribute is for one that must be exact at every read and is cheap to work out.

**Fix an existing model.** Store the attribute and set it where its inputs change, or take it from a view entity on the page that needs it.

**Source.** [Attributes](https://docs.mendix.com/refguide/attributes/) · [View Entities](https://docs.mendix.com/refguide/view-entities/) · MxScout `public/perfrisks.js`

### `perf-view-entity` — A view entity could answer it in one query

*finding · P3 · performance · none · no Mendix code · risk id `mx-perf-view-entity-<place>-<entity>`*

**What is wrong.** A proposal, not a defect: a count, a sum or a joined value worked out per item or per row that one OQL query would give at once. The finding carries that query.

**Build it this way.** Totals per parent and lists that join two entities come from a view entity, not from a retrieve per item.

**Fix an existing model.** Create the view entity from the OQL the finding gives, check it in the editor, and read it once before the loop or show it on the page directly.

**Source.** [View Entities](https://docs.mendix.com/refguide/view-entities/) · [OQL](https://docs.mendix.com/refguide/oql/) · MxScout `public/perfrisks.js`

### `perf-held-objects` — Temporary objects the browser keeps

*finding · P2 · performance · none · no Mendix code · risk id `mx-perf-held-objects-<entity>`*

**What is wrong.** Pages create non-persistable objects associated to the session or the user, and no flow clears them: the browser keeps everything connected to those two, so the page grows slower until it is reloaded.

**Build it this way.** A non-persistable object is associated to the session or the user only when it has to outlive the page; the flow that is done with it deletes it or calls the clean-up action.

**Fix an existing model.** Call JS_ClearUnusedObjects (nanoflow) or JA_DeleteNonPersistable (microflow) at the end of the flow that is done with the objects, or drop the association to the session or the user.

**Source.** [Persistability](https://docs.mendix.com/refguide/persistability/) · MxScout `public/perfrisks.js`

### `perf-retrieve-all` — Whole list retrieved for one object or a length

*finding · P3 · performance · none · no Mendix code · risk id `mx-perf-retrieve-all-<flow>-<list>`*

**What is wrong.** A database retrieve of all rows whose list is used only through head() or length() in an expression loads every row to keep one object or a number.

**Build it this way.** Retrieve with the range First for one object, Custom with limit 2 to check that there is exactly one, and an Aggregate list (Count) right after the retrieve for a count: the runtime then counts in the database.

**Fix an existing model.** Change the retrieve's range to First (or Custom with a limit) and drop head(); replace length() of the list by an Aggregate list Count activity placed right after the retrieve.

**Source.** MxScout `public/perfrisks.js`

### `shape-flow-size` — Microflow too large to read

*finding · P3 · logic · none · no Mendix code · risk id `mx-shape-flow-size-<flow>`*

**What is wrong.** A microflow with more than 25 activities is hard to read on one screen and to test in parts (validation flows, VAL_, are left out).

**Build it this way.** A microflow keeps to 25 activities or fewer; a larger one is split into sub-microflows. One with more than 10 activities or more than 2 decisions starts with an annotation saying its purpose, parameters and result.

**Fix an existing model.** Move a coherent part of the flow into a sub-microflow (SUB_…) and call it; repeat until the main flow reads as a list of steps.

**Source.** MxScout `public/perfrisks.js`

### `shape-error-handler` — Service or Java call with no error handler

*finding · P2 or P3 · silent · none · no Mendix code · risk id `mx-shape-error-handler-<flow>`*

**What is wrong.** A REST, web service or external action call (P2), or a Java action call (P3), whose error handling is left on the default: when it fails the whole flow ends with an error and nobody is told in a useful way. The security check says the same of a REST call under its old id, logic-note.

**Build it this way.** Every call to a REST, OData or web service has a custom error handler that logs the error and ends the flow in a known way, telling the user when one waits; no call is left to fail silently. The same for a Java action that can fail.

**Fix an existing model.** Right-click the call, set Error handling to a custom one (with or without rollback), and draw the error flow to a log activity and an end event or a message to the user.

**Source.** MxScout `public/perfrisks.js`

### `naming-prefix` — Name that breaks the prefix convention

*finding · P3 · naming · none · no Mendix code · risk id `mx-naming-prefix-<module>-<kind>`*

**What is wrong.** A microflow with a prefix neither Mendix's list nor ours has (SEED_ for a start-up seed, which is a data migration, DM_), or an enumeration, snippet, mapping or JSON structure without ENUM_, SNIP_, IMM_, EXM_ or JSON_. A prefix the project's own conventions give is accepted.

**Build it this way.** A document's prefix comes from how it is used (conv-microflow-prefix, conv-other-prefix) or from the project's own naming standard, which wins over Mendix's: an invented prefix is a finding, and so is a document that lacks the prefix its kind has.

**Fix an existing model.** Rename the document in Studio Pro (rename updates every reference), to the prefix of what it does or without a prefix when none fits.

**Source.** [Naming Convention Best Practices](https://docs.mendix.com/refguide/naming-convention-best-practices/) · MxScout `public/perfrisks.js`

### `admin-wide-access` — What the administrator roles reach

*finding · P2 · access · LCNC-SEC-02 · no Mendix code · risk id `mx-admin-wide-access-project`*

**What is wrong.** The application’s administrator roles — the one App Security names, one that may assign every user role, and one that gives users its own role and opens the pages that show accounts — read, change and delete entities with no XPath, often almost all of them, and hand out roles. Every other check leaves them out because that reach is their job; this one says it once, per project, with how many of the application’s own entities each role reads in full. Not the built-in administrator account or its password: every environment sets its own.

**Build it this way.** An administrator role is held by the few people who administer the application, carries only the module roles it needs, and day-to-day work runs on narrower roles.

**Fix an existing model.** Keep these roles to the few people who administer the application and review who holds them on every release; take module roles off an administrator role that it does not need, and give day-to-day work a narrower role.

**Source.** [User Roles](https://docs.mendix.com/refguide/user-roles/) · [Implementing Best Practices for App Security](https://docs.mendix.com/howto/security/best-practices-security/) · MxScout `public/secrisks.js`

### `access-self-grant` — A role may write the association its own access is scoped by

*finding or lead (not a risk: for the risk skill) · P2 · access · LCNC-SEC-02 · no Mendix code · risk id `mx-access-self-grant-<entity>-<association>`*

**What is wrong.** An access rule held by a role that does not administer the application gives write on an association, with no XPath keeping it to the role’s own rows, while another rule of the same role keeps its rows to the signed-in user BY that association. The role can set the association to itself on any object and so make itself the owner of anybody’s rows. A lead when the association ends at another entity than an account; when the rule keeps the rows to the user by a link it also lets the role change, so a row can be handed to another unit; and when everybody on a list of people may change that list, or delete the row, while the owner has a rule of their own.

**Build it this way.** An association that decides whose rows are whose is set only by a microflow that checks who may set it, or only on the role’s own row; no rule gives write on it to the role it scopes.

**Fix an existing model.** Take write on the association off the rule, or keep that rule to the own rows ([%CurrentUser%] in its XPath); set the association in a microflow that checks the caller may.

**Source.** [Access Rules](https://docs.mendix.com/refguide/access-rules/) · [Implementing Best Practices for App Security](https://docs.mendix.com/howto/security/best-practices-security/) · MxScout `public/accessuse.js`

### `guard-scope-set` — A client-callable flow sets a scope association without looking at the caller

*lead (not a risk: for the risk skill) · access · LCNC-SEC-02 · no Mendix code · risk id `mx-guard-scope-set-<microflow>`*

**What is wrong.** A microflow a non-administrator may call, with Apply entity access off, changes or creates an object and sets an association that access rules keep rows to the user by — and nothing in it names the current user or session. A lead: whether every caller may put that object into that scope is the risk skill’s to prove. With strict mode on it is a lead only when a page, nanoflow or published URL calls it from the client; with strict mode off the browser may call it by name, so it is a lead without one too. Either way every object it is handed must be readable to the calling role without an XPath that keeps it to the role’s own or linked rows (an account, or an entity it reads with no XPath, does not stop it; a role with no read rule on that entity does).

**Build it this way.** A microflow that sets a scope association compares what it is handed with $currentUser (or checks the caller administers it) before it sets it, or applies entity access.

**Fix an existing model.** Add a decision before the change that checks the caller may put the object into that scope, or set Apply entity access to Yes and give the association write only where it belongs.

**Source.** [Microflows](https://docs.mendix.com/refguide/microflow/) · [Access Rules](https://docs.mendix.com/refguide/access-rules/) · MxScout `public/guards.js`

### `scope-delete-state` — A delete right that does not name the state

*lead (not a risk: for the risk skill) · access · LCNC-SEC-02 · no Mendix code · risk id `mx-scope-delete-state-<entity>`*

**What is wrong.** A stored entity has a workflow state (an enumeration named Status, State, Phase or Stage), and a rule a non-administrator holds allows delete with an XPath that does not name that state: the object may be deleted in any state, whatever the pages offer. A lead.

**Build it this way.** A delete right on an entity with a workflow state names the states it may be deleted in, in the rule’s XPath, or delete goes through a microflow that checks the state.

**Fix an existing model.** Add the deletable states to the XPath of the rule that allows delete, or take delete off and delete in a microflow that checks the state.

**Source.** [Access Rules](https://docs.mendix.com/refguide/access-rules/) · MxScout `public/editscope.js`

### `guard-account-param` — An account from the client is changed, or gets objects made for it

*lead (not a risk: for the risk skill) · access · LCNC-SEC-01 · no Mendix code · risk id `mx-guard-account-param-<microflow>`*

**What is wrong.** A microflow a non-administrator may call, with Apply entity access off, takes an account (an entity built on System.User) as a parameter and changes it, deletes it, or creates a stored object linked to it — with no decision comparing it with the current user. Marked "credential" when what it creates holds a secret. A lead. With strict mode on it is a lead only when a page, nanoflow or published URL calls it from the client; with strict mode off the browser may call it by name, so it is a lead without one too. Either way every object it is handed must be readable to the calling role without an XPath that keeps it to the role’s own or linked rows (an account, or an entity it reads with no XPath, does not stop it; a role with no read rule on that entity does).

**Build it this way.** A microflow handed an account compares it with $currentUser before it changes it or makes anything for it, unless only a role that administers accounts may call it.

**Fix an existing model.** Add a decision that compares the account with $currentUser (or checks the caller administers it), or take the role off Allowed roles.

**Source.** [Microflows](https://docs.mendix.com/refguide/microflow/) · [User Roles](https://docs.mendix.com/refguide/user-roles/) · MxScout `public/guards.js`

### `role-manages-no-pages` — A role that manages users and has no pages

*finding · P2 · access · LCNC-SEC-01 · no Mendix code · risk id `mx-role-manages-no-pages-<user-role>`*

**What is wrong.** A user role that may manage users (all roles, or a list) opens no page of the application, or holds a module role a published service allows: an account for a system or a report that can create users, set their passwords and hand out roles.

**Build it this way.** User management belongs to a role a person signs in with to administer accounts; an integration or reporting role manages no users.

**Fix an existing model.** Take User management off the role in App Security (User roles › the role › User management) and give it to a role a person signs in with.

**Source.** [User Roles](https://docs.mendix.com/refguide/user-roles/) · [Implementing Best Practices for App Security](https://docs.mendix.com/howto/security/best-practices-security/) · MxScout `public/accounts.js`

### `services-many-modules` — One user role opens the published services of several modules

*finding · P3 · access · LCNC-SEC-04 · no Mendix code · risk id `mx-services-many-modules-<user-role>`*

**What is wrong.** One user role holds module roles allowed on the published services of three modules or more: whoever holds one credential of it calls all of them.

**Build it this way.** Each integration has a user role of its own, holding only the module role of its own service.

**Fix an existing model.** Give each integration a user role of its own and take the other services’ module roles off this one.

**Source.** [Published REST Services](https://docs.mendix.com/refguide/published-rest-services/) · [User Roles](https://docs.mendix.com/refguide/user-roles/) · MxScout `public/secrisks.js`

### `guard-auth-loose` — An authentication microflow that matches a secret loosely, or never reads whether the account is active

*lead (not a risk: for the risk skill) · access · LCNC-SEC-01 · no Mendix code · risk id `mx-guard-auth-loose-<microflow>`*

**What is wrong.** The authentication microflow of a published service tests a credential with find, contains or starts-with: a request that carries the secret anywhere inside a longer value passes. Or one of the application’s own hands back an account and reads nowhere, in itself or in the microflows it calls, whether that account is active or blocked; the model does not show whether the server refuses such an account itself. When it compares the key with a text attribute no flow encrypts or hashes, a fact says so. A lead.

**Build it this way.** An authentication microflow compares a credential exactly, on the whole header or field that carries it, refuses an empty one, and hands back only an account that is active and not blocked. The key of a service is stored as a hash, never as it was typed.

**Fix an existing model.** Compare the credential with = on the whole value, and refuse an empty one; ask for an active account that is not blocked in the XPath that fetches it; keep a hash of the key and compare with the hash.

**Source.** [Published REST Services](https://docs.mendix.com/refguide/published-rest-services/) · MxScout `public/guards.js`

### `guard-sub-callable` — A sub-microflow the client can call, that stores or sends

*lead (not a risk: for the risk skill) · access · LCNC-SEC-02 · no Mendix code · risk id `mx-guard-sub-callable-<microflow>`*

**What is wrong.** A microflow other microflows call, which a page, nanoflow or published URL also calls from the client, commits, deletes or calls out, takes parameters and names no current user: from the browser’s console it runs with whatever arguments the caller gives. With strict mode on it is a lead only when other microflows call it and a page, nanoflow or published URL calls it as well (without that its allowed roles are flow-roles-unused); with strict mode off the browser may call any microflow its roles allow by name, so it is a lead also when only microflows call it or nothing does; one nothing calls, such as an old copy, also without parameters. The commit may sit one level down: a flow other microflows call hands a stored object it was given to a microflow that commits it, with a member set on the way, for a role that may neither delete nor write all of what it reads of that entity.

**Build it this way.** A microflow the client can call compares what it is handed with $currentUser before it stores or sends; a microflow only other microflows call has no allowed roles, or the app runs with strict mode on.

**Fix an existing model.** Compare what it is handed with $currentUser before it stores or sends, or let the client call a microflow that checks the caller and take every role off Allowed roles of this one.

**Source.** [Microflows](https://docs.mendix.com/refguide/microflow/) · [Implementing Best Practices for App Security](https://docs.mendix.com/howto/security/best-practices-security/) · MxScout `public/guards.js`

### `guard-sub-role-excluded` — A sub-microflow run for a role its allowed roles leave out

*lead (not a risk: for the risk skill) · access · LCNC-SEC-02 · no Mendix code · risk id `mx-guard-sub-role-excluded-<microflow>-<sub-microflow>`*

**What is wrong.** A microflow the client calls, with Apply entity access off, calls a sub-microflow that commits, deletes or calls out, and the sub-microflow’s allowed roles keep at least one role of the caller that does not administer the application and leave another such role out. Mendix checks a microflow’s allowed roles only when the client calls it, never when a microflow does, so the role left out runs the sub-microflow through the caller. A lead: a decision in the caller that reads the user’s role is not something the check reads.

**Build it this way.** A microflow that calls a sub-microflow some of its own roles must not run decides on the user’s role before the call, or each role has an action of its own; allowed roles on a sub-microflow are not relied on to keep a role out of a call another microflow makes.

**Fix an existing model.** Put a decision on the user’s role in front of the call so that only the roles the sub-microflow allows reach it, or give each role its own action; if the role is meant to run it, add its module role to the sub-microflow’s allowed roles.

**Source.** [Microflows](https://docs.mendix.com/refguide/microflow/) · [Implementing Best Practices for App Security](https://docs.mendix.com/howto/security/best-practices-security/) · MxScout `public/guards.js`

### `access-text-open` — A text or file store read in full

*lead (not a risk: for the risk skill) · access · LCNC-SEC-03 · no Mendix code · risk id `mx-access-text-open-<entity>`*

**What is wrong.** A stored entity that is a file document, or has a String of unlimited length or 1000+ characters named like content, body, description, text, message, comment, note or subject, its own or inherited, is read by a non-administrator through a rule with no XPath, or through one that names the user and lets other rows through by a branch of its “or”: whatever anyone writes into those rows is readable by all of them. A lead, ranked first among the entities read in full.

**Build it this way.** A text or file store is read by the rule of what it belongs to: an XPath that follows its owner, the way the owner’s rule does.

**Fix an existing model.** Give the read rule an XPath that follows what the entity belongs to.

**Source.** [Access Rules](https://docs.mendix.com/refguide/access-rules/) · MxScout `public/accessuse.js`

### `flow-roles-unused` — Allowed roles on microflows nothing in the client calls

*finding · P3 · access · LCNC-SEC-02 · no Mendix code · risk id `mx-flow-roles-unused-<module>`*

**What is wrong.** A microflow outside the Marketplace modules has allowed roles a non-administrator holds, and no page, snippet, nanoflow, menu, navigation, published REST or OData operation, service authentication or URL of its own calls it: only other microflows, a scheduled event or After startup do, or nothing does. Only with strict mode on: the browser cannot start it, but it is leftover logic with roles that becomes a hole as soon as a page or nanoflow calls it. One counted P3 finding per module with the microflows as places; a microflow guard-sub-callable or guard-role-wider already names is left out. With strict mode off there is no such finding: the browser calls these flows by name, and the ones that store or send are guard-sub-callable leads.

**Build it this way.** Allowed roles only on the microflows the client triggers — a page, a nanoflow, a menu or a published operation; a sub-microflow, a scheduled event’s microflow and an After startup microflow have none.

**Fix an existing model.** Remove these microflows if nothing needs them, or take every role off their Allowed roles, after checking that no deep link or Java code calls one by name.

**Source.** [Microflows](https://docs.mendix.com/refguide/microflow/) · [Module Security](https://docs.mendix.com/refguide/module-security/) · [Scheduled Events](https://docs.mendix.com/refguide/scheduled-events/) · [Security Findings FAQ](https://docs.mendix.com/support/security-findings-faq/) · [Published REST Operation](https://docs.mendix.com/refguide/published-rest-operation/) · MxScout `public/guards.js` — MxScout’s own rule, derived from the mechanism: the documentation explains that allowed roles decide who may call a microflow from the client and that the server runs a sub-microflow, a scheduled event and After startup whatever its roles, but it does not word this as a recommendation.

### `service-role-pages` — A role that calls a service by password and opens pages

*finding · P2 · access · LCNC-SEC-04 · no Mendix code · risk id `mx-service-role-pages-<user-role>`*

**What is wrong.** A user role that does not administer the application holds a module role allowed on a published REST or OData service whose authentication is Basic and not Active session, and the same role opens at least one page: the user name and password an integration signs in with are also a way in to the application, and the people who hold the role may call the service. A published web service (SOAP) is not judged: roles do not gate it.

**Build it this way.** An account an integration uses holds a user role that opens no page, and a role people use does not call services by password.

**Fix an existing model.** Give the integration a user role of its own that holds only the module roles of its services and opens no page, give it to the integration’s account, and take those module roles off the role people use.

**Source.** [Published REST Services](https://docs.mendix.com/refguide/published-rest-service/) · [Published Web Services](https://docs.mendix.com/refguide/published-web-services/) · [Implementing Best Practices for App Security](https://docs.mendix.com/howto/security/best-practices-security/) · MxScout `public/guards.js`

### `wf-task-broad` — A workflow user task targeted to every user or the guest role

*finding or lead (not a risk: for the risk skill) · P1 or P2 · access · LCNC-SEC-02 · no Mendix code · risk id `mx-wf-task-broad-<workflow>-<user task>`*

**What is wrong.** A user task has no targeting, an empty XPath, or an XPath that names every role or the guest role, so the task inbox offers it to everyone. Weighed against who opens the task page: when the guest role opens it the risk is P1, when every role that does not administer the application opens it P2; when the page narrows who acts it is a lead.

**Build it this way.** Every user task targets the user roles (or the group) that make its decision — [System.UserRoles = '[%UserRole_<Role>%]'] — and its task page is visible for those roles and the workflow administrator only.

**Fix an existing model.** Set the user task's Targeting to an XPath that names the deciding user roles, and take every other module role off the task page's Visible for.

**Source.** [Workflows](https://docs.mendix.com/refguide/workflows/) · [User Task](https://docs.mendix.com/refguide/user-task/) · [Workflow Security](https://docs.mendix.com/refguide/workflow-properties/#security) · MxScout `public/secrisks.js` — MXS-315; the workflow security rules learnt building a test application (CRAFT-151).

### `wf-task-page-open` — A task page that opens for roles the user task does not target

*finding or worth knowing · P2 or P1 or P3 · access · LCNC-SEC-02 · no Mendix code · risk id `mx-wf-task-page-open-<workflow>-<user task>`*

**What is wrong.** The task page of a user task targeted by role is visible for module roles held by user roles the task does not target, that neither administer the application nor workflows. At Production security Mendix's own access rule on System.WorkflowUserTask shows each user only the tasks targeted or assigned to them, so it is worth knowing (P3); below Production the page may be opened on any task (P2, P1 for the guest role).

**Build it this way.** A task page is visible for the module roles of the user roles its task targets and for the workflow administrator's role, nothing else.

**Fix an existing model.** On the task page, Properties › Visible for, keep only the targeted roles' module roles and the workflow administrator's role.

**Source.** [Workflows](https://docs.mendix.com/refguide/workflows/) · [User Task](https://docs.mendix.com/refguide/user-task/) · [Workflow Security](https://docs.mendix.com/refguide/workflow-properties/#security) · MxScout `public/secrisks.js` — MXS-315; the workflow security rules learnt building a test application (CRAFT-151).

### `wf-admin-broad` — A workflow administrator role held by a role that decides tasks, by everyone or by guests

*finding or lead (not a risk: for the risk skill) · P1 or P2 · access · LCNC-SEC-02 · no Mendix code · risk id `mx-wf-admin-broad-<module role>`*

**What is wrong.** A module role that administers workflows — named so, opening a workflow's admin page, or allowed on a flow that aborts, retries, jumps or locks instances — is held by a user role that does not administer the application and that is targeted by a user task (it can jump past the next approval), by every such role, or by the guest role (P1). Known only by its name, it is a lead.

**Build it this way.** Workflow administration (abort, retry, jump, lock) belongs to a user role of its own for the few operators who fix failed instances, never to the roles that decide the tasks.

**Fix an existing model.** Take the workflow administrator module role off the user roles that decide tasks (and off the guest role), and give it to a user role for the operators.

**Source.** [Workflows](https://docs.mendix.com/refguide/workflows/) · [User Task](https://docs.mendix.com/refguide/user-task/) · [Workflow Security](https://docs.mendix.com/refguide/workflow-properties/#security) · MxScout `public/secrisks.js` — MXS-315; the workflow security rules learnt building a test application (CRAFT-151).

### `wf-task-page-closed` — A targeted role that cannot open its task page or read the workflow context

*code quality list (not a risk) · logic · LCNC-SEC-05 · no Mendix code · risk id `mx-wf-task-page-closed-<workflow>-<user task>`*

**What is wrong.** A user task targets a user role that holds none of the module roles its task page is visible for, or has no task page, or — at Production security — the role has no access rule on the workflow's context entity: the task waits in the inbox and nobody can complete it.

**Build it this way.** The task page is visible for the targeted users' module roles and the workflow administrator's, and the targeted role may read the context entity.

**Fix an existing model.** Add the targeted roles' module roles to the task page's Visible for and give them read access on the context entity, limited by XPath where it should be.

**Source.** [Workflows](https://docs.mendix.com/refguide/workflows/) · [User Task](https://docs.mendix.com/refguide/user-task/) · MxScout `public/secrisks.js` — MXS-315; the workflow security rules learnt building a test application (CRAFT-151).

### `wf-targeting-empty` — A user task whose targeting names a role the app does not have

*code quality list (not a risk) · logic · LCNC-SEC-05 · no Mendix code · risk id `mx-wf-targeting-empty-<workflow>-<user task>`*

**What is wrong.** The targeting XPath of a user task names a user role ([%UserRole_X%]) App Security does not define, so it finds nobody — and a user task with nobody targeted fails the workflow instance.

**Build it this way.** Targeting never comes out empty: it names user roles the app has, or a group, and is checked again when a role is renamed.

**Fix an existing model.** Change the targeting to a user role App Security has, or target a group.

**Source.** [Workflows](https://docs.mendix.com/refguide/workflows/) · [User Task](https://docs.mendix.com/refguide/user-task/) · MxScout `public/secrisks.js` — MXS-315; the workflow security rules learnt building a test application (CRAFT-151).

### `wf-current-user` — A workflow that reads the current user

*code quality list (not a risk) · logic · LCNC-SEC-05 · no Mendix code · risk id `mx-wf-current-user-<workflow>`*

**What is wrong.** [%CurrentUser%] or $currentUser appears in a workflow's targeting, a decision, a task's name or description, a microflow call's parameters, or a microflow the workflow calls: the workflow engine runs as System, with no signed-in user, so the value is empty.

**Build it this way.** A workflow keeps the people it needs on its context (an association set when it starts) and never reads the current user.

**Fix an existing model.** Store the person on the workflow context when the workflow starts, and read it from there instead of the current user.

**Source.** [Workflows](https://docs.mendix.com/refguide/workflows/) · [User Task](https://docs.mendix.com/refguide/user-task/) · MxScout `public/secrisks.js` — MXS-315; the workflow security rules learnt building a test application (CRAFT-151).

### `wf-no-admin` — Workflows with no administrator role

*code quality list (not a risk) · logic · LCNC-SEC-05 · no Mendix code · risk id `mx-wf-no-admin-app`*

**What is wrong.** The application has workflows and no module role that administers them — none named so, none opening a workflow admin page, none allowed on a flow that aborts, retries or jumps instances: when an instance fails, only a developer can fix it.

**Build it this way.** A WorkflowAdmin module role, with the admin pages (or Workflow Commons'), is given to a user role for the operators.

**Fix an existing model.** Add a workflow administrator module role with the admin pages, and give it to a user role for the operators.

**Source.** [Workflows](https://docs.mendix.com/refguide/workflows/) · [User Task](https://docs.mendix.com/refguide/user-task/) · MxScout `public/secrisks.js` — MXS-315; the workflow security rules learnt building a test application (CRAFT-151).

## Checked by Mx Core

Leads worked out by `engines/risks/coreleads.js`, in `security.leads` of `mxcore risks`. MxScout’s own checks do not give them; the risk skill confirms or drops each one like any other lead.

| Id | Check | Level | OWASP | Mendix |
|---|---|---|---|---|
| `object-swap` | Object swapped by the client | P1, P2, P3 | LCNC-SEC-02 | — |
| `flow-client-flag` | Decision on a permission the caller can set | — | LCNC-SEC-02 | — |
| `flow-or-caller` | Permission condition true without the caller | — | LCNC-SEC-02 | — |
| `delete-cascade` | Delete that takes records the role may not delete | — | LCNC-SEC-02 | — |
| `copy-wider` | Protected text copied to where every row is read | — | LCNC-SEC-03 | — |
| `access-flag-missing` | Flag that keeps rows from one role and not from another | — | LCNC-SEC-03 | — |
| `mail-client-address` | Mail address taken from the client | — | LCNC-SEC-01 | — |
| `role-name-unknown` | User role that does not exist, named in the logic | — | LCNC-SEC-05 | — |
| `flow-empty-used` | Object used where the flow found it empty | — | LCNC-SEC-05 | — |
| `flow-loop-endless` | Loop that may never end | — | LCNC-SEC-05 | — |
| `flow-retry-unbounded` | Retry after an error with no end | — | LCNC-SEC-05 | — |
| `flow-state-after-save` | State before a save asked about after it | — | LCNC-SEC-05 | — |
| `flow-error-answer-kept` | Error code kept in the answer after the data is stored | — | LCNC-SEC-05 | — |
| `flow-cut-wrong` | One text measured, another one or the wrong end cut | — | LCNC-SEC-05 | — |
| `flow-text-too-long` | Text longer than the field it goes into | — | LCNC-SEC-05 | — |
| `flow-response-dropped` | Error answer of a service that is never sent | — | LCNC-SEC-05 | — |
| `upload-no-limit` | Upload that takes any file | — | LCNC-SEC-06 | — |

### `object-swap` — Object swapped by the client

*lead (not a risk: for the risk skill) · P1 or P2 or P3 · access · LCNC-SEC-02 · no Mendix code · risk id `mx-object-swap-<microflow>`*

**What is wrong.** A microflow takes objects from the client and works on whichever the caller hands over. P3 when the role may see or change the swapped object anyway; P1 or P2 when the swap does something the role’s own rules do not allow, or widens its access. The engine gives a lead for the case it can read: two objects linked by an association, one of them stored or deleted, and nothing in the flow that uses the association. A swap past the role’s rules is guard-escalation’s, one of an account guard-account-param’s.

**Build it this way.** A microflow that stores or deletes what the client hands over checks, before it does, that the caller may do it to that very object, and that two objects belong together: it retrieves one over the association from the other, or compares them.

**Fix an existing model.** Take one object from the client and retrieve the other over the association; where both must come from the client, compare them in a decision before anything is stored.

**Source.** [Microflows](https://docs.mendix.com/refguide/microflow/) · [App Security](https://docs.mendix.com/refguide/app-security/) · Mx Core `engines/risks/coreleads.js`

### `flow-client-flag` — Decision on a permission the caller can set

*lead (not a risk: for the risk skill) · access · LCNC-SEC-02 · no Mendix code · risk id `mx-flow-client-flag-<microflow>`*

**What is wrong.** A microflow without entity access stores, deletes or sends behind a decision that reads a permission-like member (CanApprove, IsAdmin) of an object the client hands over, and a role that may call it may also write that member: the caller sets the answer itself.

**Build it this way.** What a person may do is worked out in the microflow, from the signed-in user and stored records, at the moment it is needed; a flag on an object that came from the client only decides what the page shows.

**Fix an existing model.** Replace the member in the decision by a check of the signed-in user (a role, the owner, the team), or retrieve the object again from the database and take the write right on the member away.

**Source.** [Module Security](https://docs.mendix.com/refguide/module-security/) · Mx Core `engines/risks/coreleads.js`

### `flow-or-caller` — Permission condition true without the caller

*lead (not a risk: for the risk skill) · access · LCNC-SEC-02 · no Mendix code · risk id `mx-flow-or-caller-<microflow>`*

**What is wrong.** A condition names the signed-in user in one part and is also true through an “or” part that reads a member the caller may write: whoever sets that member passes without being the right person.

**Build it this way.** Every part of a permission condition joined with “or” depends on the caller, or on a state the caller cannot set.

**Fix an existing model.** Take the part that does not depend on the caller out of the “or”, or join it with “and”; read a state again from the database before the decision.

**Source.** [Decision](https://docs.mendix.com/refguide/decision/) · Mx Core `engines/risks/coreleads.js`

### `delete-cascade` — Delete that takes records the role may not delete

*lead (not a risk: for the risk skill) · access · LCNC-SEC-02 · no Mendix code · risk id `mx-delete-cascade-<entity>`*

**What is wrong.** A role may delete a record and has no right to delete the records that refer to it, but the association deletes them with it: history, time records or files disappear by a right nobody gave.

**Build it this way.** An association deletes the child with the parent only where the child has no value of its own; where it does, the delete is refused while children exist, or the parent is closed instead of deleted.

**Fix an existing model.** Set the delete behaviour to “Delete … object only if it has no associated … object” or keep the children, or take the delete right on the parent away from the role.

**Source.** [Association Properties](https://docs.mendix.com/refguide/association-properties/) · Mx Core `engines/risks/coreleads.js`

### `copy-wider` — Protected text copied to where every row is read

*lead (not a risk: for the risk skill) · access · LCNC-SEC-03 · no Mendix code · risk id `mx-copy-wider-<source>-<target>`*

**What is wrong.** A microflow copies free text from an entity a role reads only under an XPath into one the same role reads without a restriction (a log, a mail, a notification): the restriction no longer protects the text.

**Build it this way.** A copy is as protected as its source: the target entity has the same row restriction, or it holds a reference to the record and not its text.

**Fix an existing model.** Give the target entity the source’s XPath, or store the association instead of the text.

**Source.** [Module Security](https://docs.mendix.com/refguide/module-security/) · Mx Core `engines/risks/coreleads.js`

### `access-flag-missing` — Flag that keeps rows from one role and not from another

*lead (not a risk: for the risk skill) · access · LCNC-SEC-03 · no Mendix code · risk id `mx-access-flag-missing-<entity>`*

**What is wrong.** A yes/no member (Released, Withheld) hides rows in one place and not in the next: the read rule of one role asks for it and the rule of a narrower role does not, an archive with the same member has no rule that asks for it, or only a microflow checks it.

**Build it this way.** A member that hides rows stands in the XPath of every role that must not see them, on the entity and on its archive or copy; a filter on a page and a decision in a microflow only choose what is shown.

**Fix an existing model.** Add the condition to the read rules that lack it, or say in the documentation of the rule that the role may see its rows in every state.

**Source.** [Access Rules](https://docs.mendix.com/refguide/access-rules/) · [XPath Constraints](https://docs.mendix.com/refguide/xpath-constraints/) · Mx Core `engines/risks/coreleads.js`

### `mail-client-address` — Mail address taken from the client

*lead (not a risk: for the risk skill) · access · LCNC-SEC-01 · no Mendix code · risk id `mx-mail-client-address-<microflow>`*

**What is wrong.** A microflow a role may call sets the sender or a recipient of a mail from a text parameter or an in-memory object: the caller sends the application’s mail to, or in the name of, anybody.

**Build it this way.** The sender comes from the server’s settings and the recipients from stored records the caller may write to; an address a person types is checked against them or against the allowed domain.

**Fix an existing model.** Hand the microflow the record (the customer, the user) and read the address from it, or check the typed address before the mail is made.

**Source.** [Email Connector](https://docs.mendix.com/appstore/modules/email-connector/) · Mx Core `engines/risks/coreleads.js`

### `role-name-unknown` — User role that does not exist, named in the logic

*lead (not a risk: for the risk skill) · logic · LCNC-SEC-05 · no Mendix code · risk id `mx-role-name-unknown-<role>`*

**What is wrong.** An expression or an XPath compares with a user role App Security does not have (renamed or removed): the comparison is never true, so a check never lets anybody through or a branch never runs.

**Build it this way.** A user role is named in one place (a constant, a sub-microflow that answers the question) and the name is changed there when the role is renamed.

**Fix an existing model.** Use the name of the role that exists, or take the branch out.

**Source.** [User Roles](https://docs.mendix.com/refguide/user-roles/) · Mx Core `engines/risks/coreleads.js`

### `flow-empty-used` — Object used where the flow found it empty

*lead (not a risk: for the risk skill) · logic · LCNC-SEC-05 · no Mendix code · risk id `mx-flow-empty-used-<flow>`*

**What is wrong.** A decision finds an object empty, and on that branch the flow opens a page with it, hands it to another flow, changes it, stores it or returns it, often just after it created or retrieved the object it should have used: the page opens empty, the called flow or the caller gets nothing.

**Build it this way.** On the branch where an object is empty a flow uses only what it created or retrieved there, and both branches hand on the same thing: the object that was found, or the one made in its place.

**Fix an existing model.** Use the object that was created or retrieved on that branch, or end the branch before the step.

**Source.** [Decision](https://docs.mendix.com/refguide/decision/) · Mx Core `engines/risks/coreleads.js`

### `flow-loop-endless` — Loop that may never end

*lead (not a risk: for the risk skill) · logic · LCNC-SEC-05 · no Mendix code · risk id `mx-flow-loop-endless-<flow>`*

**What is wrong.** A loop, a While or one drawn with arrows, has a way out that may never come: nothing in it changes what the way out reads, the way out hangs on switches of a record that may all be off, it counts by a stored number nobody checks for zero, or it asks a service the same question with no count and no wait. The flow then never ends and holds whoever waits for it: the user, a queue, a scheduled event.

**Build it this way.** Every loop has an end of its own: a step in it moves what the way out reads, and a count with a limit ends it when that does not happen. A stored value a loop depends on is checked before the loop starts, by a validation rule or a decision.

**Fix an existing model.** Count the rounds and leave the loop at a limit, refuse the value that never lets it end before it starts, and wait between two questions to a service.

**Source.** [Loop](https://docs.mendix.com/refguide/loop/) · Mx Core `engines/risks/coreleads.js`

### `flow-retry-unbounded` — Retry after an error with no end

*lead (not a risk: for the risk skill) · logic · LCNC-SEC-05 · no Mendix code · risk id `mx-flow-retry-unbounded-<module>`*

**What is wrong.** The error path of a step leads back to the same step, nothing on the way counts the tries, and the model shows a cause that lasts: a text longer than the member it goes into, or a lookup that asks for more than the unique member holds, so the record is there and is never found. The flow never ends and holds whoever waits for it.

**Build it this way.** A retry is for an error that can pass (two people save at once): it is counted, it stops after a few tries, and the last error is logged and handed on. A lookup before a create asks for exactly the members the unique rule names.

**Fix an existing model.** Count the tries and stop after a few, cut or refuse a text that does not fit its member, and look the record up by the unique member alone.

**Source.** [Microflows](https://docs.mendix.com/refguide/microflow/) · Mx Core `engines/risks/coreleads.js`

### `flow-state-after-save` — State before a save asked about after it

*lead (not a risk: for the risk skill) · logic · LCNC-SEC-05 · no Mendix code · risk id `mx-flow-state-after-save-<flow or module>`*

**What is wrong.** A flow asks about the state before a save once the save is done: isNew() on an object every way has committed already, or the old version read back from the database after the new one was stored. The answer is always the same, so a branch never runs: a follow-up step is skipped, or the caller is told “updated” about a new record.

**Build it this way.** What was there before a save is read before the save, and kept in a variable.

**Fix an existing model.** Move the question, or the retrieve of the old version, in front of the commit, also in the flow that calls this one.

**Source.** [Committing Objects](https://docs.mendix.com/refguide/committing-objects/) · Mx Core `engines/risks/coreleads.js`

### `flow-error-answer-kept` — Error code kept in the answer after the data is stored

*lead (not a risk: for the risk skill) · logic · LCNC-SEC-05 · no Mendix code · risk id `mx-flow-error-answer-kept-<flow>`*

**What is wrong.** A service makes its answer with an error code (4xx or 5xx), stores data and returns the same answer with the code unchanged: the caller is told the call failed although the data is stored, and sends it again or raises an alarm.

**Build it this way.** An answer says success only when the work is done, and an error only when it is not: the success code is set on every way that ends after the data is stored.

**Fix an existing model.** Set the success code after the last save, on every way to the return.

**Source.** [Published REST Operation](https://docs.mendix.com/refguide/published-rest-operation/) · Mx Core `engines/risks/coreleads.js`

### `flow-cut-wrong` — One text measured, another one or the wrong end cut

*lead (not a risk: for the risk skill) · logic · LCNC-SEC-05 · no Mendix code · risk id `mx-flow-cut-wrong-<flow>`*

**What is wrong.** An expression measures one text and cuts another, or keeps what stands behind the limit instead of what stands in front of it (substring with a start and no length): the wrong text, or the wrong part of it, is stored or sent.

**Build it this way.** A text is cut by the expression that measures it, from its start: if length($Text) > 200 then substring($Text, 0, 200) else $Text.

**Fix an existing model.** Name the same text in both places, and give substring the start 0 and the length.

**Source.** [Microflows](https://docs.mendix.com/refguide/microflow/) · Mx Core `engines/risks/coreleads.js`

### `flow-text-too-long` — Text longer than the field it goes into

*lead (not a risk: for the risk skill) · logic · LCNC-SEC-05 · no Mendix code · risk id `mx-flow-text-too-long-<entity>`*

**What is wrong.** A flow fills a short text attribute from a text that may be longer: a message of another system, a row of a file, another entity. Mendix does not cut it. The step that sets the attribute fails (“has a maximum length of 10, tried setting a value of length 11”; in a nanoflow only the next call to the server does), and the import, the call or the save it belongs to stops there.

**Build it this way.** An attribute is as long as the longest text it is given. A text from outside is measured where it comes in, and whoever sent it is told.

**Fix an existing model.** Make the attribute longer, or check length() in front of the step and refuse the text with a message; cut it only where the rest does not matter.

**Source.** [Attributes](https://docs.mendix.com/refguide/attributes/) · Mx Core `engines/risks/coreleads.js`

### `flow-response-dropped` — Error answer of a service that is never sent

*lead (not a risk: for the risk skill) · silent · LCNC-SEC-05 · no Mendix code · risk id `mx-flow-response-dropped-<microflow>`*

**What is wrong.** A microflow of a published REST service sets an error code on a response object it made itself, and neither returns that object nor got it as a parameter: the sender is told success although the data was refused or the step failed.

**Build it this way.** A microflow of a published REST service changes the response it got as a parameter, or returns the one it made, on every way to its end.

**Fix an existing model.** Return the response object, or take System.HttpResponse as a parameter and change that one, with a short text and never the error’s stack trace.

**Source.** [Published REST Operation](https://docs.mendix.com/refguide/published-rest-operation/) · Mx Core `engines/risks/coreleads.js`

### `upload-no-limit` — Upload that takes any file

*lead (not a risk: for the risk skill) · access · LCNC-SEC-06 · no Mendix code · risk id `mx-upload-no-limit-<module>`*

**What is wrong.** A file manager on a page a business role opens has no list of allowed extensions, or no maximum size: whatever is uploaded is served to whoever may read the file.

**Build it this way.** Every upload names its allowed extensions and a maximum size, and a before-commit microflow checks the type again: the widget’s limits are the browser’s.

**Fix an existing model.** Fill in Allowed file extensions and the maximum size on the widget, and add the check to the entity’s before-commit microflow.

**Source.** [File Manager](https://docs.mendix.com/refguide/file-manager/) · Mx Core `engines/risks/coreleads.js`

## Judged by an agent — no check

What a rule cannot see, an agent judges by `risk-levels.md`; the standard to build by is the same kind of sentence. No check of MxScout’s reports these.

### `judged-evidence` — A risk with its evidence

*no check · P1 or P2 or P3 · access*

A risk is ranked by what the model proves, not by what it suggests. A P1 names who can do what, what in the model shows it (the access rule, the flow, the missing check) and what follows; a missing check, a write, or Apply entity access off is a lead, not a P1, until the scenario is shown. A visibility or editability condition says what a page offers, not what a role may not do: tell a permission, an owner or a state the application keeps from a setting the role switches itself, without exceptions by role name, by Marketplace module or by attribute name. What the model suggests and does not prove is 'To verify: …', at most P2, with what to look at; that nothing proves a problem never proves it safe.

**Source.** MxScout `skills/mendix-describe/reference/risk-levels.md`

### `judged-secret-in-model` — A secret written into an expression or a header

*no check · P1 or P2 · secrets*

No password, token or API key is a literal in an expression, a request header or a mapping; secrets are set per environment. One that reaches the browser or somebody who is not signed in is a P1; one that only people with the project file can read is a P2. A default value of a constant is secret-constant's.

**Source.** MxScout `skills/mendix-describe/reference/risk-levels.md`

### `judged-delete-checked` — Delete or bulk change with no check

*no check · P1 or P2 · delete*

A microflow that deletes or changes many objects checks who may do it and what the objects belong to before it starts, and deletes only what it was meant for.

**Source.** MxScout `skills/mendix-describe/reference/risk-levels.md`

### `judged-validate-in-flow` — Validated on the page only

*no check · P2 · logic*

What a page validates is validated again in the microflow that saves the object, in a VAL_ sub-microflow both can use.

**Source.** MxScout `skills/mendix-describe/reference/risk-levels.md`

### `judged-scheduled-event` — Depends on a switched-off scheduled event

*no check · note · schedule*

A process that depends on a scheduled event says so in the event's documentation. “Enabled” in the model counts only when the application is started from Studio Pro: whether the event runs is set and checked per environment, so an event switched off in the model is a line to check there, not a risk.

**Source.** MxScout `skills/mendix-describe/reference/risk-levels.md`

### `judged-hardcoded` — Values written into flows

*no check · P3 · hardcoded*

A value that differs per environment or is a business rule (a URL, a limit, a rate) is a constant or a configuration entity, not a literal in a flow.

**Source.** MxScout `skills/mendix-describe/reference/risk-levels.md`

### `judged-dead-code` — Unused or duplicated

*no check · P3 · dead*

Flows and pages nothing reaches are deleted, not kept as _New, _Old or copies; disabled activities are removed from a flow before it is committed.

**Source.** MxScout `skills/mendix-describe/reference/risk-levels.md`

### `judged-oneoff-startup` — One-off work called directly from After startup

*no check · note · startup*

A one-off data change at start (relinking existing rows, a backfill, seeding reference or configuration rows, repairing rows an old version left) is a data migration DM_YYYYMMDD_Description run once per environment and recorded, not a microflow called straight from the After startup microflow; work every start needs again (SAML, OIDC, MCP or push-notification initialisation, repairs that can recur) stays in After startup. Recognise it: an ASU_ microflow (or any non-DM_ microflow) called from the After startup microflow whose documentation or name says one-off, seed, backfill, relink, migrate, idempotent, 'only existing data' or 'the next start finds nothing'. A recommendation (worth knowing, not a risk, no P level): the team may have chosen the direct call on purpose; say what it is and propose the migration.

**Source.** MxScout `skills/mendix-describe/reference/risk-levels.md (P3, the note after it)`

## Conventions — no check

Mendix’s own naming and structure conventions. No check of MxScout’s reports them; a refinement names them like any other standard.

### `conv-module-name` — Modules and module roles

*no check*

A module is named in UpperCamelCase after its responsibility (CustomerManagement, SharePointIntegration) and works as a replaceable service; module roles are named in English after the access they give (Administrator, Employee).

**Source.** [Naming Convention Best Practices](https://docs.mendix.com/refguide/naming-convention-best-practices/)

### `conv-entity-name` — Entities and attributes

*no check*

An entity is named in the singular, in PascalCase, without abbreviations or underscores (Customer, LogEntry); attributes in PascalCase (FirstName); an attribute kept only for technical reasons starts with an underscore (_Imported).

**Source.** [Naming Convention Best Practices](https://docs.mendix.com/refguide/naming-convention-best-practices/)

### `conv-association-name` — Associations

*no check*

Keep the association name Studio Pro generates (Order_Customer); when two entities have more than one association, extend each name with its purpose (Person_Address_Delivery).

**Source.** [Naming Convention Best Practices](https://docs.mendix.com/refguide/naming-convention-best-practices/)

### `conv-folders` — Folders

*no check*

Documents are grouped in folders by process and its steps, and by entity for what belongs to one entity (its overview pages, validation and event microflows); folder names are unique and say what is in them.

**Source.** [Naming Convention Best Practices](https://docs.mendix.com/refguide/naming-convention-best-practices/)

### `conv-microflow-prefix` — Microflow names and prefixes

*no check*

A microflow is named {PREFIX}_{Entity}_{Operation} (ACT_Vendor_StartWorkflow): ACT_ for a button or menu item, SUB_ for a sub-microflow, DS_ for a data source, VAL_ for validation, OCH_ / OEN_ / OLE_ for on change, enter and leave, BCO_ / ACO_ / BCR_ / ACR_ / BDE_ / ADE_ / BRO_ / ARO_ for entity events, CAL_ for a calculated attribute, SCE_ for a scheduled event, three prefixes of our own that Mendix's list does not have (DM_ for a data migration that runs once at start, DM_YYYYMMDD_…, QUE_ for a task in a task queue, MCP_ for a tool of an MCP server), ASU_ / BSD_ / HCH_ for what after startup, before shutdown and the health check call, CWS_ / CRS_ / PWS_ / PRS_ / POS_ for integrations, WFA_ / WFS_ / WFC_ for workflows, TEST_ or UT_ for unit tests; a microflow that fits none has no prefix.

**Source.** [Naming Convention Best Practices](https://docs.mendix.com/refguide/naming-convention-best-practices/)

### `conv-page-suffix` — Page names

*no check*

A page ends in its purpose: _Overview, _New, _Edit, _NewEdit, _View, _Select, _MultiSelect, _Tooltip, _Workflow; home pages are Home_Desktop_Default or Home_Desktop_{User role} (and _Tablet_, _Phone_).

**Source.** [Naming Convention Best Practices](https://docs.mendix.com/refguide/naming-convention-best-practices/)

### `conv-other-prefix` — Other documents

*no check*

Enumerations start with ENUM_ (ENUM_ShippingStatus), snippets with SNIP_, layouts with their device (Responsive_, Phone_, Popup_ …), and integration documents with IMM_, EXM_, XSD_ and JSON_. Ours, beside Mendix's: constants with CONST_ (unless the application names them all without a prefix), task queues with QUE_, Java actions with JA_ and JavaScript actions with JS_; no check looks for these four.

**Source.** [Naming Convention Best Practices](https://docs.mendix.com/refguide/naming-convention-best-practices/)
