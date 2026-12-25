#include "tree_sitter/parser.h"

#include <stdbool.h>
#include <stdint.h>

// The fixed messages git writes into the commented part of the template, one translation per line. grammar.js
// reads CHANGES and STATUS from this file: each of their strings is a token of its own, in this order.

static const char *const SEPARATORS[] = {
    "# Ange incheckningsmeddelandet för dina ändringar. Rader som inleds",
    "# Bitte geben Sie eine Commit-Beschreibung für Ihre Änderungen ein. Zeilen, die",
    "# Bitte geben Sie eine Commit-Beschreibung für Ihre Änderungen ein. Zeilen,",
    "# Cuir isteach an teachtaireacht tiomanta le haghaidh d'athruithe. Línte ag tosú",
    "# Hãy nhập vào các thông tin để giải thích các thay đổi của bạn. Những dòng được",
    "# Hãy nhập vào các thông tin để giải thích các thay đổi của bạn. Những",
    "# Immetti il messaggio di commit per le modifiche. Le righe che iniziano",
    "# Introduza a mensagem de commit das suas alterações.",
    "# Introduzia a mensagem de commit das suas alterações.",
    "# Introduïu el missatge de comissió dels vostres canvis.",
    "# Introduïu el missatge de comissió pels vostres canvis. Es mantindran",
    "# Introduïu el missatge de comissió per als vostres canvis. ",
    "# Introduïu el missatge de comissió per als vostres canvis.",
    "# Lütfen değişiklikleriniz için bir işleme iletisi girin. '#' ile başlayan",
    "# Mohon masukkan pesan komit untuk perubahan Anda. Baris yang diawali",
    "# Please enter the commit message for your changes. Lines starting",
    "# Podaj komunikat zapisu swoich zmian. Wiersze zaczynające się",
    "# Por favor ingresa el mensaje del commit para tus cambios. Las",
    "# Por favor, introduz a mensagem de memória das tuas alterações.",
    "# Veuillez saisir le message de validation pour vos modifications. Les lignes commençant",
    "# Veuillez saisir le message de validation pour vos modifications. Les lignes",
    "# Παρακαλώ εισάγετε το μήνυμα υποβολής για τις αλλαγές σας. Οι γραμμές που αρχίζουν",
    "# Будь ласка, введіть допис до коміту для ваших змін. Рядки, що починаються з",
    "# Въведете съобщението за подаване на промѐните.  Редовете, които започват",
    "# Въведете съобщението за подаване на промѐните.  Редовете, които",
    "# Въведете съобщението за подаване на промените.  Редовете, които започват",
    "# Пожалуйста, введите сообщение коммита для ваших изменений. Строки,",
    "# 請為您的變更輸入提交說明。以 '#' 開始的行將被保留，如果您原意",
    "# 請為您的變更輸入提交說明。以 '#' 開始的行將被忽略，而一個空的提交",
    "# 請輸入描述您變更的提交訊息。",
    "# 請輸入描述您變更的提交訊息。會保留開頭是",
    "# 請輸入描述您變更的提交訊息。會保留開頭是「#」",
    "# 請輸入描述您變更的提交訊息。開頭是「#」",
    "# 請輸入描述您變更的提交訊息。開頭是「#」的列",
    "# 请为您的变更输入提交说明。以 '#' 开始的行将被保留，如果您原意",
    "# 请为您的变更输入提交说明。以 '#' 开始的行将被保留，如果您愿意",
    "# 请为您的变更输入提交说明。以 '#' 开始的行将被忽略。",
    "# 请为您的变更输入提交说明。以 '#' 开始的行将被忽略，而一个空的提交",
    "# 변경 사항에 대한 커밋 메시지를 입력하십시오. '#' 문자로 시작하는",
};

static const char *const ON_BRANCH[] = {
    "Ar bhrainse ",
    "Auf Branch ",
    "Em ramo ",
    "En la branca ",
    "En la rama ",
    "Na gałęzi ",
    "No ramo ",
    "On branch ",
    "Pada cabang ",
    "På grenen ",
    "Sul branch ",
    "Sur la branche ",
    "Trên nhánh ",
    "Üzerinde bulunulan dal: ",
    "Στον κλάδο ",
    "На ветке ",
    "На гілці ",
    "На клон ",
    "Текущая ветка: ",
    "位于分支 ",
    "位於分支 ",
    "현재 브랜치 ",
};

