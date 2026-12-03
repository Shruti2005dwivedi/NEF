"""Start the seeded demo locally without Docker."""
import argparse
import os
import shutil
import subprocess
import sys
import time
import venv
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
API = ROOT / "apps" / "api"
WEB = ROOT / "apps" / "web"


def npm_path():
    path = shutil.which("npm.cmd" if os.name == "nt" else "npm")
    if not path:
        raise SystemExit("Install Node.js with npm before running the local demo.")
    return path


def run(command, directory, env):
    subprocess.run(command, cwd=directory, env=env, check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reuse-env", action="store_true",
                        help="Use this Python environment and existing web dependencies.")
    parser.add_argument("--api-port", type=int, default=8000)
    parser.add_argument("--web-port", type=int, default=3000)
    args = parser.parse_args()
    npm = npm_path()
    env = os.environ.copy()
    env.update(ASR="mock", LLM="rule_based", BACKTRANSLATION="mock",
               DATABASE_URL="sqlite:///./storage/local-demo.db",
               WEB_ORIGIN=f"http://localhost:{args.web_port}",
               NEXT_PUBLIC_API_URL=f"http://localhost:{args.api_port}",
               NEXT_TELEMETRY_DISABLED="1")
    executable = Path(sys.executable)
    if not args.reuse_env:
        directory = ROOT / ".venv" / "demo"
        executable = directory / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
        if not executable.is_file():
            venv.EnvBuilder(with_pip=True).create(directory)
        run([str(executable), "-m", "pip", "install", "-r", "requirements.txt"], API, env)
        run([npm, "ci"], WEB, env)
    python = str(executable)
    run([python, "-m", "alembic", "upgrade", "head"], API, env)
    run([python, "-m", "app.seed", "--demo"], API, env)
    run([npm, "run", "build"], WEB, env)

    processes = []
    try:
        processes.append(subprocess.Popen(
            [python, "-m", "uvicorn", "app.main:app", "--port", str(args.api_port), "--no-access-log"],
            cwd=API, env=env,
        ))
        processes.append(subprocess.Popen(
            ["node", "node_modules/next/dist/bin/next", "start",
             "--hostname", "127.0.0.1", "--port", str(args.web_port)],
            cwd=WEB, env=env,
        ))
        print(f"Open http://localhost:{args.web_port} and select Try demo.", flush=True)
        while all(process.poll() is None for process in processes):
            time.sleep(0.5)
        raise SystemExit("A demo service exited. See its output above.")
    except KeyboardInterrupt:
        pass
    finally:
        for process in reversed(processes):
            if process.poll() is None:
                process.terminate()
        for process in processes:
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()


if __name__ == "__main__":
    main()
