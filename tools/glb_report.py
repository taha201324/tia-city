#!/usr/bin/env python3
"""Validate GLB files and report size/complexity (standard library only).

Usage: python3 tools/glb_report.py assets/people/*.glb [--json out.json] [--max-bytes N] [--max-tris N]
Exit code 1 when a file is invalid or exceeds a budget.
"""
import json
import struct
import sys
from pathlib import Path


def read_glb(path):
    data = Path(path).read_bytes()
    if len(data) < 20:
        raise ValueError("file too small")
    magic, version, length = struct.unpack_from("<4sII", data, 0)
    if magic != b"glTF":
        raise ValueError("bad magic")
    if version != 2:
        raise ValueError(f"unsupported glTF version {version}")
    if length != len(data):
        raise ValueError(f"declared length {length} != file size {len(data)}")
    offset, doc, bin_len = 12, None, 0
    while offset + 8 <= len(data):
        chunk_len, chunk_type = struct.unpack_from("<II", data, offset)
        body = data[offset + 8: offset + 8 + chunk_len]
        if chunk_type == 0x4E4F534A:
            doc = json.loads(body.decode("utf-8"))
        elif chunk_type == 0x004E4942:
            bin_len = chunk_len
        offset += 8 + chunk_len
    if doc is None:
        raise ValueError("missing JSON chunk")
    return doc, bin_len, len(data)


def analyse(path):
    doc, bin_len, size = read_glb(path)
    accessors = doc.get("accessors", [])
    tris = verts = 0
    for mesh in doc.get("meshes", []):
        for prim in mesh.get("primitives", []):
            if prim.get("mode", 4) != 4:
                continue
            pos = prim.get("attributes", {}).get("POSITION")
            if pos is not None:
                verts += accessors[pos]["count"]
            idx = prim.get("indices")
            tris += (accessors[idx]["count"] if idx is not None else accessors[pos]["count"]) // 3
    images = doc.get("images", [])
    problems = []
    for i, buf_view in enumerate(doc.get("bufferViews", [])):
        if buf_view["byteOffset"] + buf_view["byteLength"] > bin_len if "byteOffset" in buf_view else False:
            problems.append(f"bufferView {i} outside BIN chunk")
    for a_i, acc in enumerate(accessors):
        if "bufferView" in acc and acc["bufferView"] >= len(doc.get("bufferViews", [])):
            problems.append(f"accessor {a_i} references missing bufferView")
    return {
        "file": str(path), "bytes": size, "meshes": len(doc.get("meshes", [])),
        "nodes": len(doc.get("nodes", [])), "materials": len(doc.get("materials", [])),
        "textures": len(doc.get("textures", [])), "images": len(images),
        "skins": len(doc.get("skins", [])), "animations": len(doc.get("animations", [])),
        "triangles": tris, "vertices": verts, "problems": problems,
    }


def main(argv):
    files, out_json, max_bytes, max_tris = [], None, None, None
    it = iter(argv)
    for arg in it:
        if arg == "--json":
            out_json = next(it)
        elif arg == "--max-bytes":
            max_bytes = int(next(it))
        elif arg == "--max-tris":
            max_tris = int(next(it))
        else:
            files.append(arg)
    reports, failed = [], False
    for f in files:
        try:
            r = analyse(f)
        except Exception as exc:  # noqa: BLE001 - report any parse failure
            r = {"file": f, "error": str(exc)}
            failed = True
        else:
            if r["problems"] or (max_bytes and r["bytes"] > max_bytes) or (max_tris and r["triangles"] > max_tris):
                failed = True
        reports.append(r)
        print(json.dumps(r, ensure_ascii=False))
    if out_json:
        Path(out_json).write_text(json.dumps(reports, indent=2, ensure_ascii=False))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
