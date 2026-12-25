#!/bin/sh
# Films the site and builds out/counterpick.mp4 and out/counterpick.webp.
# Needs Google Chrome, Node 22+, uv, web/node_modules and web/server-data (npm run data).
set -e
cd "$(dirname "$0")"
mkdir -p out
PY="uv run --no-project --with imageio-ffmpeg --with numpy python"
FF=$($PY -c "import imageio_ffmpeg as i; print(i.get_ffmpeg_exe())")
node capture.mjs
$PY audio.py cues.json out/soundtrack.wav
"$FF" -y -loglevel error -framerate 60 -pattern_type glob -i 'frames/*.jpg' -i out/soundtrack.wav \
  -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -af "volume=-3.8dB" \
  -c:v libx264 -preset slow -crf 17 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
  -c:a aac -b:a 256k -movflags +faststart -shortest out/counterpick.mp4
"$FF" -y -loglevel error -i out/counterpick.mp4 -an -vf "fps=15,scale=840:-1:flags=lanczos" \
  -c:v libwebp_anim -quality 62 -compression_level 5 -loop 0 out/counterpick.webp
"$FF" -y -loglevel error -ss 24.2 -i out/counterpick.mp4 -frames:v 1 -q:v 2 out/poster.jpg
ls -la out
