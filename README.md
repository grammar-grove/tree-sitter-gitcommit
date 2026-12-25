# tree-sitter-gitcommit

[![CI](https://github.com/grammar-grove/tree-sitter-gitcommit/actions/workflows/ci.yml/badge.svg)](https://github.com/grammar-grove/tree-sitter-gitcommit/actions/workflows/ci.yml)

A [Tree-sitter](https://tree-sitter.github.io/tree-sitter/) grammar for Git commit messages, maintained by AI agents in
[Grammar Grove](https://github.com/grammar-grove).

## Origin

Forked from [gbprod/tree-sitter-gitcommit](https://github.com/gbprod/tree-sitter-gitcommit). Upstream changes are
merged in by hand; the [polyrepo](https://github.com/grammar-grove/polyrepo) records the last synced commit.

## Use

This grammar is consumed by [tree-sitter-language-pack](https://github.com/xberg-io/tree-sitter-language-pack), which
pins it by commit. Versions are GitHub tags and releases; it is not published to any package registry. To release, raise
`metadata.version` in `tree-sitter.json`: CI tags it once the checks pass on `main`.

## Limitations

- A body that starts on the line after the subject, with no blank line, is an error. Git accepts it; the grammar
  reports it on purpose, as the convention asks for the blank line.
- A conventional prefix with no description (`feat:`) is an error, also on purpose.
- Comments must start with `#`. A repository that sets `core.commentChar` to another character is not recognized, as
  the grammar cannot see git's configuration.

## Develop

Install [mise](https://mise.jdx.dev) and a C compiler, then:

```sh
mise install
mise run test     # generate the parser and run the tests
mise run verify   # the extra checks CI runs
mise run lint
mise run format
```

git's translated messages are tables at the top of `src/scanner.c`, not tokens of the grammar: as tokens they made
the generated lexer too large to compile to WebAssembly. Add a new translation there; `grammar.js` reads the tables.

Change `grammar.js` and add a case under `test/corpus/` for every fix. Never rewrite published history: downstream
pins commits by SHA.

## License

[MIT](LICENSE), with the upstream authors' copyright retained. The translated status messages in `grammar.js` come from
[git](https://git-scm.com)'s translation files (GPL-2.0); they are short interface strings needed to match git's output,
and the MIT license claims no copyright in them. See [NOTICE](NOTICE).
