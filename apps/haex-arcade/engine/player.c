/* The only connection between the core and the page (specs/029-haex-arcade/contracts/engine.md):
 * a libretro frontend for one game, one frame per call. */
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include <emscripten.h>

#include "libretro.h"

#define KEEP EMSCRIPTEN_KEEPALIVE
#define PORTS 6
#define BUTTONS 16
#define AUDIO_FRAMES 16384

static struct retro_system_av_info av;
static enum retro_pixel_format format = RETRO_PIXEL_FORMAT_0RGB1555;
static unsigned char *pixels;
static unsigned width, height, rotation;
static short pad[PORTS][BUTTONS];
static short audio[AUDIO_FRAMES * 2];
static unsigned audio_frames;
/* Holds a line for every missing or wrong file of a set, and big sets have 70 and more. */
static char message[65536];
static char controls[8192];
static struct {
  char key[64], value[64];
} options[128];
static int option_count;

static void append(char *to, size_t size, const char *text) {
  strncat(to, text, size - strlen(to) - 1);
}

static void log_line(enum retro_log_level level, const char *fmt, ...) {
  char line[1024];
  va_list args;
  if (level == RETRO_LOG_DEBUG) return;
  va_start(args, fmt);
  vsnprintf(line, sizeof line, fmt, args);
  va_end(args);
  if (level >= RETRO_LOG_WARN) append(message, sizeof message, line);
  fputs(line, stderr);
}

/* The default is the first value of "Label; default|other". */
static void read_options(const struct retro_variable *v) {
  option_count = 0;
  for (; v->key && option_count < 128; v++) {
    const char *first = strstr(v->value, "; ");
    if (!first) continue;
    first += 2;
    snprintf(options[option_count].key, sizeof options->key, "%s", v->key);
    snprintf(options[option_count].value, sizeof options->value, "%.*s", (int)strcspn(first, "|"), first);
    option_count++;
  }
}

static bool get_option(struct retro_variable *v) {
  v->value = NULL;
  /* The one option the player sets: hi is written while the game runs, not only on unloading. */
  if (!strcmp(v->key, "mame2003-plus_autosave_hiscore")) v->value = "recursively";
  for (int i = 0; !v->value && i < option_count; i++)
    if (!strcmp(options[i].key, v->key)) v->value = options[i].value;
  return v->value != NULL;
}

static void read_controls(const struct retro_input_descriptor *d) {
  controls[0] = 0;
  for (; d->description; d++) {
    char line[128];
    snprintf(line, sizeof line, "%u\t%u\t%s\n", d->port, d->id, d->description);
    append(controls, sizeof controls, line);
  }
}

static bool environment(unsigned cmd, void *data) {
  switch (cmd) {
    case RETRO_ENVIRONMENT_SET_VARIABLES: read_options(data); return true;
    case RETRO_ENVIRONMENT_GET_VARIABLE: return get_option(data);
    case RETRO_ENVIRONMENT_GET_VARIABLE_UPDATE: *(bool *)data = false; return true;
    case RETRO_ENVIRONMENT_SET_INPUT_DESCRIPTORS: read_controls(data); return true;
    case RETRO_ENVIRONMENT_GET_LOG_INTERFACE: ((struct retro_log_callback *)data)->log = log_line; return true;
    case RETRO_ENVIRONMENT_SET_MESSAGE:
      append(message, sizeof message, ((const struct retro_message *)data)->msg);
      append(message, sizeof message, "\n");
      return true;
    case RETRO_ENVIRONMENT_GET_SYSTEM_DIRECTORY: *(const char **)data = "/system"; return true;
    case RETRO_ENVIRONMENT_GET_SAVE_DIRECTORY: *(const char **)data = "/save"; return true;
    case RETRO_ENVIRONMENT_SET_PIXEL_FORMAT: format = *(const enum retro_pixel_format *)data; return true;
    case RETRO_ENVIRONMENT_SET_ROTATION: rotation = *(const unsigned *)data; return true;
    case RETRO_ENVIRONMENT_SET_GEOMETRY: av.geometry = *(const struct retro_game_geometry *)data; return true;
    case RETRO_ENVIRONMENT_SET_SYSTEM_AV_INFO: av = *(const struct retro_system_av_info *)data; return true;
    default: return false;
  }
}

