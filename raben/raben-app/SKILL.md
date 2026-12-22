---
name: raben-app
description: Jak wygląda aplikacja Mendix grupy Raben (HeadQuarters, Intercom, OneVerse, License 2.0 i każda nowa) – moduły startowe MDM_Generic + MDM ze specjalizacjami, MDM.Account zamiast Administration.Account, MxAdmin z OIDC, moduł Queues, Raben Design System (RabenDesign / Theme), dane i konta wypychane z HeadQuarters, role z HQ i ARM; bez MyFirstModule. Warstwa Raben nad ogólnymi skillami MxCraft, które zostają neutralne. Używaj, gdy Karol planuje, buduje albo sprawdza aplikację Raben – „nowa aplikacja Raben”, „start Raben”, „jak w HQ”, „wzorzec Raben”, „MDM_Generic”, „Raben Design System”, „/raben-app”.
---

# raben-app – jak wygląda aplikacja Raben

Ogólne skille (mendix-plan, mxcraft-model, mxcraft-workflow) nie znają Raben i tak ma zostać. Ten skill dokłada
to, co jest wspólne dla aplikacji Raben. Gdy coś się tu nie zgadza z ogólnym skillem, w aplikacji Raben wygrywa ten.
Zbiór zasad rośnie w tickecie LIC-16 („Raben Starting Point”); zmiany zasad zapisuj tutaj.

Wzorce czytasz z prawdziwych aplikacji (tylko odczyt): `~/Mendix/HeadQuarters-main`, `~/Mendix/Intercom-main`,
`~/Mendix/OneVerse-main`. Moduły: `python3 -I $MXCRAFT_SKILLS/tools/mpr/model.py ls <projekt>`, dokumenty:
`model.py find <projekt> <tekst> --module <M>`.

## 1. Moduły startowe

| Moduł | Skąd | Po co |
|---|---|---|
| `MDM_Generic` | z HeadQuarters, bez zmian | odbiornik danych z HQ: usługa REST `mdm/` (`POST cu/*`, `PATCH d/*`), encje `*Generic`, rola modułu `Rest` |
| `MDM` | własny w każdej aplikacji | specjalizacje encji MDM_Generic i mikroflowy umowy (pkt 2) |
| `MxAdmin` | wzorzec z HQ | `MxAdmin.AfterStartUp` (start aplikacji, w nim `OIDC.ASU_OIDC_Startup`) |
| `Queues` | wzorzec z HQ / Intercom | kolejka zadań: `Queues.QueuedItem`, `QueueConfiguration`, przykłady w folderze `_USE_ME`, sprzątanie i statystyki jako zdarzenia harmonogramu |
| `RabenDesign` albo `Theme` | Raben Design System | wygląd Raben (pkt 5) |

Marketplace w każdej aplikacji Raben: `OIDC`, `Encryption`, `CommunityCommons`, `UserCommons`, `ExcelImporter`,
`MxModelReflection`, `DataWidgets`, `Atlas_Core`; często `AuditTrail`. `Administration` zostaje, ale nic w nim
nie budujemy.

Czego nie ma: `MyFirstModule` (z pustej aplikacji usuwamy moduł, `MyFirstLogic` i `Home_Web`; stronę startową
daje własny moduł aplikacji), `Administration.AppUser`, własne dokumenty w `Administration`.

## 2. MDM_Generic → MDM (umowa)

1. Encje MDM to specjalizacje: `MDM.BusinessUnit` ← `MDM_Generic.BusinessUnitGeneric`, `MDM.Country` ←
   `CountryGeneric`, `MDM.Depot` ← `DepotGeneric`. Depot jest potrzebny, nawet gdy aplikacja go nie używa.
2. Konto: `MDM.Account` specjalizuje `System.User` i zastępuje `Administration.Account`. Nie zakładamy innej
   encji użytkownika.
3. MDM_Generic woła po nazwie mikroflowy z folderu `MDM/MDM_Generic/Microflows`: GetOrCreateBU,
   GetOrCreateCountry, GetOrCreateDepot, DeactivateOrDeleteBusinessUnit, DeactivateOrDeleteCountry,
   DeactivateOrDeleteDepot, DeactivateOrDeleteAccount, CreateUpdateAccountInternal, GetUserRoleGUID,
   ShowPasswordForm, ChangePassword. Nazwy, parametry i wyniki jak w HeadQuarters.
