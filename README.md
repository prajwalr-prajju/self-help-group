# SHG Digital Record Keeping System

A modern, responsive digital financial record-keeping system designed for women's Self-Help Groups (SHGs) in India.

## Features
- **Role-Based Access Control**: Group Leader (Sanchalika), SHG Member, and NGO Supervisor roles with protected routes.
- **Dynamic Dashboard**: Live KPIs, monthly savings bar chart, loan portfolio chart, recent transactions, upcoming meetings, and quick actions.
- **Member Management**: Auto-generated Member IDs (`SHG-M001`), search, active/inactive filtering, photo upload, and complete member financial profiles.
- **Savings Management**: Weekly/monthly contributions, pending contributions tracker, duplicate prevention, and PDF/Excel statements.
- **Loan & Repayment Management**: Transparent Simple Interest calculator, approval & disbursement workflow, automatic principal/interest allocation, overpayment guard, and printable/PDF repayment receipts.
- **Meeting Management**: Upcoming & completed meetings, member attendance checkboxes, minutes, and resolutions.
- **Cash Book & Automatic Ledger**: Unified Cash Book (`Closing = Opening + Receipts - Payments`), Individual Member Ledger, Group Financial Ledger, and audit-trail safe transaction reversals (no silent deletion of confirmed entries).
- **Reports & Analytics**: 10 dynamic reports with Recharts visualizations, PDF, Excel, and Print support.
- **Documents, Notifications & Bilingual UI**: Document vault, live in-app reminders, and English / Kannada (`ಕನ್ನಡ`) language switch.
- **Storage Modes**: Runs immediately in **Local Storage Development Mode** with realistic Mahila Shakti SHG demo data, or connects to **Firebase (Auth, Cloud Firestore, Storage)** via `.env` or Settings.

## Running Locally
1. Install Node.js LTS (v18+ or v20+)..
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run unit tests:
   ```bash
   npm test
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Build for production:
   ```bash
   npm run build
   ```

## Demo Credentials
- **Group Leader (Sanchalika)**: `sanchalika` / `Password@123`
- **SHG Member**: `kavitha` / `Password@123`
- **NGO Supervisor**: `supervisor` / `Password@123`
# self-help-group
# self-help-group
