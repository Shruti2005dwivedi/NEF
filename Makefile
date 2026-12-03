.PHONY: dev test seed

dev:
	docker compose up --build

test:
	docker compose run --rm api pytest -q

seed:
	docker compose run --rm api sh -c "alembic upgrade head && python -m app.seed"
