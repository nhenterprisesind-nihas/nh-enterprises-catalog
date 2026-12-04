# Premium Product Catalog — Google Sheets Powered

A luxury maroon & gold themed product catalog built with Next.js (App Router). Fetches product data from a Google Sheet and supports retail pricing with invite-only wholesale access and WhatsApp ordering.

## Features

- 📊 **Google Sheets as CMS** — Update products by editing a spreadsheet
- 💰 **Retail Pricing** — MRP and retail prices are public; wholesale prices are served only to eligible members
- 🛒 **Invite-only Wholesale Access** — Wholesale membership requests and server-validated wholesale orders
- 📱 **WhatsApp Ordering** — One-click order submission via WhatsApp
- 🎨 **Luxury Theme** — Maroon & gold responsive design
- 🔍 **Search & Filter** — By category and product name
- 📱 **Mobile Responsive** — Looks great on all devices

## Google Sheet Setup

### Step 1: Create the Sheet

Create a new Google Sheet with these **exact column headers** in Row 1:

| name | description | category | mrp | retail_price | image_url | stock |
|------|-------------|----------|-----|-------------|-----------------|-----------|-------|
| Premium Silk Saree | Handwoven Banarasi silk | Clothing | 12999 | 9999 | 7499 | https://... | 25 |
| Organic Turmeric | 100% pure lakadong | Groceries | 599 | 449 | 349 | https://... | 150 |

### Column Descriptions:

| Column | Type | Description |
|--------|------|-------------|
| `name` | Text | Product name (required) |
| `description` | Text | Short product description |
| `category` | Text | Category for filtering (e.g., Clothing, Groceries) |
| `mrp` | Number | Maximum Retail Price in ₹ |
| `retail_price` | Number | Retail/discounted price in ₹ |
| `image_url` | URL | Direct link to product image |
| `stock` | Number | Available stock quantity (0 = Out of Stock) |

### Step 2: Publish as CSV

1. Open your Google Sheet
2. Go to **File → Share → Publish to web**
3. Select the sheet tab containing your products
4. Choose **Comma-separated values (.csv)** as the format
5. Click **Publish**
6. Copy the generated URL

### Step 3: Configure Environment

Create a `.env.local` file:

```env
NEXT_PUBLIC_SHEET_URL=https://docs.google.com/spreadsheets/d/e/2PACX-YOUR-ID/pub?output=csv
NEXT_PUBLIC_WHATSAPP_NUMBER=919876543210
WHOLESALE_SHEET_URL=https://docs.google.com/spreadsheets/d/e/PRIVATE-CSV-ID/pub?output=csv
```

> **Note:** The WhatsApp number should be in international format without the `+` sign.
> Example: India number 98765 43210 → `919876543210`
> Wholesale prices must be published as a separate CSV with `id` and `wholesale_price` columns. Configure it only as the server-side `WHOLESALE_SHEET_URL`; a `wholesale_price` column in the public product sheet is ignored.

## Quick Start

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build

# Start production server
npm start
```

## Admin Reports Setup

Admin reports require database functions that are not installed automatically by
the app. In the Supabase project connected to this deployment, open the SQL
Editor, run the contents of [`sql/admin_reports.sql`](./sql/admin_reports.sql),
and then reload the Reports page. The script creates the report functions and
grants them to `service_role`.

## Deploy to Vercel

1. Push this project to GitHub
2. Go to [vercel.com](https://vercel.com) → New Project
3. Import your GitHub repo
4. Add Environment Variables:
   - `NEXT_PUBLIC_SHEET_URL` = your published CSV URL
   - `NEXT_PUBLIC_WHATSAPP_NUMBER` = your WhatsApp number
5. Click Deploy

The app will automatically redeploy when you push changes.

## Appearance and Festival Themes

Administrators can manage the site's year-round appearance, automatic or manual
theme, greeting bar, and custom festival dates at `/admin/appearance`. Theme
settings are stored in Supabase. Automatic themes use the Asia/Kolkata date,
custom schedule entries, and built-in annual dates for Pongal, Republic Day,
Independence Day, Christmas, and New Year. Add moon-calendar dates such as
Deepavali, Navaratri, Holi, and Eid to the custom schedule each year.

Preview any theme in the current browser session with `/?theme=<id>`. Supported
IDs are `base`, `peacock`, `royal`, `emerald`, `deepavali`, `navaratri`,
`pongal`, `holi`, `christmas`, `newyear`, `tricolour`, and `eid`.

## How It Works

1. **Data Fetching**: On page load, the app fetches the CSV from your published Google Sheet
2. **Parsing**: PapaParse converts CSV to JSON with proper type casting
3. **Display**: Products are rendered in a responsive grid with category filters
4. **Cart**: Users select a price tier (MRP/Retail/Wholesale) and add to cart
5. **MOQ Enforcement**: Wholesale orders automatically enforce minimum 10 units
6. **Order**: "Submit Order" generates a formatted WhatsApp message with full order details

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Styling**: Tailwind CSS with custom maroon/gold theme
- **CSV Parsing**: PapaParse
- **State Management**: React Context API
- **Deployment**: Vercel-ready

## Tips

- **Image URLs**: Use direct image links (ending in .jpg, .png, etc.). For Google Drive images, use the format: `https://drive.google.com/uc?id=FILE_ID`
- **Stock Management**: Set stock to `0` to show "Out of Stock" overlay
- **Categories**: Add any category name — filters are auto-generated
- **Price Updates**: Just edit the Google Sheet — changes appear on next page load (no rebuild needed!)
