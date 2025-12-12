# ecommerce-microservices

Three-service demo with MySQL 8.0:

- `user-service` (Spring Boot, 8080)
- `product-service` (Node.js/Express, 3000)
- `inventory-service` (Flask/Gunicorn, 5000)
- Shared MySQL `marketplace` database

## Prereqs
- Docker + Docker Compose
- Optional: JDK 17, Node 20, Python 3.12 for local runs

## Running with Docker Compose
```bash
docker-compose up --build
```
Services:
- http://localhost:8080/api/v1/auth/register
- http://localhost:3000/products
- http://localhost:5000/inventory/{sku}

## Environment
Each service reads `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`. `user-service` also needs `JWT_SECRET`. Compose provides defaults.

## Database schema (simplified)
- `users(id, email, password, name)`
- `products(id, sku UNIQUE, name, price)`
- `inventory(id, sku UNIQUE, available, reserved)`

## Healthchecks
- `user-service`: `/actuator/health`
- `product-service`: `/health`
- `inventory-service`: `/health`

## Inter-service call
`product-service` calls `inventory-service` at `http://inventory-service:5000` using Axios with retry/backoff (see `src/retry.js`).

## Running locally without Compose
- MySQL running with `marketplace` DB and credentials matching env vars.
- `user-service`: `./mvnw spring-boot:run`
- `product-service`: `npm install && npm start`
- `inventory-service`: `pip install -r requirements.txt && FLASK_APP=app.py flask run -p 5000`

## Troubleshooting
- DB connection issues: verify env vars and that MySQL is reachable.
- Tables missing: run services once; JPA will create `users`, simple SQL upserts will create `products`/`inventory` rows as you insert.
- Healthchecks failing in Compose: increase `start_period` in `docker-compose.yml` if your machine is slow.

## MySQL upgrade strategy
- Use rolling replacement: spin up a second MySQL 8.x instance, replicate or dump/restore, then point services to the new host via env vars.
- Validate with integration tests before cutover.
- Keep schema migrations backward compatible during the transition window.

