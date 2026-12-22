"""silahlar/ içindeki kareleri oyunun kullandığı katmanlara ayırır (Pillow, numpy ve scipy gerekir).

Çalıştır: python tools/silah-kes.py   ->  client/src/assets/guns/<silah>/*.webp + offsets.json
Koordinatlar yarı boy (1344x756) kareye göredir; `o` okunurken çıkarılan kaydırmadır.
"""
import json, os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw, ImageFilter

W, H = 1344, 756
SRC, OUT = 'silahlar', 'client/src/assets/guns'
A, B, C, D = '318328402308af20', '481d51c3371abbf3', '1d22634d3ca99523', '38ba2e9b5ce3e2bb'
f = lambda s, n=0: f'{SRC}/Gemini_Generated_Image_{s}{f" ({n})" if n else ""}.png'

GUNS = {
  'pistol': dict(src=f(C), turns=[], o=(450, 100),
    arm=[[(255,398),(350,492),(395,521),(450,528),(460,600),(465,656),(235,656),(285,575),(235,470)]],
    bolt=[[(250,388),(275,343),(300,310),(335,330),(432,420),(470,440),(484,475),(478,488),(442,488),(436,520),(400,524),(362,498)]],
    fill=[('body', [(250,388),(275,343),(300,310),(345,352),(296,432)], (0.72,0.69))]),
  'smg': dict(src=f(B,2), turns=[f(B), f(B,1)], o=(300, 100),
    arm=[[(245,112),(262,106),(290,124),(303,150),(312,190),(345,207),(375,212),(425,232),(432,290),(414,330),(408,400),(350,500),(310,656),(0,656),(0,600),(200,380),(255,290),(255,200)]],
    mag=[[(481,486),(500,490),(530,494),(560,494),(545,636),(455,608)]],
    bolt=[[(394,66),(446,66),(446,97),(440,101),(400,96)]],
    fill=[('body', [(250,106),(300,120),(424,214),(424,236),(380,214),(300,196),(262,160)], (0.93,0.36))]),
  'pump': dict(src=f(A,6), turns=[f(A,4), f(A,5)], o=(200, 100),
    arm=[[(262,198),(280,194),(294,212),(302,250),(320,275),(350,290),(400,303),(440,305),(430,390),(412,410),(412,470),(380,520),(355,656),(80,656),(130,590),(230,440),(268,360),(266,290)]],
    back=[[(362,186),(368,174),(388,174),(400,186),(425,186),(430,198),(400,196)]],
    bolt=[[(156,206),(178,197),(262,207),(290,214),(348,226),(350,290),(265,274),(165,250)]],
    fill=[('bolt', [(258,206),(300,216),(322,276),(262,273)], (0.98,0.19)), ('body', [(152,209),(352,247),(352,284),(152,238)], (0.98,0.19))]),
  'double': dict(src=f(A,2), turns=[f(A,3)], o=(200, 100),
    arm=[[(238,234),(256,229),(272,250),(298,290),(330,316),(360,330),(395,350),(418,360),(449,368),(445,400),(425,485),(385,560),(365,656),(80,656),(140,600),(210,480),(280,390),(245,300)]],
    back=[[(330,198),(345,182),(398,188),(430,205),(452,234),(446,243),(400,222)]],
    bolt=[[(50,80),(95,84),(545,287),(530,326),(520,328),(432,290),(420,328),(419,360),(395,352),(215,250),(50,150)]],
    fill=[('bolt', [(236,226),(300,262),(420,328),(419,360),(395,352),(330,318),(240,247)], (0.88,0.47)), ('body', [(428,290),(545,287),(545,330),(530,345),(424,334)], (0.88,0.47))]),
  'dp12': dict(src=f(A), turns=[f(A,1)], o=(150, 100),
    arm=[[(372,380),(400,372),(450,352),(485,337),(520,340),(545,362),(545,400),(565,440),(570,520),(562,590),(500,600),(490,656),(175,656),(240,590),(320,470),(315,410)]],
    bolt=[[(288,148),(478,187),(502,206),(553,302),(546,326),(518,334),(484,340),(450,356),(400,378),(362,368),(342,316),(345,303),(358,296),(352,262),(322,198)]],
    fill=[('body', [(288,150),(478,187),(502,206),(553,302),(546,326),(330,300),(330,215)], (0.975,0.22))]),
  'rifle': dict(src=f(C,4), turns=[f(C,5)], o=(380, 100),
    arm=[[(296,350),(318,340),(342,345),(392,349),(420,360),(418,382),(410,395),(412,410),(406,435),(402,466),(382,474),(346,462),(334,500),(332,545),(285,656),(20,656),(90,570),(185,480),(250,445)]],
    mag=[[(441,438),(470,454),(512,479),(532,484),(488,656),(455,656),(392,592)]],
    bolt=[[(655,296),(735,297),(774,303),(774,330),(700,331),(658,318)]],
    fill=[('body', [(340,335),(392,345),(382,478),(346,478)], (0.02,1.0))]),
  'ak': dict(src=f(D), turns=[], o=(400, 100),
    arm=[[(287,256),(303,247),(318,262),(330,300),(352,326),(376,357),(424,371),(422,400),(400,445),(396,490),(350,590),(336,656),(45,656),(100,600),(215,440),(274,385),(278,310)]],
    mag=[[(430,374),(470,384),(486,392),(500,398),(506,470),(470,570),(405,636),(380,634),(356,560),(372,525),(405,470),(420,405)]],
    fill=[('body', [(285,254),(340,265),(366,300),(374,356),(345,324),(285,308)], (0.98,0.19))]),
  'scar': dict(src=f(B,4), turns=[f(B,3)], o=(400, 100),
    arm=[[(268,270),(283,261),(298,264),(313,300),(345,332),(365,372),(380,398),(415,392),(415,410),(384,455),(380,500),(335,600),(322,656),(35,656),(60,615),(205,450),(262,385),(258,330)]],
    mag=[[(421,425),(460,446),(500,468),(518,472),(482,636),(445,634),(384,572)]],
    bolt=[[(336,240),(374,240),(377,262),(352,262),(336,256)]],
    fill=[('body', [(264,262),(330,270),(410,328),(410,346),(330,320),(264,302)], (0.98,0.2)), ('body', [(334,238),(378,240),(378,264),(334,258)], (0.98,0.17))]),
  'sniper': dict(src=f(C,1), turns=[f(C,3), f(C,2)], o=(400, 100),
    arm=[[(292,254),(303,248),(316,251),(328,275),(345,310),(372,350),(416,384),(415,430),(396,450),(394,490),(350,590),(340,656),(45,656),(100,600),(215,440),(278,390),(280,300)]],
    mag=[[(412,425),(417,390),(455,389),(478,410),(495,430),(519,440),(520,474),(495,478)]],
    bolt=[[(604,290),(645,292),(646,313),(675,326),(690,320),(708,335),(706,355),(690,362),(665,354),(643,336),(612,338)]],
    fill=[('body', [(290,248),(330,268),(416,352),(418,386),(380,368),(290,308)], (0.93,0.36)), ('body', [(600,288),(646,292),(644,336),(608,338)], (0.96,0.25))]),
  'heavy': dict(src=f(B,6), turns=[f(B,5)], o=(50, 100),
    arm=[[(405,205),(420,192),(436,193),(448,230),(453,263),(480,268),(496,302),(530,309),(529,340),(446,425),(446,455),(400,550),(355,656),(70,656),(130,590),(280,420),(350,350),(378,270)]],
    mag=[[(533,308),(610,336),(690,362),(692,490),(662,508),(505,408)]],
    bolt=[[(735,280),(748,272),(757,262),(800,264),(884,284),(886,314),(800,300),(797,278),(765,268),(758,280),(752,325),(764,345),(758,368),(728,370),(718,350),(736,325)]],
    fill=[('body', [(400,212),(462,218),(462,250),(400,238)], (0.97,0.24)), ('body', [(730,262),(886,284),(886,314),(800,300),(765,345),(720,345)], (0.97,0.24))]),
}

