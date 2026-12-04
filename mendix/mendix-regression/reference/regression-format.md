# Regression cases: format and what is worth a case

A case is the screen test case of the screen test pipeline plus what the
regression needs. MxScout checks every case with the pipeline's own schema; a
case that fails is refused with the case and the field, and nothing is written.

## The case

```json
{
  "title": "A planner creates a shipment and sees it in the list",
  "role": "Planner",
  "pre": "A customer 'Test Customer' exists; the page and its buttons are named in the model.",
  "login": { "user": "planner.test" },
  "steps": [
    { "text": "Sign in as the planner", "do": { "login": true } },
    { "text": "Open the shipments", "do": { "goto": "/p/Shipment_Overview" } },
    { "text": "Press New", "do": { "click": ".mx-name-actionButtonNew" } },
    { "text": "Fill the customer", "do": { "fill": { "selector": ".mx-name-referenceSelectorCustomer input", "value": "Test Customer" } } },
    { "text": "Press Save", "do": { "click": ".mx-name-actionButtonSave" } },
    { "text": "The shipment is in the list", "do": { "expectText": { "selector": ".mx-name-listViewShipments", "text": "Test Customer" } } }
  ],
  "expected": "The new shipment shows in the list with the customer.",
  "source": { "module": "Shipping", "microflow": "Shipping.ACT_Shipment_Save", "br": "BR-4", "risk": "shipment-without-customer" },
  "why": "Without it nobody can create a shipment — the process the warehouse lives by.",
  "testData": ["Customer 'Test Customer'"]
}
```

| Field | Rule |
|---|---|
| `title`, `role` | Required. `role` is a user role of the model, or `bez logowania` for a case that does not sign in (then `anonymous: true`). |
| `steps` | 1–40, each `{ text, do? }`. `text` is for the reader; `do` is exactly one action: `goto`, `click`, `fill`, `expectText`, `expectUrl`, `login`, `wait`. A step without `do` is a note. End with an `expectText` or `expectUrl`: a case that checks nothing is not a case. |
| `login` | `{ "user": "…" }`, never a password. Needed when a step does `{ "login": true }`. |
| `source` | Required, at least one of `module`, `microflow` (`Module.Microflow`), `br` (`BR-n`), `risk` (an id from `list_risks`). Give all that apply. |
| `why` | Required by this skill: one or two sentences, the business reason. |
| `testData` | Up to 20 short texts: what must exist before the run. Declare, do not assume. |
| `enabled` | `false` keeps the case out of the runs. |
| `id` | `RG-n` only to replace a case that is there. Never `lastResult`, `lastRunAt`, `recordingUrl`: the runs write them. |

`goto` takes a path of the application (`/p/Page_Name`, or `/`) — never another host.

## What is worth a case

Order of preference; stop when the set says what the application is for.

1. **The processes** the documentation's story of each module calls main: the
   path a person takes from the start to the result the business wants.
2. **Rules** of the brief (`BR-n`) that fail silently — a wrong price or status
   nobody notices until later — and have a visible result.
3. **P1–P2 risks** that can be shown on a screen: a role that must **not** see
   or do something (a case with that role, `expectText` of the refusal or the
   absence); data that must not be lost on a step.
4. **Entry points**: sign in per role and land on the right home page.

Not worth a case: pages that only show data nobody acts on, cosmetic details,
anything that needs an integration outside the application, SSO sign-in (out
of scope), a rule the model does not build (write it as a finding, not a test).

One case per process or rule, one to ten steps. Prefer a few that follow the
whole path over many that touch one button.
