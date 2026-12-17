#!/usr/bin/env python3
# =====================================================================
# Portkey_Props: สร้างรายชื่อพร็อพจากไฟล์เกม Hogwarts Legacy (อ่าน .utoc อย่างเดียว ไม่แก้ไฟล์เกม)
# ใช้เมื่อเกมอัปเดตแล้วอยากได้รายชื่อใหม่:
#   python build_catalog.py "D:\SteamLibrary\steamapps\common\Hogwarts Legacy\Phoenix\Content\Paks" ..\ui\catalog
# ต้องมี Python 3.8 ขึ้นไป
# =====================================================================
import glob, json, os, re, struct, sys
from collections import Counter, OrderedDict

def rstr(b, o):
    n = struct.unpack_from('<i', b, o)[0]; o += 4
    if n < 0:
        return b[o:o - 2 * n].decode('utf-16-le').rstrip('\0'), o - 2 * n
    return b[o:o + n].decode('utf-8', 'replace').rstrip('\0'), o + n

def read_utoc(f):
    b = open(f, 'rb').read()
    if b[:16] != b'-==--==--==--==-':
        return []
    hs, ec, cbc, cbs, cmc, cml, cbsz, dis, pc = struct.unpack_from('<9I', b, 20)
    flags = b[80]
    if flags & 2 or not flags & 8:   # เข้ารหัส / ไม่มีดัชนี
        return []
    o = hs + 12 * ec + 10 * ec + cbs * cbc + cmc * cml
    if flags & 4:                    # signed
        hsz = struct.unpack_from('<i', b, o)[0]; o += 4 + hsz * 2 + 20 * cbc
    d = b[o:o + dis]; p = 0
    mount, p = rstr(d, p)
    n = struct.unpack_from('<I', d, p)[0]; p += 4
    dirs = [struct.unpack_from('<4I', d, p + 16 * i) for i in range(n)]; p += 16 * n
    n = struct.unpack_from('<I', d, p)[0]; p += 4
    files = [struct.unpack_from('<3I', d, p + 12 * i) for i in range(n)]; p += 12 * n
    n = struct.unpack_from('<I', d, p)[0]; p += 4
    strs = []
    for _ in range(n):
        s, p = rstr(d, p); strs.append(s)
    NONE = 0xFFFFFFFF; out = []
    stack = [(0, '')]
    while stack:
        di, path = stack.pop()
        name, child, sib, ff = dirs[di]
        cur = path + ('/' + strs[name] if name != NONE else '')
        fi = ff
        while fi != NONE:
            nm, nxt, _ = files[fi]; out.append(cur + '/' + strs[nm]); fi = nxt
        c = child
        while c != NONE:
            stack.append((c, cur)); c = dirs[c][2]
    mount = mount.replace('../../..', '')
    return [(mount.rstrip('/') + x).replace('//', '/') for x in out]

# ---------------- จัดหมวด ----------------
AREAS = [
    ('hogwarts', '🏰 ฮอกวอตส์', r'^Environment/Hogwarts/'),
    ('hogsmeade', '🏘️ ฮอกส์มี้ด', r'^Environment/Hogsmeade/'),
    ('sanctuary', '✨ ห้องต้องประสงค์', r'^(Gameplay|Environment)/Sanctuary/'),
    ('nature', '🌲 ธรรมชาติ / นอกเมือง', r'^Environment/(Overland|Dungeon_Foliage|Beast_?Dens|Universal)'),
    ('hamlets', '🛖 หมู่บ้านเล็ก / กระท่อม', r'^Environment/(Hamlets|Bothies)/'),
    ('camps', '⛺ ค่ายโจร / ก็อบลิน', r'^Environment/(BanditCamps|Mines_Dungeon)/'),
    ('dungeon', '🕸️ ดันเจี้ยน / ซากปราสาท', r'^Environment/([A-Za-z]+_Dungeon|Castle_Ruin|Vaults|Dungeons)'),
    ('special', '📜 ฉากภารกิจ / พิเศษ', r'^Environment/(Intro|HST_|Chepstow|CopperMissions|WorldEvents|HauntedShop|Forgotten_Corridors|Arena|Ministry)'),
    ('items', '🧰 ของในเกม / สถานี', r'^Gameplay/'),
    ('other', '📎 อื่น ๆ', r'^Environment/'),
]
TYPES = OrderedDict([
    ('furn', ('🪑 เฟอร์นิเจอร์', r'chair|bench|stool|sofa|couch|table|desk|bed(?!rock)|cabinet|wardrobe|shel(f|ves)|dresser|drawer|bookcase|cupboard|throne|pew|armoire|counter|podium|lectern')),
    ('light', ('🕯️ ไฟ / เทียน', r'lamp|candle|lantern|chandelier|torch|brazier|sconce|light|fireplace|hearth')),
    ('build', ('🧱 ชิ้นส่วนอาคาร', r'wall|floor|stair|step|roof|ceiling|column|pillar|arch|beam|window|door|gate|railing|rail|balcon|trim|corner|tower|bridge|chimney|plank|tile|brick|foundation|platform|bldg|facade|kit_|cornice|ledge|parapet|buttress|catwalk|entry|hall|room|block|panel|molding|moulding|baseboard|alcove|niche|vault')),
    ('nature', ('🌿 ธรรมชาติ', r'tree|rock|stone|bush|plant|flower|grass|log|stump|branch|root|moss|fern|vine|mushroom|cliff|boulder|foliage|ivy|leaf|leaves|hedge|reed|pebble|shrub|thorn|weed')),
    ('box', ('📦 ภาชนะ / กล่อง', r'barrel|crate|box|chest|basket|jar|bottle|cauldron|bucket|sack|bag|pot|vase|bowl|cup|mug|plate|kettle|urn|tankard|bin|can\b|keg|tray|vial|flask')),
    ('deco', ('🖼️ ของตกแต่ง', r'book|scroll|paper|rug|carpet|curtain|tapestry|banner|flag|painting|portrait|frame|statue|bust|sign|plaque|trophy|globe|clock|skull|mask|cage|ornament|deco|dressing|cloth|pillow|cushion|map|poster|picture|mirror|instrument|telescope|hourglass')),
    ('outdoor', ('🏗️ กลางแจ้ง / โครงสร้าง', r'fence|post|pole|cart|wagon|tent|crane|ladder|well|barricade|scaffold|canopy|stall|dock|pier|boat|wheel|gravestone|tomb|grave|bench')),
    ('misc', ('📎 อื่น ๆ', r'.')),
])
BAD = re.compile(r'^(Levels|VFX|UI|Characters|Animation|Cinematics|Audio)/|^Environment/Overland_Baked_VT_Paths/|^Gameplay/(NoMountZones|ToolSet|Munitions|Interaction|MissionObjects|SphinxPuzzles|Meshes/Spell)|_LOD\d*$|HLOD|Proxy|_Collision|_COL$|UCX|FoliageType|_Master$|Decal|FreeStanding|FreeSitting|LookingAt|Conversation|WE_Verbal|NoProp|_\d+s$', re.I)

