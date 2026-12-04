# Selectors: named widgets first

Mendix gives every widget with a name the CSS class `mx-name-<Name>`, unique on
its page. That is the selector that survives a redesign: `.mx-name-actionButtonSave`.

## Where the names come from

- **Locally:** `mxcore pages <folder|app.mpr> [--page Module.Page]` — the map of
  every **named** widget of each page and snippet: `name`, `type`, `caption`,
  `opens` (the page a button opens). `snippets` holds a snippet's own widgets;
  `navigation` the pages the menus and home pages open (that is where `goto` paths
  begin).
- **Team server:** `read_document` of the page (and of the snippets it places).
  Use only the widget names it shows.

## Order

1. A **meaningful** name (`actionButtonSave`, `comboCustomer`): `.mx-name-<Name>`; inside
   it a field: `.mx-name-<Name> input`. A widget in a snippet: the name on the
   snippet's own map, not the page's.
2. **A default name** Studio Pro gave (`actionButton1`, `textBox6`, `dataView1`: a
   type and a number). It is a real selector and works today, but the number
   changes when the widget is copied or recreated (MXA-130). Use it when the
   page has nothing better, tell the person in the closing lines which cases
   rest on default names, and say in `pre` ("buttons carry default names").
   Prefer a default name over a caption; prefer a meaningful one over both.
3. **Only when nothing is named:** the caption as `expectText`, or a button by
   its visible text. Such a case says so in `pre` ("the button has no name;
   found by its caption") and is listed to the person at the end — it will break
   when the caption changes. If even that is not in the model, write no case.

Never invent a name, never copy one from another project, and never use a
generated class (`mx-name-…-12`, `widget-…`) or a position (`:nth-child`).
