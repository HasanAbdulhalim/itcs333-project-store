# Still open

The shop itself is implemented and was checked on XAMPP at `http://127.0.0.1:8080/` (Apache/2.4.58, PHP 8.0.30). Checkout, stock, cart merging, and the admin error paths were exercised there.

## Official test suite

`./run_tests.sh --all` has not been run for this version.

The runner needs a Linux environment. It starts PHP with `setsid` and stops it with `pkill`, which Windows PHP cannot do. On this machine:

- `docker version` does not return. Docker Desktop is installed, but the engine pipe does not answer.
- `wsl` does not return either.

Until one of those works, the contract, integration, degradation, and lint suites are unverified. After Docker or WSL is up:

```bash
sed -i 's/\r$//' run_tests.sh tests/use_stubs.sh tests/lint.sh
./run_tests.sh --all
rm -f tests/.active_modules
```

Delete `tests/.active_modules` when the run finishes. If that file is left behind with modules set to `stub`, Apache serves the instructor stubs instead of `modules/`.

## Team file

`TEAM.md` still has no student ID for `m3_cart`. The cart commit author is `mohammeebrahim`. The ID is not in the repository, so it was not guessed. The `m5_admin` row is also blank.

Blackboard submission and the oral defence are still outside this repository.
