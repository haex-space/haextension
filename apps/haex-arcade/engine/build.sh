#!/usr/bin/env bash
# Builds the MAME 2003-Plus core with our player to WebAssembly, and the table of games, for
# haex-arcade (specs/029-haex-arcade, research R-1, R-2). Runs in a pinned Emscripten container
# and is skipped when the stamp over everything that feeds it is unchanged.
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENGINE_DIR="$APP_DIR/engine"
BUILD_DIR="$ENGINE_DIR/.build"
SOURCE_DIR="$BUILD_DIR/mame2003-plus"
OUT_DIR="$APP_DIR/public/engine"
LICENSE="$APP_DIR/public/licenses/mame2003-plus-LICENSE.md"

UPSTREAM_URL="https://github.com/libretro/mame2003-plus-libretro.git"
UPSTREAM_SHA="1313f4acfbc68fb050362e70f64650467f23dab6"
EMSDK_IMAGE="emscripten/emsdk:6.0.12@sha256:77638e6c215a65f25a704c0c831d5c2463a8c0468a58c6cb82489dbe621dfa05"
JOBS=3

# GPL files of the core, which the licence of the built engine does not allow (research R-2).
EXCLUDED="i86dasm.o necdasm.o"

[[ -f "$LICENSE" ]] || { echo "engine: the core's licence text is missing: $LICENSE" >&2; exit 1; }

stamp() {
  {
    echo "$UPSTREAM_SHA $EMSDK_IMAGE"
    cat "${BASH_SOURCE[0]}" "$ENGINE_DIR/player.c" "$ENGINE_DIR/games.c" "$LICENSE"
  } | sha256sum | cut -d' ' -f1
}

# Runs inside the container, with the core checkout as the working directory.
compile() {
  cat <<'SH'
set -eu
emmake make platform=emscripten "-j$JOBS" > /build/make.log 2>&1 || { tail -50 /build/make.log; exit 1; }
core=mame2003_plus_libretro_emscripten.bc
members="$(emar t "$core")"
for object in $EXCLUDED; do
  if echo "$members" | grep -qx "$object"; then
    echo "engine: an excluded GPL file was compiled: $object" >&2
    exit 1
  fi
done
cp "$core" /build/out/core.a

cd /build/out
# The core is built for static linking and leaves these libretro-common files to the frontend.
common=/src/src/libretro-common
sources=""
for name in compat/compat_posix_string compat/compat_snprintf compat/compat_strcasestr \
  compat/compat_strl compat/fopen_utf8 encodings/encoding_crc32 encodings/encoding_utf \
  file/file_path file/file_path_io streams/file_stream streams/file_stream_transforms \
  streams/interface_stream streams/memory_stream streams/rzip_stream streams/trans_stream \
  streams/trans_stream_pipe streams/trans_stream_zlib string/stdstring time/rtime utils/md5 \
  vfs/vfs_implementation; do
  sources="$sources $common/$name.c"
done
emcc -O2 -I$common/include -I/src/src/lib/zlib /engine/player.c $sources core.a -o player.mjs \
  -sMODULARIZE=1 -sEXPORT_ES6=1 -sEXPORT_NAME=createPlayer -sENVIRONMENT=web,node \
  -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=134217728 -sSTACK_SIZE=1048576 \
  -sEXPORTED_RUNTIME_METHODS=FS,ccall,cwrap,HEAPU8,HEAP16,UTF8ToString \
  -sEXPORTED_FUNCTIONS=_malloc,_free

# The table comes from the same compiled core, through a tool that is thrown away afterwards.
# It needs the flags of the core, which decide the numbers of the sound chips in a driver.
cd /src
flags="$(emmake make -s platform=emscripten --eval='flags:;@echo $(CFLAGS)' flags | grep -e '-DHAS_')"
eval "emcc $flags -w -c /engine/games.c -o /build/out/games.o"
cd /build/out
emcc -O1 games.o $sources core.a -o games.js -I$common/include -I/src/src/lib/zlib \
  -sENVIRONMENT=node -sALLOW_MEMORY_GROWTH=1 -sSTACK_SIZE=1048576 -sEXIT_RUNTIME=1
node games.js > games.json
node -e '
  const games = JSON.parse(require("fs").readFileSync("games.json", "utf8"))
  if (games.length < 6000) throw new Error(`the table has only ${games.length} games`)
  console.log(`engine: ${games.length} games`)
'
size="$(stat -c %s player.wasm)"
if [ "$size" -gt 26214400 ]; then
  echo "engine: player.wasm has $size bytes, more than 25 MiB" >&2
  exit 1
fi
echo "engine: player.wasm $size bytes"
gzip -9 -n -f player.wasm games.json
SH
}

build_engine() {
  if [[ ! -d "$SOURCE_DIR/.git" ]]; then
    git clone --quiet --no-checkout "$UPSTREAM_URL" "$SOURCE_DIR"
  fi
  if ! git -C "$SOURCE_DIR" cat-file -e "$UPSTREAM_SHA^{commit}" 2>/dev/null; then
    git -C "$SOURCE_DIR" fetch --quiet origin "$UPSTREAM_SHA"
  fi
  git -C "$SOURCE_DIR" checkout --quiet --force "$UPSTREAM_SHA"
  git -C "$SOURCE_DIR" clean --quiet -fdx -e .emcache
  if ! cmp -s "$LICENSE" "$SOURCE_DIR/LICENSE.md"; then
    echo "engine: $LICENSE differs from the licence of the pinned source" >&2
    exit 1
  fi

  rm -rf "$BUILD_DIR/out"
  mkdir -p "$BUILD_DIR/out"
  docker run --rm \
    --user "$(id -u):$(id -g)" \
    --env HOME=/tmp \
    --env EM_CACHE=/src/.emcache \
    --env JOBS="$JOBS" \
    --env EXCLUDED="$EXCLUDED" \
    --volume "$SOURCE_DIR:/src" \
    --volume "$ENGINE_DIR:/engine:ro" \
    --volume "$BUILD_DIR:/build" \
    --workdir /src \
    "$EMSDK_IMAGE" \
    bash -c "$(compile)"

  mkdir -p "$OUT_DIR"
  rm -f "$OUT_DIR/.stamp"
  cp "$BUILD_DIR/out/player.mjs" "$BUILD_DIR/out/player.wasm.gz" "$BUILD_DIR/out/games.json.gz" "$OUT_DIR/"
}

current="$(stamp)"
if [[ -f "$OUT_DIR/.stamp" && "$(cat "$OUT_DIR/.stamp")" == "$current" &&
  -s "$OUT_DIR/player.mjs" && -s "$OUT_DIR/player.wasm.gz" && -s "$OUT_DIR/games.json.gz" ]]; then
  echo "engine: up to date"
else
  build_engine
  echo "$current" > "$OUT_DIR/.stamp"
fi
