# YIHUI Pour Over — v1.0

Static GitHub Pages app with a shared Firebase Realtime Database. No user sign-in is required.

The app stores a single versioned recipe library at `pourover/library` in the configured database. It waits for a connected read before showing the navigation or recipes. Starter coffees are initialized only when that path is confirmed empty using a transaction. All saves compare the previous revision and payload; conflicts require reload instead of silently replacing another device's changes.

## Firebase rules

For a login-free shared workspace, the recipe path must permit unauthenticated reads and writes. This necessarily allows anyone who can access the endpoint to read or modify the library, not just staff. Do not store private information. Scope rules to this recipe path and avoid opening unrelated database paths. If using the following example, review it in the project's existing rules (do not replace unrelated rules).

```json
{
  "rules": {
    "pourover": {
      "library": {
        ".read": true,
        ".write": "newData.exists()",
        ".validate": "newData.hasChildren(['revision','payload']) && newData.child('revision').isNumber() && newData.child('payload').isString() && newData.child('payload').val().length <= 5000000"
      }
    }
  }
}
```

To migrate existing browser-local recipes, export a JSON backup from the local app, then restore it using Data & Backup in the hosted app. Restoring replaces the shared library for all devices after confirmation.

## Build

Run `npm install`, then `npm run build` to regenerate the static app and stylesheet. Run `npm test` to check cloud read, transaction, and conflict behavior with mock data. GitHub Pages should publish from the main branch root. Source files are in `src`.
