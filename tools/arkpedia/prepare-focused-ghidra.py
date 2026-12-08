#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Prepare metadata-labelled, bounded Ghidra inputs from captured native ranges."""
import argparse
import json
import re
from pathlib import Path


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,default=Path('.cache/rea-arknights'))
    args=parser.parse_args()
    report=json.loads((args.cache/'native-disassembly-index.json').read_text(encoding='utf-8'))
    lines=['# Native ranges from source '+report['source']['sha256']]
    for row in report['records']:
        method=row['method']
        name=re.sub('[^A-Za-z0-9_]','_',method['type']+'_'+method['name'])+'_'+str(method['index'])
        ranges=','.join(r['start']+':'+r['end'] for r in row['ranges'])
        lines.append('\t'.join([row['start'],name,ranges,method['returnType'] or 'unknown']))
    output=args.cache/'focused-plan.tsv'
    output.write_text('\n'.join(lines)+'\n',encoding='utf-8')
    print(json.dumps(dict(output=str(output),functions=len(lines)-1)))