4. Pola potrzebne tylko tej aplikacji dodajesz na specjalizacji w MDM (jak `CostCenter` na `MDM.BusinessUnit`
   w Intercom), nigdy w MDM_Generic.
5. Jednostki aplikacji, z których coś zależy (limity, przydziały), wyłączamy, a nie usuwamy.

## 3. Dane i konta z HeadQuarters

1. HQ wypycha jednostki, kraje, oddziały i konta do zarejestrowanych aplikacji: `POST {AppUrl}/rest/mdm/cu/<X>`,
   `PATCH /mdm/d/<X>`. HQ sam bierze słowniki z OneVerse. Aplikacja nie odpytuje HQ (HQ nie ma GET).
2. Rejestracja to dane w HQ, nie zmiana modelu: rekord `MDM_HQ.Application` (AppUrl, Active, flagi danych,
   RestUser i RestPassword).
3. W aplikacji: konto usługi sieciowej z rolą, która ma tylko `MDM_Generic.Rest`. Jego login i hasło idą do HQ.
4. HQ nie ponawia nieudanych wysyłek, a OneVerse kasuje jednostki bez śladu: gdy aplikacja potrzebuje pełnej listy,
   dodaj nocne uzgodnienie `GET {OneVerse}/rest/mdm/get/BusinessUnit` i `Country` (bez `Since`, łączenie po HQID).

## 4. Logowanie i role

1. Logowanie: OIDC z Marketplace na Entra ID, start w `MxAdmin.AfterStartUp`. Każda aplikacja ma swój OIDC.
2. Role: rejestrowane w HQ (`AppUserRole`, `UserRoleGUID` = ModelGUID roli w aplikacji, `ReferenceType` daje zakres,
   np. jednostki); dostęp nadaje i odbiera ARM, a HQ wysyła konto przez `cu/AccountInternal`.
3. Uwaga: konto Rest może przez `cu/AccountInternal` nadać dowolną rolę. Daj mu wyłącznie `MDM_Generic.Rest`.

## 5. Wygląd: Raben Design System

0. Ekrany z klocków (makieta → strona z klocków → porównanie → lista braków): ogólny skill `mxcraft-bricks` z mxcraft-skills,
   neutralny, na CSS samego Atlasa. Aplikacje Raben używają go z profilem CSS Raben z kitu RDS
   (`~/Mendix/RabenDesignSystem-main-wt/BRICKS/bricks/kit`: `raben.css`, Barlow, logo, strony Raben); to zostaje u Raben i do
   skilla ogólnego nie wraca.
1. Moduł `RabenDesign` z Marketplace. Od 2026-11-06 to nowy komponent liczony od 1.0.0 (Marketplace nie przyjmuje
   niższego numeru pod starą nazwą). Wersję w aplikacji pokazuje `model.py ls` (2026-11-10: Intercom 1.7.1, HeadQuarters
   i OneVerse jeszcze 1.1.6). Źródło: aplikacja `~/Mendix/RabenDesignSystem-main` (opis w jej README; instalacja i klasy
   Data grid 2 w `~/Projects/RabenDesignSystem/README.md`). Paczkę robi `mx create-module-package`
   (`~/Projects/General/raben-design-system/gen/package.sh`).
   Zawiera: Atlas_Core 4.5, 12 layoutów (`RabenDesign_Sidebar`, `_SidebarSecondMenu`, `_TopBar`, `_Anonymous` dla
   niezalogowanych, okna `_PopUp` i `_PopUpRight` z wariantami `_Header`/`_Footer`/`_HeaderFooter`), szablony stron
   `Login` i `AnonymousRedirect` („Raben · Logins”), pozostałe szablony i building blocki „Raben · …” (bez przedrostków
   `BB_`/`PT_`), snippety `PageHeader` i `UserMenu` oraz `raben-grid.js`, `login.html` i logo w `resources/raben/`.
   Strony aplikacji stoją na layoutach RabenDesign, nie na `Atlas_Default`.
   Nie zawiera (usunięte w RDS-18, commit 4adbba2): akcji toastu, kopiowania i powiększania (`ACT_*`), skryptów
   `toasts.js`, `grid-min-width.js`, `side-menu.js` i `toggle-password.js`, design properties (plik jest pusty) ani stylów
   tabel z Intercom (linie tabeli to styl Atlasa `datagrid-bordered`). Paczki i notatki w `~/Projects/RabenDesignSystem/dist`
   (do 1.2.0) są sprzed tej zmiany.
