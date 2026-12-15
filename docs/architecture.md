# Automated Warehouse System for Leo Shop (leo-shop.com.ua)

## Tech Stack
- **Backend:** Node.js + Hono + Prisma ORM
- **Database:** MySQL 8.4 (Docker)
- **Frontend:** Vue 3 (Vite) + SCSS
- **API Testing:** Bruno
- **Project Management:** Git + GanttProject

## User Roles & Permissions
1. **Guest (Unauthenticated Customer):**
   - View product catalog by categories and badges (Hit, Sale, New);
   - Check real-time stock availability;
   - Place retail orders (reserve stock) and track order status.
2. **Wholesale Partner (Authorized Client):**
   - Login with email and password;
   - View exact stock quantities and partner prices;
   - Create outgoing wholesale invoices;
   - Track order statuses (New -> Processing -> Shipped) and invoice history.
3. **Storekeeper (Warehouse Worker):**
   - Login and logout;
   - Add new products (SKU, barcode, price, old price, category, badge) and upload multiple photos per product;
   - Manage incoming (from suppliers) and outgoing invoices (stock updates);
   - Search products by name, SKU, or barcode.
4. **Warehouse Administrator:**
   - Monitor server system resources (RAM, uptime, CPU load);
   - View system users and send notifications to storekeepers;
   - Create database backups (data and photos), upload and restore them;
   - Manage storage configuration and low-stock thresholds.