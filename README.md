# HIMALUX AUTO website package

## IMPORTANT: keep both pages together
The homepage and seller form are two separate HTML files that link to one another. Upload **both `index.html` and `sell.html` into the same website folder**. Do not upload only the homepage.

- `index.html` is the HIMALUX AUTO homepage. All “Sell My Car”, “Sell Your Car”, and “Start selling my car” links open `./sell.html`.
- `sell.html` is the guided vehicle-submission form. Its “Back to HIMALUX AUTO” link opens `./index.html`.

## Run locally
1. Extract the ZIP.
2. Keep `index.html` and `sell.html` in the same extracted folder.
3. Open `index.html` in a browser.
4. Click any “Sell My Car” link. It should open the seller form.

For a local web server, run `python -m http.server 8000` in the folder containing both files and visit `http://localhost:8000`.

## Deploy to hosting
Upload **both HTML files together** to the same public folder, normally `public_html` or the site root. If using a static hosting service, deploy the whole folder containing both files. After deployment, test `https://YOUR-DOMAIN/sell.html` directly as well as the homepage button. If you upload only `index.html`, the destination page will not exist and the button cannot open it.

## Included functionality
- Responsive HIMALUX AUTO landing page and sample car inventory
- Separate six-step Sell Your Car form with make/model/variant, year, mileage bands, condition, photo preview, district and required area, contact details, manual expected-price input and final review
- Seller submission document download and email draft to `manmohank995@gmail.com`
- Browser-only prototype owner dashboard and CSV export

## Prototype limitations
- Enquiries are stored only in the browser/device where submitted. They do not automatically reach the owner's inbox or sync across devices.
- The generated document is downloaded by the seller. The email draft must be sent manually, with the report attached.
- Photos are previewed locally, not uploaded to a server.
- The dashboard has no authentication and is not secure.
- Sample listings, prices, photos, and some contact details are placeholders.
- This is not ready for production customer-data collection. A secure backend, database, private photo storage, owner login, and transactional email service are needed before launch.
