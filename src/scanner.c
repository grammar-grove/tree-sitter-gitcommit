#include "tree_sitter/parser.h"

#include <stdbool.h>
#include <stdint.h>

enum TokenType { CONVENTIONAL_PREFIX, TRAILER_VALUE };

// The scanner calls no libc function: iswcntrl is missing from the wasm builds of tree-sitter and both
// classifiers are unresolved on wasm32-unknown-unknown. They also differ between platforms and locales.
static bool is_control(int32_t c) {
  return c <= 0x1f || (c >= 0x7f && c <= 0x9f) || c == 0x2028 || c == 0x2029;
}

// Unicode white space, without the no-break spaces.
static bool is_space(int32_t c) {
  return (c >= '\t' && c <= '\r') || c == ' ' || c == 0x1680 ||
         (c >= 0x2000 && c <= 0x2006) || (c >= 0x2008 && c <= 0x200a) ||
         c == 0x2028 || c == 0x2029 || c == 0x205f || c == 0x3000;
}

static bool ends_type(int32_t c) {
  return is_control(c) || is_space(c) || c == ':' || c == '!';
}

void *tree_sitter_gitcommit_external_scanner_create(void) { return NULL; }

void tree_sitter_gitcommit_external_scanner_destroy(void *payload) {}

unsigned tree_sitter_gitcommit_external_scanner_serialize(void *payload,
                                                          char *buffer) {
  return 0;
}

void tree_sitter_gitcommit_external_scanner_deserialize(void *payload,
                                                        const char *buffer,
                                                        unsigned length) {}

bool tree_sitter_gitcommit_external_scanner_scan(void *payload, TSLexer *lexer,
                                                 const bool *valid_symbols) {
  if (!valid_symbols[CONVENTIONAL_PREFIX]) {
    return false;
  }

  lexer->result_symbol = CONVENTIONAL_PREFIX;
  if (ends_type(lexer->lookahead)) {
    return false;
  }
  lexer->advance(lexer, false);

  while (!ends_type(lexer->lookahead) && lexer->lookahead != '(' &&
         lexer->lookahead != ')') {
    lexer->advance(lexer, false);
  }
  lexer->mark_end(lexer);

  if (lexer->lookahead == '(') {
    lexer->advance(lexer, false);

    if (lexer->lookahead == ')') {
      return false;
    }

    while (!is_control(lexer->lookahead) && lexer->lookahead != '(' &&
           lexer->lookahead != ')') {
      lexer->advance(lexer, false);
    }

    if (lexer->lookahead != ')') {
      return false;
    }
    lexer->advance(lexer, false);
  }

  if (lexer->lookahead == '!') {
    lexer->advance(lexer, false);
  }

  return lexer->lookahead == ':' || lexer->lookahead == 0xff1a;
}
