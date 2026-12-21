"""從 Noto Sans CJK TC 產生分享圖卡的點陣字形，執行時不需字型或外部服務。"""
from pathlib import Path
import gzip
import json
from PIL import Image, ImageDraw, ImageFont
font = ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', 36, index=3)
ranges = [(32, 255), (0x3000, 0x30ff), (0x3400, 0x9fff), (0xff00, 0xffef)]
output = bytearray()
missing = Image.new('1', (40, 48))
ImageDraw.Draw(missing).text((2, -5), chr(0x10ffff), font=font, fill=1)
missing_bytes = missing.tobytes()
supported = []
for first, last in ranges:
    for code in range(first, last + 1):
        image = Image.new('1', (40, 48))
        ImageDraw.Draw(image).text((2, -5), chr(code), font=font, fill=1, stroke_width=0)
        pixels = image.tobytes()
        output.extend(pixels)
        # 範圍內仍可能缺字；只接受實際有點陣、不是缺字符號的字元。
        if pixels != missing_bytes and (any(pixels) or code == 32):
            if supported and supported[-1][1] == code - 1:
                supported[-1][1] = code
            else:
                supported.append([code, code])
Path('public/share-glyphs.bin.gz').write_bytes(gzip.compress(output, mtime=0))
print('字形', len(output), 'bytes，壓縮後', Path('public/share-glyphs.bin.gz').stat().st_size)

Path('scripts/share-glyph-support.mjs').write_text(
    '// 由 build-share-font.py 依實際點陣產生，不能只以 Unicode 區段推定支援。\n'
    + 'export const supportedGlyphRanges=' + json.dumps(supported, separators=(',', ':')) + '\n'
)
print('有實際字形的連續範圍', len(supported))
