-- Problem 1: calculate revenue per customer, including customers without orders.
-- Amounts use integer cents; cancelled orders are excluded without losing empty customers.
SELECT c.id,c.name,COALESCE(SUM(o.total_cents),0) AS revenue_cents
FROM customers c LEFT JOIN orders o ON c.id=o.customer_id AND o.status='paid'
GROUP BY c.id,c.name ORDER BY revenue_cents DESC,c.id;

-- Problem 2: identify the top two products in each category; ties break by ID.
WITH revenue AS (
 SELECT p.id,p.category,COALESCE(SUM(CASE WHEN o.status='paid' THEN l.quantity*l.unit_price_cents ELSE 0 END),0) AS cents
 FROM products p LEFT JOIN order_lines l ON p.id=l.product_id LEFT JOIN orders o ON o.id=l.order_id
 GROUP BY p.id,p.category
), ranked AS (
 SELECT *,ROW_NUMBER() OVER(PARTITION BY category ORDER BY cents DESC,id) AS rank
 FROM revenue
)
SELECT id,category,cents,rank FROM ranked WHERE rank<=2 ORDER BY category,rank;
