import { DatabaseSync } from 'node:sqlite';
export class DomainError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
const int = (value, label, min = 0, max = 100000000) => {
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new DomainError('Invalid ' + label);
  return value;
};
const required = (value, label) => {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 100) throw new DomainError('Invalid ' + label);
  return value.trim();
};
export function openInventory(path = ':memory:') {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, sku TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
      price_cents INTEGER NOT NULL CHECK(price_cents>=0), stock INTEGER NOT NULL CHECK(stock>=0), reorder_level INTEGER NOT NULL CHECK(reorder_level>=0));
    CREATE TABLE IF NOT EXISTS sales(id INTEGER PRIMARY KEY, total_cents INTEGER NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS sale_lines(sale_id INTEGER REFERENCES sales(id), product_id INTEGER REFERENCES products(id),
      quantity INTEGER NOT NULL CHECK(quantity>0), unit_price_cents INTEGER NOT NULL, PRIMARY KEY(sale_id,product_id));`);
  const list = () => db.prepare('SELECT * FROM products ORDER BY name').all();
  function addProduct(p) {
    const sku = required(p.sku, 'SKU').toUpperCase(), name = required(p.name, 'product name');
    const price = int(p.price_cents, 'price'), stock = int(p.stock, 'stock', 0, 1000000), reorder = int(p.reorder_level ?? 5, 'reorder level');
    if (db.prepare('SELECT id FROM products WHERE sku=?').get(sku)) throw new DomainError('SKU already exists',409);
    const id = db.prepare('INSERT INTO products(sku,name,price_cents,stock,reorder_level) VALUES(?,?,?,?,?)').run(sku,name,price,stock,reorder).lastInsertRowid;
    return db.prepare('SELECT * FROM products WHERE id=?').get(id);
  }
  function restock(id, quantity) {
    int(id,'product ID',1); int(quantity,'quantity',1,1000000);
    if (!db.prepare('UPDATE products SET stock=stock+? WHERE id=?').run(quantity,id).changes) throw new DomainError('Product not found',404);
    return db.prepare('SELECT * FROM products WHERE id=?').get(id);
  }
  function checkout(items) {
    if (!Array.isArray(items) || !items.length || items.length > 100) throw new DomainError('Cart must contain 1–100 lines');
    const counts = new Map();
    for (const item of items) {
      if (!item || typeof item !== 'object') throw new DomainError('Invalid cart item');
      const id=int(item.product_id,'product ID',1), qty=int(item.quantity,'quantity',1,1000000);
      counts.set(id,int((counts.get(id) ?? 0)+qty,'combined quantity',1,1000000));
    }
    db.exec('BEGIN IMMEDIATE');
    try {
      const lines=[]; let total=0;
      for (const [id,quantity] of counts) {
        const p=db.prepare('SELECT * FROM products WHERE id=?').get(id);
        if (!p) throw new DomainError('Product not found',404);
        if (p.stock < quantity) throw new DomainError('Insufficient stock for '+p.name,409);
        total += quantity*p.price_cents;
        if (!Number.isSafeInteger(total)) throw new DomainError('Order total too large');
        lines.push({product_id:id,quantity,unit_price_cents:p.price_cents});
      }
      const id=Number(db.prepare('INSERT INTO sales(total_cents) VALUES(?)').run(total).lastInsertRowid);
      for (const l of lines) {
        db.prepare('UPDATE products SET stock=stock-? WHERE id=?').run(l.quantity,l.product_id);
        db.prepare('INSERT INTO sale_lines VALUES(?,?,?,?)').run(id,l.product_id,l.quantity,l.unit_price_cents);
      }
      db.exec('COMMIT'); return {id,total_cents:total,lines};
    } catch(e) { db.exec('ROLLBACK'); throw e; }
  }
  const summary = () => ({
    products: db.prepare('SELECT COUNT(*) AS count FROM products').get().count,
    low_stock: db.prepare('SELECT COUNT(*) AS count FROM products WHERE stock<=reorder_level').get().count,
    ...db.prepare('SELECT COUNT(*) AS sales, COALESCE(SUM(total_cents),0) AS revenue_cents FROM sales').get()
  });
  const sales = () => db.prepare('SELECT * FROM sales ORDER BY id DESC LIMIT 50').all();
  return {list,addProduct,restock,checkout,summary,sales,close:()=>db.close()};
}
