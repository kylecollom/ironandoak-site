# Iron & Oak Barber Co. (demo site)

Fictional barbershop built as an Amplify portfolio piece to show off the online booking add-on.
Brand: Iron & Oak design system + brand kit (Claude Design). All business details are fictional.

- Edit page content in `src/`, business details and the service/barber data in `build.py`, then run `python3 build.py`.
- `site/` is what Netlify publishes (booking requests post to Netlify Forms as "booking").
- `preview/` is the same site for the private Claude preview (booking never sends anything).
- Booking availability is simulated in `src/site.js` (deterministic fake bookings per barber and day).
- Stock photo credits: `PHOTO-CREDITS.md` (also shown on gallery.html#credits).
