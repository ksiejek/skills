/* MxScout — guards: what stops a flow the client may call from working on an
 * object it should not.
 *
 * Whether a person may call a flow is a role question, and the access rules
 * answer whether they may touch somebody else's object. Neither answers
 * whether they may call it on their OWN object in the wrong state — withdraw
 * a ticket that is already closed, edit a form that was already sent. A page
 * usually hides the button then ("visible when Status is Created"), but a
 * page is not a security boundary: a microflow a role may call can be called
 * from the browser's console with any object that role can read, past any
 * condition on any button. The only thing that holds is what the flow checks
 * itself. This compares the two, from the model alone.
 *
 * FOR EVERY FLOW A ROLE MAY CALL (allowed roles) WITH AN OBJECT PARAMETER:
 *   1. What it does with that object, and with every object it reaches from
 *      it — over an association, an XPath naming it, a loop over a list it
 *      retrieved, a new object linked to it: change, commit, delete, create
 *      linked, open a page with it. One level down into the microflows it
 *      hands such an object to; deeper is NOT CHECKED, with the flow's name.
 *   2. What stands in front of each of those steps — a decision every path to
 *      the step goes through, with a branch that never reaches it:
 *        state  — the decision reads an enumeration or boolean attribute of
 *                 the object (or one named Status, State or Phase), directly
 *                 or in a microflow it calls one level down;
 *        owner  — the decision compares the object with the signed-in user
 *                 ([%CurrentUser%], $currentUser), or the object was fetched
 *                 with an XPath that keeps it to the signed-in user;
 *        rule   — the microflow applies entity access, and every access rule
 *                 the calling roles hold on the entity has an XPath that
 *                 keeps the rows to the user (owner) or names a state
 *                 attribute (state). Without entity access a rule guards
 *                 nothing here.
 *      A decision that calls a rule, a Java action handed the object, and a
 *      flow two levels down are named as not checked — never counted as a
 *      guard; a rule, or a Java action on every path to the step, is a doubt
 *      in front of it (guards.maybe), since it may be the very check.
 *   3. A verdict: state, owner, both or nothing — "both" only when every step
 *      has both. A nanoflow gets no verdict of its own: it runs in the browser
 *      under the role's access rules, which is what decides there.
 *
 * WHAT IT CONCLUDES:
 *   page-hides  (finding) — a button, link or other trigger calls the flow,
 *     and it, or a container around it, shows only on a state attribute of
 *     the object the flow is given (or only to its owner), while the flow
 *     does not check that attribute (or the owner) before every step it
 *     takes on the object. P1 when a step is stored — a commit, a delete, a
 *     change or a create that commits — P2 when it only changes in memory or
 *     opens a page. A page's condition is a hint, not proof (assess): the
 *     finding is CONFIRMED only when a condition is a state the role cannot
 *     set itself (typed, read-only for it or changed only behind a check of
 *     its value — editscope.js stateUse says which) or an owner it can read
 *     past, and an unchecked step has nothing in front of it MxScout cannot
 *     read (no rule, Java action, or before-commit / before-delete microflow
 *     that may refuse it — serverChecks). Otherwise it is TO VERIFY, P2,
 *     with its doubts. Each confirmed one says its scenario, effect and
 *     evidence.
 *   bypass-xpath (finding) — a microflow that does not apply entity access,
 *     callable by a role, retrieves an entity from the database with no
 *     XPath, while every access rule that role holds on it has one: rows the
 *     role may not read come back. CONFIRMED, P1, when the drawing shows
 *     where they go — returned (the end's return value), shown on a page,
 *     changed and committed, deleted; TO VERIFY, P2, otherwise.
 *   same-entity (worth knowing) — two object parameters of the same entity on
 *     a flow the client calls: the runtime is handed each by its id, and
 *     nothing stops it being handed the same object twice, or two that do
 *     not belong together.
 *
 * Read from what mpr.js already reads: each flow's drawing (graph — the
 * decision's expression, a rule call's arguments, every step's object and
 * settings) and each page's widget tree (structure — every trigger with what
 * it calls and hands over, and every visibility and editability condition).
 * Pure: no DOM, no storage, no network. The microflow window and Security
 * draw what it returns, and mendix-describe carries the same file in its
 * engine/.
 */
