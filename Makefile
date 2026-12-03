.PHONY: dev demo test test-e2e seed eval lint

dev: demo

demo:
	docker compose -f docker-compose.yml -f docker-compose.demo.yml up --build

test:
	docker compose run --build --rm --no-deps api sh -c "python -m coverage run -m pytest -q && python -m coverage report --fail-under=80"
	docker compose run --build --rm --no-deps web npm test

test-e2e:
	cd apps/web && npm run test:e2e

seed:
	docker compose run --rm --no-deps api sh -c "alembic upgrade head && python -m app.seed --demo"

eval:
	docker compose run --rm --no-deps -v "$(CURDIR)/eval:/eval-work" -e PYTHONPATH=/app api python /eval-work/run_eval.py

lint:
	docker compose run --rm --no-deps api sh -c "ruff check app tests alembic && ruff format --check app tests alembic && mypy"
	docker compose run --rm --no-deps web sh -c "npm run lint && npm run typecheck"
