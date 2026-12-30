var e=`"""Runs a learner's program inside Pyodide, as if it were started from a terminal."""

import gc
import io
import json
import linecache
import sys
import time
import traceback
import tracemalloc
import types

FILE = "solution.py"


class Output(io.BytesIO):
    """Keeps what was printed, also when the program closes its output."""

    def close(self):
        pass


def open_file(file, *args, **options):
    # open(0) is a common way to read all input
    return sys.stdin if file == 0 else open(file, *args, **options)


def run(code, stdin, measure_memory):
    before = sys.stdin, sys.stdout, sys.stderr, sys.modules["__main__"]
    recursion_limit = sys.getrecursionlimit()
    output = Output()
    stdout = io.TextIOWrapper(output, encoding="utf-8")
    errors = io.StringIO()
    main = types.ModuleType("__main__")
    main.open = open_file
    failed = False
    memory = None

    sys.stdin = io.TextIOWrapper(io.BytesIO(stdin.encode()), encoding="utf-8")
    sys.stdout, sys.stderr, sys.modules["__main__"] = stdout, errors, main
    # For the lines of code in error messages
    linecache.cache[FILE] = len(code), None, code.splitlines(True), FILE
    gc.collect()
    if measure_memory:
        tracemalloc.start()
    start = time.perf_counter()
    try:
        exec(compile(code, FILE, "exec"), main.__dict__)
    except SystemExit as end:
        failed = end.code not in (None, 0)
        if failed:
            print(end.code, file=errors)
    except BaseException as error:
        failed = True
        # Without this file's own line
        traceback.print_exception(
            type(error), error, error.__traceback__.tb_next, file=errors
        )
    finally:
        elapsed = time.perf_counter() - start
        if measure_memory:
            memory = tracemalloc.get_traced_memory()[1]
            tracemalloc.stop()
        if not stdout.closed:
            stdout.flush()
        sys.stdin, sys.stdout, sys.stderr, sys.modules["__main__"] = before
        sys.setrecursionlimit(recursion_limit)

    return json.dumps(
        {
            "output": output.getvalue().decode("utf-8", "replace"),
            "error": errors.getvalue(),
            "failed": failed,
            "timeMs": round(elapsed * 1000),
            "memoryKb": None if memory is None else round(memory / 1024),
        }
    )
`;const{loadPyodide:t}=await import(
/* @vite-ignore */
`/pyodide/pyodide.mjs`),n=await t();n.runPython(e);const r=n.globals.get(`run`);onmessage=({data:e})=>postMessage(JSON.parse(r(e.code,e.input,e.measureMemory))),postMessage(`ready`);