(function () {
  'use strict';

  var USER = /\[%CurrentUser%\]|\$currentUser\b|\$currentSession\/System\.Session_User/i;
  // A name that says state: Status, State or Phase as a word of it (OrderStatus, status_cd, STATE) — not
  // inside another word (Estate, Statement, Restated). The rules before (rules 1) matched the letters
  // anywhere; analyse(model, { legacyNames: true }) still reads them that way, so secrisks.js can tell a risk
  // the rules no longer give from one the model no longer has.
  var LEGACY_NAME = /status|state|phase/i;
  var legacyNames = false, legacyHelpers = false;
  function namedState(name) {
    if (legacyNames) return LEGACY_NAME.test(name);
    return String(name || '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2').split(/[\s_]+/)
      .some(function (w) { return /^(status|state|phase)$/i.test(w); });
  }
  // On a page, only "is the user" hides a trigger from everyone else; "is not
  // the user" ($Ticket/Assignee != [%CurrentUser%]) shows it to everyone else.
  var IS_USER = /(?:^|[^!<>])=\s*'?(?:\[%CurrentUser%\]|\$currentUser\b)|(?:\[%CurrentUser%\]|\$currentUser\b)'?\s*=/i;

  function uniq(list) { return list.filter(function (v, i) { return list.indexOf(v) === i; }); }
  function shortName(qn) { var s = String(qn || ''); return s.slice(s.lastIndexOf('.') + 1); }

  // Every "$Var/Path/…" in an expression or an XPath, outside string literals.
  function refsIn(text) {
    var out = [];
    if (typeof text !== 'string') return out;
    var s = text.replace(/'[^']*'/g, "''");
    var re = /\$([A-Za-z_]\w*)((?:\/[A-Za-z_][\w.]*)*)/g, m;
    while ((m = re.exec(s))) out.push({ v: m[1], path: m[2] ? m[2].slice(1).split('/') : [] });
    return out;
  }
  // A bare "$Var" (an argument that hands over the variable itself).
  function bareVar(value) {
    var m = /^\s*\$([A-Za-z_]\w*)\s*$/.exec(String(value || ''));
    return m ? m[1] : null;
  }

  // ---------- a decision that decides nothing (rules 5) ----------
  // Split at a top-level word, outside quotes and brackets.
  function splitTop(s, word) {
    var out = [], depth = 0, quote = false, last = 0, re = new RegExp('^\\s+' + word + '\\s+', 'i');
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i);
      if (c === "'") quote = !quote;
      else if (!quote && (c === '(' || c === '[')) depth++;
      else if (!quote && (c === ')' || c === ']')) depth--;
      else if (!quote && depth === 0 && /\s/.test(c)) {
        var m = re.exec(s.slice(i));
        if (m) { out.push(s.slice(last, i)); i += m[0].length - 1; last = i + 1; }
      }
    }
    out.push(s.slice(last));
    return out.map(function (x) { return x.trim(); }).filter(Boolean);
  }
  function stripOuter(s) {
    s = String(s || '').trim();
    while (s.charAt(0) === '(' && s.charAt(s.length - 1) === ')') {
      var depth = 0, wraps = true;
      for (var i = 0; i < s.length; i++) {
        if (s.charAt(i) === '(') depth++;
        else if (s.charAt(i) === ')') { depth--; if (depth === 0 && i < s.length - 1) { wraps = false; break; } }
      }
      if (!wraps) break;
      s = s.slice(1, -1).trim();
    }
    return s;
  }
  // An expression that cannot be false — "$X/A != 'one' or $X/A != 'two'" — or cannot be true —
  // "$X/A = 'one' and $X/A = 'two'": the same left-hand side compared with different values, joined so that
  // every object passes (or none does). Such a decision stands in front of a step and checks nothing; the rules
  // before counted it as a guard (MXS-173, the review of 2026-11-01).
  function tautology(text) {
    var s = stripOuter(text);
    if (!s) return false;
    function chain(parts, op) {
      if (parts.length < 2) return false;
      var left = null, seen = [];
      return parts.every(function (p) {
        var m = new RegExp('^(\\$[A-Za-z_][\\w/.]*)\\s*' + op + '\\s*(\\S.*)$').exec(stripOuter(p));
        if (!m) return false;
        if (left === null) left = m[1];
        else if (left !== m[1]) return false;
        var right = m[2].trim();
        if (seen.indexOf(right) !== -1) return false;
        seen.push(right);
        return true;
      });
    }
    return chain(splitTop(s, 'or'), '!=') || chain(splitTop(s, 'and'), '=');
  }

  // The application's administrators, by what the model says rather than by a name — the same rule secrisks.js
  // uses (adminsOf): a risk about a role that administers the application is what that role is for.
  // Rules 6 (C9): managing its own role makes a role an administrator only when it opens a page that shows accounts.
  function adminRoles(model) {
    var out = {}, sec = (model && model.security) || {}, opens = accountPages(model || {});
    if (sec.adminUserRole) out[sec.adminUserRole] = true;
    ((model && model.userRoles) || []).forEach(function (u) {
      if (!u || !u.name) return;
      if (u.manageAllRoles || ((u.manageableRoles || []).indexOf(u.name) !== -1 && opens[u.name])) out[u.name] = true;
    });
    return out;
  }
  function accountPages(model) {
    var gen = {}, out = {}, roles = {};
    (model.entities || []).forEach(function (e) { if (e && e.qualifiedName) gen[e.qualifiedName] = e.generalization || null; });
    function isAccount(q) { for (var i = 0; q && i < 20; i++) { if (q === 'System.User') return true; q = gen[q]; } return false; }
    (model.pages || []).forEach(function (p) {
      if (!p) return;
      var shows = (p.parameters || []).some(function (x) { return x && isAccount(x.entityQualifiedName); }) || (p.dataSources || []).some(function (d) { return d && isAccount(d.entity); });
      if (shows) (p.allowedModuleRoles || []).forEach(function (m) { roles[m] = true; });
    });
    (model.userRoles || []).forEach(function (u) { if (u && (u.moduleRoles || []).some(function (m) { return roles[m]; })) out[u.name] = true; });
    return out;
  }
  // A member whose name says it holds a credential. The name is a hint; what makes a finding is who may write it.
  var CREDENTIAL = /password|passwd|passphrase|secret|token|apikey|api_?key|private_?key|credential|access_?key|userroles|^roles?$/i;
  function credential(name) { return CREDENTIAL.test(String(name || '')); }

  // ---------- the model, indexed once ----------
  function indexModel(model) {
    var ix = { entity: {}, assoc: {}, micro: {}, nano: {}, page: {}, userRoles: [] };
    (model.pages || []).forEach(function (p) { if (p && p.qualifiedName) ix.page[p.qualifiedName] = p; });
    (model.entities || []).forEach(function (e) { if (e && e.qualifiedName) ix.entity[e.qualifiedName] = e; });
    (model.associations || []).forEach(function (a) {
      if (!a || !a.name) return;
      var qn = a.name.indexOf('.') === -1 && a.module ? a.module + '.' + a.name : a.name;
      ix.assoc[qn] = a;
    });
    (model.microflows || []).forEach(function (f) { if (f && f.qualifiedName) ix.micro[f.qualifiedName] = f; });
    (model.nanoflows || []).forEach(function (f) { if (f && f.qualifiedName) ix.nano[f.qualifiedName] = f; });
    ix.userRoles = (model.userRoles || []).filter(function (r) { return r && (r.moduleRoles || []).length; });
    return ix;
  }
  function attrOf(ix, entityQn, name) {
    var seen = {}, e = ix.entity[entityQn];
    while (e && !seen[e.qualifiedName]) {
      seen[e.qualifiedName] = true;
      var a = (e.attributes || []).filter(function (x) { return x && x.name === name; })[0];
      if (a) return a;
      e = e.generalization ? ix.entity[e.generalization] : null;
    }
    return null;
  }
  function isA(ix, entityQn, wanted) {
    var seen = {}, e = entityQn;
    while (e && !seen[e]) { if (e === wanted) return true; seen[e] = true; e = ix.entity[e] ? ix.entity[e].generalization : null; }
    return false;
  }
  // An attribute that says what state an object is in: an enumeration or a
  // boolean, or one whose name says so (Status, State, Phase).
  function isState(ix, entityQn, name) { return !!stateKind(ix, entityQn, name); }
  // How sure that is: 'typed' — an enumeration or a boolean; 'named' — only its name says so (a String
  // called Status), which is a hint, not proof that it is a state anyone protects.
  function stateKind(ix, entityQn, name) {
    if (!name || name.indexOf('.') !== -1) return null;
    var a = attrOf(ix, entityQn, name);
    if (a && (a.type === 'Enumeration' || a.type === 'Boolean')) return 'typed';
    return namedState(name) && (!!a || !ix.entity[entityQn]) ? 'named' : null;
  }
  // A non-persistable object is not data: changing or committing one stores
  // nothing, and its attributes are the page's own state, not the object's.
  function stored(ix, entityQn) { var e = ix.entity[entityQn]; return !e || e.persistable !== false; }
  // The end of an association a retrieve over it lands on, from where it started.
  function otherEnd(ix, assocQn, fromEntity) {
    var a = ix.assoc[assocQn];
    if (!a) return null;
    if (fromEntity && isA(ix, fromEntity, a.owner) && !isA(ix, fromEntity, a.other)) return a.other;
    if (fromEntity && isA(ix, fromEntity, a.other)) return a.owner;
    return a.other;
  }
  // The user roles that may call a flow: those carrying one of its allowed
  // module roles. A model without user roles is judged per module role.
  function callersOf(ix, flow) {
    var allowed = flow.allowedModuleRoles || [];
    if (!allowed.length) return [];
    if (!ix.userRoles.length) return allowed.map(function (mr) { return { name: mr, moduleRoles: [mr] }; });
    return ix.userRoles.filter(function (r) { return r.moduleRoles.some(function (mr) { return allowed.indexOf(mr) !== -1; }); });
  }

  // ---------- the drawing, as a graph to walk ----------
  function graphOf(flow) {
    var g = flow && flow.graph;
    if (!g || !g.nodes || !g.nodes.length) return null;
    var byId = {}, succ = {}, hasIn = {}, start = null;
    g.nodes.forEach(function (n) { byId[n.id] = n; succ[n.id] = []; if (n.kind === 'start' && !n.parentId) start = n.id; });
    (g.edges || []).forEach(function (e) {
      if (!e || e.kind === 'annotation' || !byId[e.from] || !byId[e.to]) return;
      succ[e.from].push(e.to);
      hasIn[e.to] = true;
    });
    // A loop's body has no edge into it: its first step is the one nothing
    // inside points at, entered from the loop itself.
    g.nodes.forEach(function (n) {
      if (n.parentId && byId[n.parentId] && !hasIn[n.id] && n.kind !== 'annotation' && n.kind !== 'parameter') succ[n.parentId].push(n.id);
    });
    if (!start) return null;
    return { nodes: g.nodes, byId: byId, succ: succ, start: start };
  }
  function reach(G, from, avoid) {
    var seen = {};
    if (from === avoid) return seen;
    var queue = [from];
    seen[from] = true;
    while (queue.length) {
      var id = queue.shift();
      (G.succ[id] || []).forEach(function (to) {
        if (to === avoid || seen[to]) return;
        seen[to] = true;
        queue.push(to);
      });
    }
    return seen;
  }
  // For each decision: what is still reachable without passing it, and what
  // each of its branches reaches. A decision stands in front of a step when
  // the step cannot be reached without it and one branch never gets there.
  function decisionsOf(G) {
    var all = reach(G, G.start, null);
    return {
      reachable: all,
      list: G.nodes.filter(function (n) { return n.kind === 'decision' && all[n.id]; }).map(function (d) {
        return { node: d, without: reach(G, G.start, d.id), branches: (G.succ[d.id] || []).map(function (to) { return reach(G, to, d.id); }) };
      })
    };
  }
  function guardsIn(D, nodeId) {
    if (!D.reachable[nodeId]) return [];
    return D.list.filter(function (d) {
      return d.node.id !== nodeId && !d.without[nodeId] && d.branches.some(function (b) { return !b[nodeId]; });
    });
  }

  // ---------- one flow, from its object parameters ----------
  // `seed` is { paramName: { from, entity } } — the caller's object under the
  // parameter's name, when this flow is one level down.
  function trace(ix, flow, seed) {
    var G = graphOf(flow);
    var tracked = {};   // var -> { from, entity, how, owner?: xpath, states?: [attr] }
    var checkVars = {}; // var -> { kind: 'owner', text } — a retrieve narrowed to the user and to the object
    var callOut = {};   // var -> { flow, args: { param: from } } — what a call handed back
    // The variables that hold the signed-in user: the token itself, an account fetched by it, or what a helper
    // that fetches it handed back (DS_GetAccount). An XPath comparing something with one of these keeps the rows
    // to the caller just as [%CurrentUser%] does — the rules before saw only the token (MXS-173).
    var userVars = {};
    Object.keys(seed).forEach(function (p) {
      tracked[p] = { from: seed[p].from, entity: seed[p].entity, how: 'parameter' };
      if (seed[p].user) userVars[p] = true;
    });
    if (!G) return { G: null, tracked: tracked, checkVars: checkVars, callOut: callOut, userVars: userVars };
    function keepsToUser(xpath) {
      if (USER.test(xpath)) return true;
      return refsIn(xpath).some(function (r) { return userVars[r.v]; });
    }
    function derive(base, entity, how) {
      var t = { from: base.from, entity: entity, how: how };
      if (base.owner) t.owner = base.owner;
      if (base.states) t.states = base.states.slice();
      return t;
    }
    var changed = true, rounds = 0;
    while (changed && rounds++ < 8) {
      changed = false;
      G.nodes.forEach(function (n) {
        var p = n.props || {};
        if (n.kind === 'loop' && n.loop && n.loop.iteratorVariable && tracked[n.loop.listVariable] && !tracked[n.loop.iteratorVariable]) {
          tracked[n.loop.iteratorVariable] = derive(tracked[n.loop.listVariable], tracked[n.loop.listVariable].entity, 'iterator');
          changed = true;
          return;
        }
        if (n.kind !== 'activity' || !p.out || tracked[p.out]) return;
        if (n.action === 'RetrieveAction') {
          if (p.source === 'By association' && tracked[p.from]) {
            tracked[p.out] = derive(tracked[p.from], otherEnd(ix, p.association, tracked[p.from].entity), 'association');
            changed = true;
          } else if (p.source === 'From database' && p.xpath) {
            if (isA(ix, p.entity, 'System.User') && keepsToUser(p.xpath) && !userVars[p.out]) { userVars[p.out] = true; changed = true; }
            var hit = refsIn(p.xpath).filter(function (r) { return tracked[r.v]; })[0];
            if (!hit) return;
            var user = keepsToUser(p.xpath);
            var narrowsSame = p.entity && isA(ix, p.entity, tracked[hit.v].entity);
            if (user && !checkVars[p.out]) { checkVars[p.out] = { kind: 'owner', text: p.xpath, from: tracked[hit.v].from }; changed = true; }
            if (narrowsSame || !user) {
              var t = derive(tracked[hit.v], p.entity, 'xpath');
              if (user) t.owner = p.xpath;
              var states = xpathStates(ix, p.entity, p.xpath);
              if (states.length) t.states = uniq((t.states || []).concat(states.map(function (s) { return { attribute: s, text: p.xpath }; })));
              tracked[p.out] = t;
              changed = true;
            }
          }
        } else if (n.action === 'CreateChangeAction') {
          var link = (n.fields || []).filter(function (f) { return f.association && tracked[bareVar(f.value)]; })[0];
          if (link) { tracked[p.out] = derive(tracked[bareVar(link.value)], p.entity, 'linked'); changed = true; }
        } else if (n.action === 'MicroflowCallAction' && p.target) {
          if (p.out && !userVars[p.out] && fetchesUser(ix, p.target)) { userVars[p.out] = true; changed = true; }
          var args = {};
          (n.fields || []).forEach(function (f) { var v = bareVar(f.value); if (v && tracked[v]) args[f.name] = Object.assign({ user: !!userVars[v] }, tracked[v]); });
          if (Object.keys(args).length && !callOut[p.out]) { callOut[p.out] = { flow: p.target, args: args }; changed = true; }
        }
      });
    }
    return { G: G, tracked: tracked, checkVars: checkVars, callOut: callOut, userVars: userVars };
  }
  // A helper whose whole job is to fetch the signed-in user's own account (DS_GetAccount and its like): it
  // retrieves a System.User specialization from the database with [%CurrentUser%] in the XPath.
  var fetchesCache = typeof WeakMap === 'function' ? new WeakMap() : null;
  function fetchesUser(ix, qn) {
    var f = ix.micro[qn];
    if (!f) return false;
    if (fetchesCache && fetchesCache.has(f)) return fetchesCache.get(f);
    var yes = ((f.graph && f.graph.nodes) || []).some(function (n) {
      var p = n.props || {};
      return n.kind === 'activity' && n.action === 'RetrieveAction' && p.source === 'From database' && p.xpath &&
        USER.test(p.xpath) && isA(ix, p.entity, 'System.User');
    });
    if (fetchesCache) fetchesCache.set(f, yes);
    return yes;
  }
  // State attributes an XPath compares, e.g. "[Status = 'Open']".
  function xpathStates(ix, entityQn, xpath) {
    var out = [], s = String(xpath || '').replace(/'[^']*'/g, "''"), re = /(?:^|[\[\s(]|and |or )([A-Za-z_]\w*)\s*(?:!=|=|<|>)/g, m;
    while ((m = re.exec(s))) if (m[1] !== 'id' && isState(ix, entityQn, m[1]) && out.indexOf(m[1]) === -1) out.push(m[1]);
    return out;
  }

  // What one decision checks about the tracked objects.
  function classify(ix, T, d, depth, notChecked, where) {
    var node = d.node, out = { state: [], owner: [], maybe: [] };
    var caption = node.caption || node.title || (node.expression ? node.expression.replace(/\s+/g, ' ') : node.rule ? shortName(node.rule) : 'decision');
    var label = { decision: caption, flow: where };
    if (node.rule) {
      var handed = (node.ruleArgs || []).some(function (a) { return T.tracked[bareVar(a.value)]; });
      // A rule handed the object may be the very check: what stands in front is not known, so it is a
      // doubt about any finding behind it, never a guard and never nothing.
      if (handed) { notChecked.push({ kind: 'rule', name: node.rule, at: where }); out.maybe.push({ kind: 'rule', name: node.rule, at: where }); }
      return out;
    }
    var text = node.expression || '';
    if (!text) return out;
    // A decision that cannot come out both ways checks nothing (rules 5).
    if (tautology(text)) return out;
    var refs = refsIn(text), touches = false;
    refs.forEach(function (r) {
      var t = T.tracked[r.v];
      if (t) {
        touches = true;
        if (r.path.length && isState(ix, t.entity, r.path[0])) {
          out.state.push({ attribute: r.path[0], entity: t.entity, from: t.from, text: oneLine(text), decision: label.decision, flow: where });
        } else if (r.path.length === 1 && attrOf(ix, t.entity, r.path[0])) {
          // Some other attribute of the very object, read before the step: not the state the page names, but not
          // nothing either — the flow does look at the object. A doubt, so the finding is to verify, not confirmed
          // (the review of 2026-11-01: ACT_DeleteTicket reads UniqueID where the page reads Status).
          out.maybe.push({ kind: 'attribute', name: r.path[0], at: where, from: t.from, why: oneLine(text) });
        }
      }
      if (T.checkVars[r.v]) out.owner.push({ from: T.checkVars[r.v].from, text: oneLine(text), decision: label.decision, flow: where, xpath: T.checkVars[r.v].text });
      var call = T.callOut[r.v];
      if (call) {
        // A decision on what a microflow handed back: what THAT flow checks
        // about the object, one level down; deeper is not checked.
        if (depth > 0) { notChecked.push({ kind: 'flow', name: call.flow, at: where }); out.maybe.push({ kind: 'flow', name: call.flow, at: where }); return; }
        var sub = ix.micro[call.flow];
        if (!sub) { notChecked.push({ kind: 'flow', name: call.flow, at: where }); out.maybe.push({ kind: 'flow', name: call.flow, at: where }); return; }
        var found = checksIn(ix, sub, call.args, notChecked);
        out.maybe = out.maybe.concat(found.maybe);
        found.state.forEach(function (s) { out.state.push({ attribute: s.attribute, entity: s.entity, from: s.from, text: oneLine(text), decision: label.decision, flow: where, via: call.flow, inner: s.text }); });
        found.owner.forEach(function (s) { out.owner.push({ from: s.from, text: oneLine(text), decision: label.decision, flow: where, via: call.flow, inner: s.text }); });
      }
    });
    if (touches && USER.test(text)) {
      var from = refs.map(function (r) { return T.tracked[r.v] && T.tracked[r.v].from; }).filter(Boolean)[0];
      out.owner.push({ from: from, text: oneLine(text), decision: label.decision, flow: where });
    }
    return out;
  }
  function oneLine(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
  // Everything a microflow one level down checks about what it was handed,
  // wherever in it: it was called to decide, and its answer is what counts.
  function checksIn(ix, flow, args, notChecked) {
    var seed = {};
    Object.keys(args).forEach(function (p) { seed[p] = { from: args[p].from, entity: args[p].entity, user: !!args[p].user }; });
    var T = trace(ix, flow, seed), out = { state: [], owner: [], maybe: [] };
    if (!T.G) { out.maybe.push({ kind: 'flow', name: flow.qualifiedName, at: flow.qualifiedName, why: 'no drawing' }); return out; }
    var D = decisionsOf(T.G);
    D.list.forEach(function (d) {
      var c = classify(ix, T, d, 1, notChecked, flow.qualifiedName);
      out.state = out.state.concat(c.state);
      out.owner = out.owner.concat(c.owner);
      out.maybe = out.maybe.concat(c.maybe);
    });
    return out;
  }

  // What a helper stops on: each decision in it with a branch that ends only in an error event (nothing on it
  // reaches an end event), read like any decision about the objects it was handed.
  function abortsIn(ix, sub, args, notChecked) {
    var seed = {}, out = { state: [], owner: [], maybe: [] };
    Object.keys(args).forEach(function (k) { seed[k] = { from: args[k].from, entity: args[k].entity, user: !!args[k].user }; });
    var T = trace(ix, sub, seed);
    if (!T.G) return out;
    var D = decisionsOf(T.G);
    var kind = function (id) { return (T.G.byId[id] || {}).kind; };
    D.list.forEach(function (d) {
      var stops = d.branches.some(function (b) {
        var ids = Object.keys(b);
        return ids.some(function (id) { return kind(id) === 'errorEvent'; }) && !ids.some(function (id) { return kind(id) === 'end'; });
      });
      if (!stops) return;
      var c = classify(ix, T, d, 1, notChecked, sub.qualifiedName);
      c.state.forEach(function (x) { x.via = sub.qualifiedName; out.state.push(x); });
      c.owner.forEach(function (x) { x.via = sub.qualifiedName; out.owner.push(x); });
      out.maybe = out.maybe.concat(c.maybe);
    });
    return out;
  }

  // The steps a flow takes on the tracked objects, each with what stands in
  // front of it. `inherited` are the caller's guards in front of the call.
  function stepsOf(ix, flow, seed, depth, inherited, notChecked, callers) {
    var T = trace(ix, flow, seed), steps = [];
    if (!T.G) { if (depth > 0) notChecked.push({ kind: 'flow', name: flow.qualifiedName, at: flow.qualifiedName, why: 'no drawing' }); return steps; }
    var D = decisionsOf(T.G);
    var memo = {};
    // A Java action handed one of the objects, on every path to a step: it may check and stop the flow
    // (an exception), and MxScout cannot read it — a doubt in front of that step.
    var javaAt = [];
    T.G.nodes.forEach(function (n) {
      var p = n.props || {};
      if (n.kind !== 'activity' || n.action !== 'JavaActionCallAction' || !p.target || n.disabled || !D.reachable[n.id]) return;
      if ((n.fields || []).some(function (f) { var v = bareVar(f.value); return v && T.tracked[v]; })) javaAt.push({ id: n.id, name: p.target, without: reach(T.G, T.G.start, n.id) });
    });
    // A microflow handed one of the objects, on every path to a step, that stops with an error event when its
    // own decision on that object says no — a validation helper (VAL_…, a Marketplace module's): what it
    // decides on is a check in front of the step. One deeper than MxScout follows, or not readable, is a doubt.
    var callsAt = [];
    T.G.nodes.forEach(function (n) {
      var p = n.props || {};
      if (legacyHelpers || n.kind !== 'activity' || n.action !== 'MicroflowCallAction' || !p.target || n.disabled || !D.reachable[n.id]) return;
      var args = {};
      (n.fields || []).forEach(function (f) { var v = bareVar(f.value); if (v && T.tracked[v]) args[f.name] = Object.assign({ user: !!T.userVars[v] }, T.tracked[v]); });
      if (!Object.keys(args).length) return;
      var sub = ix.micro[p.target], c = { id: n.id, without: reach(T.G, T.G.start, n.id), state: [], owner: [], maybe: [] };
      if (depth > 0 || !sub || !graphOf(sub)) c.maybe.push({ kind: 'flow', name: p.target, at: flow.qualifiedName, why: !sub ? 'not in this model' : depth > 0 ? 'two levels down' : 'no drawing' });
      else {
        var a = abortsIn(ix, sub, args, notChecked);
        c.state = a.state; c.owner = a.owner; c.maybe = a.maybe;
      }
      if (c.state.length || c.owner.length || c.maybe.length) callsAt.push(c);
    });
    function guardsAt(nodeId, t) {
      var g = { state: inherited.state.slice(), owner: inherited.owner.slice(), maybe: (inherited.maybe || []).slice() };
      if (!memo[nodeId]) {
        memo[nodeId] = { state: [], owner: [], maybe: [] };
        guardsIn(D, nodeId).forEach(function (d) {
          var c = classify(ix, T, d, depth, notChecked, flow.qualifiedName);
          memo[nodeId].state = memo[nodeId].state.concat(c.state);
          memo[nodeId].owner = memo[nodeId].owner.concat(c.owner);
          memo[nodeId].maybe = memo[nodeId].maybe.concat(c.maybe);
        });
        javaAt.forEach(function (j) { if (j.id !== nodeId && !j.without[nodeId]) memo[nodeId].maybe.push({ kind: 'java', name: j.name, at: flow.qualifiedName }); });
        callsAt.forEach(function (c) {
          if (c.id === nodeId || c.without[nodeId]) return;
          memo[nodeId].state = memo[nodeId].state.concat(c.state);
          memo[nodeId].owner = memo[nodeId].owner.concat(c.owner);
          memo[nodeId].maybe = memo[nodeId].maybe.concat(c.maybe);
        });
      }
      g.state = g.state.concat(memo[nodeId].state);
      g.owner = g.owner.concat(memo[nodeId].owner);
      g.maybe = g.maybe.concat(memo[nodeId].maybe);
      if (t && t.owner) g.owner.push({ from: t.from, text: oneLine(t.owner), decision: 'retrieve', flow: flow.qualifiedName, xpath: t.owner });
      if (t && t.states) t.states.forEach(function (s) { g.state.push({ attribute: s.attribute, entity: t.entity, from: t.from, text: oneLine(s.text), decision: 'retrieve', flow: flow.qualifiedName }); });
      if (t) {
        var r = ruleGuard(ix, flow, t.entity, callers);
        if (r) {
          if (r.owner) g.owner.push({ from: t.from, text: r.xpaths.join(' | '), decision: 'access rule', flow: flow.qualifiedName, rule: true });
          r.states.forEach(function (a) { g.state.push({ attribute: a, entity: t.entity, from: t.from, text: r.xpaths.join(' | '), decision: 'access rule', flow: flow.qualifiedName, rule: true }); });
        }
      }
      function once(list) {
        var seen = {};
        return list.filter(function (x) { var k = [x.attribute, x.decision, x.via, x.flow].join('|'); if (seen[k]) return false; seen[k] = true; return true; });
      }
      var said = {};
      return { state: once(g.state), owner: once(g.owner), maybe: g.maybe.filter(function (x) { var k = x.kind + ' ' + x.name; if (said[k]) return false; said[k] = true; return true; }) };
    }
    function push(n, kind, varName, extra) {
      var t = T.tracked[varName];
      if (kind !== 'page' && !stored(ix, t.entity)) return;
      // Opening a form with a helper the flow has just made stores nothing: it is a wizard's first step, and what
      // has to check the owner and the state is that page's own save button — a trigger of its own, judged there.
      // The rules before counted the helper form as a step, and every wizard became a finding (MXS-173).
      if (kind === 'page' && !stored(ix, t.entity)) {
        notChecked.push({ kind: 'page', name: (extra && extra.page) || 'a page', at: flow.qualifiedName,
          why: 'it opens with a non-persistable helper — a wizard’s form, whose save button is judged on its own' });
        return;
      }
      var s = { node: n.id, flow: flow.qualifiedName, depth: depth, kind: kind, variable: varName, from: t.from, entity: t.entity, how: t.how };
      Object.keys(extra || {}).forEach(function (k) { s[k] = extra[k]; });
      s.guards = guardsAt(n.id, t);
      steps.push(s);
    }
    T.G.nodes.forEach(function (n) {
      if (n.kind !== 'activity' || !D.reachable[n.id] || n.disabled) return;
      var p = n.props || {};
      // `events`: the entity's own before-commit (before-delete) microflows run first — the server's checks
      // before the step takes effect; a commit without events skips them.
      if (n.action === 'ChangeAction' && T.tracked[p.object]) {
        // Self-service: the only thing it writes is the CALLER, into an association of an object the role already
        // reads (adding yourself as an observer). Nobody gains access they did not have; worth knowing, not P1.
        var fs = n.fields || [];
        var selfAssoc = fs.length > 0 && fs.every(function (f) {
          var v = bareVar(f.value);
          return f.association && (USER.test(String(f.value)) || (v && (T.userVars[v] || T.checkVars[v])));
        });
        push(n, 'change', p.object, { members: fs.map(function (f) { return f.name; }), selfAssoc: selfAssoc,
          stored: !!p.commit && p.commit !== 'No', events: p.commit === 'Yes' });
      } else if (n.action === 'CommitAction' && T.tracked[p.object]) {
        push(n, 'commit', p.object, { stored: true, events: p.withEvents !== 'No' });
      } else if (n.action === 'DeleteAction' && T.tracked[p.object]) {
        push(n, 'delete', p.object, { stored: true, events: true });
      } else if (n.action === 'CreateChangeAction' && p.out && T.tracked[p.out] && T.tracked[p.out].how === 'linked') {
        push(n, 'create', p.out, { stored: !!p.commit && p.commit !== 'No', events: p.commit === 'Yes' });
      } else if (n.action === 'ShowFormAction') {
        var shown = (n.fields || []).map(function (f) { return bareVar(f.value); }).filter(function (v) { return v && T.tracked[v]; })[0];
        if (shown) push(n, 'page', shown, { page: n.ref || null, stored: false });
      } else if (n.action === 'MicroflowCallAction' && p.target) {
        var args = {};
        (n.fields || []).forEach(function (f) { var v = bareVar(f.value); if (v && T.tracked[v]) args[f.name] = Object.assign({ user: !!T.userVars[v] }, T.tracked[v]); });
        if (!Object.keys(args).length) return;
        var sub = ix.micro[p.target];
        if (depth > 0 || !sub) { notChecked.push({ kind: 'flow', name: p.target, at: flow.qualifiedName, why: sub ? 'two levels down' : 'not in this model' }); return; }
        var seed2 = {};
        Object.keys(args).forEach(function (k) { seed2[k] = { from: args[k].from, entity: args[k].entity, user: !!args[k].user }; });
        var here = guardsAt(n.id, null);
        steps = steps.concat(stepsOf(ix, sub, seed2, depth + 1, here, notChecked, callers));
      } else if (n.action === 'JavaActionCallAction' && p.target) {
        var java = (n.fields || []).some(function (f) { var v = bareVar(f.value); return v && T.tracked[v]; });
        if (java) notChecked.push({ kind: 'java', name: p.target, at: flow.qualifiedName });
      }
    });
    return steps;
  }

  // A microflow that applies entity access is held by the rules: when every
  // rule the calling roles hold on the entity keeps the rows to the user, or
  // names a state attribute, that is a guard. Without entity access — or for
  // a role with no XPath — it is not.
  function ruleGuard(ix, flow, entityQn, callers) {
    if (!flow.applyEntityAccess || !entityQn || !callers.length) return null;
    var e = ix.entity[entityQn];
    if (!e) return null;
    var restricts = window.MxAccounts && window.MxAccounts.restrictsToUser;
    var owner = true, states = null, xpaths = [];
    var any = callers.every(function (role) {
      var rules = (e.accessRules || []).filter(function (r) { return r && role.moduleRoles.indexOf(r.moduleRole) !== -1; });
      if (!rules.length) return false;
      rules.forEach(function (r) {
        var x = r.xpathConstraint || '';
        if (x) xpaths.push(oneLine(x));
        if (!x || !(restricts ? restricts(x) : USER.test(x))) owner = false;
        var s = x ? xpathStates(ix, entityQn, x) : [];
        states = states === null ? s : states.filter(function (a) { return s.indexOf(a) !== -1; });
      });
      return true;
    });
    if (!any) return null;
    states = states || [];
    if (!owner && !states.length) return null;
    return { owner: owner, states: states, xpaths: uniq(xpaths) };
  }

  // ---------- a step the role may take anyway (rules 5) ----------
  // What a step needs from the access rules, and whether EVERY role that may call the flow already holds it on
  // every row (a rule with no XPath). Then the flow bypasses nothing: the role may do the same from a nanoflow or
  // the console with or without it, so a page's condition in front of it is how the page behaves, not a boundary.
  // The rules before compared the flow with the page alone, and five such flows became findings (MXS-173).
  // opts.anyRows: ignore the XPath and ask only whether the role holds the right at all. The difference is what
  // tells "the role may not do this" (beyond-rules) from "the role may do it, but only to its own" (past-xpath).
  function withinRules(ix, step, callers, opts) {
    if (!callers.length || !ix.entity[step.entity] || step.kind === 'page') return false;
    var anyRows = !!(opts && opts.anyRows);
    var members = uniq((step.members || []).map(shortName));
    function writes(rules, names) {
      if (!names.length) return rules.some(function (r) { return r.defaultAccess === 'rw' || Object.keys(r.attrAccess || {}).some(function (a) { return r.attrAccess[a] === 'rw'; }); });
      return names.every(function (m) {
        return rules.some(function (r) { return (r.attrAccess || {})[m] === 'rw' || (r.assocAccess || {})[m] === 'rw' || r.defaultAccess === 'rw'; });
      });
    }
    return callers.every(function (role) {
      var rules = rulesOf(ix, step.entity, role).filter(function (r) { return anyRows || !r.xpathConstraint; });
      if (!rules.length) return false;
      if (step.kind === 'delete') return rules.some(function (r) { return r.allowDelete; });
      if (step.kind === 'create') return rules.some(function (r) { return r.allowCreate; }) && writes(rules, members);
      return writes(rules, members);
    });
  }
  // Does the role hold the KIND of right the step needs, anywhere on the entity and on any rows? Write means a
  // rule that gives Read, Write on something; delete and create mean the rule's own tick. This is the difference
  // between "the role may not do this at all" and "a microflow is how the application lets it" (MXS-173).
  function holdsKind(ix, step, role) {
    var rules = rulesOf(ix, step.entity, role);
    if (!rules.length) return false;
    if (step.kind === 'delete') return rules.some(function (r) { return r.allowDelete; });
    if (step.kind === 'create') return rules.some(function (r) { return r.allowCreate; });
    return rules.some(function (r) {
      return r.defaultAccess === 'rw' ||
        Object.keys(r.attrAccess || {}).some(function (a) { return r.attrAccess[a] === 'rw'; }) ||
        Object.keys(r.assocAccess || {}).some(function (a) { return r.assocAccess[a] === 'rw'; });
    });
  }

  // The attributes a flow itself sets on each of its objects: a page's condition on one of them is the icon that
  // shows which way the toggle stands, not a check — a pair of images on "X" and "not X" calling the very flow
  // that turns X around. The rules before read both images as conditions protecting X (MXS-173).
  function flipped(r) {
    var out = {};
    r.steps.forEach(function (st) {
      if (st.kind !== 'change' && st.kind !== 'create') return;
      (st.members || []).forEach(function (m) { (out[st.from] = out[st.from] || {})[shortName(m)] = true; });
    });
    return out;
  }

  // ---------- where the flow is called from on a page ----------
  // Every trigger — button, link, a click on a row, an image — on every page
  // and snippet, with the visibility and editability conditions on it and on
  // every container around it.
  function triggersOf(model) {
    var byFlow = {};
    function walk(nodes, owner, kind, conds) {
      (nodes || []).forEach(function (w) {
        if (!w || typeof w !== 'object') return;
        var here = conds.slice();
        if (w.visible) here.push({ on: w.kind === 'button' ? 'button' : (w.kind || 'container'), shown: true, cond: w.visible });
        var own = here.slice();
        if (w.editableIf && Object.keys(w.editableIf).length) own.push({ on: 'button', editable: true, cond: w.editableIf });
        (w.actions || []).forEach(function (a) {
          if (!a || (a.kind !== 'microflow' && a.kind !== 'nanoflow') || !a.flow) return;
          (byFlow[a.flow] = byFlow[a.flow] || []).push({
            page: owner, pageKind: kind, widget: w.name || null, widgetKind: w.kind, caption: w.caption || null,
            calls: a.kind, args: a.args || [], conditions: own
          });
        });
        Object.keys(w).forEach(function (k) {
          if (k === 'actions' || k === 'args' || !Array.isArray(w[k])) return;
          walk(w[k], owner, kind, here);
        });
      });
    }
    (model.pages || []).forEach(function (p) { if (p.structure) walk(p.structure.regions, p.qualifiedName, 'page', []); });
    (model.snippets || []).forEach(function (p) { if (p.structure) walk(p.structure.regions, p.qualifiedName, 'snippet', []); });
    return byFlow;
  }
  // What a condition on a trigger says about the objects the flow is handed:
  // [{ kind: 'state'|'owner', param, attribute?, text }].
  function readCondition(ix, c, trigger, params) {
    var out = [], cond = c.cond || {};
    function paramFor(varName) {
      var a = (trigger.args || []).filter(function (x) { return bareVar(x.value) === varName; })[0];
      return a ? params.filter(function (p) { return p.name === a.name; })[0] || null : null;
    }
    function byAttribute(name) {
      var hits = params.filter(function (p) { return attrOf(ix, p.entity, name); });
      return hits.length === 1 ? hits[0] : null;
    }
    var prefix = c.editable ? 'editable when ' : 'shown when ';
    if (cond.attribute) {
      var attr = shortName(cond.attribute), ent = cond.attribute.slice(0, cond.attribute.length - attr.length - 1);
      var p = (cond.of && paramFor(cond.of.replace(/^\$/, ''))) ||
        params.filter(function (x) { return isA(ix, x.entity, ent) || isA(ix, ent, x.entity); })[0] || null;
      if (p && stored(ix, ent) && isState(ix, ent, attr)) out.push({ kind: 'state', param: p.name, attribute: attr, text: prefix + shortName(ent) + '.' + attr + ' is ' + ((cond.values || []).join(' or ') || 'set') });
      return out;
    }
    if (!cond.expression) return out;
    var refs = refsIn(cond.expression), owner = null;
    refs.forEach(function (r) {
      if (!r.path.length) return;
      var p = paramFor(r.v) || byAttribute(r.path[0]);
      if (!p) return;
      if (stored(ix, p.entity) && isState(ix, p.entity, r.path[0]) && !out.some(function (o) { return o.kind === 'state' && o.attribute === r.path[0]; })) {
        out.push({ kind: 'state', param: p.name, attribute: r.path[0], text: prefix + oneLine(cond.expression) });
      }
      if (!owner) owner = p;
    });
    if (owner && IS_USER.test(cond.expression)) out.push({ kind: 'owner', param: owner.name, text: prefix + oneLine(cond.expression) });
    return out;
  }

  // ---------- page → nanoflow → microflow (rules 5, MXS-173) ----------
  // A button very often calls a NANOFLOW, which calls the microflow that does the work. The nanoflow runs in the
  // browser under the role's own access rules, so it decides nothing — but the condition on the button still says
  // what the page offers, and what has to check it is the microflow behind it. The rules before stopped at the
  // nanoflow, so such a microflow had no trigger at all and nothing about it was ever said: a blind spot the
  // review of 2026-11-01 found. One nanoflow deep; a nanoflow calling a nanoflow is not followed further.
  function expandNanoflowTriggers(ix, byFlow) {
    Object.keys(byFlow).forEach(function (qn) {
      var nf = ix.nano[qn], from = byFlow[qn];
      if (!nf || !from.length) return;
      var G = graphOf(nf);
      if (!G) return;
      var params = {};
      (nf.parameters || []).forEach(function (p) { if (p && p.name) params[p.name] = true; });
      G.nodes.forEach(function (n) {
        var p = n.props || {};
        if (n.kind !== 'activity' || n.action !== 'MicroflowCallAction' || !p.target || n.disabled || !ix.micro[p.target]) return;
        from.forEach(function (tr) {
          if (tr.via) return;
          var args = [];
          (n.fields || []).forEach(function (f) {
            var v = bareVar(f.value);
            if (!v || !params[v]) return;
            var gave = (tr.args || []).filter(function (a) { return a.name === v; })[0];
            if (gave) args.push({ name: f.name, value: gave.value });
          });
          if (!args.length) return;
          var list = byFlow[p.target] = byFlow[p.target] || [];
          if (list.some(function (x) { return x.via === qn && x.page === tr.page && x.widget === tr.widget; })) return;
          list.push({ page: tr.page, pageKind: tr.pageKind, widget: tr.widget, widgetKind: tr.widgetKind, caption: tr.caption,
            calls: 'microflow', via: qn, args: args, conditions: tr.conditions });
        });
      });
    });
  }

  // ---------- the whole check ----------
  // Returns
  //   { flows: { qualifiedName: Result }, list: [Result], findings: [Finding], notes: [Note] }
  //   Result  = { qualifiedName, kind: 'microflow'|'nanoflow', applyEntityAccess, callers: [userRole],
  //               params: [{ name, entity }], triggers: [Trigger], steps: [Step],
  //               verdict: 'state'|'owner'|'both'|'none'|'no-steps'|'rules', stateAttrs: [name],
  //               notChecked: [{ kind: 'flow'|'java'|'rule', name, at, why? }], sameEntity: [{ entity, params }] }
  //   Step    = { node, flow, depth, kind: 'change'|'commit'|'delete'|'create'|'page', variable, from, entity,
  //               members?, page?, stored, guards: { state: [Guard], owner: [Guard] } }
  //   Finding = { kind: 'page-hides'|'bypass-xpath', priority: 'P1'|'P2', flow, text, … }
  // opts: { legacyNames: true } — state names read as the rules before did (see namedState);
  //       { stateUse } — editscope.js's stateUse for this model, when the caller has it already.
  // { legacyHelpers: true } — a helper's error event is no check, as the rules before read it (secrisks.js, withdrawn).
  function analyse(model, opts) {
    var was = legacyNames, wasH = legacyHelpers;
    legacyNames = !!(opts && opts.legacyNames);
    legacyHelpers = !!(opts && opts.legacyHelpers);
    try { return analyseNow(model || {}, opts || {}); } finally { legacyNames = was; legacyHelpers = wasH; }
  }
  function analyseNow(model, opts) {
    var ix = indexModel(model);
    var triggers = triggersOf(model);
    expandNanoflowTriggers(ix, triggers);
    var out = { flows: {}, list: [], findings: [], notes: [], logic: [] };
    // Who sets each state attribute, and how (editscope.js): the difference between a state the role may
    // not reach and a setting it switches itself. Without it, a role's write right on the attribute is a doubt.
    var stateUse = opts.stateUse !== undefined ? opts.stateUse
      : window.MxEditScope && window.MxEditScope.stateUse ? window.MxEditScope.stateUse(model, { legacyNames: legacyNames }) : null;
    var ctx = { model: model, stateUse: stateUse, admins: adminRoles(model), market: {}, triggers: triggers };
    (model.modules || []).forEach(function (m) { if (m && m.fromAppStore) ctx.market[m.name] = true; });

    var bare = [];
    function judge(flow, kind) {
      var params = (flow.parameters || []).filter(function (p) { return p && p.entityQualifiedName && !p.isList; })
        .map(function (p) { return { name: p.name, entity: p.entityQualifiedName }; });
      var callers = callersOf(ix, flow);
      if (!callers.length) return;
      if (!params.length) {
        // A microflow with no object parameter the client calls (2026-12-20, a review of one application on 13 runs):
        // there is no object to follow, so it has no steps and no verdict, and it stays out of flows and list — but a
        // role may still call it that no page offers it to, and one call then works on every row the flow fetches
        // itself. Kept apart for roleWider alone.
        if (kind === 'microflow' && (triggers[flow.qualifiedName] || []).length) bare.push({
          qualifiedName: flow.qualifiedName, name: flow.name, module: flow.module, kind: kind, applyEntityAccess: !!flow.applyEntityAccess,
          callers: callers.map(function (c) { return c.name; }), params: [], triggers: triggers[flow.qualifiedName], steps: [], bare: true });
        return;
      }
      var r = {
        qualifiedName: flow.qualifiedName, name: flow.name, module: flow.module, kind: kind,
        applyEntityAccess: kind === 'microflow' ? !!flow.applyEntityAccess : true,
        callers: callers.map(function (c) { return c.name; }), params: params,
        triggers: triggers[flow.qualifiedName] || [], steps: [], verdict: 'rules', stateAttrs: [], notChecked: [], sameEntity: []
      };
      var byEntity = {};
      params.forEach(function (p) { (byEntity[p.entity] = byEntity[p.entity] || []).push(p.name); });
      Object.keys(byEntity).forEach(function (e) { if (byEntity[e].length > 1) r.sameEntity.push({ entity: e, params: byEntity[e] }); });

      if (kind === 'microflow') {
        var seed = {};
        params.forEach(function (p) { seed[p.name] = { from: p.name, entity: p.entity }; });
        var notChecked = [];
        r.steps = stepsOf(ix, flow, seed, 0, { state: [], owner: [], maybe: [] }, notChecked, callers);
        var seen = {};
        r.notChecked = notChecked.filter(function (n) { var k = n.kind + ' ' + n.name; if (seen[k]) return false; seen[k] = true; return true; });
        r.verdict = verdictOf(r.steps);
        r.stateAttrs = stateAttrsOf(r.steps);
      }
      out.flows[flow.qualifiedName] = r;
      out.list.push(r);
    }
    (model.microflows || []).forEach(function (f) { judge(f, 'microflow'); });
    (model.nanoflows || []).forEach(function (f) { if (!out.flows[f.qualifiedName]) judge(f, 'nanoflow'); });

    out.list.forEach(function (r) {
      // Worth knowing: two objects of one entity, each handed over by its id.
      // Only where a trigger hands the two objects over from the client: a sub-microflow other microflows call
      // gets its parameters built on the server, and nothing lets anyone hand it the same object twice. All seven
      // notes of this kind on the reviewed application were such sub-microflows (MXS-173).
      // Two objects of one entity from the client is no longer said (rules 6, C4): it tells nothing about a missing
      // check, and none of those the review read was real. r.sameEntity still says it, for whoever draws the flow.
      if (!r.triggers.length) return;
      if (r.kind !== 'microflow') return;
      pageHides(ix, r, out.findings, ctx);
      escalationWrite(ix, r, out.findings, ctx);
      roleWider(ix, r, out.notes, ctx);
    });
    bare.forEach(function (r) { roleWider(ix, r, out.notes, ctx); });
    bypassXpath(ix, model, out.findings);
    serviceOps(ix, model, out.findings, ctx);
    out.logic = logicOf(ix, model);
    // Rules 6: the leads the review needed and these checks did not have (N2, N4, N9, N10).
    scopeSet(ix, model, out.findings, ctx);
    accountParam(ix, model, out.findings, ctx);
    authLoose(ix, model, out.findings);
    subCallable(ix, model, out.findings, ctx);
    subRoleExcluded(ix, model, out.findings, ctx);
    rolesUnused(ix, model, out, ctx);
    serviceRolePages(ix, model, out.notes, ctx);
    var said = {};
    out.findings = out.findings.filter(function (f) { if (said[f.text]) return false; said[f.text] = true; return true; });
    // MXS-391: every guard lead says how the browser reaches the flow and whether each role can hand it its objects.
    var GUARD = { 'page-hides': 1, 'bypass-xpath': 1, 'escalation-write': 1, 'scope-set': 1, 'account-param': 1, 'auth-loose': 1, 'sub-callable': 1, 'role-wider': 1, 'sub-role-excluded': 1 };
    out.findings.concat(out.notes).forEach(function (f) {
      if (!f || !GUARD[f.kind] || !f.flow) return;
      f.facts = accessFacts(ix, model, f.flow, f.roles || plainCallers(ix, ix.micro[f.flow] || ix.nano[f.flow] || {}, ctx), ctx).concat(f.facts || []);
    });
    var order = { P1: 0, P2: 1, P3: 2 };
    out.findings.sort(function (a, b) { return order[a.priority] - order[b.priority] || a.kind.localeCompare(b.kind) || a.flow.localeCompare(b.flow); });
    return out;
  }

  // ---------- what the server checks before a step takes effect ----------
  // The before-commit (before-delete) microflows of the entity and of every entity it specializes. One that
  // can refuse (it returns a Boolean, or raises an error on false) and reads one of `attrs` of the object it
  // is handed in a decision — or the signed-in user, for an owner — or hands the object to a microflow, a
  // rule or a Java action, may stop the step: a doubt. One MxScout cannot read is a doubt as well. One that
  // cannot refuse, or reads none of them, is said as evidence that it does not.
  // → { doubts: [{ microflow, why }], clear: [microflow] }
  function serverChecksIn(ix, entityQn, type, attrs, owner) {
    var out = { doubts: [], clear: [] }, seen = {}, e = ix.entity[entityQn];
    attrs = attrs || [];
    while (e && !seen[e.qualifiedName]) {
      seen[e.qualifiedName] = true;
      (e.events || []).forEach(function (ev) {
        if (!ev || ev.moment !== 'before' || ev.type !== type || !ev.microflow) return;
        var mf = ix.micro[ev.microflow];
        if (!mf) { out.doubts.push({ microflow: ev.microflow, why: 'runs before every ' + type + ' and is not in this model, so what it checks is not known' }); return; }
        var refuses = ev.raiseErrorOnFalse || /^Boolean$/i.test(String(mf.returnType || ''));
        if (!refuses) { out.clear.push(ev.microflow); return; }
        var G = graphOf(mf);
        if (!G) { out.doubts.push({ microflow: ev.microflow, why: 'runs before every ' + type + ', may refuse it, and MxScout cannot read it (no drawing)' }); return; }
        // One whose every end event answers the literal true, with no error event anywhere, cannot refuse
        // anything — a logger, a translation handler. The rules before read it as "may refuse it" (MXS-173).
        var ends = G.nodes.filter(function (n) { return n.kind === 'end' && !n.disabled; });
        if (ends.length && !G.nodes.some(function (n) { return n.kind === 'errorEvent'; }) &&
          ends.every(function (n) { return /^\s*true\s*(\(\s*\))?\s*$/i.test(String(n.returnValue || '')); })) { out.clear.push(ev.microflow); return; }
        var params = (mf.parameters || []).filter(function (p) { return p && p.entityQualifiedName && !p.isList; }).map(function (p) { return p.name; });
        var handed = function (fields) { return (fields || []).some(function (a) { return params.indexOf(bareVar(a.value)) !== -1; }); };
        var why = null;
        G.nodes.forEach(function (n) {
          if (why || n.disabled) return;
          if (n.kind === 'decision') {
            if (n.rule && handed(n.ruleArgs)) { why = 'hands the object to the rule ' + n.rule; return; }
            var refs = refsIn(n.expression || '');
            var hit = refs.filter(function (r) { return params.indexOf(r.v) !== -1 && r.path.length && attrs.indexOf(r.path[0]) !== -1; })[0];
            if (hit) why = 'reads ' + hit.path[0] + ' (' + oneLine(n.expression) + ')';
            else if (owner && USER.test(n.expression || '') && refs.some(function (r) { return params.indexOf(r.v) !== -1; })) why = 'compares the object with the signed-in user (' + oneLine(n.expression) + ')';
          } else if (n.kind === 'activity' && (n.action === 'MicroflowCallAction' || n.action === 'JavaActionCallAction') && n.props && n.props.target && handed(n.fields)) {
            why = 'hands the object to ' + n.props.target + ', which MxScout does not follow here';
          }
        });
        if (why) out.doubts.push({ microflow: ev.microflow, why: 'runs before every ' + type + ', may refuse it, and ' + why });
        else out.clear.push(ev.microflow);
      });
      e = e.generalization ? ix.entity[e.generalization] : null;
    }
    return out;
  }
  var ixCache = typeof WeakMap === 'function' ? new WeakMap() : null;
  function serverChecks(model, entityQn, type, attrs, owner) {
    var ix = ixCache && model && typeof model === 'object' ? ixCache.get(model) : null;
    if (!ix) { ix = indexModel(model || {}); if (ixCache && model && typeof model === 'object') ixCache.set(model, ix); }
    return serverChecksIn(ix, entityQn, type, attrs, owner);
  }

  // ---------- how strong a page-hides finding is ----------
  // A condition on a page is a hint, not proof: it says what the page offers, not what the role may not do.
  // A finding is CONFIRMED only when at least one of its conditions is a state the role cannot simply set
  // itself (typed, enumeration or boolean, and read-only for the role or changed only behind a check of its
  // own value) or an owner the role can read past, and a step on that object is unchecked with nothing in
  // front of it that MxScout cannot read — no rule, Java action or flow beyond what it follows, no
  // before-commit or before-delete microflow that may refuse it. Anything less is TO VERIFY: the doubts say
  // what to look at. Nothing here makes a finding go away; it says how sure it is.
  function roleObjects(ix, names) {
    return (names || []).map(function (n) {
      return ix.userRoles.filter(function (r) { return r.name === n; })[0] || { name: n, moduleRoles: [n] };
    });
  }
  function rulesOf(ix, entityQn, role) {
    var out = [], seen = {}, e = ix.entity[entityQn];
    while (e && !seen[e.qualifiedName]) {
      seen[e.qualifiedName] = true;
      (e.accessRules || []).forEach(function (r) { if (r && role.moduleRoles.indexOf(r.moduleRole) !== -1) out.push(r); });
      e = e.generalization ? ix.entity[e.generalization] : null;
    }
    return out;
  }
  function useOfState(ctx, role, entityQn, attr, ix) {
    var su = ctx.stateUse && ctx.stateUse[role.name];
    if (!su) return null;
    var seen = {}, e = entityQn;
    while (e && !seen[e]) {
      seen[e] = true;
      if (su[e] && su[e][attr]) return su[e][attr];
      e = ix.entity[e] ? ix.entity[e].generalization : null;
    }
    return null;
  }
  // Another trigger of the same microflow that offers it to `role` with the object `c.param` stands for, and
  // without the condition c — on a page the role may open, not hidden from it by a role condition. A snippet's
  // trigger counts only through the pages that place it, which this does not follow: it is no other way in.
  function elsewhere(ix, r, f, c, role) {
    var hit = null;
    r.triggers.forEach(function (tr) {
      if (hit || [tr.page, tr.widget || tr.caption, r.qualifiedName].join(' ') === f.triggerKey) return;
      var pg = tr.pageKind === 'page' ? ix.page[tr.page] : null;
      if (!pg || !(pg.allowedModuleRoles || []).some(function (mr) { return role.moduleRoles.indexOf(mr) !== -1; })) return;
      if (!(tr.args || []).some(function (a) { return a.name === c.param; })) return;
      if (tr.conditions.some(function (x) { var rs = x.cond && x.cond.roles; return rs && rs.length && !rs.some(function (mr) { return role.moduleRoles.indexOf(mr) !== -1; }); })) return;
      var same = tr.conditions.some(function (x) {
        return readCondition(ix, x, tr, r.params).some(function (y) { return y.param === c.param && y.kind === c.kind && (c.kind === 'owner' || y.attribute === c.attribute); });
      });
      if (!same) hit = 'is offered ' + r.qualifiedName + ' by “' + (tr.caption || tr.widget || tr.widgetKind) + '” on ' + tr.page + ' with no such condition';
    });
    return hit;
  }
  // The same change, on a form: every step left unchecked only changes (and commits) members `role` edits
  // somewhere with no state condition at all (editscope.js stateUse, open).
  function sameWrite(ctx, ix, steps, role) {
    if (!steps.length || !steps.every(function (st) { return st.kind === 'change' || st.kind === 'commit'; })) return null;
    var members = [], ent = null;
    steps.forEach(function (st) { if (st.kind === 'change') { ent = st.entity; (st.members || []).forEach(function (m) { m = shortName(m); if (members.indexOf(m) === -1) members.push(m); }); } });
    if (!members.length) return null;
    var at = [];
    var all = members.every(function (m) { var u = useOfState(ctx, role, ent, m, ix); if (u && u.open) { if (u.openAt) at.push(m + ' ' + u.openAt); return true; } return false; });
    return all ? 'changes ' + andList(members) + ' itself, in every state (' + at.join('; ') + ')' : null;
  }
  function assess(ix, r, f, ctx) {
    var roles = roleObjects(ix, r.callers), restricts = window.MxAccounts && window.MxAccounts.restrictsToUser;
    var who = andList(roles.map(function (x) { return '"' + x.name + '"'; }));
    var judged = f.conditions.map(function (c) {
      var p = r.params.filter(function (x) { return x.name === c.param; })[0] || {}, pe = p.entity, own = [], ev = [];
      if (roles.length && roles.every(function (role) { return !rulesOf(ix, pe, role).length; })) own.push('None of ' + who + ' holds an access rule on ' + shortName(pe) + ': the object reaches the flow only where something else hands it over.');
      if (c.kind === 'state') {
        var kind = stateKind(ix, pe, c.attribute), a = attrOf(ix, pe, c.attribute);
        if (kind === 'named') own.push(c.attribute + ' is ' + (a && a.type ? 'a ' + a.type + ' attribute' : 'an attribute') + ' that only its name marks as a state — a hint, not a state the model shows anyone protecting.');
        else ev.push(c.attribute + ' is ' + (a && a.type === 'Boolean' ? 'a boolean' : 'an enumeration') + ' of ' + shortName(pe) + '.');
        var readOnly = [];
        roles.forEach(function (role) {
          var writable = rulesOf(ix, pe, role).some(function (x) { return (x.attrAccess || {})[c.attribute] === 'rw'; });
          if (!writable) { readOnly.push(role.name); return; }
          var u = useOfState(ctx, role, pe, c.attribute, ix);
          if (!u) own.push('"' + role.name + '" may write ' + c.attribute + ' by its access rule, and where it changes it was not followed.');
          else if (u.free) { own.push('"' + role.name + '" sets ' + c.attribute + ' itself' + (u.where ? ' (' + u.where + ')' : '') + ' with no condition on its value, so the page’s condition is how the form behaves, not a state the role may not reach.'); }
          else if (!u.places) own.push('"' + role.name + '" may write ' + c.attribute + ' by its access rule and nothing it reaches changes it: whether ' + c.attribute + ' is a state it must not reach or a setting it may change, the model does not say.');
          else ev.push('"' + role.name + '" changes ' + c.attribute + ' only behind a check of its value' + (u.where ? ' (' + u.where + ')' : '') + '.');
        });
        if (readOnly.length) ev.push(c.attribute + ' is read-only for ' + andList(readOnly.map(function (x) { return '"' + x + '"'; })) + ': only the server sets it.');
        if (!r.applyEntityAccess && roles.length && roles.every(function (role) {
          var rules = rulesOf(ix, pe, role);
          return rules.length && rules.every(function (x) { return x.xpathConstraint && xpathStates(ix, pe, x.xpathConstraint).indexOf(c.attribute) !== -1; });
        })) own.push('Every access rule of ' + who + ' on ' + shortName(pe) + ' names ' + c.attribute + ' in its XPath: an object in another state may not reach the flow at all — confirm it in the running application.');
      } else {
        var keeps = roles.length && roles.every(function (role) {
          var rules = rulesOf(ix, pe, role);
          return rules.length && rules.every(function (x) { return x.xpathConstraint && (restricts ? restricts(x.xpathConstraint) : USER.test(x.xpathConstraint)); });
        });
        if (keeps) own.push('Every access rule of ' + who + ' on ' + shortName(pe) + ' keeps it to the signed-in user: somebody else’s object may not reach the flow at all — confirm it in the running application.');
        else ev.push(who + (roles.length > 1 ? ' read ' : ' reads ') + shortName(pe) + ' beyond their own, so another person’s object can be handed to it.');
      }
      // The steps this condition leaves unchecked, and which of them nothing unknown stands in front of.
      var open = (r.open || r.steps).filter(function (st) {
        if (st.from !== c.param) return false;
        return c.kind === 'owner' ? !st.guards.owner.length : !st.guards.state.some(function (g) { return g.attribute === c.attribute; });
      });
      var certain = [];
      open.forEach(function (st) {
        var d = [];
        (st.guards.maybe || []).forEach(function (m) {
          if (m.kind === 'attribute') {
            d.push('A decision in front of “' + stepWord(st) + '” reads ' + m.name + ' of the very object' + (m.why ? ' (' + m.why + ')' : '') +
              ': the flow does look at it, at another attribute than the page names — look at whether that is the same check.');
            return;
          }
          d.push((m.kind === 'rule' ? 'The rule ' : m.kind === 'java' ? 'The Java action ' : 'The microflow ') + m.name + ' stands in front of “' + stepWord(st) + '” and MxScout cannot read what it checks' + (m.why ? ' (' + m.why + ')' : '') + '.');
        });
        if (st.stored && st.events) {
          var sc = serverChecksIn(ix, st.entity, st.kind === 'delete' ? 'delete' : 'commit', isA(ix, st.entity, pe) && c.kind === 'state' ? [c.attribute] : [], c.kind === 'owner');
          sc.doubts.forEach(function (x) { d.push(x.microflow + ' ' + x.why + '.'); });
        }
        if (d.length) own = own.concat(d); else certain.push(st);
      });
      // The same operation for the same role, elsewhere. Every entry is weighed together, not one by one: the
      // same microflow from another trigger, on a page the role may open, handed the same object with no such
      // condition — or the same change on a form the role edits in every state (editscope.js, open). For a
      // role that has one, this page's condition is how this page behaves, not a rule the role is kept to.
      var rest = roles.filter(function (role) {
        var alt = elsewhere(ix, r, f, c, role);
        if (alt) { (c.alt = c.alt || []).push('"' + role.name + '" ' + alt); return false; }
        var same = sameWrite(ctx, ix, certain, role);
        if (same) { (c.alt = c.alt || []).push('"' + role.name + '" ' + same); return false; }
        return true;
      });
      if (roles.length && !rest.length) own.push('The same is offered without this condition: ' + c.alt.join('; ') + '. So “' + c.text + '” is how ' + f.page + ' behaves, not a rule the role is kept to — unless that other way in is itself reached only in that state: confirm how it is reached.');
      else if (rest.length < roles.length) ev.push('For ' + andList(rest.map(function (x) { return '"' + x.name + '"'; })) + ' nothing else offers it without the condition (' + c.alt.join('; ') + ').');
      return { c: c, doubts: uniq(own), evidence: ev, certain: certain, open: open, rest: rest };
    });
    var solid = judged.filter(function (j) { return !j.doubts.length && j.certain.length; });
    f.confidence = solid.length ? 'confirmed' : 'suspected';
    var steps = [];
    solid.forEach(function (j) { j.certain.forEach(function (st) { if (steps.indexOf(st) === -1) steps.push(st); }); });
    // Whether anything is STORED is read from every step the condition leaves unchecked, not only from those
    // nothing unknown stands in front of: a create that commits, and a commit in a helper one level down, store
    // just as a change does, and the rules before said "Nothing is stored" of both (MXS-173).
    var left = [];
    judged.forEach(function (j) { (j.open || []).forEach(function (st) { if (left.indexOf(st) === -1) left.push(st); }); });
    f.stored = steps.some(function (st) { return st.stored; }) || left.some(function (st) { return st.stored; });
    // Self-service: every step left unchecked only puts the CALLER into an association of an object the role
    // already reads. Nobody reaches data they could not reach before — worth knowing, never a finding's level.
    f.selfService = left.length > 0 && left.every(function (st) { return st.selfAssoc; });
    f.priority = f.selfService ? 'P3' : f.confidence === 'confirmed' && f.stored ? 'P1' : 'P2';
    f.doubts = f.confidence === 'confirmed' ? [] : uniq([].concat.apply([], judged.map(function (j) { return j.doubts; })));
    if (f.confidence === 'suspected' && !f.doubts.length) f.doubts.push('Every step it takes on the object is checked once MxScout follows it — what is left unchecked is not shown.');
    f.evidence = f.confidence === 'confirmed' ? uniq([].concat.apply([], solid.map(function (j) { return j.evidence; })).concat([
      'Unchecked, with nothing in front of it MxScout cannot read: ' + andList(uniq(steps.map(stepWord))) + '.'])) : [];
    if (f.confidence === 'confirmed') {
      var j0 = solid[0];
      var noun = shortName((r.params.filter(function (x) { return x.name === j0.c.param; })[0] || {}).entity);
      f.scenario = andList(j0.rest.map(function (x) { return '"' + x.name + '"'; })) + ' may call ' + r.qualifiedName + ' from the browser with ' + (/^[aeiou]/i.test(noun) ? 'an ' : 'a ') + noun +
        ' the page does not offer it for (' + j0.c.text + ' does not hold)' + ', and it ' + andList(uniq(j0.certain.map(stepWord))) + '.';
      f.impact = f.stored ? 'The change is stored: the object leaves the state the page keeps it in, and nothing in the model undoes it.' : 'Nothing is stored: the object changes in memory or opens on a page the role should not get to with it.';
    }
  }
  function verdictOf(steps) {
    if (!steps.length) return 'no-steps';
    var state = steps.every(function (s) { return s.guards.state.length; });
    var owner = steps.every(function (s) { return s.guards.owner.length; });
    return state && owner ? 'both' : state ? 'state' : owner ? 'owner' : 'none';
  }
  // The state attributes that stand in front of EVERY step.
  function stateAttrsOf(steps) {
    if (!steps.length) return [];
    var first = uniq(steps[0].guards.state.map(function (g) { return g.attribute; }));
    return first.filter(function (a) { return steps.every(function (s) { return s.guards.state.some(function (g) { return g.attribute === a; }); }); });
  }

  var VERDICT_TEXT = {
    both: 'checks the state of the object and its owner',
    state: 'checks the state of the object, not its owner',
    owner: 'checks the owner, not the state of the object',
    none: 'checks neither the state of the object nor its owner',
    'no-steps': 'does nothing to the object it is given',
    rules: 'runs in the browser, under the role’s access rules'
  };

  // ---------- what a flow stores (rules 6, C2.2) ----------
  // Does the flow, or any flow it calls (followed to the end), store or send anything: a commit, a delete, a change or
  // a create that commits, a call out (REST, web service, external) or a Java action (which may do either)? A flow
  // that only opens a page or changes in memory gives nobody anything a page condition was keeping back.
  var storeCache = typeof WeakMap === 'function' ? new WeakMap() : null;
  var STORES = { CommitAction: true, DeleteAction: true, RestCallAction: true, RestOperationCallAction: true, CallWebServiceAction: true, CallExternalAction: true, JavaActionCallAction: true, ExportXmlAction: false };
  function storesDeep(ix, qn) {
    var memo = storeCache && storeCache.get(ix);
    if (!memo) { memo = {}; if (storeCache) storeCache.set(ix, memo); }
    function go(q, depth) {
      if (q in memo) return memo[q];
      memo[q] = false; // a call cycle stores nothing more than its other steps
      var f = ix.micro[q];
      if (!f) return (memo[q] = !ix.nano[q]); // a flow not in this model: it may
      var g = f.graph;
      if (!g || !g.nodes) { var A = f.activity || {}; return (memo[q] = !!(A.commitCount || (A.deletes || []).length || A.restCalls || (A.javaActions || []).length)); }
      var yes = g.nodes.some(function (n) {
        if (n.disabled || n.kind !== 'activity') return false;
        var P = n.props || {};
        if (STORES[n.action]) return true;
        if ((n.action === 'ChangeAction' || n.action === 'CreateChangeAction') && P.commit && P.commit !== 'No') return true;
        if (n.action === 'MicroflowCallAction' && P.target && depth < 12) return go(P.target, depth + 1);
        return false;
      });
      return (memo[q] = yes);
    }
    return go(qn, 0);
  }
  // The attributes the decisions of a flow read, and of the flows it calls FIRST — before its first step that
  // stores anything, in the order of the drawing (one level down): { attribute: true }.
  function decidedAttrs(ix, qn) {
    var out = {}, seen = {};
    function scan(q, depth) {
      var f = ix.micro[q] || ix.nano[q];
      if (!f || seen[q] || !f.graph) return;
      seen[q] = true;
      var storing = false;
      (f.graph.nodes || []).forEach(function (n) {
        if (n.disabled) return;
        var P = n.props || {};
        // A decision that cannot come out both ways reads nothing that decides.
        if (n.kind === 'decision' && tautology(n.expression)) return;
        if (n.kind === 'decision' || (n.kind === 'activity' && n.action === 'RetrieveAction')) refsIn(String(n.expression || '') + ' ' + String(P.xpath || '')).forEach(function (r) { r.path.forEach(function (a) { out[shortName(a)] = true; }); });
        if (depth < 1 && !storing && n.kind === 'activity' && n.action === 'MicroflowCallAction' && P.target) scan(P.target, depth + 1);
        if (n.kind === 'activity' && (n.action === 'CommitAction' || n.action === 'DeleteAction' || ((n.action === 'ChangeAction' || n.action === 'CreateChangeAction') && P.commit && P.commit !== 'No'))) storing = true;
      });
    }
    scan(qn, 0);
    return out;
  }
  // The step is one the role may already take by a rule of its own on the same rows it can read (C1's test): the
  // flow gives it nothing (rules 6, C2.5).
  // A commit carries no members of its own: what it stores is what the flow changed on the same object before it.
  function allowedHere(ix, st, role, all) {
    var rules = rulesOf(ix, st.entity, role);
    if (!rules.length || !holdsKind(ix, st, role)) return false;
    var members = uniq((st.members || []).map(shortName));
    if (st.kind === 'commit') (all || []).forEach(function (x) { if (x !== st && x.kind === 'change' && x.variable === st.variable) (x.members || []).forEach(function (m) { if (members.indexOf(shortName(m)) === -1) members.push(shortName(m)); }); });
    if (st.kind === 'commit' && !members.length) return false;
    var probe = st.kind === 'commit' ? Object.assign({}, st, { kind: 'change' }) : st;
    if (!givesStep(probe, rules, members).length) return false;
    var reads = rules.filter(function (x) { return window.MxAccessUse && window.MxAccessUse.grantsRead ? window.MxAccessUse.grantsRead(x) : true; });
    return !readsMore(probe, rules, reads, members);
  }

  // MXS-391: does the flow check the CALLER before it stores? A decision of its own drawing that compares the object it
  // was handed (its owner, status or anything reached from it) with the signed-in user — $currentUser, or an account
  // fetched by it — standing on every path to every step that stores, with a branch that stores nothing. That is a
  // check of who calls, not of what the page shows, and hiding the button protects nothing on top of it (Karol,
  // 2026-12-12: six of six page-hides leads refuted in a live attack had one). A decision that only tests that fields
  // are filled names no user: validation, not protection. A decision that compares the object with the caller's TEAM
  // (a value fetched from the account by association, or an XPath narrowed to the user) protects only the objects of
  // the teams the caller is not in: it stays a lead, with that fact. → { owner: decision text } | { team: text } | null
  // The signed-in user itself on one side of = or != (not a path from it, which is its team or another link).
  var CMP_USER = /!?=\s*'?(?:\[%CurrentUser%\]|\$currentUser)(?![\w\/])|(?:\[%CurrentUser%\]|\$currentUser)(?![\w\/])'?\s*!?=/i;
  function callerCheck(ix, r) {
    var flow = ix.micro[r.qualifiedName];
    if (!flow) return null;
    var seed = {};
    (r.params || []).forEach(function (p) { seed[p.name] = { from: p.name, entity: p.entity }; });
    var T = trace(ix, flow, seed);
    if (!T.G) return null;
    var D = decisionsOf(T.G);
    var teamVars = {};
    T.G.nodes.forEach(function (n) {
      var P = n.props || {};
      if (n.kind === 'activity' && n.action === 'RetrieveAction' && P.out && P.source === 'By association' && (T.userVars[P.from] || USER.test(String(P.from || '')))) teamVars[P.out] = true;
    });
    var storing = T.G.nodes.filter(function (n) {
      if (n.disabled || n.kind !== 'activity' || !D.reachable[n.id]) return false;
      var P = n.props || {};
      if (n.action === 'CommitAction' || n.action === 'DeleteAction') return true;
      if ((n.action === 'ChangeAction' || n.action === 'CreateChangeAction') && P.commit && P.commit !== 'No') return true;
      return n.action === 'MicroflowCallAction' && P.target && storesDeep(ix, P.target);
    }).map(function (n) { return n.id; });
    if (!storing.length) return null;
    var out = null;
    D.list.forEach(function (d) {
      if (d.node.disabled || d.node.rule) return;
      var text = String(d.node.expression || '');
      if (!text || tautology(text)) return;
      var refs = refsIn(text);
      if (!refs.some(function (x) { return T.tracked[x.v]; })) return;
      var owner = CMP_USER.test(text) || refs.some(function (x) { return T.userVars[x.v] && !x.path.length; });
      var team = !owner && (USER.test(text) || refs.some(function (x) { return teamVars[x.v] || T.checkVars[x.v] || T.userVars[x.v]; }));
      if (!owner && !team) return;
      if (storing.some(function (id) { return d.without[id]; })) return;
      if (!d.branches.some(function (b) { return !storing.some(function (id) { return b[id]; }); })) return;
      if (owner) out = { owner: oneLine(text) };
      else if (!out) out = { team: oneLine(text) };
    });
    return out;
  }

  function pageHides(ix, r, findings, ctx) {
    var seen = {}, mine = [];
    var callers = roleObjects(ix, r.callers), flips = flipped(r);
    // Rules 6 (C2): a lead, and none at all when the flow stores and sends nothing (C2.2), or when every role that may
    // call it administers the application (C2.3).
    var admins = (ctx && ctx.admins) || {};
    if (!callers.some(function (c) { return !admins[c.name]; })) { r.open = []; return; }
    if (!storesDeep(ix, r.qualifiedName)) { r.open = []; return; }
    var cc = callerCheck(ix, r);
    if (cc && cc.owner) { r.open = []; return; }
    var decided = decidedAttrs(ix, r.qualifiedName);
    var plain = callers.filter(function (c) { return !admins[c.name]; });
    // A handler that only commits what the client typed — an on-change or a validation flow that sets no value
    // of its own and only commits the object it was handed — stores a value the entity's own write rules already
    // decide. The page's condition in front of it is which widget is on the form (MXS-173: three such risks).
    if (r.steps.length && r.steps.every(function (st) { return st.kind === 'commit'; })) { r.open = []; return; }
    // A wizard: the flow makes a helper linked to the object and opens the form on it. Neither the create nor
    // that form is a step on the object the page hid the button for — the save button of THAT page is a trigger
    // of its own, and the owner and the state are checked there (MXS-173: five such risks, helpers persistable).
    // Opening a page with the object the caller handed over is still a step: that is how somebody sees it.
    var shown = {}, made = {};
    r.steps.forEach(function (st) {
      if (st.kind === 'page' && st.variable) shown[st.variable] = true;
      if (st.kind === 'create' && st.variable) made[st.variable] = true;
    });
    // Only the steps the flow takes BEYOND what every calling role may do anyway: the rest the role reaches
    // without this flow — on the rows its own rule lets it reach — so a page's condition protects nothing.
    r.open = r.steps.filter(function (st) {
      if (st.kind === 'create' && shown[st.variable]) return false;
      if (st.kind === 'page' && made[st.variable]) return false;
      // Full rights, on EVERY row: a rule behind an XPath keeps the role to its own, and what it may do to its
      // own object in a state the page does not offer is still something the page is the only thing stopping.
      return !withinRules(ix, st, callers);
    });
    // A toggle's two icons: on ONE page, two widgets of the same flow whose conditions on the same BOOLEAN
    // attribute are each other's opposite — "Pinned" and "not Pinned" — while the flow turns that attribute
    // around. Two buttons on two pages, or two values of an enumeration, are two conditions, not a toggle.
    var alsoOn = {};
    r.triggers.forEach(function (tr) {
      tr.conditions.forEach(function (c) {
        readCondition(ix, c, tr, r.params).forEach(function (x) {
          if (x.kind !== 'state') return;
          var p = r.params.filter(function (y) { return y.name === x.param; })[0];
          var a2 = p ? attrOf(ix, p.entity, x.attribute) : null;
          if (!a2 || a2.type !== 'Boolean') return;
          var k = tr.page + ' ' + x.param + '/' + x.attribute;
          (alsoOn[k] = alsoOn[k] || []).push(x.text);
        });
      });
    });
    // Each other's opposite: of the texts on one attribute, one says "not" (or false) and another does not.
    function opposed(texts) {
      var no = texts.filter(function (t) { return /\bnot\s*\(|=\s*false|\bis false\b/i.test(t); });
      return no.length > 0 && no.length < texts.length;
    }
    r.triggers.forEach(function (tr) {
      var conds = [], texts = {};
      tr.conditions.forEach(function (c) {
        readCondition(ix, c, tr, r.params).forEach(function (x) { if (!texts[x.kind + x.text]) { texts[x.kind + x.text] = true; conds.push(x); } });
      });
      conds = conds.filter(function (c) {
        if (c.kind !== 'state' || !(flips[c.param] || {})[c.attribute]) return true;
        var texts = uniq(alsoOn[tr.page + ' ' + c.param + '/' + c.attribute] || []);
        return !(texts.length >= 2 && opposed(texts));
      });
      if (!conds.length) return;
      var missing = conds.filter(function (c) {
        var steps = r.open.filter(function (s) { return s.from === c.param; });
        if (!steps.length) return false;
        if (c.kind === 'owner') return !steps.every(function (s) { return s.guards.owner.length; });
        // A decision of the flow (or of one it calls first) reads the very attribute the page's condition reads:
        // the author does look at it, wherever the decision stands (rules 6, C2.4).
        if (decided[c.attribute] === true) return false;
        return !steps.every(function (s) { return s.guards.state.some(function (g) { return g.attribute === c.attribute; }); });
      });
      if (!missing.length) return;
      var params = uniq(missing.map(function (c) { return c.param; }));
      var steps = r.open.filter(function (s) { return params.indexOf(s.from) !== -1; });
      var stored = steps.some(function (s) { return s.stored; });
      // Every stored step is one each calling role may already take by its own rule, on the rows it reads (C2.5).
      // Only a change, commit or delete of the very object the caller handed over: a new object made for it (a create)
      // is nothing the role could have changed before, so it never counts as allowed anyway.
      var storedSteps = steps.filter(function (s) { return s.stored; });
      // Round 2: never when what is stored sets a scope association (the N1/N2 set — an association an access rule
      // keeps rows to the signed-in user by): pointing it elsewhere moves rows into somebody's scope, which the role's
      // write right on the member alone does not make harmless.
      if (ctx && !ctx.scope) ctx.scope = window.MxAccessUse && window.MxAccessUse.scopeAssocs && ctx.model ? window.MxAccessUse.scopeAssocs(ctx.model) : {};
      var scopeSet = (ctx && ctx.scope) || {};
      var setsScope = storedSteps.some(function (st) {
        var ms = (st.members || []).slice();
        if (st.kind === 'commit') (r.steps || []).forEach(function (x) { if (x !== st && x.kind === 'change' && x.variable === st.variable) ms = ms.concat(x.members || []); });
        return ms.some(function (m) { return scopeSet[shortName(m)]; });
      });
      var plainChange = !setsScope && storedSteps.every(function (s) { return s.kind !== 'create' && s.how === 'parameter'; });
      if (storedSteps.length && plainChange && storedSteps.every(function (st) { return plain.every(function (role) { return allowedHere(ix, st, role, r.steps); }); })) return;
      var key = [tr.page, tr.widget || tr.caption, r.qualifiedName].join(' ');
      if (seen[key]) {
        missing.forEach(function (c) { if (!seen[key].conditions.some(function (x) { return x.text === c.text; })) seen[key].conditions.push(c); });
        if (stored) seen[key].priority = 'P1';
        seen[key].text = pageHidesText(seen[key], r);
        return;
      }
      var what = uniq(steps.map(stepWord));
      var f = {
        kind: 'page-hides', priority: stored ? 'P1' : 'P2', flow: r.qualifiedName, page: tr.page, pageKind: tr.pageKind,
        trigger: tr.caption || tr.widget || tr.widgetKind, widget: tr.widget, conditions: missing, verdict: r.verdict, triggerKey: key,
        steps: what, notChecked: r.notChecked, caption: tr.caption, widgetKind: tr.widgetKind
      };
      f.text = pageHidesText(f, r);
      seen[key] = f;
      findings.push(f);
      mine.push(f);
    });
    mine.forEach(function (f) {
      assess(ix, r, f, ctx || {});
      if (cc && cc.team) f.facts = ['Before it stores, ' + r.qualifiedName + ' compares the object with the caller’s team (' + cc.team + '): that protects the objects of teams the caller is not in, not those of its own team.'];
    });
  }
  function pageHidesText(f, r) {
    var what = f.steps.length > 4 ? f.steps.slice(0, 4).concat([(f.steps.length - 4) + ' more step' + (f.steps.length - 4 === 1 ? '' : 's')]) : f.steps;
    var kind = f.widgetKind || 'trigger';
    return (f.caption ? '“' + f.caption + '”' : (/^[aeiou]/i.test(kind) ? 'An ' : 'A ') + kind) + ' on ' + f.pageKind + ' ' + f.page + ' is ' +
      f.conditions.map(function (c) { return c.text; }).join('; ') + ' — ' + r.qualifiedName + ' ' + VERDICT_TEXT[r.verdict] +
      ' before it ' + andList(what) + '. Called from anywhere else — the browser’s console — it works on any object the role can read.';
  }
  function stepWord(s) {
    var obj = '$' + s.variable + (s.variable !== s.from && s.entity ? ' (' + shortName(s.entity) + ')' : '');
    if (s.kind === 'change') return 'changes ' + obj + (s.stored ? ' and commits' : '');
    if (s.kind === 'commit') return 'commits ' + obj;
    if (s.kind === 'delete') return 'deletes ' + obj;
    if (s.kind === 'create') return 'creates ' + obj + ' linked to it' + (s.stored ? ' and commits' : '');
    return 'opens ' + (s.page ? shortName(s.page) : 'a page') + ' with ' + obj;
  }
  function andList(list) { return list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1] : (list[0] || ''); }

  // A microflow without entity access, which a role may call, that fetches an
  // entity with no XPath while that role's every rule on it has one. CONFIRMED when the model shows where the
  // rows go — returned to the caller, shown on a page, changed and committed, deleted — P1; TO VERIFY, P2,
  // when it does not: a flow that only counts or looks something up keeps the rows to itself.
  function bypassXpath(ix, model, findings) {
    (model.microflows || []).forEach(function (flow) {
      if (flow.applyEntityAccess || !flow.graph || !flow.graph.nodes) return;
      var callers = callersOf(ix, flow);
      if (!callers.length) return;
      flow.graph.nodes.forEach(function (n) {
        var p = n.props || {};
        if (n.kind !== 'activity' || n.action !== 'RetrieveAction' || p.source !== 'From database' || p.xpath || !p.entity || n.disabled) return;
        var e = ix.entity[p.entity];
        if (!e) return;
        var roles = [], xpaths = [];
        callers.forEach(function (role) {
          var rules = (e.accessRules || []).filter(function (r) { return r && role.moduleRoles.indexOf(r.moduleRole) !== -1; });
          if (!rules.length || !rules.every(function (r) { return r.xpathConstraint; })) return;
          roles.push(role.name);
          rules.forEach(function (r) { xpaths.push(oneLine(r.xpathConstraint)); });
        });
        if (!roles.length) return;
        var typed = typeof flow.returnType === 'string' && flow.returnType.indexOf(p.entity) !== -1;
        var go = rowsGo(flow, p.out, typed);
        var returns = go.returned;
        var doubts = [], evidence = [];
        if (go.returned) evidence.push('It returns $' + p.out + ' to whoever called it.');
        if (go.shown.length) evidence.push('It opens ' + andList(go.shown.map(shortName)) + ' with them.');
        if (go.changed) evidence.push('It changes and commits them.');
        if (go.deleted) evidence.push('It deletes them.');
        if (!evidence.length) {
          if (typed && !go.returnKnown) doubts.push('It returns ' + flow.returnType + ', and the model as read does not say what it returns — confirm it is these rows.');
          else if (typed) doubts.push('It returns ' + flow.returnType + ', but not $' + (p.out || 'the rows') + ' as far as MxScout follows it.');
          doubts.push('MxScout sees the rows go nowhere a person sees or changes them' + (go.handed.length ? ' — they are handed to ' + andList(go.handed) + ', which it does not follow here' : '') + ': a flow that only counts or looks something up is harmless.');
        }
        var confirmed = evidence.length > 0;
        findings.push({
          kind: 'bypass-xpath', priority: confirmed ? 'P1' : 'P2', confidence: confirmed ? 'confirmed' : 'suspected', doubts: doubts, evidence: confirmed ? evidence : [],
          flow: flow.qualifiedName, entity: p.entity, node: n.id,
          retrieve: n.caption || ('Retrieve ' + shortName(p.entity) + (p.range === 'First' ? ' (first)' : ' (all)')),
          out: p.out || null, roles: roles, xpaths: uniq(xpaths), returns: returns,
          scenario: confirmed ? andList(roles.map(function (x) { return '"' + x + '"'; })) + ' may call ' + flow.qualifiedName + ' and get past its own access rule on ' + p.entity + '.' : null,
          impact: confirmed ? (go.deleted || go.changed ? 'Rows the role may not even read are ' + (go.deleted ? 'deleted' : 'changed') + '.' : 'Rows the role may not read reach it.') : null,
          text: flow.qualifiedName + ' does not apply entity access and retrieves ' + p.entity + ' from the database with no XPath' +
            (p.out ? ' into $' + p.out : '') + ', while every access rule ' + andList(roles.map(function (x) { return '"' + x + '"'; })) +
            (roles.length > 1 ? ' hold' : ' holds') + ' on it has one (' + uniq(xpaths).join(' | ') + '): rows outside the rule ' +
            (go.returned ? 'come back to whoever called it.' : go.deleted ? 'are deleted by it.' : go.changed ? 'are changed and committed by it.' : go.shown.length ? 'are shown on ' + andList(go.shown.map(shortName)) + '.' : 'reach whatever the flow does next.')
        });
      });
    });
  }
  // Where a retrieved list (or what a loop takes from it) goes in the flow's drawing.
  function rowsGo(flow, out, typed) {
    var g = flow.graph || {}, vars = {}, res = { returned: false, returnKnown: false, shown: [], changed: false, deleted: false, handed: [] };
    if (!out) return res;
    vars[out] = true;
    (g.nodes || []).forEach(function (n) { if (n.kind === 'loop' && n.loop && vars[n.loop.listVariable] && n.loop.iteratorVariable) vars[n.loop.iteratorVariable] = true; });
    var uses = function (fields) { return (fields || []).some(function (f) { var v = bareVar(f.value); return v && vars[v]; }); };
    (g.nodes || []).forEach(function (n) {
      var p = n.props || {};
      if (n.disabled) return;
      if (n.kind === 'end' && typeof n.returnValue === 'string' && n.returnValue.trim()) {
        res.returnKnown = true;
        // The rows themselves, or (the flow returning the entity) something made of them — not a count.
        if (vars[bareVar(n.returnValue)] || (typed && refsIn(n.returnValue).some(function (r) { return vars[r.v]; }))) res.returned = true;
      }
      if (n.kind !== 'activity') return;
      if (n.action === 'DeleteAction' && vars[p.object]) res.deleted = true;
      else if (n.action === 'CommitAction' && vars[p.object]) res.changed = true;
      else if (n.action === 'ChangeAction' && vars[p.object] && p.commit && p.commit !== 'No') res.changed = true;
      else if (n.action === 'ShowFormAction' && uses(n.fields)) res.shown.push(n.ref || 'a page');
      else if ((n.action === 'MicroflowCallAction' || n.action === 'JavaActionCallAction') && p.target && uses(n.fields)) res.handed.push(p.target);
    });
    res.shown = uniq(res.shown);
    res.handed = uniq(res.handed);
    return res;
  }

  // ---------- past the role's own rules (rules 5, MXS-173) ----------
  // The way to somebody else's data this file did not know. A microflow with Apply entity access OFF runs with no
  // rights at all: whatever it changes, creates or deletes, it does for whoever called it, however narrow that
  // role's own access rule is. So a flow a NON-ADMINISTRATOR may call, which writes a persistable entity either
  // BEYOND that role's rules (write none, no delete, a member outside Read, Write) or PAST the XPath that keeps
  // the role to its own rows, and which never compares the object with the signed-in user, hands the role data it
  // may not touch — whatever any page shows or hides. 1490 of 1583 microflows in the reviewed application have
  // entity access off, and the rules before said nothing about any of them; Apply entity access off is not a risk
  // on its own, and this never says it is.
  //   P1 — it deletes, or what it writes is a credential or an account; P2 otherwise.
  //   TO VERIFY when something MxScout cannot read (a rule, a Java action, a flow deeper than it follows) stands
  //   in front of the step, or when no page, snippet or nanoflow offers the flow at all (only the console does).
  function escalationWrite(ix, r, findings, ctx) {
    var admins = ctx.admins || {}, restricts = window.MxAccounts && window.MxAccounts.restrictsToUser;
    if (r.kind !== 'microflow' || r.applyEntityAccess) return;
    // Only a flow the application itself offers: a button, a link, a nanoflow behind one. A microflow only other
    // microflows call builds its parameters on the server, and a role listed in its allowed roles reaches it from
    // the console alone — which is guard-role-wider's note, not a way past anybody's access rule.
    if (!r.triggers.length) return;
    var roles = roleObjects(ix, r.callers).filter(function (x) { return !admins[x.name]; });
    if (!roles.length) return;
    // Nothing at all when the flow reads the signed-in user ANYWHERE — a decision, an XPath, a helper that
    // fetches the caller's own account. A check one branch earlier than MxScout counts as "in front of the step"
    // is still the author checking the caller, and reading only what stands strictly in front turned every
    // second microflow of a real application into a finding (MXS-173).
    // 2026-12-20 (a review of one application on 13 runs): a helper that fetches the caller's account counts only when
    // the flow itself decides on what it handed back, or fetches by it. A sub-microflow that reads the user for its
    // own use (the author of a log line) checks nobody: the lead is made, with that as a doubt.
    var asked = userUse(ix, r.qualifiedName, ix.micro[r.qualifiedName]);
    if (asked.own) return;
    var byKey = {};
    (r.steps || []).forEach(function (st) {
      if (st.kind === 'page' || !stored(ix, st.entity) || !ix.entity[st.entity]) return;
      // Only what the caller HANDS OVER, and only what is stored. An object the flow reached from the parameter —
      // over an association, a loop, an XPath naming it — is as narrow as the parameter the caller could supply,
      // and saying it again for every hop says the same thing many times over. An in-memory change reaches
      // nothing at all.
      // Rules 6 (C1): an object the flow RETRIEVES itself — from the database by a parameter's value, over an
      // association from a parameter, or a loop over such a list — is weighed too, with the condition below; one
      // the caller hands over only where the role can read rows it may not change (readsMore).
      var handed = st.how === 'parameter', fetched = st.how === 'xpath' || st.how === 'association' || st.how === 'iterator';
      if ((!handed && !fetched) || !st.stored) return;
      if (st.guards.owner.length) return; // it does compare the object with the signed-in user
      if (st.selfAssoc) return;           // it only puts the CALLER into an object the role already reads
      var members = uniq((st.members || []).map(shortName));
      roles.forEach(function (role) {
        var rules = rulesOf(ix, st.entity, role);
        var reads = rules.filter(function (x) { return window.MxAccessUse && window.MxAccessUse.grantsRead ? window.MxAccessUse.grantsRead(x) : true; });
        // The role has to be able to hand the object over in the first place: with no rule on the entity it
        // cannot fetch one, and the object reaches the flow only where something else gives it.
        if (handed && (!rules.length || !reads.length)) return;
        // Two different sentences, and the rules before said neither.
        //  past-xpath   — the role may do this, but every rule of its own keeps it to its OWN rows, and the flow
        //                 does it to anybody's object.
        //  beyond-rules — the role may not do it AT ALL: no write anywhere on the entity, no delete right, no
        //                 create right. Not "this one member is outside Read, Write": a microflow IS the
        //                 controlled way to let a role change a member it may not set on a form, and reporting
        //                 every one of those is the 284-flow list the review threw out (MXS-173).
        var beyond = !holdsKind(ix, st, role);
        var own = function (x) { return !!x.xpathConstraint && (restricts ? restricts(x.xpathConstraint) : USER.test(x.xpathConstraint)); };
        var ownerScoped = rules.length > 0 && rules.every(own);
        if (!beyond && !ownerScoped) return;
        // MXS-391, past-xpath: the role's read XPath keeps it to its own or linked rows, so the protected object it hands
        // over is one of its own (the runtime refuses any other: 21 of 21 such leads were blocked in a live test). Kept
        // where the flow fetches the protected rows itself from handles the role can read — an account, a team.
        if (!beyond && handed && reads.every(own)) return;
        if (!beyond && !paramsOpen(ix, ix.micro[r.qualifiedName], role)) return;
        if (handed) {
          // beyond-rules: when every rule that lets the role read the entity keeps it to its own rows, the only object
          // it can hand over is its own — the flow is how the application lets it do the rest (C1.3).
          if (beyond && reads.length && reads.every(own)) return;
          // past-xpath: only when the role reads rows it may not change — a read rule whose XPath is not the XPath of
          // any rule that gives the step (a missing XPath reads every row). One XPath for reading and writing means
          // it can only hand over an object it may already change (C1.1; 13 of 13 such items were false).
          if (!beyond && !readsMore(st, rules, reads, members)) return;
        }
        var why = beyond ? 'beyond-rules' : 'past-xpath';
        // One risk per flow and per reason: a flow is one place to fix, whatever it touches on the way there.
        var key = why;
        var f = byKey[key];
        if (!f) {
          f = byKey[key] = { kind: 'escalation-write', why: why, flow: r.qualifiedName, entity: st.entity, entities: [st.entity], step: st.kind,
            members: [], roles: [], xpaths: [], steps: [stepWord(st)], node: st.node, doubts: [], evidence: [] };
        }
        if (f.entities.indexOf(st.entity) === -1) f.entities.push(st.entity);
        // A delete is what the risk is called after: it decides the level and the words.
        if (st.kind === 'delete' && f.step !== 'delete') { f.step = 'delete'; f.entity = st.entity; }
        members.forEach(function (m) { if (f.members.indexOf(m) === -1) f.members.push(m); });
        if (f.roles.indexOf(role.name) === -1) f.roles.push(role.name);
        rules.forEach(function (x) { if (x.xpathConstraint) f.xpaths.push(oneLine(x.xpathConstraint)); });
        if (f.steps.indexOf(stepWord(st)) === -1) f.steps.push(stepWord(st));
        (st.guards.maybe || []).forEach(function (m) {
          var d = m.kind === 'attribute'
            ? 'A decision in front of it reads ' + m.name + ' of the object' + (m.why ? ' (' + m.why + ')' : '') + ': look at whether that is the check.'
            : (m.kind === 'rule' ? 'The rule ' : m.kind === 'java' ? 'The Java action ' : 'The microflow ') + m.name + ' stands in front of it and MxScout cannot read what it checks.';
          if (f.doubts.indexOf(d) === -1) f.doubts.push(d);
        });
        asked.subs.forEach(function (q) {
          var d = 'The microflow ' + q + ', which ' + r.qualifiedName + ' calls, reads the signed-in user, and no decision or XPath of ' + r.qualifiedName + ' uses what it found: look at whether that is a check of the caller, or only the author of what it stores.';
          if (f.doubts.indexOf(d) === -1) f.doubts.push(d);
        });
      });
    });
    Object.keys(byKey).forEach(function (k) {
      var f = byKey[k], who = andList(f.roles.map(function (x) { return '"' + x + '"'; }));
      f.xpaths = uniq(f.xpaths);
      var creds = f.members.filter(credential);
      var account = isA(ix, f.entity, 'System.User');
      // Rules 6 (C1.4): a lead for the risk skill, never P1 — what the flow does past the rules is computed, whether
      // it matters is the skill's to prove. The priority only ranks the leads (a delete, a credential, an account first).
      f.confidence = f.doubts.length ? 'suspected' : 'confirmed';
      f.priority = 'P2';
      f.rank = f.step === 'delete' || creds.length || account ? 1 : 2;
      f.text = r.qualifiedName + ' does not apply entity access and ' + andList(f.steps) + ', while ' +
        (f.why === 'beyond-rules'
          ? who + ' may not ' + (f.step === 'delete' ? 'delete ' : f.step === 'create' ? 'create ' : 'write ') + shortName(f.entity) +
            ' at all: no rule of theirs gives it' + (f.members.length ? ' (the flow sets ' + f.members.slice(0, 6).join(', ') + ')' : '') +
            ', and the flow does it for them with no rights of its own.'
          : 'every access rule ' + who + (f.roles.length > 1 ? ' hold' : ' holds') + ' on ' + f.entity + ' keeps the rows to the signed-in user (' +
            f.xpaths.slice(0, 3).join(' | ') + '), and nothing in the flow compares the object with the signed-in user: it works on anybody’s.') +
        ' Called from anywhere — a nanoflow, the browser’s console, a service — it works on any object of ' + shortName(f.entity) + ' the caller names.';
      if (f.confidence === 'confirmed') {
        f.scenario = who + ' may call ' + r.qualifiedName + ' with ' + (f.why === 'past-xpath' ? 'somebody else’s ' : 'any ') + shortName(f.entity) +
          ', and it ' + andList(f.steps) + ' with no rights of its own and no check of the caller.';
        f.impact = f.step === 'delete' ? 'Somebody else’s ' + shortName(f.entity) + ' is deleted.'
          : creds.length ? 'A credential (' + creds.join(', ') + ') is written for an account the caller does not own.'
            : account ? 'An account the caller does not own is changed.'
              : 'Data the role’s own access rule keeps away from it is changed and stored.';
        f.evidence = [r.qualifiedName + ' has Apply entity access = No, so the step runs with no rights at all.',
          f.why === 'past-xpath' ? 'The rule’s XPath (' + f.xpaths.slice(0, 2).join(' | ') + ') is the only thing that keeps ' + who + ' to its own rows, and the flow is not held by it.'
            : who + ' may not ' + (f.step === 'delete' ? 'delete ' : f.step === 'create' ? 'create ' : 'write ') + shortName(f.entity) + ' by any rule of its own.',
          'No decision on the way to the step compares ' + shortName(f.entity) + ' with the signed-in user.'];
      }
      findings.push(f);
    });
  }

  // Does the role read rows of the entity it may not take this step on? A rule that grants read whose XPath is not
  // the XPath of any rule granting the step: delete, create, or write on every member the flow sets (rules 6, C1.1).
  function readsMore(st, rules, reads, members) {
    var gives = givesStep(st, rules, members);
    // No rule gives the step (these members, this delete): every rule that lets the role read is then one whose XPath
    // is not the XPath of a rule granting the step — it reads rows it may not change this way (C1.1, as written; on the
    // reviewed application such flows were real).
    if (!gives.length) return reads.length > 0;
    var norm = function (x) { return oneLine(x || '').replace(/\s+/g, ''); };
    var stepX = {};
    gives.forEach(function (r) { stepX[norm(r.xpathConstraint)] = true; });
    if (stepX['']) return false; // the step is allowed on every row: there is nothing it could read and not change
    return reads.some(function (r) { return !stepX[norm(r.xpathConstraint)]; });
  }
  // The rules of the role that give the step: delete, create, or write on every member the flow sets.
  function givesStep(st, rules, members) {
    return rules.filter(function (r) {
      if (st.kind === 'delete') return !!r.allowDelete;
      if (st.kind === 'create') return !!r.allowCreate;
      if (!members.length) return r.defaultAccess === 'rw' || Object.keys(r.attrAccess || {}).some(function (a) { return r.attrAccess[a] === 'rw'; }) || Object.keys(r.assocAccess || {}).some(function (a) { return r.assocAccess[a] === 'rw'; });
      return members.every(function (m) { return (r.attrAccess || {})[m] === 'rw' || (r.assocAccess || {})[m] === 'rw' || r.defaultAccess === 'rw'; });
    });
  }

  // ---------- a service operation that trusts the key in the request (rules 5, MXS-173) ----------
  // A published REST (or MCP) operation runs a microflow with the request's own values. When that microflow does
  // not apply entity access and fetches the object by a key the request carries, with nothing comparing it to the
  // user the service authenticated, anybody the service lets in reads or changes anybody's object by guessing an
  // id. The sibling operations of the same service that DO check are the evidence that it was meant to be checked.
  // Rules 6 (C5): the keys a request carries are its scalar parameters AND the attributes of a non-persistable
  // parameter object (the request body mapped: [Number = $Request/OrderNo]); "compares with the user" is only a
  // decision, or the XPath of that very retrieve, that names both the object fetched and the authenticated account —
  // using the account as the author of what the operation creates is no comparison. A service whose allowed roles
  // only user roles that open no page hold is system-to-system and not judged. Every one is a lead, saying whether
  // the operation stores anything.
  // A published service with no role list, no authentication and no authentication microflow (secrisks.js service-open
  // reads it the same way): whoever reaches the address calls it.
  function openService(svc) {
    return !!svc && Array.isArray(svc.allowedModuleRoles) && !svc.allowedModuleRoles.length && !(svc.authentication || []).length && !svc.authenticationMicroflow;
  }
  function serviceOps(ix, model, findings, ctx) {
    var opens = opensPage(ix, model);
    (model.publishedServices || []).forEach(function (svc) {
      if (!svc || svc.kind === 'OData') return;
      var holders = (svc.allowedModuleRoles || []).length ? ix.userRoles.filter(function (u) { return u.moduleRoles.some(function (m) { return svc.allowedModuleRoles.indexOf(m) !== -1; }); }) : null;
      if (holders && holders.length && holders.every(function (u) { return !opens[u.name]; })) return;
      var ops = [];
      (svc.exposes || []).forEach(function (op) {
        var m = /→\s*(\S+)\s*$/.exec(String(op));
        if (!m || !ix.micro[m[1]]) return;
        ops.push({ label: String(op).replace(/\s*→.*$/, ''), flow: ix.micro[m[1]] });
      });
      if (!ops.length) return;
      var judged = ops.map(function (op) { var hit = keyedRetrieve(ix, op.flow); return Object.assign({ hit: hit, checks: hit ? comparesAccount(ix, op.flow, hit) : checksUser(ix, op.flow) }, op); });
      var safe = judged.filter(function (x) { return x.checks; }).map(function (x) { return x.label; });
      judged.forEach(function (op) {
        var f = op.flow, hit = op.hit;
        if (!hit || op.checks || f.applyEntityAccess) return;
        var writes = storesDeep(ix, f.qualifiedName);
        var deletes = ((f.graph && f.graph.nodes) || []).some(function (n) { return !n.disabled && n.action === 'DeleteAction'; });
        // 2026-12-20: what authenticates the service is in the model — with no role list, no authentication and no
        // authentication microflow that is a fact, said as one, instead of the doubt "look at what authenticates it".
        var open = openService(svc);
        var openFact = open ? (svc.name || 'The service') + ' requires no authentication: it has no authentication types, no allowed roles and no authentication microflow, so whoever knows its address calls it.' : null;
        var o = {
          kind: 'service-unscoped', priority: 'P2', rank: deletes || isA(ix, hit.entity, 'System.User') ? 1 : writes ? 2 : 3,
          confidence: open ? 'confirmed' : 'suspected', flow: f.qualifiedName, entity: hit.entity,
          service: svc.qualifiedName || svc.name, operation: op.label, xpath: hit.xpath, writes: writes, open: open,
          doubts: open || safe.length ? [] : ['No other operation of ' + (svc.name || 'the service') + ' compares the object with the authenticated user either, so MxScout cannot tell whether this service is meant to be open — look at what authenticates it.'],
          evidence: (open ? [openFact] : [])
            .concat(safe.length ? [andList(safe.slice(0, 4)) + ' of the same service ' + (safe.length === 1 ? 'does' : 'do') + ' compare the object with the authenticated user; this one does not.'] : [])
            .concat([writes ? f.qualifiedName + ' stores or sends something (a commit, a delete, a call out).' : f.qualifiedName + ' stores nothing: it reads.']),
          text: (svc.name || 'A published service') + ' exposes ' + op.label + ' as ' + f.qualifiedName +
            ', which does not apply entity access and fetches ' + hit.entity + ' by a value the request carries (' + hit.xpath +
            '), while no decision in it, nor that retrieve, compares the object with the user the service authenticated: the key in the request decides whose object it is. ' +
            (writes ? 'The operation stores or sends something.' : 'The operation stores nothing; it reads.') + (open ? ' ' + openFact : '')
        };
        if (open) {
          o.scenario = 'Somebody who is not signed in calls ' + op.label + ' of ' + (svc.name || 'the service') + ' with the key of any ' + shortName(hit.entity) + '.';
          o.impact = writes ? 'Any ' + shortName(hit.entity) + ' the request names is ' + (deletes ? 'deleted or changed' : 'changed, or data is stored or sent for it') + ', by anyone who reaches the address.' : 'Any ' + shortName(hit.entity) + ' the request names is read by anyone who reaches the address.';
        }
        findings.push(o);
      });
    });
  }
  // The user roles that open at least one page: { userRole: true }.
  function opensPage(ix, model) {
    var roles = {}, out = {};
    (model.pages || []).forEach(function (p) { (p && p.allowedModuleRoles || []).forEach(function (m) { roles[m] = true; }); });
    ix.userRoles.forEach(function (u) { if (u.moduleRoles.some(function (m) { return roles[m]; })) out[u.name] = true; });
    return out;
  }
  // The first database retrieve of a persistable entity by a key the request carries: a scalar parameter, or an
  // attribute of a non-persistable parameter object. → { entity, xpath, out } or null.
  function keyedRetrieve(ix, f) {
    var keys = {}, bodies = {};
    (f.parameters || []).forEach(function (p) {
      if (!p) return;
      if (!p.entityQualifiedName) keys[p.name] = true;
      else if (!stored(ix, p.entityQualifiedName)) bodies[p.name] = true;
    });
    if (!Object.keys(keys).length && !Object.keys(bodies).length) return null;
    var hit = null;
    ((f.graph && f.graph.nodes) || []).forEach(function (n) {
      var p = n.props || {};
      if (hit || n.disabled || n.kind !== 'activity' || n.action !== 'RetrieveAction' || p.source !== 'From database' || !p.xpath || !p.entity) return;
      if (!ix.entity[p.entity] || !stored(ix, p.entity)) return;
      if (refsIn(p.xpath).some(function (r) { return keys[r.v] || (bodies[r.v] && r.path.length); })) hit = { entity: p.entity, xpath: oneLine(p.xpath), raw: p.xpath, out: p.out };
    });
    return hit;
  }
  // The variables of a flow that hold the authenticated account: $currentUser, an account fetched by it, what a
  // helper that fetches it handed back.
  function accountVars(ix, f) {
    var out = { currentUser: true };
    var nodes = (f.graph && f.graph.nodes) || [];
    for (var round = 0; round < 3; round++) nodes.forEach(function (n) {
      var p = n.props || {};
      if (n.disabled || n.kind !== 'activity' || !p.out) return;
      if (n.action === 'RetrieveAction' && p.source === 'From database' && p.entity && isA(ix, p.entity, 'System.User') && (USER.test(String(p.xpath || '')) || refsIn(p.xpath).some(function (r) { return out[r.v]; }))) out[p.out] = true;
      if (n.action === 'RetrieveAction' && p.source === 'By association' && out[p.from] && p.entity && isA(ix, p.entity, 'System.User')) out[p.out] = true;
      if (n.action === 'MicroflowCallAction' && p.target && fetchesUser(ix, p.target)) out[p.out] = true;
    });
    return out;
  }
  // A decision, or the keyed retrieve's own XPath, that names both the fetched object (or a path from it) and the
  // authenticated account.
  function comparesAccount(ix, f, hit) {
    var acc = accountVars(ix, f), names = function (text) { return USER.test(String(text || '')) || refsIn(text).some(function (r) { return acc[r.v]; }); };
    if (names(hit.raw)) return true;
    var objs = {}; objs[hit.out] = true;
    var nodes = (f.graph && f.graph.nodes) || [];
    nodes.forEach(function (n) { var p = n.props || {}; if (!n.disabled && n.action === 'RetrieveAction' && p.source === 'By association' && objs[p.from] && p.out) objs[p.out] = true; });
    return nodes.some(function (n) {
      if (n.disabled || n.kind !== 'decision') return false;
      var x = String(n.expression || '');
      return refsIn(x).some(function (r) { return objs[r.v]; }) && names(x);
    });
  }
  // Does a flow compare anything with the signed-in (or authenticated) user anywhere — a decision, an XPath, a
  // helper that fetches the caller's own account? Two names so both callers read well; `flow` may be missing.
  function checksUser(ix, qn, flow) {
    if (typeof qn === 'object' && qn) { flow = qn; qn = flow.qualifiedName; }
    if (!flow) flow = ix.micro[qn];
    if (!flow) return false;
    return ((flow.graph && flow.graph.nodes) || []).some(function (n) {
      if (n.disabled) return false;
      var p = n.props || {};
      return USER.test(String(n.expression || '')) || USER.test(String(p.xpath || '')) ||
        (n.action === 'MicroflowCallAction' && p.target && p.target !== qn && fetchesUser(ix, p.target));
    });
  }

  // Where a flow reads the signed-in user (2026-12-20). own: an expression or an XPath of the flow itself names the
  // user, or a decision or an XPath of it uses what a helper that fetches the caller's account handed back (or what the
  // flow fetched from that over an association: the caller's team). subs: the helpers that fetch the account, called
  // here — with own false, nothing in this flow decides on what they found. → { own, subs: [qualifiedName] }
  function userUse(ix, qn, flow) {
    var out = { own: false, subs: [] };
    if (!flow) return out;
    var nodes = ((flow.graph && flow.graph.nodes) || []).filter(function (n) { return n && !n.disabled; }), vars = {};
    nodes.forEach(function (n) {
      var p = n.props || {};
      if (n.action !== 'MicroflowCallAction' || !p.target || p.target === qn || !fetchesUser(ix, p.target)) return;
      if (out.subs.indexOf(p.target) === -1) out.subs.push(p.target);
      if (p.out) vars[p.out] = true;
    });
    for (var round = 0; round < 3; round++) nodes.forEach(function (n) {
      var p = n.props || {};
      if (n.action === 'RetrieveAction' && p.source === 'By association' && p.out && vars[p.from]) vars[p.out] = true;
    });
    var held = function (text) { return refsIn(String(text || '')).some(function (x) { return vars[x.v]; }); };
    out.own = nodes.some(function (n) {
      var p = n.props || {};
      return USER.test(String(n.expression || '')) || USER.test(String(p.xpath || '')) || (n.kind === 'decision' && held(n.expression)) || held(p.xpath);
    });
    return out;
  }

  // ---------- what the drawing says about the logic, not about access ----------
  // Rules 6 (C6): one class left, and it is code quality, not a risk — a REST call with no error handler. Without
  // one the call's failure stops the flow with an error and rolls its transaction back (the rules before said it
  // "carries on as though it had answered", which it does not). A flow every caller of which puts an error handler
  // on the call is not listed: the caller decides what happens. Commits in a loop are perfrisks.js's to say
  // (perf-commit-in-loop), and a scheduled event switched off is a count on the project's overview — the model's
  // flag is overridden per environment in the cloud.
  function logicOf(ix, model) {
    var noError = [];
    var handled = {}, called = {};
    (model.microflows || []).forEach(function (f) {
      var g = f && f.graph;
      if (!g || !g.nodes) return;
      g.nodes.forEach(function (n) {
        var p = n.props || {};
        if (n.disabled || n.kind !== 'activity' || n.action !== 'MicroflowCallAction' || !p.target) return;
        called[p.target] = (called[p.target] || 0) + 1;
        if ((g.edges || []).some(function (e) { return e && e.from === n.id && e.isError; })) handled[p.target] = (handled[p.target] || 0) + 1;
      });
    });
    (model.microflows || []).concat(model.nanoflows || []).forEach(function (f) {
      var g = f && f.graph;
      if (!g || !g.nodes) return;
      var q = f.qualifiedName;
      var others = (f.calledBy || []).filter(function (c) { return c && c.kind !== 'microflow'; }).length;
      if (called[q] && !others && handled[q] === called[q]) return;
      if (g.nodes.some(function (n) {
        return !n.disabled && n.kind === 'activity' && n.action === 'RestCallAction' && !(g.edges || []).some(function (e) { return e && e.from === n.id && e.isError; });
      })) noError.push(q);
    });
    var out = [];
    if (noError.length) out.push({ kind: 'rest-no-error', level: 'P2', flows: noError.sort(),
      text: noError.length + (noError.length === 1 ? ' flow calls' : ' flows call') + ' a REST service with no error handler on the call, and no caller handles the error for it: when the far side is slow, down or answers with an error, the flow stops with an error and its transaction is rolled back, so the user sees a generic error and whatever the flow had done is undone without saying why.',
      fix: 'Give each REST call an error handler — Custom with an error event, or a path that says the call failed — and decide there what the flow does without an answer (log it, tell the user, retry).' });
    return out;
  }

  // ---------- leads the review needed (rules 6, N2, N4, N9, N10) ----------
  // The user roles that may call a flow and do not administer the application.
  function plainCallers(ix, f, ctx) { var admins = (ctx && ctx.admins) || {}; return callersOf(ix, f).filter(function (u) { return !admins[u.name]; }).map(function (u) { return u.name; }); }
  function inMarket(ctx, qn) { var m = String(qn || '').split('.')[0]; return !!(ctx && ctx.market && ctx.market[m] && m !== 'Administration'); }

  // ---------- what a live attack needs (MXS-391) ----------
  // Live tests on a large Mendix 11 application through the client API: a call whose object parameter the calling role
  // cannot read is refused, or the flow gets an empty object; every real lead had only readable object parameters, or
  // a readable handle (an account, a team) the flow fetched from. Whether a flow no page, nanoflow or menu calls can be
  // reached depends on strict mode (React client only): with it off, an ordinary user called such a microflow by name
  // from the console (mx.data.action) and it ran; with it on, the client API's own data calls are switched off.
  // The client entry reuses what MXS-305 reads (calledBy minus SERVER_CALLERS, an own URL), plus the page triggers.
  // Strict mode as the project records it (App Security, read by mpr.js): true, false, or null when not recorded.
  function strictOn(model) { return !!(model && model.security && model.security.strictMode === true); }
  function strictFact(model) {
    var s = model && model.security ? model.security.strictMode : null;
    return s === true ? 'Strict mode: on — the browser calls only what a page, nanoflow, menu or published operation calls.'
      : s === false ? 'Strict mode: off — the browser may call any microflow the role allows by name, whether or not a page calls it.'
        : 'Strict mode: not recorded in this model — judged as off.';
  }
  // → { known: false } on a model read before call sites were read and with no trigger; else { known, list }.
  function clientEntry(model, f, ctx) {
    var list = [];
    ((ctx && ctx.triggers && f && ctx.triggers[f.qualifiedName]) || []).forEach(function (t) { if (t && t.page) list.push((t.pageKind || 'page') + ' ' + t.page); });
    var knows = !!(model.meta && model.meta.knowsCallSites);
    if (f && knows) {
      (f.calledBy || []).forEach(function (c) { if (!c || !SERVER_CALLERS[c.kind]) list.push(c ? c.kind + ' ' + c.name : 'a caller MxScout does not know'); });
      if (f.url) list.push('its own URL ' + f.url);
    }
    return { known: knows || list.length > 0, list: uniq(list) };
  }
  // How a role may read each object parameter: 'readable' (an account, an entity it reads without an own-rows XPath,
  // one MxScout does not judge), 'restricted' (every read rule keeps it to its own or linked rows — rule names the
  // XPath) or 'none' (no read rule: the flow gets an empty object). → [{ name, entity, state, rule, why }]
  function paramReads(ix, f, role) {
    var R = window.MxAccounts && window.MxAccounts.restrictsToUser, G = window.MxAccessUse && window.MxAccessUse.grantsRead;
    var own = function (x) { return !!x && (R ? R(x) : USER.test(x)); };
    return ((f && f.parameters) || []).filter(function (p) { return p && p.entityQualifiedName; }).map(function (p) {
      var e = p.entityQualifiedName, o = { name: p.name, entity: e, state: 'readable', rule: null, why: null };
      if (isA(ix, e, 'System.User')) { o.why = 'an account'; return o; }
      if (!ix.entity[e]) { o.why = 'not in this model'; return o; }
      if (!stored(ix, e)) { o.why = 'not stored'; return o; }
      var reads = rulesOf(ix, e, role).filter(function (r) { return G ? G(r) : true; });
      if (!reads.length) { o.state = 'none'; return o; }
      var open = reads.filter(function (r) { return !own(r.xpathConstraint); })[0];
      if (open) { o.rule = open.xpathConstraint ? oneLine(open.xpathConstraint) : null; return o; }
      o.state = 'restricted'; o.rule = oneLine(reads[0].xpathConstraint);
      return o;
    });
  }
  // Can the role hand the flow every object parameter it takes?
  function paramsOpen(ix, f, role) { return paramReads(ix, f, role).every(function (p) { return p.state === 'readable'; }); }
  // The two facts every guard-* lead carries: the client entry, and how each calling role reads each object parameter.
  function accessFacts(ix, model, qn, roleNames, ctx) {
    var f = ix.micro[qn] || ix.nano[qn];
    if (!f) return [];
    var ce = clientEntry(model, f, ctx), facts = [strictFact(model)];
    facts.push(!ce.known ? 'Client entry: not known — this model was read before MxScout looked at what calls each flow.'
      : ce.list.length ? 'Client entry: ' + andList(ce.list.slice(0, 4).concat(ce.list.length > 4 ? [(ce.list.length - 4) + ' more'] : [])) + '.'
        : 'Client entry: none — no page, snippet, nanoflow, menu, navigation, published operation or own URL calls it.');
    var roles = roleObjects(ix, roleNames || []);
    var params = ((f.parameters) || []).filter(function (p) { return p && p.entityQualifiedName; });
    if (!params.length) { facts.push('Object parameters: none.'); return facts; }
    if (!roles.length) { facts.push('Object parameters: ' + andList(params.map(function (p) { return '$' + p.name + ' (' + p.entityQualifiedName + ')'; })) + '; no role besides the administrators may call it.'); return facts; }
    var reads = roles.map(function (r) { return { role: r.name, list: paramReads(ix, f, r) }; });
    params.forEach(function (p, i) {
      var parts = reads.map(function (x) {
        var o = x.list[i];
        return '"' + x.role + '" ' + (o.state === 'none' ? 'no read rule' : o.state === 'restricted' ? 'restricted by ' + o.rule : 'readable' + (o.why ? ' (' + o.why + ')' : o.rule ? ' (' + o.rule + ')' : ''));
      });
      facts.push('Parameter $' + p.name + ' (' + p.entityQualifiedName + '): ' + parts.slice(0, 6).join('; ') + (parts.length > 6 ? '; ' + (parts.length - 6) + ' more roles' : '') + '.');
    });
    return facts;
  }
  // Does any expression, XPath or value in the flow name the current user or session?
  function namesUser(f) {
    return ((f.graph && f.graph.nodes) || []).some(function (n) {
      if (n.disabled) return false;
      var p = n.props || {};
      return USER.test(String(n.expression || '')) || USER.test(String(p.xpath || '')) || /\$currentSession\b/i.test(String(n.expression || '')) ||
        (n.fields || []).some(function (x) { return USER.test(String(x && x.value || '')) || /\$currentSession\b/i.test(String(x && x.value || '')); });
    });
  }
  // N2: a client-callable microflow that sets an association some access rule's XPath keeps rows to the user by (a
  // "scope association"), with Apply entity access off and nothing in it naming the current user or session — it may
  // put anybody into anybody's scope. First the flows where the association scopes another entity than the one written.
  function scopeSet(ix, model, findings, ctx) {
    var scope = window.MxAccessUse && window.MxAccessUse.scopeAssocs ? window.MxAccessUse.scopeAssocs(model) : {};
    if (!Object.keys(scope).length) return;
    (model.microflows || []).forEach(function (f) {
      if (!f || !f.qualifiedName || f.applyEntityAccess || inMarket(ctx, f.qualifiedName) || !f.graph) return;
      var who = plainCallers(ix, f, ctx);
      if (!who.length || namesUser(f)) return;
      // MXS-391: with strict mode on, only where the client calls it; with it off the console calls any microflow its
      // role allows by name (a live test, 2026-12-12). Either way only for the roles that can hand it every object parameter.
      var ce = clientEntry(model, f, ctx);
      if (strictOn(model) && ce.known && !ce.list.length) return;
      who = who.filter(function (n) { return paramsOpen(ix, f, roleObjects(ix, [n])[0]); });
      if (!who.length) return;
      var hits = [], other = false;
      (f.graph.nodes || []).forEach(function (n) {
        if (n.disabled || !/^(ChangeAction|CreateChangeAction)$/.test(n.action || '')) return;
        var written = (n.props || {}).entity || null;
        (n.fields || []).forEach(function (x) {
          var a = x && x.association ? scope[shortName(x.name)] : null;
          if (!a) return;
          if (hits.indexOf(shortName(x.name)) === -1) hits.push(shortName(x.name));
          if (a.entities.some(function (e) { return e !== written; })) other = true;
        });
      });
      if (!hits.length) return;
      var scoped = uniq([].concat.apply([], hits.map(function (h) { return scope[h].entities; }))).sort();
      findings.push({ kind: 'scope-set', priority: 'P2', rank: other ? 1 : 2, confidence: 'suspected', flow: f.qualifiedName, entity: scoped[0], entities: scoped, roles: who, associations: hits,
        evidence: [f.qualifiedName + ' sets ' + andList(hits) + ', which the access rules of ' + andList(scoped.slice(0, 4)) + ' keep rows to the signed-in user by.',
          f.qualifiedName + ' has Apply entity access = No and names neither $currentUser nor the session anywhere.'],
        doubts: ['Whether every caller may set that association for the objects it is handed — look at what hands them over.'],
        text: andList(who.map(function (x) { return '"' + x + '"'; })) + ' may call ' + f.qualifiedName + ', which sets ' + andList(hits) +
          ' — an association the access rules of ' + andList(scoped.slice(0, 4)) + ' use to keep rows to the signed-in user — with Apply entity access off and nothing in it naming the current user: it can put anybody into anybody’s scope.' });
    });
  }
  // N4: a client-callable microflow takes an account as a parameter and changes it, deletes it, or creates a stored
  // object linked to it, with no decision comparing it with the current user. "credential" when what it creates has
  // an attribute whose name says it holds a secret (secret-attribute's words).
  function accountParam(ix, model, findings, ctx) {
    var secret = window.MxConstants && window.MxConstants.secretAttributeName ? window.MxConstants.secretAttributeName : function (n) { return /password|secret|token|apikey|api_key|privatekey|private_key|secretkey|accesskey/i.test(String(n || '')); };
    (model.microflows || []).forEach(function (f) {
      if (!f || !f.qualifiedName || f.applyEntityAccess || inMarket(ctx, f.qualifiedName) || !f.graph) return;
      var who = plainCallers(ix, f, ctx);
      // MXS-391: with strict mode on, only where the client calls it; with it off the console calls any microflow its
      // role allows by name (a live test, 2026-12-12). Either way only for the roles that can hand it every object parameter.
      var ce = clientEntry(model, f, ctx);
      if (strictOn(model) && ce.known && !ce.list.length) return;
      who = who.filter(function (n) { return paramsOpen(ix, f, roleObjects(ix, [n])[0]); });
      if (!who.length) return;
      var ps = (f.parameters || []).filter(function (p) { return p && p.entityQualifiedName && !p.isList && isA(ix, p.entityQualifiedName, 'System.User'); }).map(function (p) { return p.name; });
      if (!ps.length) return;
      var mine = function (text) { return refsIn(text).some(function (r) { return ps.indexOf(r.v) !== -1; }); };
      var uses = [], made = [], cred = false;
      (f.graph.nodes || []).forEach(function (n) {
        if (n.disabled || n.kind !== 'activity') return;
        var p = n.props || {};
        if (n.action === 'ChangeAction' && ps.indexOf(String(p.object)) !== -1 && (n.fields || []).length) uses.push('changes $' + p.object);
        if (n.action === 'DeleteAction' && ps.indexOf(String(p.object)) !== -1) uses.push('deletes $' + p.object);
        if (n.action === 'CreateChangeAction' && p.entity && stored(ix, p.entity) && (n.fields || []).some(function (x) { return x && x.association && mine(x.value); })) {
          uses.push('creates ' + shortName(p.entity) + ' for it');
          made.push(p.entity);
          var e = ix.entity[p.entity];
          if (e && (e.attributes || []).some(function (a) { return a && (a.type || 'String') === 'String' && secret(a.name); })) cred = true;
        }
      });
      if (!uses.length) return;
      var compared = (f.graph.nodes || []).some(function (n) { return !n.disabled && n.kind === 'decision' && mine(n.expression) && USER.test(String(n.expression || '')); });
      if (compared) return;
      uses = uniq(uses);
      findings.push({ kind: 'account-param', priority: 'P2', rank: cred ? 0 : 1, confidence: 'suspected', flow: f.qualifiedName, entity: made[0] || (f.parameters || []).filter(function (p) { return ps.indexOf(p.name) !== -1; })[0].entityQualifiedName,
        entities: uniq(made), roles: who, credential: cred, params: ps,
        evidence: [f.qualifiedName + ' ' + andList(uses) + '.', 'No decision in it compares ' + andList(ps.map(function (x) { return '$' + x; })) + ' with the current user.'].concat(cred ? ['What it creates holds a credential (an attribute whose name says secret).'] : []),
        doubts: ['Whether every caller may name any account — look at the pages and flows that hand it over.'],
        text: andList(who.map(function (x) { return '"' + x + '"'; })) + ' may call ' + f.qualifiedName + ', which takes an account from the client and ' + andList(uses) +
          ', with Apply entity access off and no decision comparing that account with the current user' + (cred ? ' — and what it creates is a credential' : '') + '.' });
    });
  }
  // N9: the authentication microflow of a published service tests a credential with find, contains or starts-with:
  // a request that carries the secret anywhere in a longer text passes.
  function authLoose(ix, model, findings) {
    var LOOSE = /\b(find|contains|startsWith|starts-with|endsWith|ends-with)\s*\(/i, CRED = /key|token|password|passwd|secret|credential|auth/i;
    var seen = {};
    (model.publishedServices || []).forEach(function (svc) {
      var q = svc && svc.authenticationMicroflow, f = q && ix.micro[q];
      if (!f || seen[q] || !f.graph) return;
      seen[q] = true;
      var hits = (f.graph.nodes || []).filter(function (n) { return !n.disabled && n.kind === 'decision' && LOOSE.test(String(n.expression || '')) && CRED.test(String(n.expression || '')); });
      if (!hits.length) return;
      findings.push({ kind: 'auth-loose', priority: 'P2', rank: 1, confidence: 'suspected', flow: q, entity: null, service: svc.qualifiedName || svc.name,
        evidence: hits.slice(0, 3).map(function (n) { return 'A decision in ' + q + ' tests: ' + oneLine(n.expression).replace(/'[^']{4,}'/g, "'…'"); }),
        doubts: ['Whether the text it searches is only the credential, or a longer value a caller controls.'],
        text: q + ', the authentication microflow of ' + (svc.name || 'a published service') + ', tests a credential with find, contains or starts-with: a request that carries the secret anywhere inside a longer value passes, and an empty or partial match may too.' });
    });
  }
  // N10: a microflow a non-administrator may call that commits, deletes or calls out, has parameters and names no
  // current user, and that is not one the client is meant to call — from the console it runs with any arguments.
  // MXS-391: with strict mode on, only a sub-microflow (a microflow calls it) the client calls as well — one nothing in
  // the client calls cannot be started from the browser and is flow-roles-unused. With strict mode off (or not recorded)
  // also a sub-microflow, or one nothing calls, that no page, nanoflow, menu or published operation calls: the console
  // calls it by name (a live test, 2026-12-12).
  var SENDS = /mail|send|push|sms|notif/i;
  function subCallable(ix, model, findings, ctx) {
    var strict = strictOn(model);
    (model.microflows || []).forEach(function (f) {
      if (!f || !f.qualifiedName || f.applyEntityAccess || inMarket(ctx, f.qualifiedName) || !f.graph) return;
      var cb = f.calledBy || [];
      var bySub = cb.some(function (c) { return c && c.kind === 'microflow'; });
      var ce = clientEntry(model, f, ctx);
      var entry = ce.list.length > 0;
      if (strict ? !(bySub && entry) : !(bySub || (ce.known && !entry))) return;
      if (!(f.parameters || []).length) return;
      var who = plainCallers(ix, f, ctx);
      if (!who.length || namesUser(f)) return;
      var nodes = (f.graph.nodes || []).filter(function (n) { return n && !n.disabled && n.kind === 'activity'; });
      var writes = nodes.filter(function (n) { return /^(CommitAction|DeleteAction)$/.test(n.action) || ((n.action === 'ChangeAction' || n.action === 'CreateChangeAction') && (n.props || {}).commit && (n.props || {}).commit !== 'No'); }).length;
      var sends = nodes.some(function (n) { return /^(RestCallAction|RestOperationCallAction|CallWebServiceAction|CallExternalAction)$/.test(n.action) || (n.action === 'JavaActionCallAction' && SENDS.test(String((n.props || {}).target || n.ref || ''))); });
      if (!writes && !sends) return;
      var subs = uniq(cb.filter(function (c) { return c && c.kind === 'microflow'; }).map(function (c) { return c.name; }));
      var by = entry ? 'microflows call ' + f.qualifiedName + ' (' + andList(subs.slice(0, 3)) + '), and so does the client (' + andList(ce.list.slice(0, 3)) + ')'
        : (subs.length ? 'only microflows call ' + f.qualifiedName + ' (' + andList(subs.slice(0, 3)) + ')' : 'nothing in the client calls ' + f.qualifiedName) + ', and strict mode is off';
      var does = (writes ? 'stores' : '') + (writes && sends ? ' and ' : '') + (sends ? 'sends' : '');
      findings.push({ kind: 'sub-callable', priority: 'P2', rank: sends ? 1 : 2, confidence: 'suspected', flow: f.qualifiedName, entity: null, roles: who, sends: sends, entry: entry,
        evidence: [by.charAt(0).toUpperCase() + by.slice(1) + '; ' + andList(who.map(function (x) { return '"' + x + '"'; })) + ' may call it.',
          f.qualifiedName + (writes ? ' stores (' + writes + ' step' + (writes > 1 ? 's' : '') + ')' : '') + (writes && sends ? ' and ' : '') + (sends ? ' calls out' : '') + ', takes parameters and names no current user.'],
        doubts: ['Whether any argument a caller could choose reaches somebody else’s data.'],
        text: andList(who.map(function (x) { return '"' + x + '"'; })) + ' may call ' + f.qualifiedName + ' from the browser — ' +
          (entry ? andList(ce.list.slice(0, 2)) + ' calls it, and so do other microflows' : 'by name from the console, since strict mode is off, although ' + (subs.length ? 'only microflows call it' : 'nothing in the client calls it')) +
          ': it ' + does + ' with whatever arguments the caller gives, and names no current user.' });
    });
  }

  // ---------- a sub-microflow run for a role its own allowed roles leave out (2026-12-20) ----------
  // Mendix checks a microflow's allowed roles when the CLIENT calls it, never when another microflow does. So an
  // orchestrator P the client calls, with Apply entity access off, that calls a sub-microflow S which stores, runs S
  // for every role P allows — also for a role the allowed roles of S leave out. A lead only where S's roles are a
  // real split of P's: they keep at least one role of P that does not administer the application and drop another
  // (a sub-microflow allowed to administrators alone is a helper nobody split by role: four such pairs on the reviewed
  // application were noise). A decision in P that reads the caller's role is not something MxScout reads: a lead.
  function subRoleExcluded(ix, model, findings, ctx) {
    (model.microflows || []).forEach(function (f) {
      if (!f || !f.qualifiedName || f.applyEntityAccess || inMarket(ctx, f.qualifiedName) || !f.graph) return;
      var who = plainCallers(ix, f, ctx);
      if (who.length < 2) return;
      var ce = clientEntry(model, f, ctx);
      if (!ce.list.length) return;
      var seen = {};
      (f.graph.nodes || []).forEach(function (n) {
        var p = (n && n.props) || {};
        if (!n || n.disabled || n.kind !== 'activity' || n.action !== 'MicroflowCallAction' || !p.target || p.target === f.qualifiedName || seen[p.target]) return;
        seen[p.target] = true;
        var sub = ix.micro[p.target];
        if (!sub || !(sub.allowedModuleRoles || []).length || !storesDeep(ix, p.target)) return;
        var may = {};
        callersOf(ix, sub).forEach(function (u) { may[u.name] = true; });
        var kept = who.filter(function (x) { return may[x]; }), left = who.filter(function (x) { return !may[x]; });
        if (!kept.length || !left.length) return;
        var q = function (l) { return andList(l.map(function (x) { return '"' + x + '"'; })); };
        findings.push({ kind: 'sub-role-excluded', priority: 'P2', rank: 2, confidence: 'suspected', flow: f.qualifiedName, sub: p.target, entity: null, entities: [p.target], roles: left.sort(), kept: kept.sort(),
          evidence: [f.qualifiedName + ' has Apply entity access = No, ' + q(who) + ' may call it, and it calls ' + p.target + '.',
            'Allowed roles of ' + p.target + ' (' + sub.allowedModuleRoles.join(', ') + ') let in ' + q(kept) + ' and not ' + q(left) + '.',
            p.target + ' stores or sends something (a commit, a delete, a call out), itself or in what it calls.',
            'Mendix checks a microflow’s allowed roles only when the client calls it, not when a microflow calls it.'],
          doubts: ['Whether a decision in ' + f.qualifiedName + ' keeps ' + q(left) + ' away from the call — a decision that reads the caller’s role is not something MxScout reads: look at what stands in front of the call to ' + p.target + '.'],
          text: q(left) + (left.length > 1 ? ' run ' : ' runs ') + p.target + ' through ' + f.qualifiedName + ', although the allowed roles of ' + p.target + ' leave ' + (left.length > 1 ? 'them' : 'it') +
            ' out (they let in ' + q(kept) + '): Mendix does not check a sub-microflow’s allowed roles when a microflow calls it, and ' + f.qualifiedName + ' does not apply entity access.' });
      });
    });
  }

  // ---------- allowed roles on a microflow nothing in the client calls (MXS-305) ----------
  // Allowed roles say who may call a microflow from the browser; a microflow only the server runs — called by other
  // microflows, a scheduled event, After startup, an event handler — runs whatever roles it has. Roles on it open a
  // way in nobody uses: the console calls it with any arguments. Our rule, derived from that mechanism: the Mendix
  // documentation explains it but does not word it as a recommendation. A cleanup item, never a risk.
  // The callers that run on the server; anything else (a page, snippet, layout, nanoflow, menu, navigation, a
  // published REST, OData or web service, its authentication microflow, a kind we do not know) is a client trigger.
  var SERVER_CALLERS = { microflow: 1, 'scheduled event': 1, 'App Settings': 1, rule: 1, 'domain model': 1, workflow: 1,
    'import mapping': 1, 'export mapping': 1, queue: 1 };
  // MXS-391: only with strict mode on — then the browser cannot start these, and they are leftover logic with roles
  // (a P3 finding); with it off the console calls them by name, and the ones that store or send are guard-sub-callable.
  function rolesUnused(ix, model, out, ctx) {
    if (!model.meta || !model.meta.knowsCallSites || !ix.userRoles.length || !strictOn(model)) return;
    var said = {};
    out.findings.forEach(function (f) { if (f.kind === 'sub-callable') said[f.flow] = true; });
    out.notes.forEach(function (n) { if (n.kind === 'role-wider') said[n.flow] = true; });
    (model.microflows || []).forEach(function (f) {
      if (!f || !f.qualifiedName || said[f.qualifiedName] || inMarket(ctx, f.qualifiedName) || f.url) return;
      var cb = f.calledBy || [];
      if (cb.some(function (c) { return !c || !SERVER_CALLERS[c.kind]; })) return;
      var who = plainCallers(ix, f, ctx);
      if (!who.length) return;
      var kinds = uniq(cb.map(function (c) { return c.kind; }));
      var by = !cb.length ? 'nothing calls it'
        : 'only ' + andList(kinds.map(function (k) { return k === 'App Settings' ? 'After startup' : k === 'domain model' ? 'an event handler' : k + 's'; })) + ' call it';
      out.notes.push({ kind: 'roles-unused', module: f.module || f.qualifiedName.split('.')[0], flow: f.qualifiedName, roles: who.sort(), callers: kinds,
        doubts: model.meta.readsFlowUrls ? [] : ['This model was read before MxScout read microflow URLs: one of these may have a URL of its own.'],
        text: andList(who.map(function (x) { return '"' + x + '"'; })) + ' may call ' + f.qualifiedName + ', yet ' + by +
          ': no page, nanoflow, menu or published service does. With strict mode on the browser cannot start it, but it is leftover logic with roles that becomes a hole as soon as a page or nanoflow calls it.' });
    });
  }

  // ---------- a role a published service lets in by password that also opens pages (MXS-305) ----------
  // A REST or OData service that accepts Basic authentication and not the browser session is called by another
  // system with a user name and password. When the user role that holds its module role also opens pages, that
  // password signs in to the application as well, and the people who use the role may call the service. An
  // integration account should hold a user role that opens no page. Not for a SOAP web service: it is not gated by
  // roles. Never about a role that administers the application.
  function serviceRolePages(ix, model, notes, ctx) {
    var admins = (ctx && ctx.admins) || {};
    var byPassword = (model.publishedServices || []).filter(function (s) {
      var a = (s && s.authentication) || [];
      return s && (s.kind === 'REST' || s.kind === 'OData') && a.indexOf('Basic') !== -1 && a.indexOf('Session') === -1 && (s.allowedModuleRoles || []).length;
    });
    if (!byPassword.length) return;
    ix.userRoles.forEach(function (u) {
      if (admins[u.name]) return;
      var holds = function (mrs) { return (mrs || []).some(function (m) { return u.moduleRoles.indexOf(m) !== -1; }); };
      var services = byPassword.filter(function (s) { return holds(s.allowedModuleRoles); });
      if (!services.length) return;
      var pages = (model.pages || []).filter(function (p) { return p && holds(p.allowedModuleRoles); }).length;
      if (!pages) return;
      var names = services.map(function (s) { return s.qualifiedName || s.name; }).sort();
      notes.push({ kind: 'service-role-pages', userRole: u.name, services: names, pages: pages,
        text: '"' + u.name + '" calls ' + andList(names) + ' with a user name and password, and opens ' + pages + ' page' + (pages > 1 ? 's' : '') +
          ': the account an integration signs in with is also a way in to the application, and the people who hold the role may call the service' + (names.length > 1 ? 's' : '') + '.' });
    });
  }

  // ---------- a flow offered to fewer roles than may call it (rules 5, MXS-173) ----------
  // Allowed roles are what the runtime enforces; the pages are what the application offers. A role that may call a
  // flow although no page, snippet or nanoflow it can reach offers it reaches it only from the console — a surface
  // nobody meant to open. Worth knowing: often a role given "just in case".
  // Rules 6 (C3): a lead per flow, never about a role that administers the application, and only for a flow that
  // stores or sends something (C2.2) — 28 of 76 flows the review read were listed for administrators alone.
  function roleWider(ix, r, notes, ctx) {
    if (r.kind !== 'microflow' || !r.triggers.length) return;
    var admins = (ctx && ctx.admins) || {};
    if (!storesDeep(ix, r.qualifiedName)) return;
    var offered = {};
    r.triggers.forEach(function (tr) {
      var pg = tr.pageKind === 'page' ? ix.page[tr.page] : null;
      var mrs = pg ? (pg.allowedModuleRoles || []) : null;
      var byRole = tr.conditions.map(function (c) { return c.cond && c.cond.roles; }).filter(function (x) { return x && x.length; });
      ix.userRoles.forEach(function (u) {
        if (mrs && mrs.length && !u.moduleRoles.some(function (m) { return mrs.indexOf(m) !== -1; })) return;
        if (byRole.some(function (rs) { return !rs.some(function (m) { return u.moduleRoles.indexOf(m) !== -1; }); })) return;
        offered[u.name] = true;
      });
    });
    var extra = r.callers.filter(function (n) { return !offered[n] && !admins[n]; });
    if (!extra.length || !Object.keys(offered).length) return;
    var note = { kind: 'role-wider', flow: r.qualifiedName, flowKind: r.kind, roles: extra.sort(), offeredTo: Object.keys(offered).sort(),
      text: andList(extra.map(function (x) { return '"' + x + '"'; })) + (extra.length > 1 ? ' may call ' : ' may call ') + r.qualifiedName +
        ', and no page, snippet or nanoflow offers it to ' + (extra.length > 1 ? 'them' : 'it') + ': every trigger of it is on a page or in a container kept to ' +
        andList(Object.keys(offered).sort().map(function (x) { return '"' + x + '"'; })) + '. From the console it still runs.' };
    if (r.bare) note.facts = [bareFact(ix, r)];
    notes.push(note);
  }
  // What one call of a flow with no object parameter works on: the rows it fetches from the database itself, by XPath.
  function bareFact(ix, r) {
    var f = ix.micro[r.qualifiedName] || {}, rows = [];
    ((f.graph && f.graph.nodes) || []).forEach(function (n) {
      var p = n.props || {};
      if (n.disabled || n.kind !== 'activity' || n.action !== 'RetrieveAction' || p.source !== 'From database' || !p.entity) return;
      var row = p.entity + (p.xpath ? ' ' + oneLine(p.xpath) : ' (no XPath: every row)');
      if (rows.indexOf(row) === -1) rows.push(row);
    });
    return ((f.parameters || []).length ? 'No object parameter' : 'No parameters') + ', Apply entity access = ' + (r.applyEntityAccess ? 'Yes' : 'No') + ': the caller hands it nothing to narrow it by, so one call works on ' +
      (rows.length ? (r.applyEntityAccess ? 'the rows the caller’s own rules allow of ' : 'every row of ') + andList(rows.slice(0, 3).concat(rows.length > 3 ? [(rows.length - 3) + ' more'] : [])) + '.'
        : 'whatever the flows it calls fetch: it retrieves nothing from the database itself.');
  }

  // The same answer for the same model object, worked out once: the
  // microflow window and Security both ask, and the model does not change
  // under them (a replaced model is a new object).
  var cache = typeof WeakMap === 'function' ? new WeakMap() : null;
  function of(model) {
    if (!model || typeof model !== 'object' || !cache) return analyse(model);
    var hit = cache.get(model);
    if (!hit) { hit = analyse(model); cache.set(model, hit); }
    return hit;
  }

  // A flow's drawing as editscope.js reads it: its steps, which are
  // reachable, and for a set of steps the decisions in front of all of them
  // — every path to each passes the decision, and one of its branches
  // reaches none (a toggle that changes the value on both branches is not
  // guarded by its own decision). Null without a drawing.
  function frontOf(flow) {
    var G = graphOf(flow);
    if (!G) return null;
    var D = decisionsOf(G);
    return { nodes: G.nodes, reachable: D.reachable, before: function (ids) {
      ids = [].concat(ids);
      return D.list.filter(function (d) {
        return ids.every(function (id) { return id !== d.node.id && D.reachable[id] && !d.without[id]; }) &&
          d.branches.some(function (b) { return ids.every(function (id) { return !b[id]; }); });
      }).map(function (d) { return d.node; });
    } };
  }

  // A condition on a trigger, as a person reads it.
  function conditionText(c) {
    var cond = (c && c.cond) || {}, head = c && c.editable ? 'editable when ' : 'shown when ';
    if (cond.expression) return head + oneLine(cond.expression);
    if (cond.attribute) return head + shortName(cond.attribute.slice(0, cond.attribute.lastIndexOf('.'))) + '.' + shortName(cond.attribute) + ' is ' + ((cond.values || []).join(' or ') || 'set');
    if (cond.roles) return head + 'the user has ' + cond.roles.join(' or ');
    return head + 'a condition';
  }

  // Does a flow, or anything it calls, store or send (storesDeep)? For secrisks.js, which asks it of a published
  // service's operations; the index is made once per model.
  var storeIx = typeof WeakMap === 'function' ? new WeakMap() : null;
  function stores(model, qn) {
    if (!model || typeof model !== 'object') return false;
    var ix = storeIx && storeIx.get(model);
    if (!ix) { ix = indexModel(model); if (storeIx) storeIx.set(model, ix); }
    return !!ix.micro[qn] && storesDeep(ix, qn);
  }

  window.MxGuards = { analyse: analyse, of: of, VERDICT_TEXT: VERDICT_TEXT, stepWord: stepWord, conditionText: conditionText, frontOf: frontOf, refsIn: refsIn,
    stores: stores, openService: openService,
    serverChecks: serverChecks, stateKind: function (model, entityQn, name, opts) {
      var was = legacyNames; legacyNames = !!(opts && opts.legacyNames);
      try { return stateKind(indexModel(model || {}), entityQn, name); } finally { legacyNames = was; }
    }, namedState: function (name, opts) { var was = legacyNames; legacyNames = !!(opts && opts.legacyNames); try { return namedState(name); } finally { legacyNames = was; } } };
})();