static const char *const DETACHED_HEAD[] = {
    "HEAD desacoplada en ",
    "HEAD desanexada em ",
    "HEAD destacada em ",
    "HEAD detached at ",
    "HEAD détachée sur ",
    "HEAD frånkopplad vid ",
    "HEAD losgelöst bei ",
    "HEAD odłączone na ",
    "HEAD scoite ag ",
    "HEAD scollegato su ",
    "HEAD separat a ",
    "HEAD terlepas pada ",
    "HEAD được tách rời tại ",
    "HEAD şurada ayrıldı: ",
    "HEAD відʼєднано на ",
    "HEAD отделён на ",
    "HEAD가 다음 위치에서 분리: ",
    "Αποσυνδεδεμένο HEAD στο ",
    "Отсоединённый указатель HEAD указывает на ",
    "Указателят „HEAD“ не е свързан и е при ",
    "头指针分离于 ",
    "開頭指標分離於 ",
};

static const char *const CHANGES[] = {
    "berkas baru:",
    "comhad nua:",
    "fitxer nou:",
    "neue Datei:",
    "new file:",
    "nouveau fichier :",
    "novo ficheiro:",
    "nowy plik:",
    "nuevo archivo:",
    "nuevos archivos:",
    "nuovo file:",
    "ny fil:",
    "tập tin mới:",
    "yeni dosya:",
    "νέο αρχείο:",
    "нов файл:",
    "новий файл:",
    "новый файл:",
    "新文件：",
    "新檔案：",
    "새 파일:",
    "borrado:",
    "borrados:",
    "borttagen:",
    "deleted:",
    "eliminado:",
    "eliminato:",
    "gelöscht:",
    "scriosta:",
    "silindi:",
    "supprimé :",
    "suprimit:",
    "terhapus:",
    "usunięto:",
    "đã xóa:",
    "διαγραφή:",
    "видалено:",
    "изтрит:",
    "удалено:",
    "删除：",
    "刪除：",
    "삭제함:",
    "değiştirildi:",
    "geändert:",
    "modhnaithe:",
    "modificado:",
    "modificados:",
    "modificat:",
    "modificato:",
    "modified:",
    "modifié :",
    "terubah:",
    "zmieniono:",
    "ändrad:",
    "đã sửa:",
    "τροποποίηση:",
    "змінено:",
    "изменено:",
    "променен:",
    "修改：",
    "수정함:",
    "athainmnithe:",
    "canviat de nom:",
    "namnbytt:",
    "nome mudado:",
    "renamed:",
    "renombrado:",
    "renombrados:",
    "renomeado:",
    "renommé :",
    "rinominato:",
    "terganti nama:",
    "umbenannt:",
    "yeniden adlandırıldı:",
    "zmieniono nazwę:",
    "đã đổi tên:",
    "μετονομασία:",
    "переименовано:",
    "перейменовано:",
    "преименуван:",
    "重命名：",
    "重新命名：",
    "이름 바꿈:",
    "Typänderung:",
    "cambio de tipo:",
    "cambios de tipo:",
    "canviat de tipus:",
    "cineál cineál:",
    "modif. type :",
    "modifica tipo:",
    "tipe perubahan:",
    "tipo alterado:",
    "typbyte:",
    "typechange:",
    "türü değiştirildi:",
    "zmiana typu:",
    "đổi kiểu:",
    "đổi-kiểu:",
    "αλλαγή τύπου:",
    "змінено тип:",
    "изменен тип:",
    "смяна на вида:",
    "类型变更：",
    "類型變更：",
    "종류 바뀜:",
};