2. Każda aplikacja Raben ma moduł `CustomStyling` (UI resources, w *App Settings → Theme* po RabenDesign; kolejność
   ustawia `tools/mpr/theme_order.py`) z nadpisaniami i stylami własnych ekranów. RabenDesign jest ogólny: to, co przyda
   się każdej aplikacji Raben, idzie do RabenDesign jako ticket RDS. Styl globalny jednej aplikacji (toasty, kopiowanie,
   przypięte kolumny tabel) wybiera i trzyma ta aplikacja: w `CustomStyling`, we własnym module pomocniczym (Intercom:
   `UIHelpers` z akcją `ShowToast` i `_toast.scss`) albo w skryptach `theme/web/js/`. Bez własnych layoutów logowania
   i okien ani `!important` dopisywanych, żeby przebić RabenDesign (zmień zmienną Atlasa albo `--rb-*`). Nazwa
   `CustomStyling` jest taka jak w Intercom i w README RabenDesign; ogólny skill `mxcraft-theme` mówi `CustomTheme`,
   ale w aplikacji Raben wygrywa ten skill.
3. `theme/web` aplikacji: `custom-variables.scss` (`@import` zmiennych RabenDesign przed `$use-css-variables: true;`,
   własne wartości, np. `:root { --rb-brand-caption: "Intercom"; }`, na końcu import Atlasa), `exclusion-variables.scss`
   (import presetu `../../themesource/rabendesign/web/exclusion-variables`) i `index.html` z
   `resources/raben/raben-grid.js?{{cachebust}}` i własnymi skryptami aplikacji z `theme/web/js/` (`login.html` z
   `resources/raben/login.html` przy logowaniu OIDC). HeadQuarters i OneVerse mają jeszcze własny moduł `Theme`;
   nowa aplikacja bierze RabenDesign z Marketplace i `CustomStyling`. Zasady SCSS: skill `mxcraft-theme`
   (od CRAFT-119 także `mxcraft-template`).
4. Makiety stron w MxScout Team: zestaw Raben to `reference/design-kit.json`, wersja 2.0.0 (2026-11-04): pełny CSS
   Raben Design System z artefaktu (bez fontów), ikony jako klasy `rb-i-<nazwa>` z modułu RabenDesign i układ strony
   z prototypu License 2.0; reguły v1 zostały na początku dla starszych makiet. Makietę piszesz markupem RDS (Data
   grid 2, `pageheader`, `card`, `rb-kv`, `rb-tag-*`, `alert-*`, `modal-dialog`), ikony `<i class="rb-icon rb-i-x">`
   (SVG MxScout wycina), strona to `<div class="lp-page">`, popup to `<div class="lp-modal-mock">`. Wzór i generator:
   `~/Mendix/RabenLicense-main/prototype/` (`build.py` prototyp HTML, `mxscout_export.py` makiety planu i ten zestaw).
   Import na serwerze: `docker cp` pliku do `mxscout-team-mxscout-1`, potem w kontenerze ustaw `MXSCOUT_DATABASE_URL`
   z `/proc/1/environ` i `node server/cli.js design-kit import <plik>` (albo Team settings → Design kit); bez tej
   zmiennej CLI zapisuje do pliku `/data/design-kit.json`, którego serwer nie czyta. CSS zestawu ma `max-age` 4 h,
   więc po imporcie Ctrl+F5. Bez zestawu MxScout rysuje neutralnie. Barlow się nie ładuje (font w shadow
   root nie działa, a 200 KB limitu nie mieści fontów), makiety idą fontem systemowym. Zestaw nie trafia do repo
   MxScout. Gdy RabenDesign się zmieni: uruchom `mxscout_export.py --write`, podnieś `version`, zaimportuj ponownie.
