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

## Secure enquiries: Vercel + Supabase

The seller form now calls Vercel Functions in `/api`:
- `/api/upload-photo` uploads one JPG, PNG or WebP image (maximum 5 MB) to the private `car-photos` bucket.
- `/api/submit` validates the seller details and writes the enquiry to `public.car_enquiries`.
- `/api/config` exposes only the Supabase public/publishable key for the authenticated dashboard client. It never returns the server secret.

### Vercel environment variables

In Vercel → Project → Settings → Environment Variables, add these values for Production (and Preview if you use it):
- `SUPABASE_URL`: your Supabase project URL.
- `SUPABASE_SECRET_KEY`: your Supabase secret key (or legacy service-role key). Keep this server-only. Never put it in HTML, GitHub, or a `NEXT_PUBLIC_` variable.
- `SUPABASE_ANON_KEY`: your Supabase anon/public key (or publishable key). This key is designed to be used in the browser; database and storage RLS policies protect the data.

After saving environment variables, redeploy the Vercel project.

### Private photo viewing policy

Run the following SQL once in Supabase SQL Editor. It allows only users listed in `public.admin_users` to create signed read URLs for objects in the private `car-photos` bucket.

```sql
create policy "Admins can view car photos"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'car-photos'
  and exists (
    select 1 from public.admin_users
    where user_id = (select auth.uid())
  )
);
```

### Owner dashboard

Open `/admin.html` and sign in using the administrator account created in Supabase Authentication. The dashboard reads and updates enquiries through Supabase Row Level Security. It creates short-lived private photo links only for authorized administrators.

### Important before launch

- Add the Vercel environment variables above and redeploy.
- Run the private-photo SQL policy above.
- Test a real enquiry and confirm it appears in the dashboard.
- Add email and WhatsApp notifications as a separate step; they are not active yet.
- The upload endpoint uses a server-side secret and a random object name. Consider adding rate limiting / bot protection before advertising the form widely.
