# Changing Hivemind

Ideas and bugs: [open an issue](https://github.com/TheSaltisHere/Hivemind/issues).

To change the code:

1. Fork the project, and untick **Copy the `main` branch only** so that you get `staging` too.
2. Make a branch from `staging`. Name it for what it holds: `feature/…`, `fix/…`, `docs/…` or `chore/…`.
3. Make the change. If it fixes or adds something, add a test that fails without it.
4. Check it:

   ```
   claude plugin test .
   claude plugin validate . --profile directory --strict
   ```

5. Open a pull request **to `staging`**. GitHub suggests `main`, so change the base.

The same checks then run on macOS, Windows and Linux. If it is your first change here, they wait until they are allowed to
start. Once they pass, the change is reviewed and merged into `staging`.

`main` is what people install, and it only takes changes from `staging`.