def mask(polys, o, grow=0.0):
  """Kenarı yumuşak maske; grow > 0 ise genişler."""
  k = 3
  im = Image.new('L', (W * k, H * k))
  d = ImageDraw.Draw(im)
  for p in polys: d.polygon([((x + o[0]) * k, (y + o[1]) * k) for x, y in p], fill=255)
  im = im.resize((W, H), Image.LANCZOS)
  if grow: im = im.filter(ImageFilter.MaxFilter(3) if grow > 0 else ImageFilter.MinFilter(3))
  return np.asarray(im, np.float32) / 255

def streak(rgba, poly, o, axis):
  """Deliği namlu ekseni boyunca iki yanındaki renklerle doldurur."""
  m = mask([poly], o)
  ax = np.array(axis) / np.hypot(*axis)
  solid = (rgba[..., 3] > 0.9)
  ys, xs = np.where((m > 0) & (rgba[..., 3] < 0.98))
  t = np.arange(1, 260)
  def seek(sign):
    px = np.clip((xs[:, None] + sign * ax[0] * t).round().astype(int), 0, W - 1)
    py = np.clip((ys[:, None] + sign * ax[1] * t).round().astype(int), 0, H - 1)
    hit = solid[py, px]; i = np.minimum(hit.argmax(1) + 3, len(t) - 1); r = np.arange(len(xs))
    return rgba[py[r, i], px[r, i], :3], np.where(hit.any(1), i + 1, 9999)
  (c1, d1), (c2, d2) = seek(-1), seek(1)
  w = (d2 / (d1 + d2))[:, None]
  c = (c1 * w + c2 * (1 - w)) * 0.78
  c[(d1 > 999) & (d2 > 999)] = 0.15
  out = rgba.copy()
  a = rgba[ys, xs, 3][:, None]
  ma = m[ys, xs][:, None]
  na = np.maximum(a, ma)
  out[ys, xs, :3] = np.where(na > 0, (rgba[ys, xs, :3] * a + c * (na - a)) / np.maximum(na, 1e-4), 0)
  out[ys, xs, 3] = na[:, 0]
  return out