static const char *const STATUS[] = {
    "Cabang Anda mutakhir dengan '",
    "'.",
    "Dalınız '",
    "' ile güncel.",
    "Dalınız \"",
    "\" ile güncel.",
    "Din gren är à jour med \"",
    "\".",
    "Din gren är à jour med ”",
    "”.",
    "Ihr Branch ist auf demselben Stand wie '",
    "Il tuo branch è aggiornato rispetto a '",
    "La vostra branca està al dia amb «",
    "».",
    "Nhánh của bạn đã cập nhật với '",
    "Nhánh của bạn đã cập nhật với “",
    "O seu ramo está atualizado com '",
    "Teu ramo está atualizado com '",
    "Tu rama está actualizada con '",
    "Twoja gałąź jest na bieżąco z „",
    "Tá do bhrainse cothrom le dáta le '",
    "Votre branche est à jour avec '",
    "Your branch is up to date with '",
    "Ο κλάδος σας είναι ενήμερος με το '",
    "Ваша ветка обновлена в соответствии с «",
    "Ваша гілка не відрізняється від '",
    "Ваша гілка не відрізняється від \"",
    "Клонът е обновен към „",
    "“.",
    "Эта ветка соответствует «",
    "您的分支与上游分支 '",
    "' 一致。",
    "您的分支與上游分支 '",
    "브랜치가 '",
    "'에 맞게 업데이트된 상태입니다.",
    "Cabang Anda di belakan '",
    "' oleh ",
    " komit, dan bisa di maju-cepatkan.",
    "Cabang Anda di belakang '",
    "' dalından ",
    " işleme geride ve ileri sarılabilir.",
    "Din gren ligger efter \"",
    "\" med ",
    " incheckning, och kan snabbspolas.",
    " incheckningar, och kan snabbspolas.",
    "Din gren ligger efter ”",
    "” med ",
    "Ihr Branch ist ",
    " Commit hinter '",
    "', und kann vorgespult werden.",
    " Commits hinter '",
    "Il tuo branch, rispetto a '",
    "', è indietro di ",
    " commit e ne posso eseguire il fast forward.",
    "La vostra branca està ",
    " comissions per darrere de «",
    "», i pot avançar-se ràpidament.",
    " comissió per darrere de «",
    "Nhánh của bạn đứng sau '",
    "' ",
    " lần chuyển giao, và có thể được chuyển-tiếp-nhanh.",
    "Nhánh của bạn đứng đằng sau “",
    "” ",
    "O seu ramo está atrás de '",
    "' por ",
    " commit, podendo ser atualizado com avanço rápido.",
    " commits, podendo ser atualizado com avanço rápido.",
    "Teu ramo está atrás de '",
    " memória, e pode ser avançado.",
    " memórias, e pode ser avançado.",
    "Tu rama está detrás de '",
    " commit, y puede ser avanzada rápido.",
    " commits, y puede ser avanzada rápido.",
    "Twoja gałąź jest za „",
    "” o ",
    " zapis i może zostać przewinięta.",
    " zapisy i może zostać przewinięta.",
    " zapisów i może zostać przewinięta.",
    "Tá do bhrainse taobh thiar de '",
    "' faoi ",
    " tiomantas, agus is féidir é a luasghéarú ar aghaidh.",
    " tiomnuithe, agus is féidir é a luasghéarú ar aghaidh.",
    "Votre branche est en retard sur '",
    "' de ",
    " commit, et peut être mise à jour en avance rapide.",
    " commits, et peut être mise à jour en avance rapide.",
    "Your branch is behind '",
    "' by ",
    " commit, and can be fast-forwarded.",
    " commits, and can be fast-forwarded.",
    "Ο κλάδος σας είναι πίσω από το '",
    "' κατά ",
    " υποβολές, και μπορεί να κάνει ταχεία προώθηση.",
    " υποβολή, και μπορεί να κάνει ταχεία προώθηση.",
    "Ваша ветка отстает от «",
    "» на ",
    " коммит и может быть перемотана вперед.",
    " коммита и может быть перемотана вперед.",
    " коммитов и может быть перемотана вперед.",
    "Ваша гілка відстає від \"",
    "\" на ",
    " коміт, і її можна перемотати вперед.",
    " коміти, і її можна перемотати вперед.",
    "Ваша гілка відстає від гілки '",
    "' на ",
    " комітів, і її можна перемотати вперед.",
    "Ваша гілка відстає від гілки \"",
    "Ветка отстает от «",
    " коммит и может быть быстро перемотана.",
    " коммита и может быть быстро перемотана.",
    " коммитов и может быть быстро перемотана.",
    "Клонът ви е с ",
    " подаване зад „",
    "“ и може да бъде превъртян.",
    "“ и може да се превърти.",
    " подавания зад „",
    "您的分支落后 '",
    "' 共 ",
    " 个提交，并且可以快进。",
    "您的分支落後 '",
    " 個提交，並且可以快轉。",
    "'보다 ",
    "개 커밋 뒤에 있고, 앞으로 돌릴 수 있습니다.",
    "Cabang Anda mendahului '",
    " komit.",
    " işleme ileride.",
    "Dalınız, \"",
    "\" dalından ",
    "Din gren ligger före \"",
    " incheckning.",
    " incheckningar.",
    "Din gren ligger före ”",
    " Commit vor '",
    " Commits vor '",
    "Il tuo branch è avanti rispetto a '",
    "' di ",
    " commit.",
    " comissions per davant de «",
    " comissió per davant de «",
    "Nhánh của bạn đứng trước '",
    " lần chuyển giao.",
    "Nhánh của bạn đứng trước “",
    "O seu ramo está à frente de '",
    " commits.",
    "Teu ramo está à frente de '",
    " memória.",
    " memórias.",
    "Tu rama está adelantada a '",
    "Twoja gałąź jest do przodu względem „",
    " zapis.",
    " zapisy.",
    " zapisów.",
    "Tá do bhrainse chun tosaigh ar '",
    "' le tiomantais ",
    ".",
    "' le tiomantas ",
    "Votre branche est en avance sur '",
    "Your branch is ahead of '",
    "Ο κλάδος σας είναι μπροστά από το '",
    " υποβολές.",
    " υποβολή.",
    "Ваша ветка опережает «",
    " коммит.",
    " коммита.",
    " коммитов.",
    "Ваша гілка випереджає '",
    " коміт.",
    " коміти.",
    " комітів.",
    "Ваша гілка випереджає \"",
    " подаване пред „",
    " подавания пред „",
    "您的分支領先 '",
    " 個提交。",
    "您的分支领先 '",
    " 个提交。",
    "개 커밋만큼 앞에 있습니다.",
    "Actualment esteu fent «rebase» de la branca «",
    "» en «",
    "Anda sedang mendasarkan ulang cabang '",
    "' pada '",
    "Attualmente stai eseguendo il rebase del branch '",
    "' su '",
    "Bạn hiện nay đang thực hiện việc “rebase” nhánh “",
    "” trên “",
    "Bạn hiện đang thực hiện rebase (cải tổ) nhánh '",
    "' lên '",
    "Du håller på att ombasera grenen \"",
    "\" ovanpå \"",
    "Du håller på att ombasera grenen ”",
    "” ovanpå ”",
    "Está a realizar rebase do ramo '",
    "' sobre '",
    "Estás aplicando un rebase de la rama '",
    "' en '",
    "Estás rebaseando ramo '",
    "Przestawiasz właśnie gałąź „",
    "” na „",
    "Sie sind gerade beim Rebase von Branch '",
    "' auf '",
    "Tá tú ag athbhunú brainse '",
    "' faoi láthair ar '",
    "Vous êtes en train de rebaser la branche '",
    "' sur '",
    "You are currently rebasing branch '",
    "' on '",
    "Şu anda '",
    "' dalını '",
    "' üzerine yeniden temellendiriyorsunuz.",
    "Αυτή τη στιγμή κάνετε rebase τον κλάδο '",
    "' στο '",
    "В момента пребазирате клона „",
    "“ върху „",
    "Вы сейчас перемещаете ветку «",
    "» над «",
    "Наразі ви перебазовуєте гілку '",
    "' на '",
    "Наразі ви перебазовуєте гілку \"",
    "\" на \"",
    "您在執行將分支 '",
    "' 重定基底到 '",
    "' 的動作。",
    "您在执行将分支 '",
    "' 变基到 '",
    "' 的操作。",
    "현재 '",
    "' 브랜치를 '",
    "' 위로 리베이스하는 중입니다.",
    "athbhunú idirghníomhach atá ar siúl; ar ",
    "interactive rebase in progress; onto ",
    "interaktiv ombasering pågår; ovanpå ",
    "interaktives Rebase im Gange; auf ",
    "rebasage interactif en cours ; sur ",
    "rebase có tương tác đang được thực hiện; lên trên ",
    "rebase interactivo en progreso; en ",
    "rebase interactivo en progreso; sobre ",
    "rebase interativo em curso; sobre ",
    "rebase interattivo in corso su ",
    "rebase ở chế độ tương tác đang được thực hiện; lên trên ",
    "sedang mendasarkan ulang interaktif; ke ",
    "trwa interaktywne przestawianie na ",
    "«rebase» interactiu en curs; sobre ",
    "şunun üzerine etkileşimli yeniden temellendirme sürmekte: ",
    "εκτελείται διαδραστικό rebase, πάνω στο ",
    "извършвате интерактивно пребазиране върху ",
    "интерактивное перемещение в процессе; над ",
    "триває інтерактивне перебазування на ",
    "інтерактивне перебазовування в процесі; на ",
    "互動式重定基底動作正在進行中；至 ",
    "交互式变基操作正在进行中；至 ",
    "대화형 리베이스 진행 중. 갈 위치는 ",
};

