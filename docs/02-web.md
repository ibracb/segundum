# Web application

This document describes how the SegundUM web application is built: its MVC organisation, the presentation technologies and visual design, the responsive layout, the React account panel and the Express server that renders the Handlebars templates.

## Overview and technology stack

The web application (`apps/web`) is the presentation layer of SegundUM. It does not own a database or the domain logic: it reads and modifies data through the REST API exposed by the API Gateway, which routes requests to the corresponding microservice.

It combines two rendering approaches:

- **Public pages** (home, catalogue, monthly history, product detail, how it works, login and registration) are rendered on the server with Express and Handlebars. This keeps the public site simple and delivers complete HTML on the first request.
- **Private area** (the user and administrator account panel at `/account`) is a single-page application built with React, because it needs more interaction: forms, tabs, filters, confirmations and immediate feedback.

| Concern | Technology |
| --- | --- |
| Runtime and web server | Node.js 24 and Express 5.1 |
| Server-side templates | `express-handlebars` 8.0.1 |
| Styling and icons | Bootstrap 5.3.3, Bootstrap Icons 1.11.3 and custom CSS |
| Account panel | React 18.3.1 and React Router 6.28 |
| React build | Vite 5.4.11 |

```mermaid
flowchart LR
    subgraph Browser
        P["Public pages"]
        A["Account panel<br/>React"]
    end

    subgraph Web["web · Express :3000"]
        E["Express app"]
        H["Handlebars templates"]
        S["Static files · CSS · JS"]
        X["/api proxy"]
    end

    G["api-gateway :8090/api"]
    M["Domain microservices"]

    P -->|"HTTP request"| E
    E --> H
    E --> S
    E -->|"shell and bundle"| A
    H -->|"gatewayClient"| G
    A -->|"fetch /api"| X
    E --> X
    X --> G
    G --> M
```

## MVC architecture

The server-rendered part follows the **Model–View–Controller** pattern in an adapted form:

| MVC role | Where it lives | Responsibility |
| --- | --- | --- |
| Controller | Route modules in `server/routes/` and session middleware | Receive the request, read parameters, call the API client, choose the view and redirect or render a response |
| View | Layouts, views and partials in `server/views/` | Present the data as HTML |
| Model | API functions in `server/services/gatewayClient.js` plus the microservices | Provide the data and operations used by the controllers |

This is an adapted MVC, not a classical one with database models inside the application. There is no `models/` directory and no ORM: the web application consults the gateway, and the domain entities and business rules live in the microservices. Likewise, React does not use MVC; the account panel is built from components.

For a public page, the route handler acts as the controller: it prepares the data and renders a Handlebars view. For the private area, Express only checks the session and serves the React shell; after that, navigation and data requests happen in the browser through `/api`.

## Presentation technologies

- **HTML:** Handlebars generates semantic HTML5 pages with a shared head, viewport meta tag, labels for form controls and a skip link. React components use JSX and produce the private views.
- **CSS:** the custom stylesheet `public/css/main.css` defines the visual identity through CSS variables, typography, component styles and media queries. It is loaded after Bootstrap so that its rules customise the framework.
- **Bootstrap:** installed as a dependency and served locally from `node_modules` (not from a public CDN). It provides the responsive grid, components, utilities and icons. Google Fonts is the only external visual resource.
- **Vite:** compiles the React source into `public/app/account.js` and its assets, which Express serves as static files.

## Visual design

The interface follows the visual identity of the University of Murcia: thin borders, restrained corner radii, generous spacing, serif headings and a grid motif in decorative backgrounds.

**Typography.** Cormorant Garamond is used for headings, the logo, prices and large figures; IBM Plex Sans is used for body text, labels, buttons and small uppercase metadata. Both are declared with fallback font families. The base text is `1rem` with a line height of `1.6`, while headings are tighter. The main headings and hero use `clamp()` so that their size adapts smoothly to the viewport; for example, the hero heading ranges from `2.4rem` to `3.6rem`.

**Colour.** The palette is defined once as CSS custom properties and reused by the custom stylesheet and by Bootstrap's own variables:

| Token | Value | Main use |
| --- | --- | --- |
| `--c-blue` | `#0072CE` | Primary colour: links, primary buttons, prices and focus outline |
| `--c-ink` | `#002028` | Text, navigation bar, footer and dark surfaces |
| `--c-paper` | `#EDE9E3` | Warm grey backgrounds for cards, filters and panels |
| `--c-red` | `#E03B23` | Errors and destructive actions, used sparingly |
| `--c-white` | `#FFFFFF` | Page background and text on dark surfaces |

The hero uses the blue background with a 44 px grid drawn with CSS gradients; product thumbnails and the detail visual repeat the grid motif on the warm grey surface.

**Sizes, spacing and box model.** A global `box-sizing: border-box` rule means that widths include padding and borders. Components are built with `1px` borders, a base radius of `6px`, internal padding and gaps declared with Flexbox or CSS Grid; vertical spacing is usually applied with Bootstrap utilities such as `mb-*`, `mt-*`, `g-*` and `gap-*`. Large sections and authentication cards use `clamp()` for their padding. Surfaces are flat: shadows are minimal and reserved mainly for focus feedback.

**Positioning.** Most layout uses normal flow, Flexbox or CSS Grid. Positioning is reserved for specific cases: `relative` on the product image area so that condition and ranking badges can be placed at its corners, `absolute` for the skip link, `sticky` for the catalogue filters and account navigation on wide screens, and `fixed` for the toast container.

**Accessibility and states.** Interactive elements are native links, buttons and form controls with visible labels. Focus is marked with a visible outline, form errors use both colour and text, status badges are legible without relying on colour alone, and `prefers-reduced-motion` and print media queries adapt transitions and page content.

## Responsive layout

The layout follows a **mobile-first responsive design**: the base CSS describes the narrow screen and min-width media queries add columns as space becomes available.

### Bootstrap Grid Layout

Bootstrap is used as a layout system, not only as a set of components. Its 12-column Flexbox grid organises the main page structures, combined with responsive utilities and components such as the collapsible navbar, buttons, forms, alerts, pagination and tables.

| Page or component | Grid classes | Behaviour |
| --- | --- | --- |
| Home hero | `col-12 col-lg-7` and `col-12 col-lg-5` | Text above the steps on mobile; side by side from `lg` |
| Catalogue | `col-12 col-lg-3` filters and `col-12 col-lg-9` results | Filters on top on mobile; 3/9 split from `lg` |
| Product detail | `col-12 col-md-6 col-lg-5` and `col-12 col-md-6 col-lg-7` | Visual and information stack on mobile and sit side by side from `md` |
| How it works | Four `col-12 col-md-6 col-lg-3` cards | One, two or four steps per row |
| Home and history product lists | `row-cols-2 row-cols-md-3 row-cols-xl-4` | Two, three or four cards per row |
| React forms and dashboard cards | `col-12 col-md-6`, `col-12 col-md-8` / `col-12 col-md-4` | Fields and cards stack on mobile and share rows on wider screens |

### CSS Grid

Native CSS Grid is used for components that need a two-dimensional layout or automatic column sizing. Bootstrap's grid remains Flexbox-based; the two systems coexist for different purposes.

- `.category-grid` uses `repeat(auto-fill, minmax(150px, 1fr))` to fit as many category tiles as possible without a specific media query.
- `.product-grid` starts with two columns and grows to three and four columns at wider breakpoints.
- `.stat-grid` lays out the account statistics and `.account-layout` places the account navigation beside the content panel at `992px`.
- CSS Grid also centres icons and initials inside circles and visual areas (`display: grid; place-items: center`).

### Breakpoints and mobile behaviour

Custom media queries align with Bootstrap's breakpoints:

| Width | Main changes |
| --- | --- |
| `< 576px` | Mobile base: two product columns, stacked responsive tables, collapsible filters and navbar |
| `≥ 576px` | Product and statistics grids gain columns |
| `≥ 768px` | Larger product grid gap |
| `≥ 992px` | Account panel becomes a sidebar layout; filters and account navigation become sticky |
| `≥ 1200px` | The navbar search box receives a fixed width |
| `≥ 1400px` | Product grid reaches four columns |

On mobile, the navbar collapses behind a button, the catalogue filters are shown behind a collapsible control, product and form grids stack, and tables using `.table-responsive-stack` turn each row into a block whose cells show their `data-label`. These behaviours rely on Bootstrap JavaScript, the shared script and the media queries.

