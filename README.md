# TRUE KIDS ERP (Next.js)

School ERP for True Kids preschools: head office, franchises, school admins, teachers, front desk and parents.
It is built with Next.js (App Router) and has the same design and features as the original single-file `TRUE KIDS ERP.html`.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start   # production
```

Demo logins (password `demo`): `admin` (head office), `tk001` (school admin), `tk001.sunita` (principal),
`tk001.meera` (teacher), `tk001.smita` (front desk), `9861012345` (parent).

## Where things are

| Path | What it holds |
| --- | --- |
| `src/app/layout.tsx` | Page head, fonts (Baloo 2, Nunito), favicon |
| `src/app/globals.css` | All styles |
| `src/components/ErpShell.tsx` | Login screen, sidebar, main area, modal and toast |
| `src/lib/erp-engine.js` | All screens, sample data and actions (loaded in the browser only) |
| `public/logo.png` | True Kids logo |

## Notes

- Data is saved in the browser's `localStorage` (key `tk-erp-v4`). There is no server database yet, so each browser has its own data. Settings → Data → Reset demo data restores the samples.
- PDF and PNG downloads (receipts, ID cards, report cards, certificates, payslips) use `html2canvas` and `jspdf`.
- Emails are recorded in the Email log only. Sending real email needs an email service.