def nice(f):
    n = re.sub(r'^(SM|BP)_', '', f)
    n = re.sub(r'^(HW|HM|HGW|Sanc|SANC|CampA|CampB|CampC|Gob|GobMine|Int|Ext)_', '', n)
    return n.replace('_', ' ').strip()

def build(paks, outdir, curated=None):
    paths = set()
    for f in sorted(glob.glob(os.path.join(paks, '*.utoc'))):
        for p in read_utoc(f):
            m = re.match(r'^/Phoenix/Content/(.+)\.uasset$', p)
            if m: paths.add(m.group(1))
    cats = {}
    for rel in sorted(paths):
        d, f = rel.rsplit('/', 1) if '/' in rel else ('', rel)
        is_bp = f.startswith('BP_')
        if not (f.startswith('SM_') or is_bp) or BAD.search(rel):
            continue
        area = next((a for a in AREAS if re.search(a[2], rel)), None)
        if not area or (is_bp and not re.match(r'^(Environment|Gameplay)/', rel)):
            continue
        low = f.lower()
        t = next(i for i, (k, (lab, rx)) in enumerate(TYPES.items()) if re.search(rx, low))
        cid = area[0] + ('_bp' if is_bp else '')
        c = cats.setdefault(cid, {'id': cid, 'th': ('⚠️ BP ทดลอง · ' if is_bp else '') + area[1], 'dirs': [], 'di': {}, 'items': []})
        if d not in c['di']:
            c['di'][d] = len(c['dirs']); c['dirs'].append(d)
        c['items'].append([c['di'][d], f, t])
    os.makedirs(outdir, exist_ok=True)
    order = [a[0] for a in AREAS]
    keys = sorted(cats, key=lambda k: (k.endswith('_bp'), order.index(k.replace('_bp', ''))))
    index = {'types': [[k, v[0]] for k, v in TYPES.items()], 'cats': []}
    if curated:
        index['cats'].append({'id': 'curated', 'th': '⭐ แนะนำ (คัดแล้ว)', 'n': curated, 'file': 'curated.js'})
    for k in keys:
        c = cats[k]
        body = {'dirs': c['dirs'], 'items': c['items']}
        open(os.path.join(outdir, f'c_{k}.js'), 'w', encoding='utf-8').write(
            f'(window.PKPropsCat = window.PKPropsCat || {{}})["{k}"] = ' + json.dumps(body, ensure_ascii=False, separators=(',', ':')) + ';\n')
        index['cats'].append({'id': k, 'th': c['th'], 'n': len(c['items']), 'file': f'c_{k}.js', 'bp': k.endswith('_bp')})
    open(os.path.join(outdir, 'index.js'), 'w', encoding='utf-8').write(
        '// รายชื่อหมวดพร็อพ (สร้างด้วย tools/build_catalog.py จากไฟล์เกม)\nwindow.PKPropsIndex = ' + json.dumps(index, ensure_ascii=False, indent=1) + ';\n')
    return index

if __name__ == '__main__':
    if len(sys.argv) < 3:
        print(__doc__ or 'usage: build_catalog.py <Paks folder> <ui/catalog folder>'); sys.exit(1)
    cur = os.path.join(sys.argv[2], 'curated.js')
    n = 0
    if os.path.exists(cur):
        s = open(cur, encoding='utf-8').read(); n = s.count('"p":')
    idx = build(sys.argv[1], sys.argv[2], n)
    for c in idx['cats']: print(f"{c['n']:6d}  {c['th']}")
    print('total', sum(c['n'] for c in idx['cats'] if c['id'] != 'curated'))