## React account panel

React is mounted under `/account`. Express checks the session and renders `account.hbs` with the `app` layout; that page contains a root element with the session user injected by the server and loads `/app/account.js`. React Router then takes over with `basename="/account"`.

The source is divided by responsibility:

- `pages/`: one component for each screen (`Dashboard`, `MyProducts`, `Sales`, `Ratings`, `Profile` and the administrator pages).
- `components/`: reusable elements such as `AccountLayout`, `ProductForm`, `CategoryPicker`, `Pager`, `RatingList` and the shared UI helpers in `ui.jsx`.
- `context/`: `AuthContext` shares the current user and `ToastContext` manages temporary notifications.
- `hooks/`: `useFetch` handles loading, error and retry states for asynchronous data.
- `services/`: API modules grouped into one `api` object that calls `/api`.

`AccountLayout` provides the common container, sidebar and content outlet. The `App` component selects user or administrator routes according to the roles of the authenticated user; the backend still enforces the actual permissions.

Interactivity is implemented with standard React state and effects. Local state controls tabs, filters, open forms, pagination and star ratings; `useReducer` manages the product form; contexts provide shared data and notifications. Pages call the API services, show a success or error message, and reload the affected data. For example, the products page separates drafts from products on sale, the sales page switches between purchases and sales and applies lifecycle actions, and the ratings page allows one score from 1 to 5 with an optional comment.

The API layer sends same-origin requests to `/api`, which Express proxies to the gateway. Errors include a message and, where relevant, the affected form field, so the interface can show the error next to the input. A `401` response redirects to the login page.

## Express server and Handlebars templates

`server/app.js` configures `express-handlebars`, serves the static files (`public/`, Bootstrap and Bootstrap Icons), parses JSON, URL-encoded bodies and cookies, and applies two session middlewares. `loadSession` reads the user and token from cookies; the flash middleware exposes single-use messages. A cookie secret is required at start-up. After successful login, the session is stored in `httpOnly` cookies with a one-hour lifetime.

| Area | Templates |
| --- | --- |
| Layouts | `main.hbs` for public pages and `app.hbs` for the React shell |
| Public views | `home`, `catalog`, `history`, `product`, `how-it-works`, `login`, `register` and `error` |
| Partials | `navbar`, `footer`, `flash`, `pagination`, `product-card` and `logo` |
| Account | `account.hbs`, which contains the React root, a loading state and a `<noscript>` warning |

Routes are grouped by responsibility: `site.js` renders the public pages and handles purchase proposals, `auth.js` implements login, registration and logout, and `account.js` protects and serves the React area. Gateway errors are translated into Spanish. Form errors are shown in the corresponding form, unhandled errors are rendered in `error.hbs`, and `/api` errors are returned as JSON.

Public pages also load `bootstrap.bundle.min.js` and `public/js/main.js`. The shared script enables form validation feedback using Bootstrap classes, asks for confirmation before submitting forms marked with `data-confirm`, closes success alerts after a few seconds, limits the birthdate to today and submits catalogue filters when a select changes. The collapsible navbar and filters use the Bootstrap JavaScript bundle.

## Trade-offs and limitations

- **Adapted MVC.** The pattern is visible in the server-rendered part, but controllers are route handlers and the model is accessed through the gateway. The real domain model lives in the microservices.
- **Hybrid interface.** Only the account panel is a React application; public pages are rendered on the server and reload on navigation. This keeps the public site simple, at the cost of maintaining two rendering styles.
- **Two layout systems.** Bootstrap's Flexbox grid and native CSS Grid are both used. Each has a clear role, but developers need to understand both.
- **Custom CSS over Bootstrap.** The custom stylesheet relies on Bootstrap variables and class names. It provides a distinct identity without forking the framework, although changes to Bootstrap may affect those overrides.
- **External fonts.** The intended typography depends on Google Fonts; fallback fonts are declared for when it is unavailable.
- **Testing.** The web CI installs dependencies and verifies the production build, but the interface has no dedicated automated tests yet.

In short, the web application combines server-rendered public pages, a customised Bootstrap design and a React panel for the private area. Each technology has a limited and identifiable role, which keeps the application small while covering both public content and interactive account management.
