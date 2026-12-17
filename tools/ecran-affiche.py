# Vérifie qu'une capture montre bien l'accueil (photo claire), pas un écran noir ni l'écran de démarrage.
# Usage (macOS) : python3 tools/ecran-affiche.py capture.png
import os, struct, subprocess, sys, tempfile

bmp = os.path.join(tempfile.mkdtemp(), "c.bmp")
subprocess.run(["sips", "-s", "format", "bmp", sys.argv[1], "--out", bmp], check=True, stdout=subprocess.DEVNULL)
data = open(bmp, "rb").read()
start, width, height, bpp = struct.unpack_from("<I", data, 10)[0], *struct.unpack_from("<ii", data, 18), struct.unpack_from("<H", data, 28)[0]
n, row = bpp // 8, (width * bpp // 8 + 3) & ~3
light = total = 0
for y in range(0, abs(height), 8):
    for x in range(0, width, 8):
        total += 1
        light += data[start + y * row + x * n + 1] > 40  # vert, en ordre bleu-vert-rouge
share = light / total
print(f"Surface claire : {share:.0%}")
sys.exit(0 if share > 0.12 else 1)
