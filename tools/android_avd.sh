#!/usr/bin/env bash
# Запускает только выделенный для игры Pixel. Закрытие его окна останавливает локальный сервер.
set -eu
if [[ ${1:-} != --in-scope ]]; then
  exec systemd-run --user --scope --quiet --unit=teftelya-android \
    -p MemoryMax=3G -p MemorySwapMax=0 -p CPUQuota=100% \
    bash "$0" --in-scope "$@"
fi
shift
group="/sys/fs/cgroup$(sed -n 's/^0:://p' /proc/self/cgroup)"
if [[ $(cat "$group/memory.max") != 3221225472 || $(cat "$group/memory.swap.max") != 0 ]] ||
   ! awk '$1 == $2 && $1 > 0 {ok=1} END {exit !ok}' "$group/cpu.max"; then
  echo 'Лимиты ресурсов недоступны. Используйте браузерный профиль: npm run android' >&2
  exit 1
fi
cd "$(dirname "$0")/.."
base=${TEFT_ANDROID_DIR:-/mnt/hdd/$(id -un)/teft-android}
export ANDROID_HOME="$base/sdk" ANDROID_USER_HOME="$base/user" ANDROID_AVD_HOME="$base/avds"
export ANDROID_EMULATOR_HOME="$base/user" TMPDIR="$base/tmp" ANDROID_ADB_SERVER_PORT=5041
export ADB_SERVER_SOCKET=tcp:localhost:5041
name=Teftelya_Pixel
port=5580
adb=("$ANDROID_HOME/platform-tools/adb" -P "$ANDROID_ADB_SERVER_PORT")
phone=("${adb[@]}" -s "emulator-$port")
image='system-images;android-35;google_apis_playstore;x86_64'
for executable in "$ANDROID_HOME/emulator/emulator" "${adb[0]}"; do
  [[ -x "$executable" ]] || { echo "Компонент Android SDK не найден: $executable" >&2; exit 1; }
done
case "${1:-}" in
  --draft) url='https://yandex.ru/games/app/659492?draft=true&lang=ru';;
  '') url='http://127.0.0.1:8766/';;
  *) echo 'npm run android:avd -- [--draft]' >&2; exit 1;;
esac
[[ "${1:-}" = --draft || -f dist/index.html ]] || { echo 'Сначала соберите игру: npm run build' >&2; exit 1; }
mkdir -p "$ANDROID_USER_HOME" "$ANDROID_AVD_HOME" "$TMPDIR"
if [[ ! -f "$ANDROID_AVD_HOME/$name.ini" ]]; then
  printf 'no\n' | "$ANDROID_HOME/cmdline-tools/latest/bin/avdmanager" create avd --name "$name" --device pixel_7 --package "$image"
fi
listeners=$(ss -H -ltn "( sport = :$ANDROID_ADB_SERVER_PORT or sport = :$port or sport = :$((port+1)) )")
[[ -z "$listeners" ]] || { echo 'Порты игрового стенда уже заняты' >&2; exit 1; }
server=''
emulator=''
cleanup() {
  if [[ -n "$server" ]]; then kill "$server" 2>/dev/null || true; fi
  if [[ -n "$emulator" ]]; then kill "$emulator" 2>/dev/null || true; fi
  "${adb[@]}" kill-server >/dev/null 2>&1 || true
}
"${adb[@]}" start-server
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
"$ANDROID_HOME/emulator/emulator" -avd "$name" -port "$port" -cores 1 -memory 2048 -gpu software -no-boot-anim >"$base/emulator.log" 2>&1 &
emulator=$!
timeout 180 "${phone[@]}" wait-for-device
for ((i=0; i<150; i++)); do
  boot=$("${phone[@]}" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')
  [[ "$boot" = 1 ]] && break
  sleep 2
done
[[ "$boot" = 1 ]] || { echo "Android ещё не загрузился. Журнал: $base/emulator.log" >&2; exit 1; }
if [[ "${1:-}" != --draft ]]; then
  python3 -u -m http.server 0 --bind 127.0.0.1 --directory dist >"$base/http-$$.log" 2>&1 &
  server=$!
  for ((i=0; i<50; i++)); do
    host_port=$(sed -n 's/.* port \([0-9]*\) .*/\1/p' "$base/http-$$.log" | head -n 1)
    [[ -n "$host_port" ]] && break
    sleep .1
  done
  [[ -n "$host_port" ]] || { echo 'Локальный сервер не запустился' >&2; exit 1; }
  "${phone[@]}" reverse tcp:8766 "tcp:$host_port"
fi
"${phone[@]}" shell am start -W -a android.intent.action.VIEW -p com.android.chrome -d "'$url'"
wait "$emulator"
