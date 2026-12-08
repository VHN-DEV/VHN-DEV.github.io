#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Index battle declarations in a local v29/v31 IL2CPP metadata file.

This focused fallback retains names, metadata offsets and tokens, never method
bodies or native addresses. It does not bypass REA's fixed MCP report allowance
or claim that this output is REA Evidence. Output belongs in .cache/.
"""
import argparse
import hashlib
import json
import re
import struct
from pathlib import Path

SECTIONS = ('stringLiterals stringLiteralData strings events properties methods '
            'parameterDefaultValues fieldDefaultValues fieldAndParameterDefaultValueData '
            'fieldMarshaledSizes parameters fields genericParameters genericParameterConstraints '
            'genericContainers nestedTypes interfaces vtableMethods interfaceOffsets '
            'typeDefinitions images assemblies fieldRefs referencedAssemblies attributeData '
            'attributeDataRanges unresolvedIndirectCallParameterTypes '
            'unresolvedIndirectCallParameterRanges windowsRuntimeTypeNames '
            'windowsRuntimeStrings exportedTypeDefinitions').split()


def inspect(path):
    raw = path.read_bytes()
    magic, version = struct.unpack_from('<II', raw)
    if magic != 0xFAB11BAF or version not in (29, 31):
        raise ValueError('Only unencrypted IL2CPP metadata versions 29 and 31 are supported')
    sections = dict(zip(SECTIONS, struct.iter_unpack('<II', raw[8:8+8*len(SECTIONS)])))
    for name, (offset, size) in sections.items():
        if offset + size > len(raw):
            raise ValueError(f'{name} is outside the metadata file')
    def rows(name, stride):
        offset, size = sections[name]
        if size % stride:
            raise ValueError(f'{name} does not divide into {stride}-byte records')
        return range(offset, offset + size, stride)
    strings, string_size = sections['strings']
    def string(index):
        if not 0 <= index < string_size:
            raise ValueError(f'Invalid string index {index}')
        end = raw.find(b'\0', strings+index, strings+string_size)
        if end < 0:
            raise ValueError('Unterminated metadata string')
        return raw[strings+index:end].decode('utf-8')
    types = []
    for index, at in enumerate(rows('typeDefinitions', 88)):
        starts = struct.unpack_from('<8i', raw, at+32)
        counts = struct.unpack_from('<8H', raw, at+64)
        types.append(dict(index=index, offset=at, name=string(struct.unpack_from('<i',raw,at)[0]),
                          namespace=string(struct.unpack_from('<i',raw,at+4)[0]),
                          starts=starts, counts=counts, token=struct.unpack_from('<I',raw,at+84)[0]))
    parents = {}
    nested_at, nested_size = sections['nestedTypes']
    for row in types:
        start, count = row['starts'][4], row['counts'][4]
        if count and (start < 0 or (start+count)*4 > nested_size):
            raise ValueError('Nested type range is outside its table')
        for i in range(start, start+count):
            child = struct.unpack_from('<i', raw, nested_at+i*4)[0]
            if child in parents or not 0 <= child < len(types):
                raise ValueError('Invalid nested type ownership')
            parents[child] = row['index']
    def qualified(index, visited=None):
        visited = set() if visited is None else visited
        if index in visited:
            raise ValueError('Cyclic nested type')
        visited.add(index)
        row = types[index]
        if index in parents:
            return qualified(parents[index], visited)+'+'+row['name']
        return (row['namespace']+'.' if row['namespace'] else '')+row['name']
    method_stride = 36 if version == 31 else 32
    method_rows = list(rows('methods', method_stride))
    field_rows = list(rows('fields', 12))
    selected = []
    for row in types:
        name = qualified(row['index'])
        if not (name.startswith('Torappu.Battle.') or
                (name.startswith('Torappu.') and re.search(r'(LevelData|EnemyData|CharacterData|SkillData|BuffData|StageData|Blackboard)', name))):
            continue
        methods, fields = [], []
        start, count = row['starts'][1], row['counts'][0]
        if count and (start < 0 or start+count > len(method_rows)):
            raise ValueError('Method range is outside its table')
        for i in range(start, start+count):
            at = method_rows[i]
            name_index, owner = struct.unpack_from('<ii',raw,at)
            if owner != row['index']:
                raise ValueError('Method owner does not match type range')
            methods.append(dict(index=i,offset=at,name=string(name_index),
                                token=f'0x{struct.unpack_from("<I",raw,at+method_stride-12)[0]:08x}',
                                parameterCount=struct.unpack_from('<H',raw,at+method_stride-2)[0]))
        start, count = row['starts'][0], row['counts'][2]
        if count and (start < 0 or start+count > len(field_rows)):
            raise ValueError('Field range is outside its table')
        for i in range(start, start+count):
            at = field_rows[i]
            name_index, type_index, token = struct.unpack_from('<iiI',raw,at)
            fields.append(dict(index=i,offset=at,name=string(name_index),typeIndex=type_index,token=f'0x{token:08x}'))
        selected.append(dict(index=row['index'],offset=row['offset'],name=name,
                             token=f'0x{row["token"]:08x}',methods=methods,fields=fields))
    return dict(schemaVersion=1,source=dict(path=str(path.resolve()),bytes=len(raw),
                sha256=hashlib.sha256(raw).hexdigest(),metadataVersion=version),
                scope='Battle namespaces and named data-contract declarations; nested types included',
                limitations=['Declarations do not establish execution, formulas, ordering or native addresses.',
                             'Raw typeIndex values are IL2CPP type indices, not type-definition indices.',
                             'No native binary linking, method bodies or runtime observation.'],
                counts=dict(totalTypes=len(types),totalMethods=len(method_rows),
                            selectedTypes=len(selected),selectedMethods=sum(len(r['methods']) for r in selected)),
                types=selected)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--metadata', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    report = inspect(args.metadata)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n',encoding='utf-8')
    print(json.dumps(dict(source=report['source'],counts=report['counts'])))
