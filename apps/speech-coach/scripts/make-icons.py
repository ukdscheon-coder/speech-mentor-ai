"""앱 아이콘 생성기 (python3 scripts/make-icons.py). 음성 파형 + 말풍선 모티프."""
from PIL import Image, ImageDraw

def icon(size, pad_ratio=0.0, bg=True, mono=False):
    S = size * 4
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if bg:
        top, bot = (124, 58, 237), (34, 211, 238)
        for y in range(S):
            t = y / S
            c = tuple(int(top[i] * (1 - t) + bot[i] * t) for i in range(3))
            d.line([(0, y), (S, y)], fill=c + (255,))
    pad = int(S * (0.2 + pad_ratio))
    # 말풍선
    fg = (255, 255, 255, 255) if not mono else (255, 255, 255, 255)
    box = [pad, pad, S - pad, S - pad - int(S * 0.08)]
    d.rounded_rectangle(box, radius=int(S * 0.12), fill=(11, 16, 32, 235) if not mono else fg)
    tail = [(pad + int(S * 0.12), box[3] - 2), (pad + int(S * 0.3), box[3] - 2), (pad + int(S * 0.1), box[3] + int(S * 0.1))]
    d.polygon(tail, fill=(11, 16, 32, 235) if not mono else fg)
    # 파형
    bars = [0.25, 0.5, 0.8, 0.55, 0.95, 0.6, 0.35]
    w = (box[2] - box[0]) * 0.7
    bw = w / (len(bars) * 1.8)
    x0 = box[0] + (box[2] - box[0] - w) / 2
    cy = (box[1] + box[3]) / 2
    h = (box[3] - box[1]) * 0.6
    for i, b in enumerate(bars):
        x = x0 + i * bw * 1.8 + bw * 0.4
        col = (34, 211, 238, 255) if i % 2 else (167, 139, 250, 255)
        if mono:
            col = (0, 0, 0, 0)
        d.rounded_rectangle([x, cy - h * b / 2, x + bw, cy + h * b / 2], radius=int(bw / 2), fill=col)
    return img.resize((size, size), Image.LANCZOS)

icon(1024).save('assets/icon.png')
icon(1024, 0.05).save('assets/splash-icon.png')
icon(48).save('assets/favicon.png')
icon(1024, 0.08, bg=False).save('assets/android-icon-foreground.png')
icon(1024, 0.08, bg=False, mono=True).save('assets/android-icon-monochrome.png')
bgimg = icon(1024)
Image.new('RGBA', (1024, 1024), (124, 58, 237, 255)).save('assets/android-icon-background.png')
for s in (192, 512):
    icon(s).save(f'public/icon-{s}.png')
icon(512, 0.08).save('public/icon-maskable-512.png')
print('icons ok')