static void video(const void *data, unsigned w, unsigned h, size_t pitch) {
  if (!data) return; /* same picture as before */
  if (w != width || h != height) {
    width = w;
    height = h;
    pixels = realloc(pixels, (size_t)w * h * 4);
  }
  for (unsigned y = 0; y < h; y++) {
    const unsigned char *row = (const unsigned char *)data + y * pitch;
    unsigned char *out = pixels + (size_t)y * w * 4;
    for (unsigned x = 0; x < w; x++, out += 4) {
      if (format == RETRO_PIXEL_FORMAT_XRGB8888) {
        unsigned p = ((const unsigned *)row)[x];
        out[0] = p >> 16;
        out[1] = p >> 8;
        out[2] = p;
      } else {
        unsigned p = ((const unsigned short *)row)[x];
        int rgb565 = format == RETRO_PIXEL_FORMAT_RGB565;
        unsigned r = (p >> (rgb565 ? 11 : 10)) & 31;
        unsigned g = rgb565 ? (p >> 5) & 63 : (p >> 5) & 31;
        unsigned b = p & 31;
        out[0] = r << 3 | r >> 2;
        out[1] = rgb565 ? g << 2 | g >> 4 : g << 3 | g >> 2;
        out[2] = b << 3 | b >> 2;
      }
      out[3] = 255;
    }
  }
}

static void sample(int16_t left, int16_t right) {
  if (audio_frames >= AUDIO_FRAMES) return;
  audio[audio_frames * 2] = left;
  audio[audio_frames * 2 + 1] = right;
  audio_frames++;
}

static size_t samples(const int16_t *data, size_t frames) {
  for (size_t i = 0; i < frames; i++) sample(data[i * 2], data[i * 2 + 1]);
  return frames;
}

static void poll_input(void) {}

static int16_t input(unsigned port, unsigned device, unsigned index, unsigned id) {
  (void)index;
  if (port >= PORTS || id >= BUTTONS || (device & RETRO_DEVICE_MASK) != RETRO_DEVICE_JOYPAD) return 0;
  return pad[port][id];
}

KEEP int player_load(const char *path) {
  struct retro_game_info game = { path, NULL, 0, NULL };
  retro_set_environment(environment);
  retro_set_video_refresh(video);
  retro_set_audio_sample(sample);
  retro_set_audio_sample_batch(samples);
  retro_set_input_poll(poll_input);
  retro_set_input_state(input);
  retro_init();
  if (!retro_load_game(&game)) return 0;
  retro_get_system_av_info(&av);
  for (unsigned port = 0; port < PORTS; port++) retro_set_controller_port_device(port, RETRO_DEVICE_JOYPAD);
  return 1;
}

KEEP void player_frame(void) {
  audio_frames = 0;
  retro_run();
  /* The core keeps hi open and buffered; without this the page reads an empty file. */
  fflush(NULL);
}

KEEP void player_press(int port, int id, int down) {
  if (port >= 0 && port < PORTS && id >= 0 && id < BUTTONS) pad[port][id] = down != 0;
}

KEEP const char *player_message(void) { return message; }
KEEP const char *player_controls(void) { return controls; }
KEEP double player_fps(void) { return av.timing.fps; }
KEEP double player_rate(void) { return av.timing.sample_rate; }
KEEP double player_aspect(void) { return av.geometry.aspect_ratio; }
KEEP unsigned player_rotation(void) { return rotation; }
KEEP unsigned char *player_pixels(void) { return pixels; }
KEEP unsigned player_width(void) { return width; }
KEEP unsigned player_height(void) { return height; }
KEEP short *player_audio(void) { return audio; }
KEEP unsigned player_audio_frames(void) { return audio_frames; }
KEEP unsigned player_state_size(void) { return retro_serialize_size(); }
KEEP int player_save(void *to, unsigned size) { return retro_serialize(to, size); }
/* The core also takes a cut-off state and reports success, so the size is checked here. */
KEEP int player_restore(const void *from, unsigned size) {
  return size == retro_serialize_size() && retro_unserialize(from, size);
}
KEEP void player_reset(void) { retro_reset(); }
KEEP void player_unload(void) {
  retro_unload_game();
  retro_deinit();
  fflush(NULL);
}