#define COUNT(array) (sizeof(array) / sizeof((array)[0]))
#define CHANGE_COUNT COUNT(CHANGES)
#define PHRASE_COUNT (COUNT(CHANGES) + COUNT(STATUS))
#define CANDIDATE_MAX (CHANGE_COUNT + COUNT(STATUS) + COUNT(SEPARATORS) + COUNT(ON_BRANCH) + COUNT(DETACHED_HEAD))

// The order matches `externals` in grammar.js.
enum TokenType {
  CONVENTIONAL_PREFIX,
  TRAILER_VALUE,
  SEPARATOR_TEXT,
  ON_BRANCH_TEXT,
  DETACHED_HEAD_TEXT,
  ERROR_SENTINEL,
  FIRST_PHRASE,
};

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

// What `\S` does not match in the generated lexer: ASCII white space only.
static bool is_blank(int32_t c) { return (c >= '\t' && c <= '\r') || c == ' '; }

// Decodes the UTF-8 character at `*text` and moves past it. The tables are valid UTF-8.
static int32_t next_char(const char **text) {
  const unsigned char *s = (const unsigned char *)*text;
  int length = s[0] < 0x80 ? 1 : s[0] < 0xe0 ? 2 : s[0] < 0xf0 ? 3 : 4;
  int32_t c = length == 1 ? s[0] : s[0] & (0x7f >> length);
  for (int i = 1; i < length; i++) {
    c = (c << 6) | (s[i] & 0x3f);
  }
  *text += length;
  return c;
}

