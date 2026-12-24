Welcome to your new TanStack Start app!

# Getting Started

To run this application:

```bash
pnpm install
pnpm dev
```

## First admin and sign-in

Apply the database schema before starting the app:

```bash
pnpm db:push
```

For local development, put these values in `.env.local`:

- `SISLAB_BOOTSTRAP_SECRET`: a random secret configured for the app.
- `BOOTSTRAP_ADMIN_SECRET`: the same secret, supplied when running the one-time bootstrap command.
- `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_NAME`, and `BOOTSTRAP_ADMIN_SURNAME`: the first administrator's sign-in email and display name.
- `BOOTSTRAP_ADMIN_PASSWORD`: the first administrator's password (at least 12 characters).

The bootstrap command loads `.env.local` automatically. In deployment, provide
the same values through the deployment's secret mechanism instead. Then run:

```bash
pnpm admin:bootstrap
```

The command has no HTTP endpoint, requires a password of at least 12
characters, and refuses to run once an admin role exists. No password or
bootstrap secret is stored in the repository. Use `/v2/sign-in` to authenticate;
sessions are stored as token hashes and expire after 12 hours.

## Legacy catalog seed

`pnpm db:seed` loads the labs, careers, subjects and lab exercises saved from
the legacy SISLAB API in `docs/legacy-data`. It reads `DATABASE_URL` from
`.env.local`. You can run it again safely. It adds only the catalog names and
exercises that are missing and leaves existing rows unchanged.

The adapter in `src/lib/legacy-seed.ts` seeds legacy quantities as per team. A
reagent or equipment item without a legacy quantity has no amount, and a waste
entry keeps only the fields the legacy record had.

## Legacy request history

The "SISLAB anterior" section of Reportes shows the requests made in the
previous SISLAB. They live in the `legacy_requests` table. To fill it, export
the MongoDB data and import the file. In Git Bash or another POSIX shell:

```bash
ssh unison-isi 'mongosh --quiet --norc sislab --eval "$(cat)"' < scripts/export-legacy-requests.js > legacy-requests.json
pnpm db:import-legacy legacy-requests.json
```

The export only reads. The import writes to the database in `DATABASE_URL`, so
apply the migrations there first. You can run both again: known requests are
updated, new ones are added and none are deleted. The import leaves out requests
from the test accounts listed in `src/lib/legacy-requests.ts`. The file holds professors'
names, so git ignores it.

## Integration tests

To verify authentication against PostgreSQL, create a dedicated empty test
database, apply migrations to it, set `DATABASE_URL_TEST` to its connection
string, and run `pnpm test:integration`. The integration test provisions and
removes its own admin account; do not point it at production data.

# Building For Production

To build this application for production:

```bash
pnpm build
```

## Styling

This project uses [Tailwind CSS](https://tailwindcss.com/) for styling.

### Removing Tailwind CSS

If you prefer not to use Tailwind CSS:

1. Remove the demo pages in `src/routes/demo/`
2. Replace the Tailwind import in `src/styles.css` with your own styles
3. Remove `tailwindcss()` from the plugins array in `vite.config.ts`
4. Remove `@tailwindcss/vite` and `tailwindcss` from `package.json`

## Linting & Formatting

This project uses [Biome](https://biomejs.dev/) for linting and formatting. The following scripts are available:


```bash
pnpm lint
pnpm format
pnpm check
```


## Shadcn

Add components using the latest version of [Shadcn](https://ui.shadcn.com/).

```bash
pnpm dlx shadcn@latest add button
```



## Routing

This project uses [TanStack Router](https://tanstack.com/router) with file-based routing. Routes are managed as files in `src/routes`.

### Adding A Route

To add a new route to your application just add a new file in the `./src/routes` directory.

TanStack will automatically generate the content of the route file for you.

Now that you have two routes you can use a `Link` component to navigate between them.

### Adding Links

To use SPA (Single Page Application) navigation you will need to import the `Link` component from `@tanstack/react-router`.

```tsx
import { Link } from "@tanstack/react-router";
```

Then anywhere in your JSX you can use it like so:

```tsx
<Link to="/about">About</Link>
```

This will create a link that will navigate to the `/about` route.

More information on the `Link` component can be found in the [Link documentation](https://tanstack.com/router/v1/docs/framework/react/api/router/linkComponent).

### Using A Layout

In the File Based Routing setup the layout is located in `src/routes/__root.tsx`. Anything you add to the root route will appear in all the routes. The route content will appear in the JSX where you render `{children}` in the `shellComponent`.

Here is an example layout that includes a header:

```tsx
import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'My App' },
    ],
  }),
  shellComponent: ({ children }) => (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <header>
          <nav>
            <Link to="/">Home</Link>
            <Link to="/about">About</Link>
          </nav>
        </header>
        {children}
        <Scripts />
      </body>
    </html>
  ),
})
```

More information on layouts can be found in the [Layouts documentation](https://tanstack.com/router/latest/docs/framework/react/guide/routing-concepts#layouts).

## Server Functions

TanStack Start provides server functions that allow you to write server-side code that seamlessly integrates with your client components.

```tsx
import { createServerFn } from '@tanstack/react-start'

const getServerTime = createServerFn({
  method: 'GET',
}).handler(async () => {
  return new Date().toISOString()
})

// Use in a component
function MyComponent() {
  const [time, setTime] = useState('')
  
  useEffect(() => {
    getServerTime().then(setTime)
  }, [])
  
  return <div>Server time: {time}</div>
}
```

## API Routes

You can create API routes by using the `server` property in your route definitions:

```tsx
import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

export const Route = createFileRoute('/api/hello')({
  server: {
    handlers: {
      GET: () => json({ message: 'Hello, World!' }),
    },
  },
})
```

## Data Fetching

There are multiple ways to fetch data in your application. You can use TanStack Query to fetch data from a server. But you can also use the `loader` functionality built into TanStack Router to load the data for a route before it's rendered.

For example:

```tsx
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/people')({
  loader: async () => {
    const response = await fetch('https://swapi.dev/api/people')
    return response.json()
  },
  component: PeopleComponent,
})

function PeopleComponent() {
  const data = Route.useLoaderData()
  return (
    <ul>
      {data.results.map((person) => (
        <li key={person.name}>{person.name}</li>
      ))}
    </ul>
  )
}
```

Loaders simplify your data fetching logic dramatically. Check out more information in the [Loader documentation](https://tanstack.com/router/latest/docs/framework/react/guide/data-loading#loader-parameters).


# Demo files

Files prefixed with `demo` can be safely deleted. They are there to provide a starting point for you to play around with the features you've installed.


# Learn More

You can learn more about all of the offerings from TanStack in the [TanStack documentation](https://tanstack.com).

For TanStack Start specific documentation, visit [TanStack Start](https://tanstack.com/start).
