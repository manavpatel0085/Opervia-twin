# Working on Opervia Twin

Use a disposable database and separate test browser profile. Run both API suites and the web unit, build, smoke and acceptance scripts in README before proposing a change. Add negative authorization tests for new API mutations. Document how missing credentials and partial data are represented. Keep provider calls mocked in CI. Attach sanitized visual captures for UI changes.

Database changes require a new Alembic revision and a restore plan. Pin dependencies, update the lockfile, and exclude live snapshots, local mail, tokens, Terraform state and personal records from version control.