typedef struct {
  const char *rest;
  uint16_t symbol;
} Candidate;

static unsigned add(Candidate *candidates, unsigned count, const char *const *table,
                    unsigned length, unsigned symbol, unsigned step, const bool *valid_symbols) {
  for (unsigned i = 0; i < length; i++, symbol += step) {
    if (valid_symbols[symbol]) {
      candidates[count++] = (Candidate){table[i], (uint16_t)symbol};
    }
  }
  return count;
}

static unsigned phrases(Candidate *candidates, const bool *valid_symbols) {
  unsigned count = 0;
  count = add(candidates, count, SEPARATORS, COUNT(SEPARATORS), SEPARATOR_TEXT, 0, valid_symbols);
  count = add(candidates, count, ON_BRANCH, COUNT(ON_BRANCH), ON_BRANCH_TEXT, 0, valid_symbols);
  count = add(candidates, count, DETACHED_HEAD, COUNT(DETACHED_HEAD), DETACHED_HEAD_TEXT, 0, valid_symbols);
  count = add(candidates, count, CHANGES, CHANGE_COUNT, FIRST_PHRASE, 1, valid_symbols);
  return add(candidates, count, STATUS, COUNT(STATUS), FIRST_PHRASE + CHANGE_COUNT, 1, valid_symbols);
}

// Matches the longest valid phrase, as the generated lexer matches string tokens: a phrase beats the lower
// precedence catch-all tokens however long they are, and loses to a longer file path. `consumed` is the part of
// the candidates the caller has already read.
static bool scan_phrase(TSLexer *lexer, Candidate *candidates, unsigned count, unsigned consumed) {
  for (unsigned i = 0; i < count; i++) {
    candidates[i].rest += consumed;
  }

  bool found = false;
  bool blank = false;
  while (count > 0 && lexer->lookahead != 0) {
    int32_t c = lexer->lookahead;
    unsigned kept = 0;
    bool complete = false;
    uint16_t symbol = 0;
    for (unsigned i = 0; i < count; i++) {
      Candidate candidate = candidates[i];
      if (next_char(&candidate.rest) != c) {
        continue;
      }
      if (*candidate.rest == '\0') {
        complete = true;
        symbol = candidate.symbol;
      } else {
        candidates[kept++] = candidate;
      }
    }
    count = kept;
    if (!complete && kept == 0) {
      break;
    }
    lexer->advance(lexer, false);
    blank = blank || is_blank(c);
    if (complete) {
      bool change = symbol >= FIRST_PHRASE && symbol < FIRST_PHRASE + CHANGE_COUNT;
      // A change kind without a space that runs into more text is the start of a file path.
      found = !(change && !blank && lexer->lookahead != 0 && !is_blank(lexer->lookahead));
      if (found) {
        lexer->mark_end(lexer);
        lexer->result_symbol = symbol;
      }
    }
  }
  return found;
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
  Candidate candidates[CANDIDATE_MAX];
  unsigned count = valid_symbols[ERROR_SENTINEL] ? 0 : phrases(candidates, valid_symbols);

  if (!valid_symbols[CONVENTIONAL_PREFIX]) {
    return scan_phrase(lexer, candidates, count, 0);
  }

  if (ends_type(lexer->lookahead)) {
    return count > 0 && scan_phrase(lexer, candidates, count, 0);
  }
  bool hash = lexer->lookahead == '#';
  lexer->advance(lexer, false);

  // At the start of the file a conventional type and the separator are both possible, and only the separator
  // continues with a space after "#".
  if (hash && count > 0 && lexer->lookahead == ' ') {
    return scan_phrase(lexer, candidates, count, 1);
  }
  lexer->result_symbol = CONVENTIONAL_PREFIX;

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