5. Ikony w tabelach (Data grid 2): kolumna z ikonami na końcu wiersza (ołówek, kosz, oko) stoi przy prawej krawędzi, gdy
   tabela przewija się w bok, i zajmuje tyle miejsca, ile mają same ikony (Karol, INT-37, 2026-11-04). Nic innego się nie
   przypina: żadnej kolumny z lewej, także MSN ani numeru („tylko prawa z ikonami się trzyma boku, nigdy więcej nic innego”,
   Karol, 2026-12-22). Od RabenDesign 1.13.0 działa to samo w każdej tabeli z `rb-row-actions`; `rb-pin-1`, `rb-pin-2`
   i `rb-pin-left` nic już nie robią i na nowych stronach ich nie dajesz.
6. Strony Raben budujesz jak w Atlasie (Karol, 2026-11-12): RabenDesign nadpisuje klasy i selektory Atlasa, więc
   strona nie dostaje klas, żeby wyglądać jak artefakt. Wartość to pole z etykietą, *Editable* Never i *Read-only style*
   Content only (nie dwa Texty, nie szare pole `Control`); układ to layout grid (col-md-N), kontener i Text z *Render
   mode*, nie `rb-grid-*` ani flex na kontenerze. Klasy na stronie: Atlasa (`card`, `pageheader`, `text-detail`,
   `datagrid-bordered`, spacing) i RabenDesign tylko tam, gdzie Atlas nie ma odpowiednika (`rb-tag-*`, `rb-kpi`,
   przypięcie kolumny `rb-pin-actions` / `rb-row-actions`). Data grid 2 nie dostaje klas „włącz wygląd” (`rb-show-sort`,
   `rb-selectable`, `rb-grid-flush`), a przyciski pagera klas ikon (`rb-pg-*`): to domyślny wygląd RabenDesign.
   Ogólne lekcje: `mxcraft-template/reference/lessons.md` 26-30.
7. Nowa klasa `rb-*` (Karol, 2026-11-13): tylko gdy nie ma innej drogi, bo programista, który sam składa stronę,
   zna klasy Atlasa i Mendix, a klas RabenDesign nie. W porządku są trzy przypadki: Atlas nie ma odpowiednika;
   building block albo szablon RabenDesign, którego wymaga wygląd (klasy przychodzą z blokiem); jedna nietypowa strona
   aplikacji (klasa w `CustomStyling`). Bez przesady w drugą stronę, ale przed dopisaniem klasy sprawdź selektor Atlasa.