def tidy(rgba, near):
  """Kesim çizgisi boyunca kalan ince şeritleri ve kopuk parçaları siler."""
  a = Image.fromarray((rgba[..., 3] * 255).astype(np.uint8))
  thick = a.filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MaxFilter(13))
  keep = np.where(near, np.minimum(rgba[..., 3], np.asarray(thick, np.float32) / 255), rgba[..., 3])
  lab, n = ndimage.label(keep > 0.1)
  if n > 1:
    size = ndimage.sum_labels(np.ones_like(lab), lab, range(1, n + 1))
    small = np.isin(lab, 1 + np.where(size < size.max() * 0.03)[0])
    keep = np.where(ndimage.binary_dilation(small, iterations=2) & ~((lab > 0) & ~small), 0, keep)
  return np.dstack([rgba[..., :3], keep])

def save(rgba, path):
  im = Image.fromarray((np.clip(rgba, 0, 1) * 255).round().astype(np.uint8), 'RGBA')
  box = im.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox()
  im.crop(box).save(path, quality=84, alpha_quality=90, method=5)
  return [*box[:2]]

def load(path): return Image.open(path).convert('RGBa').resize((W, H), Image.LANCZOS).convert('RGBA')

def cut(item):
  name, g = item
  os.makedirs(f'{OUT}/{name}', exist_ok=True)
  src = np.asarray(load(g['src']), np.float32) / 255
  o, at = g['o'], {}
  order = [k for k in ('arm', 'back', 'mag', 'bolt') if k in g]
  taken = np.zeros((H, W), np.float32)
  layers = {}
  for k in order:
    m = mask(g[k], o) * (1 - taken)
    layers[k] = np.dstack([src[..., :3], src[..., 3] * m]); taken = np.maximum(taken, mask(g[k], o))
  # Dikişte ince saydam çizgi kalmasın diye gövde katmanların altına bir piksel girer.
  shrunk = np.asarray(Image.fromarray((taken * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)), np.float32) / 255
  layers['body'] = np.dstack([src[..., :3], src[..., 3] * (1 - shrunk)])
  edge = ndimage.binary_dilation((taken > 0.02) & (taken < 0.98), iterations=16)
  for k in ('body', 'arm'): layers[k] = tidy(layers[k], edge)
  for k, poly, axis in g.get('fill', []):
    layers[k] = streak(layers[k], poly, o, axis)
  for k, v in layers.items(): at[k] = save(v, f'{OUT}/{name}/{k}.webp')
  for i, t in enumerate(g['turns']): at[f'turn{i + 1}'] = save(np.asarray(load(t), np.float32) / 255, f'{OUT}/{name}/turn{i + 1}.webp')
  # Mağaza resmi: kolların çoğu dışarıda kalacak biçimde bütün kare.
  im = load(g['src']); im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox())
  im.thumbnail((520, 300), Image.LANCZOS); im.save(f'{OUT}/{name}/card.webp', quality=82, method=5)
  return name, at

def pistol_mag(at):
  """Tabancanın şarjörü karede görünmez; benzer biçimli Uzi şarjöründen küçültülür."""
  im = Image.open(f'{OUT}/smg/mag.webp').convert('RGBA')
  im = im.resize((round(im.width * 0.8), round(im.height * 0.8)), Image.LANCZOS)
  im.save(f'{OUT}/pistol/mag.webp', quality=84, alpha_quality=90, method=5)
  at['pistol']['mag'] = [805, 495]

if __name__ == '__main__':
  only = sys.argv[1:]
  with ProcessPoolExecutor(5) as pool: done = dict(pool.map(cut, [(k, v) for k, v in GUNS.items() if not only or k in only]))
  path = f'{OUT}/offsets.json'
  old = json.load(open(path)) if os.path.exists(path) else {}
  pistol_mag(at := {**old, **done})
  json.dump(at, open(path, 'w'), indent=1)
