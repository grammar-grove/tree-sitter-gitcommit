const NEWLINE = /\r?\n/;
const ANYTHING_OR_NONE = /[^\n\r]*/;
const ANYTHING = /[^\n\r]+/;
const NOT_A_COMMENT = /[^#]/;
const SCISSORS = /# -+ >8 -+\r?\n/;
const BRANCH_NAME = /[^\s'”»"“]+/;
const COMMIT = /[0-9a-f]{7,40}/;
const FILEPATH = /\S+/;
const WHITESPACE = /[\f\v ]+/;
const SCOPE = /[^\n\r\(\)]+/;
const COMMENT = /[^\n\r]*\r?\n/;
// A comment that may end the file without a newline.
const LAST_COMMENT = /[^\n\r]*\r?\n|[^\n\r]+/;
const COMMENT_TITLE = /[^\n\r:\uff1a]+[:\uff1a]\s*\r?\n/;
const TRAILER_TOKEN = /[a-zA-Z-]+[ ]*[:\uff1a] /;
const TRAILER_VALUE = /[^\n\r]+(\r?\n [^\n\r]+)*/;
const GENERATED_COMMENT_TITLE = /[^\n\r:\uff1a]+[:\uff1a][ ]*/;
const NUMBER = /\d+/;
const BREAKING_CHANGE = /BREAKING[- ]CHANGE[ ]*[:\uff1a] /;
const BREAKING_CHANGE_VALUE = /[^\n\r]+(\r?\n [^\n\r]+)*/;

// git's translated status messages are matched by the external scanner: as tokens of the generated lexer they
// made it too large to compile to WebAssembly. The scanner holds the strings, and they are read from there.
const SCANNER = require("fs").readFileSync(require("path").join(__dirname, "src", "scanner.c"), "utf8");

function table(name) {
  const body = SCANNER.split(`const ${name}[] = {`)[1].split("};")[0];
  return body.match(/"(?:[^"\\]|\\.)*"/g).map((literal) => JSON.parse(literal));
}

const PHRASES = [...table("CHANGES"), ...table("STATUS")];

// A phrase keeps the anonymous node a string token would have.
function phrase(text) {
  const index = PHRASES.indexOf(text);
  if (index < 0) {
    throw new Error(`phrase missing from src/scanner.c: ${text}`);
  }
  return alias({ type: "SYMBOL", name: `_phrase_${index}` }, text);
}

module.exports = grammar({
  name: "gitcommit",
  extras: () => [],

  // The order matches `enum TokenType` in src/scanner.c.
  externals: ($) => [
    $._conventional_type,
    $._trailer_value,
    $._generated_comment_separator_text,
    $._onbranch_text,
    $._detached_head_text,
    // In no rule: valid only while the parser recovers from an error.
    $._error_sentinel,
    ...PHRASES.map((_, index) => $[`_phrase_${index}`]),
  ],

  rules: {
    source: ($) =>
      choice(
        // A subject at the end of a file that lacks its final newline.
        seq(repeat($.comment), $.subject),
        seq(
          repeat($.comment),
          optional(seq($.subject, NEWLINE, repeat($.comment))),
          optional(seq(NEWLINE, alias(repeat($._body_line), $.message))),
          optional($._generated_comments),
          optional($._scissor),
        ),
      ),

    subject: ($) =>
      seq(
        optional(seq(alias(choice("fixup!", "amend!"), $.subject_prefix), WHITESPACE)),
        choice(seq(NOT_A_COMMENT, ANYTHING_OR_NONE), seq($.prefix, ANYTHING)),
      ),

    prefix: ($) =>
      seq(
        alias($._conventional_type, $.type),
        optional(seq("(", alias(SCOPE, $.scope), ")")),
        optional("!"),
        alias(/[:\uff1a]/, ":"),
      ),

    _body_line: ($) => choice($.message_line, $.breaking_change, $.trailer, $.comment, NEWLINE),

    message_line: () => seq(seq(NOT_A_COMMENT, ANYTHING_OR_NONE)),

    trailer: ($) => seq(alias(TRAILER_TOKEN, $.token), optional(alias(token(prec(1, TRAILER_VALUE)), $.value))),

    breaking_change: ($) =>
      seq(
        // BREAKING_CHANGE conflicts with TRAILER_TOKEN, an so requires higher
        // lexical precedence
        alias(token(prec(1, BREAKING_CHANGE)), $.token),
        optional(alias(token(prec(1, BREAKING_CHANGE_VALUE)), $.value)),
      ),

    comment: ($) =>
      seq("#", optional(WHITESPACE), optional(choice(alias(COMMENT_TITLE, $.title), token(prec(-1, LAST_COMMENT))))),
    _generated_comments: ($) => seq($._generated_comment_separator, repeat(choice($.generated_comment, NEWLINE))),

    generated_comment: ($) =>
      choice(
        seq(/#\t/, $._change),
        seq("#    ", $.rebase_command),
        seq(
          /#[ ]*/,
          optional(
            choice(
              $.rebase_command,
              $._onbranch,
              $._uptodate,
              $._behind,
              $._ahead,
              $._detached_head,
              $._rebasing,
              $._interactive_rebasing,
              seq(alias(token(prec(-1, GENERATED_COMMENT_TITLE)), $.title), optional(alias(COMMENT, $.value))),
              token(prec(-2, COMMENT)),
            ),
          ),
        ),
      ),

    _onbranch: ($) => seq(alias($._onbranch_text, $.text), alias(BRANCH_NAME, $.branch), NEWLINE),

    branch: () => BRANCH_NAME,
    _commit: () => COMMIT,
    number: () => NUMBER,

    _generated_comment_separator: ($) => seq(alias($._generated_comment_separator_text, $.generated_comment), NEWLINE),

    _change: ($) => choice(seq(optional($.change), optional(WHITESPACE), $._filepath), token(prec(-1, ANYTHING))),

    change: ($) => field("kind", choice($.new, $.modified, $.renamed, $.deleted, $.typechange)),

    new: () =>
      // prettier-ignore
      choice(
        // newfile
        phrase("berkas baru:"),
        phrase("comhad nua:"),
        phrase("fitxer nou:"),
        phrase("neue Datei:"),
        phrase("new file:"),
        phrase("nouveau fichier :"),
        phrase("novo ficheiro:"),
        phrase("nowy plik:"),
        phrase("nuevo archivo:"),
        phrase("nuevos archivos:"),
        phrase("nuovo file:"),
        phrase("ny fil:"),
        phrase("tập tin mới:"),
        phrase("yeni dosya:"),
        phrase("νέο αρχείο:"),
        phrase("нов файл:"),
        phrase("новий файл:"),
        phrase("новый файл:"),
        phrase("新文件："),
        phrase("新檔案："),
        phrase("새 파일:")
        // end newfile
      ),
    deleted: () =>
      // prettier-ignore
      choice(
        // deleted
        phrase("borrado:"),
        phrase("borrados:"),
        phrase("borttagen:"),
        phrase("deleted:"),
        phrase("eliminado:"),
        phrase("eliminato:"),
        phrase("gelöscht:"),
        phrase("scriosta:"),
        phrase("silindi:"),
        phrase("supprimé :"),
        phrase("suprimit:"),
        phrase("terhapus:"),
        phrase("usunięto:"),
        phrase("đã xóa:"),
        phrase("διαγραφή:"),
        phrase("видалено:"),
        phrase("изтрит:"),
        phrase("удалено:"),
        phrase("删除："),
        phrase("刪除："),
        phrase("삭제함:")
        // end deleted
      ),
    modified: () =>
      // prettier-ignore
      choice(
        // modified
        phrase("değiştirildi:"),
        phrase("geändert:"),
        phrase("modhnaithe:"),
        phrase("modificado:"),
        phrase("modificados:"),
        phrase("modificat:"),
        phrase("modificato:"),
        phrase("modified:"),
        phrase("modifié :"),
        phrase("terubah:"),
        phrase("zmieniono:"),
        phrase("ändrad:"),
        phrase("đã sửa:"),
        phrase("τροποποίηση:"),
        phrase("змінено:"),
        phrase("изменено:"),
        phrase("променен:"),
        phrase("修改："),
        phrase("수정함:")
        // end modified
      ),
    renamed: () =>
      // prettier-ignore
      choice(
        // renamed
        phrase("athainmnithe:"),
        phrase("canviat de nom:"),
        phrase("namnbytt:"),
        phrase("nome mudado:"),
        phrase("renamed:"),
        phrase("renombrado:"),
        phrase("renombrados:"),
        phrase("renomeado:"),
        phrase("renommé :"),
        phrase("rinominato:"),
        phrase("terganti nama:"),
        phrase("umbenannt:"),
        phrase("yeniden adlandırıldı:"),
        phrase("zmieniono nazwę:"),
        phrase("đã đổi tên:"),
        phrase("μετονομασία:"),
        phrase("переименовано:"),
        phrase("перейменовано:"),
        phrase("преименуван:"),
        phrase("重命名："),
        phrase("重新命名："),
        phrase("이름 바꿈:")
        // end renamed
      ),

    typechange: () =>
      // prettier-ignore
      choice(
        // typechange
        phrase("Typänderung:"),
        phrase("cambio de tipo:"),
        phrase("cambios de tipo:"),
        phrase("canviat de tipus:"),
        phrase("cineál cineál:"),
        phrase("modif. type :"),
        phrase("modifica tipo:"),
        phrase("tipe perubahan:"),
        phrase("tipo alterado:"),
        phrase("typbyte:"),
        phrase("typechange:"),
        phrase("türü değiştirildi:"),
        phrase("zmiana typu:"),
        phrase("đổi kiểu:"),
        phrase("đổi-kiểu:"),
        phrase("αλλαγή τύπου:"),
        phrase("змінено тип:"),
        phrase("изменен тип:"),
        phrase("смяна на вида:"),
        phrase("类型变更："),
        phrase("類型變更："),
        phrase("종류 바뀜:")
        // end typechange
      ),

    _filepath: ($) =>
      seq(
        alias(FILEPATH, $.filepath),
        optional(WHITESPACE),
        optional(seq(alias("->", $.arrow), WHITESPACE, alias(FILEPATH, $.filepath))),
        optional(alias(token(prec(-1, ANYTHING)), $.annotation)),
      ),

    _scissor: ($) => seq(alias(SCISSORS, $.scissor), $.diff),

    _scissor_generated_comment: ($) =>
      seq("#", optional(choice(alias(GENERATED_COMMENT_TITLE, $.title), token(prec(-1, ANYTHING))))),

    diff: ($) =>
      repeat1(
        choice(alias($._scissor_generated_comment, $.generated_comment), seq(/[^#]/, optional(ANYTHING)), NEWLINE),
      ),

    rebase_command: () =>
      seq(
        choice(
          "pick",
          "edit",
          "squash",
          "merge",
          "fixup",
          "drop",
          "reword",
          "exec",
          "label",
          "reset",
          "break",
          "merge",
          "update-ref",
        ),
        ANYTHING,
      ),

    _uptodate: ($) =>
      // prettier-ignore
      choice(
        // uptodate
        seq(phrase("Cabang Anda mutakhir dengan '"), $.branch, phrase("'.")),
        seq(phrase("Dalınız '"), $.branch, phrase("' ile güncel.")),
        seq(phrase("Dalınız \""), $.branch, phrase("\" ile güncel.")),
        seq(phrase("Din gren är à jour med \""), $.branch, phrase("\".")),
        seq(phrase("Din gren är à jour med ”"), $.branch, phrase("”.")),
        seq(phrase("Ihr Branch ist auf demselben Stand wie '"), $.branch, phrase("'.")),
        seq(phrase("Il tuo branch è aggiornato rispetto a '"), $.branch, phrase("'.")),
        seq(phrase("La vostra branca està al dia amb «"), $.branch, phrase("».")),
        seq(phrase("Nhánh của bạn đã cập nhật với '"), $.branch, phrase("'.")),
        seq(phrase("Nhánh của bạn đã cập nhật với “"), $.branch, phrase("”.")),
        seq(phrase("O seu ramo está atualizado com '"), $.branch, phrase("'.")),
        seq(phrase("Teu ramo está atualizado com '"), $.branch, phrase("'.")),
        seq(phrase("Tu rama está actualizada con '"), $.branch, phrase("'.")),
        seq(phrase("Twoja gałąź jest na bieżąco z „"), $.branch, phrase("”.")),
        seq(phrase("Tá do bhrainse cothrom le dáta le '"), $.branch, phrase("'.")),
        seq(phrase("Votre branche est à jour avec '"), $.branch, phrase("'.")),
        seq(phrase("Your branch is up to date with '"), $.branch, phrase("'.")),
        seq(phrase("Ο κλάδος σας είναι ενήμερος με το '"), $.branch, phrase("'.")),
        seq(phrase("Ваша ветка обновлена в соответствии с «"), $.branch, phrase("».")),
        seq(phrase("Ваша гілка не відрізняється від '"), $.branch, phrase("'.")),
        seq(phrase("Ваша гілка не відрізняється від \""), $.branch, phrase("\".")),
        seq(phrase("Клонът е обновен към „"), $.branch, phrase("“.")),
        seq(phrase("Эта ветка соответствует «"), $.branch, phrase("».")),
        seq(phrase("您的分支与上游分支 '"), $.branch, phrase("' 一致。")),
        seq(phrase("您的分支與上游分支 '"), $.branch, phrase("' 一致。")),
        seq(phrase("브랜치가 '"), $.branch, phrase("'에 맞게 업데이트된 상태입니다."))
        // end uptodate
      ),

    _behind: ($) =>
      // prettier-ignore
      choice(
        // behind
        seq(phrase("Cabang Anda di belakan '"), $.branch, phrase("' oleh "), $.number, phrase(" komit, dan bisa di maju-cepatkan.")),
        seq(phrase("Cabang Anda di belakang '"), $.branch, phrase("' oleh "), $.number, phrase(" komit, dan bisa di maju-cepatkan.")),
        seq(phrase("Dalınız '"), $.branch, phrase("' dalından "), $.number, phrase(" işleme geride ve ileri sarılabilir.")),
        seq(phrase("Din gren ligger efter \""), $.branch, phrase("\" med "), $.number, phrase(" incheckning, och kan snabbspolas.")),
        seq(phrase("Din gren ligger efter \""), $.branch, phrase("\" med "), $.number, phrase(" incheckningar, och kan snabbspolas.")),
        seq(phrase("Din gren ligger efter ”"), $.branch, phrase("” med "), $.number, phrase(" incheckning, och kan snabbspolas.")),
        seq(phrase("Din gren ligger efter ”"), $.branch, phrase("” med "), $.number, phrase(" incheckningar, och kan snabbspolas.")),
        seq(phrase("Ihr Branch ist "), $.number, phrase(" Commit hinter '"), $.branch, phrase("', und kann vorgespult werden.")),
        seq(phrase("Ihr Branch ist "), $.number, phrase(" Commits hinter '"), $.branch, phrase("', und kann vorgespult werden.")),
        seq(phrase("Il tuo branch, rispetto a '"), $.branch, phrase("', è indietro di "), $.number, phrase(" commit e ne posso eseguire il fast forward.")),
        seq(phrase("La vostra branca està "), $.number, phrase(" comissions per darrere de «"), $.branch, phrase("», i pot avançar-se ràpidament.")),
        seq(phrase("La vostra branca està "), $.number, phrase(" comissió per darrere de «"), $.branch, phrase("», i pot avançar-se ràpidament.")),
        seq(phrase("Nhánh của bạn đứng sau '"), $.branch, phrase("' "), $.number, phrase(" lần chuyển giao, và có thể được chuyển-tiếp-nhanh.")),
        seq(phrase("Nhánh của bạn đứng đằng sau “"), $.branch, phrase("” "), $.number, phrase(" lần chuyển giao, và có thể được chuyển-tiếp-nhanh.")),
        seq(phrase("O seu ramo está atrás de '"), $.branch, phrase("' por "), $.number, phrase(" commit, podendo ser atualizado com avanço rápido.")),
        seq(phrase("O seu ramo está atrás de '"), $.branch, phrase("' por "), $.number, phrase(" commits, podendo ser atualizado com avanço rápido.")),
        seq(phrase("Teu ramo está atrás de '"), $.branch, phrase("' por "), $.number, phrase(" memória, e pode ser avançado.")),
        seq(phrase("Teu ramo está atrás de '"), $.branch, phrase("' por "), $.number, phrase(" memórias, e pode ser avançado.")),
        seq(phrase("Tu rama está detrás de '"), $.branch, phrase("' por "), $.number, phrase(" commit, y puede ser avanzada rápido.")),
        seq(phrase("Tu rama está detrás de '"), $.branch, phrase("' por "), $.number, phrase(" commits, y puede ser avanzada rápido.")),
        seq(phrase("Twoja gałąź jest za „"), $.branch, phrase("” o "), $.number, phrase(" zapis i może zostać przewinięta.")),
        seq(phrase("Twoja gałąź jest za „"), $.branch, phrase("” o "), $.number, phrase(" zapisy i może zostać przewinięta.")),
        seq(phrase("Twoja gałąź jest za „"), $.branch, phrase("” o "), $.number, phrase(" zapisów i może zostać przewinięta.")),
        seq(phrase("Tá do bhrainse taobh thiar de '"), $.branch, phrase("' faoi "), $.number, phrase(" tiomantas, agus is féidir é a luasghéarú ar aghaidh.")),
        seq(phrase("Tá do bhrainse taobh thiar de '"), $.branch, phrase("' faoi "), $.number, phrase(" tiomnuithe, agus is féidir é a luasghéarú ar aghaidh.")),
        seq(phrase("Votre branche est en retard sur '"), $.branch, phrase("' de "), $.number, phrase(" commit, et peut être mise à jour en avance rapide.")),
        seq(phrase("Votre branche est en retard sur '"), $.branch, phrase("' de "), $.number, phrase(" commits, et peut être mise à jour en avance rapide.")),
        seq(phrase("Your branch is behind '"), $.branch, phrase("' by "), $.number, phrase(" commit, and can be fast-forwarded.")),
        seq(phrase("Your branch is behind '"), $.branch, phrase("' by "), $.number, phrase(" commits, and can be fast-forwarded.")),
        seq(phrase("Ο κλάδος σας είναι πίσω από το '"), $.branch, phrase("' κατά "), $.number, phrase(" υποβολές, και μπορεί να κάνει ταχεία προώθηση.")),
        seq(phrase("Ο κλάδος σας είναι πίσω από το '"), $.branch, phrase("' κατά "), $.number, phrase(" υποβολή, και μπορεί να κάνει ταχεία προώθηση.")),
        seq(phrase("Ваша ветка отстает от «"), $.branch, phrase("» на "), $.number, phrase(" коммит и может быть перемотана вперед.")),
        seq(phrase("Ваша ветка отстает от «"), $.branch, phrase("» на "), $.number, phrase(" коммита и может быть перемотана вперед.")),
        seq(phrase("Ваша ветка отстает от «"), $.branch, phrase("» на "), $.number, phrase(" коммитов и может быть перемотана вперед.")),
        seq(phrase("Ваша гілка відстає від \""), $.branch, phrase("\" на "), $.number, phrase(" коміт, і її можна перемотати вперед.")),
        seq(phrase("Ваша гілка відстає від \""), $.branch, phrase("\" на "), $.number, phrase(" коміти, і її можна перемотати вперед.")),
        seq(phrase("Ваша гілка відстає від гілки '"), $.branch, phrase("' на "), $.number, phrase(" комітів, і її можна перемотати вперед.")),
        seq(phrase("Ваша гілка відстає від гілки \""), $.branch, phrase("\" на "), $.number, phrase(" комітів, і її можна перемотати вперед.")),
        seq(phrase("Ветка отстает от «"), $.branch, phrase("» на "), $.number, phrase(" коммит и может быть быстро перемотана.")),
        seq(phrase("Ветка отстает от «"), $.branch, phrase("» на "), $.number, phrase(" коммита и может быть быстро перемотана.")),
        seq(phrase("Ветка отстает от «"), $.branch, phrase("» на "), $.number, phrase(" коммитов и может быть быстро перемотана.")),
        seq(phrase("Клонът ви е с "), $.number, phrase(" подаване зад „"), $.branch, phrase("“ и може да бъде превъртян.")),
        seq(phrase("Клонът ви е с "), $.number, phrase(" подаване зад „"), $.branch, phrase("“ и може да се превърти.")),
        seq(phrase("Клонът ви е с "), $.number, phrase(" подавания зад „"), $.branch, phrase("“ и може да бъде превъртян.")),
        seq(phrase("Клонът ви е с "), $.number, phrase(" подавания зад „"), $.branch, phrase("“ и може да се превърти.")),
        seq(phrase("您的分支落后 '"), $.branch, phrase("' 共 "), $.number, phrase(" 个提交，并且可以快进。")),
        seq(phrase("您的分支落後 '"), $.branch, phrase("' 共 "), $.number, phrase(" 個提交，並且可以快轉。")),
        seq(phrase("브랜치가 '"), $.branch, phrase("'보다 "), $.number, phrase("개 커밋 뒤에 있고, 앞으로 돌릴 수 있습니다."))
        // end behind
      ),

    _ahead: ($) =>
      // prettier-ignore
      choice(
        // ahead
        seq(phrase("Cabang Anda mendahului '"), $.branch, phrase("' oleh "), $.number, phrase(" komit.")),
        seq(phrase("Dalınız '"), $.branch, phrase("' dalından "), $.number, phrase(" işleme ileride.")),
        seq(phrase("Dalınız, \""), $.branch, phrase("\" dalından "), $.number, phrase(" işleme ileride.")),
        seq(phrase("Din gren ligger före \""), $.branch, phrase("\" med "), $.number, phrase(" incheckning.")),
        seq(phrase("Din gren ligger före \""), $.branch, phrase("\" med "), $.number, phrase(" incheckningar.")),
        seq(phrase("Din gren ligger före ”"), $.branch, phrase("” med "), $.number, phrase(" incheckning.")),
        seq(phrase("Din gren ligger före ”"), $.branch, phrase("” med "), $.number, phrase(" incheckningar.")),
        seq(phrase("Ihr Branch ist "), $.number, phrase(" Commit vor '"), $.branch, phrase("'.")),
        seq(phrase("Ihr Branch ist "), $.number, phrase(" Commits vor '"), $.branch, phrase("'.")),
        seq(phrase("Il tuo branch è avanti rispetto a '"), $.branch, phrase("' di "), $.number, phrase(" commit.")),
        seq(phrase("La vostra branca està "), $.number, phrase(" comissions per davant de «"), $.branch, phrase("».")),
        seq(phrase("La vostra branca està "), $.number, phrase(" comissió per davant de «"), $.branch, phrase("».")),
        seq(phrase("Nhánh của bạn đứng trước '"), $.branch, phrase("' "), $.number, phrase(" lần chuyển giao.")),
        seq(phrase("Nhánh của bạn đứng trước “"), $.branch, phrase("” "), $.number, phrase(" lần chuyển giao.")),
        seq(phrase("O seu ramo está à frente de '"), $.branch, phrase("' por "), $.number, phrase(" commit.")),
        seq(phrase("O seu ramo está à frente de '"), $.branch, phrase("' por "), $.number, phrase(" commits.")),
        seq(phrase("Teu ramo está à frente de '"), $.branch, phrase("' por "), $.number, phrase(" memória.")),
        seq(phrase("Teu ramo está à frente de '"), $.branch, phrase("' por "), $.number, phrase(" memórias.")),
        seq(phrase("Tu rama está adelantada a '"), $.branch, phrase("' por "), $.number, phrase(" commit.")),
        seq(phrase("Tu rama está adelantada a '"), $.branch, phrase("' por "), $.number, phrase(" commits.")),
        seq(phrase("Twoja gałąź jest do przodu względem „"), $.branch, phrase("” o "), $.number, phrase(" zapis.")),
        seq(phrase("Twoja gałąź jest do przodu względem „"), $.branch, phrase("” o "), $.number, phrase(" zapisy.")),
        seq(phrase("Twoja gałąź jest do przodu względem „"), $.branch, phrase("” o "), $.number, phrase(" zapisów.")),
        seq(phrase("Tá do bhrainse chun tosaigh ar '"), $.branch, phrase("' le tiomantais "), $.number, phrase(".")),
        seq(phrase("Tá do bhrainse chun tosaigh ar '"), $.branch, phrase("' le tiomantas "), $.number, phrase(".")),
        seq(phrase("Votre branche est en avance sur '"), $.branch, phrase("' de "), $.number, phrase(" commit.")),
        seq(phrase("Votre branche est en avance sur '"), $.branch, phrase("' de "), $.number, phrase(" commits.")),
        seq(phrase("Your branch is ahead of '"), $.branch, phrase("' by "), $.number, phrase(" commit.")),
        seq(phrase("Your branch is ahead of '"), $.branch, phrase("' by "), $.number, phrase(" commits.")),
        seq(phrase("Ο κλάδος σας είναι μπροστά από το '"), $.branch, phrase("' κατά "), $.number, phrase(" υποβολές.")),
        seq(phrase("Ο κλάδος σας είναι μπροστά από το '"), $.branch, phrase("' κατά "), $.number, phrase(" υποβολή.")),
        seq(phrase("Ваша ветка опережает «"), $.branch, phrase("» на "), $.number, phrase(" коммит.")),
        seq(phrase("Ваша ветка опережает «"), $.branch, phrase("» на "), $.number, phrase(" коммита.")),
        seq(phrase("Ваша ветка опережает «"), $.branch, phrase("» на "), $.number, phrase(" коммитов.")),
        seq(phrase("Ваша гілка випереджає '"), $.branch, phrase("' на "), $.number, phrase(" коміт.")),
        seq(phrase("Ваша гілка випереджає '"), $.branch, phrase("' на "), $.number, phrase(" коміти.")),
        seq(phrase("Ваша гілка випереджає '"), $.branch, phrase("' на "), $.number, phrase(" комітів.")),
        seq(phrase("Ваша гілка випереджає \""), $.branch, phrase("\" на "), $.number, phrase(" коміт.")),
        seq(phrase("Ваша гілка випереджає \""), $.branch, phrase("\" на "), $.number, phrase(" коміти.")),
        seq(phrase("Ваша гілка випереджає \""), $.branch, phrase("\" на "), $.number, phrase(" комітів.")),
        seq(phrase("Клонът ви е с "), $.number, phrase(" подаване пред „"), $.branch, phrase("“.")),
        seq(phrase("Клонът ви е с "), $.number, phrase(" подавания пред „"), $.branch, phrase("“.")),
        seq(phrase("您的分支領先 '"), $.branch, phrase("' 共 "), $.number, phrase(" 個提交。")),
        seq(phrase("您的分支领先 '"), $.branch, phrase("' 共 "), $.number, phrase(" 个提交。")),
        seq(phrase("브랜치가 '"), $.branch, phrase("'보다 "), $.number, phrase("개 커밋만큼 앞에 있습니다."))
        // end ahead
      ),

    _detached_head: ($) => seq(alias($._detached_head_text, $.text), alias($._commit, $.branch), NEWLINE),

    _rebasing: ($) =>
      // prettier-ignore
      choice(
        // rebasing
        seq(phrase("Actualment esteu fent «rebase» de la branca «"), $.branch, phrase("» en «"), $.branch, phrase("».")),
        seq(phrase("Anda sedang mendasarkan ulang cabang '"), $.branch, phrase("' pada '"), $.branch, phrase("'.")),
        seq(phrase("Attualmente stai eseguendo il rebase del branch '"), $.branch, phrase("' su '"), $.branch, phrase("'.")),
        seq(phrase("Bạn hiện nay đang thực hiện việc “rebase” nhánh “"), $.branch, phrase("” trên “"), $.branch, phrase("”.")),
        seq(phrase("Bạn hiện đang thực hiện rebase (cải tổ) nhánh '"), $.branch, phrase("' lên '"), $.branch, phrase("'.")),
        seq(phrase("Du håller på att ombasera grenen \""), $.branch, phrase("\" ovanpå \""), $.branch, phrase("\".")),
        seq(phrase("Du håller på att ombasera grenen ”"), $.branch, phrase("” ovanpå ”"), $.branch, phrase("”.")),
        seq(phrase("Está a realizar rebase do ramo '"), $.branch, phrase("' sobre '"), $.branch, phrase("'.")),
        seq(phrase("Estás aplicando un rebase de la rama '"), $.branch, phrase("' en '"), $.branch),
        seq(phrase("Estás aplicando un rebase de la rama '"), $.branch, phrase("' sobre '"), $.branch),
        seq(phrase("Estás rebaseando ramo '"), $.branch, phrase("' sobre '"), $.branch, phrase("'.")),
        seq(phrase("Przestawiasz właśnie gałąź „"), $.branch, phrase("” na „"), $.branch, phrase("”.")),
        seq(phrase("Sie sind gerade beim Rebase von Branch '"), $.branch, phrase("' auf '"), $.branch, phrase("'.")),
        seq(phrase("Tá tú ag athbhunú brainse '"), $.branch, phrase("' faoi láthair ar '"), $.branch, phrase("'.")),
        seq(phrase("Vous êtes en train de rebaser la branche '"), $.branch, phrase("' sur '"), $.branch, phrase("'.")),
        seq(phrase("You are currently rebasing branch '"), $.branch, phrase("' on '"), $.branch, phrase("'.")),
        seq(phrase("Şu anda '"), $.branch, phrase("' dalını '"), $.branch, phrase("' üzerine yeniden temellendiriyorsunuz.")),
        seq(phrase("Αυτή τη στιγμή κάνετε rebase τον κλάδο '"), $.branch, phrase("' στο '"), $.branch, phrase("'.")),
        seq(phrase("В момента пребазирате клона „"), $.branch, phrase("“ върху „"), $.branch, phrase("“.")),
        seq(phrase("Вы сейчас перемещаете ветку «"), $.branch, phrase("» над «"), $.branch, phrase("».")),
        seq(phrase("Наразі ви перебазовуєте гілку '"), $.branch, phrase("' на '"), $.branch, phrase("'.")),
        seq(phrase("Наразі ви перебазовуєте гілку \""), $.branch, phrase("\" на \""), $.branch, phrase("\".")),
        seq(phrase("您在執行將分支 '"), $.branch, phrase("' 重定基底到 '"), $.branch, phrase("' 的動作。")),
        seq(phrase("您在执行将分支 '"), $.branch, phrase("' 变基到 '"), $.branch, phrase("' 的操作。")),
        seq(phrase("현재 '"), $.branch, phrase("' 브랜치를 '"), $.branch, phrase("' 위로 리베이스하는 중입니다."))
        // end rebasing
      ),

    _interactive_rebasing: ($) =>
      // prettier-ignore
      choice(
        // interactive_rebase
        seq(phrase("athbhunú idirghníomhach atá ar siúl; ar "), $.branch),
        seq(phrase("interactive rebase in progress; onto "), $.branch),
        seq(phrase("interaktiv ombasering pågår; ovanpå "), $.branch),
        seq(phrase("interaktives Rebase im Gange; auf "), $.branch),
        seq(phrase("rebasage interactif en cours ; sur "), $.branch),
        seq(phrase("rebase có tương tác đang được thực hiện; lên trên "), $.branch),
        seq(phrase("rebase interactivo en progreso; en "), $.branch),
        seq(phrase("rebase interactivo en progreso; sobre "), $.branch),
        seq(phrase("rebase interativo em curso; sobre "), $.branch),
        seq(phrase("rebase interattivo in corso su "), $.branch),
        seq(phrase("rebase ở chế độ tương tác đang được thực hiện; lên trên "), $.branch),
        seq(phrase("sedang mendasarkan ulang interaktif; ke "), $.branch),
        seq(phrase("trwa interaktywne przestawianie na "), $.branch),
        seq(phrase("«rebase» interactiu en curs; sobre "), $.branch),
        seq(phrase("şunun üzerine etkileşimli yeniden temellendirme sürmekte: "), $.branch),
        seq(phrase("εκτελείται διαδραστικό rebase, πάνω στο "), $.branch),
        seq(phrase("извършвате интерактивно пребазиране върху "), $.branch),
        seq(phrase("интерактивное перемещение в процессе; над "), $.branch),
        seq(phrase("триває інтерактивне перебазування на "), $.branch),
        seq(phrase("інтерактивне перебазовування в процесі; на "), $.branch),
        seq(phrase("互動式重定基底動作正在進行中；至 "), $.branch),
        seq(phrase("交互式变基操作正在进行中；至 "), $.branch),
        seq(phrase("대화형 리베이스 진행 중. 갈 위치는 "), $.branch)
        // end interactive_rebase
      ),
  },
});