7a. Dane tylko do odczytu (podgląd, popup ze szczegółami) projektujesz zawsze tak samo (Karol, 2026-11-16, popupy MDM
   w License: „musimy właśnie tak projektować każdą stronę w Mendix”; makieta https://claude.ai/artifact/2xN2d6xferuH9GgpvdCLmt):
   - data view z *Read-only style* **Content only** (nie Control: szare pole wygląda na wyłączony input); pola dziedziczą;
   - na górze nazwa rekordu (Text, render H4), pod nią kod i stan jako znaczniki (`label label-default` / `label-success`
     w kontenerze `rb-row`), a te wartości nie powtarzają się niżej jako pola;
   - pola: etykieta nad wartością (domyślnie, w layout gridzie po dwie kolumny) albo obok wartości (data view *Form
     orientation* Horizontal: wiersze z cienką linią); oba układy są w RabenDesign od 1.10.1 bez nowych klas;
   - lista (oddziały, jednostki) to wartość pola: kontener z klasą `form-control-static` pod etykietą `control-label`;
   - stopka popupu: po lewej jedno zdanie o źródle i dacie zmiany („Z HeadQuarters, zmiana {data}”), po prawej przyciski
     (stopka data view albo layout `RabenDesign_PopUp_Footer`); bez osobnego pola „Ostatnia zmiana” i akapitu o źródle;
   - błąd wyglądu, który zepsułby to samo każdemu (zakładki, Data grid 2, pola), poprawiasz w RDS
     (`~/Mendix/RabenDesignSystem-main`), potem paczka do Marketplace i podmiana modułu we wszystkich aplikacjach (pkt 8).
7b. Standardy tabel i pól (Karol, 2026-11-16, konta w License):
   - tabela (Data grid 2) ma filtr pod każdym nagłówkiem (tekst, drop-down, data) i na końcu wiersza kolumnę z okiem;
     zasada bez wyjątków (Karol, 2026-11-19, LIC-47 „Kupione” bez filtra): każda kolumna, która pokazuje wartość, ma filtr
     – tekst, liczba (filtr liczbowy z operatorem), data, drop-down dla enumeracji i powiązań; bez filtra tylko kolumna
     ikon/akcji. Brak filtra w narzędziach budowy to luka narzędzia do nauczenia, nie powód, żeby kolumnę zostawić bez filtra;
   - drop-down filtra mówi tymi samymi słowami co kolumna (Karol, 2026-12-03, LIC-133): gdy kolumna Boolean pokazuje
     własne etykiety (znacznik „Otwarty” / „Rozwiązany”, „Aktywny” / „Nieaktywny”), filtr nie zostaje na automatycznych
     Tak / Nie. W Drop-down filter *Automatic options* = No, a w *Options* dwie pozycje: *Caption* jak w kolumnie (tekst
     w języku domyślnym + tłumaczenia), *Value* `'true'` i `'false'` (wyrażenie String). Tak samo enumeracja pokazana
     w kolumnie innymi słowami niż jej podpisy;
   - kolumna z ikonami ma szerokość ikon (*Column width* Auto-fit content, nigdy Auto-fill); tabela bez ikon w wierszach
     nie ma pustej kolumny na końcu: *Column hiding* = No (inaczej przycisk wyboru kolumn dostaje własną pustą kolumnę),
     i żadnej kolumny z pustym nagłówkiem i pustymi komórkami (Karol, 2026-11-30, odbiór stron Intercom: „jak nie ma ikon,
     to nie potrzebujemy tej kolumny – to jest general rule”);
   - pusta tabela („Nie ma jeszcze…”) ma pod nagłówkiem jedną linię, jak tabela z wierszami;
     oko **i dwuklik na wierszu** otwierają szczegóły (Data grid 2 *On click* z wyzwalaczem dwuklik);
   - szczegóły rekordu to popup (wzór 7a), nie osobna strona; to, czego aplikacja nie zmienia (dane z HQ, role z ARM),
     jest tylko do podglądu, role jako chipy (`rb-chips`);
   - pole w focusie ma tylko ciemniejszą ramkę, bez drugiego obramowania (RabenDesign 1.10.1);
   - kody powiązanych rekordów w komórce tabeli (np. jednostki kraju) to chipy w jednej linii (`rb-chips`);
   - strony kont i MDM pochodzą z HeadQuarters: zmiana ich wyglądu w aplikacji wraca do HQ (MDM_Generic / MDM), żeby
     każda aplikacja Raben dostała tę samą postać.
7c. Okna mają cztery szerokości, ustawiane na stronie w *Popup width* (Karol, 2026-12-22: „niektóre potrzebują być szersze,
   bo niepotrzebnie mamy scroll”; wzór: tryb „Dopracowana” w https://claude.ai/artifact/KrZFZ14qhmVkvhjEYE9nmK):
   - 480: pytanie, hasło, jedno lub dwa pola; 640 (domyślna, zostaw 0): do 8 pól w dwóch kolumnach albo mała tabela;
     880: 9–18 pól w trzech kolumnach albo tabela z 4–5 kolumnami; 1200: więcej pól (cztery kolumny), szeroka tabela,
     długie adresy; panel boczny `_PopUpRight` zostaje jak jest;
   - podgląd i edycja tego samego rekordu mają tę samą szerokość; *Popup height* 0; na 1440×900 bez zbędnego przewijania
     w dół, w bok nigdy; na telefonie pola do wpisania jedno pod drugim;
   - zwinięte menu pokazuje samą literę R, bez napisu (Karol, 2026-12-22; w RabenDesign od 1.13.0).
8. RabenDesign w aplikacji jest tylko do odczytu, jak każdy moduł z Marketplace (Karol, 2026-11-16). Nie zmieniasz
   `themesource/rabendesign/**` ani dokumentów modułu RabenDesign w aplikacji, także przy drobnej poprawce z komentarza
   testera. RDS to rodzic aplikacji. Kolejność przy każdej stronie i każdej poprawce wyglądu:
   - najpierw RDS taki, jaki jest: strona z klas Atlasa, building blocków i szablonów RabenDesign (pkt 6 i 7); to priorytet;
   - dopiero gdy tak się nie da, `CustomStyling` tej aplikacji (zmienna Atlasa, `--rb-*` albo selektor w module);
   - poprawka w RDS tylko wtedy, gdy błąd jest naprawdę w RDS, czyli zepsułby stronę każdemu, kto użyje tego samego
     elementu RDS zgodnie z jego zasadami (sprawdź na stronie showcase RDS albo w drugiej aplikacji). Błąd z tego, jak
     ta jedna strona jest złożona, albo potrzeba tylko tej aplikacji to nie błąd RDS: poprawiasz stronę albo `CustomStyling`.
   RDS jest jeszcze w budowie, więc prawdziwe błędy się zdarzą. Taki błąd idzie jako ticket RDS do projektu raben-design-system: poprawka w
   `~/Mendix/RabenDesignSystem-main`, nowa paczka na Marketplace, potem osobny ticket aplikacji „RabenDesign X.Y.Z”,
   który podmienia moduł w całości i niczego w nim nie dopisuje. Commit aplikacji zmieniający `themesource/rabendesign`
   musi być w całości równy paczce danej wersji. Wzór błędu: Intercom INT-89, INT-95–102 i INT-107 poprawiały style
   prosto w RabenDesign; sprząta to ticket INT-120.
9. Fonty (Karol, 2026-12-03, RDS-29; zmiana RDS-31, 1.12.0): tekst interfejsu (tabele, pola, przyciski, menu, etykiety,
   chipy) w **IBM Plex Sans** (do 1.11.x był Inter), nagłówki (h1–h5, display, tytuł pageheadera, tytuł popupu i modala,
   nagłówek logowania) w **Barlow**. Barlow w małych pogrubionych tekstach jest wąski i źle się czyta. Tokeny w RDS:
   `$rb-font` / `--rb-font` i `$rb-font-head` / `--rb-font-head`, oba fonty jako woff2 w module, bez CDN. Aplikacja nie
   ustawia własnego `font-family` ani nie wczytuje fontów: bierze je z RabenDesign.

## 6. Znane pułapki

- MDM_Generic z HQ nie importuje się czysto: jest sklejony z MDM, myConnect i Integration, a wersje w HQ
  i Intercom się rozjechały. Nowa aplikacja bierze paczkę „MDM_Generic + minimalny MDM” (HQ-5).
- Ponawianie w module Queues z HQ nie działa dobrze; gdy zadanie musi się ponawiać, rozważ Task Queue Mendix 11
  i zapisz decyzję w planie.
- `MDM_Generic.CreateUpdateAccountEntraID` zakłada tylko użytkowników aplikacji, nie wszystkich pracowników.

## 7. Plan i budowa
- Plan aplikacji Raben robisz skillem `mendix-plan`, a moduły z pkt 1 i encje z pkt 2 wpisujesz od razu jako
  start (Sprint Zero), nie jako decyzję do podjęcia.
- Zasady Raben nie trafiają do `mxcraft-skills` ani na tablicę Craftsman (Karol, 2026-11-01). Nowa zasada Raben
  idzie tutaj i do LIC-16.
- Repo aplikacji Mendix Raben trzyma tylko to, czego używa Mendix (`*.mpr`, `mprcontents/`, `theme/`, `themesource/`, `javasource/`, `javascriptsource/`, `widgets/`, `userlib/`, `vendorlib/`, `resources/`, `nativemobile/`, `theme-cache/`, `data-snapshot.zip`, `.gitignore`); bez README, notatek, skilli, `mxscout/` i skryptów, notatki idą do ticketu albo MxScout (CRAFT-141). Tandem commituje tylko te ścieżki (TAN-317); sprzątanie starych plików: osobny ticket na aplikację (Intercom INT-119).

## 8. Pokazywanie aplikacji Karolowi
- Każdą aplikację Mendix, którą Karol ma obejrzeć (ticket, poprawki, nowa wersja), wystawiasz na jej demo
  `*.seajack.dev` i dajesz mu ten link, nie tunel SSH (Karol, 2026-11-04). Wejście przez Cloudflare Access:
  e-mail Karola przechodzi.
- Demo i paczka są w rejestrze `~/Mx/demo-domains.json` (np. Intercom → `intercom-demo.seajack.dev`,
  `~/Mx/demo/_packages/Intercom.mda`). Nową paczkę bierzesz z kopii testowej (`~/Mendix/<App>-TEST/app/*.mda`),
  starą zostawiasz jako `.prev`, potem w `~/Projects/Tandem`: `node bin/demo-domain.js stop|start|status <host>`.
- Sprawdzasz, że demo serwuje nową wersję (reguła lub tekst ze zmiany) i że adres publiczny kieruje do logowania
  Access. Aplikacja bez wpisu w rejestrze dostaje go przez `demo-domain.js add` (zasady wejścia: Raben przez
  Access, Karol bezpośrednio).
- **Karol nie podaje maila ani kodu** (Karol, 2026-11-25, myClaim: „ja nie muszę podawać maila, musimy to mieć
  w skillu”). Karol wchodzi zawsze przez adres dema (`https://<host>`), jak na licence-demo. Przed hostem stoi
  Cloudflare Access (jego sesję Karol już ma), a za nim bramka testerów Tandem z kodem z maila (`lib/tester-gate.js`;
  wysyłka maili nie jest skonfigurowana, więc kod nie przyjdzie). Bramka przepuszcza bez kodu, gdy wpis hosta w
  `~/Mx/demo-domains.json` ma **`cfAccess: {app, team, aud}`**: gateway ufa wtedy mailowi z tokenu Access
  (`accessEmail` w `lib/demo-gateway.js`). `cfAccess` zapisuje `node bin/demo-domain.js sync <host>` dopiero wtedy,
  gdy adres już kieruje do Access, czyli **po** dodaniu hosta w panelu Access (krok 5 niżej). Bez tego `add` zostawia
  `cloudflare: pending` i bramka pyta o mail (myClaim 2026-11-26). Sprawdzenie: wpis ma `cfAccess` z tym samym `aud`
  co licence-demo, `cloudflare.state` = `done`. Link `login <host> --print` (`/_gate/owner#<bilet>`) omija tylko bramkę
  testerów, a nie Access; to zapas. Drzwi przez Tailscale (`tailnet: {port, owners}`, `tailscale serve`, np. 8444 dla
  myclaim-demo) to też tylko zapas. Nie pisz mu „wejdź i zaloguj się mailem”. Konta per rola: ten sam `demo_user`/`test.<rola>` co niżej, hasła tylko
  z `~/Mx/secrets/tester-users.json` (nie drukuj).
- **Nowe demo aplikacji Raben, kolejność** (myClaim 2026-11-25, `myclaim-demo.seajack.dev`):
  1. Paczka: `~/Mendix/<App>-TEST/app/*.mda`, a gdy jej nie ma (myClaim), ostatni build pipeline
     (`$TMPDIR/mxcraft-build/<projekt>/run-1/app.mda`, kopiuj) do `~/Mx/demo/_packages/<App>.mda`.
  2. `node bin/demo-domain.js add <host> <projekt> --port N --admin-port N+1 --db <url …_demo> --mda <plik>
     --tester-domains raben-group.com --tester-emails ksiejek@gmail.com` (porty wolne w `demo-domains.json`, krok 10;
     baza z tym samym wzorcem co inne demo). Stałe runtime w rejestrze ręcznie: `"constants": {…}` (myClaim:
     `MyClaim.Environment`=`Test`, żeby dane testowe się załadowały).
  3. Tunel: wpis `hostname → http://127.0.0.1:4294` przed regułą 404 w `~/Mx/cloudflared/config.yml` (najpierw kopia
     `.bak-RRRR-MM-DD-<temat>`, `cloudflared tunnel --config … ingress validate`), potem
     `launchctl kickstart -k gui/$(id -u)/pl.maclab.cloudflared` (na chwilę zrywa Atlas, Tandem, Trio: zapytaj Karola).
  4. DNS: `cloudflared tunnel route dns 275f5946-59a8-453e-abdd-d13da31e4f8c <host>` (cert.pem jest w `~/.cloudflared`).
  5. Access (brak tokenu API): panel Cloudflare One → Access controls → Applications → „HQ i OneVerse demo (testerzy)”
     → Add public hostname (subdomena + seajack.dev) → Save; przez Claude in Chrome, za zgodą Karola.
  6. `node bin/demo-domain.js roles <host>` (konta per rola, sprawdza logowania i startuje runtime), potem
     `node bin/demo-domain.js sync <host>` (zapisuje `cfAccess`, bez tego bramka pyta Karola o mail) i adres dema
     w odpowiedzi. Adres sprawdź przez `curl --resolve <host>:443:<IP z dig @1.1.1.1>`: lokalny
     resolver trzyma negatywny cache; oczekiwane 302 do `…cloudflareaccess.com`.
