"""Voyages — alignement des fichiers d'un APK : chaque fichier stocké sans compression commence à un multiple de 4 octets
(Android l'exige pour resources.arsc à partir de l'API 30). Les données compressées sont recopiées telles quelles ;
les gros fichiers sont lus par morceaux (l'APK de la boutique dépasse la centaine de Mo).
  python3 -I alignement.py entrée.apk sortie.apk
  python3 -I alignement.py --check fichier.apk"""
import struct
import sys
import zipfile

ALIGN = 4


def local_data_offset(f, off):
    f.seek(off)
    sig, = struct.unpack('<I', f.read(4))
    assert sig == 0x04034B50, 'en-tête local inattendu'
    f.seek(off + 26)
    nlen, xlen = struct.unpack('<HH', f.read(4))
    return off + 30 + nlen + xlen


def check(path):
    bad = []
    with open(path, 'rb') as f, zipfile.ZipFile(path) as z:
        for i in z.infolist():
            if i.compress_type == zipfile.ZIP_STORED and local_data_offset(f, i.header_offset) % ALIGN:
                bad.append(i.filename)
    if bad:
        print('non alignés :', ', '.join(bad[:20]), '(%d)' % len(bad))
        sys.exit(1)
    print('alignement : correct')


def align(src, dst):
    central = bytearray()
    pos = 0
    with open(src, 'rb') as f, open(dst, 'wb') as out, zipfile.ZipFile(src) as z:
        infos = z.infolist()
        for i in infos:
            off = i.header_offset
            f.seek(off)
            (sig, ver, flag, meth, mtime, mdate, crc, csize, usize, nlen, xlen) = struct.unpack('<IHHHHHIIIHH', f.read(30))
            name = f.read(nlen)
            f.seek(off + 30 + nlen + xlen)
            extra = b''
            if meth == zipfile.ZIP_STORED:
                extra = b'\0' * ((ALIGN - (pos + 30 + nlen) % ALIGN) % ALIGN)
            flag &= ~0x08  # pas de descripteur de données : tailles et CRC sont dans l'en-tête
            head = struct.pack('<IHHHHHIIIHH', 0x04034B50, ver, flag, meth, mtime, mdate, i.CRC, i.compress_size, i.file_size, nlen, len(extra))
            new_off = pos
            out.write(head + name + extra)
            pos += len(head) + nlen + len(extra)
            left = i.compress_size
            while left:
                chunk = f.read(min(left, 1 << 20))
                out.write(chunk)
                left -= len(chunk)
                pos += len(chunk)
            central += struct.pack('<IHHHHHHIIIHHHHHII', 0x02014B50, i.create_version | (i.create_system << 8), ver, flag, meth, mtime, mdate,
                                   i.CRC, i.compress_size, i.file_size, nlen, 0, 0, 0, 0, i.external_attr, new_off)
            central += name
        out.write(central)
        out.write(struct.pack('<IHHHHIIH', 0x06054B50, 0, 0, len(infos), len(infos), len(central), pos, 0))


if __name__ == '__main__':
    if sys.argv[1] == '--check':
        check(sys.argv[2])
    else:
        align(sys.argv[1], sys.argv[2])
        check(sys.argv[2])
