/* Build-time tool, not part of the player: prints the core's table of games as JSON
 * (the "Game" entries of specs/029-haex-arcade/data-model.md). */
#include <stdio.h>
#include <string.h>

#include "driver.h"
#include "libretro.h"

extern struct CustomSound_interface galaxian_custom_interface;
extern retro_log_printf_t log_cb;

/* Expanding a machine driver may log; nothing of it belongs into the table. */
static void quiet(enum retro_log_level level, const char *fmt, ...) {
  (void)level;
  (void)fmt;
}

/* The core's strings are not all ASCII; bytes above 127 are UTF-8 already and pass through. */
static void string(const char *text) {
  putchar('"');
  for (const unsigned char *c = (const unsigned char *)text; *c; c++) {
    if (*c == '"' || *c == '\\') printf("\\%c", *c);
    else if (*c < 32) printf("\\u%04x", *c);
    else putchar(*c);
  }
  putchar('"');
}

static void field(const char *name, const char *value) {
  printf(",\"%s\":", name);
  string(value);
}

/* The parent and the system file, nearest first; the root of every chain is no game. */
static void needs(const struct GameDriver *game) {
  const char *comma = "";
  printf(",\"needs\":[");
  for (const struct GameDriver *p = game->clone_of; p && p->clone_of; p = p->clone_of) {
    printf("%s{\"name\":", comma);
    string(p->name);
    printf("%s}", p->flags & NOT_A_DRIVER ? ",\"system\":true" : "");
    comma = ",";
  }
  printf("]");
}

static void disks(const struct GameDriver *game) {
  const char *comma = "";
  printf(",\"disks\":[");
  for (const struct RomModule *r = rom_first_region(game); r; r = rom_next_region(r)) {
    if (ROMREGION_GETTYPE(r) != REGION_DISKS) continue;
    for (const struct RomModule *f = rom_first_file(r); f; f = rom_next_file(f)) {
      printf("%s", comma);
      string(ROM_GETNAME(f));
      comma = ",";
    }
  }
  printf("]");
}

/* The core looks for a sample in the game's own ZIP first, then in the one a leading
 * "*name" points to. Only games that play samples list any. */
static void samples(const struct GameDriver *game) {
  struct InternalMachineDriver machine;
  int uses = 0;
  const char *shared = NULL;
  memset(&machine, 0, sizeof machine);
  expand_machine_driver(game->drv, &machine);
  for (int i = 0; i < MAX_SOUND && machine.sound[i].sound_type; i++) {
    const void *interface = machine.sound[i].sound_interface;
    if (machine.sound[i].sound_type == SOUND_SAMPLES) {
      const char **names = ((const struct Samplesinterface *)interface)->samplenames;
      uses = 1;
      if (names && names[0] && names[0][0] == '*') shared = names[0] + 1;
    } else if (interface == &galaxian_custom_interface) {
      /* Galaxian's sound loads its own samples (sndhrdw/galaxian_sndhrdw.c). */
      uses = 1;
      shared = "galaxian";
    }
  }
  printf(",\"samples\":[");
  if (uses) {
    string(game->name);
    if (shared && strcmp(shared, game->name)) {
      putchar(',');
      string(shared);
    }
  }
  printf("]");
}

int main(void) {
  log_cb = quiet;
  printf("[");
  for (int i = 0; drivers[i]; i++) {
    const struct GameDriver *game = drivers[i];
    printf("%s\n{\"name\":", i ? "," : "");
    string(game->name);
    field("title", game->description);
    field("year", game->year);
    field("maker", game->manufacturer);
    printf(",\"working\":%s", game->flags & GAME_NOT_WORKING ? "false" : "true");
    needs(game);
    disks(game);
    samples(game);
    printf("}");
  }
  printf("\n]\n");
  return 0;
}
