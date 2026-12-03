.PHONY: dev test seed eval

dev:
	docker compose up --build

test:
	docker compose run --rm api pytest -q

seed:
	docker compose run --rm api sh -c "alembic upgrade head && python -m app.seed"

eval:
	docker compose run --rm -v "$(CURDIR)/eval:/eval" -e PYTHONPATH=/app api python /eval/run_eval.py
