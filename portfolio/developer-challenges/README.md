# Developer Challenges

A practical interview preparation collection for full-stack developers: algorithms, backend utilities and SQL analytics. Each implemented challenge has executable tests, including edge cases.

## Run
Node.js 24+ (no external dependencies).
```sh
npm test
```

## Problems and solutions

| Problem | Approach | Time | Space |
|---|---|---|---|
| Two sum | Hash map | O(n) | O(n) |
| Balanced brackets | Stack | O(n) | O(n) |
| Longest unique window | Sliding window | O(n) | O(n) |
| Merge intervals | Sort + sweep | O(n log n) | O(n) |
| Shortest unweighted path | Breadth-first search | O(V+E) | O(V) |
| LRU cache | Ordered map | O(1) average per operation | O(capacity) |
| Transaction grouping | Integer sums with a map | O(n) | O(k) |
| Concurrent task pool | Bounded asynchronous workers | O(n) orchestration | O(n + limit) |
| Pagination | Bounded array slice | O(limit) | O(limit) |
| Dependency ordering | Kahn topological sort | O(V+E) | O(V) |

Assumptions: shortest-path graph keys are non-null; JavaScript Map average-time behavior; Unicode window counts code points, not grapheme clusters; async tasks already running may finish after failure.

SQL problems in `sql/analytics.sql`:
1. Customer lifetime paid revenue, including zero-order customers.
2. Top two products per category with deterministic tie-breaking and cancelled-order exclusion.

## Practice without solutions first
1. Write a function that validates an API payload against required fields.
2. Add TTL expiration to the LRU cache using an injectable clock.
3. Modify breadth-first search to return distances to every reachable vertex.
4. Implement a token-bucket rate limiter and test refill boundaries.
5. Write a query that reports monthly revenue and month-over-month change.
6. Design cursor-based pagination for a large product catalog.
7. Add retry policy with exponential backoff for transient API failures.
8. Create a minimal SQL transaction to reserve stock without overselling.

Attempt a problem, write a test, then compare your approach to the solution. Explain complexity and tradeoffs in your own words. This AI-assisted set is meant for learning and interview preparation, not evidence of unaided problem solving.
